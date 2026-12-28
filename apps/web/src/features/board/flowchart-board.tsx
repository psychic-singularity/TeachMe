"use client";

import { useEffect, useMemo, useRef } from "react";
import {
  Background,
  BackgroundVariant,
  BaseEdge,
  type EdgeProps,
  Controls,
  Handle,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useNodesInitialized,
  useReactFlow,
  type NodeProps,
  type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import type { FlowchartNode, FlowchartSpec } from "./flowchart-schema";
import {
  layoutFlowchart,
  NODE_HEIGHT,
  NODE_WIDTH,
  type FlowchartNodeData,
} from "./flowchart-layout";

function NodeKindIcon({
  kind,
  label,
  state,
}: {
  kind: FlowchartNode["kind"];
  label: string;
  state: FlowchartNode["state"];
}) {
  if (state === "error") {
    return (
      <span className="fc-kind-icon fc-kind-icon--error" aria-hidden="true">
        <svg viewBox="0 0 16 16" width="12" height="12" fill="none">
          <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.7" />
          <path
            d="M8 5v3.4M8 10.8v.2"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </span>
    );
  }
  if (kind === "decision") {
    return (
      <span className="fc-kind-icon fc-kind-icon--decision" aria-hidden="true">
        <svg viewBox="0 0 16 16" width="12" height="12" fill="none">
          <path
            d="M8 1.8 14.2 8 8 14.2 1.8 8 8 1.8Z"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <circle cx="8" cy="8" r="1.4" fill="currentColor" />
        </svg>
      </span>
    );
  }
  if (kind === "start_end") {
    const isEnd = /^(return|output|print|done|stop|end|answer|result)\b/i.test(
      label.trim(),
    );
    return (
      <span
        className={`fc-kind-icon ${isEnd ? "fc-kind-icon--end" : "fc-kind-icon--start"}`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 16 16" width="11" height="11" fill="none">
          {isEnd ? (
            <path
              d="M3.2 8.2 6.5 11.5 12.8 4.8"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <path d="M5 3.6 12.4 8 5 12.4V3.6Z" fill="currentColor" />
          )}
        </svg>
      </span>
    );
  }
  if (kind === "note") {
    return (
      <span className="fc-kind-icon fc-kind-icon--note" aria-hidden="true">
        <svg viewBox="0 0 16 16" width="11" height="11" fill="none">
          <rect
            x="3"
            y="2.5"
            width="10"
            height="11"
            rx="2"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <path
            d="M5.5 6.2h5M5.5 9h3.5"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      </span>
    );
  }
  return null;
}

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
  const isTerminalOutput =
    nodeData.kind === "start_end" &&
    nodeData.state === "default" &&
    /^(return|output|print|done|stop|end|answer|result)\b/i.test(
      nodeData.label.trim(),
    );
  return (
    <div
      className={`fc-node fc-node--${nodeData.kind} fc-state--${nodeData.state}${isTerminalOutput ? " fc-node--output" : ""}`}
      role="button"
      tabIndex={0}
      aria-label={`${nodeData.label}${badge ? `, ${badge}` : ""}. Click to ask about this node.`}
    >
      <Handle
        id="in"
        type="target"
        position={nodeData.horizontal ? Position.Left : Position.Top}
        className="fc-handle"
        isConnectable={false}
      />
      <span className="fc-node-inner">
        <NodeKindIcon
          kind={nodeData.kind}
          label={nodeData.label}
          state={nodeData.state}
        />
        <span className="fc-node-label">{nodeData.label}</span>
      </span>
      {badge && <span className="fc-node-badge">{badge}</span>}
      <Handle
        id="out"
        type="source"
        position={nodeData.horizontal ? Position.Right : Position.Bottom}
        className="fc-handle"
        isConnectable={false}
      />
      <Handle
        id="skip-out"
        type="source"
        position={nodeData.horizontal ? Position.Top : Position.Left}
        className="fc-handle"
        isConnectable={false}
      />
      <Handle
        id="skip-in"
        type="target"
        position={nodeData.horizontal ? Position.Top : Position.Left}
        className="fc-handle"
        isConnectable={false}
      />
      <Handle
        id="return-out"
        type="source"
        position={nodeData.horizontal ? Position.Bottom : Position.Right}
        className="fc-handle"
        isConnectable={false}
      />
      <Handle
        id="return-in"
        type="target"
        position={nodeData.horizontal ? Position.Bottom : Position.Right}
        className="fc-handle"
        isConnectable={false}
      />
    </div>
  );
}

const nodeTypes: NodeTypes = {
  flowchartNode: FlowchartNodeCard,
};

function roundedOrthPath(points: Array<[number, number]>, radius = 10): string {
  if (points.length < 2) return "";
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];
    const dx1 = curr[0] - prev[0];
    const dy1 = curr[1] - prev[1];
    const dx2 = next[0] - curr[0];
    const dy2 = next[1] - curr[1];
    const len1 = Math.hypot(dx1, dy1);
    const len2 = Math.hypot(dx2, dy2);
    if (len1 === 0 || len2 === 0) continue;
    const r = Math.min(radius, len1 / 2, len2 / 2);
    const p1x = curr[0] - (dx1 / len1) * r;
    const p1y = curr[1] - (dy1 / len1) * r;
    const p2x = curr[0] + (dx2 / len2) * r;
    const p2y = curr[1] + (dy2 / len2) * r;
    d += ` L ${p1x} ${p1y} Q ${curr[0]} ${curr[1]} ${p2x} ${p2y}`;
  }
  const last = points[points.length - 1];
  return `${d} L ${last[0]} ${last[1]}`;
}

