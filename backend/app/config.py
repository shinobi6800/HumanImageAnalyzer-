import os
from dataclasses import dataclass
from typing import Tuple


@dataclass(frozen=True)
class Settings:
    max_upload_bytes: int = 10 * 1024 * 1024
    max_image_pixels: int = 30_000_000
    allowed_origins: Tuple[str, ...] = (
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    )

    @classmethod
    def from_env(cls) -> "Settings":
        max_upload_bytes = int(os.getenv("MAX_UPLOAD_BYTES", str(cls.max_upload_bytes)))
        max_image_pixels = int(os.getenv("MAX_IMAGE_PIXELS", str(cls.max_image_pixels)))
        origins = tuple(
            origin.strip()
            for origin in os.getenv(
                "ALLOWED_ORIGINS", ",".join(cls.allowed_origins)
            ).split(",")
            if origin.strip()
        )
        if max_upload_bytes <= 0 or max_image_pixels <= 0:
            raise ValueError("Upload byte and pixel limits must be positive")
        return cls(
            max_upload_bytes=max_upload_bytes,
            max_image_pixels=max_image_pixels,
            allowed_origins=origins,
        )
