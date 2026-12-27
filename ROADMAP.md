# Implementation roadmap — ConstructEd 2026

Active target: **[ConstructEd 2026](https://constructed-2026.devpost.com/)** (*"Build beyond the right answer to construct a new educational future"*), deadline **Dec 29, 2026 @ 11:15 AM IST**. Detailed rubric, state transitions, and evaluation protocol live in [docs/constructed-2026-plan.md](docs/constructed-2026-plan.md).

Implement only one approved milestone at a time; do not start later milestones automatically.

## Active milestones (C0–C5)

| Milestone | Status | Target budget | Scope | Exit gate / evidence |
| --- | --- | --- | --- | --- |
| **C0 — Baseline, env & docs** | **done (2026-12-28)** | — | Restored Node workspace junction (`npm ci`) and local Python 3.12.13 `.venv` (`uv sync --locked`) after folder copy; verified Playwright cache, `typecheck`, `test_health.py`, and contract parity; built CodeGraph (`.codegraph/graph.db`); trimmed docs to ConstructEd scope, updated `origin` to `TeachMe.git`, and recorded React Flow decision (`D44`). | Recorded in [PROGRESS.md](PROGRESS.md). |
| **C1 — `FlowchartSpec` & Reasoning Check contract (keyless core)** | **done (2026-12-28)** | ~6–8 h | Defined renderer-agnostic **`FlowchartSpec`** (`source`/`target` edges, `≤` labels) + `practice` module (`binary_tree_v1`), Pydantic + JSON Schema + Zod parity, `POST /sessions/{sid}/practice/skip`, delivery-bound check routing, paused-check preservation across side doubts, keyless fixture branches, and **"Spot the Flaw"** prompt without leaked answer keys. `visual_compiler.py` untouched. | `pytest` (78 passed, 2 skipped), `vitest` (27 passed), `ruff`, `typecheck`, `eslint`, and `export_contracts --check` green. |
| **C2 — React Flow board (`@xyflow/react` + `dagre`) & doubt UX** | planned | ~5–7 h | Install & lock `@xyflow/react` + `dagre` (verify React 19 / Next 16 compatibility). Build the interactive Flowchart board component with deterministic `dagre` layout (`TB`/`LR`), custom node variants (`start_end`, `step`, `decision`, `note`) & states (`focus`, `valid`, `error`, `added`, `muted`), smooth labeled/animated edges, auto fit-view, and **click-node → Ask about this node**. Author the one-child counterexample (`D` under `B`) and neutral unhinted folder-hierarchy transfer `FlowchartSpec`. Add **Ask about this board** chips, **English / Hinglish / Hindi** switch, *Doubt* vs *Assessed Answer* framing, and optional *Guessing / Sure / Certain* confidence tag. | Zero manual coordinates; no overlapping nodes or duplicate `D` after interrupt/resume; clicking any node populates a board-grounded doubt; transfer flowchart gives zero visual hints; desktop + 390px mobile render cleanly. |
| **C3 — Landing page & navigation** | planned | ~2–3 h | Build a thesis-first landing page (*"Two students say 'Yes.' Only one understands why."*) reusing `apps/web/src/features/stageshow/` (or a compact static React Flow preview) flipping to a counterexample. Provide two CTAs (**Try Demo — No API Key** and **Ask Your Own Topic**) plus the 5-step flow strip. | Loads cleanly with zero keys; Demo CTA enters the working classroom in 1 click; Playwright smoke check passes on desktop and mobile. |
| **C4 — Learning Receipt, Concept Strip & optional live interpretation** | planned | ~4–6 h | Add `learning-receipt.tsx` (before/after literal quotes, *Assisted* vs *Independent*, next step — no fake `%` scores) and a 3–4 node prerequisite stepper (`Untested → Needs Review → Assisted → Independent`). Scope live OpenRouter output to emit `FlowchartSpec` + strictly validated rubric observation with clarification fallback (keep fixture mode visibly labeled). | Direct pass, repaired pass, unresolved recheck, and skip yield distinct receipts; fabricated quotes / ambiguous answers cannot trigger false misconception labels. |
| **C5 — Evaluation, regression, demo video & write-up** | planned | ~4–6 h | Hand-label a small test set (12–24 English/Hindi/Hinglish explanations including right-verdict/wrong-reason cases) and report system reliability separately from learner outcomes. Run relevant test suites + E2E (`teaching`, `interruptions`, `sync`, `voice`, new `practice`/flowchart/landing smoke). Record a ~2–2.5 min demo video and finalize the Devpost write-up with honest limitations, React Flow migration note, and AI disclosure. | All reported numbers match actual runs; zero secret leaks; Devpost submission reviewed by user before publishing. |

**Cut line if time gets tight:** keep **C1 + C2 (React Flow board + counterexample + clickable-node doubt) + C3 (simple hero) + C4 (Learning Receipt only) + C5 (truthful write-up + demo video)** in clearly labeled keyless demo mode. Cut live grading tuning, extra topics, elaborate concept-map visuals, and retiring the legacy SVG board until after ConstructEd.

**Future (post-hackathon, out of scope for C0–C5):** retiring `visual_compiler.py` / legacy SVG renderer once all flows use `FlowchartSpec`, additional subjects, persistent refresh recovery, and broader live multilingual/device validation.

## Already built baseline (inherited from commit `8e6b7cd`)

These working components are already in the repository and reused by **C0–C5**:

| Capability | Status | Key reference |
| --- | --- | --- |
| Next.js + FastAPI scaffold, Zod/Pydantic parity, keyless Docker Compose | Built | [README.md](README.md) |
| Custom SVG whiteboard, 13 validated commands, KaTeX, bounded plotting, IDs/tombstones | Built | [docs/whiteboard.md](docs/whiteboard.md) |
| Deterministic layout helpers, semantic labels/roles/relationships, graph routing | Built | [docs/diagram-layout.md](docs/diagram-layout.md), [docs/teaching-actions.md](docs/teaching-actions.md) |
| Incremental bilingual text teaching (fixture + OpenRouter default, optional legacy Gemini) | Built (live quality open) | [docs/teaching-evaluation.md](docs/teaching-evaluation.md) |
| Push-to-talk STT (Sarvam) & timestamped TTS (ElevenLabs) with sequential playback | Built (live device quality open) | [docs/voice-input.md](docs/voice-input.md), [docs/voice-output.md](docs/voice-output.md) |
| Media-clock timeline sync, progressive strokes, seeking, 1-ahead prefetch | Built (silent-browser verified) | [docs/synchronization.md](docs/synchronization.md), [docs/pipeline-performance.md](docs/pipeline-performance.md) |
| Push-to-talk interruption, applied-prefix reconciliation, fresh-turn resume | Built (controlled acceptance) | [docs/sessions.md](docs/sessions.md) |
| Faux product preview kit (`stageshow`) for the landing hero | Built | `apps/web/src/features/stageshow/` |

*Prior project milestones not relevant to ConstructEd 2026 are preserved only in git history (`8e6b7cd`).*
