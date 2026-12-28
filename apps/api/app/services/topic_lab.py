"""Bounded prediction cases. Only text and boolean outcomes cross this boundary."""

import re
from math import factorial
from typing import Annotated, Literal

from pydantic import BeforeValidator, Field, StringConstraints, model_validator

from app.schemas.board import StrictModel
from app.schemas.flowchart import FlowchartSpec

Line = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=400)]


def _provider_boolean(value: object) -> object:
    # Some compatible endpoints quote JSON literals. Nothing else is coerced.
    if value == "true" or value == "false":
        return value == "true"
    return value


ProviderBool = Annotated[bool, BeforeValidator(_provider_boolean)]


class Scenario(StrictModel):
    change: Line
    outcome: bool
    why: Line


class Experiment(StrictModel):
    question: Line
    cases: Annotated[list[Scenario], Field(min_length=2, max_length=5)]

    @model_validator(mode="after")
    def contrasting(self):
        if re.search(
            r"^(?:what|which|how|why|when|who)\b|,? (?:or|या) (?:stay|decrease|remain|increase)"
            r"|\b(?:increase or decrease|true or false|yes or no)\b",
            self.question, re.I,
        ):
            raise ValueError("Ask a binary question such as 'Does the current increase?'")
        if len({case.change.casefold() for case in self.cases}) != len(self.cases):
            raise ValueError("Use different inputs in each case.")
        if len({case.outcome for case in self.cases}) != 2:
            raise ValueError("Include both true and false outcomes for the same question.")
        return self

    def public(self):
        return {"question": self.question, "changes": [case.change for case in self.cases]}


class ProposedScenario(Scenario):
    outcome: ProviderBool
    proposedResult: Line | None = None

    @model_validator(mode="before")
    @classmethod
    def normalize_input_key(cls, value: object) -> object:
        # Compatible models occasionally write "input" instead of "change" for a case.
        if isinstance(value, dict) and "change" not in value and "input" in value:
            copied = dict(value)
            copied["change"] = copied.pop("input")
            return copied
        return value

    @model_validator(mode="after")
    def attach_result(self):
        # A proposed boolean duplicates the prediction control. Ask the blind
        # solver about the input itself, dropping cases if the two keys differ.
        self.change = re.sub(r"\s*(?:→|->)\s*(?:true|false|yes|no)$", "", self.change,
                             flags=re.I).strip()
        if not self.change:
            raise ValueError("Give an input to classify.")
        if self.proposedResult and self.proposedResult.casefold() in {"yes", "no", "true", "false"}:
            self.proposedResult = None
        # Two trials may start identically but propose different results. Keep
        # that distinction in the public input before checking uniqueness.
        if self.proposedResult is None:
            return self
        combined = f"{self.change} → {self.proposedResult}"
        if len(combined) > 400:
            raise ValueError("Shorten the input and proposed result.")
        self.change = combined
        self.proposedResult = None
        return self


class QuizPlan(StrictModel):
    category: Annotated[Line, Field(max_length=140)]
    assumption: Annotated[Line, Field(max_length=150)] | None = None
    validRule: Line
    misconceptionRule: Line
    cases: Annotated[list[ProposedScenario], Field(min_length=3, max_length=4)]
    nextStep: Line

    def experiment(self, language: str = "en") -> Experiment:
        if "?" in self.category:
            raise ValueError("Name a category, not a question.")
        question = {
            "hi": f"क्या यह उदाहरण “{self.category}” की श्रेणी में आता है?",
            "hinglish": f"Kya yeh example “{self.category}” category mein aata hai?",
        }.get(language, f"Does this example fit the category “{self.category}”?")
        if self.assumption:
            end = "" if self.assumption.endswith((".", "!", "।")) else "."
            question = f"{self.assumption}{end} {question}"
        elif any(re.search(r"\b(?:ignoring|disregarding|excluding|ignores)\b", rule, re.I)
                 for rule in (self.validRule, self.misconceptionRule)):
            raise ValueError("State any convention for ignoring features in assumption.")
        if any(re.fullmatch(r"member [ab]|near miss|nonmember|input [a-d]", c.change, re.I)
               for c in self.cases):
            raise ValueError("Supply actual inputs instead of placeholders.")
        if any(re.match(r"^(?:calculate|compute|find|determine|evaluate|solve)\b", c.change, re.I)
               and not re.search(r"=|→|->", c.change) for c in self.cases):
            raise ValueError("Give a testable input and proposed result, not an instruction.")
        if self.validRule.casefold() == self.misconceptionRule.casefold():
            raise ValueError("The explanations must differ.")
        # A case outside the stated setting is not evidence against the rule.
        # Drop explicit admissions before asking for the second solution.
        cases = self.cases
        if self.assumption:
            outside = re.compile(
                r"\b(?:violates?|contradicts?|breaks?|outside) (?:the |our |this |stated )*"
                r"(?:assumption|premise|scope|domain)\b|\bassumption (?:is )?violated\b",
                re.I,
            )
            cases = [case for case in cases if not outside.search(case.why)]
        if len({c.why.casefold() for c in cases}) < 2:
            raise ValueError("Explain each result independently within the given assumptions.")
        return Experiment(question=question, cases=cases)


