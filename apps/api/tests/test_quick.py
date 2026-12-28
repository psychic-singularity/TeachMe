"""Tests for direct /api/v1/chat and /api/v1/flowchart endpoints."""

import json

from fastapi.testclient import TestClient

from app.api import quick
from app.config import Settings
from app.main import create_app


def test_fixture_chat_and_flowchart():
    with TestClient(create_app(Settings(_env_file=None, app_mode="fixture"))) as client:
        chat = client.post(
            "/api/v1/chat",
            json={"message": "Explain binary tree", "language": "hinglish"},
        )
        assert chat.status_code == 200, chat.text
        data = chat.json()
        assert data["mode"] == "fixture"
        assert "0, 1, ya 2" in data["reply"]

        fc = client.post(
            "/api/v1/flowchart",
            json={"topic": "Classification of living beings", "language": "en"},
        )
        assert fc.status_code == 200, fc.text
        nodes = fc.json()["flowchart"]["nodes"]
        assert any(n["id"] == "domain" for n in nodes)
        assert any(n["id"] == "species" for n in nodes)


def test_live_chat_and_flowchart_with_mock_provider(monkeypatch):
    def fake_call(settings, payload):
        if "response_format" in payload:
            return (
                "```json\n"
                + json.dumps(
                    {
                        "direction": "TB",
                        "nodes": [
                            {"id": "n1", "label": "Start", "kind": "start_end", "state": "focus"},
                            {"id": "n2", "label": "Rule", "kind": "decision", "state": "valid"},
                        ],
                        "edges": [
                            {"id": "e1", "source": "n1", "target": "n2", "label": "next"},
                        ],
                        "caption": "Simple flow.",
                    }
                )
                + "\n```",
                "FreeAI",
            )
        return "Plain concise answer without visualActions.", "FreeAI"

    monkeypatch.setattr(quick, "_call_openai_compat", fake_call)
    settings = Settings(
        _env_file=None,
        app_mode="live",
        teaching_provider="freeai",
        freeai_api_key="mock-key",
    )
    with TestClient(create_app(settings)) as client:
        chat = client.post(
            "/api/v1/chat",
            json={"message": "Explain osmosis", "language": "en"},
        )
        assert chat.status_code == 200, chat.text
        assert chat.json()["reply"] == "Plain concise answer without visualActions."
        assert chat.json()["provider"] == "FreeAI"

        fc = client.post(
            "/api/v1/flowchart",
            json={"topic": "Osmosis", "context": "Water moves across membrane."},
        )
        assert fc.status_code == 200, fc.text
        assert len(fc.json()["flowchart"]["nodes"]) == 2
        assert fc.json()["provider"] == "FreeAI"


def _uuid():
    from uuid import uuid4

    return str(uuid4())


def _deliver_all(client, sid, turn):
    last = None
    for seg in turn["segments"]:
        rev = client.get(f"/api/v1/sessions/{sid}").json()["boardRevision"]
        res = client.post(
            f"/api/v1/sessions/{sid}/text-delivery",
            json={
                "requestId": _uuid(),
                "baseRevision": rev,
                "turnId": turn["turnId"],
                "epoch": turn["epoch"],
                "segmentIndex": seg["index"],
            },
        )
        assert res.status_code == 200, res.text
        last = res.json()
    return last


def test_grounded_node_context_derives_parent_and_children_from_server_state():
    with TestClient(create_app(Settings(_env_file=None, app_mode="fixture"))) as client:
        s = client.post(
            "/api/v1/sessions",
            json={"requestId": _uuid(), "language": "en", "practiceId": "binary_tree_v1"},
        ).json()
        # Trigger one-child counterexample (A -> B, C; B -> D).
        t1 = client.post(
            f"/api/v1/sessions/{s['id']}/turns",
            json={
                "requestId": _uuid(),
                "baseRevision": s["boardRevision"],
                "question": "Yes, because every parent must have exactly two children.",
                "responseToMessageId": s["pendingCheckId"],
                "intent": "answer",
            },
        ).json()
        after = _deliver_all(client, s["id"], t1)
        assert after["practice"]["phase"] == "awaiting_recheck"

        # Send a deliberately spoofed client graph; server must derive B's real parent/children.
        spoofed_fc = {
            "direction": "TB",
            "nodes": [
                {"id": "B", "label": "Fake B", "kind": "step", "state": "default"},
                {"id": "X", "label": "Fake X", "kind": "step", "state": "default"},
            ],
            "edges": [{"id": "efake", "source": "B", "target": "X"}],
        }
        chat = client.post(
            "/api/v1/chat",
            json={
                "message": "Why is B still valid?",
                "language": "en",
                "sessionId": s["id"],
                "diagramContext": {
                    "topic": "Wrong topic",
                    "selectedNodeId": "B",
                    "flowchart": spoofed_fc,
                },
            },
        )
        assert chat.status_code == 200, chat.text
        data = chat.json()
        assert data["diagramContext"] == {
            "topic": "Binary trees",
            "selectedNode": "B",
            "selectedNodeLabel": "B (1 child)",
            "parent": "A",
            "directChildren": ["D"],
            "currentConcept": "Maximum two children",
        }
        assert (
            data["reply"] == "B has one direct child, D. A binary tree allows up to two children, "
            "so B satisfies the rule."
        )
        assert data["transferAssistedMarked"] is False


def test_unknown_selected_node_is_rejected():
    with TestClient(create_app(Settings(_env_file=None, app_mode="fixture"))) as client:
        res = client.post(
            "/api/v1/chat",
            json={
                "message": "Explain this node",
                "language": "en",
                "diagramContext": {
                    "topic": "Sample",
                    "selectedNodeId": "MISSING",
                    "flowchart": {
                        "direction": "TB",
                        "nodes": [
                            {"id": "A", "label": "A", "kind": "start_end", "state": "default"}
                        ],
                        "edges": [],
                    },
                },
            },
        )
        assert res.status_code == 422
        assert res.json()["error"]["code"] == "unknown_node"


