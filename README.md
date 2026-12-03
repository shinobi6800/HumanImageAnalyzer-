# Human Image Analysis

An incrementally built, privacy-conscious platform for person localization and
image-quality analysis. This repository currently contains the first local
vertical slice: a FastAPI image-analysis endpoint and a Next.js dashboard.

## Current capabilities and limits

- Accepts JPEG, PNG, and WebP uploads with byte and pixel-count limits.
- Corrects EXIF orientation, computes basic luminance/sharpness signals, and
  detects people with OpenCV's built-in HOG baseline.
- Returns image-local temporary person IDs and clipped pixel bounding boxes.
- Does not persist images or results; multipart uploads may be briefly spooled
  by the web framework while requests are parsed.
- Reports HOG margins as uncalibrated detector scores, not probabilities.
- Apparent-age estimation is disabled. Race/ethnicity and gender identity are
  never inferred from appearance.
- The current API is an unauthenticated local-development service. Do not
  expose it to the public internet.

See [model selection](docs/model-selection.md) for detector trade-offs and the
evaluation gate before choosing production models.

## Run locally

Python 3.9+ and Node.js 20+ are required.

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -e '.[test]'
uvicorn app.main:app --app-dir backend --reload --port 8000
```

In another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`. The API is documented at
`http://localhost:8000/docs`. To change API limits or the allowed frontend
origin, export the variables from `.env.example` in the API process environment
before starting the API.

## Tests and checks

```bash
pytest
cd frontend
npm run typecheck
npm run lint
npm run build
```

Docker Compose is provided for local API and dashboard containers:

```bash
docker compose up --build
```

## Next implementation stages

1. Add authentication, authorization, consent records, and audit events before
   any shared or hosted deployment.
2. Add PostgreSQL metadata, private S3-compatible storage, retention/deletion
   workflows, Redis, and Celery for asynchronous batch processing.
3. Benchmark detector candidates on authorized data and representative
   conditions; document accuracy, calibration, latency, throughput, and
   licensing before replacing the baseline.
4. Add age-band estimation only after model and dataset review, evaluation,
   calibration, and explicit abstention criteria.
5. Add history, batch jobs, model management, operational metrics, and
   deployment automation.
