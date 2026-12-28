"""Deterministic binary-tree Reasoning Check (C1, binary_tree_v1).

Renderer-independent: produces FlowchartSpec stages and pure state transitions.
Never calls LLMs, mutates Session records, or reads SVG coordinates.
"""

from __future__ import annotations

import re
import unicodedata
from copy import deepcopy
from dataclasses import dataclass

from app.schemas.flowchart import FlowchartSpec
from app.schemas.practice import (
    PracticeAttempt,
    PracticeConceptNode,
    PracticeConfidence,
    PracticeEndReason,
    PracticePhase,
    PracticeReceipt,
    PracticeView,
    RubricObservation,
    SpotTheFlawOption,
    SpotTheFlawPrompt,
)

PRACTICE_ID = "binary_tree_v1"
MAX_ATTEMPTS = 6

CONCEPT_IDS = ("direct_children", "two_child_limit", "transfer_hierarchy")

LESSON_DEFINITION = {
    "topic": "Binary Tree Reasoning Check",
    "learningObjectives": [
        "Count direct children from graph edges, not total descendants.",
        "Apply the at-most-two-children rule instead of requiring exactly two.",
        "Classify an unfamiliar hierarchy without visual hints.",
    ],
    "outline": [
        "Teach the base tree (A with children B and C)",
        "Spot the flaw between two identical Yes answers",
        "Check reasoning and repair with one-child counterexample if needed",
        "Transfer to an unhinted folder hierarchy",
    ],
}

FLOWCHART_STAGES: dict[str, FlowchartSpec] = {
    "initial_tree": FlowchartSpec.model_validate(
        {
            "direction": "TB",
            "nodes": [
                {"id": "A", "label": "A (root)", "kind": "start_end", "state": "default"},
                {"id": "B", "label": "B", "kind": "step", "state": "default"},
                {"id": "C", "label": "C", "kind": "step", "state": "default"},
            ],
            "edges": [
                {"id": "e_a_b", "source": "A", "target": "B", "label": "left"},
                {"id": "e_a_c", "source": "A", "target": "C", "label": "right"},
            ],
            "caption": "Base tree: A connects to B and C.",
        }
    ),
    "one_child_counterexample": FlowchartSpec.model_validate(
        {
            "direction": "TB",
            "nodes": [
                {"id": "A", "label": "A (root)", "kind": "start_end", "state": "default"},
                {"id": "B", "label": "B (1 child)", "kind": "decision", "state": "focus"},
                {"id": "C", "label": "C (leaf)", "kind": "step", "state": "valid"},
                {"id": "D", "label": "D (only child)", "kind": "step", "state": "added"},
            ],
            "edges": [
                {"id": "e_a_b", "source": "A", "target": "B", "label": "left"},
                {"id": "e_a_c", "source": "A", "target": "C", "label": "right"},
                {
                    "id": "e_b_d",
                    "source": "B",
                    "target": "D",
                    "label": "1 ≤ 2",
                    "animated": True,
                    "state": "added",
                },
            ],
            "caption": "Counterexample: B has only 1 child (D). Still a binary tree because 1 ≤ 2.",
        }
    ),
    "folder_transfer": FlowchartSpec.model_validate(
        {
            "direction": "TB",
            "nodes": [
                {"id": "Root", "label": "Home", "kind": "start_end", "state": "default"},
                {"id": "Projects", "label": "Projects", "kind": "step", "state": "default"},
                {"id": "Notes", "label": "Notes", "kind": "step", "state": "default"},
                {"id": "Web", "label": "Web", "kind": "step", "state": "default"},
                {"id": "API", "label": "API", "kind": "step", "state": "default"},
                {"id": "Docs", "label": "Docs", "kind": "step", "state": "default"},
            ],
            "edges": [
                {"id": "e_r_p", "source": "Root", "target": "Projects"},
                {"id": "e_r_n", "source": "Root", "target": "Notes"},
                {"id": "e_p_w", "source": "Projects", "target": "Web"},
                {"id": "e_p_a", "source": "Projects", "target": "API"},
                {"id": "e_p_d", "source": "Projects", "target": "Docs"},
            ],
            "caption": "New hierarchy: decide whether this can be drawn directly as a binary tree.",
        }
    ),
}

CONCEPT_LABELS: dict[str, dict[str, str]] = {
    "direct_children": {
        "en": "Count direct children",
        "hi": "Direct children गिनें",
        "hinglish": "Direct children count karo",
    },
    "two_child_limit": {
        "en": "At-most-two rule (<= 2)",
        "hi": "Zyada se zyada 2 children नियम",
        "hinglish": "At-most-two rule (<= 2)",
    },
    "transfer_hierarchy": {
        "en": "Classify unseen hierarchy",
        "hi": "Nayi hierarchy classify karein",
        "hinglish": "Unseen hierarchy classify karo",
    },
}