class CaseSolution(StrictModel):
    change: Line
    student_1: ProviderBool
    student_2: ProviderBool


class MissingCounterexample(ValueError):
    """Keep checked inputs while seeking a false positive for the shortcut."""

    def __init__(
        self, anchors: list[Scenario], checked: Experiment, *, replace_shortcut: bool = False,
    ):
        super().__init__("Include a counterexample where the shortcut predicts wrongly.")
        self.anchors = anchors
        self.checked = checked
        self.replace_shortcut = replace_shortcut

    def generalization(self, language: str) -> tuple[str, Scenario | None, Experiment, Scenario]:
        # A positive example cannot prove a universal claim. This distractor is
        # refuted by construction by the already checked negative example.
        positive, negative = self.anchors
        claim = {
            "hi": f"“{positive.change}” सही है, इसलिए यहाँ हर उदाहरण सही होगा।",
            "hinglish": f"“{positive.change}” sahi hai, toh yahan har example sahi hoga.",
        }.get(language, f"Since “{positive.change}” qualifies, every example here must qualify.")
        opening = None
        cases = self.checked.cases
        if sum(c.outcome for c in cases) > 1:
            opening = positive
            cases = [c for c in cases if c != positive]
        return claim, opening, Experiment(question=self.checked.question, cases=cases), negative


class Counterexamples(StrictModel):
    cases: Annotated[list[ProposedScenario], Field(min_length=1, max_length=2)]


class QuizSolution(StrictModel):
    """A second solution computed without the generated key or explanations."""

    question: Line
    validOptionId: Literal["student_1", "student_2"] | None
    cases: Annotated[list[CaseSolution], Field(max_length=4)]
    problem: Line | None

    def verify(
        self, experiment: Experiment, valid_id: str,
    ) -> tuple[Scenario | None, Experiment, Scenario]:
        if self.problem:
            raise ValueError(self.problem)
        if self.validOptionId != valid_id:
            raise ValueError("The rules have no agreed winner. Make exactly one rule valid.")
        # Publish the exact predicate the checker answered. The draft category
        # and assumptions can describe the distractor rather than the target.
        question = self.question
        if (
            question.count("?") != 1 or not question.endswith("?")
            or re.search(r"\b(?:student[ _]?[12]|always|ever|never)\b", question, re.I)
            or not re.search(
                r"\b(?:this|these|given|selected|yeh|is input|iss)\b|इस|यह|दिए", question, re.I,
            )
            or any(c.change.casefold() in question.casefold()
                   for c in experiment.cases if len(c.change) >= 4)
        ):
            raise ValueError("Ask one general yes/no question without options or inputs.")
        experiment = Experiment(question=question, cases=experiment.cases)
        solutions = {c.change: c for c in self.cases}
        if (len(solutions) != len(self.cases)
                or solutions.keys() != {c.change for c in experiment.cases}):
            raise ValueError("Solve every case once.")
        verified, agreed = [], []
        for case in experiment.cases:
            solution = solutions[case.change]
            outcome = solution.student_1 if valid_id == "student_1" else solution.student_2
            if case.outcome != outcome:
                continue  # Never display a case with conflicting solutions.
            verified.append(case)
            if solution.student_1 == solution.student_2:
                agreed.append(case)
        # The proposed shortcut is an overgeneralization. Require a false positive:
        # a genuine nonmember it accepts. A mere disagreement is insufficient.
        counterexample = next((c for c in verified if not c.outcome and c not in agreed), None)
        if counterexample is None:
            if agreed and len({case.outcome for case in verified}) == 2:
                # Prefer agreements, but keep a checked positive even when the
                # shortcut also rejects some genuine members.
                anchors = [next(c for c in agreed + verified if c.outcome == value)
                           for value in (True, False)]
                raise MissingCounterexample(
                    anchors, Experiment(question=experiment.question, cases=verified),
                )
            raise ValueError("The second solution could not confirm opposite outcomes.")
        # Reserve one agreement. Leave at least one counterexample and both truth values.
        for opening in agreed:
            if not opening.outcome:
                continue
            remaining = [case for case in verified if case != opening]
            if len({c.outcome for c in remaining}) == 2:
                lab = Experiment(question=experiment.question, cases=remaining)
                return opening, lab, counterexample
        if not agreed:
            # Opposite rules can disagree everywhere. Discard the distractor,
            # preserving only inputs for which both solutions confirmed the key.
            if {c.outcome for c in verified} == {True, False}:
                anchors = [next(c for c in verified if c.outcome == v) for v in (True, False)]
                raise MissingCounterexample(
                    anchors, Experiment(question=experiment.question, cases=verified),
                    replace_shortcut=True,
                )
            raise ValueError("Include a simple example where both rules agree.")
        # Keep the agreement playable when removing it would leave only one truth value.
        return None, Experiment(question=experiment.question, cases=verified), counterexample


