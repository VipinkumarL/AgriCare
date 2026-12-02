"""Conservative, page-aware soil-report text extraction."""
import io
import re
import shutil
from pathlib import Path

MAX_FILE_BYTES = 10 * 1024 * 1024
MAX_PDF_PAGES = 10
MAX_IMAGE_PIXELS = 30_000_000
SUPPORTED_TYPES = {"application/pdf", "image/jpeg", "image/png"}
FIELDS = {
    "ph": (r"p\s*h(?:\s*value)?", "pH"),
    "nitrogen": (r"(?:available\s+)?(?:nitrogen|\bN\b)(?!\s*2O)", "Available Nitrogen (N)"),
    "phosphorus": (r"(?:available\s+)?(?:phosph(?:orus|orous)|\bP\b)(?!\s*2O\s*5)", "Available Phosphorus (P)"),
    "potassium": (r"(?:available\s+)?(?:potassium|\bpotash\b|\bK\b)(?!\s*2O)", "Available Potassium (K)"),
    "organicCarbon": (r"organic\s*(?:carbon|[- ]?c)\b|\bO\.?C\.?\b", "Organic Carbon"),
    "electricalConductivity": (r"electrical\s+conductivity|\bE\.?C\.?\b", "Electrical Conductivity"),
}
UNIT = r"(?:mg\s*/\s*kg|mg\s*/\s*100\s*g|kg\s*/\s*ha|ppm|%|g\s*/\s*kg|dS\s*/\s*m|mS\s*/\s*cm|µS\s*/\s*cm|uS\s*/\s*cm|meq\s*/\s*100\s*g|cmol\s*\(\+\)\s*/\s*kg)"
NUMBER = r"(?P<number>\d{1,6}(?:[.,]\d{1,4})?)"

METADATA_FIELDS = {
    "farmer": (r"farmer(?:\s+name)?|grower(?:\s+name)?|producer(?:\s+name)?", "Farmer name"),
    "crop": (r"crop(?:\s+type|\s+name)?|crop\s+grown", "Crop name"),
    "region": (r"location|region|district|village|address", "Region / district / village"),
    "growthStage": (r"growth\s+stage|phenological\s+stage|crop\s+stage", "Growth stage"),
    "sampleId": (r"soil\s+sample\s*(?:id|no\.?|number)|sample\s*(?:id|no\.?|number)|specimen\s*(?:id|no\.?|number)", "Soil sample ID"),
    "testDate": (r"test\s+date|analysis\s+date|date\s+of\s+(?:testing|analysis)|tested\s+on", "Test date"),
    "laboratory": (r"laboratory(?:\s+name)?|lab(?:oratory)?\s+name|testing\s+lab", "Laboratory name"),
}

