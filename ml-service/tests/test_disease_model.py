import json
from io import BytesIO
import sys
from types import SimpleNamespace
import types

from fastapi.testclient import TestClient
import pytest

from app import disease_model, main


@pytest.fixture
def client():
    return TestClient(main.app)


def test_health_reports_disease_model_not_ready_before_training(client):
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["model_ready"] is False
    assert body["model_loaded"] is False
    assert body["disease_model_ready"] is False


def test_model_status_requires_a_loadable_six_class_model(tmp_path, monkeypatch):
    model_path = tmp_path / "groundnut_mobilenetv2.keras"
    model_path.write_bytes(b"model artifact")
    (tmp_path / "class_names.json").write_text(
        json.dumps(disease_model.CLASS_NAMES), encoding="utf-8"
    )
    (tmp_path / "training_config.json").write_text(
        json.dumps({"model_version": "groundnut-test-v1"}), encoding="utf-8"
    )
    monkeypatch.setenv("DISEASE_MODEL_PATH", str(model_path))
    monkeypatch.setattr(
        disease_model,
        "_load_keras_model",
        lambda path: SimpleNamespace(
            input_shape=(None, 224, 224, 3),
            output_shape=(None, len(disease_model.CLASS_NAMES)),
        ),
    )

    status = disease_model.model_status()

    assert status["model_ready"] is True
    assert status["model_loaded"] is True
    assert status["model_version"] == "groundnut-test-v1"


def test_model_status_rejects_an_incompatible_model_shape(tmp_path, monkeypatch):
    model_path = tmp_path / "groundnut_mobilenetv2.keras"
    model_path.write_bytes(b"model artifact")
    (tmp_path / "class_names.json").write_text(
        json.dumps(disease_model.CLASS_NAMES), encoding="utf-8"
    )
    (tmp_path / "training_config.json").write_text(
        json.dumps({"model_version": "groundnut-test-v1"}), encoding="utf-8"
    )
    monkeypatch.setenv("DISEASE_MODEL_PATH", str(model_path))
    monkeypatch.setattr(
        disease_model,
        "_load_keras_model",
        lambda path: SimpleNamespace(
            input_shape=(None, 128, 128, 3),
            output_shape=(None, len(disease_model.CLASS_NAMES)),
        ),
    )

    status = disease_model.model_status()

    assert status["model_ready"] is False
    assert status["model_loaded"] is False
    assert "224x224" in status["configuration_error"]


def test_keras_model_is_loaded_once_per_model_path(tmp_path, monkeypatch):
    model_path = tmp_path / "groundnut_mobilenetv2.keras"
    model_path.write_bytes(b"model artifact")
    (tmp_path / "class_names.json").write_text(
        json.dumps(disease_model.CLASS_NAMES), encoding="utf-8"
    )
    (tmp_path / "training_config.json").write_text(
        json.dumps({"model_version": "groundnut-test-v1"}), encoding="utf-8"
    )
    model = SimpleNamespace(
        input_shape=(None, 224, 224, 3),
        output_shape=(None, len(disease_model.CLASS_NAMES)),
    )
    calls = []
    tensorflow = types.ModuleType("tensorflow")
    tensorflow.keras = SimpleNamespace(
        models=SimpleNamespace(load_model=lambda path: calls.append(path) or model)
    )
    monkeypatch.setitem(sys.modules, "tensorflow", tensorflow)
    disease_model._load_keras_model.cache_clear()
    try:
        first = disease_model._load_keras_model(str(model_path))
        second = disease_model._load_keras_model(str(model_path))
    finally:
        disease_model._load_keras_model.cache_clear()

    assert first is second
    assert calls == [model_path]


def test_model_info_is_limited_to_groundnut_and_six_classes(client):
    body = client.get("/model-info").json()
    assert body["supported_crops"] == ["groundnut"]
    assert body["model_loaded"] is False
    assert isinstance(body["dataset_available"], bool)
    assert body["dataset_status"] in {"available_locally", "not_downloaded"}
    assert body["classes"] == disease_model.CLASS_NAMES
    assert "not a confirmed diagnosis" in " ".join(body["limitations"])


def test_prediction_rejects_other_crops_before_model_check(client):
    response = client.post(
        "/predict",
        data={"crop": "wheat"},
        files={"image": ("leaf.jpg", b"not-an-image", "image/jpeg")},
    )
    assert response.status_code == 400
    assert "Groundnut only" in response.json()["detail"]


def test_prediction_rejects_unsupported_file_extension(client):
    response = client.post(
        "/predict",
        data={"crop": "groundnut"},
        files={"image": ("leaf.gif", b"GIF89a", "image/gif")},
    )
    assert response.status_code == 400
    assert "JPG, JPEG or PNG" in response.json()["detail"]


def test_prediction_rejects_invalid_image_before_checking_model(client):
    response = client.post(
        "/predict",
        data={"crop": "groundnut"},
        files={"image": ("leaf.jpg", b"not-an-image", "image/jpeg")},
    )
    assert response.status_code == 400
    assert "not a readable" in response.json()["detail"]


def test_prediction_fails_closed_when_no_trained_model_exists(client):
    from PIL import Image

    stream = BytesIO()
    Image.new("RGB", (8, 8), color="green").save(stream, format="PNG")
    response = client.post(
        "/predict",
        data={"crop": "groundnut"},
        files={"image": ("leaf.png", stream.getvalue(), "image/png")},
    )
    assert response.status_code == 503
    assert "No trained Groundnut model" in response.json()["detail"]


def test_prediction_response_never_contains_pesticide_instruction(client, monkeypatch):
    monkeypatch.setattr(
        disease_model,
        "predict_groundnut",
        lambda data, crop: {
            "success": True,
            "crop": crop,
            "prediction_status": "uncertain",
            "predicted_class": "nutrition_deficiency",
            "confidence": 0.51,
            "pesticide_recommendation": None,
        },
    )
    # A tiny valid PNG image. The test uses a fake predictor, not TensorFlow.
    from PIL import Image
    stream = BytesIO()
    Image.new("RGB", (8, 8), color="green").save(stream, format="PNG")
    response = client.post(
        "/predict",
        data={"crop": "groundnut"},
        files={"image": ("leaf.png", stream.getvalue(), "image/png")},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["predicted_class"] == "nutrition_deficiency"
    assert body["pesticide_recommendation"] is None
