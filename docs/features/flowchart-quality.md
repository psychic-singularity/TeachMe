# Flowchart quality · 2026-12-28

Baseline 5780d52 with in-progress changes. Live checks showed one timeout, an invalid max comparison, an open water cycle and overlapping triangle branches. Factorial loop logic was sound. The renderer always used vertical handles and did not indicate direction with arrowheads.

Scope covers quick flowchart generation, React Flow layout, whiteboard interaction and focused tests. Preserve the shared graph contract. Undo only this task’s hunks against the saved originals in .cache/flow-quality, then rerun quick API tests, renderer tests and browser checks. Leave unrelated changes intact.

## Behavior and evidence

POST /api/v1/flowchart now distinguishes processes, cycles, classifications and algorithms. After schema validation the server checks connectivity, reachable steps, labeled decision branches and selected cycle and update constraints. It drops isolated cosmetic wrappers and requests a correction for invalid structure. The Whiteboard TraceableBoard follows only graph edges for up to 100 steps. It never interprets labels as code. React Flow shows arrows, active steps, bypasses and outer return paths. The experiment in Quiz remains separate.

FreeAI samples from successive development runs, including retries, are local in .cache/flow-quality. Even/odd timed out initially and later branched correctly. Largest of three initially mishandled ties, then produced a running maximum. Factorial handled zero and later lost a stray End node. Water cycle closed after an initially missing edge. Triangle classification used ordered equality checks after initially overlapping cases. Binary search initially failed validation and later included the missing exit and both bound updates. HTTP initially sent the request before DNS. The last response got the order right but did not explicitly show the response body. Some Hinglish requests yielded mainly English labels. This is exploratory evidence, not a pass rate or a guarantee of correctness.

Reproduce with pytest tests/test_quick.py tests/test_practice.py in apps/api (49 passed), npm test (209 passed, one skipped), npm run typecheck and focused ESLint and Ruff (passed). With the frontend running, Playwright tests/e2e/flowchart-trace.spec.ts passed at 390px and 1280px using a mocked diagram. Live results were replayed in Chromium for visual checks. Full E2E and isolated independent review pending. The local flowchart.patch passed reverse applicability checks.
