from io import BytesIO
from typing import Optional
from uuid import uuid4

import cv2
import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError

from app.detector import OpenCVHogPersonDetector, PersonDetector
from app.schemas import (
    AnalysisResponse,
    BoundingBox,
    ImageQuality,
    PersonResult,
    SelfReportedDemographics,
)

SUPPORTED_FORMATS = {"JPEG", "PNG", "WEBP"}


class InvalidImageError(ValueError):
    pass


class ImageTooLargeError(Exception):
    pass


class ImageAnalyzer:
    def __init__(
        self,
        detector: Optional[PersonDetector] = None,
        max_image_pixels: int = 30_000_000,
    ):
        self._detector = detector or OpenCVHogPersonDetector()
        self._max_image_pixels = max_image_pixels

    def analyze(self, content: bytes) -> AnalysisResponse:
        image_bgr = self._decode(content)
        height, width = image_bgr.shape[:2]
        gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY)
        mean_luminance = float(np.mean(gray))
        laplacian_variance = float(cv2.Laplacian(gray, cv2.CV_64F).var())
        warnings = []
        if min(width, height) < 160:
            warnings.append("low_resolution")
        if laplacian_variance < 40:
            warnings.append("possible_blur")
        if mean_luminance < 40:
            warnings.append("underexposed")
        elif mean_luminance > 220:
            warnings.append("overexposed")

        people = []
        for detection in self._detector.detect(image_bgr):
            x1 = max(0, min(width, detection.x))
            y1 = max(0, min(height, detection.y))
            x2 = max(x1, min(width, detection.x + detection.width))
            y2 = max(y1, min(height, detection.y + detection.height))
            if x2 <= x1 or y2 <= y1:
                continue
            people.append(
                PersonResult(
                    person_id="person_{:03d}".format(len(people) + 1),
                    bounding_box=BoundingBox(
                        x=x1, y=y1, width=x2 - x1, height=y2 - y1
                    ),
                    detection_score=detection.score,
                    detection_score_semantics="uncalibrated_hog_margin",
                    apparent_age_range=None,
                    self_reported_demographics=SelfReportedDemographics(),
                )
            )

        return AnalysisResponse(
            image_id=uuid4(),
            processing_status="completed",
            detector="opencv_hog_inria_default",
            age_estimation_status="disabled",
            image_quality=ImageQuality(
                width=width,
                height=height,
                pixel_count=width * height,
                mean_luminance=mean_luminance,
                laplacian_variance=laplacian_variance,
                warnings=warnings,
            ),
            detected_people=people,
        )

    def _decode(self, content: bytes) -> np.ndarray:
        try:
            with Image.open(BytesIO(content)) as source:
                if source.format not in SUPPORTED_FORMATS:
                    raise InvalidImageError("Only JPEG, PNG, and WebP images are supported")
                if source.width * source.height > self._max_image_pixels:
                    raise ImageTooLargeError("Image exceeds the configured pixel limit")
                source.load()
                image = ImageOps.exif_transpose(source).convert("RGB")
        except Image.DecompressionBombError as error:
            raise ImageTooLargeError("Image exceeds the configured pixel limit") from error
        except InvalidImageError:
            raise
        except (UnidentifiedImageError, OSError, ValueError) as error:
            raise InvalidImageError("The uploaded file is not a valid supported image") from error

        return cv2.cvtColor(np.asarray(image), cv2.COLOR_RGB2BGR)
