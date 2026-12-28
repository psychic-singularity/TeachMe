import type { PracticeView } from "./practice-schema";

const ASSISTANCE_LABEL: Record<string, string> = {
  independent: "Independent",
  prompted: "Prompted",
  after_feedback: "Assisted",
};

export function LearningReceipt({ practice }: { practice: PracticeView }) {
  const receipt = practice.receipt;
  if (!receipt) return null;

  const hasModelSource = practice.attempts.some(
    (attempt) => attempt.source === "model_hypothesis",
  );
  const hasRuleSource = practice.attempts.some(
    (attempt) => attempt.source === "scripted_rubric",
  );
  const source = hasModelSource
    ? "Model hypothesis (provisional)" +
      (hasRuleSource ? " + scripted rubric" : "")
    : "Scripted rubric";
  const transferLabel = receipt.transferVerdict
    ? `${receipt.transferVerdict} / ${receipt.transferReasoning ?? "unassessed"}${
        receipt.transferAssistance
          ? ` · ${ASSISTANCE_LABEL[receipt.transferAssistance] ?? receipt.transferAssistance}`
          : ""
      }`
    : "Not assessed";

  const transfer = [...practice.attempts]
    .reverse()
    .find((attempt) => attempt.conceptId === "transfer_hierarchy");
  const record = [
    "ChalkTalk AI · Binary trees",
    receipt.outcomeLabel,
    source,
    ...practice.attempts.map((a) =>
      [
        a.sequence + ". " + a.quote,
        a.verdict,
        a.reasoning,
        ASSISTANCE_LABEL[a.assistance],
        a.confidence,
        a.source,
      ]
        .filter(Boolean)
        .join(" · "),
    ),
    practice.nextStep,
  ]
    .filter(Boolean)
    .join("\n\n");
  return (
    <section
      className="learning-receipt"
      aria-label="Learning receipt"
      data-end-reason={practice.endReason ?? "in_progress"}
    >
      <div className="receipt-header">
        <div>
          <span className="receipt-eyebrow">LEARNING RECEIPT</span>
          <h3>{receipt.outcomeLabel}</h3>
        </div>
        <span className="receipt-source">{source}</span>
      </div>

      <dl className="receipt-grid">
        <div className="receipt-row">
          <dt>First explanation</dt>
          <dd>
            {receipt.initialQuote ? (
              <>
                <q>{receipt.initialQuote}</q>
                <span className="receipt-meta">
                  Answer {receipt.initialVerdict ?? "unassessed"} · Reasoning{" "}
                  {receipt.initialReasoning ?? "unassessed"}
                  {receipt.initialConfidence
                    ? ` · ${receipt.initialConfidence}`
                    : ""}
                </span>
              </>
            ) : (
              <span className="receipt-muted">Not submitted</span>
            )}
          </dd>
        </div>

        <div className="receipt-row">
          <dt>Visual counterexample</dt>
          <dd>
            {receipt.interventionShown
              ? "Shown (B → D one-child example)"
              : practice.endReason === "completed_independent" &&
                  !receipt.revisedQuote
                ? "No retry needed"
                : "Not shown"}
          </dd>
        </div>

        {receipt.revisedQuote && (
          <div className="receipt-row">
            <dt>Revised explanation</dt>
            <dd>
              <q>{receipt.revisedQuote}</q>
            </dd>
          </div>
        )}

        <div className="receipt-row">
          <dt>Unseen transfer</dt>
          <dd>
            {transfer && <q>{transfer.quote}</q>}
            <span className="receipt-meta">{transferLabel}</span>
          </dd>
        </div>

        {practice.nextStep && (
          <div className="receipt-row receipt-row--next">
            <dt>Next step</dt>
            <dd>{practice.nextStep}</dd>
          </div>
        )}
      </dl>
      {practice.endReason && practice.attempts.length > 0 && (
        <button
          type="button"
          className="lw-inline-link"
          onClick={() => {
            const link = document.createElement("a");
            link.download = "chalktalk-binary-trees.txt";
            link.href =
              "data:text/plain;charset=utf-8," + encodeURIComponent(record);
            link.click();
          }}
        >
          Save my learning receipt
        </button>
      )}

      <p className="receipt-footnote">
        Session-only evidence. No percentage score or long-term profile stored.
      </p>
    </section>
  );
}
