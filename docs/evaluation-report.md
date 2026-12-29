# TeachMe evaluation • ConstructEd 2026

[Project overview](README.md) · [Live test details](features/submission-reliability.md) · [Run the prototype](../README.md#run-with-docker)

## Can TeachMe catch a right answer for the wrong reason?

In the recorded demo, a student chose the right rule but claimed that a prime has **more than two** positive divisors. The grader accepted the explanation. In the updated prototype, the live grader rejected that claim and accepted the explanation that 9 has three positive divisors, 1, 3 and 9.

### Live grading

I held the selected option correct and changed only the explanation within each pair. These were synthetic answers with fixed reference rules. The table summarizes the final run with FreeAI.

| Topic | False explanation | Valid explanation |
| --- | --- | --- |
| Prime numbers | More than two divisors imply primality. **Rejected** | 9 has a third divisor, 3. **Accepted** |
| Triangle inequality | Equality is enough for a nondegenerate triangle. **Rejected** | Lengths 2, 3 and 5 lie flat. **Accepted** |
| Palindromes | Matching first and last letters suffice. **Rejected** | Reversing abca gives acba. **Marked unclear** |

**Five of six judgments matched expectations.** The grader missed a valid counterexample. I used these cases during development, so this result cannot estimate accuracy on unseen questions. [Read about retries, ambiguous grades and diagram checks](features/submission-reliability.md).

### Scripted exercise

The [binary-tree rubric](../tools/eval_practice.py) passed **24 of 24** labeled checks, eight each in English, Hinglish and Hindi. It assigned no false misconception labels in five ambiguous or missing-reason cases. This exercise uses authored rules and runs without a live model.

To reproduce the scripted check from the repository root, run the following with the API dependencies installed.

```sh
cd apps/api
uv run --locked python ../../tools/eval_practice.py
```

### Software checks

The submission build passed 440 backend tests, 217 web tests and five focused browser checks. Three backend tests and one web test were skipped. The browser checks covered navigation, the guided exercise and receipt download. [Verification notes](../PROGRESS.md#teachme-submission-reliability) describe the scope.

## How I would measure learning

No learner study has been conducted. I would collect a baseline explanation and confidence rating, then compare two groups. Both would receive the same explanation. One group would also predict an outcome and test a counterexample.

Immediately afterward and again a week later, learners would solve unfamiliar problems without hints. A reviewer unaware of group assignment would score the choice and reasoning separately. The primary measure would be the proportion who correctly apply and explain the rule after a week. I would also report confident repetitions of the original error, group sizes and missed follow-ups.
