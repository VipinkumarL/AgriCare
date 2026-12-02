"""Groundnut leaf-condition image inference.

TensorFlow is imported lazily so OCR-only installations can still start the service.
A prediction is a model output, not a confirmed diagnosis or pesticide instruction.
"""
from __future__ import annotations

import json
import os
from functools import lru_cache
from io import BytesIO
from pathlib import Path
import warnings
from typing import Any

CLASS_NAMES = [
    "healthy",
    "early_leaf_spot",
    "late_leaf_spot",
    "nutrition_deficiency",
    "rust",
    "early_rust",
]
IMAGE_SIZE = 224
MODEL_VERSION = "groundnut-mobilenetv2-v1"
MODEL_DIR = Path(__file__).resolve().parent.parent / "models"
MODEL_PATH = MODEL_DIR / "groundnut_mobilenetv2.keras"
CLASS_NAMES_PATH = MODEL_DIR / "class_names.json"
TRAINING_CONFIG_PATH = MODEL_DIR / "training_config.json"


class ModelUnavailableError(RuntimeError):
    """Raised when the trained model artifacts are not installed."""


class ModelConfigurationError(RuntimeError):
    """Raised when model metadata or inference configuration is invalid."""


def _configured_model_path() -> Path:
    value = os.getenv("DISEASE_MODEL_PATH", "").strip()
    return Path(value).expanduser().resolve() if value else MODEL_PATH


def _configured_threshold() -> float:
    raw = os.getenv("DISEASE_MODEL_CONFIDENCE_THRESHOLD", "0.60").strip()
    try:
        threshold = float(raw)
    except (TypeError, ValueError) as error:
        raise ModelConfigurationError(
            "DISEASE_MODEL_CONFIDENCE_THRESHOLD must be a number between 0 and 1."
        ) from error
    if not 0.0 <= threshold <= 1.0:
        raise ModelConfigurationError(
            "DISEASE_MODEL_CONFIDENCE_THRESHOLD must be between 0 and 1."
        )
    return threshold


