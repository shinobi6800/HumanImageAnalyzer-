from dataclasses import dataclass
from threading import Lock
from typing import List, Protocol

import cv2
import numpy as np


@dataclass(frozen=True)
class Detection:
    x: int
    y: int
    width: int
    height: int
    score: float


class PersonDetector(Protocol):
    def detect(self, image_bgr: np.ndarray) -> List[Detection]:
        ...


class OpenCVHogPersonDetector:
    """CPU-capable classical baseline; scores are detector margins, not probabilities."""

    def __init__(self):
        self._hog = cv2.HOGDescriptor()
        self._hog.setSVMDetector(cv2.HOGDescriptor_getDefaultPeopleDetector())
        self._lock = Lock()

    def detect(self, image_bgr: np.ndarray) -> List[Detection]:
        with self._lock:
            rectangles, weights = self._hog.detectMultiScale(
                image_bgr,
                hitThreshold=0.0,
                winStride=(8, 8),
                padding=(8, 8),
                scale=1.05,
                groupThreshold=2,
                useMeanshiftGrouping=False,
            )
        detections = []
        for rectangle, weight in zip(rectangles, weights):
            x, y, width, height = (int(value) for value in rectangle)
            detections.append(
                Detection(x=x, y=y, width=width, height=height, score=float(weight))
            )
        return detections