def test_contextual_help_during_transfer_prevents_independent_credit():
    with TestClient(create_app(Settings(_env_file=None, app_mode="fixture"))) as client:
        s = client.post(
            "/api/v1/sessions",
            json={"requestId": _uuid(), "language": "en", "practiceId": "binary_tree_v1"},
        ).json()
        # Pass initial question independently -> moves straight to awaiting_transfer.
        t1 = client.post(
            f"/api/v1/sessions/{s['id']}/turns",
            json={
                "requestId": _uuid(),
                "baseRevision": s["boardRevision"],
                "question": "Yes, no node has more than two children.",
                "responseToMessageId": s["pendingCheckId"],
                "intent": "answer",
            },
        ).json()
        mid = _deliver_all(client, s["id"], t1)
        assert mid["practice"]["phase"] == "awaiting_transfer"
        assert mid["practice"]["receipt"]["interventionShown"] is False

        # Ask contextual doubt about Projects during independent transfer challenge.
        help_res = client.post(
            "/api/v1/chat",
            json={
                "message": "Why might Projects violate the rule?",
                "language": "en",
                "sessionId": s["id"],
                "diagramContext": {
                    "topic": "Binary trees",
                    "selectedNodeId": "Projects",
                },
            },
        )
        assert help_res.status_code == 200, help_res.text
        help_data = help_res.json()
        assert help_data["transferAssistedMarked"] is True
        assert help_data["diagramContext"]["directChildren"] == ["Web", "API", "Docs"]
        assert "exceeds the binary tree limit of two" in help_data["reply"]

        # Submit the correct transfer answer afterward -> must NOT be labeled independent.
        t2 = client.post(
            f"/api/v1/sessions/{s['id']}/turns",
            json={
                "requestId": _uuid(),
                "baseRevision": mid["boardRevision"],
                "question": "No, Projects has 3 direct children (Web, API, Docs).",
                "responseToMessageId": mid["pendingCheckId"],
                "intent": "answer",
            },
        ).json()
        done = _deliver_all(client, s["id"], t2)
        transfer_attempt = done["practice"]["attempts"][-1]
        assert transfer_attempt["conceptId"] == "transfer_hierarchy"
        assert transfer_attempt["assistance"] == "after_feedback"
        assert done["practice"]["endReason"] == "completed_after_repair"
        assert (
            done["practice"]["receipt"]["outcomeLabel"] == "Completed transfer with contextual help"
        )


def test_live_chat_receives_server_derived_graph_context(monkeypatch):
    seen_payloads = []

    def fake_call(settings, payload):
        seen_payloads.append(payload)
        return (
            "B has one direct child, D. A binary tree allows up to two children, "
            "so B satisfies the rule.",
            "FreeAI",
        )

    monkeypatch.setattr(quick, "_call_openai_compat", fake_call)
    settings = Settings(
        _env_file=None,
        app_mode="live",
        teaching_provider="freeai",
        freeai_api_key="mock-key",
    )
    with TestClient(create_app(settings)) as client:
        res = client.post(
            "/api/v1/chat",
            json={
                "message": "Why is B still valid?",
                "language": "en",
                "diagramContext": {
                    "topic": "Binary trees",
                    "currentConcept": "Maximum two children",
                    "selectedNodeId": "B",
                    "flowchart": {
                        "direction": "TB",
                        "nodes": [
                            {"id": "A", "label": "A", "kind": "start_end", "state": "default"},
                            {"id": "B", "label": "B", "kind": "decision", "state": "focus"},
                            {"id": "D", "label": "D", "kind": "step", "state": "added"},
                        ],
                        "edges": [
                            {"id": "e1", "source": "A", "target": "B"},
                            {"id": "e2", "source": "B", "target": "D"},
                        ],
                    },
                },
            },
        )
        assert res.status_code == 200, res.text
        system_msg = seen_payloads[0]["messages"][0]["content"]
        assert '"topic": "Binary trees"' in system_msg
        assert '"selectedNode": "B"' in system_msg
        assert '"parent": "A"' in system_msg
        assert '"directChildren": ["D"]' in system_msg
        assert '"currentConcept": "Maximum two children"' in system_msg


def test_fixture_topic_quiz_uses_active_topic_and_omits_answer_key():
    quick._QUIZ_STORE.clear()
    with TestClient(create_app(Settings(_env_file=None, app_mode="fixture"))) as client:
        q_res = client.post(
            "/api/v1/quiz",
            json={"topic": "Classification of living beings", "language": "en"},
        )
        assert q_res.status_code == 200, q_res.text
        q = q_res.json()
        assert q["topic"] == "Classification of living beings"
        assert "whale" in q["prompt"].casefold()
        assert "binary tree" not in q["prompt"].casefold()
        assert "validOptionId" not in q
        assert q["flowchart"] is not None
        assert len(q["options"]) == 2

        # Student 2 + reason -> correct / supported
        ok = client.post(
            "/api/v1/quiz/evaluate",
            json={
                "quizId": q["quizId"],
                "answer": "Student 2, because classification uses shared traits like lungs.",
                "confidence": "sure",
                "language": "en",
            },
        )
        assert ok.status_code == 200, ok.text
        ok_data = ok.json()
        assert ok_data["verdict"] == "correct"
        assert ok_data["reasoning"] == "supported"
        assert ok_data["source"] == "scripted_rubric"
        assert ok_data["misconceptionNote"] is None

        # Student 2 without reason -> correct / missing
        missing = client.post(
            "/api/v1/quiz/evaluate",
            json={"quizId": q["quizId"], "answer": "Student 2", "language": "en"},
        ).json()
        assert missing["verdict"] == "correct"
        assert missing["reasoning"] == "missing"

        # Student 1 -> incorrect / contradicted with misconceptionNote
        wrong = client.post(
            "/api/v1/quiz/evaluate",
            json={
                "quizId": q["quizId"],
                "answer": "Student 1 because it is huge.",
                "language": "en",
            },
        ).json()
        assert wrong["verdict"] == "incorrect"
        assert wrong["reasoning"] == "contradicted"
        assert wrong["misconceptionNote"]

        # Ambiguous answer -> unclear, zero misconception note
        amb = client.post(
            "/api/v1/quiz/evaluate",
            json={"quizId": q["quizId"], "answer": "I am not sure maybe both", "language": "en"},
        ).json()
        assert amb["verdict"] == "unclear"
        assert amb["reasoning"] == "unclear"
        assert amb["misconceptionNote"] is None


