import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { flowchartSpecSchema } from "../board/flowchart-schema";
import { sessionSchema } from "./schema";

const fixtureDir = resolve(__dirname, "../../../../../fixtures/flowchart");

function readFixture(name: string) {
  return JSON.parse(readFileSync(resolve(fixtureDir, name), "utf-8"));
}

describe("FlowchartSpec & Practice Zod parity", () => {
  it("accepts the shared valid counterexample flowchart", () => {
    const parsed = flowchartSpecSchema.parse(
      readFixture("valid-counterexample.json"),
    );
    expect(parsed.nodes).toHaveLength(4);
    expect(parsed.edges).toHaveLength(3);
    expect(parsed.edges[2].animated).toBe(true);
  });

  it.each([
    "invalid-dangling-edge.json",
    "invalid-duplicate-node.json",
    "invalid-markup-label.json",
  ])("rejects invalid flowchart fixture %s", (name) => {
    expect(() => flowchartSpecSchema.parse(readFixture(name))).toThrow();
  });

  it("keeps legacy sessions without practice valid", () => {
    const parsed = sessionSchema.parse({
      protocolVersion: "1.0",
      language: "hinglish",
      pace: "normal",
      captionsEnabled: true,
      id: "sess_1",
      epoch: 0,
      boardRevision: 0,
      learnerRevision: 0,
      activeTurnId: null,
      expiresAt: "2026-12-28T03:00:00+00:00",
      mode: "fixture",
      board: {
        protocolVersion: "1.0",
        revision: 0,
        objects: [],
        tombstones: [],
        appliedCommands: [],
      },
      messages: [],
      concepts: [],
    });
    expect(parsed.practice).toBeNull();
  });
});
