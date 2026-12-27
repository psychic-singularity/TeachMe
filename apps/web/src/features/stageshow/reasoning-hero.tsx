"use client";

import { Bar, Collapse, Stage, Text, Window, type Act } from "./kit";
import "./reasoning-hero.css";

type HeroState = {
  selected: "none" | "s1";
  counterShown: boolean;
  receiptShown: boolean;
};

const INITIAL: HeroState = {
  selected: "none",
  counterShown: false,
  receiptShown: false,
};

const POSTER: HeroState = {
  selected: "s1",
  counterShown: true,
  receiptShown: true,
};

async function reasoningScript(a: Act<HeroState>) {
  await a.wait(650);
  a.mark("pick");
  await a.move("student1");
  await a.click("student1");
  await a.set({ selected: "s1" });
  await a.wait(420);

  a.mark("counter");
  await a.set({ counterShown: true });
  await a.wait(560);

  a.mark("receipt");
  await a.set({ receiptShown: true });
  await a.wait(2600);

  await a.snap(INITIAL);
}

export function ReasoningHeroStage() {
  return (
    <div
      className="rh-wrap"
      aria-label="Interactive preview showing two Yes answers leading to a one-child counterexample"
    >
      <Stage
        width={680}
        height={356}
        compact={{ below: 560, width: 358, height: 320 }}
        initial={INITIAL}
        poster={POSTER}
        script={reasoningScript}
        cursor={{
          at: { wide: { x: 470, y: 205 }, compact: { x: 240, y: 170 } },
          style: "arrow",
          ripple: true,
        }}
      >
        {(s) => (
          <>
            <Window
              chrome="card"
              title="ChalkTalk AI · Binary tree check"
              className="rh-window"
            >
              <div className="rh-grid">
                <div className="rh-board">
                  <div className="rh-board-head">
                    <span className="rh-chip">
                      {s.counterShown ? "Counterexample" : "Base tree"}
                    </span>
                    <Bar w={58} h={7} r={4} tone={2} />
                  </div>
                  <div className="rh-tree" aria-hidden="true">
                    <div className="rh-node rh-node--root">A</div>
                    <div className="rh-edges-top">
                      <span className="rh-edge rh-edge--left" />
                      <span className="rh-edge rh-edge--right" />
                    </div>
                    <div className="rh-row-mid">
                      <div className="rh-col-b">
                        <div
                          className="rh-node"
                          data-state={s.counterShown ? "focus" : undefined}
                        >
                          B
                          {s.counterShown && (
                            <span className="rh-node-tag">1 child</span>
                          )}
                        </div>
                        <Collapse open={s.counterShown} reveal="drop">
                          <div className="rh-sub-d">
                            <span className="rh-edge-down">1 ≤ 2</span>
                            <div className="rh-node rh-node--added">D</div>
                          </div>
                        </Collapse>
                      </div>
                      <div
                        className="rh-node"
                        data-state={s.counterShown ? "valid" : undefined}
                      >
                        C
                      </div>
                    </div>
                  </div>
                </div>
                <div className="rh-side">
                  <div className="rh-side-label">Same verdict · Different rule</div>
                  <div
                    className="rh-student"
                    data-target="student1"
                    data-flagged={s.selected === "s1" ? "true" : undefined}
                  >
                    <div className="rh-student-top">
                      <strong>Student 1</strong>
                      <span className="rh-verdict">Yes</span>
                    </div>
                    <Text>Every parent needs exactly 2 children.</Text>
                    {s.selected === "s1" && (
                      <span className="rh-flag">Broken by B → D</span>
                    )}
                  </div>
                  <div className="rh-student rh-student--quiet">
                    <div className="rh-student-top">
                      <strong>Student 2</strong>
                      <span className="rh-verdict">Yes</span>
                    </div>
                    <Text>At most 2 direct children allowed.</Text>
                  </div>
                </div>
              </div>
            </Window>

            <Collapse
              open={s.receiptShown}
              reveal="drop"
              from="below"
              className="rh-receipt-slot"
            >
              <div className="rh-receipt">
                <div className="rh-receipt-head">
                  <span>Learning receipt</span>
                  <span className="rh-receipt-pill">Assisted</span>
                </div>
                <div className="rh-receipt-row">
                  <span className="rh-receipt-k">Verdict</span>
                  <span className="rh-receipt-v">Yes (right)</span>
                </div>
                <div className="rh-receipt-row">
                  <span className="rh-receipt-k">Reasoning</span>
                  <span className="rh-receipt-v rh-receipt-v--warn">
                    Contradicted by 1 child
                  </span>
                </div>
              </div>
            </Collapse>
          </>
        )}
      </Stage>
    </div>
  );
}
