# Implementation roadmap — ConstructEd 2026

Active target: **[ConstructEd 2026](https://constructed-2026.devpost.com/)** (*"Build beyond the right answer to construct a new educational future"*), deadline **Dec 29, 2026 @ 11:15 AM IST**. Detailed rubric, state transitions, and evaluation protocol live in [docs/constructed-2026-plan.md](https://github.com/psychic-singularity/TeachMe/blob/71c59a062e27dbe9b7f1592f13f3b94f09bdd088/docs/constructed-2026-plan.md).

Implement only one approved milestone at a time; do not start later milestones automatically.

## Active milestones (C0–C5)

| Milestone | Status | Target budget | Scope | Exit gate / evidence |
| --- | --- | --- | --- | --- |
| **C0 — Baseline, env & docs** | **done (2026-12-28)** | — | Restored Node workspace junction (`npm ci`) and local Python 3.12.13 `.venv` (`uv sync --locked`) after folder copy; verified Playwright cache, `typecheck`, `test_health.py`, and contract parity; built CodeGraph (`.codegraph/graph.db`); trimmed docs to ConstructEd scope, updated `origin` to `TeachMe.git`, and recorded React Flow decision (`D44`). | Recorded in [PROGRESS.md](PROGRESS.md). |
| **C1 — `FlowchartSpec` & Reasoning Check contract (keyless core)** | **done (2026-12-28)** | ~6–8 h | Defined renderer-agnostic **`FlowchartSpec`** (`source`/`target` edges, `≤` labels) + `practice` module (`binary_tree_v1`), Pydantic + JSON Schema + Zod parity, `POST /sessions/{sid}/practice/skip`, delivery-bound check routing, paused-check preservation across side doubts, keyless fixture branches, and **"Spot the Flaw"** prompt without leaked answer keys. `visual_compiler.py` untouched. | `pytest` (78 passed, 2 skipped), `vitest` (27 passed), `ruff`, `typecheck`, `eslint`, and `export_contracts --check` green. |
| **C2 — React Flow board (`@xyflow/react` + `dagre`) & doubt UX** | **done (2026-12-28)** | ~5–7 h | Installed & locked `@xyflow/react@13.1.0` + `@dagrejs/dagre@3.1.5`. Built `FlowchartBoard` with deterministic `dagre` layout (`TB`/`LR`), styled node kinds/states + accessible badges, smooth labeled/animated edges, auto `fitView`, and **click-node → Ask about this node**. Wired **Try Reasoning Check**, **Ask about this board** chips, visible **English / Hinglish / हिंदी** toggle, **Spot the Flaw** card, *Assessed* vs *Free doubt* framing, optional confidence tag, **Skip check**, and **Show tutor feedback** button. | `vitest` (206 passed, 1 skipped), `typecheck`, `eslint --max-warnings 0`, and Next.js 16 `build` green. Browser E2E pending. |
| **C3 — Landing page & navigation** | **done (2026-12-28)** | ~2–3 h | Built thesis-first landing page at `/` (*"Two students say 'Yes.' Only one understands why."*) with animated `stageshow` `ReasoningHeroStage` (base tree → Student 1 click → `B→D` counterexample → Learning Receipt satellite, responsive `compact` mode), **Try Demo — No API Key** (`/learn?practice=binary_tree_v1`), **Ask Your Own Topic** (`/learn`), 5-step flow strip, and 3 ConstructEd pillars. Moved `TeachingClassroom` to `/learn`. | `typecheck`, `eslint --max-warnings 0`, Next.js 16 `build`, and `vitest` (206 passed, 1 skipped) green. Visual/E2E pass & updating older `/` E2E specs pending in C5. |
| **C4 — Learning Receipt, Concept Strip & optional live interpretation** | **done (2026-12-28)** | ~4–6 h | Built `learning-receipt.tsx` (literal before/after quotes, *Assisted*/*Independent*, counterexample status, next step, zero fake `%` scores) and `practice-panel.tsx` (3-node semantic stepper: `Untested → Needs review → Assisted → Independent`). Added strict `RubricObservation` live classification for `openrouter`/`freeai` (rejects fabricated quotes, keeps `source="model_hypothesis"`, returns `501` for `gemini`). | `pytest` (100 passed, 1 skipped), `ruff`, `export_contracts --check`, `vitest` (208 passed, 1 skipped), `typecheck`, `eslint --max-warnings 0`, and Next.js 16 `build` green. Live API key call unverified. |
| **C5 — Evaluation, regression, demo video & write-up** | **done — docs/tests/eval ready (2026-12-28)** | ~4–6 h | Built 24-case EN/HI/Hinglish rubric eval (`tools/eval_practice.py`, fixed Devanagari matra regex bug → **24/24 passed**, 0/5 false misconceptions), updated 8 classroom E2E specs from `/` to `/learn`, added `tests/e2e/landing.spec.ts` (**2/2 passed**), wrote [docs/evaluation-report.md](docs/evaluation-report.md) and [docs/submission-writeup.md](https://github.com/psychic-singularity/TeachMe/blob/71c59a062e27dbe9b7f1592f13f3b94f09bdd088/docs/submission-writeup.md) (incl. 2:30 demo script & AI disclosure). | Full API `pytest` (**379 passed, 3 skipped**; `test_practice.py` 10/10 after fix), `eval_practice.py` **24/24**, `landing.spec.ts` **2/2**. Human pilot, video recording & Devpost submit remain user actions. |

**Cut line if time gets tight:** keep **C1 + C2 (React Flow board + counterexample + clickable-node doubt) + C3 (simple hero) + C4 (Learning Receipt only) + C5 (truthful write-up + demo video)** in clearly labeled keyless demo mode. Cut live grading tuning, extra topics, elaborate concept-map visuals, and retiring the legacy SVG board until after ConstructEd.

**Future (post-hackathon, out of scope for C0–C5):** retiring `visual_compiler.py` / legacy SVG renderer once all flows use `FlowchartSpec`, additional subjects, persistent refresh recovery, and broader live multilingual/device validation.

## Already built baseline (inherited from commit `8e6b7cd`)

These working components are already in the repository and reused by **C0–C5**:

| Capability | Status | Key reference |
| --- | --- | --- |
| Next.js + FastAPI scaffold, Zod/Pydantic parity, keyless Docker Compose | Built | [README.md](README.md) |
| Custom SVG whiteboard, 13 validated commands, KaTeX, bounded plotting, IDs/tombstones | Built | [docs/whiteboard.md](docs/whiteboard.md) |
| Deterministic layout helpers, semantic labels/roles/relationships, graph routing | Built | [docs/diagram-layout.md](docs/diagram-layout.md), [docs/teaching-actions.md](docs/teaching-actions.md) |
| Incremental bilingual text teaching (fixture + OpenRouter default, optional legacy Gemini) | Built (live quality open) | [docs/teaching-evaluation.md](https://github.com/psychic-singularity/TeachMe/blob/71c59a062e27dbe9b7f1592f13f3b94f09bdd088/docs/teaching-evaluation.md) |
| Push-to-talk STT (Sarvam) & timestamped TTS (ElevenLabs) with sequential playback | Built (live device quality open) | [docs/voice-input.md](docs/voice-input.md), [docs/voice-output.md](docs/voice-output.md) |
| Media-clock timeline sync, progressive strokes, seeking, 1-ahead prefetch | Built (silent-browser verified) | [docs/synchronization.md](docs/synchronization.md), [docs/pipeline-performance.md](docs/pipeline-performance.md) |
| Push-to-talk interruption, applied-prefix reconciliation, fresh-turn resume | Built (controlled acceptance) | [docs/sessions.md](docs/sessions.md) |
| Faux product preview kit (`stageshow`) for the landing hero | Built | `apps/web/src/features/stageshow/` |

*Prior project milestones not relevant to ConstructEd 2026 are preserved only in git history (`8e6b7cd`).*
