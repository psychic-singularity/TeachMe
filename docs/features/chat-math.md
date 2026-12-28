# Chat math

Baseline 44493bb. A live quadratic solution returned dollar-delimited TeX.
LearnWorkspace handled bold alone and quick_chat limited all answers to five sentences.
Scope covers the chat prompt in quick.py, assistant rendering in learn-workspace,
chat-math, workspace styles, guarded equation rendering and focused tests.
Roll back only these hunks and new files, then check plain chat and board tests.
Keep the original reply in chat state. Quiz and board context stay unchanged.
Only outgoing history over 2,000 characters is shortened to the setup and conclusion.

Live quick_chat asks for steps, checks and delimited math. LearnWorkspace passes
assistant text through ChatMath. Only validated KaTeX output becomes markup.
Unsupported formulas remain literal. A first parser matched a price with the
next code span. Single-dollar pairs now stop at backticks and line breaks.

From apps/web run `npm test -- src/features/session/chat-math.test.ts src/features/board/board.test.ts`
and `npm run typecheck`. From apps/api run `python -m pytest -q tests/test_quick.py`
in the project environment. In live chat solve a rational equation at 390 and
1200 px. Check restrictions, readable steps and no horizontal page overflow.
See PROGRESS.md for evidence.
