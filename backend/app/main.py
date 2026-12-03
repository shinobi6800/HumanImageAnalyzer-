from functools import lru_cache

from fastapi import Depends, FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from starlette.concurrency import run_in_threadpool
from starlette.responses import JSONResponse

from app.config import Settings
from app.pipeline import ImageAnalyzer, ImageTooLargeError, InvalidImageError
from app.schemas import AnalysisResponse


@lru_cache()
def get_settings():
    return Settings.from_env()


@lru_cache()
def get_analyzer():
    return ImageAnalyzer(max_image_pixels=get_settings().max_image_pixels)


app = FastAPI(
    title="Human Image Analysis API",
    version="0.1.0",
    description=(
        "Local analysis API for image quality and person localization. "
        "Demographic attributes are never inferred."
    ),
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=list(get_settings().allowed_origins),
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.middleware("http")
async def protect_upload_size(request, call_next):
    if request.url.path == "/api/v1/images/analyze":
        content_length = request.headers.get("content-length")
        if content_length:
            try:
                size = int(content_length)
            except ValueError:
                return JSONResponse(status_code=400, content={"detail": "Invalid Content-Length"})
            if size > get_settings().max_upload_bytes + 64 * 1024:
                return JSONResponse(status_code=413, content={"detail": "Image upload is too large"})
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@app.get("/health")
def health():
    return {
        "status": "ok",
        "detector": "opencv_hog_inria_default",
        "age_estimation": "disabled",
    }


@app.post("/api/v1/images/analyze", response_model=AnalysisResponse)
async def analyze_image(
    file: UploadFile = File(...),
    analyzer: ImageAnalyzer = Depends(get_analyzer),
):
    content = await file.read(get_settings().max_upload_bytes + 1)
    if len(content) > get_settings().max_upload_bytes:
        raise HTTPException(status_code=413, detail="Image upload is too large")
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded image is empty")
    try:
        return await run_in_threadpool(analyzer.analyze, content)
    except ImageTooLargeError as error:
        raise HTTPException(status_code=413, detail=str(error)) from error
    except InvalidImageError as error:
        raise HTTPException(status_code=415, detail=str(error)) from error
