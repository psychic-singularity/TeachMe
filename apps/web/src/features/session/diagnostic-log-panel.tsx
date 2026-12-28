"use client";

import { useMemo, useState } from "react";
import {
  CALIBRATION_META,
  formatDiagnosticReport,
  summarizeCalibration,
  type CalibrationBucket,
  type DiagnosticLogEntry,
} from "./diagnostic-log";

type FilterMode =
  | "all"
  | "confident_traps"
  | "lucky"
  | "calibrated"
  | "verified"
  | "misconceptions";

const ASSISTANCE_LABEL: Record<string, string> = {
  independent: "Independent",
  prompted: "Prompted",
  after_feedback: "Assisted",
};

const PRIMARY_BUCKETS: ReadonlyArray<{
  bucket: Exclude<CalibrationBucket, "unclassified">;
  filter: FilterMode;
}> = [
  { bucket: "confident_misconception", filter: "confident_traps" },
  { bucket: "lucky_guess", filter: "lucky" },
  { bucket: "calibrated_gap", filter: "calibrated" },
  { bucket: "verified", filter: "verified" },
];

const SEGMENT_ORDER: ReadonlyArray<CalibrationBucket> = [
  "confident_misconception",
  "lucky_guess",
  "calibrated_gap",
  "verified",
  "unclassified",
];

