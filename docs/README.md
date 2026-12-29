# TeachMe • ConstructEd 2026

[Demo video](https://www.youtube.com/watch?v=7kNeGMKI_PQ) · [Evaluation report](evaluation-report.md) · [Setup instructions](../README.md#run-with-docker) · [Devpost](https://devpost.com/software/teachme-d7qp3j)

## Can a right answer hide a misconception?

Ask whether 7 is prime. Two students say yes. One counts the positive divisors. The other believes all odd numbers are prime. Ask about 9 and their reasoning diverges.

TeachMe asks learners to predict, test and explain a rule. The tutor records the choice separately from the explanation and asks how confident the learner feels.

## What to try

1. **Ask.** Start with a question in English, Hindi or Hinglish. Open the whiteboard to inspect a step and ask a follow-up.
2. **Predict.** Compare two rules and predict what happens on a new input. Look for an example that breaks one rule.
3. **Explain.** Give a reason and choose a confidence level. Check whether the feedback distinguishes a correct choice from a faulty explanation.

The [guided walkthrough](../README.md#try-the-guided-demo-without-keys) uses a scripted binary-tree exercise. [Live topics](../README.md#try-a-generated-topic) require a provider key. The recorded prime-number run predates the [grading and flowchart changes](features/submission-reliability.md).

## What the evidence shows

The [evaluation report](evaluation-report.md) separates six live grading examples, 24 scripted checks and a proposed study of whether learners can apply a rule a week later. No student learning outcomes have been measured.

## Technical reference

- [Architecture diagram](architecture.svg) and [system design](../ARCHITECTURE.md)
- [Quiz and flowchart endpoints](../apps/api/app/api/quick.py) and [regression tests](../apps/api/tests/test_quick.py)
- [Whiteboard](whiteboard.md), [layout](diagram-layout.md) and [teaching actions](teaching-actions.md)
- [Voice input](voice-input.md), [voice output](voice-output.md) and [synchronization](synchronization.md)
- [Session handling](sessions.md) and [performance measurements](pipeline-performance.md)
