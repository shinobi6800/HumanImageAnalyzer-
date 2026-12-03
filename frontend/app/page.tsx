"use client";

import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";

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
    mean_luminance: number;
    laplacian_variance: number;
    warnings: string[];
  };
  detected_people: Person[];
};

const apiUrl =
  process.env.NEXT_PUBLIC_ANALYSIS_API_URL ?? "http://localhost:8000";

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (previewUrl) return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null;
    setFile(selected);
    setPreviewUrl(selected ? URL.createObjectURL(selected) : null);
    setAnalysis(null);
    setError(null);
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

  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand" href="/" aria-label="Human Image Analysis home">
          <span className="brand-mark">H</span>
          <span>Human Image Analysis</span>
        </Link>
        <span className="environment-tag">LOCAL WORKSPACE</span>
      </header>

      <section className="intro">
        <p className="eyebrow">IMAGE WORKSPACE / ANALYSIS</p>
        <h1>Person localization, with clear limits.</h1>
        <p className="intro-copy">
          Inspect image quality and locate people. Uploaded files are processed
          for analysis and not retained by this first release.
        </p>
      </section>

      <section className="workspace" aria-label="Image analysis">
        <form className="upload-panel" onSubmit={submit}>
          <div className="panel-heading">
            <div>
              <p className="eyebrow">01 / SOURCE IMAGE</p>
              <h2>Select an image</h2>
            </div>
            <span className="step-number">01</span>
          </div>
          <label className="dropzone" htmlFor="image-upload">
            <span className="upload-icon" aria-hidden="true">↑</span>
            <strong>{file ? file.name : "Choose a JPEG, PNG, or WebP"}</strong>
            <span>Maximum upload size: 10 MB</span>
            <input
              id="image-upload"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={chooseFile}
            />
          </label>
          <p className="privacy-note">
            Images are not retained after analysis. Do not upload images without
            authorization.
          </p>
          <button className="analyze-button" disabled={!file || isSubmitting}>
            {isSubmitting ? "Analyzing…" : "Analyze image"}
            <span aria-hidden="true">↗</span>
          </button>
          {error && <p className="error-message" role="alert">{error}</p>}
        </form>

        <section className="results-panel" aria-live="polite">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">02 / ANALYSIS</p>
              <h2>{analysis ? "Detection results" : "Results appear here"}</h2>
            </div>
            <span className="step-number">02</span>
          </div>
          {previewUrl ? (
            <div className="image-stage">
              {/* Native image sizing lets the SVG viewBox match source pixels. */}
              <Image
                src={previewUrl}
                alt="Selected image for analysis"
                fill
                sizes="(max-width: 760px) 100vw, 65vw"
                unoptimized
              />
              {analysis && (
                <svg
                  className="detection-overlay"
                  viewBox={`0 0 ${analysis.image_quality.width} ${analysis.image_quality.height}`}
                  role="img"
                  aria-label={`${analysis.detected_people.length} people detected`}
                >
                  {analysis.detected_people.map((person) => (
                    <g key={person.person_id}>
                      <rect
                        x={person.bounding_box.x}
                        y={person.bounding_box.y}
                        width={person.bounding_box.width}
                        height={person.bounding_box.height}
                      />
                      <text
                        x={person.bounding_box.x}
                        y={Math.max(14, person.bounding_box.y - 5)}
                      >
                        {person.person_id}
                      </text>
                    </g>
                  ))}
                </svg>
              )}
            </div>
          ) : (
            <div className="empty-preview">
              <span className="empty-grid" aria-hidden="true">＋</span>
              <p>Your selected image will be previewed here.</p>
            </div>
          )}
          {analysis && (
            <div className="result-summary">
              <div className="summary-head">
                <strong>{analysis.detected_people.length} people detected</strong>
                <span>{analysis.image_quality.width} × {analysis.image_quality.height}</span>
              </div>
              <p>
                Quality signals:{" "}
                {analysis.image_quality.warnings.length
                  ? analysis.image_quality.warnings.join(", ").replaceAll("_", " ")
                  : "no basic quality warnings"}
              </p>
              <p>
                Age estimation is disabled. Detector scores are raw, uncalibrated
                model margins—not probabilities.
              </p>
            </div>
          )}
        </section>
      </section>

      <footer className="disclaimer">
        <span className="disclaimer-mark">i</span>
        <p>
          This tool does not infer race, ethnicity, or gender identity. Apparent
          age estimates are not available in this release. Person detection may
          miss people and is not an identity or demographic assessment.
        </p>
      </footer>
    </main>
  );
}
