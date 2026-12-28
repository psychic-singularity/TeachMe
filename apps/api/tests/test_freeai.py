"""Mocked-transport tests for the FreeAI.com OpenAI-compatible teaching adapter."""

import io
import json
from urllib.error import HTTPError

import pytest
from pydantic import ValidationError

from app.config import Settings
from app.providers import openrouter
from app.providers.freeai import FreeAIPlanner
from app.providers.teaching import ProviderFailure


class _FakeResponse:
    def __init__(self, body: dict):
        self._raw = json.dumps(body).encode("utf-8")

    def read(self, size=-1):
        return self._raw[:size] if size >= 0 else self._raw

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


def _sample_context():
    return {
        "lesson": {
            "lessonId": "lesson_1",
            "topic": "Binary search",
            "learningObjectives": ["Halve a sorted array."],
            "outline": None,
        },
        "turnId": "turn_1",
        "topic": "Binary search",
        "question": "Explain binary search briefly",
        "studentMessageId": "msg_1",
        "responseToMessageId": None,
        "segmentIndex": 0,
        "remainingSegments": 4,
        "language": "en",
        "pace": "normal",
        "captionsEnabled": True,
        "proficiency": "unspecified",
        "academicTerminologyLanguage": "en",
        "board": {"revision": 0, "objects": []},
        "messages": [{"id": "msg_1", "role": "student", "turnId": "turn_1", "text": "Hi"}],
        "completedSegments": [],
        "concepts": [],
        "documentContext": [],
        "glossary": [],
        "summary": {"remainingOperations": 100},
        "resolvedReferenceIds": [],
        "introducedConceptIds": [],
        "teachingFocus": None,
    }


def test_freeai_base_url_validation():
    Settings(_env_file=None, freeai_base_url="https://www.freeai.com/api/v1/")
    for bad in (
        "http://www.freeai.com/api/v1",
        "https://www.freeai.com/api/v1?key=abc",
        "https://user:pass@www.freeai.com/api/v1",
    ):
        with pytest.raises(ValidationError):
            Settings(_env_file=None, freeai_base_url=bad)


def test_freeai_missing_key_fails_before_network(monkeypatch):
    def boom(*args, **kwargs):
        raise AssertionError("network must not be called without FREEAI_API_KEY")

    monkeypatch.setattr(openrouter, "urlopen", boom)
    planner = FreeAIPlanner(Settings(_env_file=None, app_mode="live", teaching_provider="freeai"))
    with pytest.raises(ProviderFailure, match="FREEAI_API_KEY"):
        planner._next(_sample_context(), lambda p: p)


def test_freeai_payload_uses_openai_shape_without_openrouter_fields(monkeypatch):
    captured = {}

    def fake_urlopen(request, timeout=0):
        captured["url"] = request.full_url
        captured["auth"] = request.get_header("Authorization")
        captured["body"] = json.loads(request.data.decode("utf-8"))
        content = json.dumps(
            {
                "narration": "A binary search halves a sorted array.",
                "visualActions": [
                    {
                        "action": "ensure_node",
                        "key": "node_bs",
                        "label": "Halve range",
                        "shape": "box",
                    }
                ],
                "teaching": {
                    "conceptId": "halving",
                    "prerequisiteConceptIds": [],
                    "visualPurpose": "This box anchors the halving step.",
                },
                "check": None,
                "learnerUpdate": None,
                "lesson": None,
                "sourceReferences": [],
                "continuation": "complete",
            }
        )
        return _FakeResponse(
            {"choices": [{"finish_reason": "stop", "message": {"content": content}}]}
        )

    monkeypatch.setattr(openrouter, "urlopen", fake_urlopen)
    planner = FreeAIPlanner(
        Settings(
            _env_file=None,
            app_mode="live",
            teaching_provider="freeai",
            freeai_api_key="test-freeai-key",
            freeai_model="auto/reasoning:free",
        )
    )
    board = {
        "protocolVersion": "1.0",
        "revision": 0,
        "objects": [],
        "tombstones": [],
        "appliedCommands": [],
    }
    result = planner._next(_sample_context(), lambda p: p, board=board)
    assert captured["url"] == "https://www.freeai.com/api/v1/chat/completions"
    assert captured["auth"] == "Bearer test-freeai-key"
    assert captured["body"]["model"] == "auto/reasoning:free"
    assert "provider" not in captured["body"]
    assert captured["body"]["reasoning"] == {"enabled": False}
    assert result.continuation == "complete"


def test_freeai_http_error_sanitized(monkeypatch):
    def fake_urlopen(request, timeout=0):
        raise HTTPError(
            request.full_url,
            401,
            "Unauthorized",
            {},
            io.BytesIO(b"secret-body-must-not-leak"),
        )

    monkeypatch.setattr(openrouter, "urlopen", fake_urlopen)
    planner = FreeAIPlanner(
        Settings(
            _env_file=None,
            app_mode="live",
            teaching_provider="freeai",
            freeai_api_key="bad-key",
        )
    )
    with pytest.raises(ProviderFailure) as exc:
        planner._request({"model": "auto/chat:free"})
    msg = str(exc.value)
    assert "FreeAI HTTP 401" in msg
    assert "FREEAI_API_KEY" in msg
    assert "secret-body" not in msg
    assert "bad-key" not in msg


def test_freeai_rubric_classifier_handles_prose_wrapped_json(monkeypatch):
    def fake_urlopen(request, timeout=0):
        content = (
            "Assessment:\n"
            + json.dumps(
                {
                    "verdict": "correct",
                    "reasoning": "supported",
                    "misconceptionCode": None,
                    "evidenceQuote": "at most two",
                }
            )
            + "\nEnd."
        )
        return _FakeResponse(
            {"choices": [{"finish_reason": "stop", "message": {"content": content}}]}
        )

    monkeypatch.setattr(openrouter, "urlopen", fake_urlopen)
    planner = FreeAIPlanner(
        Settings(
            _env_file=None,
            app_mode="live",
            teaching_provider="freeai",
            freeai_api_key="test-freeai-key",
        )
    )
    obs = planner.classify_practice_answer(
        {"phase": "awaiting_initial"},
        "Yes, each node has at most two children.",
        "en",
    )
    assert obs.verdict == "correct"
    assert obs.reasoning == "supported"
    assert obs.evidenceQuote == "at most two"
