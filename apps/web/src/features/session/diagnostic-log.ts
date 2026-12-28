import type { PracticeAttempt, PracticeConfidence } from "./practice-schema";

export type CalibrationBucket =
  | "confident_misconception"
  | "lucky_guess"
  | "calibrated_gap"
  | "verified"
  | "unclassified";

export type CalibrationMeta = {
  label: string;
  shortHint: string;
  tone: "danger" | "warn" | "info" | "ok" | "muted";
};

export const CALIBRATION_META: Record<CalibrationBucket, CalibrationMeta> = {
  confident_misconception: {
    label: "Confident misconception",
    shortHint: "High confidence with broken reasoning — recheck with a counterexample.",
    tone: "danger",
  },
  lucky_guess: {
    label: "Lucky guess",
    shortHint: "Valid reasoning while guessing — confirm on a fresh case.",
    tone: "warn",
  },
  calibrated_gap: {
    label: "Calibrated gap",
    shortHint: "Unsure and reasoning broke — accurate self-awareness.",
    tone: "info",
  },
  verified: {
    label: "Reasoning supported",
    shortHint: "Confident answer with supporting evidence. AI assessments are provisional.",
    tone: "ok",
  },
  unclassified: {
    label: "Untagged / unclear",
    shortHint: "Confidence was skipped or reasoning stayed unclear.",
    tone: "muted",
  },
};

export const MISCONCEPTION_CODE_LABELS: Record<
  NonNullable<PracticeAttempt["misconceptionCode"]>,
  string
> = {
  exactly_two: "Assumed every parent needs exactly 2 children.",
  counts_descendants: "Counted all descendants instead of direct children.",
  depth_as_branching: "Confused tree depth with the branching limit.",
  leaf_invalid: "Treated a leaf node (0 children) as invalid.",
};

export type DiagnosticLogEntry = {
  id: string;
  topic: string;
  quote: string;
  verdict: "correct" | "incorrect" | "unclear" | "unassessed";
  reasoning: "supported" | "contradicted" | "missing" | "unclear" | "unassessed";
  confidence: PracticeConfidence | null;
  calibration: CalibrationBucket;
  misconceptionNote: string | null;
  source: "scripted_rubric" | "model_hypothesis";
  assistance: "independent" | "prompted" | "after_feedback" | null;
  attemptKind: "dynamic_quiz" | "guided_demo";
};

export type CalibrationCounts = Record<CalibrationBucket, number>;

/**
 * Classify confidence calibration without forcing untagged or ambiguous
 * responses into either misconception or verified buckets.
 */
export function classifyCalibration(
  verdict: DiagnosticLogEntry["verdict"],
  reasoning: DiagnosticLogEntry["reasoning"],
  confidence: PracticeConfidence | null | undefined,
): CalibrationBucket {
  if (!confidence) return "unclassified";

  const isValid = verdict === "correct" && reasoning === "supported";
  const isBroken =
    verdict === "incorrect" ||
    reasoning === "contradicted" ||
    reasoning === "missing";

  if (!isValid && !isBroken) return "unclassified";

  const isConfident = confidence === "sure" || confidence === "certain";
  if (isConfident && isBroken) return "confident_misconception";
  if (confidence === "guessing" && isValid) return "lucky_guess";
  if (confidence === "guessing" && isBroken) return "calibrated_gap";
  if (isConfident && isValid) return "verified";
  return "unclassified";
}

export function fromTopicQuizEval(
  evalResult: {
    quizId: string;
    topic: string;
    quote: string;
    verdict: "correct" | "incorrect" | "unclear";
    reasoning: "supported" | "contradicted" | "missing" | "unclear";
    confidence?: PracticeConfidence | null;
    misconceptionNote?: string | null;
    source: "scripted_rubric" | "model_hypothesis";
  },
  isRevision: boolean,
  entryId: string,
): DiagnosticLogEntry {
  const confidence = evalResult.confidence ?? null;
  return {
    id: entryId,
    topic: evalResult.topic,
    quote: evalResult.quote,
    verdict: evalResult.verdict,
    reasoning: evalResult.reasoning,
    confidence,
    calibration: classifyCalibration(
      evalResult.verdict,
      evalResult.reasoning,
      confidence,
    ),
    misconceptionNote: evalResult.misconceptionNote?.trim() || null,
    source: evalResult.source,
    assistance: isRevision ? "after_feedback" : "independent",
    attemptKind: "dynamic_quiz",
  };
}

const CONCEPT_LABEL_BY_ID: Record<string, string> = {
  direct_children: "Binary tree · direct children",
  two_child_limit: "Binary tree · at-most-two rule",
  transfer_hierarchy: "Binary tree · unseen transfer",
};

export function fromPracticeAttempt(
  attempt: PracticeAttempt,
): DiagnosticLogEntry {
  const confidence = attempt.confidence ?? null;
  return {
    id: `practice:${attempt.attemptId}`,
    topic: CONCEPT_LABEL_BY_ID[attempt.conceptId] ?? "Binary tree",
    quote: attempt.quote,
    verdict: attempt.verdict,
    reasoning: attempt.reasoning,
    confidence,
    calibration: classifyCalibration(
      attempt.verdict,
      attempt.reasoning,
      confidence,
    ),
    misconceptionNote: attempt.misconceptionCode
      ? MISCONCEPTION_CODE_LABELS[attempt.misconceptionCode]
      : null,
    source: attempt.source,
    assistance: attempt.assistance,
    attemptKind: "guided_demo",
  };
}

export function summarizeCalibration(
  entries: DiagnosticLogEntry[],
): CalibrationCounts {
  const counts: CalibrationCounts = {
    confident_misconception: 0,
    lucky_guess: 0,
    calibrated_gap: 0,
    verified: 0,
    unclassified: 0,
  };
  for (const entry of entries) {
    counts[entry.calibration] += 1;
  }
  return counts;
}

export function formatDiagnosticReport(entries: DiagnosticLogEntry[]): string {
  const counts = summarizeCalibration(entries);
  const header = [
    "TeachMe · Session Diagnostic Log",
    `Entries recorded: ${entries.length}`,
    `Confident misconceptions: ${counts.confident_misconception} | Lucky guesses: ${counts.lucky_guess} | Calibrated gaps: ${counts.calibrated_gap} | Reasoning supported: ${counts.verified} | Untagged or unclear: ${counts.unclassified}`,
    "Session-only evidence. No percentage mastery score is computed.",
  ];

  const items = entries.map((entry, index) => {
    const meta = CALIBRATION_META[entry.calibration];
    const sourceLabel =
      entry.source === "model_hypothesis"
        ? "Model hypothesis (provisional)"
        : "Scripted rubric";
    return [
      `${index + 1}. ${entry.topic} [${meta.label}]`,
      `   Quote: "${entry.quote}"`,
      `   Result: ${entry.verdict} / ${entry.reasoning}${entry.confidence ? ` · ${entry.confidence}` : ""}${entry.assistance ? ` · ${entry.assistance}` : ""} · ${sourceLabel}`,
      ...(entry.misconceptionNote
        ? [`   Rule to watch: ${entry.misconceptionNote}`]
        : []),
    ].join("\n");
  });

  return [...header, "", ...items].join("\n");
}
