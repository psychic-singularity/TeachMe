# ChalkTalk AI — ConstructEd 2026 product specification

Updated: 2026-12-28. Targeting **[ConstructEd 2026](https://constructed-2026.devpost.com/)** (*"Build beyond the right answer to construct a new educational future"*, deadline **Dec 29, 2026 @ 11:15 AM IST**).

Approximate judging weights: **30% Clarity & Significance of Problem · 25% Creativity & Originality · 25% Quality of Solution/Prototype · 20% Depth of Evaluation & Planning**.

## Product thesis and learner

As grades stay high while deeper understanding drops, score-only quizzes and generic chatbots miss the real gap: **a student can give the right answer for the wrong reason.** ChalkTalk helps learners who may explain themselves more comfortably in **Hindi, Hinglish, or English** (while keeping English academic terms intact) expose, visually repair, and re-test their *reasoning* — never treating language fluency or accent as conceptual weakness.

## Core surfaces for ConstructEd 2026

| Surface | Status | What it does | Key constraint |
| --- | --- | --- | --- |
| **Landing page (`C3`)** | Planned | 5-second thesis hook (*"Two students say 'Yes.' Only one understands why."*) reusing `apps/web/src/features/stageshow/`, plus 1-click **Try Demo (No API Key)** and **Ask Your Own Topic** CTAs. | Keyless demo must work immediately; no dead-end key gates. |
| **Board-grounded doubt chat (`C2`)** | Existing interrupt/resume built; doubt chips & toggle planned | Ask doubts mid-explanation without losing the drawn board. Adds **Ask about this board** quick chips, visible **English / Hinglish / Hindi** toggle, and separates free doubts from assessed answers. | Side doubts never trigger grading or erase applied board objects. |
| **Reasoning Check (`C1`–`C4`)** | Planned | Replaces generic MCQ scoring with verdict + short explanation (*Teach it back*), **"Spot the Flaw"** (two students giving the same verdict with different reasons), optional *Guessing / Sure / Certain* confidence tag, visual counterexample repair on the same board, unseen unhinted **Transfer Card**, and a **Learning Receipt** (literal before/after student words, *Assisted* vs *Independent*, 1 next step). | No MCQ `%` scores or invented mastery numbers. |
| **Interactive Flowchart Board (`C2`, replaces compiler path)** | Planned (`D44`) — legacy SVG kept intact | Renders a tiny, deterministic **`FlowchartSpec`** (`nodes`, `edges`, `direction`, `caption`) with **`@xyflow/react` + `dagre`** auto-layout. Supports step-by-step node/edge reveal, active focus/error/valid states, animated edges, auto fit-view, and **click-node → Ask about this node**. | Zero LLM coordinates; no raw SVG, HTML, or generated code. |

## Already built vs planned

| Area | Already built (baseline `8e6b7cd`) | ConstructEd 2026 additions (`C1–C5`) |
| --- | --- | --- |
| Whiteboard & layout | Custom SVG renderer, 13 validated commands, KaTeX, bounded plotting, deterministic layout/routing (kept intact) | **`FlowchartSpec` + React Flow (`@xyflow/react`) + `dagre`** auto-layout (`D44`); clickable nodes; one-child counterexample (`D` under `B`) and unhinted folder-hierarchy transfer flowchart |
| Teaching & language | Incremental English/Hindi/Hinglish text teaching (keyless fixture + OpenRouter default), delivered check lifecycle, optional voice STT/TTS | Opt-in `binary_tree_v1` Reasoning Check, `"Spot the Flaw"` prompt, visible language toggle, strict quote/enum validation for optional live grading |
| Interruption & sync | Push-to-talk stops audio/pending draws, reconciles applied prefix/heard text, resumes cleanly; media-clock strokes & seeking | Doubt chips, explicit separation of free doubts from assessed checks, clean pause/resume of assessed prompts |
| Evidence & UX | Session-local `Concept` evidence list, basic board-first classroom UI, `stageshow` preview kit | Thesis-first landing page, optional confidence tag, 3–4 node prerequisite stepper, **Learning Receipt**, 12–24 case eval table |

## Hard constraints

- **Stack:** Next.js, TypeScript, Tailwind CSS, Zustand, Zod, **`@xyflow/react` + `dagre` (planned in `C2`, `D44`)** (web); FastAPI, Python, Pydantic, uv (API); legacy SVG + KaTeX retained; OpenRouter default (optional legacy Gemini), Sarvam STT, ElevenLabs TTS.
- **Safety:** never execute generated code/HTML/raw SVG; bounded arithmetic expressions only; validate provider output with Pydantic and network payloads with Zod.
- **Keyless demo first:** `APP_MODE=fixture` works with zero secrets and is always visibly labeled **Demo**. Live errors never silently fall back to canned output.
- **Session-scoped MVP:** temporary in-memory sessions (no auth, no persistent database, no cross-session learner profile). Refresh/restart clears sessions.
- **Truthful evidence:** tutor narration never establishes student understanding; separate system reliability metrics from learner outcomes; disclose limitations and AI assistance.

Detailed binary-tree rubric, state rules, and evaluation protocol: [docs/constructed-2026-plan.md](https://github.com/psychic-singularity/TeachMe/blob/71c59a062e27dbe9b7f1592f13f3b94f09bdd088/docs/constructed-2026-plan.md). Execution milestones: [ROADMAP.md](ROADMAP.md). Live progress: [PROGRESS.md](PROGRESS.md).