function OuterLane({
  sourceX: x,
  sourceY: y,
  targetX: tx,
  targetY: ty,
  data,
  markerEnd,
  style,
  label,
  labelShowBg,
  labelBgPadding,
  labelBgBorderRadius,
  labelStyle,
  labelBgStyle,
}: EdgeProps) {
  const { outside, horizontal, detour } = data as {
    outside: number;
    horizontal: boolean;
    detour: boolean;
  };
  const points: Array<[number, number]> = [[x, y]];
  if (detour) {
    points.push(horizontal ? [x + 18, y] : [x, y + 18]);
  }
  if (horizontal) {
    const startX = detour ? x + 18 : x;
    points.push([startX, outside], [tx, outside], [tx, ty]);
  } else {
    const startY = detour ? y + 18 : y;
    points.push([outside, startY], [outside, ty], [tx, ty]);
  }
  return (
    <BaseEdge
      path={roundedOrthPath(points, 12)}
      style={style}
      markerEnd={markerEnd}
      label={label}
      labelShowBg={labelShowBg}
      labelBgPadding={labelBgPadding}
      labelBgBorderRadius={labelBgBorderRadius}
      labelStyle={labelStyle}
      labelBgStyle={labelBgStyle}
      labelX={horizontal ? (x + tx) / 2 : outside}
      labelY={horizontal ? outside : (y + ty) / 2}
    />
  );
}

// Place each label by its destination, away from the shared branch segment.
function FanEdge({
  sourceX: x,
  sourceY: y,
  targetX: tx,
  targetY: ty,
  sourcePosition,
  markerEnd,
  style,
  label,
  labelShowBg,
  labelBgPadding,
  labelBgBorderRadius,
  labelStyle,
  labelBgStyle,
}: EdgeProps) {
  const horizontal = sourcePosition === Position.Right;
  const midX = x + (tx - x) * 0.32;
  const midY = y + (ty - y) * 0.32;
  const points: Array<[number, number]> = horizontal
    ? [
        [x, y],
        [midX, y],
        [midX, ty],
        [tx, ty],
      ]
    : [
        [x, y],
        [x, midY],
        [tx, midY],
        [tx, ty],
      ];
  return (
    <BaseEdge
      path={roundedOrthPath(points, 10)}
      markerEnd={markerEnd}
      style={style}
      label={label}
      labelShowBg={labelShowBg}
      labelBgPadding={labelBgPadding}
      labelBgBorderRadius={labelBgBorderRadius}
      labelStyle={labelStyle}
      labelBgStyle={labelBgStyle}
      labelX={horizontal ? (midX + tx) / 2 : tx}
      labelY={horizontal ? ty : (midY + ty) / 2}
    />
  );
}

