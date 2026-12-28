# Submission reliability

Baseline 44493bb plus pending classroom UI and math work. In the recorded run a
correct pick with a false justification earned credit, an incomplete decision
graph passed shape checks and an opening claimed agreement on a disputed input.
Scope is quick.py, its tests, the diagnostic label and submission documentation.
Keep the original recording. Revert only the reliability hunks to undo these
changes, retaining earlier UI work. Run quick endpoint and web tests after rollback.

## What changed after the recording

The quiz asks the learner to compare rules without claiming both students
agreed. For classification tasks the solver receives the same question as the
learner. Boolean suggestions are removed before solving. A second model call
checks positive free-text assessments without seeing the selection key or first
grade. Conflicts and malformed checks lead to an unclear assessment. The
dashboard says “Reasoning supported” instead of certifying understanding.

For direct yes/no questions the model proposes requirements. The server links
each failing branch to No and requires every test to pass for Yes. A fresh
model call critiques the conditions. Explicit loops retain the general graph
path. Neither checker guarantees factual correctness.

## Checks and limits

Live FreeAI runs produced a prime definition, strict triangle inequalities and
the Gregorian leap-year exception. Earlier attempts included reversed branches,
a loop returning to its initializer, and reviewer responses too long to parse.
The last triangle chart repeated equivalent tests. Successful generation can
still take several attempts. The diagrams illustrate the rule and do not
execute generated programs.

For a grading check I held the option choice correct and sent paired synthetic
explanations through the live evaluation endpoint with fixed reference rules.
These are the six cases, summarized below.

| Topic | Expected contradiction | Expected support |
| --- | --- | --- |
| Primality | More than two divisors implies prime | 9 has a third divisor, 3 |
| Triangle | Equality suffices for a nondegenerate triangle | 2 + 3 = 5 gives a flat triangle |
| Palindrome | Matching ends suffice | abca reverses to acba |

The final six-answer run with FreeAI rejected all three false claims and accepted
the valid prime and triangle explanations. It marked the correct palindrome
explanation unclear. Five of six grades matched expectations. Earlier runs sometimes marked a correct explanation unclear, especially when
the second check changed the example. The current prompt limits that check to
the actual claim. Repeated tuning on these cases means this is a regression
check, not a general accuracy estimate.

## Learner study to run

Assign learners to an explanation alone or the same explanation plus a
prediction and counterexample. Collect a baseline explanation and confidence.
Use a new unaided question immediately and a different one a week later.
Score the choice and reasoning separately using a rubric fixed in advance.
Compare the fraction giving a correct rule and applying it correctly, and
the fraction confidently repeating the original error. Report group sizes,
missed follow-ups and uncertainty. No learner outcomes have been measured.
