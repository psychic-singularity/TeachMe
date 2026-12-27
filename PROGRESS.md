# Current project progress

Last updated: 2026-12-28.

## C1 — `FlowchartSpec` & Reasoning Check backend contract — 2026-12-28 (current)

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