const edgeTypes = { outerLane: OuterLane, fan: FanEdge };

function FlowchartCanvas({
  spec,
  currentId,
  onNodeSelect,
}: {
  spec: FlowchartSpec;
  currentId?: string;
  onNodeSelect?: (node: { id: string; label: string }) => void;
}) {
  const { fitBounds } = useReactFlow();
  const nodesInitialized = useNodesInitialized();
  const wrapRef = useRef<HTMLDivElement>(null);
  const laidOut = useMemo(() => layoutFlowchart(spec), [spec]);
  const graphBounds = useMemo(() => {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const node of laidOut.nodes) {
      minX = Math.min(minX, node.position.x);
      minY = Math.min(minY, node.position.y);
      maxX = Math.max(maxX, node.position.x + NODE_WIDTH);
      maxY = Math.max(maxY, node.position.y + NODE_HEIGHT + 24);
    }
    for (const edge of laidOut.edges) {
      const data = edge.data as
        | { outside?: number; horizontal?: boolean }
        | undefined;
      if (data && typeof data.outside === "number") {
        if (data.horizontal) {
          minY = Math.min(minY, data.outside - 24);
          maxY = Math.max(maxY, data.outside + 24);
        } else {
          minX = Math.min(minX, data.outside - 36);
          maxX = Math.max(maxX, data.outside + 36);
        }
      }
    }
    if (!Number.isFinite(minX)) {
      return { x: 0, y: 0, width: NODE_WIDTH, height: NODE_HEIGHT };
    }
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  }, [laidOut]);

  useEffect(() => {
    const runFit = (duration: number) => {
      void fitBounds(graphBounds, { padding: 0.14, duration });
    };
    const frame = requestAnimationFrame(() => runFit(nodesInitialized ? 160 : 0));
    const settle = window.setTimeout(() => runFit(0), 220);
    if (typeof ResizeObserver === "undefined" || !wrapRef.current) {
      return () => {
        cancelAnimationFrame(frame);
        window.clearTimeout(settle);
      };
    }
    const observer = new ResizeObserver(() => runFit(0));
    observer.observe(wrapRef.current);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(settle);
      observer.disconnect();
    };
  }, [fitBounds, graphBounds, nodesInitialized]);

  return (
    <div ref={wrapRef} className="flowchart-rf-wrap">
      <ReactFlow
        className="light"
        style={{ width: "100%", height: "100%" }}
        nodes={laidOut.nodes.map((node) =>
          node.id === currentId ? { ...node, className: "fc-current" } : node,
        )}
        edges={laidOut.edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable
        minZoom={0.2}
        proOptions={{ hideAttribution: true }}
        onNodeClick={(_, node) => {
          const data = node.data as FlowchartNodeData;
          onNodeSelect?.({ id: node.id, label: data.label });
        }}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={20}
          size={1.4}
          color="#cfd6ec"
        />
        <Controls showInteractive={false} className="fc-controls" />
      </ReactFlow>
    </div>
  );
}

export function FlowchartBoard({
  spec,
  currentId,
  onNodeSelect,
}: {
  spec: FlowchartSpec;
  currentId?: string;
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
          <FlowchartCanvas
            spec={spec}
            currentId={currentId}
            onNodeSelect={onNodeSelect}
          />
        </ReactFlowProvider>
      </div>
      <div className="flowchart-caption">
        <span className="flowchart-caption-text">
          {spec.caption ?? "Click any node to ask a doubt about it."}
        </span>
        <span className="flowchart-hint">Click a node to ask</span>
      </div>
    </div>
  );
}
