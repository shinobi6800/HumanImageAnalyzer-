from io import BytesIO

import numpy as np
import pytest
from PIL import Image

from app.detector import Detection
from app.pipeline import ImageAnalyzer, ImageTooLargeError, InvalidImageError


class FixedDetector:
    def __init__(self, detections):
        self._detections = detections

    def detect(self, image_bgr):
        return self._detections


def image_bytes(image_format="PNG", size=(320, 240), color=(150, 150, 150)):
    image = Image.new("RGB", size, color)
    buffer = BytesIO()
    image.save(buffer, format=image_format)
    return buffer.getvalue()


def test_analysis_returns_person_boxes_and_honest_non_demographic_fields():
    detector = FixedDetector(
        [
            Detection(x=-4, y=12, width=80, height=120, score=1.7),
            Detection(x=300, y=220, width=40, height=40, score=0.8),
        ]
    )
    result = ImageAnalyzer(detector=detector).analyze(image_bytes())

    assert result.processing_status == "completed"
    assert result.image_quality.width == 320
    assert result.detected_people[0].person_id == "person_001"
    assert result.detected_people[0].bounding_box.model_dump() == {
        "x": 0,
        "y": 12,
        "width": 76,
        "height": 120,
    }
    assert result.detected_people[1].bounding_box.width == 20
    assert result.detected_people[0].detection_score_semantics == "uncalibrated_hog_margin"
    assert result.detected_people[0].apparent_age_range is None
    assert result.detected_people[0].self_reported_demographics.race_ethnicity is None


def test_rejects_unsupported_and_over_limit_images():
    with pytest.raises(InvalidImageError, match="valid supported image"):
        ImageAnalyzer(detector=FixedDetector([])).analyze(b"not an image")

    with pytest.raises(ImageTooLargeError, match="pixel limit"):
        ImageAnalyzer(detector=FixedDetector([]), max_image_pixels=100).analyze(
            image_bytes()
        )


def test_quality_warnings_flag_blur_and_low_resolution():
    result = ImageAnalyzer(
        detector=FixedDetector([]),
    ).analyze(image_bytes(size=(100, 100), color=(20, 20, 20)))

    assert "low_resolution" in result.image_quality.warnings
    assert "possible_blur" in result.image_quality.warnings
    assert "underexposed" in result.image_quality.warnings