PROMPTS: dict[str, dict[str, str]] = {
    "teach_back": {
        "en": "Is this a binary tree? Teach me the rule you used.",
        "hi": "क्या यह binary tree है? आपने कौन-सा rule इस्तेमाल किया, बताइए।",
        "hinglish": "Kya yeh binary tree hai? Apna rule samjhao.",
    },
    "probe_reason": {
        "en": ("You answered yes, but did not explain why. What rule decides if a node is valid?"),
        "hi": ("आपने हाँ कहा, लेकिन कारण नहीं बताया। कौन-सा rule तय करता है कि node valid है?"),
        "hinglish": ("Tumne yes bola, par reason nahi diya. Kaunsa rule decide karta hai?"),
    },
    "recheck_one_child": {
        "en": ("I added D as the only child of B. Why does B still satisfy the binary tree rule?"),
        "hi": ("मैंने B का सिर्फ एक child D जोड़ा है। B अभी भी binary tree rule क्यों मानता है?"),
        "hinglish": (
            "Maine B ka sirf ek child D add kiya. "
            "B abhi bhi binary tree rule kyun satisfy karta hai?"
        ),
    },
    "count_children_hint": {
        "en": ("Count the direct outgoing edges from each node. Does any node have more than two?"),
        "hi": ("हर node से सीधे निकलने वाली edges गिनें। क्या किसी node के 2 से ज़्यादा children हैं?"),
        "hinglish": (
            "Har node ki direct outgoing edges count karo. "
            "Kya kisi node ke 2 se zyada children hain?"
        ),
    },
    "clarify_ambiguous": {
        "en": (
            "Your explanation was unclear. Say clearly whether it is a binary tree "
            "and how many children a node may have."
        ),
        "hi": (
            "आपका जवाब स्पष्ट नहीं है। साफ़ बताइए: यह binary tree है या नहीं, "
            "और एक node के कितने children हो सकते हैं?"
        ),
        "hinglish": (
            "Reason unclear tha. Clear batao: binary tree hai ya nahi, "
            "aur har node ke max kitne children ho sakte hain?"
        ),
    },
    "spot_flaw": {
        "en": (
            "Two students both said Yes. Which student's reason survives a one-child node, and why?"
        ),
        "hi": ("दोनों students ने हाँ कहा। एक-child वाले node पर किसका reason सही रहता है, और क्यों?"),
        "hinglish": (
            "Dono students ne Yes bola. Ek-child node pe kiska reason sahi hai, aur kyun?"
        ),
    },
    "transfer": {
        "en": (
            "Could this folder hierarchy be represented as drawn by a binary tree? "
            "Name the deciding folder and explain."
        ),
        "hi": (
            "क्या इस folder hierarchy को वैसे ही binary tree मान सकते हैं? "
            "मुख्य folder का नाम और कारण बताइए।"
        ),
        "hinglish": (
            "Kya yeh folder hierarchy directly binary tree ban sakti hai? "
            "Deciding folder ka naam aur reason batao."
        ),
    },
}

SPOT_THE_FLAW_PROMPT = SpotTheFlawPrompt(
    question="Both students answered 'Yes'. Whose reasoning actually holds?",
    options=[
        SpotTheFlawOption(
            id="student_1",
            studentLabel="Student 1",
            verdict="Yes",
            explanation="Every parent must have exactly two children.",
        ),
        SpotTheFlawOption(
            id="student_2",
            studentLabel="Student 2",
            verdict="Yes",
            explanation="No node has more than two direct children (0, 1, or 2 is allowed).",
        ),
    ],
)

SUPPORTED_EXAMPLES: dict[str, list[str]] = {
    "teach_back": [
        "Yes, no node has more than two children.",
        "Yes, because every parent must have exactly two children.",
        "Yes",
        "Haan, har parent ke exactly do bachche hone chahiye.",
        "Haan, zyada se zyada do children allowed hain.",
    ],
    "recheck_one_child": [
        "B has one child and one is within the limit of two.",
        "B ke paas ek child hai aur 1 <= 2 allowed hai.",
    ],
    "spot_flaw": [
        "Student 2, because 0, 1, or 2 children are allowed.",
        "Student 1 is wrong because a node can have 1 child.",
    ],
}

