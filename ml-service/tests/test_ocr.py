import pytest
from fastapi import HTTPException
from app import ocr, main

def _text_pdf(text):
    """Tiny genuine text-layer PDF fixture; values are test data, not app defaults."""
    stream = f"BT /F1 14 Tf 50 750 Td ({text.replace('\\n', ') Tj 0 -22 Td (')}) Tj ET".encode()
    objects = [b"<< /Type /Catalog /Pages 2 0 R >>", b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>", b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>", b"<< /Length " + str(len(stream)).encode() + b" >>\nstream\n" + stream + b"\nendstream", b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"]
    output, offsets = b"%PDF-1.4\n", []
    for index, obj in enumerate(objects, 1):
        offsets.append(len(output)); output += f"{index} 0 obj\n".encode() + obj + b"\nendobj\n"
    start = len(output); output += b"xref\n0 6\n0000000000 65535 f \n" + b"".join(f"{item:010} 00000 n \n".encode() for item in offsets)
    return output + b"trailer << /Size 6 /Root 1 0 R >>\nstartxref\n" + str(start).encode() + b"\n%%EOF\n"

def test_valid_png_upload():
    assert ocr.validate_upload("scan.png", "image/png", b"\x89PNG\r\n\x1a\nrest") == "image/png"

@pytest.mark.parametrize("name,kind,data", [
    ("scan.txt", "text/plain", b"hello"),
    ("scan.png", "image/png", b"not png"),
])
def test_invalid_uploads_are_rejected(name, kind, data):
    with pytest.raises(ValueError):
        ocr.validate_upload(name, kind, data)

def test_oversized_upload_is_rejected():
    with pytest.raises(ValueError, match="10 MB"):
        ocr.validate_upload("scan.pdf", "application/pdf", b"%PDF-" + b"x" * (10 * 1024 * 1024))

def test_missing_measurements_remain_null():
    values = ocr.extract_values("Soil report\npH: 6.2\nNitrogen (N): 14 kg/ha")
    assert values["ph"] == 6.2
    assert values["nitrogen"] == 14.0
    assert values["phosphorus"] is None and values["potassium"] is None
    assert values["organicCarbon"] is None and values["electricalConductivity"] is None

def test_distinct_duplicate_candidates_are_not_guessed():
    assert ocr.extract_values("pH: 6.1\npH: 7.0")["ph"] is None

def test_valid_upload_runs_extraction(monkeypatch):
    monkeypatch.setattr(ocr, "ocr_ready", lambda: (True, None))
    monkeypatch.setattr(ocr, "extract_document", lambda data, kind: ("pH: 6.4", ["ocr"], []))
    result = main.extract_report("soil.png", "image/png", b"\x89PNG\r\n\x1a\nscan")
    assert result["values"]["ph"] == 6.4
    assert result["values"]["nitrogen"] is None

def test_extraction_failure_is_reported_without_values(monkeypatch):
    monkeypatch.setattr(ocr, "ocr_ready", lambda: (True, None))
    def fail(data, kind):
        raise RuntimeError("engine detail")
    monkeypatch.setattr(ocr, "extract_text", fail)
    with pytest.raises(HTTPException) as error:
        main.extract_report("soil.png", "image/png", b"\x89PNG\r\n\x1a\nscan")
    assert error.value.status_code == 422

def test_missing_ocr_dependencies_are_explicit(monkeypatch):
    monkeypatch.setattr(ocr, "ocr_ready", lambda: (False, "Tesseract OCR executable"))
    with pytest.raises(HTTPException) as error:
        main.extract_report("soil.png", "image/png", b"\x89PNG\r\n\x1a\nscan")
    assert error.value.status_code == 503

def test_text_pdf_uses_real_text_layer_and_preserves_units():
    pytest.importorskip("pypdfium2")
    data = _text_pdf("pH: 6.8\nAvailable Nitrogen: 182 kg/ha\nOrganic Carbon: 0.72 %")
    text, methods, warnings = ocr.extract_document(data, "application/pdf")
    measurements, _ = ocr.extract_measurements(text, "pdf_text")
    assert methods == ["pdf_text"] and not warnings
    assert measurements["nitrogen"]["value"] == 182 and measurements["nitrogen"]["unit"] == "kg/ha"
    assert measurements["organicCarbon"]["unit"] == "%"

def test_oxide_labels_do_not_populate_elemental_phosphorus_or_potassium():
    values = ocr.extract_values("P2O5: 30 kg/ha\nK2O: 40 kg/ha\nPhosphorus (P2O5): 32 kg/ha\nPotassium (K2O): 42 kg/ha")
    assert values["phosphorus"] is None and values["potassium"] is None

def test_competing_values_are_marked_ambiguous_with_warning():
    measurements, warnings = ocr.extract_measurements("Electrical Conductivity: 0.4 dS/m\nElectrical Conductivity: 0.7 dS/m")
    assert measurements["electricalConductivity"]["value"] is None
    assert measurements["electricalConductivity"]["ambiguous"] is True
    assert warnings

@pytest.mark.parametrize("text,expected", [
    ("Farmer Name: Asha Rao\nCrop: Millet\nRegion: North Block\nGrowth Stage: Flowering", {"farmer": "Asha Rao", "crop": "Millet", "region": "North Block", "growthStage": "Flowering"}),
    ("Grower Name\nDev Kumar\nCrop Type: Rice\nDistrict: River District\nPhenological Stage: Tillering", {"farmer": "Dev Kumar", "crop": "Rice", "region": "River District", "growthStage": "Tillering"}),
    ("Farmer | Imani Shah | Crop | Sorghum\nLocation | West Block", {"farmer": "Imani Shah", "crop": "Sorghum", "region": "West Block"}),
])
def test_report_metadata_label_variations_and_next_line_values(text, expected):
    metadata, warnings = ocr.extract_report_metadata(text)
    assert not warnings
    for key, value in expected.items():
        assert metadata[key]["value"] == value
        assert metadata[key]["sourceText"]

def test_report_metadata_sample_date_lab_and_ambiguous_farmer():
    text = "Sample ID: A-19\nTest Date: 2025-04-12\nTesting Lab: County Lab\nFarmer: One\nFarmer Name: Two"
    metadata, warnings = ocr.extract_report_metadata(text)
    assert metadata["sampleId"]["value"] == "A-19"
    assert metadata["testDate"]["value"] == "2025-04-12"
    assert metadata["laboratory"]["value"] == "County Lab"
    assert metadata["farmer"]["value"] is None and metadata["farmer"]["ambiguous"]
    assert warnings

def test_empty_metadata_field_does_not_consume_the_next_label():
    metadata, _ = ocr.extract_report_metadata("Farmer Name:\nCrop Type: Rice\nDistrict: East")
    assert metadata["farmer"]["value"] is None
    assert metadata["crop"]["value"] == "Rice"
    assert metadata["region"]["value"] == "East"

def test_measurement_units_are_independent_and_source_is_returned():
    measurements, _ = ocr.extract_measurements("pH: 6.3\nAvailable N: 122 kg/ha\nAvailable P: 14 mg/kg\nAvailable K: 210 ppm\nOC: 0.8 %\nEC: 450 uS/cm")
    assert [measurements[key]["unit"] for key in ("nitrogen", "phosphorus", "potassium", "organicCarbon", "electricalConductivity")] == ["kg/ha", "mg/kg", "ppm", "%", "uS/cm"]
    assert measurements["nitrogen"]["sourceText"] == "Available N: 122 kg/ha"