class Observation(StrictModel):
    verdict: Literal["correct", "incorrect", "unclear"] = "unclear"
    reasoning: Literal["supported", "contradicted", "missing", "unclear"]
    evidenceQuote: Line
    feedback: Line
    misconceptionNote: Line | None = None
    challengeInput: Line | None = None


def standard_factorial(topic: str) -> bool:
    # Only the ordinary iterative problem. Leave variants and compound tasks to the tutor.
    text = re.sub(r"\s+", " ", topic.strip().casefold()).rstrip("?. ")
    return bool(
        re.fullmatch(
            r"(?:(?:how (?:do (?:i|we|you) |to )|please |draw |show |make |a |the |an |"
            r"flowchart |flow chart |algorithm |for |of |to |calculate |compute |find |"
            r"explain |using |iterative )*)"
            r"(?:n\s*!|(?:n )?factorial(?: of (?:a |an )?(?:number|n|integer))?)"
            r"(?: (?:using a loop|flowchart|algorithm|kaise calculate kare))?",
            text,
        )
    )


def factorial_chart() -> FlowchartSpec:
    nodes = [
        ("read", "Read integer n", "start_end"),
        ("valid", "Is n ≥ 0?", "decision"),
        ("invalid", "Outside the domain", "start_end"),
        ("init", "product = 1, i = 1", "step"),
        ("test", "Is i ≤ n?", "decision"),
        ("update", "product ×= i, then i += 1", "step"),
        ("answer", "Return product", "start_end"),
    ]
    links = [
        ("read", "valid", None),
        ("valid", "invalid", "No"),
        ("valid", "init", "Yes"),
        ("init", "test", None),
        ("test", "update", "Yes"),
        ("update", "test", "Repeat"),
        ("test", "answer", "No"),
    ]
    return FlowchartSpec.model_validate(
        {
            "nodes": [dict(id=i, label=text, kind=kind) for i, text, kind in nodes],
            "edges": [
                dict(id=f"e{i}", source=a, target=b, label=label)
                for i, (a, b, label) in enumerate(links)
            ],
            "caption": "Built-in factorial algorithm · At n = 0 the loop skips, leaving 1.",
        }
    )


def demo_experiment(topic: str) -> Experiment:
    low = topic.casefold()
    if "http" in low or "network" in low or "web" in low:
        question = "Did the client receive an HTTP response?"
        rows = [
            ("The server returns 404", True, "404 is a response status, even for a missing page."),
            ("DNS fails before any connection", False, "No request reached a web server."),
            ("The server returns 500", True, "A server error still carries an HTTP status."),
        ]
    elif any(k in low for k in ("living", "taxonom", "classif", "animal")):
        question = "Is this animal a mammal?"
        rows = [
            ("A whale living in water", True, "Whales nurse their young with milk."),
            ("A whale shark in the same ocean", False, "A whale shark is a fish with gills."),
            ("A flying bat", True, "Bats nurse their young. Flight does not define a bird."),
        ]
    else:
        question = "Does this evidence establish a universal rule?"
        rows = [
            ("One successful example", False, "Other examples may still disprove the rule."),
            ("Every case in a finite domain was checked", True, "All possible cases passed."),
            ("Only the first ten of infinitely many cases passed", False, "Cases remain untested."),
        ]
    return Experiment(
        question=question,
        cases=[Scenario(change=label, outcome=outcome, why=why) for label, outcome, why in rows],
    )


