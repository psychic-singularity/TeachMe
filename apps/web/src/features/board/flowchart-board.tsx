"use client";

import { useEffect, useMemo } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type NodeProps,
  type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import type { FlowchartNode, FlowchartSpec } from "./flowchart-schema";
import { layoutFlowchart, type FlowchartNodeData } from "./flowchart-layout";

function FlowchartNodeCard({ data }: NodeProps) {
  const nodeData = data as FlowchartNodeData;
  const stateBadge: Record<FlowchartNode["state"], string | null> = {
    default: null,
    focus: "Focus",
    valid: "Valid",
    error: "Issue",
    added: "New",
    muted: null,
  };
  const badge = stateBadge[nodeData.state];
  return (
    <div
      className={`fc-node fc-node--${nodeData.kind} fc-state--${nodeData.state}`}
      role="button"
      tabIndex={0}
      aria-label={`${nodeData.label}${badge ? `, ${badge}` : ""}. Click to ask about this node.`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="fc-handle"
        isConnectable={false}
      />
      <span className="fc-node-label">{nodeData.label}</span>
      {badge && <span className="fc-node-badge">{badge}</span>}
      <Handle
        type="source"
        position={Position.Bottom}
        className="fc-handle"
        isConnectable={false}
      />
    </div>
  );
}

const nodeTypes: NodeTypes = {
  flowchartNode: FlowchartNodeCard,
};

function FlowchartCanvas({
  spec,
  onNodeSelect,
}: {
  spec: FlowchartSpec;
  onNodeSelect?: (node: { id: string; label: string }) => void;
}) {
  const { fitView } = useReactFlow();
  const laidOut = useMemo(() => layoutFlowchart(spec), [spec]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      void fitView({ padding: 0.22, duration: 240, maxZoom: 1.25 });
    });
    return () => cancelAnimationFrame(frame);
  }, [fitView, spec]);

  return (
    <ReactFlow
      nodes={laidOut.nodes}
      edges={laidOut.edges}
      nodeTypes={nodeTypes}
      nodesDraggable={false}
      nodesConnectable={false}
      elementsSelectable
      fitView
      fitViewOptions={{ padding: 0.22, maxZoom: 1.25 }}
      proOptions={{ hideAttribution: true }}
      onNodeClick={(_, node) => {
        const data = node.data as FlowchartNodeData;
        onNodeSelect?.({ id: node.id, label: data.label });
      }}
    >
      <Background
        variant={BackgroundVariant.Dots}
        gap={18}
        size={1.2}
        color="#d7dcf0"
      />
      <Controls showInteractive={false} />
    </ReactFlow>
  );
}

export function FlowchartBoard({
  spec,
  onNodeSelect,
}: {
  spec: FlowchartSpec;
  onNodeSelect?: (node: { id: string; label: string }) => void;
}) {
  return (
    <div
      className="flowchart-board"
      aria-label="Interactive concept flowchart"
      data-flowchart-direction={spec.direction}
    >
      <div className="flowchart-canvas">
        <ReactFlowProvider>
          <FlowchartCanvas spec={spec} onNodeSelect={onNodeSelect} />
        </ReactFlowProvider>
      </div>
      <div className="flowchart-caption">
        <span>{spec.caption ?? "Click any node to ask a doubt about it."}</span>
        <span className="flowchart-hint">Click a node to ask</span>
      </div>
    </div>
  );
}
