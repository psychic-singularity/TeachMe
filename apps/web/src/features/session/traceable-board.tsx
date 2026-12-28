import { useState } from "react";
import { FlowchartBoard } from "../board/flowchart-board";
import type { FlowchartSpec } from "../board/flowchart-schema";

// Follow only declared edges. Labels are untrusted text, never executable conditions.
export function TraceableBoard({
  spec,
  onNodeSelect,
}: {
  spec: FlowchartSpec;
  onNodeSelect: (node: { id: string; label: string }) => void;
}) {
  const [path, setPath] = useState<string[]>([]);
  const nodes = new Map(spec.nodes.map((node) => [node.id, node]));
  const targets = new Set(spec.edges.map((edge) => edge.target));
  const roots = spec.nodes.filter((node) => !targets.has(node.id));
  const first = roots.length ? roots : [spec.nodes[0]];
  const current = nodes.get(path.at(-1) ?? "");
  const choices = spec.edges.filter((edge) => edge.source === current?.id);
  const limit = path.length >= 100;
  return (
    <>
      <section className="flow-walk" aria-label="Trace a path">
        <div className="flow-walk-head">
          <strong aria-live="polite">
            {current
              ? "Step " + path.length + " · " + current.label
              : "Trace a path"}
          </strong>
          {current && (
            <div>
              <button type="button" onClick={() => setPath(path.slice(0, -1))}>
                Back
              </button>
              <button type="button" onClick={() => setPath([])}>
                Reset
              </button>
            </div>
          )}
        </div>
        <div className="flow-options">
          {!current
            ? first.map((node) => (
                <button
                  type="button"
                  key={node.id}
                  onClick={() => setPath([node.id])}
                >
                  Start at {node.label}
                </button>
              ))
            : limit
              ? "Step limit reached. Go back or reset."
              : choices.length
                ? choices.map((edge) => (
                    <button
                      type="button"
                      key={edge.id}
                      onClick={() => setPath([...path, edge.target])}
                    >
                      {edge.label ||
                        (path.includes(edge.target) ? "Return" : "Next")}{" "}
                      → {nodes.get(edge.target)?.label}
                    </button>
                  ))
                : "Path complete. Go back to explore another branch."}
        </div>
      </section>
      <FlowchartBoard
        spec={spec}
        currentId={current?.id}
        onNodeSelect={onNodeSelect}
      />
    </>
  );
}
