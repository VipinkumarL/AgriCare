from app import main

def test_health_discloses_model_status():
    result = main.health()
    assert result["status"] == "ok"
    assert result["model_ready"] is False
    assert "yield_model_ready" not in result

def test_wheat_yield_routes_are_not_exposed():
    paths = {route.path for route in main.app.routes}
    assert "/ml/modules" not in paths
    assert "/ml/yield" not in paths
    assert "/ocr/status" in paths