FEEDBACK_TEXT: dict[str, dict[str, str]] = {
    "valid_direct": {
        "en": (
            "Right verdict and valid rule: every node has 0, 1, or 2 direct children. "
            "Let's test an unseen hierarchy."
        ),
        "hi": (
            "सही जवाब और सही नियम: हर node के 0, 1, या 2 direct children हो सकते हैं। "
            "अब एक नई hierarchy जाँचते हैं।"
        ),
        "hinglish": (
            "Sahi verdict aur valid rule: har node ke 0, 1, ya 2 direct children ho sakte hain. "
            "Ab unseen hierarchy try karo."
        ),
    },
    "exactly_two_repair": {
        "en": (
            "Your verdict is right, but the 'exactly two' rule breaks on a one-child "
            "internal node. Look at B to D."
        ),
        "hi": ("आपका जवाब सही है, पर 'exactly two' नियम एक-child node पर टूटता है। B से D देखें।"),
        "hinglish": (
            "Verdict sahi hai, par 'exactly two' rule one-child node pe toot jata hai. "
            "B to D dekho."
        ),
    },
    "missing_reason_probe": {
        "en": (
            "A verdict alone does not show your reasoning yet. Tell me the rule in one sentence."
        ),
        "hi": "सिर्फ हाँ कहने से तर्क स्पष्ट नहीं होता। एक वाक्य में नियम बताइए।",
        "hinglish": "Sirf yes se reasoning clear nahi hoti. Ek line mein rule batao.",
    },
    "wrong_verdict_hint": {
        "en": "Let's recount directly from the edges instead of guessing the verdict.",
        "hi": "अंदाज़े की जगह सीधे edges से children गिनते हैं।",
        "hinglish": "Guess ke bajaye edges se direct children count karte hain.",
    },
    "clarify_neutral": {
        "en": (
            "I did not mark a misconception because that wording is ambiguous. "
            "Please restate it clearly."
        ),
        "hi": ("यह जवाब अस्पष्ट है, इसलिए मैंने इसे misconception नहीं माना। कृपया दोबारा साफ़ लिखें।"),
        "hinglish": (
            "Wording ambiguous thi, isliye misconception label nahi lagaya. Clear restate karo."
        ),
    },
    "unassessed_fixture": {
        "en": (
            "I couldn't check this wording in demo mode. Rephrase your answer and explain why."
        ),
        "hi": "Demo mode में यह जवाब जाँचा नहीं जा सका। कारण सहित दोबारा लिखें।",
        "hinglish": (
            "Demo mode mein yeh answer check nahi hua. Reason ke saath dobara likho."
        ),
    },
    "recheck_fixed": {
        "en": (
            "Good correction! B has 1 direct child, which is allowed because 1 ≤ 2. "
            "Now try an unseen hierarchy."
        ),
        "hi": ("बढ़िया सुधार! B का 1 direct child है और 1 ≤ 2 मान्य है। अब नई hierarchy आज़माइए।"),
        "hinglish": (
            "Badhiya correction! B ke paas 1 direct child hai aur 1 ≤ 2 valid hai. "
            "Ab unseen hierarchy try karo."
        ),
    },
    "recheck_unresolved": {
        "en": (
            "The rule is still mixed up after one counterexample and recheck. "
            "Review: binary trees allow 0, 1, or 2 direct children."
        ),
        "hi": (
            "एक counterexample और recheck के बाद भी नियम स्पष्ट नहीं हुआ। "
            "दोहराएँ: binary tree में 0, 1, या 2 direct children मान्य हैं।"
        ),
        "hinglish": (
            "Ek counterexample aur recheck ke baad bhi confusion bacha hai. "
            "Review: binary tree allows 0, 1, or 2 direct children."
        ),
    },
    "transfer_passed": {
        "en": "Correct! Projects has 3 direct children (Web, API, Docs), violating the limit of 2.",
        "hi": ("सही! Projects के 3 direct children (Web, API, Docs) हैं, जो 2 की सीमा तोड़ता है।"),
        "hinglish": (
            "Sahi! Projects ke 3 direct children (Web, API, Docs) hain, jo limit 2 todta hai."
        ),
    },
    "transfer_failed": {
        "en": (
            "Not quite: check the direct outgoing edges of Projects — "
            "it has 3 children (Web, API, Docs)."
        ),
        "hi": (
            "सही नहीं: Projects से निकलने वाली direct edges देखें — उसके 3 children (Web, API, Docs) हैं।"
        ),
        "hinglish": (
            "Not quite: Projects ki direct outgoing edges dekho — "
            "uske 3 children (Web, API, Docs) hain."
        ),
    },
}


def direct_children(flowchart: FlowchartSpec, node_id: str) -> list[str]:
    """Count direct outgoing edges from the graph itself, never from node labels."""
    return [edge.target for edge in flowchart.edges if edge.source == node_id]


def normalize_text(text: str) -> str:
    lowered = unicodedata.normalize("NFKC", text).casefold()
    # Preserve Devanagari combining marks (\u0900-\u097F); \w strips vowel matras.
    cleaned = re.sub(r"[^\w\s<=\u0900-\u097f]", " ", lowered)
    return re.sub(r"\s+", " ", cleaned).strip()


def _lang_text(table: dict[str, str], language: str) -> str:
    return table.get(language, table["en"])


def _has_any(norm: str, phrases: tuple[str, ...]) -> bool:
    return any(f" {phrase} " in f" {norm} " for phrase in phrases)


def _explains_transfer(norm: str) -> bool:
    # Bind the count to the parent and relationship, not isolated keywords.
    graph = FLOWCHART_STAGES["folder_transfer"]
    count = len(direct_children(graph, "Projects"))
    number = rf"(?:{count}|three|teen|तीन|३)" if count == 3 else str(count)
    return bool(
        re.search(
            rf"(?:^| )projects (?:has |contains |ke |के |में |has got )?"
            rf"{number} (?:direct |immediate |सीधे )?"
            r"(?:children|child nodes|subfolders|folders|bachche|बच्चे)(?: |$)",
            norm,
        )
        and not _has_any(norm, ("maybe", "not sure", "शायद", "shayad", "not three", "not 3"))
    )


@dataclass(frozen=True)
class EvaluationResult:
    verdict: str
    reasoning: str
    misconception_code: str | None
    concept_id: str
    assistance: str
    feedback_key: str
    next_phase: PracticePhase
    next_prompt_id: str | None
    next_stage: str | None
    end_reason: PracticeEndReason | None
    next_step: str | None
    record_attempt: bool
    mark_intervention: bool = False