def test_fixture_topic_quiz_generic_fallback_and_missing_id():
    quick._QUIZ_STORE.clear()
    with TestClient(create_app(Settings(_env_file=None, app_mode="fixture"))) as client:
        q = client.post(
            "/api/v1/quiz",
            json={"topic": "Photosynthesis light reactions", "language": "en"},
        ).json()
        assert "Photosynthesis light reactions" in q["prompt"]
        assert "binary tree" not in q["prompt"].casefold()

        bad = client.post(
            "/api/v1/quiz/evaluate",
            json={"quizId": "does-not-exist", "answer": "Student 2 because rule"},
        )
        assert bad.status_code == 404
        assert bad.json()["error"]["code"] == "quiz_missing"


def test_live_topic_quiz_and_evidence_quote_guard(monkeypatch):
    quick._QUIZ_STORE.clear()
    calls = {"n": 0}

    def fake_call(settings, payload):
        calls["n"] += 1
        if calls["n"] == 1:
            return (
                json.dumps(
                    {
                        "misconceptionRule": "All white objects float.",
                        "validRule": "An object floats if it is less dense than water.",
                        "nextStep": "Compare oil and water using density.",
                        "category": "Objects that float in fresh water",
                        "cases": [
                            {"outcome": True, "change": "White ice", "why": "Less dense."},
                            {"outcome": True, "change": "Cork", "why": "Low density."},
                            {"outcome": False, "change": "White marble", "why": "Denser."},
                        ],
                    }
                ),
                "FreeAI",
            )
        if calls["n"] == 2:
            puzzle = json.loads(payload["messages"][1]["content"])
            assert set(puzzle) == {"topic", "options", "changes"}
            assert all(set(opt) == {"id", "studentLabel", "explanation"}
                       for opt in puzzle["options"])
            valid = next(o["id"] for o in puzzle["options"] if "less dense" in o["explanation"])
            other = "student_2" if valid == "student_1" else "student_1"
            return json.dumps({
                "question": "Will this float in fresh water?", "validOptionId": valid,
                "cases": [
                    {"change": item, valid: item != "White marble",
                     other: item.startswith("White")}
                    for item in reversed(puzzle["changes"])
                ],
                "problem": None,
            }), "FreeAI"
        grading = json.loads(payload["messages"][1]["content"])
        assert not {"validOptionId", "options", "selectionVerdict"} & grading.keys()
        assert "Student" not in grading["studentAnswer"]
        if calls["n"] == 4:
            return json.dumps(dict(trace="Density checked", correct=True)), "FreeAI"
        if calls["n"] == 3:
            # Valid verbatim quote inside student answer
            return (
                json.dumps(
                    {
                        "verdict": "correct",
                        "reasoning": "supported",
                        "evidenceQuote": "less dense",
                        "feedback": "Right — buoyancy depends on density.",
                        "misconceptionNote": None,
                    }
                ),
                "FreeAI",
            )
        if grading["studentAnswer"] == "everything pale floats.":
            return json.dumps({
                "reasoning": "contradicted",
                "evidenceQuote": "everything pale floats",
                "challengeInput": "White marble",
                "feedback": "Made-up example",
                "misconceptionNote": "An invented claim",
            }), "FreeAI"
        # Fabricated quote NOT present in student answer -> must downgrade to unclear
        return (
            json.dumps(
                {
                    "verdict": "incorrect",
                    "reasoning": "contradicted",
                    "evidenceQuote": "fabricated quote not said",
                    "feedback": "Wrong!",
                    "misconceptionNote": "Should be suppressed.",
                }
            ),
            "FreeAI",
        )

    monkeypatch.setattr(quick, "_call_openai_compat", fake_call)
    settings = Settings(
        _env_file=None,
        app_mode="live",
        teaching_provider="freeai",
        freeai_api_key="mock-key",
    )
    with TestClient(create_app(settings)) as client:
        q = client.post(
            "/api/v1/quiz",
            json={"topic": "Why ice floats", "language": "en"},
        )
        assert q.status_code == 200, q.text
        qid = q.json()["quizId"]
        label = next(opt["studentLabel"] for opt in q.json()["options"]
                     if "less dense" in opt["explanation"])
        assert "validOptionId" not in q.json()
        assert q.json()["experiment"]["question"] == "Will this float in fresh water?"
        assert "White ice" in q.json()["prompt"]
        assert set(q.json()["experiment"]["changes"]) == {"Cork", "White marble"}
        for option in q.json()["options"]:
            for claim in q.json()["options"]:
                answer = f"{option['studentLabel']} because {claim['explanation']}"
                grade = client.post("/api/v1/quiz/evaluate", json={
                    "quizId": qid, "answer": answer,
                }).json()
                assert grade["source"] == "scripted_rubric"
                correct = option["studentLabel"] == label
                supported = claim["studentLabel"] == label
                assert grade["verdict"] == ("correct" if correct else "incorrect")
                assert grade["reasoning"] == ("supported" if supported else "contradicted")
                assert bool(grade["misconceptionNote"]) != supported
        assert calls["n"] == 2

        ev_ok = client.post(
            "/api/v1/quiz/evaluate",
            json={
                "quizId": qid,
                "answer": f"{label} because ice is less dense than liquid water.",
                "language": "en",
            },
        )
        assert ev_ok.status_code == 200, ev_ok.text
        assert ev_ok.json()["verdict"] == "correct"
        assert ev_ok.json()["source"] == "model_hypothesis"

        contradicted = client.post("/api/v1/quiz/evaluate", json={
            "quizId": qid, "answer": f"{label} because everything pale floats.",
        }).json()
        assert contradicted["verdict"] == "correct"
        assert contradicted["reasoning"] == "contradicted"
        assert contradicted["misconceptionNote"] == "everything pale floats"
        assert "White marble" in contradicted["feedback"]
        assert "Made-up" not in contradicted["feedback"]

        ev_bad_quote = client.post(
            "/api/v1/quiz/evaluate",
            json={
                "quizId": qid,
                "answer": "Student 2 because of density.",
                "language": "en",
            },
        )
        assert ev_bad_quote.status_code == 200, ev_bad_quote.text
        data = ev_bad_quote.json()
        assert data["verdict"] == "unclear"
        assert data["reasoning"] == "unclear"
        assert data["misconceptionNote"] is None