function BucketIcon({ bucket }: { bucket: CalibrationBucket }) {
  if (bucket === "confident_misconception") {
    return (
      <svg viewBox="0 0 18 18" width="15" height="15" fill="none" aria-hidden="true">
        <path
          d="M9 2.6 15.8 14.4H2.2L9 2.6Z"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <path
          d="M9 7v3.4M9 12.4v.2"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (bucket === "lucky_guess") {
    return (
      <svg viewBox="0 0 18 18" width="15" height="15" fill="none" aria-hidden="true">
        <path
          d="M9 2.5 10.7 6.8 15.3 7.2 11.8 10.2 12.9 14.8 9 12.3 5.1 14.8 6.2 10.2 2.7 7.2 7.3 6.8 9 2.5Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (bucket === "calibrated_gap") {
    return (
      <svg viewBox="0 0 18 18" width="15" height="15" fill="none" aria-hidden="true">
        <circle cx="9" cy="9" r="6.3" stroke="currentColor" strokeWidth="1.65" />
        <path
          d="M7.2 7.2a1.9 1.9 0 0 1 3.7.5c0 1.2-1.9 1.6-1.9 2.7M9 12.8v.2"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 18 18" width="15" height="15" fill="none" aria-hidden="true">
      <circle cx="9" cy="9" r="6.3" stroke="currentColor" strokeWidth="1.65" />
      <path
        d="M6.2 9.2 8.2 11.2 12 7"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DiagnosticLogPanel({
  entries,
  hasDynamic,
  onClearDynamic,
}: {
  entries: DiagnosticLogEntry[];
  hasDynamic: boolean;
  onClearDynamic: () => void;
}) {
  const [filter, setFilter] = useState<FilterMode>("all");
  const counts = useMemo(() => summarizeCalibration(entries), [entries]);

  const filtered = useMemo(() => {
    const ordered = [...entries].reverse();
    if (filter === "confident_traps") {
      return ordered.filter((e) => e.calibration === "confident_misconception");
    }
    if (filter === "lucky") {
      return ordered.filter((e) => e.calibration === "lucky_guess");
    }
    if (filter === "calibrated") {
      return ordered.filter((e) => e.calibration === "calibrated_gap");
    }
    if (filter === "verified") {
      return ordered.filter((e) => e.calibration === "verified");
    }
    if (filter === "misconceptions") {
      return ordered.filter(
        (e) =>
          Boolean(e.misconceptionNote) ||
          e.reasoning === "contradicted" ||
          e.reasoning === "missing" ||
          e.verdict === "incorrect",
      );
    }
    return ordered;
  }, [entries, filter]);

  if (entries.length === 0) return null;

  function downloadLog() {
    const blob = new Blob([formatDiagnosticReport(entries)], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "chalktalk-diagnostic-log.txt";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section
      className="diag-panel"
      aria-label="Confidence calibration and session misconception log"
    >
      <div className="diag-head">
        <div>
          <span className="diag-eyebrow">
            <span className="diag-eyebrow-dot" aria-hidden="true" />
            UNDERSTAND &amp; DIAGNOSE · SESSION LOG
          </span>
          <h2>Confidence calibration &amp; misconceptions</h2>
          <p className="diag-sub">
            Plain counts across every topic tested this session — click any
            card to filter. Never a guessed mastery score.
          </p>
        </div>
        <div className="diag-head-actions">
          <button type="button" className="diag-btn" onClick={downloadLog}>
            <svg
              viewBox="0 0 16 16"
              width="13"
              height="13"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M8 2.5v7.2M5.2 7.2 8 10l2.8-2.8M3 12.8h10"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Download log
          </button>
          {hasDynamic && (
            <button
              type="button"
              className="diag-btn diag-btn--ghost"
              onClick={onClearDynamic}
            >
              Clear quiz log
            </button>
          )}
        </div>
      </div>

      <div
        className="diag-strip"
        role="img"
        aria-label={`Distribution across ${entries.length} recorded responses`}
      >
        {SEGMENT_ORDER.map((bucket) =>
          counts[bucket] > 0 ? (
            <span
              key={bucket}
              className={`diag-strip-seg diag-strip-seg--${CALIBRATION_META[bucket].tone}`}
              style={{ flexGrow: counts[bucket] }}
              title={`${CALIBRATION_META[bucket].label}: ${counts[bucket]}`}
            />
          ) : null,
        )}
      </div>

      <div className="diag-buckets" role="group" aria-label="Calibration counts">
        {PRIMARY_BUCKETS.map(({ bucket, filter: targetFilter }) => {
          const meta = CALIBRATION_META[bucket];
          const count = counts[bucket];
          const active = filter === targetFilter;
          return (
            <button
              key={bucket}
              type="button"
              aria-pressed={active}
              className={`diag-bucket diag-bucket--${meta.tone}${count === 0 ? " diag-bucket--empty" : ""}${active ? " diag-bucket--active" : ""}`}
              data-calibration-bucket={bucket}
              onClick={() =>
                setFilter((cur) => (cur === targetFilter ? "all" : targetFilter))
              }
            >
              <div className="diag-bucket-top">
                <span className={`diag-bucket-icon diag-bucket-icon--${meta.tone}`}>
                  <BucketIcon bucket={bucket} />
                </span>
                <strong className="diag-bucket-count">{count}</strong>
              </div>
              <span className="diag-bucket-label">{meta.label}</span>
              <p className="diag-bucket-hint">{meta.shortHint}</p>
            </button>
          );
        })}
      </div>

      {counts.unclassified > 0 && (
        <p className="diag-unclassified-note">
          {counts.unclassified}{" "}
          {counts.unclassified === 1 ? "entry is" : "entries are"} untagged or
          unclear (skipped confidence or ambiguous reasoning) and kept out of
          the four buckets.
        </p>
      )}

      <div className="diag-filter-row" role="group" aria-label="Filter log">
        {(
          [
            ["all", `All (${entries.length})`],
            [
              "confident_traps",
              `Confident traps (${counts.confident_misconception})`,
            ],
            ["lucky", `Lucky guesses (${counts.lucky_guess})`],
            ["misconceptions", "Gaps & misconceptions"],
          ] as const
        ).map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            className="diag-filter-chip"
            aria-pressed={filter === mode}
            onClick={() => setFilter(mode)}
          >
            {label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="diag-empty-filter">
          No entries match this filter yet.
        </p>
      ) : (
        <ul className="diag-list">
          {filtered.map((entry) => {
            const meta = CALIBRATION_META[entry.calibration];
            return (
              <li
                key={entry.id}
                className={`diag-entry diag-entry--${meta.tone}`}
              >
                <div className="diag-entry-head">
                  <div className="diag-entry-titles">
                    <strong>{entry.topic}</strong>
                    <span className="diag-kind-tag">
                      {entry.attemptKind === "guided_demo"
                        ? "Guided demo"
                        : "Dynamic quiz"}
                    </span>
                  </div>
                  <span className={`diag-pill diag-pill--${meta.tone}`}>
                    {meta.label}
                  </span>
                </div>
                <blockquote className="diag-quote">
                  &ldquo;{entry.quote}&rdquo;
                </blockquote>
                <div className="diag-entry-meta">
                  <span>
                    {entry.verdict} / {entry.reasoning}
                  </span>
                  {entry.confidence && (
                    <span>Confidence: {entry.confidence}</span>
                  )}
                  {entry.assistance && (
                    <span>
                      {ASSISTANCE_LABEL[entry.assistance] ?? entry.assistance}
                    </span>
                  )}
                  <span
                    className={
                      entry.source === "model_hypothesis"
                        ? "diag-meta-provisional"
                        : undefined
                    }
                  >
                    {entry.source === "model_hypothesis"
                      ? "Model hypothesis (provisional)"
                      : "Scripted rubric"}
                  </span>
                </div>
                {entry.misconceptionNote && (
                  <p className="diag-rule-watch">
                    <span className="diag-rule-tag">Rule to watch</span>
                    <strong>{entry.misconceptionNote}</strong>
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

