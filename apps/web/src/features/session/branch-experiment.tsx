import { useState } from "react";

// A local experiment only. The server-owned check and its evidence stay unchanged.
export function BranchExperiment({ certain }: { certain: boolean }) {
  const [count, setCount] = useState(1);
  const children = ["D", "E", "F"].slice(0, count);
  const valid = count <= 2;
  return (
    <section className="branch-lab" aria-label="Branch experiment">
      <svg
        viewBox="0 0 240 128"
        role="img"
        aria-label={`B has ${count} direct children`}
      >
        {children.map((label, i) => {
          const x = 120 + (i - (count - 1) / 2) * 80;
          return (
            <g key={label}>
              <line
                x1="120"
                y1="25"
                x2={x}
                y2="101"
                stroke={i === 2 ? "#bc441d" : "#7694b7"}
                strokeWidth="3"
              />
              <circle
                cx={x}
                cy="101"
                r="21"
                fill={i === 2 ? "#bc441d" : "#117865"}
              />
              <text x={x} y="107">
                {label}
              </text>
            </g>
          );
        })}
        <circle cx="120" cy="25" r="21" fill="#283564" />
        <text x="120" y="31">
          B
        </text>
      </svg>
      <div>
        <strong>
          {certain
            ? "Put your prediction to the test"
            : "Experiment with B’s branch"}
        </strong>
        <p>Change the number of children. Where does the rule break?</p>
        <div className="branch-controls">
          <button
            type="button"
            disabled={!count}
            onClick={() => setCount(count - 1)}
          >
            − Remove child
          </button>
          <button
            type="button"
            disabled={count === 3}
            onClick={() => setCount(count + 1)}
          >
            + Add child
          </button>
        </div>
        <output aria-live="polite" data-valid={valid}>
          {valid ? `Valid · ${count} ≤ 2` : "Too many · 3 > 2"}
          {count === 1 && " · One child is enough to disprove “exactly two”."}
          {count === 0 && " · B is now a leaf."}
        </output>
      </div>
    </section>
  );
}