def test_flowchart_quality_rejects_incomplete_paths_and_ambiguous_decisions():
    import pytest

    def check(nodes, edges, topic="Compare values"):
        chart = quick.FlowchartSpec.model_validate({
            "nodes": [
                {"id": key, "label": text, "kind": "decision" if "?" in text else "step"}
                for key, text in nodes.items()
            ],
            "edges": [
                {"id": f"e{i}", "source": a, "target": b, "label": label}
                for i, (a, b, label) in enumerate(edges)
            ],
        })
        return quick._check_generated_chart(chart, topic)

    nodes = {"q": "Is A larger?", "yes": "Set max = A", "out": "Output max"}
    branches = [("q", "yes", "Yes"), ("q", "out", "No")]
    with pytest.raises(ValueError, match="Connect update"):
        check(nodes, branches)
    complete = [*branches, ("yes", "out", None)]
    with pytest.raises(ValueError, match="distinct"):
        check(nodes, [branches[0], ("q", "out", "YES"), complete[-1]])
    with pytest.raises(ValueError, match="substantive"):
        check({**nodes, "x": "Hidden operation"}, complete)
    result = check({**nodes, "end": "End"}, complete)
    assert [n.id for n in result.nodes] == list(nodes)
    stages = {"a": "Evaporation", "b": "Condensation", "c": "Rain and collection"}
    chain = [("a", "b", None), ("b", "c", None)]
    with pytest.raises(ValueError, match="cycle"):
        check(stages, chain, "Water cycle")
    assert len(check(stages, [*chain, ("c", "a", None)], "Water cycle").edges) == 3


def test_prompt_scopes_algorithm_guidance_to_the_requested_topic(monkeypatch):
    prompts = []

    def fake_call(settings, payload):
        prompts.append(payload["messages"][0]["content"])
        return json.dumps({
            "nodes": [{"id": "a", "label": "Input"}, {"id": "b", "label": "Output"}],
            "edges": [{"id": "ab", "source": "a", "target": "b"}],
        }), "FreeAI"

    monkeypatch.setattr(quick, "_call_openai_compat", fake_call)
    settings = Settings(_env_file=None, app_mode="live", teaching_provider="freeai")
    with TestClient(create_app(settings)) as client:
        for topic in ("Binary search", "Binary search tree", "HTTP request", "Largest of three"):
            assert client.post("/api/v1/flowchart", json={"topic": topic}).status_code == 200
    assert "low=mid+1" in prompts[0]
    assert "low=mid+1" not in prompts[1]
    assert "DNS before TCP" in prompts[2]
    assert "For maximum" in prompts[3]
    assert "For maximum" not in prompts[0]


def test_factorial_flowchart_handles_student_wording_without_model(monkeypatch):
    from app.services.topic_lab import standard_factorial

    def unexpected(*args):
        raise AssertionError("Built-in chart should not call the provider")

    monkeypatch.setattr(quick, "_call_openai_compat", unexpected)
    assert not standard_factorial("recursive factorial")
    assert not standard_factorial("calculate n! / (n-k)!")
    with TestClient(create_app(Settings(_env_file=None, app_mode="live"))) as client:
        for topic in ("how to calculate n!", "N!", "Factorial of a number", "calculate n !?"):
            r = client.post("/api/v1/flowchart", json={"topic": topic})
            assert r.status_code == 200
            assert r.json()["mode"] == "algorithm"
            chart = quick.FlowchartSpec.model_validate(r.json()["flowchart"])
            assert quick.direct_children(chart, "test") == ["update", "answer"]
            assert quick.direct_children(chart, "update") == ["test"]


def test_predictions_hide_results_and_are_bound_to_quiz():
    with TestClient(create_app(Settings(_env_file=None, app_mode="fixture"))) as client:
        for topic, answers in [
            ("how to calculate n!", [True, False, False, False]),
            ("binary search", [True, False, True]),
            ("HTTP", [True, False, True]),
        ]:
            q = client.post("/api/v1/quiz", json={"topic": topic}).json()
            assert set(q["experiment"]) == {"question", "changes"}
            assert len(q["experiment"]["changes"]) == len(answers)
            for i, answer in enumerate(answers):
                payload = {"quizId": q["quizId"], "index": i, "prediction": not answer}
                result = client.post("/api/v1/quiz/predict", json=payload).json()
                assert result["outcome"] is answer and not result["correct"] and result["why"]
            for index in [-1, 4, 9]:
                invalid = {**payload, "index": index}
                assert client.post("/api/v1/quiz/predict", json=invalid).status_code == 422
            missing = {**payload, "quizId": "expired"}
            assert client.post("/api/v1/quiz/predict", json=missing).status_code == 404


def test_model_cases_must_be_contrasting_and_answerable():
    import pytest
    from pydantic import ValidationError

    from app.services.topic_lab import Experiment

    a = dict(change="A", outcome=True, why="A is valid.")
    b = dict(change="B", outcome=False, why="B fails.")
    for cases in [[a, a], [a, {**b, "outcome": True}], [a, {**b, "outcome": "false"}]]:
        with pytest.raises(ValidationError):
            Experiment(question="Will this work?", cases=cases)
    with pytest.raises(ValidationError):
        Experiment(question="Does current increase, decrease, or stay the same?", cases=[a, b])


