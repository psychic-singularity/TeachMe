# ConstructEd 2026 Evaluation Report

Updated: 2026-12-28. **Strictly separates deterministic software/rubric reliability from real learner outcomes.**

## 1. Scripted Rubric Reliability (`binary_tree_v1`)

Command: `Push-Location apps/api; uv run --locked python ../../tools/eval_practice.py; Pop-Location`

- **Scope:** 24 synthetic explanations (8 English, 8 Hinglish, 8 Hindi) testing valid rule, *right-verdict/wrong-reason* (`exactly_two`), missing reason, ambiguous/conflicting wording, recheck repair/unresolved, transfer pass/fail, and out-of-domain input.
- **Initial run (before Devanagari fix):** **18 / 24 passed** — EN 8/8, Hinglish 8/8, **HI 2/8**. Root cause: Python regex `[^\w\s<=]` stripped Devanagari combining vowel marks (`\u0900-\u097f` matras), turning `"हाँ"` into `"ह"`. Also added `"2 की सीमा में"` to `at_most_two`.
- **Final run (after fix):** **24 / 24 passed** — EN **8/8**, Hinglish **8/8**, HI **8/8**.
- **Ambiguous-case safety:** **0 / 5** false misconception labels on ambiguous/missing-reasoning cases.

> **Important limit:** these 24 cases measure the **deterministic fixture rubric only**. They do *not* measure live LLM accuracy, live STT accuracy, or real student learning gains.

## 2. Live Provider Findings (`FreeAI`, `auto/coding:free`)

Tested live against `https://www.freeai.com/api/v1` (routes to `nemotron-3.5-lightning-free`):

- **Timeout fixed:** omitting `reasoning: {"enabled": false}` caused the model to spend >25 s in hidden reasoning with empty `content`. Keeping `reasoning: {"enabled": false}` (while still omitting OpenRouter-only `provider` routing) brought minimal JSON responses to **0.87–1.36 s** and a full teaching segment to **7.19 s** (`finish_reason=stop`, 494 tokens, 16 drawing ops).
- **Remaining legacy `visualActions` fragility observed on free-form `/learn`:**
  1. Emitted `check` as an object (`{"question", "studentMessageId"}`) instead of a plain string → prompt/repair hint tightened.
  2. Copied `content` from `summary.visualCatalog` into `ensure_node` (`extra_forbidden`) → prompt/repair hint tightened.
  3. Omitted `key` on `connect` actions (`missing`).
- **Takeaway:** the new **React Flow `FlowchartSpec` + strict `RubricObservation`** flow (`/learn?practice=binary_tree_v1`) avoids these legacy `visualActions` errors. Routing free-form live lessons through `FlowchartSpec` is the top post-hackathon follow-up.
- **Unverified:** live `classify_practice_answer()` end-to-end call with a real API key (mocked tests pass for valid observation, fabricated-quote downgrade, and unsupported `gemini` `501`).

## 3. Automated Regression Results

| Suite | Result |
| --- | --- |
| Full API `pytest -q` | **379 passed, 3 skipped** (24.39 s) before 1-line Devanagari fix; `test_practice.py` re-run after fix: **10 passed** (1.73 s) |
| `export_contracts --check` | **All JSON Schemas match Pydantic** |
| `ruff check` (all touched API files) | **All checks passed** |
| Web `vitest run` | **17 passed \| 1 skipped files; 208 passed \| 1 skipped tests** (C4 run; no web code changed after) |
| `npm run typecheck` / `eslint --max-warnings 0` / `next build` | **All passed** (C4 run; no web source changed in C5) |
| Playwright `tests/e2e/landing.spec.ts` | **2 passed, 0 failed** (5.3 s; desktop 1440 & mobile 390 zero overflow, CTA → `/learn?practice=binary_tree_v1`) |

**Not run:** full Playwright classroom E2E suite (updated 8 specs from `/` → `/learn`, not yet re-executed), live device mic/TTS checks, and independent code review.

## Follow-up checks · December 28

Four additional examples exposed failures despite the original 24 passes. The demo credited a one-child requirement, a prohibition on one child and a count of grandchildren. It missed a valid zero-to-two explanation. Regression tests now cover all four, plus multilingual claims, negations, assistance and evidence quotes.

Two live FreeAI attempts failed at different stages. After stage-specific instructions and a bounded check for explicit claims, one English run reached the repaired receipt with all three attempts recorded as model hypotheses. This is a smoke test. It cannot estimate live accuracy. The scripted demo video uses synthetic input.

The complete API run had 416 passes and 3 skips. The browser unit suite had 208 passes and 1 skip. Four Chromium tests passed for landing, navigation, repair, transfer and receipt download. See [the task record](features/constructed-reliability.md).

## 4. Planned Human Learner Pilot (not yet executed)

To measure *actual learning outcomes* (separate from rubric reliability), recruit 5–8 consenting adult learners:

1. Short pre-lesson classification item (verdict + 1-sentence reason).
2. `binary_tree_v1` Reasoning Check (record anonymous aggregate counts only — no names or voice recordings).
3. Unhinted transfer hierarchy scored by a human blind to ChalkTalk's labels.
4. Report exact denominators: *right-verdict/wrong-reason share*, *repair uptake (hinted vs unhinted)*, *independent transfer rate*, and *skips/failures*.
