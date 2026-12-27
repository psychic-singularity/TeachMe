import { z } from "zod";

const id = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/);
const cp = (limit: number) =>
  z.string().refine((v) => Array.from(v).length <= limit);
const plainNonblank = (limit: number) =>
  cp(limit).refine((v) => v.trim().length > 0 && !/[<>]/.test(v));

export const flowchartDirectionSchema = z.enum(["TB", "LR"]);
export const flowchartNodeKindSchema = z.enum([
  "start_end",
  "step",
  "decision",
  "note",
]);
export const flowchartElementStateSchema = z.enum([
  "default",
  "focus",
  "valid",
  "error",
  "added",
  "muted",
]);

export const flowchartNodeSchema = z.strictObject({
  id,
  label: plainNonblank(80),
  kind: flowchartNodeKindSchema.default("step"),
  state: flowchartElementStateSchema.default("default"),
});

export const flowchartEdgeSchema = z.strictObject({
  id,
  source: id,
  target: id,
  label: plainNonblank(40).nullable().default(null),
  animated: z.boolean().default(false),
  state: flowchartElementStateSchema.default("default"),
});

export const flowchartSpecSchema = z
  .strictObject({
    protocolVersion: z.literal("1.0").default("1.0"),
    direction: flowchartDirectionSchema.default("TB"),
    nodes: z.array(flowchartNodeSchema).min(1).max(30),
    edges: z.array(flowchartEdgeSchema).max(40).default([]),
    caption: plainNonblank(200).nullable().default(null),
  })
  .superRefine((spec, ctx) => {
    const nodeIds = spec.nodes.map((node) => node.id);
    if (new Set(nodeIds).size !== nodeIds.length) {
      ctx.addIssue({
        code: "custom",
        message: "Flowchart node IDs must be unique",
      });
    }
    const edgeIds = spec.edges.map((edge) => edge.id);
    if (new Set(edgeIds).size !== edgeIds.length) {
      ctx.addIssue({
        code: "custom",
        message: "Flowchart edge IDs must be unique",
      });
    }
    const known = new Set(nodeIds);
    for (const edge of spec.edges) {
      if (!known.has(edge.source) || !known.has(edge.target)) {
        ctx.addIssue({
          code: "custom",
          message: `Edge ${edge.id} references an unknown node`,
        });
      }
    }
  });

export type FlowchartNode = z.infer<typeof flowchartNodeSchema>;
export type FlowchartEdge = z.infer<typeof flowchartEdgeSchema>;
export type FlowchartSpec = z.infer<typeof flowchartSpecSchema>;
