"""AgriCare Python service: soil-report OCR and Groundnut image classification.

The Groundnut endpoint is available only after a model is trained and installed.
Image predictions are not confirmed diagnoses or pesticide recommendations.
"""
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile

from . import disease_model, ocr
from .disease_model import ModelConfigurationError, ModelUnavailableError

app = FastAPI(title="AgriCare ML Service", version="0.2.0")
MAX_IMAGE_BYTES = 10 * 1024 * 1024
ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png"}
ALLOWED_IMAGE_CONTENT_TYPES = {"image/jpeg", "image/png", "image/jpg", "application/octet-stream"}


@app.get("/health")
def health():
    status = disease_model.model_status()
    return {
        "status": "ok",
        "model_ready": status["model_ready"],
        "model_loaded": status["model_loaded"],
        "disease_model_ready": status["model_ready"],
        "task": "Groundnut leaf-condition image classification",
        "configuration_error": status.get("configuration_error"),
    }


@app.get("/model-info")
def model_info():
    status = disease_model.model_status()
    dataset_dir = Path(__file__).resolve().parent.parent / "datasets" / "groundnut"
    dataset_available = (
        (dataset_dir / "images").is_dir()
        and (dataset_dir / "Metadata.xlsx").is_file()
    )
    return {
        "task": "Groundnut leaf-condition image classification",
        "supported_crops": ["groundnut"],
        "classes": disease_model.CLASS_NAMES,
        "model_ready": status["model_ready"],
        "model_loaded": status["model_loaded"],
        "model_version": status.get("model_version"),
        "confidence_threshold": status.get("confidence_threshold"),
        "dataset": "Mendeley Data: Dataset of groundnut plant leaf images for classification and detection, version 3",
        "dataset_available": dataset_available,
        "dataset_status": "available_locally" if dataset_available else "not_downloaded",
        "limitations": [
            "Only Groundnut images and the six documented dataset classes are supported.",
            "The dataset workbook has no source-photo/group IDs; augmented sibling-image overlap between published splits cannot be ruled out.",
            "Model output is not a confirmed diagnosis, and must not be used alone to select or apply a pesticide.",
            "Nutrition-deficiency predictions are not pest diagnoses and must not trigger pesticide use.",
        ],
        "configuration_error": status.get("configuration_error"),
    }


@app.get("/ocr/status")
def ocr_status():
    ready, missing = ocr.ocr_ready()
    return {"available": ready, "engine": "Tesseract OCR", "missing": missing}


def extract_report(filename: str, content_type: str, data: bytes):
    try:
        ocr.validate_upload(filename, content_type, data)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    ready, missing = ocr.ocr_ready()
    if not ready:
        raise HTTPException(status_code=503, detail=f"OCR is unavailable. Install: {missing}")
    try:
        text, methods, extraction_warnings = ocr.extract_document(data, content_type)
    except Exception as error:
        raise HTTPException(
            status_code=422,
            detail="Could not extract text from this report. Try a clearer scan or enter values manually.",
        ) from error
    source = "pdf_text" if methods and all(method == "pdf_text" for method in methods) else "ocr"
    measurements, parse_warnings = ocr.extract_measurements(text, source)
    metadata, metadata_warnings = ocr.extract_report_metadata(text, source)
    values = {key: item["value"] for key, item in measurements.items()}
    metadata_values = {key: item["value"] for key, item in metadata.items()}
    return {
        "success": True,
        "values": values,
        "measurements": measurements,
        "metadata": metadata,
        "metadataValues": metadata_values,
        "rawText": text[:20000],
        "pageMethods": methods,
        "warnings": extraction_warnings + parse_warnings + metadata_warnings,
        "status": "values_found" if any(value is not None for value in values.values()) or any(value is not None for value in metadata_values.values()) else "no_values_found",
        "message": "Review every extracted value and fill any missing fields before saving.",
    }


@app.post("/ocr/extract")
async def ocr_extract(request: Request):
    filename = request.headers.get("x-file-name", "")
    content_type = request.headers.get("content-type", "").split(";", 1)[0].strip().lower()
    declared_length = request.headers.get("content-length")
    if declared_length and declared_length.isdigit() and int(declared_length) > ocr.MAX_FILE_BYTES:
        raise HTTPException(status_code=413, detail="File exceeds the 10 MB limit.")
    chunks = []
    size = 0
    async for chunk in request.stream():
        size += len(chunk)
        if size > ocr.MAX_FILE_BYTES:
            raise HTTPException(status_code=413, detail="File exceeds the 10 MB limit.")
        chunks.append(chunk)
    return extract_report(filename, content_type, b"".join(chunks))


@app.post("/predict")
async def predict_groundnut_image(
    crop: str = Form(..., description="Currently only 'groundnut' is supported"),
    image: UploadFile = File(..., description="Groundnut leaf image (JPG/JPEG/PNG, maximum 10 MB)"),
):
    if crop.strip().casefold() != "groundnut":
        raise HTTPException(status_code=400, detail="The current disease-image model supports Groundnut only.")
    suffix = Path(image.filename or "").suffix.casefold()
    if suffix not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Upload a JPG, JPEG or PNG image.")
    if image.content_type and image.content_type.casefold() not in ALLOWED_IMAGE_CONTENT_TYPES:
        raise HTTPException(status_code=400, detail="The uploaded file must be a JPG or PNG image.")
    data = await image.read(MAX_IMAGE_BYTES + 1)
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds the 10 MB limit.")
    try:
        return disease_model.predict_groundnut(data, crop=crop)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    except ModelUnavailableError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except ModelConfigurationError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    finally:
        await image.close()
