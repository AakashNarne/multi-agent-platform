from __future__ import annotations

import asyncio
import hashlib
import math
from functools import lru_cache
from typing import Any, Protocol

from app.core.config import settings


class Embedder(Protocol):
    dim: int

    async def embed(self, texts: list[str]) -> list[list[float]]: ...


class StubEmbedder:
    """Deterministic hash-based pseudo-embedder. Cosine-stable for tests."""

    def __init__(self, dim: int = 384) -> None:
        self.dim = dim

    async def embed(self, texts: list[str]) -> list[list[float]]:
        return [self._vec(t) for t in texts]

    def _vec(self, text: str) -> list[float]:
        digest = hashlib.sha512(text.encode("utf-8")).digest()
        vec: list[float] = []
        while len(vec) < self.dim:
            digest = hashlib.sha512(digest).digest()
            for b in digest:
                vec.append((b / 255.0) - 0.5)
                if len(vec) >= self.dim:
                    break
        norm = math.sqrt(sum(x * x for x in vec)) or 1.0
        return [x / norm for x in vec]


class SentenceTransformerEmbedder:
    """Real local embedder via sentence-transformers. First-call downloads the model."""

    def __init__(self, model_name: str, dim: int) -> None:
        self.model_name = model_name
        self.dim = dim
        self._model: Any | None = None

    def _load(self) -> Any:
        from sentence_transformers import SentenceTransformer

        if self._model is None:
            self._model = SentenceTransformer(self.model_name)
        return self._model

    async def embed(self, texts: list[str]) -> list[list[float]]:
        def _run() -> list[list[float]]:
            model = self._load()
            arr = model.encode(texts, normalize_embeddings=True, convert_to_numpy=True)
            return [row.tolist() for row in arr]

        return await asyncio.to_thread(_run)


@lru_cache(maxsize=1)
def get_embedder() -> Embedder:
    if settings.embedding_stub:
        return StubEmbedder(dim=settings.embedding_dim)
    return SentenceTransformerEmbedder(
        model_name=settings.embedding_model,
        dim=settings.embedding_dim,
    )