def initial_practice_state(lesson_id: str, check_message_id: str) -> dict:
    return {
        "practiceId": PRACTICE_ID,
        "lessonId": lesson_id,
        "phase": "awaiting_teach_back",
        "activePromptId": "teach_back",
        "checkMessageId": check_message_id,
        "stage": "initial_tree",
        "attempts": [],
        "interventionShown": False,
        "transferAssisted": False,
        "endReason": None,
        "nextStep": None,
    }


def evaluate_binary_tree_answer(state: dict, raw_text: str) -> EvaluationResult:
    phase: PracticePhase = state["phase"]
    norm = normalize_text(raw_text)
    intervention_shown = bool(state.get("interventionShown"))
    base_assistance = "after_feedback" if intervention_shown else "independent"

    yes_words = ("yes", "yeah", "haan", "han", "ha", "हाँ", "हा", "true")
    no_words = ("no", "nahi", "nahin", "nope", "नहीं", "नही", "false")
    starts_yes = any(norm == w or norm.startswith(w + " ") for w in yes_words)
    starts_no = any(norm == w or norm.startswith(w + " ") for w in no_words)

    exactly_two = _has_any(
        norm,
        (
            "exactly two",
            "exactly 2",
            "must have two",
            "must have 2",
            "always two",
            "always 2",
            "exactly do",
            "har parent ke exactly do",
            "bilkul do",
            "केवल दो",
            "ठीक दो",
            "दो बच्चे होने चाहिए",
            "do bachche hone chahiye",
        ),
    )
    at_most_two = _has_any(
        norm,
        (
            "no node has more than two",
            "no node has more than 2",
            "at most two",
            "at most 2",
            "not more than two",
            "not more than 2",
            "max two",
            "max 2",
            "maximum two",
            "maximum 2",
            "<= 2",
            "0 1 or 2",
            "0 1 2",
            "zyada se zyada do",
            "zyada se zyada 2",
            "do se zyada nahi",
            "2 se zyada nahi",
            "ज़्यादा से ज़्यादा दो",
            "2 से ज्यादा नहीं",
            "2 की सीमा में",
            "two or fewer",
            "2 or fewer",
            "zero one or two",
            "zero one two",
            "up to two",
            "up to 2",
            "no more than two",
            "no more than 2",
            "within the limit of two",
            "1 <= 2",
            "limit of 2",
            "limit of two",
        ),
    )
    unclear_words = _has_any(
        norm,
        (
            "maybe",
            "not sure",
            "idk",
            "dont know",
            "don t know",
            "confused",
            "shayad",
            "pata nahi",
            "शायद",
        ),
    )
    negated = _has_any(
        norm,
        (
            "not exactly", "not always", "not at most", "not limited to",
            "not allowed", "forbidden", "must have one", "must have 1",
            "cannot have one", "can t have one", "not true", "doesn t have to",
            "nahi allowed", "allowed nahi", "निषिद्ध",
        ),
    )
    conflicting = (exactly_two and at_most_two) or negated

    if phase in ("awaiting_teach_back", "awaiting_probe"):
        assistance = "prompted" if phase == "awaiting_probe" else "independent"
        if conflicting or unclear_words:
            return EvaluationResult(
                verdict="unclear",
                reasoning="unclear",
                misconception_code=None,
                concept_id="two_child_limit",
                assistance=assistance,
                feedback_key="clarify_neutral",
                next_phase=phase,
                next_prompt_id="clarify_ambiguous",
                next_stage="initial_tree",
                end_reason=None,
                next_step=None,
                record_attempt=True,
            )
        if (starts_yes or (phase == "awaiting_probe" and not starts_no)) and exactly_two:
            return EvaluationResult(
                verdict="correct",
                reasoning="contradicted",
                misconception_code="exactly_two",
                concept_id="two_child_limit",
                assistance=assistance,
                feedback_key="exactly_two_repair",
                next_phase="awaiting_recheck",
                next_prompt_id="recheck_one_child",
                next_stage="one_child_counterexample",
                end_reason=None,
                next_step=None,
                record_attempt=True,
                mark_intervention=True,
            )
        if (starts_yes or (phase == "awaiting_probe" and not starts_no)) and at_most_two:
            return EvaluationResult(
                verdict="correct",
                reasoning="supported",
                misconception_code=None,
                concept_id="two_child_limit",
                assistance=assistance,
                feedback_key="valid_direct",
                next_phase="awaiting_transfer",
                next_prompt_id="transfer",
                next_stage="folder_transfer",
                end_reason=None,
                next_step=None,
                record_attempt=True,
            )
        if starts_yes and len(norm.split()) <= 2:
            return EvaluationResult(
                verdict="correct",
                reasoning="missing",
                misconception_code=None,
                concept_id="two_child_limit",
                assistance=assistance,
                feedback_key="missing_reason_probe",
                next_phase="awaiting_probe",
                next_prompt_id="probe_reason",
                next_stage="initial_tree",
                end_reason=None,
                next_step=None,
                record_attempt=True,
            )
        if starts_no and at_most_two:
            return EvaluationResult(
                verdict="incorrect",
                reasoning="supported",
                misconception_code=None,
                concept_id="direct_children",
                assistance=assistance,
                feedback_key="wrong_verdict_hint",
                next_phase="awaiting_probe",
                next_prompt_id="count_children_hint",
                next_stage="initial_tree",
                end_reason=None,
                next_step=None,
                record_attempt=True,
                mark_intervention=True,
            )
        return _unassessed(state)

    if phase == "awaiting_spot_flaw":
        picks_student_2 = _has_any(norm, ("student 2", "second", "dusra", "दूसरा"))
        picks_student_1 = _has_any(norm, ("student 1", "first", "pehla", "पहला"))
        if picks_student_2 and not picks_student_1:
            return EvaluationResult(
                verdict="correct",
                reasoning="supported" if at_most_two else "missing",
                misconception_code=None,
                concept_id="two_child_limit",
                assistance=base_assistance,
                feedback_key="valid_direct" if at_most_two else "missing_reason_probe",
                next_phase="awaiting_transfer" if at_most_two else "awaiting_probe",
                next_prompt_id="transfer" if at_most_two else "probe_reason",
                next_stage="folder_transfer" if at_most_two else "initial_tree",
                end_reason=None,
                next_step=None,
                record_attempt=True,
            )
        if picks_student_1 and not picks_student_2:
            return EvaluationResult(
                verdict="incorrect",
                reasoning="contradicted",
                misconception_code="exactly_two",
                concept_id="two_child_limit",
                assistance=base_assistance,
                feedback_key="exactly_two_repair",
                next_phase="awaiting_recheck",
                next_prompt_id="recheck_one_child",
                next_stage="one_child_counterexample",
                end_reason=None,
                next_step=None,
                record_attempt=True,
                mark_intervention=True,
            )
        return _unassessed(state)

    if phase == "awaiting_recheck":
        if conflicting or unclear_words or starts_no and not exactly_two:
            return EvaluationResult(
                verdict="unclear",
                reasoning="unclear",
                misconception_code=None,
                concept_id="two_child_limit",
                assistance="after_feedback",
                feedback_key="recheck_unresolved",
                next_phase="completed",
                next_prompt_id=None,
                next_stage="one_child_counterexample",
                end_reason="unresolved_after_recheck",
                next_step="Review why 0, 1, or 2 direct children all satisfy a binary tree.",
                record_attempt=True,
            )
        if at_most_two and not exactly_two and not starts_no:
            return EvaluationResult(
                verdict="correct",
                reasoning="supported",
                misconception_code=None,
                concept_id="two_child_limit",
                assistance="after_feedback",
                feedback_key="recheck_fixed",
                next_phase="awaiting_transfer",
                next_prompt_id="transfer",
                next_stage="folder_transfer",
                end_reason=None,
                next_step=None,
                record_attempt=True,
            )
        if exactly_two:
            return EvaluationResult(
                verdict="incorrect",
                reasoning="contradicted",
                misconception_code="exactly_two",
                concept_id="two_child_limit",
                assistance="after_feedback",
                feedback_key="recheck_unresolved",
                next_phase="completed",
                next_prompt_id=None,
                next_stage="one_child_counterexample",
                end_reason="unresolved_after_recheck",
                next_step="Review the difference between a binary tree and a full binary tree.",
                record_attempt=True,
            )
        return _unassessed(state)

    if phase == "awaiting_transfer":
        transfer_assisted = bool(state.get("transferAssisted"))
        transfer_assistance = "after_feedback" if transfer_assisted else "independent"
        if starts_no and _explains_transfer(norm) and not unclear_words:
            end: PracticeEndReason = (
                "completed_after_repair"
                if (intervention_shown or transfer_assisted)
                else "completed_independent"
            )
            return EvaluationResult(
                verdict="correct",
                reasoning="supported",
                misconception_code=None,
                concept_id="transfer_hierarchy",
                assistance=transfer_assistance,
                feedback_key="transfer_passed",
                next_phase="completed",
                next_prompt_id=None,
                next_stage="folder_transfer",
                end_reason=end,
                next_step=("Try a deeper valid chain to verify depth does not violate branching."),
                record_attempt=True,
            )
        if starts_yes or starts_no:
            return EvaluationResult(
                verdict="incorrect" if starts_yes else "unclear",
                reasoning="contradicted" if starts_yes else "missing",
                misconception_code=None,
                concept_id="transfer_hierarchy",
                assistance=transfer_assistance,
                feedback_key="transfer_failed",
                next_phase="completed",
                next_prompt_id=None,
                next_stage="folder_transfer",
                end_reason="unresolved_after_recheck",
                next_step="Practice counting direct outgoing edges before classifying a tree.",
                record_attempt=True,
            )
        return _unassessed(state)

    return _unassessed(state)


