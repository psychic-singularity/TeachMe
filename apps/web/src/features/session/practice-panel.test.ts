import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PracticePanel } from "./practice-panel";
import type { PracticeView } from "./practice-schema";

function makePractice(overrides: Partial<PracticeView>): PracticeView {
  return {
    protocolVersion: "1.0",
    practiceId: "binary_tree_v1",
    lessonId: "lesson_1",
    phase: "completed",
    activePromptId: null,
    checkMessageId: null,
    promptText: null,
    supportedExamples: [],
    spotTheFlaw: null,
    flowchart: null,
    attempts: [],
    conceptNodes: [
      {
        id: "direct_children",
        label: "Count direct children",
        prerequisiteIds: [],
        evidenceAttemptIds: [],
        state: "untested",
      },
      {
        id: "two_child_limit",
        label: "At-most-two rule (<= 2)",
        prerequisiteIds: ["direct_children"],
        evidenceAttemptIds: ["a1"],
        state: "independent",
      },
      {
        id: "transfer_hierarchy",
        label: "Classify unseen hierarchy",
        prerequisiteIds: ["two_child_limit"],
        evidenceAttemptIds: [],
        state: "untested",
      },
    ],
    endReason: "completed_independent",
    nextStep: "Try a deeper valid chain.",
    receipt: {
      initialQuote: "Yes, no node has more than two children.",
      initialVerdict: "correct",
      initialReasoning: "supported",
      initialConfidence: "sure",
      interventionShown: false,
      revisedQuote: null,
      transferVerdict: "correct",
      transferReasoning: "supported",
      transferAssistance: "independent",
      outcomeLabel: "Explained and transferred independently",
    },
    ...overrides,
  };
}

describe("PracticePanel & LearningReceipt", () => {
  it("renders distinct receipts with zero invented percentage scores", () => {
    const directHtml = renderToStaticMarkup(
      createElement(PracticePanel, { practice: makePractice({}) }),
    );
    const repairedHtml = renderToStaticMarkup(
      createElement(PracticePanel, {
        practice: makePractice({
          endReason: "completed_after_repair",
          receipt: {
            initialQuote: "Yes, every parent needs exactly two.",
            initialVerdict: "correct",
            initialReasoning: "contradicted",
            initialConfidence: "certain",
            interventionShown: true,
            revisedQuote: "B has 1 child and 1 <= 2.",
            transferVerdict: "correct",
            transferReasoning: "supported",
            transferAssistance: "independent",
            outcomeLabel: "Corrected after counterexample, then transferred",
          },
        }),
      }),
    );
    const skippedHtml = renderToStaticMarkup(
      createElement(PracticePanel, {
        practice: makePractice({
          phase: "skipped",
          endReason: "skipped",
          receipt: {
            initialQuote: null,
            initialVerdict: null,
            initialReasoning: null,
            initialConfidence: null,
            interventionShown: false,
            revisedQuote: null,
            transferVerdict: null,
            transferReasoning: null,
            transferAssistance: null,
            outcomeLabel: "Skipped — incomplete",
          },
        }),
      }),
    );

    expect(directHtml).toContain("Explained and transferred independently");
    expect(directHtml).toContain("No retry needed");
    expect(directHtml).toContain("Untested");
    expect(directHtml).toContain("Independent");
    expect(directHtml).not.toContain("%");

    expect(repairedHtml).toContain("Corrected after counterexample");
    expect(repairedHtml).toContain("B has 1 child");
    expect(repairedHtml).toContain("Shown (B → D one-child example)");
    expect(repairedHtml).not.toContain("%");

    expect(skippedHtml).toContain("Skipped — incomplete");
    expect(skippedHtml).toContain("Not submitted");
    expect(skippedHtml).toContain("Not assessed");
  });

  it("labels live model attempts as provisional hypotheses", () => {
    const html = renderToStaticMarkup(
      createElement(PracticePanel, {
        practice: makePractice({
          attempts: [
            {
              attemptId: "a1",
              promptId: "teach_back",
              phase: "awaiting_teach_back",
              conceptId: "two_child_limit",
              studentMessageId: "m1",
              checkMessageId: "c1",
              verdict: "correct",
              reasoning: "supported",
              misconceptionCode: null,
              quote: "At most 2",
              confidence: null,
              assistance: "independent",
              source: "model_hypothesis",
              sequence: 1,
            },
          ],
        }),
      }),
    );
    expect(html).toContain("Model hypothesis (provisional)");
  });
});