def validate_upload(filename: str, content_type: str, data: bytes) -> str:
    suffix = Path(filename or "").suffix.lower()
    allowed = {".pdf": "application/pdf", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png"}
    if suffix not in allowed or content_type not in SUPPORTED_TYPES or allowed[suffix] != content_type:
        raise ValueError("Upload must be a PDF, JPG, or PNG with a matching content type.")
    if not data or len(data) > MAX_FILE_BYTES:
        raise ValueError("File is empty or exceeds the 10 MB limit.")
    signature_ok = (content_type == "application/pdf" and data.startswith(b"%PDF-")) or (content_type == "image/jpeg" and data.startswith(b"\xff\xd8\xff")) or (content_type == "image/png" and data.startswith(b"\x89PNG\r\n\x1a\n"))
    if not signature_ok:
        raise ValueError("File content does not match its declared type.")
    return content_type

def _normalise(text: str) -> str:
    return re.sub(r"[\u2013\u2014]", "-", text).replace("\u00a0", " ")

def _candidates(text: str, label: str):
    pattern = re.compile(rf"(?im)(?P<label>{label})\s*(?:\([^\n|)]{{0,30}}\))?\s*(?:[:=\-]|\t|\s{{2,}}|\s+)\s*{NUMBER}\s*(?P<unit>{UNIT})?")
    return [(m.group("number").replace(",", "."), m.group("unit"), m.group("label"), text[m.start():m.end()].strip()) for m in pattern.finditer(text)]

def extract_report_metadata(text: str, source: str = "text") -> tuple[dict, list[str]]:
    """Find metadata beside recognized labels, including table and next-line values."""
    # Treat table cells as local label/value neighbors as well as whole lines.
    lines = [cell.strip() for row in text.splitlines() for cell in re.split(r"\s*[|;\t]\s*", row) if cell.strip()]
    metadata, warnings = {}, []
    for key, (label, display) in METADATA_FIELDS.items():
        pattern = re.compile(rf"^\s*(?P<label>{label})\s*(?:\([^)]{{0,40}}\))?\s*(?:[:=\-]|\t|\s{{2,}})\s*(?P<value>.*?)\s*$", re.I)
        bare = re.compile(rf"^\s*(?P<label>{label})\s*$", re.I)
        found = []
        for index, line in enumerate(lines):
            match = pattern.match(line)
            if match:
                value = match.group("value").strip(" ,;|")
                if not value and index + 1 < len(lines): value = lines[index + 1].strip(" ,;|")
                if value: found.append((value, match.group("label"), line.strip()))
            elif bare.match(line) and index + 1 < len(lines) and lines[index + 1]:
                match = bare.match(line); value = lines[index + 1].strip(" ,;|")
                found.append((value, match.group("label"), f"{line} {value}".strip()))
        def is_another_field(value):
            return any(re.match(rf"^\s*(?:{other})\s*(?:[:=]|$|\t|\s{{2,}})", value, re.I) for other, _ in METADATA_FIELDS.values())
        values = {value for value, _, _ in found if not is_another_field(value)}
        item = {"value": None, "label": display, "confidence": "none", "ambiguous": False, "sourceText": None, "source": source}
        if len(values) == 1:
            value = next(iter(values)); row = next(row for row in found if row[0] == value)
            item.update(value=value, label=row[1], confidence="high" if source == "pdf_text" else "medium", sourceText=row[2])
        elif len(values) > 1:
            item["ambiguous"] = True
            warnings.append(f"{display}: multiple different values were found; review the original report.")
        metadata[key] = item
    return metadata, warnings

def extract_measurements(text: str, source: str = "text") -> tuple[dict, list[str]]:
    """Return metadata and warnings; never guess a missing or competing result."""
    measurements, warnings = {}, []
    for key, (label, display) in FIELDS.items():
        parsed = []
        for number, unit, matched, source_text in _candidates(_normalise(text), label):
            if key == "phosphorus" and re.search(r"P\s*2\s*O\s*5", source_text, re.I):
                continue
            if key == "potassium" and re.search(r"K\s*2\s*O", source_text, re.I):
                continue
            parsed.append((float(number), unit, matched, source_text))
        distinct = {value for value, _, _, _ in parsed}
        item = {"value": None, "unit": None, "label": display, "confidence": "none", "ambiguous": False, "sourceText": None, "source": source}
        if len(distinct) == 1:
            value, unit, matched, source_text = parsed[0]
            if (key != "ph" or 0 <= value <= 14) and (key == "ph" or value >= 0):
                item.update(value=value, unit=unit, label=matched.strip(), confidence="high" if source == "pdf_text" else "medium", sourceText=source_text)
            else:
                warnings.append(f"{display}: an out-of-range result was ignored.")
        elif len(distinct) > 1:
            item["ambiguous"] = True
            warnings.append(f"{display}: multiple different values were found; review the original report.")
        measurements[key] = item
    return measurements, warnings

def extract_values(text: str) -> dict:
    measurements, _ = extract_measurements(text)
    return {key: item["value"] for key, item in measurements.items()}

def ocr_ready() -> tuple[bool, str | None]:
    missing = []
    for name in ("PIL", "pytesseract", "pypdfium2"):
        try: __import__(name)
        except ImportError: missing.append(name)
    if not shutil.which("tesseract"): missing.append("Tesseract OCR executable")
    return (not missing, ", ".join(missing) if missing else None)

def _ocr_image(image) -> str:
    from PIL import ImageOps
    import pytesseract
    image = ImageOps.autocontrast(ImageOps.grayscale(image))
    if image.width * image.height < 6_000_000:
        image = image.resize((image.width * 2, image.height * 2))
    return pytesseract.image_to_string(image, config="--oem 3 --psm 6")

def extract_document(data: bytes, content_type: str) -> tuple[str, list[str], list[str]]:
    """Extract each PDF page from its text layer where possible, OCR otherwise."""
    from PIL import Image, ImageOps
    methods, warnings, pages = [], [], []
    if content_type == "application/pdf":
        import pypdfium2 as pdfium
        doc = pdfium.PdfDocument(data)
        for index in range(min(len(doc), MAX_PDF_PAGES)):
            page, native = doc[index], ""
            try: native = page.get_textpage().get_text_range().strip()
            except Exception: pass
            if len(re.sub(r"\s+", "", native)) >= 20:
                pages.append(native); methods.append("pdf_text"); continue
            width, height = page.get_size()
            scale = min(3.0, (MAX_IMAGE_PIXELS / max(width * height, 1)) ** 0.5)
            pages.append(_ocr_image(page.render(scale=max(scale, 1.5), rev_byteorder=True).to_pil())); methods.append("ocr")
        if len(doc) > MAX_PDF_PAGES: warnings.append(f"Only the first {MAX_PDF_PAGES} pages were processed.")
    else:
        image = Image.open(io.BytesIO(data)); image.verify(); image = Image.open(io.BytesIO(data))
        if image.width * image.height > MAX_IMAGE_PIXELS: raise ValueError("Image dimensions exceed the safe processing limit.")
        pages.append(_ocr_image(ImageOps.exif_transpose(image))); methods.append("ocr")
    return "\n\n".join(pages), methods, warnings

def extract_text(data: bytes, content_type: str) -> str:
    return extract_document(data, content_type)[0]
