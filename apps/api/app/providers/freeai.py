"""FreeAI.com OpenAI-compatible teaching adapter.

Reuses OpenRouterPlanner's visual-action schema, bounded repair, size/time limits,
and sanitized error handling without sending OpenRouter-only routing/reasoning fields.
"""

from app.providers.openrouter import OpenRouterPlanner


class FreeAIPlanner(OpenRouterPlanner):
    name = "FreeAI"
    key_attr = "freeai_api_key"
    key_env = "FREEAI_API_KEY"
    model_attr = "freeai_model"
    include_openrouter_controls = False
    include_reasoning_control = True

    def _endpoint(self) -> str:
        return f"{self.settings.freeai_base_url.rstrip('/')}/chat/completions"
