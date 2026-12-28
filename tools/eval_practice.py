"""Evaluate the scripted binary_tree_v1 Reasoning Check rubric on 24 labeled cases.

Measures deterministic fixture-rubric reliability across English, Hindi, and Hinglish.
Does NOT call live LLMs or claim real student learning outcomes.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

API_DIR = Path(__file__).resolve().parents[1] / "apps" / "api"
sys.path.insert(0, str(API_DIR))

from app.services.practice import evaluate_binary_tree_answer  # noqa: E402

# (id, language, phase, text, expected_verdict, expected_reasoning, expected_misconception)
CASES: list[tuple[str, str, str, str, str, str, str | None]] = [
    # English (8)
    (
        "en-1",
        "en",
        "awaiting_teach_back",
        "Yes, no node has more than two children.",
        "correct",
        "supported",
        None,
    ),
    (
        "en-2",
        "en",
        "awaiting_teach_back",
        "Yes, because every parent must have exactly two children.",
        "correct",
        "contradicted",
        "exactly_two",
    ),
    ("en-3", "en", "awaiting_teach_back", "Yes", "correct", "missing", None),
    (
        "en-4",
        "en",
        "awaiting_teach_back",
        "Maybe, I am not sure if one or two children are needed.",
        "unclear",
        "unclear",
        None,
    ),
    (
        "en-5",
        "en",
        "awaiting_teach_back",
        "No, even though no node has more than two children.",
        "incorrect",
        "supported",
        None,
    ),
    (
        "en-6",
        "en",
        "awaiting_recheck",
        "B has one child and one is within the limit of two.",
        "correct",
        "supported",
        None,
    ),
    (
        "en-7",
        "en",
        "awaiting_recheck",
        "No, every parent still must have exactly two children.",
        "incorrect",
        "contradicted",
        "exactly_two",
    ),
    (
        "en-8",
        "en",
        "awaiting_transfer",
        "No, Projects has 3 direct children (Web, API, Docs).",
        "correct",
        "supported",
        None,
    ),
    # Hinglish (8)
    (
        "hg-1",
        "hinglish",
        "awaiting_teach_back",
        "Haan, zyada se zyada do children allowed hain.",
        "correct",
        "supported",
        None,
    ),
    (
        "hg-2",
        "hinglish",
        "awaiting_teach_back",
        "Haan, har parent ke exactly do bachche hone chahiye.",
        "correct",
        "contradicted",
        "exactly_two",
    ),
    ("hg-3", "hinglish", "awaiting_teach_back", "Haan", "correct", "missing", None),
    (
        "hg-4",
        "hinglish",
        "awaiting_teach_back",
        "Shayad, mujhe pata nahi ki exact 2 chahiye ya max 2.",
        "unclear",
        "unclear",
        None,
    ),
    (
        "hg-5",
        "hinglish",
        "awaiting_teach_back",
        "Haan, har node ke exactly 2 ya at most 2 children ho sakte hain.",
        "unclear",
        "unclear",
        None,
    ),
    (
        "hg-6",
        "hinglish",
        "awaiting_recheck",
        "B ke paas ek child hai aur 1 <= 2 valid hai.",
        "correct",
        "supported",
        None,
    ),
    (
        "hg-7",
        "hinglish",
        "awaiting_transfer",
        "Nahi, Projects ke 3 direct children hain, limit 2 hai.",
        "correct",
        "supported",
        None,
    ),
    (
        "hg-8",
        "hinglish",
        "awaiting_transfer",
        "Haan, ye binary tree lag raha hai.",
        "incorrect",
        "contradicted",
        None,
    ),
    # Hindi (8)
    (
        "hi-1",
        "hi",
        "awaiting_teach_back",
        "हाँ, ज़्यादा से ज़्यादा दो children हो सकते हैं।",
        "correct",
        "supported",
        None,
    ),
    (
        "hi-2",
        "hi",
        "awaiting_teach_back",
        "हाँ, हर parent के केवल दो बच्चे होने चाहिए।",
        "correct",
        "contradicted",
        "exactly_two",
    ),
    ("hi-3", "hi", "awaiting_teach_back", "हाँ", "correct", "missing", None),
    (
        "hi-4",
        "hi",
        "awaiting_teach_back",
        "शायद, मुझे साफ़ नहीं है।",
        "unclear",
        "unclear",
        None,
    ),
    (
        "hi-5",
        "hi",
        "awaiting_recheck",
        "B का एक child है और यह 2 की सीमा में है।",
        "correct",
        "supported",
        None,
    ),
    (
        "hi-6",
        "hi",
        "awaiting_transfer",
        "नहीं, Projects के तीन direct children हैं।",
        "correct",
        "supported",
        None,
    ),
    (
        "hi-7",
        "hi",
        "awaiting_transfer",
        "नहीं, कुछ folder में ज़्यादा बच्चे हैं।",
        "unclear",
        "missing",
        None,
    ),
    (
        "hi-8",
        "hi",
        "awaiting_teach_back",
        "मुझे पेड़ों के बारे में फल पसंद हैं।",
        "unassessed",
        "unassessed",
        None,
    ),
]


def main() -> None:
    per_lang: dict[str, dict[str, int]] = {}
    failures = []
    false_misconceptions_on_ambiguous = 0
    ambiguous_total = 0

    for cid, lang, phase, text, exp_v, exp_r, exp_m in CASES:
        bucket = per_lang.setdefault(lang, {"passed": 0, "total": 0})
        bucket["total"] += 1
        state = {"phase": phase, "activePromptId": "eval", "stage": "initial_tree"}
        res = evaluate_binary_tree_answer(state, text)
        if exp_v == "unclear":
            ambiguous_total += 1
            if res.misconception_code is not None:
                false_misconceptions_on_ambiguous += 1
        ok = (
            res.verdict == exp_v
            and res.reasoning == exp_r
            and res.misconception_code == exp_m
        )
        if ok:
            bucket["passed"] += 1
        else:
            failures.append(
                {
                    "id": cid,
                    "expected": [exp_v, exp_r, exp_m],
                    "actual": [res.verdict, res.reasoning, res.misconception_code],
                }
            )

    summary = {
        "total": len(CASES),
        "passed": len(CASES) - len(failures),
        "perLanguage": per_lang,
        "ambiguousTotal": ambiguous_total,
        "falseMisconceptionsOnAmbiguous": false_misconceptions_on_ambiguous,
        "failures": failures,
    }
    print(json.dumps(summary, indent=2, ensure_ascii=False))
    if failures or false_misconceptions_on_ambiguous > 0:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
