# ChalkTalk AI — ConstructEd 2026 Submission Write-Up & Demo Script

> Draft prepared in **C5** (`2026-12-28`). Review claims, fill in your final repo/video URLs, and authorize publishing separately on Devpost.

---

## 1. Educational Problem & Inspiration (30%)

Grades can stay high while true understanding slips. A classic failure happens when **two students give the exact same correct answer ("Yes") for opposite reasons**:

- Student 1: *"Yes, because every parent must have exactly two children."* (Broken rule — confuses **binary tree** with **full binary tree**.)
- Student 2: *"Yes, because no node has more than two direct children."* (Valid rule.)

A yes/no quiz gives both students full credit. We built ChalkTalk for learners studying STEM in English who may prefer to explain a rule in Hindi or Hinglish. We want to know whether they can apply the rule when the diagram changes.

## 2. Solution & Originality (25%)

**ChalkTalk AI** pairs **Understand and Diagnose** with **Explain and Explore** — shifting from *verdict scoring* to *reasoning diagnosis, confidence calibration, and visual repair*:

1. **Thesis-first landing page (`/`)** with an animated `stageshow` preview showing two identical `"Yes"` answers diverging on a visual counterexample.
2. **Reasoning Check (`binary_tree_v1` + dynamic topic quizzes)** — *Understand and Diagnose*:
   - Verdict + short explanation (*Teach it back*) in English, Hinglish, or Hindi.
   - **Spot the Flaw** puts two competing explanations side by side.
   - Optional **Confidence tag** (`Guessing`, `Sure`, `Certain`) classified into four honest plain-count **Confidence Calibration** buckets (`Confident misconception`, `Lucky guess`, `Calibrated gap`, `Verified`; untagged/unclear responses stay excluded — zero fake `%` mastery).
   - **Session-wide Misconception Log:** unifies dynamic topic quiz evaluations and `binary_tree_v1` attempts into one filterable, downloadable log showing exact literal quotes, calibration flags, `Rule to watch` notes, and `Model hypothesis (provisional)` vs `Scripted rubric` labels.
   - **Interactive experiment** lets learners change B’s branch from zero to three children. They see when the rule breaks, then explain why the original one-child branch works.
   - **Unseen Transfer Card:** fresh neutral folder hierarchy (`Projects` with 3 direct children `Web`, `API`, `Docs`) with **zero pre-highlights**.
   - **Learning Receipt:** literal quotes of the student's *before* and *after* explanation, explicit *Assisted* vs *Independent* label, and one concrete next step — **never** an invented percentage mastery score.
3. **Interactive React Flow board (`@xyflow/react` + `dagre`, `D44`)** — *Explain and Explore*:
   - Replaced our fragile 743-line general-purpose placement compiler path for ConstructEd lessons with a tiny, renderer-agnostic **`FlowchartSpec`** (`direction`, `nodes`, `edges`, `caption`).
   - Zero LLM coordinates, zero raw SVG/HTML/code execution, deterministic layout, and **click any node** to pre-fill a board-grounded doubt.
4. **Board-grounded doubt separation:**
   - Free side doubts pause the pending Reasoning Check cleanly without scoring it or losing the diagram.
   - Existing ChalkTalk baseline also supports voice STT (Sarvam), timestamped TTS (ElevenLabs), media-clock sync, and push-to-talk interruption/resume.

## 3. Architecture & Technical Quality (25%)

- **Frontend:** Next.js 16, React 19, TypeScript, Tailwind CSS, Zustand, Zod, `@xyflow/react`, `@dagrejs/dagre`, `stageshow` preview kit.
- **Backend:** FastAPI, Python 3.12, Pydantic, `uv`.
- **Cross-language contracts:** versioned JSON Schemas (`contracts/flowchart.v1.schema.json`, `contracts/practice.v1.schema.json`, `session.v1`, `lesson-update.v1`) validated with shared valid/invalid fixtures in both Python and TypeScript.
- **Delivery-bound safety:** rubric transitions are staged on `question()` and committed **only** on `deliver()` with idempotent `requestId` replay. Live model rubric calls (`openrouter` / `freeai`) require **verbatim `evidenceQuote` provenance** — fabricated quotes downgrade safely to neutral `unclear` with zero false misconception label.
- **Keyless Demo mode first:** `APP_MODE=fixture` runs completely without API keys and is visibly labeled **Demo**. Live provider errors never silently fall back to canned responses.

