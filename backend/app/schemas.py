from typing import List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, Field


class BoundingBox(BaseModel):
    x: int = Field(ge=0)
    y: int = Field(ge=0)
    width: int = Field(gt=0)
    height: int = Field(gt=0)


class ApparentAgeRange(BaseModel):
    minimum: int = Field(ge=0)
    maximum: int = Field(ge=0)
    confidence: float = Field(ge=0, le=1)


class SelfReportedDemographics(BaseModel):
    race_ethnicity: Optional[str] = None
    gender_identity: Optional[str] = None
    age: Optional[int] = Field(default=None, ge=0, le=130)


class PersonResult(BaseModel):
    person_id: str
    bounding_box: BoundingBox
    detection_score: float = Field(
        description="Raw OpenCV HOG detector margin; not a calibrated probability."
    )
    detection_score_semantics: Literal["uncalibrated_hog_margin"]
    apparent_age_range: Optional[ApparentAgeRange] = None
    self_reported_demographics: SelfReportedDemographics


class ImageQuality(BaseModel):
    width: int = Field(gt=0)
    height: int = Field(gt=0)
    pixel_count: int = Field(gt=0)
    mean_luminance: float = Field(ge=0, le=255)
    laplacian_variance: float = Field(ge=0)
    warnings: List[str]


class AnalysisResponse(BaseModel):
    image_id: UUID
    processing_status: Literal["completed"]
    detector: Literal["opencv_hog_inria_default"]
    age_estimation_status: Literal["disabled"]
    image_quality: ImageQuality
    detected_people: List[PersonResult]