def _read_class_names(model_path: Path) -> list[str]:
    labels_path = model_path.parent / "class_names.json"
    if not labels_path.is_file():
        raise ModelConfigurationError("Model class_names.json is missing.")
    try:
        labels = json.loads(labels_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise ModelConfigurationError("Model class_names.json cannot be read.") from error
    if labels != CLASS_NAMES:
        raise ModelConfigurationError(
            f"Saved class order does not match the API contract: {labels!r}"
        )
    return labels


def _read_training_config(model_path: Path) -> dict[str, Any]:
    config_path = model_path.parent / "training_config.json"
    if not config_path.is_file():
        raise ModelConfigurationError("Model training_config.json is missing.")
    try:
        config = json.loads(config_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise ModelConfigurationError("Model training_config.json cannot be read.") from error
    if not isinstance(config, dict):
        raise ModelConfigurationError("Model training_config.json must contain a JSON object.")
    version = config.get("model_version")
    if not isinstance(version, str) or not version.strip():
        raise ModelConfigurationError("Model training configuration has no model_version.")
    return config


def _validate_model_shape(model: Any) -> None:
    try:
        input_shape = model.input_shape
        output_shape = model.output_shape
    except AttributeError as error:
        raise ModelConfigurationError("The saved Groundnut model has no input/output shape.") from error
    if input_shape != (None, IMAGE_SIZE, IMAGE_SIZE, 3):
        raise ModelConfigurationError(
            "The saved Groundnut model must accept 224x224 RGB images."
        )
    if output_shape != (None, len(CLASS_NAMES)):
        raise ModelConfigurationError(
            "Model output size does not match the six configured Groundnut classes."
        )


@lru_cache(maxsize=2)
def _load_keras_model(model_path_text: str) -> Any:
    model_path = Path(model_path_text)
    if not model_path.is_file():
        raise ModelUnavailableError(
            "No trained Groundnut model is installed. Run training/training instructions first."
        )
    _read_class_names(model_path)
    _read_training_config(model_path)
    try:
        import tensorflow as tf
    except ImportError as error:
        raise ModelUnavailableError(
            "TensorFlow is not installed. Install ml-service/requirements-ml.txt in a Python 3.13 environment."
        ) from error
    try:
        return tf.keras.models.load_model(model_path)
    except (ImportError, OSError, TypeError, ValueError) as error:
        raise ModelConfigurationError("The saved Groundnut model could not be loaded.") from error


def model_status() -> dict[str, Any]:
    """Return artifact and load readiness; successfully loaded models are cached."""
    model_path = _configured_model_path()
    ready = (
        model_path.is_file()
        and (model_path.parent / "class_names.json").is_file()
        and (model_path.parent / "training_config.json").is_file()
    )
    result: dict[str, Any] = {
        "model_ready": bool(ready),
        "model_version": None,
        "supported_crop": "groundnut",
        "classes": CLASS_NAMES,
        "model_path": model_path.name,
        "model_loaded": False,
    }
    if ready:
        try:
            _read_class_names(model_path)
            config = _read_training_config(model_path)
            result["model_version"] = config.get("model_version")
            model = _load_keras_model(str(model_path))
            _validate_model_shape(model)
            result["model_loaded"] = True
        except (ModelUnavailableError, ModelConfigurationError) as error:
            result["model_ready"] = False
            result["configuration_error"] = str(error)
    try:
        result["confidence_threshold"] = _configured_threshold()
    except ModelConfigurationError as error:
        result["configuration_error"] = str(error)
        result["model_ready"] = False
    return result


def predict_groundnut(image_bytes: bytes, crop: str = "groundnut") -> dict[str, Any]:
    """Classify one uploaded Groundnut leaf image using a trained model."""
    if crop.strip().casefold() != "groundnut":
        raise ValueError("The current image model supports Groundnut only.")
    if not image_bytes:
        raise ValueError("The uploaded image is empty.")

    try:
        from PIL import Image, UnidentifiedImageError
        import numpy as np
    except ImportError as error:
        raise ModelUnavailableError(
            "Pillow and NumPy are required for disease-image inference."
        ) from error

    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(BytesIO(image_bytes)) as source:
                if source.format not in {"JPEG", "PNG"}:
                    raise ValueError("Upload a JPG, JPEG or PNG leaf image.")
                image = source.convert("RGB").resize((IMAGE_SIZE, IMAGE_SIZE))
    except UnidentifiedImageError as error:
        raise ValueError("The uploaded file is not a readable JPG or PNG image.") from error
    except (OSError, Image.DecompressionBombError, Image.DecompressionBombWarning) as error:
        raise ValueError("The uploaded image could not be decoded.") from error

    model_path = _configured_model_path()
    model = _load_keras_model(str(model_path))
    _validate_model_shape(model)
    try:
        import tensorflow as tf
        tensor = np.asarray(image, dtype=np.float32)
        tensor = tf.keras.applications.mobilenet_v2.preprocess_input(tensor)
        probabilities = model.predict(np.expand_dims(tensor, axis=0), verbose=0)[0]
    except (TypeError, ValueError, tf.errors.OpError) as error:
        raise ModelConfigurationError("The model could not process this image.") from error

    if (
        len(probabilities) != len(CLASS_NAMES)
        or not np.isfinite(probabilities).all()
        or np.any(probabilities < 0)
        or not np.isclose(np.sum(probabilities), 1.0, atol=1e-3)
    ):
        raise ModelConfigurationError(
            "Model output must contain six finite, normalized class probabilities."
        )
    index = int(np.argmax(probabilities))
    confidence = float(probabilities[index])
    threshold = _configured_threshold()
    predicted_class = CLASS_NAMES[index]
    uncertain = confidence < threshold

    return {
        "success": True,
        "crop": "groundnut",
        "prediction_status": "uncertain" if uncertain else "model_prediction",
        "predicted_class": predicted_class,
        "confidence": round(confidence, 4),
        "confidence_threshold": threshold,
        "probabilities": {
            name: round(float(probabilities[position]), 6)
            for position, name in enumerate(CLASS_NAMES)
        },
        "model_version": _read_training_config(model_path)["model_version"],
        "requires_expert_confirmation": True,
        "pesticide_recommendation": None,
        "message": (
            "The model confidence is below the configured threshold. Treat this result as uncertain and seek expert confirmation."
            if uncertain
            else "This is an AI image-classification result, not a confirmed diagnosis. Confirm the condition with a qualified agricultural expert."
        ),
        "safety_note": (
            "This image result does not prescribe pesticides or application rates. Nutrition-deficiency predictions must not trigger pesticide use."
        ),
    }
