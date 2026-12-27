import dagre from "@dagrejs/dagre";
import type { Edge, Node } from "@xyflow/react";
import type { FlowchartNode, FlowchartSpec } from "./flowchart-schema";

export const NODE_WIDTH = 176;
export const NODE_HEIGHT = 60;

export type FlowchartNodeData = {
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
    ranksep: spec.direction === "TB" ? 76 : 64,
    marginx: 24,
    marginy: 24,
  });

  for (const node of spec.nodes) {
    graph.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
  }
  for (const edge of spec.edges) {
    graph.setEdge(edge.source, edge.target);
  }

  dagre.layout(graph);

  const nodes: Node<FlowchartNodeData>[] = spec.nodes.map((node) => {
    const pos = graph.node(node.id);
    return {
      id: node.id,
      type: "flowchartNode",
      position: {
        x: pos.x - NODE_WIDTH / 2,
        y: pos.y - NODE_HEIGHT / 2,
      },
      data: {
        label: node.label,
        kind: node.kind,
        state: node.state,
      },
      draggable: false,
      selectable: true,
    };
  });

  const edges: Edge[] = spec.edges.map((edge) => ({
    id: edge.id,
    source: edge.source,
    target: edge.target,
    label: edge.label ?? undefined,
    animated: edge.animated,
    type: "smoothstep",
    className: `fc-edge fc-edge--${edge.state}`,
  }));

  return { nodes, edges };
}