def test_fixture_does_not_reward_unrelated_long_explanations():
    with TestClient(create_app(Settings(_env_file=None, app_mode="fixture"))) as client:
        q = client.post("/api/v1/quiz", json={"topic": "n!"}).json()
        for answer, reasoning in [
            ("Student 2", "missing"),
            ("Student 2 because I like Mondays a lot", "missing"),
            ("Student 1 because factorial means addition", "contradicted"),
            ("Student 2 because the product from 1 to 4 is 24", "supported"),
        ]:
            result = client.post("/api/v1/quiz/evaluate", json={
                "quizId": q["quizId"], "answer": answer,
            }).json()
            assert result["reasoning"] == reasoning


def test_prediction_reference_cases_and_single_timeout_recovery(monkeypatch):
    calls = []

    def transient(settings, payload):
        calls.append(payload)
        if len(calls) == 1:
            raise quick.SessionError(504, "provider_timeout", "delayed")
        if len(calls) == 3:
            return json.dumps(dict(trace="Units checked", correct=True)), "FreeAI"
        return json.dumps(dict(
            verdict="correct", reasoning="supported", evidenceQuote="divide",
            feedback="Use voltage divided by resistance.", misconceptionNote=None,
        )), "FreeAI"

    monkeypatch.setattr(quick, "_call_openai_compat", transient)
    with TestClient(create_app(Settings(_env_file=None, app_mode="live"))) as client:
        quiz = {"quizId": quick._store_quiz({
            "mode": "live", "topic": "Resistance", "validOptionId": "student_1",
            "options": [], "validRule": "Divide", "misconceptionRule": "Multiply",
            "prompt": "Which rule?", "nextStep": "Try again",
            "experiment": quick.demo_experiment("HTTP"),
        })}
        assert not calls
        grade = client.post("/api/v1/quiz/evaluate", json={
            "quizId": quiz["quizId"], "answer": "We divide voltage by resistance.",
        })
        assert grade.json()["reasoning"] == "supported"
        assert len(calls) == 3


def test_quiz_timeout_stops_after_second_attempt(monkeypatch):
    calls = []

    def timeout(settings, payload):
        calls.append(1)
        raise quick.SessionError(504, "provider_timeout", "delayed")

    monkeypatch.setattr(quick, "_call_openai_compat", timeout)
    with TestClient(create_app(Settings(_env_file=None, app_mode="live"))) as client:
        response = client.post("/api/v1/quiz", json={"topic": "Photosynthesis"})
        assert response.status_code == 504
        assert len(calls) == 2


def test_live_topics_never_bypass_provider(monkeypatch):
    def unavailable(settings, payload):
        raise quick.SessionError(503, "offline", "offline")

    monkeypatch.setattr(quick, "_call_openai_compat", unavailable)
    with TestClient(create_app(Settings(_env_file=None, app_mode="live"))) as client:
        for topic in ("Equivalent fractions", "Price ceilings", "n!", "Binary search"):
            assert client.post("/api/v1/quiz", json={"topic": topic}).status_code == 503


def test_only_verified_solutions_are_published(monkeypatch):
    for failure in (
        "ambiguous", "wrong_key", "wrong_outcome", "no_contrast", "no_agreement", "repair",
        "general", "fixed", "slow",
    ):
        monkeypatch.setattr(quick, "_QUIZ_STORE", {})
        calls = []

        def generate(settings, payload, fault=failure, calls=calls):
            calls.append(payload)
            if len(calls) == 3 and fault in {"no_contrast", "repair"}:
                assert "counterexamples" in payload["messages"][0]["content"]
                return json.dumps({"cases": [
                    {"change": "BUG", "outcome": False, "why": "Starts with B."},
                ]}), "FreeAI"
            if len(calls) % 2:
                return json.dumps({
                    "category": "Codes starting with a vowel",
                    "validRule": "Read the first letter.",
                    "misconceptionRule": "Any vowel anywhere counts.",
                    "cases": [
                        {"change": item, "outcome": item != "BAT", "why": f"Check {item[0]}."}
                        for item in ["ACE", "ICE", "BAT"]
                    ],
                    "nextStep": "Try ELM.",
                }), "FreeAI"
            puzzle = json.loads(payload["messages"][1]["content"])
            key = next(opt["id"] for opt in puzzle["options"]
                       if opt["explanation"].startswith("Read"))
            other = "student_1" if key == "student_2" else "student_2"
            same = fault in {"no_contrast", "slow"} or (fault == "repair" and len(calls) == 2)
            return json.dumps({
                "question": {
                    "general": "Does this rule always work?",
                    "fixed": "Does ACE begin with a vowel?",
                }.get(fault, "Does this code begin with a vowel?"),
                "validOptionId": None if fault == "wrong_key" else key,
                "problem": "Ambiguous" if fault == "ambiguous" else None,
                "cases": [
                    {"change": item, key: (item[0] != "B") != (fault == "wrong_outcome"),
                     other: item[0] != "B" if same
                     else item == "BAT" if fault == "no_agreement" else True}
                    for item in puzzle["changes"]
                ],
            }), "FreeAI"

        monkeypatch.setattr(quick, "_call_openai_compat", generate)
        monkeypatch.setattr(quick, "_QUIZ_BUDGET", 6 if failure == "slow" else 50)
        with TestClient(create_app(Settings(_env_file=None, app_mode="live"))) as client:
            result = client.post("/api/v1/quiz", json={"topic": "Word game"})
            assert len(calls) == (2 if failure in {"slow", "no_agreement"} else 4)
            if failure in {"no_contrast", "slow", "no_agreement"}:
                assert result.status_code == 200
                assert "every example here must qualify" in result.text
                assert "Any vowel anywhere counts" not in result.text
                assert "BUG" not in result.text
                assert "BAT" in result.json()["experiment"]["changes"]
            elif failure == "repair":
                assert result.status_code == 200
                assert "BUG" in result.json()["experiment"]["changes"]
            else:
                assert result.status_code == 502, failure
                assert result.json()["error"]["code"] == "invalid_quiz"
                assert "Could not verify both examples (" in result.json()["error"]["message"]
                assert not quick._QUIZ_STORE


