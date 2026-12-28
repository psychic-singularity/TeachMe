# Classroom presentation

Baseline 44493bb plus the local chat math edits. The home preview has disconnected
branches and hides one explanation on phones. Classroom navigation requires the
drawer. Plan a single focal point per view, with a visible route from explanation
to diagram, prediction and review. Keep the existing StageShow example scripted.
Only revert presentation hunks in landing, reasoning-hero, learn-workspace,
the shared icons and Next indicator setting. Preserve math rendering and history.
Recheck the guided route, phone navigation and web tests after rollback.

The landing page now shows both rules in the compact StageShow scene. Classroom
tool buttons call the existing go handler. The drawer and toolbar alternate
accessibility exposure to avoid duplicate navigation targets. Generation,
grading, experiment state and receipt content are unchanged.

Run npm test and npm run typecheck in apps/web. Run Playwright landing.spec.ts
and reasoning-repair.spec.ts from the root with E2E_FIXTURE_ORIGIN pointing at
an isolated fixture API. The first run against live mode lacked fixture-only
example answers. The drawer also duplicated Chat until hidden controls were
excluded. See PROGRESS.md for rerun results.
