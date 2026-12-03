"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ChangeEvent,
  DragEvent,
  FormEvent,
  useEffect,
  useRef,
  useState,
} from "react";

type Person = {
  person_id: string;
  bounding_box: { x: number; y: number; width: number; height: number };
  detection_score: number;
  detection_score_semantics: string;
  apparent_age_range: { minimum: number; maximum: number; confidence: number } | null;
};

type Analysis = {
  image_id: string;
  processing_status: string;
  detector: string;
  age_estimation_status: "disabled";
  image_quality: {
    width: number;
    height: number;
    pixel_count: number;
    mean_luminance: number;
    laplacian_variance: number;
    warnings: string[];
  };
  detected_people: Person[];
};

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const apiUrl =
  process.env.NEXT_PUBLIC_ANALYSIS_API_URL ?? "http://localhost:8000";

const warningLabels: Record<string, string> = {
  low_resolution: "Low resolution",
  possible_blur: "Possible blur",
  underexposed: "Underexposed",
  overexposed: "Overexposed",
};

function formatBytes(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function Home() {
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [showBoxes, setShowBoxes] = useState(true);
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);

  useEffect(() => {
    if (previewUrl) return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function chooseFile(nextFile: File | null) {
    setError(null);
    setAnalysis(null);
    setSelectedPersonId(null);
    if (!nextFile) return;
    if (nextFile.size > MAX_UPLOAD_BYTES) {
      setFile(null);
      setPreviewUrl(null);
      setError("This image is larger than the 10 MB upload limit.");
      return;
    }
    setFile(nextFile);
    setPreviewUrl(URL.createObjectURL(nextFile));
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    chooseFile(event.target.files?.[0] ?? null);
    event.target.value = "";
  }

  function onDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setIsDragging(false);
    chooseFile(event.dataTransfer.files[0] ?? null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return;

    setIsSubmitting(true);
    setError(null);
    setAnalysis(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch(`${apiUrl}/api/v1/images/analyze`, {
        method: "POST",
        body,
      });
      if (!response.ok) {
        const detail: { detail?: string } = await response.json();
        throw new Error(detail.detail ?? `Analysis failed (${response.status})`);
      }
      setAnalysis((await response.json()) as Analysis);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not connect to the analysis API.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  function clearImage() {
    setFile(null);
    setPreviewUrl(null);
    setAnalysis(null);
    setSelectedPersonId(null);
    setError(null);
  }

  const qualityWarnings =
    analysis?.image_quality.warnings.map(
      (warning) => warningLabels[warning] ?? warning.replaceAll("_", " "),
    ) ?? [];
  const luminance = analysis
    ? Math.round((analysis.image_quality.mean_luminance / 255) * 100)
    : 0;
  const sharpness = analysis
    ? analysis.image_quality.laplacian_variance
    : 0;

  return (
    <main className="app-shell">
      <header className="topbar">
        <Link className="brand" href="/" aria-label="Human Image Analysis home">
          <span className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
          </span>
          <span className="brand-name">FIELDNOTE<span> / VISION</span></span>
        </Link>
        <div className="topbar-right">
          <span className="privacy-chip">
            <span className="status-dot" />
            Private workspace
          </span>
          <span className="topbar-divider" />
          <span className="workspace-label">LOCAL SESSION</span>
        </div>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow"><span>01</span> / IMAGE ANALYSIS</p>
          <h1>See the scene.<br /><em>Not assumptions.</em></h1>
          <p className="hero-description">
            A careful workspace for image quality and person localization.
            No identity matching. No inferred demographics.
          </p>
        </div>
        <div className="hero-aside" aria-label="Current analysis capabilities">
          <div className="aside-line" />
          <p className="aside-label">CURRENTLY ENABLED</p>
          <p>Person detection</p>
          <p>Image quality signals</p>
          <p className="aside-muted">Apparent age estimation is off</p>
        </div>
      </section>

      <form className="analysis-layout" onSubmit={submit}>
        <section className="input-card" aria-labelledby="input-heading">
          <div className="card-heading">
            <div>
              <p className="eyebrow">01 / INPUT</p>
              <h2 id="input-heading">Add an image</h2>
            </div>
            <span className="card-index">SOURCE</span>
          </div>

          <input
            ref={fileInput}
            className="visually-hidden"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={onFileChange}
            aria-label="Choose a JPEG, PNG, or WebP image"
          />
          <button
            className={`dropzone${isDragging ? " is-dragging" : ""}${file ? " has-file" : ""}`}
            type="button"
            onClick={() => fileInput.current?.click()}
            onDragEnter={(event) => {
              event.preventDefault();
              setIsDragging(true);
            }}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={() => setIsDragging(false)}
            onDrop={onDrop}
          >
            <span className="upload-symbol" aria-hidden="true">
              {file ? "✓" : <UploadIcon />}
            </span>
            <span className="dropzone-title">
              {file ? file.name : "Drop an image here"}
            </span>
            <span className="dropzone-subtitle">
              {file
                ? `${formatBytes(file.size)} · ${file.type || "Image file"}`
                : "or click to browse your files"}
            </span>
            <span className="file-format">JPG&nbsp;&nbsp; PNG&nbsp;&nbsp; WEBP <i /> UP TO 10 MB</span>
          </button>

          {file ? (
            <button className="text-button clear-button" type="button" onClick={clearImage}>
              Remove image <span aria-hidden="true">×</span>
            </button>
          ) : (
            <p className="privacy-note">
              Images are not retained after analysis. Only upload images you
              are authorized to process.
            </p>
          )}

          <div className="form-actions">
            <button className="analyze-button" disabled={!file || isSubmitting}>
              {isSubmitting ? (
                <>
                  <span className="button-spinner" aria-hidden="true" />
                  <span>Analyzing image</span>
                </>
              ) : (
                <>
                  <span>Analyze image</span>
                  <span className="button-arrow" aria-hidden="true">↗</span>
                </>
              )}
            </button>
            {error && <p className="error-message" role="alert">{error}</p>}
          </div>

          <div className="consent-note">
            <span className="note-icon" aria-hidden="true">i</span>
            <p>
              Race, ethnicity, and gender identity are never inferred from
              appearance. Visual age estimation is disabled.
            </p>
          </div>
        </section>

        <section className="results-card" aria-labelledby="results-heading" aria-live="polite">
          <div className="card-heading results-heading">
            <div>
              <p className="eyebrow">02 / RESULTS</p>
              <h2 id="results-heading">
                {analysis ? "Analysis complete" : "Your image, in context"}
              </h2>
            </div>
            {analysis ? (
              <span className="result-state"><span /> COMPLETE</span>
            ) : (
              <span className="card-index">PREVIEW</span>
            )}
          </div>

          {previewUrl ? (
            <div className="image-stage">
              <Image
                src={previewUrl}
                alt="Selected image for analysis"
                fill
                sizes="(max-width: 760px) 100vw, 65vw"
                unoptimized
                priority
              />
              {analysis && showBoxes && (
                <svg
                  className="detection-overlay"
                  viewBox={`0 0 ${analysis.image_quality.width} ${analysis.image_quality.height}`}
                  role="img"
                  aria-label={`${analysis.detected_people.length} people detected`}
                >
                  {analysis.detected_people.map((person) => {
                    const selected = person.person_id === selectedPersonId;
                    return (
                      <g
                        key={person.person_id}
                        className={selected ? "box-selected" : ""}
                        onMouseEnter={() => setSelectedPersonId(person.person_id)}
                        onMouseLeave={() => setSelectedPersonId(null)}
                      >
                        <rect
                          x={person.bounding_box.x}
                          y={person.bounding_box.y}
                          width={person.bounding_box.width}
                          height={person.bounding_box.height}
                        />
                        <text
                          x={person.bounding_box.x}
                          y={Math.max(17, person.bounding_box.y - 7)}
                        >
                          {person.person_id}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              )}
              {analysis && (
                <div className="image-badge">
                  <span className="status-dot" />
                  {analysis.detected_people.length}{" "}
                  {analysis.detected_people.length === 1 ? "person" : "people"}
                </div>
              )}
            </div>
          ) : (
            <div className="empty-stage">
              <div className="empty-art" aria-hidden="true">
                <span className="empty-frame empty-frame-one" />
                <span className="empty-frame empty-frame-two" />
                <span className="empty-cross">+</span>
              </div>
              <p className="empty-title">A clearer view starts here.</p>
              <p className="empty-copy">
                Add an image to inspect quality signals and person locations.
              </p>
            </div>
          )}

          {analysis ? (
            <div className="results-details">
              <div className="results-toolbar">
                <div className="result-count">
                  <strong>{String(analysis.detected_people.length).padStart(2, "0")}</strong>
                  <span>PEOPLE FOUND</span>
                </div>
                <button
                  className={`toggle-button${showBoxes ? " is-on" : ""}`}
                  type="button"
                  onClick={() => setShowBoxes((visible) => !visible)}
                  aria-pressed={showBoxes}
                >
                  <span className="toggle-track"><span /></span>
                  Boxes {showBoxes ? "on" : "off"}
                </button>
              </div>

              <div className="metrics-grid">
                <MetricCard
                  label="Image dimensions"
                  value={`${analysis.image_quality.width} × ${analysis.image_quality.height}`}
                  detail={`${(analysis.image_quality.pixel_count / 1_000_000).toFixed(2)} megapixels`}
                />
                <MetricCard
                  label="Mean luminance"
                  value={`${analysis.image_quality.mean_luminance.toFixed(0)} / 255`}
                  detail={`${luminance}% relative level`}
                  progress={luminance}
                />
                <MetricCard
                  label="Sharpness signal"
                  value={sharpness.toFixed(1)}
                  detail="Laplacian variance · raw metric"
                />
              </div>

              <div className="detection-section">
                <div className="section-rule">
                  <span>DETECTED PEOPLE</span>
                  <span>{analysis.detected_people.length.toString().padStart(2, "0")}</span>
                </div>
                {analysis.detected_people.length ? (
                  <div className="people-list">
                    {analysis.detected_people.map((person) => (
                      <button
                        className={`person-row${selectedPersonId === person.person_id ? " is-selected" : ""}`}
                        type="button"
                        key={person.person_id}
                        onMouseEnter={() => setSelectedPersonId(person.person_id)}
                        onMouseLeave={() => setSelectedPersonId(null)}
                        onFocus={() => setSelectedPersonId(person.person_id)}
                        onBlur={() => setSelectedPersonId(null)}
                      >
                        <span className="person-avatar" aria-hidden="true">
                          <PersonIcon />
                        </span>
                        <span className="person-info">
                          <strong>{person.person_id}</strong>
                          <span>
                            {person.bounding_box.width} × {person.bounding_box.height}px
                          </span>
                        </span>
                        <span className="person-score">
                          <strong>{person.detection_score.toFixed(2)}</strong>
                          <span>RAW SCORE</span>
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="no-detections">
                    No people localized. This baseline detector can miss people,
                    especially in non-upright or occluded poses.
                  </p>
                )}
              </div>

              <div className={`quality-note${qualityWarnings.length ? " has-warnings" : ""}`}>
                <span className="quality-note-icon" aria-hidden="true">
                  {qualityWarnings.length ? "!" : "✓"}
                </span>
                <div>
                  <strong>
                    {qualityWarnings.length ? "Review image quality" : "No basic quality flags"}
                  </strong>
                  <p>
                    {qualityWarnings.length
                      ? qualityWarnings.join(" · ")
                      : "Blur and exposure checks found no obvious issues."}
                  </p>
                </div>
              </div>
              <p className="score-disclaimer">
                Detector scores are uncalibrated model margins, not probabilities.
                Age-range estimation is disabled.
              </p>
            </div>
          ) : (
            <div className="preview-footer">
              <span><span className="tiny-lock" aria-hidden="true">⌑</span> PRIVATE BY DESIGN</span>
              <span>JPEG · PNG · WEBP</span>
            </div>
          )}
        </section>
      </form>

      <footer className="page-footer">
        <span>FIELDNOTE / VISION</span>
        <span>PERSON LOCALIZATION · NO IDENTITY INFERENCE</span>
      </footer>
    </main>
  );
}

function MetricCard({
  label,
  value,
  detail,
  progress,
}: {
  label: string;
  value: string;
  detail: string;
  progress?: number;
}) {
  return (
    <div className="metric-card">
      <span className="metric-label">{label}</span>
      <strong className="metric-value">{value}</strong>
      {progress !== undefined ? (
        <span
          className="metric-progress"
          role="img"
          aria-label={`Relative luminance ${progress}%`}
        >
          <span style={{ width: `${progress}%` }} />
        </span>
      ) : (
        <span className="metric-detail">{detail}</span>
      )}
      {progress !== undefined && <span className="metric-detail">{detail}</span>}
    </div>
  );
}

function UploadIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 15.5v3A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-3" />
    </svg>
  );
}

function PersonIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="8" r="3.1" />
      <path d="M5.5 20c.5-3.5 2.8-5.3 6.5-5.3s6 1.8 6.5 5.3" />
    </svg>
  );
}
