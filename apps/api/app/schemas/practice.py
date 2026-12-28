"""ConstructEd 2026 Reasoning Check contracts (C1, D43/D44).

Renderer-independent: references visual states only through FlowchartSpec IDs.
Kept nullable/optional on SessionView so existing non-practice sessions stay valid.
"""

from typing import Annotated, Literal

from pydantic import Field

from app.schemas.board import Identifier, StrictModel
from app.schemas.flowchart import FlowchartSpec

PracticeId = Literal["binary_tree_v1"]
PracticePhase = Literal[
    "awaiting_teach_back",
    "awaiting_spot_flaw",
    "awaiting_probe",
    "awaiting_recheck",
    "awaiting_transfer",
    "completed",
    "skipped",
]
PracticeVerdict = Literal["correct", "incorrect", "unclear", "unassessed"]
PracticeReasoning = Literal["supported", "contradicted", "missing", "unclear", "unassessed"]
PracticeAssistance = Literal["independent", "prompted", "after_feedback"]
PracticeConfidence = Literal["guessing", "sure", "certain"]
PracticeMisconceptionCode = Literal[
    "exactly_two", "counts_descendants", "depth_as_branching", "leaf_invalid"
]
PracticeConceptState = Literal["untested", "needs_review", "assisted", "independent"]
PracticeEndReason = Literal[
    "completed_independent",
    "completed_after_repair",
    "unresolved_after_recheck",
    "skipped",
]

RequestId = Annotated[
    str, Field(pattern=r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")
]
Revision = Annotated[int, Field(ge=0)]


class PracticeSkip(StrictModel):
    requestId: RequestId
    baseRevision: Revision
    epoch: Revision


class RubricObservation(StrictModel):
    """Strict live-model observation validated before deterministic branching (C4)."""

    verdict: Literal["correct", "incorrect", "unclear"]
    reasoning: Literal["supported", "contradicted", "missing", "unclear"]
    misconceptionCode: PracticeMisconceptionCode | None = None
    evidenceQuote: Annotated[str, Field(min_length=1, max_length=500)]


class SpotTheFlawOption(StrictModel):
    """Public student comparison option — intentionally omits answer correctness."""

    id: Identifier
    studentLabel: Annotated[str, Field(min_length=1, max_length=60)]
    verdict: Annotated[str, Field(min_length=1, max_length=20)]
    explanation: Annotated[str, Field(min_length=1, max_length=240)]


class SpotTheFlawPrompt(StrictModel):
    question: Annotated[str, Field(min_length=1, max_length=240)]
    options: Annotated[list[SpotTheFlawOption], Field(min_length=2, max_length=2)]


class PracticeAttempt(StrictModel):
    attemptId: Identifier
    promptId: Identifier
    phase: PracticePhase
    conceptId: Identifier
    studentMessageId: Identifier
    checkMessageId: Identifier
    verdict: PracticeVerdict
    reasoning: PracticeReasoning
    misconceptionCode: PracticeMisconceptionCode | None = None
    quote: Annotated[str, Field(min_length=1, max_length=500)]
    confidence: PracticeConfidence | None = None
    assistance: PracticeAssistance
    source: Literal["scripted_rubric", "model_hypothesis"] = "scripted_rubric"
    sequence: Annotated[int, Field(ge=1, le=6)]


class PracticeConceptNode(StrictModel):
    id: Identifier
    label: Annotated[str, Field(min_length=1, max_length=120)]
    prerequisiteIds: Annotated[list[Identifier], Field(max_length=4)] = []
    evidenceAttemptIds: Annotated[list[Identifier], Field(max_length=6)] = []
    state: PracticeConceptState = "untested"


class PracticeReceipt(StrictModel):
    initialQuote: Annotated[str, Field(max_length=500)] | None = None
    initialVerdict: PracticeVerdict | None = None
    initialReasoning: PracticeReasoning | None = None
    initialConfidence: PracticeConfidence | None = None
    interventionShown: bool = False
    revisedQuote: Annotated[str, Field(max_length=500)] | None = None
    transferVerdict: PracticeVerdict | None = None
    transferReasoning: PracticeReasoning | None = None
    transferAssistance: PracticeAssistance | None = None
    outcomeLabel: Annotated[str, Field(min_length=1, max_length=120)]


class PracticeView(StrictModel):
    protocolVersion: Literal["1.0"] = "1.0"
    practiceId: PracticeId
    lessonId: Identifier
    phase: PracticePhase
    activePromptId: Identifier | None = None
    checkMessageId: Identifier | None = None
    promptText: Annotated[str, Field(max_length=400)] | None = None
    supportedExamples: Annotated[
        list[Annotated[str, Field(max_length=200)]], Field(max_length=6)
    ] = []
    spotTheFlaw: SpotTheFlawPrompt | None = None
    flowchart: FlowchartSpec | None = None
    attempts: Annotated[list[PracticeAttempt], Field(max_length=6)] = []
    conceptNodes: Annotated[list[PracticeConceptNode], Field(min_length=1, max_length=4)]
    endReason: PracticeEndReason | None = None
    nextStep: Annotated[str, Field(max_length=240)] | None = None
    receipt: PracticeReceipt | None = None
