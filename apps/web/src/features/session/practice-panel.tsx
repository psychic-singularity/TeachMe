import type { PracticeConceptNode, PracticeView } from "./practice-schema";
import { LearningReceipt } from "./learning-receipt";

const STATE_META: Record<
  PracticeConceptNode["state"],
  { label: string; tone: string }
> = {
  untested: { label: "Untested", tone: "untested" },
  needs_review: { label: "Needs review", tone: "review" },
  assisted: { label: "Assisted", tone: "assisted" },
  independent: { label: "Independent", tone: "independent" },
};

export function PracticePanel({ practice }: { practice: PracticeView }) {
  return (
    <section
      className="practice-panel"
      aria-label="Understanding map and receipt"
    >
      <div className="concept-stepper-head">
        <span className="concept-eyebrow">UNDERSTANDING MAP</span>
        <span className="concept-note">
          Prerequisites only update from your own answers
        </span>
      </div>
      <ol className="concept-stepper">
        {practice.conceptNodes.map((node, idx) => {
          const meta = STATE_META[node.state];
          return (
            <li
              key={node.id}
              className={`concept-node concept-node--${meta.tone}`}
              data-concept-state={node.state}
            >
              <span className="concept-index" aria-hidden="true">
                {idx + 1}
              </span>
              <div className="concept-body">
                <strong>{node.label}</strong>
                <span className="concept-state-label">
                  {meta.label}
                  {node.evidenceAttemptIds.length > 0
                    ? ` · ${node.evidenceAttemptIds.length} attempt${
                        node.evidenceAttemptIds.length === 1 ? "" : "s"
                      }`
                    : ""}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
      <LearningReceipt practice={practice} />
    </section>
  );
}