def _unassessed(state: dict) -> EvaluationResult:
    return EvaluationResult(
        verdict="unassessed",
        reasoning="unassessed",
        misconception_code=None,
        concept_id="two_child_limit",
        assistance="independent",
        feedback_key="unassessed_fixture",
        next_phase=state["phase"],
        next_prompt_id=state.get("activePromptId"),
        next_stage=state.get("stage"),
        end_reason=None,
        next_step=None,
        record_attempt=False,
    )


def reconcile_observation(
    state: dict, observation: RubricObservation, student_text: str
) -> tuple[EvaluationResult, str]:
    """Resolve disagreements only for complete, unambiguous claims in the bounded lesson."""
    model = observation_to_evaluation(state, observation, student_text)
    if observation.evidenceQuote not in student_text:
        return model, "model_hypothesis"
    norm = normalize_text(student_text)
    phase = state["phase"]
    # Full matches keep qualifiers, negations and additional clauses out of overrides.
    explicit = False
    if phase in ("awaiting_teach_back", "awaiting_probe"):
        explicit = bool(re.fullmatch(
            r"yes (?:because )?(?:every|each|a) (?:node|parent|internal node) "
            r"(?:(?:must have|needs) exactly|(?:has|can have) at most) (?:two|2) "
            r"(?:direct )?children", norm
        ))
    elif phase == "awaiting_recheck":
        count = len(direct_children(FLOWCHART_STAGES["one_child_counterexample"], "B"))
        explicit = count == 1 and bool(re.fullmatch(
            r"(?:yes )?b has (?:only )?(?:one|1) (?:direct )?child "
            r"(?:and |which |because )?(?:(?:one|1|it|that) )?"
            r"(?:is within (?:the )?limit of (?:two|2)|1 <= 2)", norm
        ))
    elif phase == "awaiting_transfer":
        explicit = bool(re.fullmatch(
            r"no (?:because )?projects (?:has|contains) (?:three|3) "
            r"(?:direct |immediate )?(?:children|subfolders)(?: web api docs)?", norm
        )) and _explains_transfer(norm)
    if explicit:
        checked = evaluate_binary_tree_answer(state, student_text)
        if checked.record_attempt and checked != model:
            return checked, "scripted_rubric"
    return model, "model_hypothesis"


