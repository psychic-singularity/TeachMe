import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  classifyCalibration,
  formatDiagnosticReport,
  fromPracticeAttempt,
  fromTopicQuizEval,
  summarizeCalibration,
} from "./diagnostic-log";
import { DiagnosticLogPanel } from "./diagnostic-log-panel";

describe("classifyCalibration", () => {
  it("separates confident misconceptions, lucky guesses, calibrated gaps, and verified reasoning", () => {
    expect(classifyCalibration("correct", "contradicted", "certain")).toBe(
      "confident_misconception",
    );
    expect(classifyCalibration("correct", "missing", "sure")).toBe(
      "confident_misconception",
    );
    expect(classifyCalibration("incorrect", "supported", "certain")).toBe(
      "confident_misconception",
    );
    expect(classifyCalibration("correct", "supported", "guessing")).toBe(
      "lucky_guess",
    );
    expect(classifyCalibration("incorrect", "contradicted", "guessing")).toBe(
      "calibrated_gap",
    );
    expect(classifyCalibration("correct", "supported", "sure")).toBe("verified");
    expect(classifyCalibration("correct", "supported", "certain")).toBe(
      "verified",
    );
  });

  it("keeps untagged and ambiguous explanations out of diagnostic buckets", () => {
    expect(classifyCalibration("correct", "supported", null)).toBe(
      "unclassified",
    );
    expect(classifyCalibration("unclear", "unclear", "certain")).toBe(
      "unclassified",
    );
    expect(classifyCalibration("unassessed", "unassessed", "guessing")).toBe(
      "unclassified",
    );
  });
});

describe("Diagnostic log adapters & report", () => {
  const topicEntry = fromTopicQuizEval(
    {
      quizId: "q1",
      topic: "Classification of living beings",
      quote: "Whales are too big to be fish.",
      verdict: "correct",
      reasoning: "contradicted",
      confidence: "certain",
      misconceptionNote: "Classifying by size instead of shared traits.",
      source: "model_hypothesis",
    },
    false,
    "e1",
  );

  const practiceEntry = fromPracticeAttempt({
    attemptId: "a1",
    promptId: "teach_back",
    phase: "awaiting_teach_back",
    conceptId: "two_child_limit",
    studentMessageId: "m1",
    checkMessageId: "c1",
    verdict: "correct",
    reasoning: "supported",
    misconceptionCode: null,
    quote: "At most two direct children per node.",
    confidence: "guessing",
    assistance: "independent",
    source: "scripted_rubric",
    sequence: 1,
  });

  const revisedEntry = fromTopicQuizEval(
    {
      quizId: "q1",
      topic: "Classification of living beings",
      quote: "Mammals share lungs and warm blood.",
      verdict: "correct",
      reasoning: "supported",
      confidence: "sure",
      misconceptionNote: null,
      source: "model_hypothesis",
    },
    true,
    "e2",
  );

  it("maps quiz and guided demo attempts into plain counts and a percentage-free report", () => {
    const entries = [topicEntry, practiceEntry, revisedEntry];
    expect(revisedEntry.assistance).toBe("after_feedback");
    expect(summarizeCalibration(entries)).toEqual({
      confident_misconception: 1,
      lucky_guess: 1,
      calibrated_gap: 0,
      verified: 1,
      unclassified: 0,
    });

    const report = formatDiagnosticReport(entries);
    expect(report).toContain("Confident misconceptions: 1");
    expect(report).toContain("Whales are too big to be fish.");
    expect(report).toContain("Model hypothesis (provisional)");
    expect(report).toContain("No percentage mastery score");
    expect(report).not.toContain("%");
  });

  it("renders DiagnosticLogPanel with calibration buckets, notes, and zero invented percentages", () => {
    const html = renderToStaticMarkup(
      createElement(DiagnosticLogPanel, {
        entries: [topicEntry, practiceEntry],
        hasDynamic: true,
        onClearDynamic: () => {},
      }),
    );

    expect(html).toContain("Confident misconception");
    expect(html).toContain("Lucky guess");
    expect(html).toContain("Classification of living beings");
    expect(html).toContain("Classifying by size instead of shared traits.");
    expect(html).toContain("Model hypothesis (provisional)");
    expect(html).toContain("Guided demo");
    expect(html).toContain("Dynamic quiz");
    expect(html).not.toContain("%");
  });
});
