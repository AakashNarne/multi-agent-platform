from __future__ import annotations

from functools import lru_cache

from app.llm.base import LLMProvider
from app.llm.stub import StubLLMProvider


@lru_cache(maxsize=1)
def get_provider() -> LLMProvider:
    # Phase 3-12 always returns the stub. Phase 13 dispatches on settings.llm_provider
    # to OllamaProvider / OpenRouterProvider.
    return StubLLMProvider()