def test_quiz_deadline_includes_all_attempts(monkeypatch):
    def fail_if_called(*args):
        raise AssertionError("No time left for a request")

    monkeypatch.setattr(quick, "_call_openai_compat", fail_if_called)
    monkeypatch.setattr(quick, "_QUIZ_BUDGET", 0)
    with TestClient(create_app(Settings(_env_file=None, app_mode="live"))) as client:
        assert client.post("/api/v1/quiz", json={"topic": "Refraction"}).status_code == 504


def test_solver_retries_without_regenerating_and_drops_conflicting_inputs(monkeypatch):
    calls = []

    def solve(settings, payload):
        calls.append(payload)
        if len(calls) == 1:
            return json.dumps({
                "category": "pairs with equal entries",
                "validRule": "The two values must match.",
                "misconceptionRule": "The two values just need the same sign.",
                "cases": [
                    {"change": "2, 2", "outcome": "true", "why": "Both are two."},
                    {"change": "2, 3", "outcome": "false", "why": "Two differs from three."},
                    {"change": "1, 2", "outcome": True, "why": "Incorrect result."},
                ],
                "nextStep": "Try negative numbers.",
            }), "FreeAI"
        if len(calls) == 2:
            raise quick.SessionError(504, "provider_timeout", "delayed")
        puzzle = json.loads(payload["messages"][1]["content"])
        key = next(o["id"] for o in puzzle["options"] if "must match" in o["explanation"])
        other = "student_1" if key == "student_2" else "student_2"
        return json.dumps({
            "question": "Are these two values equal?", "validOptionId": key, "problem": None,
            "cases": [{"change": c, key: c == "2, 2", other: True} for c in puzzle["changes"]],
        }), "FreeAI"

    monkeypatch.setattr(quick, "_call_openai_compat", solve)
    with TestClient(create_app(Settings(_env_file=None, app_mode="live"))) as client:
        response = client.post("/api/v1/quiz", json={"topic": "Equal pairs"})
        assert response.status_code == 200
        assert len(calls) == 3
        assert calls[1]["messages"] == calls[2]["messages"]
        result = response.json()
        assert set(result["experiment"]["changes"]) == {"2, 2", "2, 3"}
        assert "counterexample" not in result
        assert "1, 2" not in response.text


def test_conventions_are_visible_and_provider_literals_stay_bounded():
    import pytest
    from pydantic import ValidationError

    candidate = dict(
        category="matching codes", validRule="Compare both codes ignoring spaces.",
        misconceptionRule="Compare only the first character.",
        cases=[
            {"change": "A B, AB", "outcome": "true", "why": "Both reduce to AB."},
            {"change": "BC, BC", "outcome": True, "why": "Already equal."},
            {"change": "AC, AD", "outcome": False, "why": "The second letters differ."},
        ],
        nextStep="Try a longer code.",
    )
    with pytest.raises(ValueError, match="convention"):
        quick.QuizPlan.model_validate(candidate).experiment()
    candidate["assumption"] = "Spaces are optional."
    experiment = quick.QuizPlan.model_validate(candidate).experiment()
    assert experiment.question.startswith("Spaces are optional.")
    assert experiment.cases[0].outcome is True
    candidate["cases"].append({
        "change": "Blank code", "outcome": False, "why": "This violates the stated assumption.",
    })
    assert "Blank code" not in quick.QuizPlan.model_validate(candidate).experiment().public()[
        "changes"
    ]
    for invalid in ("yes", 1, None):
        candidate["cases"][0]["outcome"] = invalid
        with pytest.raises(ValidationError):
            quick.QuizPlan.model_validate(candidate)


def test_proposed_results_distinguish_identical_starting_inputs():
    plan = quick.QuizPlan.model_validate({
        "category": "Translation", "validRule": "Move right.", "misconceptionRule": "Move left.",
        "nextStep": "Change the starting point.",
        "cases": [
            {"change": "Move 2 from 3", "proposedResult": result, "outcome": result == "5",
             "why": f"Compare {result} with 3 + 2."}
            for result in ("5", "1", "7")
        ],
    })
    restored = quick.QuizPlan.model_validate(plan.model_dump())
    assert restored.experiment().public()["changes"] == [
        f"Move 2 from 3 → {result}" for result in ("5", "1", "7")
    ]


def test_extract_json_object_handles_prose_and_embedded_fences():
    import pytest

    from app.providers.openrouter import extract_json_object

    assert extract_json_object('Here is the chart:\n{"a": 1, "b": {"c": "{x}"}}\nDone.') == {
        "a": 1,
        "b": {"c": "{x}"},
    }
    assert extract_json_object(
        'Sure!\n```json\n{"direction": "TB", "nodes": []}\n```\nHope that helps.'
    ) == {"direction": "TB", "nodes": []}
    with pytest.raises(ValueError, match="No valid JSON object"):
        extract_json_object("Sorry, I cannot produce JSON right now.")


