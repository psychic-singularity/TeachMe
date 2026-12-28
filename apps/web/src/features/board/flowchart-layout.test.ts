import { describe, expect, it } from "vitest";
import { layoutFlowchart, NODE_HEIGHT, NODE_WIDTH } from "./flowchart-layout";
import type { FlowchartSpec } from "./flowchart-schema";

function overlaps(
  a: { x: number; y: number },
  b: { x: number; y: number },
): boolean {
  return (
    Math.abs(a.x - b.x) < NODE_WIDTH && Math.abs(a.y - b.y) < NODE_HEIGHT
  );
}

const STAGES: Record<string, FlowchartSpec> = {
  initial_tree: {
    protocolVersion: "1.0",
    direction: "TB",
    nodes: [
      { id: "A", label: "A (root)", kind: "start_end", state: "default" },
      { id: "B", label: "B", kind: "step", state: "default" },
      { id: "C", label: "C", kind: "step", state: "default" },
    ],
    edges: [
      { id: "e_a_b", source: "A", target: "B", label: "left", animated: false, state: "default" },
      { id: "e_a_c", source: "A", target: "C", label: "right", animated: false, state: "default" },
    ],
    caption: "Base tree",
  },
  one_child_counterexample: {
    protocolVersion: "1.0",
    direction: "TB",
    nodes: [
      { id: "A", label: "A (root)", kind: "start_end", state: "default" },
      { id: "B", label: "B (1 child)", kind: "decision", state: "focus" },
      { id: "C", label: "C (leaf)", kind: "step", state: "valid" },
      { id: "D", label: "D (only child)", kind: "step", state: "added" },
    ],
    edges: [
      { id: "e_a_b", source: "A", target: "B", label: "left", animated: false, state: "default" },
      { id: "e_a_c", source: "A", target: "C", label: "right", animated: false, state: "default" },
      { id: "e_b_d", source: "B", target: "D", label: "1 ≤ 2", animated: true, state: "added" },
    ],
    caption: "Counterexample",
  },
  folder_transfer: {
    protocolVersion: "1.0",
    direction: "TB",
    nodes: [
      { id: "Root", label: "Home", kind: "start_end", state: "default" },
      { id: "Projects", label: "Projects", kind: "step", state: "default" },
      { id: "Notes", label: "Notes", kind: "step", state: "default" },
      { id: "Web", label: "Web", kind: "step", state: "default" },
      { id: "API", label: "API", kind: "step", state: "default" },
      { id: "Docs", label: "Docs", kind: "step", state: "default" },
    ],
    edges: [
      { id: "e_r_p", source: "Root", target: "Projects", label: null, animated: false, state: "default" },
      { id: "e_r_n", source: "Root", target: "Notes", label: null, animated: false, state: "default" },
      { id: "e_p_w", source: "Projects", target: "Web", label: null, animated: false, state: "default" },
      { id: "e_p_a", source: "Projects", target: "API", label: null, animated: false, state: "default" },
      { id: "e_p_d", source: "Projects", target: "Docs", label: null, animated: false, state: "default" },
    ],
    caption: "Transfer",
  },
};

describe("layoutFlowchart (dagre)", () => {
  it.each(Object.entries(STAGES))(
    "produces non-overlapping deterministic coordinates for %s",
    (_, spec) => {
      const first = layoutFlowchart(spec);
      const second = layoutFlowchart(spec);
      expect(first.nodes).toEqual(second.nodes);
      for (let i = 0; i < first.nodes.length; i++) {
        for (let j = i + 1; j < first.nodes.length; j++) {
          expect(
            overlaps(first.nodes[i].position, first.nodes[j].position),
          ).toBe(false);
        }
      }
      expect(first.edges.map((e) => [e.source, e.target])).toEqual(
        spec.edges.map((e) => [e.source, e.target]),
      );
    },
  );

  it("places D below B in the one-child counterexample and preserves IDs", () => {
    const laidOut = layoutFlowchart(STAGES.one_child_counterexample);
    const byId = new Map(laidOut.nodes.map((n) => [n.id, n]));
    expect(Array.from(byId.keys())).toEqual(["A", "B", "C", "D"]);
    expect(byId.get("D")!.position.y).toBeGreaterThan(
      byId.get("B")!.position.y,
    );
    expect(byId.get("B")!.position.y).toBeGreaterThan(
      byId.get("A")!.position.y,
    );
  });
});

it("routes loop returns and branches that skip updates outside the steps", () => {
  for (const direction of ["LR", "TB"] as const) {
    const spec: FlowchartSpec = {
      protocolVersion: "1.0", direction, caption:null,
      nodes: ["test", "update", "output"].map(id => ({id, label:id, kind:"step", state:"default"})),
      edges: [["test","update"],["update","output"],["test","output"]].map(([source,target],i) =>
        ({id:"e"+i,source,target,label:null,animated:false,state:"default"})),
    };
    const {edges,nodes} = layoutFlowchart(spec);
    expect(nodes[0].data.horizontal).toBe(direction === "LR");
    expect(edges[2].sourceHandle).toBe("skip-out");
    expect(edges[2].markerEnd).toBeDefined();
    spec.edges[2] = {...spec.edges[2],source:"output",target:"test"};
    expect(layoutFlowchart(spec).edges[2].sourceHandle).toBe("return-out");
  }
});
