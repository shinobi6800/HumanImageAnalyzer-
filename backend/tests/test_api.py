from io import BytesIO

from fastapi.testclient import TestClient
from PIL import Image

from app.main import app, get_analyzer
from app.pipeline import ImageAnalyzer


class EmptyDetector:
    def detect(self, image_bgr):
        return []


def png_bytes():
    image = Image.new("RGB", (240, 180), (100, 120, 140))
    buffer = BytesIO()
    image.save(buffer, format="PNG")
    return buffer.getvalue()


def test_analyze_endpoint_returns_structured_results():
    app.dependency_overrides[get_analyzer] = lambda: ImageAnalyzer(EmptyDetector())
    try:
        response = TestClient(app).post(
            "/api/v1/images/analyze",
            files={"file": ("sample.png", png_bytes(), "image/png")},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    result = response.json()
    assert result["processing_status"] == "completed"
    assert result["detected_people"] == []
    assert result["age_estimation_status"] == "disabled"


def test_analyze_endpoint_rejects_invalid_image():
    response = TestClient(app).post(
        "/api/v1/images/analyze",
        files={"file": ("sample.png", b"nope", "image/png")},
    )

    assert response.status_code == 415


def test_default_detector_runs_through_api():
    response = TestClient(app).post(
        "/api/v1/images/analyze",
        files={"file": ("sample.png", png_bytes(), "image/png")},
    )

    assert response.status_code == 200
    result = response.json()
    assert result["detector"] == "opencv_hog_inria_default"
    assert result["age_estimation_status"] == "disabled"


def test_analyze_endpoint_reports_pixel_limit_as_payload_too_large():
    app.dependency_overrides[get_analyzer] = lambda: ImageAnalyzer(
        EmptyDetector(), max_image_pixels=100
    )
    try:
        response = TestClient(app).post(
            "/api/v1/images/analyze",
            files={"file": ("sample.png", png_bytes(), "image/png")},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 413


def test_cors_allows_local_dashboard_host_aliases():
    response = TestClient(app).options(
        "/api/v1/images/analyze",
        headers={
            "Origin": "http://127.0.0.1:3000",
            "Access-Control-Request-Method": "POST",
        },
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://127.0.0.1:3000"