def test_freeai_flowchart_uses_json_object_and_surfaces_validation_error(monkeypatch):
    seen = []

    def fake_call(settings, payload):
        seen.append(payload)
        return (
            "Here is the flowchart:\n"
            + json.dumps(
                {
                    "direction": "TB",
                    "nodes": [
                        {"id": "a", "label": "Start", "kind": "step"},
                        {"id": "d", "label": "<b>i > 5?</b>", "kind": "decision"},
                        {"id": "b", "label": "Done", "kind": "start_end"},
                    ],
                    "edges": [
                        {"id": "e1", "source": "a", "target": "d"},
                        {"id": "e2", "source": "d", "target": "b", "label": "yes"},
                    ],
                    "caption": "Bad angle bracket.",
                }
            )
            + "\nDone.",
            "FreeAI",
        )

    monkeypatch.setattr(quick, "_call_openai_compat", fake_call)
    settings = Settings(
        _env_file=None,
        app_mode="live",
        teaching_provider="freeai",
        freeai_api_key="mock-key",
    )
    with TestClient(create_app(settings)) as client:
        res = client.post("/api/v1/flowchart", json={"topic": "Count to five"})
    assert res.status_code == 502
    assert len(seen) == 2
    assert seen[0]["response_format"] == {"type": "json_object"}
    assert "i > 5" in seen[0]["messages"][0]["content"]
    retry_msg = seen[1]["messages"][-1]["content"]
    assert "without markup" in retry_msg
    assert "ASCII < or >" in retry_msg
    detail = res.json()["error"]["message"]
    assert "without markup" in detail
    assert "nodes.1.label" in detail


def test_freeai_flowchart_recovers_from_prose_wrapped_json(monkeypatch):
    def fake_call(settings, payload):
        return (
            "Certainly! Here is the diagram:\n"
            + json.dumps(
                {
                    "direction": "LR",
                    "nodes": [
                        {"id": "a", "label": "Input", "kind": "step"},
                        {"id": "b", "label": "i ≤ 5", "kind": "start_end"},
                    ],
                    "edges": [{"id": "e1", "source": "a", "target": "b"}],
                    "caption": "Uses Unicode comparison.",
                }
            )
            + "\nLet me know if you want changes.",
            "FreeAI",
        )

    monkeypatch.setattr(quick, "_call_openai_compat", fake_call)
    settings = Settings(
        _env_file=None,
        app_mode="live",
        teaching_provider="freeai",
        freeai_api_key="mock-key",
    )
    with TestClient(create_app(settings)) as client:
        res = client.post("/api/v1/flowchart", json={"topic": "Simple check"})
    assert res.status_code == 200, res.text
    assert [n["id"] for n in res.json()["flowchart"]["nodes"]] == ["a", "b"]


def test_quiz_plan_accepts_input_alias_only_when_change_is_absent():
    import pytest
    from pydantic import ValidationError

    plan = quick.QuizPlan.model_validate({
        "category": "Prime numbers",
        "validRule": "Exactly two positive divisors.",
        "misconceptionRule": "Every odd number is prime.",
        "cases": [
            {"input": "2", "outcome": True, "why": "Divisors are 1 and 2."},
            {"input": "7", "outcome": True, "why": "Divisors are 1 and 7."},
            {"input": "9", "outcome": False, "why": "Divisible by 3."},
        ],
        "nextStep": "Test 15.",
    })
    assert [c.change for c in plan.cases] == ["2", "7", "9"]

    with pytest.raises(ValidationError):
        quick.QuizPlan.model_validate({
            "category": "Prime numbers",
            "validRule": "Exactly two positive divisors.",
            "misconceptionRule": "Every odd number is prime.",
            "cases": [
                {"change": "2", "input": "2", "outcome": True, "why": "Duplicate key."},
                {"change": "7", "outcome": True, "why": "Divisors are 1 and 7."},
                {"change": "9", "outcome": False, "why": "Divisible by 3."},
            ],
            "nextStep": "Test 15.",
        })


def test_live_quiz_eval_splits_period_choice_and_requires_verdict_when_unparsed(monkeypatch):
    quick._QUIZ_STORE.clear()
    seen_prompts = []

    def fake_call(settings, payload):
        seen_prompts.append(payload)
        if "scope" in json.loads(payload["messages"][1]["content"]):
            return json.dumps(dict(trace="Checked", correct=True)), "FreeAI"
        user_data = json.loads(payload["messages"][1]["content"])
        if "6(not prime)" in user_data["studentAnswer"]:
            assert "student 1" not in user_data["studentAnswer"].casefold()
            return json.dumps({
                "reasoning": "supported",
                "evidenceQuote": "6(not prime) has 1,2,3,6 as divisors",
                "feedback": "Correct counterexample: 6 has four divisors.",
                "challengeInput": None,
                "misconceptionNote": None,
            }), "FreeAI"
        return json.dumps({
            "verdict": "correct",
            "reasoning": "supported",
            "evidenceQuote": "four divisors",
            "feedback": "Valid reasoning.",
            "challengeInput": None,
            "misconceptionNote": None,
        }), "FreeAI"

    monkeypatch.setattr(quick, "_call_openai_compat", fake_call)
    qid = quick._store_quiz({
        "mode": "live",
        "topic": "How to check if a number is prime",
        "validOptionId": "student_1",
        "options": [
            {
                "id": "student_1",
                "studentLabel": "Student 1",
                "explanation": "has exactly two distinct positive divisors",
            },
            {
                "id": "student_2",
                "studentLabel": "Student 2",
                "explanation": "Since 7 qualifies, every example here must qualify.",
            },
        ],
        "validRule": "has exactly two distinct positive divisors",
        "misconceptionRule": "Since 7 qualifies, every example here must qualify.",
        "prompt": "Whose rule holds?",
        "nextStep": "Test another number.",
        "experiment": quick.Experiment(
            question="Is this number prime?",
            cases=[
                quick.Scenario(change="7", outcome=True, why="Divisors are 1 and 7."),
                quick.Scenario(change="9", outcome=False, why="Divisors are 1, 3, and 9."),
            ],
        ),
    })
    settings = Settings(
        _env_file=None,
        app_mode="live",
        teaching_provider="freeai",
        freeai_api_key="mock-key",
    )
    with TestClient(create_app(settings)) as client:
        res1 = client.post(
            "/api/v1/quiz/evaluate",
            json={
                "quizId": qid,
                "answer": "student 1 is correct. 6(not prime) has 1,2,3,6 as divisors",
                "language": "en",
            },
        )
        assert res1.status_code == 200, res1.text
        d1 = res1.json()
        assert d1["verdict"] == "correct"
        assert d1["reasoning"] == "supported"
        assert d1["misconceptionNote"] is None
        assert "verdict (" not in seen_prompts[0]["messages"][0]["content"]
        assert "fresh example" in seen_prompts[0]["messages"][0]["content"].casefold()

        # Unparseable selection must explicitly request verdict in JSON keys.
        res2 = client.post(
            "/api/v1/quiz/evaluate",
            json={
                "quizId": qid,
                "answer": "Definitely the first rule since 6 has four divisors.",
                "language": "en",
            },
        )
        assert res2.status_code == 200, res2.text
        assert "verdict (correct|incorrect|unclear)" in seen_prompts[2]["messages"][0]["content"]
        assert res2.json()["verdict"] == "correct"


