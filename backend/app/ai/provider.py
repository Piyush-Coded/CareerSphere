"""Pluggable AI provider with a deterministic, local-first default.

The platform's core intelligence (parsing, scoring, matching, interview
evaluation) is local and dependency-free. An optional OpenAI-compatible
provider can enrich human-readable summaries when explicitly configured.
"""

import logging
from abc import ABC, abstractmethod
from functools import lru_cache

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)


class AIProvider(ABC):
    name: str = "local"

    @abstractmethod
    def complete(self, system: str, user: str, max_tokens: int = 400) -> str | None:
        """Return generated text, or None when unavailable."""


class LocalProvider(AIProvider):
    """No-op provider: deterministic services provide the real output."""

    name = "local"

    def complete(self, system: str, user: str, max_tokens: int = 400) -> str | None:
        return None


class OpenAICompatibleProvider(AIProvider):
    def __init__(self) -> None:
        self.name = f"openai:{settings.ai_model}"

    def complete(self, system: str, user: str, max_tokens: int = 400) -> str | None:
        if not settings.ai_api_key:
            return None
        try:
            response = httpx.post(
                f"{settings.ai_base_url.rstrip('/')}/chat/completions",
                headers={
                    "Authorization": f"Bearer {settings.ai_api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": settings.ai_model,
                    "messages": [
                        {"role": "system", "content": system[:6000]},
                        {"role": "user", "content": user[:12000]},
                    ],
                    "max_tokens": max_tokens,
                    "temperature": 0.3,
                },
                timeout=settings.ai_timeout_seconds,
            )
            response.raise_for_status()
            data = response.json()
            content = data["choices"][0]["message"]["content"]
            return str(content).strip() or None
        except Exception:
            logger.warning("External AI provider failed; using local output instead")
            return None


@lru_cache
def get_ai_provider() -> AIProvider:
    if settings.ai_provider == "openai":
        return OpenAICompatibleProvider()
    return LocalProvider()