def observation_to_evaluation(
    state: dict, observation: RubricObservation, student_text: str
) -> EvaluationResult:
    """Map a validated live RubricObservation onto the deterministic phase machine.

    Rejects fabricated quotes (not literally present in student_text) by downgrading
    to a neutral clarification with zero misconception label.
    """
    phase: PracticePhase = state["phase"]
    intervention_shown = bool(state.get("interventionShown"))
    assistance = (
        "after_feedback"
        if phase == "awaiting_recheck" or intervention_shown
        else "prompted"
        if phase == "awaiting_probe"
        else "independent"
    )
    if observation.evidenceQuote not in student_text or (
        phase == "awaiting_transfer"
        and observation.reasoning == "supported"
        and _has_any(
            normalize_text(student_text),
            ("grandchildren", "descendants", "grandchild", "levels", "depth"),
        )
        and not _explains_transfer(normalize_text(student_text))
    ):
        return EvaluationResult(
            verdict="unclear",
            reasoning="unclear",
            misconception_code=None,
            concept_id="transfer_hierarchy" if phase == "awaiting_transfer" else "two_child_limit",
            assistance=assistance,
            feedback_key="clarify_neutral",
            next_phase=phase,
            next_prompt_id={
                "awaiting_transfer": "transfer",
                "awaiting_recheck": "recheck_one_child",
            }.get(phase, "clarify_ambiguous"),
            next_stage=state.get("stage"),
            end_reason=None,
            next_step=None,
            record_attempt=True,
        )

    verdict = observation.verdict
    reasoning = observation.reasoning
    code = observation.misconceptionCode if reasoning == "contradicted" else None

    if phase in ("awaiting_teach_back", "awaiting_probe", "awaiting_spot_flaw"):
        if verdict == "unclear" or reasoning == "unclear":
            return EvaluationResult(
                verdict="unclear",
                reasoning="unclear",
                misconception_code=None,
                concept_id="two_child_limit",
                assistance=assistance,
                feedback_key="clarify_neutral",
                next_phase=phase,
                next_prompt_id="clarify_ambiguous",
                next_stage="initial_tree",
                end_reason=None,
                next_step=None,
                record_attempt=True,
            )
        if verdict == "correct" and reasoning == "supported":
            return EvaluationResult(
                verdict="correct",
                reasoning="supported",
                misconception_code=None,
                concept_id="two_child_limit",
                assistance=assistance,
                feedback_key="valid_direct",
                next_phase="awaiting_transfer",
                next_prompt_id="transfer",
                next_stage="folder_transfer",
                end_reason=None,
                next_step=None,
                record_attempt=True,
            )
        if reasoning == "contradicted" and code == "exactly_two":
            return EvaluationResult(
                verdict=verdict,
                reasoning="contradicted",
                misconception_code=code,
                concept_id="two_child_limit",
                assistance=assistance,
                feedback_key="exactly_two_repair",
                next_phase="awaiting_recheck",
                next_prompt_id="recheck_one_child",
                next_stage="one_child_counterexample",
                end_reason=None,
                next_step=None,
                record_attempt=True,
                mark_intervention=True,
            )
        if verdict == "correct" and reasoning == "missing":
            return EvaluationResult(
                verdict="correct",
                reasoning="missing",
                misconception_code=None,
                concept_id="two_child_limit",
                assistance=assistance,
                feedback_key="missing_reason_probe",
                next_phase="awaiting_probe",
                next_prompt_id="probe_reason",
                next_stage="initial_tree",
                end_reason=None,
                next_step=None,
                record_attempt=True,
            )
        return EvaluationResult(
            verdict=verdict,
            reasoning=reasoning,
            misconception_code=None,
            concept_id="direct_children",
            assistance=assistance,
            feedback_key="wrong_verdict_hint",
            next_phase="awaiting_probe",
            next_prompt_id="count_children_hint",
            next_stage="initial_tree",
            end_reason=None,
            next_step=None,
            record_attempt=True,
            mark_intervention=True,
        )

    if phase == "awaiting_recheck":
        if verdict == "correct" and reasoning == "supported":
            return EvaluationResult(
                verdict="correct",
                reasoning="supported",
                misconception_code=None,
                concept_id="two_child_limit",
                assistance="after_feedback",
                feedback_key="recheck_fixed",
                next_phase="awaiting_transfer",
                next_prompt_id="transfer",
                next_stage="folder_transfer",
                end_reason=None,
                next_step=None,
                record_attempt=True,
            )
        return EvaluationResult(
            verdict=verdict,
            reasoning=reasoning,
            misconception_code=code,
            concept_id="two_child_limit",
            assistance="after_feedback",
            feedback_key="recheck_unresolved",
            next_phase="completed",
            next_prompt_id=None,
            next_stage="one_child_counterexample",
            end_reason="unresolved_after_recheck",
            next_step="Review why 0, 1, or 2 direct children all satisfy a binary tree.",
            record_attempt=True,
        )

    if phase == "awaiting_transfer":
        transfer_assisted = bool(state.get("transferAssisted"))
        transfer_assistance = "after_feedback" if transfer_assisted else "independent"
        if verdict == "correct" and reasoning == "supported":
            end: PracticeEndReason = (
                "completed_after_repair"
                if (intervention_shown or transfer_assisted)
                else "completed_independent"
            )
            return EvaluationResult(
                verdict="correct",
                reasoning="supported",
                misconception_code=None,
                concept_id="transfer_hierarchy",
                assistance=transfer_assistance,
                feedback_key="transfer_passed",
                next_phase="completed",
                next_prompt_id=None,
                next_stage="folder_transfer",
                end_reason=end,
                next_step=("Try a deeper valid chain to verify depth does not violate branching."),
                record_attempt=True,
            )
        return EvaluationResult(
            verdict=verdict,
            reasoning=reasoning,
            misconception_code=code,
            concept_id="transfer_hierarchy",
            assistance=transfer_assistance,
            feedback_key="transfer_failed",
            next_phase="completed",
            next_prompt_id=None,
            next_stage="folder_transfer",
            end_reason="unresolved_after_recheck",
            next_step="Practice counting direct outgoing edges before classifying a tree.",
            record_attempt=True,
        )

    return _unassessed(state)


