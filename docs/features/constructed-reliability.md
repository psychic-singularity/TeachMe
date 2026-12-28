# ConstructEd reasoning check

Baseline 5780d52 plus uncommitted workspace changes on December 28. The fixture accepted a prohibited single child and counted grandchildren as evidence of transfer. The demo also exposed a copyable transfer answer. A live FreeAI answer incorrectly excluded two children.

Scope covers the practice service, quick chat guidance, workspace exercise, receipt and related tests. No new dependencies or protocol changes. Preserve concurrent edits. To reverse, undo only the task hunks using the pre-edit copies under .cache/constructed-reliability-01a2, remove only the new exercise and associated test additions, then rerun practice tests and the demo walkthrough. Never reset the dirty tree.

## Execution path and failure handling

The demo link starts the binary tree check in LearnWorkspace. TeachingService.question stages an assessment and delivery commits it. The fixture rubric now checks complete words and associates the count with the parent and a direct relationship. The live prompt now specifies the active graph. Prompt changes alone still produced an inconsistent grade, so reconcile_observation checks explicit claims and records a scripted source for overrides. Missing quote evidence asks for clarification. Provider errors still surface to the learner.

The recheck shows an ungraded local branch experiment. Transfer supplies no example answers. Sending a side question in Chat carries the session ID so quick.py can mark assistance. Returning through the drawer keeps the current check. LearningReceipt shows the latest revised explanation and transfer quote and exports a local text file. The download contains the learner's wording.

## Reproduce

From apps/api run the environment's Python with `-m pytest -q` and `../../tools/eval_practice.py`. From the root run `npm test` and `npm run typecheck`. Run a FastAPI instance with APP_MODE=fixture and Next.js on port 3000. Set E2E_FIXTURE_ORIGIN to that API origin and PLAYWRIGHT_BROWSERS_PATH to the absolute .cache/playwright path. Run `npx playwright test tests/e2e/landing.spec.ts tests/e2e/reasoning-repair.spec.ts --workers=1`. Desktop should save independent transfer evidence. Mobile should ask a side question and save assisted transfer evidence.

## Evidence

See [evaluation results](../evaluation-report.md). Focused Ruff, ESLint and TypeScript passed. Fixed a receipt wording regression and a mobile navigation issue during testing. The latest Chromium pass includes both assisted and independent outcomes. Broader classroom E2E, a production build, physical voice devices and a human pilot were outside this pass. No external submission. Independent review pending because this workspace lacks an isolated reviewer. Local code-only patch SHA-256 A574B60705204986A3B7B2FBA71E76ABB4419F25EA122197D5BADE6A447F3CC2 passed git apply --reverse --check against the candidate.
