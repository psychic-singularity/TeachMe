# Current project progress

Last updated: 2026-12-28.

## C3 — Thesis-first landing page & `/learn` route — 2026-12-28 (current)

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
- **Docs trimmed & replanned for ConstructEd 2026 + React Flow (`D44`):** Rewrote `PROJECT.md`, `ROADMAP.md`, and this handover to keep only already-built baseline capabilities (`8e6b7cd`) and ConstructEd milestones **C0–C5**. Updated `ARCHITECTURE.md`, `DECISIONS.md` (`D43`, `D44`), and [docs/constructed-2026-plan.md](docs/constructed-2026-plan.md) to replace the general-purpose compiler path with **`FlowchartSpec` + `@xyflow/react` + `dagre`** (leaving `visual_compiler.py` and the legacy SVG board untouched for zero-risk coexistence). Removed obsolete untracked `docs/phased-model-roadmap.md` and stripped unrelated previous-project future milestones. Preserved all referenced technical docs for existing code and pre-existing uncommitted `AGENTS.md` edits.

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