## 4. Evaluation, Known Limits & Next Steps (20%)

We explicitly separate **deterministic system reliability** from **student learning outcomes**:

- **24-case multilingual rubric check** ([tools/eval_practice.py](../tools/eval_practice.py)) — run results recorded in [docs/evaluation-report.md](evaluation-report.md).
- **Automated software checks:** API `pytest`, `ruff`, JSON Schema parity, web `vitest`, `typecheck`, `eslint --max-warnings 0`, Next.js production `build`, and Playwright landing smoke test.
- **Honest limitations:**
  - **No human student pilot yet** — scripted/automated checks prove software reliability, *not* real-world learning gains or long-term retention.
  - **Live FreeAI (`nemotron-3.5-lightning-free`) compatibility findings:** disabling `reasoning` brought latency from >25s timeout down to ~0.9–7.2s. On free-form legacy `visualActions`, the model still exhibited occasional schema errors (`check` as object, extra `content` field, missing `connect.key`). The new React Flow `FlowchartSpec` avoids these legacy `visualActions` pitfalls.
  - **Live voice/multilingual device acceptance & refresh recovery** remain open; sessions are temporary and in-memory (no accounts or persistent database).
- **Next steps:**
  1. Route free-form live lessons through `FlowchartSpec` + React Flow to retire the legacy `visualActions` schema completely.
  2. Run a consenting 5–8 learner pilot comparing pre-lesson explanations, repair uptake, and independent transfer scores.
  3. Add more subjects (BFS/DFS, recursion, probability trees) using the exact same `FlowchartSpec` + `PracticeAttempt` seam.

## 5. AI Assistance Disclosure

Built with AI coding-assistant support (planning, refactoring, test generation, and doc updates). All contracts, test results, and limitations listed here reflect executed checks recorded in [PROGRESS.md](../PROGRESS.md).

## 6. Optional narrated walkthrough

| Time | On screen | Voiceover |
| --- | --- | --- |
| 0:00–0:20 | Landing page (`/`) with animated `ReasoningHeroStage` | "Two students say 'Yes.' Only one understands why. Standard quizzes mark both green. ChalkTalk tests the reasoning behind the answer." |
| 0:20–0:50 | Click **Try Demo — No API Key** → `/learn?practice=binary_tree_v1` | "Here's our keyless Demo mode. Notice the clean React Flow tree, the Hinglish/Hindi/English switch, and the Spot the Flaw comparison." |
| 0:50–1:25 | Pick *"Certain"* confidence, submit `"Yes, because every parent must have exactly two children."` → **Show tutor feedback** | "Same right verdict, wrong rule. Instead of passing it, ChalkTalk adds node D as the single child of B — a live visual counterexample showing 1 ≤ 2." |
| 1:25–1:45 | Remove D, then add children one by one until B has three. | "A leaf works. One child works. Two work. Only the third child breaks the rule." |
| 1:45–2:15 | Submit recheck (`"B has one child..."`) → unseen neutral folder-hierarchy **Transfer** → submit `"No, Projects has 3 direct children."` | "After revising the rule, they get an unhinted folder hierarchy to verify independent transfer — zero pre-highlights." |
| 2:15–2:30 | Scroll to **Confidence calibration & misconceptions** log and **Learning Receipt**, then download the text file. | "Every topic feeds one session diagnostic log — flagging confident misconceptions and lucky guesses with plain counts, never a fake percentage. This walkthrough uses scripted answers; our next step is a learner pilot." |