def apply_practice_transition(
    state: dict,
    result: EvaluationResult,
    *,
    attempt_id: str,
    student_message_id: str,
    check_message_id: str,
    quote: str,
    confidence: PracticeConfidence | None,
    next_check_message_id: str | None,
    source: str = "scripted_rubric",
) -> dict:
    updated = deepcopy(state)
    if result.record_attempt and len(updated["attempts"]) < MAX_ATTEMPTS:
        attempt = PracticeAttempt(
            attemptId=attempt_id,
            promptId=state.get("activePromptId") or "teach_back",
            phase=state["phase"],
            conceptId=result.concept_id,
            studentMessageId=student_message_id,
            checkMessageId=check_message_id,
            verdict=result.verdict,
            reasoning=result.reasoning,
            misconceptionCode=result.misconception_code,
            quote=quote[:500],
            confidence=confidence,
            assistance=result.assistance,
            source=source,
            sequence=len(updated["attempts"]) + 1,
        ).model_dump(exclude_unset=True)
        updated["attempts"].append(attempt)
    if result.mark_intervention:
        updated["interventionShown"] = True
    updated["phase"] = result.next_phase
    updated["activePromptId"] = result.next_prompt_id
    updated["stage"] = result.next_stage
    updated["endReason"] = result.end_reason
    updated["nextStep"] = result.next_step
    updated["checkMessageId"] = (
        None if result.next_phase in ("completed", "skipped") else next_check_message_id
    )
    return updated


