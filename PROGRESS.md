## TeachMe submission reliability

The [recording follow-up](docs/features/submission-reliability.md) covers
classification charts, quiz wording, grading and the six-answer live check.
From apps/api, python -m pytest -q passed 440 tests with three skipped. Scoped
Ruff passed. From the root, npm test passed 217 with one skipped. Typecheck,
lint and production build passed. The initial browser run lacked the browser
path. With PLAYWRIGHT_BROWSERS_PATH pointing at .cache/playwright, five
landing and reasoning-repair Playwright cases passed against fixture mode.
The full browser suite was not rerun. No isolated review or learner study yet.
Next test fresh explanations on unseen topics with an independent answer key.

## Submission UI

Updated the StageShow preview, classroom navigation, starting screens, loading
states and guided progress. [Scope and rollback](https://github.com/psychic-singularity/TeachMe/blob/71c59a062e27dbe9b7f1592f13f3b94f09bdd088/docs/features/submission-ui.md).
216 web tests passed, one skipped. TypeScript and scoped ESLint passed.
Five Playwright checks passed including phone navigation and both fixture
repair paths through receipt download. Inspected desktop and phone screens,
live integration-by-parts chat and the built-in factorial whiteboard.
Independent review pending because an isolated reviewer is unavailable.
Next check the full live grading path on the submission host before sharing.

## Chat math generation and display

Live chat now requests worked math with domain checks and renders guarded inline
and display equations. [Scope, rollback and checks](https://github.com/psychic-singularity/TeachMe/blob/71c59a062e27dbe9b7f1592f13f3b94f09bdd088/docs/features/chat-math.md).
51 web and 28 API tests passed. TypeScript, scoped ESLint and Ruff passed.
Live integration by parts, radical equation and discount checks gave correct
results. Chromium rendered the chain rule and rational equation at 390 and 1200 px
without page overflow. Unsupported TeX stays literal. Model calculations have no
independent verifier. Isolated code review pending, no separate environment.
Next check a follow-up referencing the middle of a long derivation.

## Flowchart decision & quiz contrast prompt tightening · December 29, 2026

Tightened two live FreeAI failure causes surfaced by the new error summaries (keeping validation rules strict):

- **Flowchart decision edges ([quick.py](apps/api/app/api/quick.py)):** Added a concrete 2-branch decision edge example (`Yes` / `No`) and clarified using `kind: "step"` for non-branching checks. Updated `_check_generated_chart()` error text to report the exact outgoing edge count and labels so retries can fix the node directly.
- **Quiz outcome contrast ([quick.py](apps/api/app/api/quick.py)):** Specified `EXACTLY 4 objects: 2 with "outcome": true and 2 with "outcome": false — NEVER all true or all false` in both the `quick_quiz()` system and retry prompts.
- **Flowchart caption length ([quick.py](apps/api/app/api/quick.py)):** Requested captions under 160 characters and trimmed plain overlong captions (> 200 chars, no `<`/`>`) at a word boundary with `…` before strict `FlowchartSpec` validation, so wordy captions never fail an otherwise valid diagram.
- **Verification:** `pytest apps/api/tests/test_quick.py -q` passed (`29 passed in 1.94s`); `ruff check` clean. Live topic retry pending user check. Independent code review pending.
- **Next task:** Re-test the topic that triggered both errors in the browser; if clean, commit and run `npm run build --workspace @chalktalk/web` + Playwright E2E.

## Quiz grading & Learning Receipt fixes · December 29, 2026

Fixed three bugs that caused valid learner answers (e.g. `"student 1 is correct. 6(not prime) has 1,2,3,6 as divisors"`) to be misgraded as `unclear / contradicted` and echoed in `Rule to watch`:

- **Choice parsing:** Broadened the `explicit` regex in [quick.py](apps/api/app/api/quick.py) to split `.`, `,`, `:`, `;`, dashes, or newlines after `student 1/2 is correct/right` (not only `because`), isolating the choice from the explanation.
- **Explicit `verdict` key:** Included `verdict (correct|incorrect|unclear)` in the grader JSON spec whenever `selected is None`, stopping silent Pydantic defaults to `"unclear"`.
- **Feedback-before-reasoning JSON order & non-member distinction:** With `reasoning: {"enabled": false}`, FreeAI emitted `"reasoning": "contradicted"` *before* analyzing the claim in `"feedback"`. Reordered requested JSON keys to `evidenceQuote` → `feedback` → (`verdict`) → `reasoning` → `challengeInput` → `misconceptionNote`, and stated clearly that showing a non-member fails `validRule` is `supported` (including fresh learner-invented examples).
- **Verification:** `pytest apps/api/tests/test_quick.py -q` passed (`28 passed in 1.88s`); `ruff check` clean. Live FreeAI evaluation passed **5/5** cases (`6` not prime → `correct/supported`, `9` odd prime → `correct/contradicted`, `student 2` overgeneralization → `incorrect/contradicted`, `7` prime → `correct/supported`, unseen `2100` leap year → `correct/supported`).
- **Limits & next task:** Single live sample per case (`auto/coding:free` remains non-deterministic; live grades stay labeled `Model hypothesis (provisional)`). Independent code review pending. Next task: re-test **Revise my explanation** in the browser, run `npm run build --workspace @chalktalk/web` + Playwright E2E, commit/push, and record the demo video.

## FreeAI JSON reliability fixes · December 29, 2026

Applied the three targeted fixes for FreeAI invalid-JSON failures without loosening `FlowchartSpec` markup checks:

- **Shared balanced JSON extractor:** Added `extract_json_object()` in [openrouter.py](apps/api/app/providers/openrouter.py) (scans embedded code fences and uses `json.JSONDecoder().raw_decode` to handle prose before/after JSON and braces inside strings). Reused by `quick._extract_json()` in [quick.py](apps/api/app/api/quick.py) and `OpenRouterPlanner.classify_practice_answer()`.
- **FreeAI flowchart & quiz format/prompt alignment:** Switched FreeAI `quick_flowchart()` requests to `response_format: {"type": "json_object"}` (matching `_quiz_completion`), explicitly warned against ASCII `<` and `>` even in math expressions (`i > 5`, `x < 10`) in both the system and retry prompts, and instructed omitting `protocolVersion`, `state`, and `animated`. In `quick_quiz()`, replaced the priming `"change is the input"` wording with an explicit `{"change":"example",...}` example warning never to use `"input"`, and added a narrow `model_validator(mode="before")` on `ProposedScenario` in [topic_lab.py](apps/api/app/services/topic_lab.py) mapping `"input"` to `"change"` only when `"change"` is absent.
- **Sanitized error logging and surfacing:** Added `_short_error()` and `chalktalk.quick` warning logs in [quick.py](apps/api/app/api/quick.py); final `502 invalid_flowchart` and `502 invalid_quiz` responses now include a concise single-line validation summary instead of swallowing the error. Added flex gap/wrapping to `.lw-error` in [learn-workspace.css](apps/web/src/features/session/learn-workspace.css) so inline retry buttons no longer touch alert text.
- **Verification:** `pytest apps/api/tests/test_quick.py apps/api/tests/test_freeai.py apps/api/tests/test_openrouter.py -q` passed (`81 passed, 1 skipped in 3.11s`) earlier; after the `invalid_quiz` + `input`/`change` fixes, `pytest apps/api/tests/test_quick.py -q` passed (`27 passed in 1.84s`), `ruff check` and `npm run typecheck --workspace @chalktalk/web` passed. Live `POST http://127.0.0.1:8000/api/v1/flowchart` returned `200` for `"how to find 5!"` (`6` nodes, `6` edges) and `"How to check if a number is prime"` (`7` nodes, `11` edges); live `POST /api/v1/quiz` returned `200` for `"How to check if a number is prime"` (`changes=input 9 | input 2 | input 15`).
- **Limits & next task:** `standard_factorial()` still matches `n!` / `factorial` rather than numeric `5!`, and `auto/coding:free` can still fail semantically across unseen topics. Independent code review pending. Next task: run `npm run build --workspace @chalktalk/web`, Playwright E2E, and a full live click-through before recording the demo video.

## Confidence Calibration Flag + Session-wide Misconception Log (Option B) · December 28, 2026

Added two **Understand and Diagnose** features across **all** quiz modes (both dynamic `/api/v1/quiz/evaluate` topics and `binary_tree_v1`) with zero backend contract changes, zero new dependencies, and zero invented `%` mastery scores:

- **New:** [diagnostic-log.ts](apps/web/src/features/session/diagnostic-log.ts) (`classifyCalibration()` separating `confident_misconception`, `lucky_guess`, `calibrated_gap`, `verified`, and `unclassified` for untagged/unclear responses; unified `fromTopicQuizEval` / `fromPracticeAttempt` adapters; plain-count `summarizeCalibration()`; percentage-free `formatDiagnosticReport()`) and [diagnostic-log-panel.tsx](apps/web/src/features/session/diagnostic-log-panel.tsx) (4-bucket count grid, filter chips `All` / `Confident traps` / `Lucky guesses` / `Gaps & misconceptions`, literal quotes, `Rule to watch`, `Model hypothesis (provisional)` vs `Scripted rubric` labels, download `.txt`, and **Clear quiz log**).
- **Updated:** [learn-workspace.tsx](apps/web/src/features/session/learn-workspace.tsx) (event-driven `topicQuizLog` state combined with `practice.attempts` via `useMemo`; immediate calibration pill + hint inside dynamic quiz `Learning Receipt`; cleared on **Start fresh session**), [globals.css](apps/web/src/app/globals.css) (`.diag-*` light-mode styles), [docs/submission-writeup.md](https://github.com/psychic-singularity/TeachMe/blob/71c59a062e27dbe9b7f1592f13f3b94f09bdd088/docs/submission-writeup.md) (frames *Understand and Diagnose + Explain and Explore*).
- **Tests:** [diagnostic-log.test.ts](apps/web/src/features/session/diagnostic-log.test.ts).
- **Limit:** Log is session-only in browser memory (no accounts/persistence yet); **Clear quiz log** clears only dynamic quiz entries and does not mutate server `binary_tree_v1` history. Independent code review pending.

## Live quiz reliability follow-up

The solver now supplies the question for each experiment. Procedure cases include proposed outputs and optional repairs have less time. API suite passed 430 tests, 3 opt-in skips, focused Ruff clean. FreeAI still returned an incorrect century boundary, rejected stack examples and timed out on facts versus opinions. Isolated review pending. Next task is to verify generated numeric boundary examples against their stated rule. See docs/features/topic-experiments.md.

## Topic experiments and grading · December 28, 2026

Live quizzes use the submitted topic, checked cases, a separate reasoning grade for explicit choices and bounded retries. See [the task record](https://github.com/psychic-singularity/TeachMe/blob/71c59a062e27dbe9b7f1592f13f3b94f09bdd088/docs/features/topic-experiments.md) for the changed path, examples and rollback. The final API run passed 429 tests with 3 optional skips. Focused Ruff, web typecheck and config lint passed. Chromium verified predictions and revision on prime numbers. Live palindromes, triangles and Moon produced cases. A dawn input in an evening exercise prompted a final filter confirmed by replay. FreeAI can still give misleading assumptions, use a weak shortcut or fail both attempts. The same model can agree with its own error. OpenRouter returned 401. Independent review pending.

Next task is to measure question and explanation accuracy against a held-out set of teacher-checked examples before making reliability claims.

## Live quizzes now use one generator across topics. Fixture lessons remain separate. Palindrome and perimeter cases worked but palindrome grading contradicted the displayed rule. Added a conflict guard. Moon generation failed. Next task is to investigate invalid quiz responses. Independent review pending. 18 quick tests passed before guard.
## Topic reliability · December 28
Live FreeAI grading supported correct explanations for fixed-voltage Ohm's law and price ceilings. Reference cases now use explicit thresholds, market equations and fraction cross-products. A live fractions pair had two positive answers before the fix. Its replacement was tested locally. Generation and evaluation retry a provider timeout once. 56 focused pytest passes and Ruff clean. Independent review pending. Arbitrary AI cases still require semantic checks and providers can still time out. Next task is to verify contrasting outcomes on unseen generated examples.

## Topic experiments · latest December 28
Built dynamic prediction cases, grading and revision, with built-in factorial and binary search. Chromium verified the exact n! report including corrected live reasoning. 15 quick API tests passed. Live generation can time out or generate ambiguous cases, especially fixed-voltage and price-ceiling examples. Independent review pending. Next task is to validate generated case assumptions before grading. See docs/features/topic-experiments.md.
# Current project progress

Last updated: 2026-12-28.

## Whiteboard flowchart quality · December 28 · current

General whiteboards now support manual path tracing, branching, loops, back and reset. The editable branch experiment and graded repair remain specific to binary trees. Generated diagrams get additional structure checks and clearer arrow routing. [Results, limitations and rollback](https://github.com/psychic-singularity/TeachMe/blob/71c59a062e27dbe9b7f1592f13f3b94f09bdd088/docs/features/flowchart-quality.md).

Verified 49 focused API tests, 209 web tests with one skipped, 2 browser tests, typecheck and focused lint. Seven live topics sampled with retries. Generation is variable and does not guarantee correct reasoning. Independent review pending. Next task: measure first-attempt correctness on a fresh set of unseen problems, including HTTP response bodies and algorithm edge cases.

## ConstructEd reasoning check · December 28

Delivered an interactive branch experiment, visible feedback, a transfer challenge without example answers, a downloadable receipt and safer grading. Returning from Chat now preserves the active check. The recorded 63-second demo (local file `.cache/constructed-reliability-01a2/ChalkTalk-Demo.mp4`) and code patch (local file `.cache/constructed-reliability-01a2/prototype.patch`) are local only.

API 416 passed and 3 skipped, web 208 passed and 1 skipped, Chromium 4 passed, multilingual fixtures 24/24. TypeScript, focused ESLint and Ruff passed. One live English FreeAI lesson reached the repaired receipt after earlier failures. Live grading remains provisional. Independent review, device testing, publication and a learner pilot remain pending. See [task record](https://github.com/psychic-singularity/TeachMe/blob/71c59a062e27dbe9b7f1592f13f3b94f09bdd088/docs/features/constructed-reliability.md).

Next task: conduct the [anonymous learner pilot](docs/evaluation-report.md) and report exact counts for assisted repair and independent transfer.

## C6 — Hamburger workspace (`Chat` / `Whiteboard` / `Quiz`) + direct `/chat` & `/flowchart` — 2026-12-28

Scope: redesigned `/learn` around the user's requested navigation — clean slide-out **hamburger menu (`☰`)** on both desktop and mobile switching between **Chat** *(default)*, **Whiteboard** (React Flow), and **Quiz** (Reasoning Check + Understanding Map + Learning Receipt), with **Settings & Audio** tucked inside the drawer. Added reliable plain-text `POST /api/v1/chat` and strict `POST /api/v1/flowchart` endpoints so free-form **FreeAI** (`auto/coding:free`) works reliably without legacy `visualActions`.

### Delivered

- **Backend endpoints:** [quick.py](apps/api/app/api/quick.py) registered in [main.py](apps/api/app/main.py) (`POST /api/v1/chat`, `POST /api/v1/flowchart`), keeping `reasoning: {"enabled": false}` on FreeAI, concrete 3-node `FlowchartSpec` prompt example, strict Pydantic validation, and labeled keyless Demo (`APP_MODE=fixture`) fallbacks.
- **Hamburger workspace:** [learn-workspace.tsx](apps/web/src/features/session/learn-workspace.tsx) + [learn-workspace.css](apps/web/src/features/session/learn-workspace.css) + [learn/page.tsx](apps/web/src/app/learn/page.tsx). Default `/learn` lands on **Chat**; `/learn?practice=binary_tree_v1` opens **Quiz** directly. One shared state preserves chat history, flowchart, and quiz receipt across all views.
- **Cross-view bridges:** Chat reply → **`Visualize on Whiteboard →`**; Chat chip → **`Test my understanding → Quiz`**; Whiteboard node click → jumps to **Chat** pre-filled with *"Explain node ..."*; Quiz counterexample → **`Open on Whiteboard →`**; Quiz link → **`Ask a doubt in Chat (not graded)`**.
- **Tests:** [test_quick.py](apps/api/tests/test_quick.py) (fixture + mocked live), updated [landing.spec.ts](tests/e2e/landing.spec.ts) (hamburger menu view switching).

### Verification executed

- **Live FreeAI (`auto/coding:free`) calls:** `POST /api/v1/chat` **200 in 4.43 s**; `POST /api/v1/flowchart` **200 in 7.80 s** (6 nodes, 6 edges, strict `FlowchartSpec` validated).
- `ruff check` (`quick.py`, `main.py`, `test_quick.py`) — **All checks passed.**
- `pytest tests/test_quick.py tests/test_practice.py tests/test_freeai.py tests/test_health.py -q` — **24 passed** (`test_quick.py` 2/2 re-run after prompt example update).
- Web `typecheck` — **passed.** `eslint . --max-warnings 0` — **passed.** `npm run build` — **passed.** `vitest` — **17 passed | 1 skipped files; 208 passed | 1 skipped tests.**

### Live Chromium audit & fixes (`2026-12-28`)

Ran full live Chromium walkthrough against running Next.js `:3000` + FastAPI `:8000` (`TEACHING_PROVIDER=freeai`, `auto/coding:free`) and visually inspected screenshots across desktop (1440×900) and mobile (390×844):

1. **Blank React Flow canvas (fixed):** `.flowchart-canvas` had no explicit pixel height inside flex wrappers. Set explicit heights (`480px` default, `520px` Whiteboard, `320px` Quiz) + `style={{ width: "100%", height: "100%" }}` + `minZoom={0.2}` on `<ReactFlow>`.
2. **Live Quiz rubric `502` (fixed):** `classify_practice_answer()` needed a concrete JSON example, `max_tokens=512`, optional code-fence stripping, and 1 bounded repair retry, plus explicit separation of `verdict` from `reasoning`. Verified live end-to-end: submitted wrong-reason `"Yes, because every parent must have exactly two children."` with `Certain` confidence → rendered `B → D` counterexample + `Understanding Map` (`Needs review · 1 attempt`) + `Learning Receipt` (`Model hypothesis (provisional)`).
3. **Mobile 390px horizontal overflow (fixed):** hid `.lw-section-pill` on small screens and compacted header/language toggle + added composer scroll clearance (`scrollW=390, clientW=390, overflow=false`).
4. **Chat raw `**` Markdown (fixed):** added safe React inline-bold renderer (`renderInlineMarkdown`, zero `dangerouslySetInnerHTML`) + tightened plain-text prompt.
5. **Whiteboard linear thread & Quiz `left`/`right` order (fixed):** added branching taxonomy example prompt to `/api/v1/flowchart` (live result: 11 nodes, 10 edges, zero `Start`/`End`), and swapped left/right subtrees in `flowchart-layout.ts` when edges are labeled `"left"`/`"right"` (`B` x=475 < `C` x=755).
6. **Landing hero cursor placement (fixed):** nudged wide poster cursor clear of the word `"exactly"`.
7. **Settings & Audio drawer (fixed):** grouped controls into cards and tucked **Audio playback** & **Diagnostics & timing** into collapsed inner disclosures.

**Re-audit result:** `ERRORS: []`, `HTTP_FAILS: []`, `chat has raw **: false`, `mobile overflow: false`, `ruff` / `pytest` (16/16) / `vitest` (11/11 targeted) / `typecheck` / `eslint --max-warnings 0` all green.

### Context-aware whiteboard node grounding (`2026-12-28`)

- **Server-derived graph context:** `POST /api/v1/chat` now accepts optional `sessionId` + `diagramContext: { topic, selectedNodeId, flowchart?, currentConcept? }` and derives `{ topic, selectedNode, selectedNodeLabel, parent, directChildren, currentConcept }` exclusively from the validated active `FlowchartSpec` (never trusting client-supplied `parent`/`directChildren`). Rejects missing nodes with `422 unknown_node`. When `sessionId` has an active `binary_tree_v1` stage, the server overrides any spoofed client graph with the authoritative `FLOWCHART_STAGES` diagram.
- **Grounded replies:** fixture mode answers dynamically from `directChildren`/`parent` (e.g. `B` with child `D`: *"B has one direct child, D. A binary tree allows up to two children, so B satisfies the rule."*); live mode injects the verified context JSON into the system prompt.
- **Transfer integrity:** added `transferAssisted` on `s.practice` (`apps/api/app/services/practice.py`). Asking a contextual help question during `awaiting_transfer` via either `/api/v1/chat` (with `sessionId`) or `/api/v1/sessions/{sid}/turns` flags `transferAssisted = True` under `session.lock`, downgrading transfer `assistance` from `"independent"` to `"after_feedback"`, `endReason` to `"completed_after_repair"`, and receipt label to `"Completed transfer with contextual help"`.
- **UI wiring:** [learn-workspace.tsx](apps/web/src/features/session/learn-workspace.tsx) remembers clicked node context from **Whiteboard** and **Quiz**, shows a dismissible `Focused on <node> · graph context attached` pill (amber warning during `awaiting_transfer`), pre-fills `"Why is B still valid?"` for counterexample node `B`, and clears stale context on board/session/quiz reset.
- **Tests:** 4 new integration tests in [test_quick.py](apps/api/tests/test_quick.py) (server derivation ignoring spoofed client graph, `422 unknown_node`, transfer assistance integrity, live prompt context).
- **Verification:** `ruff check` passed; `pytest tests/test_quick.py tests/test_practice.py tests/test_freeai.py tests/test_teaching.py -q` (**42 passed**); `typecheck`, `eslint --max-warnings 0`, and targeted `vitest` (**11/11**) passed. Independent review pending.

### Dynamic topic-aware Quiz (`2026-12-28`)

- **Problem fixed:** Opening **Quiz** in `/learn` previously defaulted to and forced the hardcoded `binary_tree_v1` Reasoning Check even after asking a different topic in Chat or generating another Whiteboard flowchart.
- **Backend endpoints:** Added `POST /api/v1/quiz` and `POST /api/v1/quiz/evaluate` in [quick.py](apps/api/app/api/quick.py) backed by a bounded in-memory `_QUIZ_STORE` (max 100 entries, FIFO eviction). Public responses omit `validOptionId`. Fixture mode ships curated topic-specific checks (living beings/classification, HTTP/web) plus a generic dynamic fallback; live mode generates a two-student same-verdict Reasoning Check with 1 retry and requires a verbatim `evidenceQuote` substring inside `answer` (otherwise downgrades to `unclear` with zero `misconceptionNote`).
- **Workspace UI:** Updated [learn-workspace.tsx](apps/web/src/features/session/learn-workspace.tsx) to track `quizMode` (`"none" | "topic" | "binary_tree"`) and `activeTopic`. Opening **Quiz** builds a quiz for `activeTopic` or shows a topic chooser (with an explicit **`Binary Tree Guided Demo`** button), clears the previous quiz while regenerating, only attaches `boardFlowchart` when `boardTopic` matches `cleanTopic`, binds `topic_quiz` node clicks to `topicQuiz.flowchart` + `topicQuiz.topic`, copies `topicQuiz.topic` when opening on Whiteboard, and no longer reloads `binary_tree_v1` on **Start fresh session**. `/learn?practice=binary_tree_v1` still opens the guided demo directly.
- **Tests:** Added 3 tests in [test_quick.py](apps/api/tests/test_quick.py) (fixture living-beings quiz omitting `validOptionId` + 4 rubric outcomes, generic fallback + `404 quiz_missing`, live mocked generation + fabricated-quote suppression).
- **Verification:** `ruff format` / `ruff check` passed; `pytest tests/test_quick.py tests/test_practice.py tests/test_freeai.py tests/test_health.py -q` (**31 passed**); live FreeAI (`auto/coding:free`) smoke test for `"Classification of living beings"` returned `200` on both `/api/v1/quiz` (`has validOptionId leak: False`, mushroom/fungi kingdom) and `/api/v1/quiz/evaluate` (`correct`/`supported`, `source: "model_hypothesis"`); `typecheck`, `eslint --max-warnings 0`, targeted `vitest` (**11/11**), `next build`, and `git diff --check` all passed after the `boardTopic` match guard. Independent review pending.

### Exact next task

Commit & push all C4/C5/D46/live-audit fixes to `origin` (`TeachMe.git`) when you're ready, and record the 2:30 demo video!

---

## C5 — Evaluation, E2E updates, Devanagari fix & submission draft — 2026-12-28 (completed, uncommitted)

Scope: updated legacy classroom E2E specs from `/` to `/learn`, added `tests/e2e/landing.spec.ts`, built & ran a 24-case EN/HI/Hinglish rubric eval (`tools/eval_practice.py`), fixed a real Devanagari combining-mark bug caught by that eval, recorded honest live FreeAI findings, and drafted the Devpost write-up + 2:30 demo script. Also includes prior uncommitted C4 work and FreeAI `reasoning`/`check`/`visualCatalog` fixes.

### Delivered

- **24-case multilingual eval (`tools/eval_practice.py`) + [docs/evaluation-report.md](docs/evaluation-report.md):** initial run caught **6/8 Hindi cases failing** because `[^\w\s<=]` stripped Devanagari combining marks (`\u0900-\u097f` matras). Fixed `normalize_text()` + `"2 की सीमा में"` in [practice.py](apps/api/app/services/practice.py); final result **24/24 passed** (EN 8/8, Hinglish 8/8, HI 8/8) with **0/5 false misconceptions** on ambiguous cases.
- **Live FreeAI fixes (`openrouter.py` / `freeai.py`):** kept `reasoning: {"enabled": false}` on FreeAI (fixed >25 s timeout → 0.87–7.19 s), tightened `check` string-only rule and `visualCatalog` key-only rule. Documented remaining legacy `connect.key` quirk on free-form `visualActions` honestly in `docs/evaluation-report.md`.
- **Playwright E2E:** updated 8 existing classroom specs (`classroom`, `interruptions`, `pipeline-benchmark`, `polish`, `submission`, `teaching`, `tts`, `voice`) from `page.goto("/")` → `page.goto("/learn")`; added [landing.spec.ts](tests/e2e/landing.spec.ts) (desktop 1440 + mobile 390 zero overflow, CTA navigation).
- **Submission draft:** [docs/submission-writeup.md](https://github.com/psychic-singularity/TeachMe/blob/71c59a062e27dbe9b7f1592f13f3b94f09bdd088/docs/submission-writeup.md) covering all 4 judging weights (30/25/25/20), honest limits, AI assistance disclosure, and 2:30 demo video script.

### Verification executed

- `tools/eval_practice.py` — **24/24 passed** (0/5 false misconceptions on ambiguous cases).
- `pytest -q` (full API suite before 1-line Devanagari fix) — **379 passed, 3 skipped (24.39 s)**; `pytest tests/test_practice.py -q` after fix — **10 passed (1.73 s)**.
- `export_contracts --check` — **All JSON Schemas match Pydantic.**
- `ruff check` (`app/services/practice.py`, `app/providers/openrouter.py`, `app/providers/freeai.py`, `tests/test_freeai.py`, `tests/test_practice.py`) — **All checks passed.**
- `playwright test tests/e2e/landing.spec.ts --workers=1` — **2 passed, 0 failed (5.3 s).**
- Web `vitest` (208 passed, 1 skipped), `typecheck`, `eslint --max-warnings 0`, `next build` — **all green** (no web source changed since C4 run).
- **Not run / remaining:** full classroom E2E suite after `/learn` path edit, live `classify_practice_answer()` key test, human learner pilot, demo video recording, Devpost publishing (requires your review/approval), and independent code review (pending).

### Exact next task

Review & commit **C4 + FreeAI fixes + C5** cleanly, run a quick click-through / record the 2:30 demo on `/learn?practice=binary_tree_v1` in `APP_MODE=fixture`, and optionally switch free-form live lessons to `FlowchartSpec` + React Flow.

---

## C4 — Learning Receipt, prerequisite stepper & live rubric — 2026-12-28 (implemented, uncommitted)

Scope: built the Learning Receipt and semantic 3-node prerequisite stepper, wired them into `/learn`, and added strict live `RubricObservation` classification for `openrouter` and `freeai` (rejecting fabricated quotes and declining unsupported `gemini` without silent fallback). Zero dependency changes.

### Delivered

- **Backend live rubric (`binary_tree_v1`):** added strict `RubricObservation` in [practice.py](apps/api/app/schemas/practice.py), deterministic `observation_to_evaluation()` (rejects fabricated quotes by downgrading to neutral `unclear` with zero misconception label, enforces `misconceptionCode` only when `reasoning == "contradicted"`), `source` param on `apply_practice_transition`, `OpenRouterPlanner.classify_practice_answer()` (inherited by `FreeAIPlanner`), and live routing in `TeachingService.question()` (returns `501 practice_provider_unsupported` for `gemini`, `502`/`504` on transport errors leaving practice unscored).
- **Frontend components:** [learning-receipt.tsx](apps/web/src/features/session/learning-receipt.tsx) (literal before/after student quotes, optional confidence, counterexample indicator, unseen transfer result, *Assisted*/*Independent*, next step, explicit `Demo rubric (scripted)` vs `Model hypothesis (provisional)` tag — zero `%` scores), [practice-panel.tsx](apps/web/src/features/session/practice-panel.tsx) (semantic `<ol>` stepper for `Untested` / `Needs review` / `Assisted` / `Independent`), wired into [classroom.tsx](apps/web/src/features/session/classroom.tsx) with responsive CSS in `globals.css`.
- **Tests:** extended [test_practice.py](apps/api/tests/test_practice.py) (mocked live `freeai` `exactly_two` → counterexample as `model_hypothesis`, fabricated quote downgrade, unsupported `gemini` rejection) and added [practice-panel.test.ts](apps/web/src/features/session/practice-panel.test.ts) (direct/repaired/skipped receipts, zero `%`, provisional label).

### Verification executed

- `ruff check` (5 touched API files) — **All checks passed.**
- `python -m app.export_contracts --check` — **All JSON Schemas match Pydantic.**
- `pytest tests/test_practice.py tests/test_freeai.py tests/test_openrouter.py tests/test_teaching.py tests/test_interruptions.py -q` — **100 passed, 1 skipped (6.44s).**
- `vitest run` (`@chalktalk/web`) — **17 passed | 1 skipped files; 208 passed | 1 skipped tests.**
- `npm run typecheck` — **passed.**
- `eslint . --max-warnings 0` (`@chalktalk/web`) — **passed.**
- `npm run build` (Next.js 16.4.6) — **passed.**
- **Not run / notes:** live FreeAI/OpenRouter rubric call with real API key unverified; server restart stopped the earlier dev servers (`task-404`/`task-405`). Playwright E2E and independent review pending (**C5**).

### Exact next task

Start **C5**: update older E2E specs from `/` to `/learn`, run landing/practice E2E + 12–24 case evaluation table, and draft the Devpost write-up + demo script.

---

## C3 — Thesis-first landing page & `/learn` route — 2026-12-28 (committed `5780d52`)

Scope: moved `TeachingClassroom` to `/learn` (supporting `?practice=binary_tree_v1` 1-click auto-launch) and built the ConstructEd 2026 landing page at `/` with an animated `stageshow` hero (`ReasoningHeroStage`). Zero backend, contract, or dependency changes.

### Delivered

- **Stageshow hero (`ReasoningHeroStage`):** [reasoning-hero.tsx](apps/web/src/features/stageshow/reasoning-hero.tsx) + [reasoning-hero.css](apps/web/src/features/stageshow/reasoning-hero.css). Animated 5-beat loop (base tree `A → B, C` + two identical `"Yes"` answers → cursor clicks Student 1 → one-child counterexample `D` drops under `B` with `1 ≤ 2` → Learning Receipt satellite slides in), poster frame shows payoff, responsive `compact` layout below 560 px.
- **Landing page (`/`):** [landing-page.tsx](apps/web/src/features/landing/landing-page.tsx) + [landing.css](apps/web/src/features/landing/landing.css) + [page.tsx](apps/web/src/app/page.tsx). Hero hook (*"Two students say 'Yes.' Only one understands why."*), **Try Demo — No API Key** (`/learn?practice=binary_tree_v1`), **Ask Your Own Topic** (`/learn`), 5-step flow strip, 3 ConstructEd thematic pillars, honest session-only footer, desktop + 390 px responsive styling, reduced-motion safe.
- **Classroom route (`/learn`):** [learn/page.tsx](apps/web/src/app/learn/page.tsx) + `initialPractice` prop in [classroom.tsx](apps/web/src/features/session/classroom.tsx) with `useRef` StrictMode guard.

### Verification executed

- `npm run typecheck` — **passed.**
- `eslint . --max-warnings 0` (`@chalktalk/web`) — **passed.**
- `npm run build` (Next.js 16.4.6 Turbopack) — **passed** (`/` static, `/learn` dynamic).
- `vitest run` (`@chalktalk/web`) — **16 passed | 1 skipped files; 206 passed | 1 skipped tests.**
- **Not run / follow-up:** Playwright E2E and stageshow visual film/screenshot inspection pending (**C5**). Existing classroom E2E specs (`classroom`, `interruptions`, `pipeline-benchmark`, `polish`, `submission`, `teaching`, `tts`, `voice`) still call `page.goto("/")` and must be updated to `/learn` in **C5**. Independent review pending.

### Exact next task

Start **C4** (`learning-receipt.tsx`, 3–4 node prerequisite stepper, and optional strictly validated live OpenRouter/FreeAI `FlowchartSpec` + rubric observation).

---

## C2 — React Flow board (`@xyflow/react` + `dagre`) & doubt UX — 2026-12-28 (committed `e9094df`)

Scope: installed & locked `@xyflow/react@13.1.0` and `@dagrejs/dagre@3.1.5` (`apps/web/package.json` + `package-lock.json`), built the deterministic Flowchart board, and wired Reasoning Check entry, clickable-node doubts, language toggle, confidence buttons, `"Spot the Flaw"` card, demo example chips, and skip/deliver controls into `classroom.tsx`. Legacy SVG `Whiteboard` and `visual_compiler.py` remain untouched.

### Delivered

- **FreeAI `.env` configured (secret not logged):** wrote `FREEAI_BASE_URL`, `FREEAI_API_KEY`, and `FREEAI_MODEL=auto/coding:free` into gitignored `.env` (`.gitignore:5:**/.env`). Existing `.env` keys preserved; `TEACHING_PROVIDER` is not yet set in `.env`, so backend still defaults to `openrouter` until set to `freeai`.
- **Deterministic layout helper:** [flowchart-layout.ts](apps/web/src/features/board/flowchart-layout.ts) lays out `FlowchartSpec` (`TB`/`LR`) via `@dagrejs/dagre` with fixed node sizing and `smoothstep` edges, preserving stable IDs.
- **Interactive React Flow board:** [flowchart-board.tsx](apps/web/src/features/board/flowchart-board.tsx) renders node kinds (`start_end`, `step`, `decision`, `note`), accessible state badges (`Focus`, `Valid`, `Issue`, `New`), auto `fitView`, and **click-node → Ask about this node** switching cleanly into free-doubt mode.
- **Classroom & store UX:** [store.ts](apps/web/src/features/session/store.ts) (`start(p, practiceId?)`, `confidence` option, `skipPractice()`), [classroom.tsx](apps/web/src/features/session/classroom.tsx) (1-click **Try Reasoning Check**, visible **English / Hinglish / हिंदी** switch, **Ask about this board** chips, **Spot the Flaw** card, *Assessed answer* vs *Free doubt · not graded* badges, **Guessing / Sure / Certain** confidence tag, fixture example chips, **Skip check**, and **Show tutor feedback** button), and cohesive light-indigo + mobile CSS in `globals.css`.
- **Tests:** [flowchart-layout.test.ts](apps/web/src/features/board/flowchart-layout.test.ts) (4 tests proving deterministic, non-overlapping layout across all 3 `binary_tree_v1` stages and `D` placed below `B`).

### Verification executed

- `vitest run` (`@chalktalk/web`) — **16 passed | 1 skipped test files; 206 passed | 1 skipped tests.**
- `npm run typecheck` — **passed.**
- `eslint . --max-warnings 0` (`@chalktalk/web`) — **passed.**
- `npm run build` (Next.js 16.4.6 Turbopack) — **compiled & prerendered cleanly.**
- **Not run:** Playwright E2E against the new React Flow UI (planned in C5 / next check), live FreeAI API call, and independent code review (pending).

### Exact next task

Start **C3** (thesis-first landing page reusing `apps/web/src/features/stageshow/` with 1-click **Try Demo** and **Ask Your Own Topic** CTAs), or verify **C2** interactively in the browser first.

---

## FreeAI.com provider support — 2026-12-28 (implemented, uncommitted)

Added optional `TEACHING_PROVIDER=freeai` using FreeAI.com's OpenAI-compatible Chat Completions endpoint (`https://www.freeai.com/api/v1/chat/completions`), reusing `OpenRouterPlanner` validation, repair, timeout, and size bounds without sending OpenRouter-only `provider`/`reasoning` fields.

- Changed: `apps/api/app/config.py` (`FREEAI_API_KEY`, `FREEAI_MODEL` default `auto/chat:free`, HTTPS-only `FREEAI_BASE_URL`), `apps/api/app/providers/openrouter.py` (parameterized provider name/endpoint/key/OpenRouter controls), `apps/api/app/providers/freeai.py` (`FreeAIPlanner`), `apps/api/app/services/teaching.py`, `.env.example`, `compose.yaml`.
- Tests: `apps/api/tests/test_freeai.py` (**4 passed**), `test_submission_startup.py` (parametrized with `freeai`), `test_openrouter.py`, `test_practice.py`, `test_health.py` (**77 passed, 1 skipped** prior to fixing mock payload in `test_freeai.py`, which now passes 4/4), `ruff check` passed.
- Unverified: live `freeai.com` API compatibility (including strict `response_format: json_schema` support on `auto/*:free` vs named models) requires a real `FREEAI_API_KEY`.

---

## C1 — `FlowchartSpec` & Reasoning Check backend contract — 2026-12-28 (committed `7258979`)

Scope: additive backend + shared contract + Zod parity for ConstructEd **C1** (`D43`/`D44`). Zero changes to `visual_compiler.py`, legacy SVG rendering, React components, npm/uv lockfiles, or `.env`.

### Delivered

- **Renderer-agnostic `FlowchartSpec`:** `apps/api/app/schemas/flowchart.py`, `contracts/flowchart.v1.schema.json`, `apps/web/src/features/board/flowchart-schema.ts`, and shared valid/invalid fixtures under `fixtures/flowchart/`. Uses `source`/`target` on edges (matches `@xyflow/react`, avoids Pydantic field-alias pitfalls with `exclude_unset`), rejects duplicate IDs, dangling edges, and `<`/`>` markup (uses Unicode `≤` in labels/captions).
- **Reasoning Check contracts & service (`binary_tree_v1`):** `apps/api/app/schemas/practice.py`, `contracts/practice.v1.schema.json`, `apps/web/src/features/session/practice-schema.ts`, and pure module `apps/api/app/services/practice.py` (EN/HI/Hinglish prompts, edge-based `direct_children` counter, public `"Spot the Flaw"` prompt without answer key, 3 `FlowchartSpec` stages: `initial_tree`, `one_child_counterexample`, neutral unhinted `folder_transfer`, deterministic rubric distinguishing *right-verdict/wrong-reason*, missing reason, unclear, and unassessed).
- **Atomic delivery-bound wiring:** additive `practiceId` on `CreateSession`, `confidence` on `Question`, `practice` on `SessionView` (omitted when `None` for legacy parity), `POST /api/v1/sessions/{sid}/practice/skip`, staged `practiceTransition` committed **only** on `deliver()` (zero attempts on `question()` alone, idempotent replay), paused check restoration after separate side doubts, and explicit `501 practice_live_pending` in `live` mode so fixture grading never masquerades as live AI.
- **Tests:** `apps/api/tests/test_practice.py` (9 test functions) and `apps/web/src/features/session/practice-schema.test.ts` (5 tests).

### Verification executed

- `python -m app.export_contracts --check` — **All JSON Schemas match Pydantic.**
- `ruff check` (all 8 touched Python files) — **All checks passed.**
- `pytest tests/test_practice.py tests/test_teaching.py tests/test_teaching_m21.py tests/test_teaching_progression.py tests/test_interruptions.py -q` — **78 passed, 2 skipped (5.25s).**
- `vitest run src/features/session/practice-schema.test.ts src/features/session/session.test.ts src/features/session/interruption.test.ts` — **27 passed.**
- `npm run typecheck` — **passed.**
- `eslint . --max-warnings 0` (web workspace) — **passed.**
- **Not run:** full API/web test suites, `npm run build`, Playwright E2E, live provider calls, and independent code review (pending).

### Remaining risks / notes

- `test_separate_doubt_preserves_paused_practice_check` checks restoration when the doubt turn ends without a check; a live/LLM doubt returning its own check is deferred to C4.
- `C2` (install `@xyflow/react` + `dagre`, React Flow UI, clickable nodes, doubt chips, language toggle, confidence UI), `C3` (landing page using `stageshow`), `C4` (Learning Receipt + concept stepper + live rubric), and `C5` (eval + video + write-up) remain planned.

### Exact next task

Start **C2**: install & lock `@xyflow/react` + `dagre` (verify React 19 / Next 16 compatibility), build the clickable React Flow board rendering `FlowchartSpec`, wire **Ask about this board** chips, visible **English / Hinglish / Hindi** toggle, and optional confidence selector.

---

## C0 — Environment setup, CodeGraph audit, remote & docs cleanup — 2026-12-28 (completed)

Scope: workspace restoration after copying the repo from `C:\Users\Sanjay S\Desktop\Chalktalk`, static CodeGraph indexing, GitHub remote update, ConstructEd 2026 milestone planning, and pruning obsolete previous-project docs. No application source code, locked dependencies, `.env` secrets, or provider settings were changed.

### Completed so far

- **Node dependencies restored:** `node_modules/@chalktalk/web` was an empty copied directory rather than a workspace junction. Ran `npm ci` at root (**428 packages** added, 436 audited from `package-lock.json`); verified `node_modules/@chalktalk/web` is now a Junction pointing to `C:\Users\Sanjay S\Desktop\Teachme\apps\web`.
- **Python environment restored:** `apps/api/.venv/pyvenv.cfg` pointed to the old `Chalktalk\.tools\python` path. Recreated `apps/api/.venv` and ran `uv sync --project apps/api --locked` using this folder's interpreter (`.tools\python\cpython-3.12.13-windows-x86_64-none\python.exe`; **26 packages** installed from `uv.lock`).
- **Playwright cache verified:** Confirmed `.cache/playwright/chromium-1255/chrome-win64/chrome.exe` exists and resolves cleanly via `PLAYWRIGHT_BROWSERS_PATH`.
- **CodeGraph built & inspected:** Ran `codegraph build .` (v3.17.0, native engine) creating untracked `.codegraph/graph.db` (8.2 MB; **2,642 nodes, 6,054 edges, 153 files**, 389 inter-procedural dataflow edges, graph quality 78/100). Found 1 file-level cycle (`apps/web/src/features/board/schema.ts` ↔ `semantics.ts`), top coupling hotspots (`stageshow/kit/index.ts`, `board/schema.ts`, `board/reducer.ts`), and top risk symbols (`createSessionStore`, `Settings`, `createAct`, `Stage`, `SessionError`, `execute_commands`, `TeachingClassroom`).
- **GitHub `origin` updated:** Replaced copied `Chalktalk.git` origin with `https://github.com/psychic-singularity/TeachMe.git` (no commit or push performed).
- **Docs trimmed & replanned for ConstructEd 2026 + React Flow (`D44`):** Rewrote `PROJECT.md`, `ROADMAP.md`, and this handover to keep only already-built baseline capabilities (`8e6b7cd`) and ConstructEd milestones **C0–C5**. Updated `ARCHITECTURE.md`, `DECISIONS.md` (`D43`, `D44`), and [docs/constructed-2026-plan.md](https://github.com/psychic-singularity/TeachMe/blob/71c59a062e27dbe9b7f1592f13f3b94f09bdd088/docs/constructed-2026-plan.md) to replace the general-purpose compiler path with **`FlowchartSpec` + `@xyflow/react` + `dagre`** (leaving `visual_compiler.py` and the legacy SVG board untouched for zero-risk coexistence). Removed obsolete untracked `docs/phased-model-roadmap.md` and stripped unrelated previous-project future milestones. Preserved all referenced technical docs for existing code and pre-existing uncommitted `AGENTS.md` edits.

### Verification executed

- `npm run typecheck` — **passed** (exit 0).
- `uv run --project apps/api --locked pytest apps/api/tests/test_health.py -q` — **8 passed**.
- From `apps/api`: `uv run --locked python -m app.export_contracts --check` — **All JSON Schemas match Pydantic.**
- `codegraph build .` / `stats` / `map` / `cycles` / `triage` — **passed** (static evidence only).
- **Not run this session:** full pytest suite, full Vitest suite, `npm run lint`, `npm run build`, Playwright E2E, live provider calls, and independent code review (N/A — env/docs only).

### Warnings and unverified items

- `npm audit` reported **2 vulnerabilities (1 low, 1 critical)**; lockfile intentionally left unchanged.
- `.cache/playwright/.links/` and `C:\Users\Sanjay S\.local\bin\python3.12.exe` still reference the old `Chalktalk` folder (do not affect the recreated `.venv` or Playwright binary lookup inside `.cache/playwright`).
- `.codegraph/` is currently untracked (not in `.gitignore`).
- Local branches and doc edits have **not** been pushed to `https://github.com/psychic-singularity/TeachMe.git`.
- **ConstructEd milestones C1–C5 are planned only — not yet implemented.**

### Exact next task

Start **C1 (`FlowchartSpec` schema + Reasoning Check backend contract & binary-tree rubric)**, then install `@xyflow/react` + `dagre` in **C2** — confirm to begin editing application code.

---

## Inherited working baseline (commit `8e6b7cd`, 2026-11-30)

Summary of what already works in the copied codebase (full historical step-by-step logs are preserved in git history at `8e6b7cd`):

- **Keyless Docker & native startup:** `compose.yaml` + API/web Dockerfiles default to labeled fixture teaching with zero keys required; missing provider keys explicitly report key-not-set.
- **Whiteboard & layout:** custom SVG renderer with 13 validated commands, KaTeX, bounded plotting, stable IDs/tombstones, deterministic layout helpers, graph routing, semantic labels/roles/relationships, and board-first desktop/mobile UI (`D40`).
- **Incremental teaching:** fixture + OpenRouter default (`nvidia/nemotron-3.5-lightning`, Fireworks, optional explicit legacy Gemini), delivered check lifecycle (`D30`), bounded semantic graphs (`D31`), contextual doubt fixes preventing auto-advancing graphs or duplicated prefixes (`D41`), and focused-doubt prerequisite preservation.
- **Voice & sync:** Sarvam STT (`docs/voice-input.md`), ElevenLabs timestamped TTS (`docs/voice-output.md`), media-clock timeline sync + progressive strokes + seeking (`docs/synchronization.md`), 5 ms endpoint rounding tolerance (`D39`), and 1-ahead prefetch (`D37`).
- **Interruption & resume:** push-to-talk stops audio/pending draws, reconciles the registered applied prefix/heard text, preserves the board, and supports fresh-turn resume + auto-resume after final spoken clarification (`D38`).
- **Known open limits of baseline:** live multilingual narration correctness, live spoken-cue alignment timing, physical microphone/device audio acceptance, and refresh recovery remain unverified/open. In-memory sessions reset on API restart.


