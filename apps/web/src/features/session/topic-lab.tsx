import { useState } from "react";
import { z } from "zod";

export const experimentSchema = z.object({
  question: z.string().min(1).max(400),
  changes: z.array(z.string().min(1).max(400)).min(2).max(5),
});

const resultSchema = z.object({
  index: z.number().int().min(0).max(4),
  outcome: z.boolean(),
  correct: z.boolean(),
  why: z.string().min(1).max(400),
});

export function PredictionLab({
  quizId,
  experiment,
  generated,
}: {
  quizId: string;
  experiment: z.infer<typeof experimentSchema>;
  generated: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [attempts, setAttempts] = useState<
    Record<number, z.infer<typeof resultSchema>>
  >({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const result = attempts[index];

  async function predict(prediction: boolean) {
    setBusy(true);
    setError("");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch("/api/v1/quiz/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quizId, index, prediction }),
        signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data?.error?.message || "Could not check the prediction.",
        );
      const checked = resultSchema.parse(data);
      if (checked.index !== index)
        throw new Error("Case changed. Please retry.");
      setAttempts((previous) => ({ ...previous, [index]: checked }));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not check the prediction.",
      );
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
  }

  return (
    <section className="topic-lab" aria-label="Prediction experiment">
      <div className="lab-title">
        <strong>Test the rule</strong>
        <small>
          {generated ? "AI-generated cases" : "Built-in cases"} ·{" "}
          {Object.keys(attempts).length}/{experiment.changes.length} explored
        </small>
      </div>
      <p>Change the input, then predict the outcome.</p>
      <div className="case-row">
        {experiment.changes.map((change, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={index === i}
            disabled={busy}
            onClick={() => {
              setIndex(i);
              setError("");
            }}
          >
            {change}
            {attempts[i] ? " · tested" : ""}
          </button>
        ))}
      </div>
      <strong>{experiment.question}</strong>
      <div aria-live="polite">
        {result ? (
          <div className="lab-result">
            <strong>
              {result.correct ? "Prediction matched" : "Prediction differed"} ·{" "}
              {result.outcome ? "Yes" : "No"}
            </strong>
            <p>{result.why}</p>
            {Object.keys(attempts).length === experiment.changes.length && (
              <button
                type="button"
                onClick={() => {
                  setIndex(0);
                  setAttempts({});
                }}
              >
                Try again
              </button>
            )}
          </div>
        ) : (
          <div className="case-row">
            <button
              type="button"
              disabled={busy}
              onClick={() => void predict(true)}
            >
              Predict yes
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void predict(false)}
            >
              Predict no
            </button>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </section>
  );
}

export function FactorialLab() {
  const [n, setN] = useState(3);
  const factors = Array.from({ length: n }, (_, i) => i + 1);
  const total = factors.reduce((a, b) => a + b, 0);
  const product = factors.reduce((a, b) => a * b, 1);
  return (
    <section className="topic-lab" aria-label="Factorial experiment">
      <div className="lab-title">
        <strong>What changes when n changes?</strong>
        <small>Built-in calculation</small>
      </div>
      <label>
        n = {n}
        <input
          aria-label="Factorial input"
          type="range"
          min="0"
          max="10"
          value={n}
          onChange={(event) => setN(Number(event.target.value))}
        />
      </label>
      <div className="case-row">
        {[0, 1, 3, 4, 5, 10].map((i) => (
          <button
            key={i}
            type="button"
            aria-pressed={n === i}
            onClick={() => setN(i)}
          >
            n = {i}
          </button>
        ))}
      </div>
      <output aria-live="polite">
        <strong>
          {n}! = {product}
        </strong>
        <p>
          {n
            ? factors.join(" × ")
            : "No multiplications. The product starts at 1."}
        </p>
        <span>
          Adding instead gives {total}.{" "}
          {total === product
            ? "Same result here. Try n = 4."
            : "The two methods disagree."}
        </span>
      </output>
    </section>
  );
}
