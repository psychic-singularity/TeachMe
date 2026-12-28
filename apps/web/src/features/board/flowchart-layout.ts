import dagre from "@dagrejs/dagre";
import { MarkerType } from "@xyflow/react";
import type { Edge, Node } from "@xyflow/react";
import type { FlowchartNode, FlowchartSpec } from "./flowchart-schema";

export const NODE_WIDTH = 176;
export const NODE_HEIGHT = 60;

export type FlowchartNodeData = {
  horizontal: boolean;
  label: string;
  kind: FlowchartNode["kind"];
  state: FlowchartNode["state"];
};

export type LaidOutFlowchart = {
  nodes: Node<FlowchartNodeData>[];
  edges: Edge[];
};

/**
 * Compute deterministic node/edge positions from FlowchartSpec via dagre.
 * Never relies on LLM-supplied coordinates or mutates the input spec.
 */
export function layoutFlowchart(spec: FlowchartSpec): LaidOutFlowchart {
  const graph = new dagre.graphlib.Graph();
  graph.setDefaultEdgeLabel(() => ({}));
  graph.setGraph({
    rankdir: spec.direction,
    nodesep: spec.direction === "TB" ? 48 : 36,
    ranksep: spec.direction === "TB" ? (spec.nodes.length >= 6 ? 58 : 76) : 64,
    marginx: 32,
    marginy: 32,
  });

  for (const node of spec.nodes) {
    graph.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
  }
  for (const edge of spec.edges) {
    graph.setEdge(edge.source, edge.target);
  }

  dagre.layout(graph);

  // Preserve intuitive left/right visual order when edges explicitly label "left"/"right".
  const posById = new Map<string, { x: number; y: number }>();
  for (const node of spec.nodes) {
    const pos = graph.node(node.id);
    posById.set(node.id, { x: pos.x, y: pos.y });
  }
  const byParent = new Map<string, { left?: string; right?: string }>();
  for (const edge of spec.edges) {
    const lbl = edge.label?.trim().toLowerCase();
    if (lbl === "left" || lbl === "right") {
      const entry = byParent.get(edge.source) ?? {};
      entry[lbl] = edge.target;
      byParent.set(edge.source, entry);
    }
  }
  for (const { left, right } of byParent.values()) {
    if (left && right) {
      const lp = posById.get(left);
      const rp = posById.get(right);
      if (lp && rp && lp.x > rp.x) {
        const dx = lp.x - rp.x;
        // Swap the left and right subtrees cleanly around their midpoint.
        const descendants = (start: string): Set<string> => {
          const seen = new Set([start]);
          const stack = [start];
          while (stack.length) {
            const cur = stack.pop()!;
            for (const e of spec.edges) {
              if (e.source === cur && !seen.has(e.target)) {
                seen.add(e.target);
                stack.push(e.target);
              }
            }
          }
          return seen;
        };
        const leftSub = descendants(left);
        const rightSub = descendants(right);
        for (const id of leftSub) posById.get(id)!.x -= dx;
        for (const id of rightSub) posById.get(id)!.x += dx;
      }
    }
  }

  const nodes: Node<FlowchartNodeData>[] = spec.nodes.map((node) => {
    const pos = posById.get(node.id)!;
    return {
      id: node.id,
      type: "flowchartNode",
      position: {
        x: pos.x - NODE_WIDTH / 2,
        y: pos.y - NODE_HEIGHT / 2,
      },
      data: {
        horizontal: spec.direction === "LR",
        label: node.label,
        kind: node.kind,
        state: node.state,
      },
      draggable: false,
      selectable: true,
    };
  });

  // A return on the default centerline runs through intervening steps.
  const horizontal = spec.direction === "LR";
  const outside =
    Math.max(
      ...nodes.map((n) =>
        horizontal ? n.position.y + NODE_HEIGHT : n.position.x + NODE_WIDTH,
      ),
    ) + 42;
  const bypassLane =
    Math.min(...nodes.map((n) => (horizontal ? n.position.y : n.position.x))) -
    44;
  const edgePalette = (
    label: string | null | undefined,
    state: FlowchartNode["state"],
    returns: boolean,
  ) => {
    const low = label?.trim().toLowerCase() ?? "";
    if (state === "error" || /^(no|false|invalid|fail|reject)\b/.test(low)) {
      return {
        stroke: "#e11d48",
        bg: "#fff1f2",
        border: "#fda4af",
        text: "#be123c",
      };
    }
    if (state === "valid" || /^(yes|true|valid|ok|pass)\b/.test(low)) {
      return {
        stroke: "#059669",
        bg: "#ecfdf5",
        border: "#6ee7b7",
        text: "#047857",
      };
    }
    if (state === "added") {
      return {
        stroke: "#d97706",
        bg: "#fffbeb",
        border: "#fcd34d",
        text: "#b45309",
      };
    }
    if (state === "focus" || returns) {
      return {
        stroke: "#4f46e5",
        bg: "#eef2ff",
        border: "#a5b4fc",
        text: "#3730a3",
      };
    }
    return {
      stroke: "#64748b",
      bg: "#ffffff",
      border: "#cbd5e1",
      text: "#334155",
    };
  };
  const edges: Edge[] = spec.edges.map((edge) => {
    const axis = spec.direction === "LR" ? "x" : "y";
    const returns =
      posById.get(edge.source)![axis] >= posById.get(edge.target)![axis];
    // A branch that skips an assignment must not appear to pass through that node.
    const bypass =
      !returns &&
      nodes.some((n) => {
        const center = posById.get(n.id)!;
        const from = posById.get(edge.source)!;
        const to = posById.get(edge.target)!;
        const cross = horizontal ? "y" : "x";
        const half = (horizontal ? NODE_HEIGHT : NODE_WIDTH) / 2;
        return (
          center[axis] > from[axis] &&
          center[axis] < to[axis] &&
          Math.abs(from[cross] - center[cross]) <= half &&
          Math.abs(to[cross] - center[cross]) <= half
        );
      });
    const fan =
      !returns &&
      !bypass &&
      spec.edges.filter((e) => e.source === edge.source).length >= 2;
    const cross = horizontal ? "y" : "x";
    const source = posById.get(edge.source)!;
    // Exit along the main axis if a sibling obstructs the side of a loop.
    const detour =
      returns &&
      nodes.some((n) => {
        const pos = posById.get(n.id)!;
        return pos[axis] === source[axis] && pos[cross] > source[cross];
      });
    const prefix = returns ? "return-" : bypass ? "skip-" : "";
    const tone = edgePalette(edge.label, edge.state, returns);
    return {
      id: edge.id,
      source: edge.source,
      target: edge.target,
      sourceHandle: detour ? "out" : prefix + "out",
      targetHandle: prefix + "in",
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: tone.stroke,
        width: 16,
        height: 16,
      },
      style: {
        stroke: tone.stroke,
        strokeWidth: edge.state === "focus" || edge.state === "added" || returns ? 2.2 : 1.9,
        ...(returns ? { strokeDasharray: "6 4" } : {}),
      },
      label: edge.label ?? undefined,
      labelShowBg: Boolean(edge.label),
      labelBgPadding: [8, 4] as [number, number],
      labelBgBorderRadius: 999,
      labelStyle: {
        fill: tone.text,
        fontSize: 11,
        fontWeight: 700,
        letterSpacing: "0.01em",
      },
      labelBgStyle: {
        fill: tone.bg,
        stroke: tone.border,
        strokeWidth: 1,
      },
      animated: edge.animated || returns,
      type: prefix ? "outerLane" : fan ? "fan" : "smoothstep",
      data: prefix
        ? {
            outside: bypass ? bypassLane : outside,
            horizontal,
            detour,
            tone,
          }
        : { tone },
      className: `fc-edge fc-edge--${edge.state}${returns ? " fc-edge--return" : ""}`,
    };
  });

  return { nodes, edges };
}