def test_freeai_flowchart_trims_overlong_plain_caption_without_weakening_markup(monkeypatch):
    long_caption = " ".join(["insight"] * 40)

    def fake_call(settings, payload):
        return json.dumps({
            "direction": "LR",
            "nodes": [
                {"id": "a", "label": "Input", "kind": "step"},
                {"id": "b", "label": "Output", "kind": "start_end"},
            ],
            "edges": [{"id": "e1", "source": "a", "target": "b"}],
            "caption": long_caption,
        }), "FreeAI"

    monkeypatch.setattr(quick, "_call_openai_compat", fake_call)
    settings = Settings(
        _env_file=None,
        app_mode="live",
        teaching_provider="freeai",
        freeai_api_key="mock-key",
    )
    with TestClient(create_app(settings)) as client:
        res = client.post("/api/v1/flowchart", json={"topic": "Long caption check"})
    assert res.status_code == 200, res.text
    caption = res.json()["flowchart"]["caption"]
    assert caption is not None
    assert len(caption) <= 200
    assert caption.endswith("…")


def test_false_reason_cannot_ride_on_correct_choice(monkeypatch):
    claim = "a number with divisors more than 2 is a prime number"
    calls = []

    def fake(settings, payload):
        data = json.loads(payload["messages"][1]["content"])
        assert data["studentAnswer"] == claim
        assert "validOptionId" not in data
        calls.append(data)
        if len(calls) == 1:
            return json.dumps(dict(reasoning="supported", evidenceQuote=claim,
                                   feedback="Incorrectly endorsed")), "Mock"
        return json.dumps(dict(correct=False, trace="4 has three divisors.")), "Mock"

    monkeypatch.setattr(quick, "_call_openai_compat", fake)
    qid = quick._store_quiz({
        "mode": "live", "topic": "Prime numbers", "validOptionId": "student_2",
        "options": [], "validRule": "Exactly two positive divisors",
        "misconceptionRule": "Odd", "prompt": "Which rule?", "nextStep": "Try 9",
        "experiment": quick.Experiment(question="Is this number prime?", cases=[
            quick.Scenario(change="7", outcome=True, why="Two factors"),
            quick.Scenario(change="9", outcome=False, why="Three factors"),
        ]),
    })
    with TestClient(create_app(Settings(_env_file=None, app_mode="live"))) as client:
        result = client.post("/api/v1/quiz/evaluate", json={
            "quizId": qid, "answer": f"student 2 is correct as {claim}",
        }).json()
    assert len(calls) == 2
    assert result["verdict"] == "correct"
    assert result["reasoning"] == "unclear"
    assert "endorsed" not in result["feedback"]


def test_incomplete_decision_retried_and_rechecked(monkeypatch):
    calls = []

    def fake(settings, payload):
        calls.append(payload)
        if len(calls) in (2, 4):
            return json.dumps(dict(correct=len(calls) == 4, trace="Try 0")), "Mock"
        if len(calls) == 3:
            assert "Try 0" in payload["messages"][-1]["content"]
        return json.dumps({
            "nodes": [{"id": "a", "kind": "decision",
                       "label": "x >= 0?" if len(calls) == 1 else "x > 0?"},
                      {"id": "b", "label": "Positive"}, {"id": "c", "label": "Other"}],
            "edges": [{"id": "ab", "source": "a", "target": "b", "label": "Yes"},
                      {"id": "ac", "source": "a", "target": "c", "label": "No"}],
        }), "Mock"

    monkeypatch.setattr(quick, "_call_openai_compat", fake)
    with TestClient(create_app(Settings(_env_file=None, app_mode="live"))) as client:
        result = client.post("/api/v1/flowchart", json={"topic": "Positive value classification"})
    assert len(calls) == 4
    assert result.json()["flowchart"]["nodes"][0]["label"] == "x greater than 0?"


def test_decision_plan_preserves_all_requirements_and_hides_boolean_predictions():
    plan = quick.DecisionPlan(input="Read lengths", requirements=[
        "All positive?", "Two shortest sum to more than longest?",
    ], caption="Check both conditions.")
    graph = quick.FlowchartSpec.model_validate(plan.graph())
    quick._check_generated_chart(graph, "Determine whether lengths form a triangle")
    paths = {(e.source, e.label): e.target for e in graph.edges}
    assert paths["q0", "Yes"] == "q1"
    assert paths["q1", "Yes"] == "yes"
    assert paths["q0", "No"] == paths["q1", "No"] == "no"
    quiz = quick.QuizPlan.model_validate({
        "category": "Triangle", "validRule": "Triangle inequality",
        "misconceptionRule": "All lengths positive", "nextStep": "Try another triple.",
        "cases": [
            {"change": "3,4,5", "proposedResult": "true", "outcome": True, "why": "3+4 > 5"},
            {"change": "2,3,5 → no", "outcome": False, "why": "2+3 = 5"},
            {"change": "3,3,7", "outcome": False, "why": "3+3 < 7"},
        ],
    })
    assert quiz.experiment().public()["changes"] == ["3,4,5", "2,3,5", "3,3,7"]