def compute_concept_nodes(state: dict, language: str) -> list[dict]:
    attempts = state.get("attempts", [])

    def node_state(concept_id: str) -> tuple[str, list[str]]:
        relevant = [a for a in attempts if a["conceptId"] == concept_id]
        ids = [a["attemptId"] for a in relevant]
        if not relevant:
            return "untested", []
        last = relevant[-1]
        if last["verdict"] == "correct" and last["reasoning"] == "supported":
            return ("assisted" if last["assistance"] != "independent" else "independent"), ids
        return "needs_review", ids

    dc_state, dc_ids = node_state("direct_children")
    tc_state, tc_ids = node_state("two_child_limit")
    tr_state, tr_ids = node_state("transfer_hierarchy")
    # Never mark a prerequisite demonstrated merely because a later node was visited.
    return [
        PracticeConceptNode(
            id="direct_children",
            label=_lang_text(CONCEPT_LABELS["direct_children"], language),
            prerequisiteIds=[],
            evidenceAttemptIds=dc_ids,
            state=dc_state,
        ).model_dump(),
        PracticeConceptNode(
            id="two_child_limit",
            label=_lang_text(CONCEPT_LABELS["two_child_limit"], language),
            prerequisiteIds=["direct_children"],
            evidenceAttemptIds=tc_ids,
            state=tc_state,
        ).model_dump(),
        PracticeConceptNode(
            id="transfer_hierarchy",
            label=_lang_text(CONCEPT_LABELS["transfer_hierarchy"], language),
            prerequisiteIds=["two_child_limit"],
            evidenceAttemptIds=tr_ids,
            state=tr_state,
        ).model_dump(),
    ]


def build_receipt(state: dict) -> dict | None:
    attempts = state.get("attempts", [])
    end_reason = state.get("endReason")
    if not attempts and end_reason is None:
        return None
    initial = attempts[0] if attempts else None
    revised = next(
        (a for a in reversed(attempts[1:]) if a["conceptId"] == "two_child_limit"),
        None,
    )
    transfer = next(
        (a for a in reversed(attempts) if a["conceptId"] == "transfer_hierarchy"),
        None,
    )
    counterexample = any(a.get("misconceptionCode") == "exactly_two" for a in attempts) and (
        state.get("stage") == "one_child_counterexample"
        or any(a["phase"] == "awaiting_recheck" for a in attempts)
    )
    if end_reason == "skipped":
        label = "Skipped — incomplete"
    elif end_reason == "completed_independent":
        label = "Explained and transferred independently"
    elif end_reason == "completed_after_repair":
        if state.get("transferAssisted"):
            label = "Completed transfer with contextual help"
        elif counterexample:
            label = "Corrected after counterexample, then transferred"
        else:
            label = "Revised after feedback, then transferred"
    elif end_reason == "unresolved_after_recheck":
        label = "Needs review — reasoning still unresolved"
    elif counterexample:
        label = "In progress — counterexample shown"
    else:
        label = "In progress — reasoning not yet verified"
    return PracticeReceipt(
        initialQuote=initial["quote"] if initial else None,
        initialVerdict=initial["verdict"] if initial else None,
        initialReasoning=initial["reasoning"] if initial else None,
        initialConfidence=initial.get("confidence") if initial else None,
        interventionShown=counterexample,
        revisedQuote=revised["quote"] if revised else None,
        transferVerdict=transfer["verdict"] if transfer else None,
        transferReasoning=transfer["reasoning"] if transfer else None,
        transferAssistance=transfer["assistance"] if transfer else None,
        outcomeLabel=label,
    ).model_dump(exclude_unset=True)


def build_practice_view(state: dict, language: str, mode: str) -> dict:
    prompt_id = state.get("activePromptId")
    phase = state["phase"]
    stage_key = state.get("stage")
    flowchart = FLOWCHART_STAGES[stage_key].model_dump() if stage_key in FLOWCHART_STAGES else None
    supported: list[str] = []
    if mode == "fixture" and prompt_id and phase != "awaiting_transfer":
        if prompt_id in ("probe_reason", "clarify_ambiguous", "count_children_hint"):
            supported = SUPPORTED_EXAMPLES["teach_back"]
        else:
            supported = SUPPORTED_EXAMPLES.get(prompt_id, [])
    return PracticeView.model_validate(
        {
            "protocolVersion": "1.0",
            "practiceId": state["practiceId"],
            "lessonId": state["lessonId"],
            "phase": phase,
            "activePromptId": prompt_id,
            "checkMessageId": state.get("checkMessageId"),
            "promptText": _lang_text(PROMPTS[prompt_id], language)
            if prompt_id in PROMPTS
            else None,
            "supportedExamples": supported,
            "spotTheFlaw": SPOT_THE_FLAW_PROMPT.model_dump()
            if phase in ("awaiting_teach_back", "awaiting_spot_flaw")
            else None,
            "flowchart": flowchart,
            "attempts": state.get("attempts", []),
            "conceptNodes": compute_concept_nodes(state, language),
            "endReason": state.get("endReason"),
            "nextStep": state.get("nextStep"),
            "receipt": build_receipt(state),
        }
    ).model_dump(exclude_unset=True)


def prompt_narration(prompt_id: str | None, feedback_key: str | None, language: str) -> str:
    parts = []
    if feedback_key and feedback_key in FEEDBACK_TEXT:
        parts.append(_lang_text(FEEDBACK_TEXT[feedback_key], language))
    if prompt_id and prompt_id in PROMPTS:
        parts.append(_lang_text(PROMPTS[prompt_id], language))
    return " ".join(parts)[:600]


def prompt_check(prompt_id: str | None, language: str) -> str | None:
    if not prompt_id or prompt_id not in PROMPTS:
        return None
    return _lang_text(PROMPTS[prompt_id], language)[:200]