def factorial_quiz(topic: str) -> dict:
    cases = []
    for n in (3, 4, 0, 5):
        total = sum(range(1, n + 1))
        product = factorial(n)
        cases.append(
            Scenario(
                change=f"n = {n}",
                outcome=total == product,
                why=f"Sum = {total}. Product = {product}. "
                + (
                    "An empty product starts at 1."
                    if n == 0
                    else "The results coincide here."
                    if total == product
                    else "Adding gives a different result from multiplying."
                ),
            )
        )
    return {
        "topic": topic,
        "prompt": "Both students got 3! = 6. Whose method works for every nonnegative integer?",
        "spotTheFlawQuestion": "Which rule survives a change of input?",
        "options": [
            dict(
                id="student_1",
                studentLabel="Student 1",
                verdict="6",
                explanation="I added 1 + 2 + 3. Factorial is the sum from 1 to n.",
            ),
            dict(
                id="student_2",
                studentLabel="Student 2",
                verdict="6",
                explanation="I multiplied 1 × 2 × 3. Start at 1 and multiply through n.",
            ),
        ],
        "validOptionId": "student_2",
        "misconceptionRule": "Addition matches factorial for 1 and 3 but fails for 4.",
        "validRule": "Factorial multiplies the integers from 1 to n. The empty product is 1.",
        "nextStep": "Explain why the loop returns 1 when n is zero.",
        "supportedExamples": [],
        "experiment": Experiment(
            question="Does adding 1 through n give the same result as n factorial?", cases=cases
        ),
    }


def standard_search(topic: str) -> bool:
    return bool(
        re.fullmatch(
            r"(?:how (?:does |to )?|explain |show )?binary search"
            r"(?: algorithm| works?| in (?:a |an )?(?:sorted |ascending )?(?:list|array))?"
            r"(?: including the not found case)?[?.!]?",
            topic.strip(),
            re.I,
        )
    )


def search_quiz(topic: str) -> dict:
    # Check actual visits, including a lucky hit on an unsorted input.
    cases = []
    for values in ([1, 3, 5, 7, 9], [7, 1, 3, 5, 9], [5, 9, 7, 1, 3]):
        low, high = 0, len(values) - 1
        visited = []
        while low <= high:
            mid = (low + high) // 2
            visited.append(values[mid])
            if values[mid] == 7:
                break
            if values[mid] < 7:
                low = mid + 1
            else:
                high = mid - 1
        cases.append(
            Scenario(
                change=str(values),
                outcome=7 in visited,
                why="Compared "
                + " → ".join(map(str, visited))
                + ". "
                + (
                    "Found 7. A lucky hit alone does not establish a guarantee."
                    if 7 in visited
                    else "Discarded the half containing 7 because ordering was broken."
                ),
            )
        )
    return {
        "topic": topic,
        "prompt": "Both find 7 in [1, 3, 5, 7, 9]. Whose reasoning justifies discarding half?",
        "spotTheFlawQuestion": "Does halving alone guarantee a correct search?",
        "options": [
            dict(
                id="student_1",
                studentLabel="Student 1",
                verdict="Found",
                explanation="Ascending order tells me which half can safely be discarded.",
            ),
            dict(
                id="student_2",
                studentLabel="Student 2",
                verdict="Found",
                explanation="Halving is enough. This search always works on any ordering.",
            ),
        ],
        "validOptionId": "student_1",
        "misconceptionRule": "A lucky hit on unsorted data does not guarantee a correct search.",
        "validRule": "The ascending-order invariant justifies discarding half after comparison.",
        "nextStep": "Which comparison can discard 7 when it is in the wrong half?",
        "supportedExamples": [],
        "experiment": Experiment(
            question="Will ascending binary search find 7 here? Use the lower middle index.",
            cases=cases,
        ),
    }
