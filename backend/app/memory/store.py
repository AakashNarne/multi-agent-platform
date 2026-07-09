from __future__ import annotations

import uuid
from dataclasses import dataclass
from typing import Any

from sqlalchemy import delete, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.memory.embedder import get_embedder
from app.models import Memory


@dataclass(slots=True)
class MemoryHit:
    id: uuid.UUID
    content: str
    score: float
    metadata: dict[str, Any]


class MemoryStore:
    """Per-agent long-term memory backed by pgvector.

    Hybrid retrieval: combines cosine similarity with a recency bonus,
    score = (1 - alpha) * cosine + alpha * recency_decay.
    """

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def add(
        self,
        *,
        agent_id: uuid.UUID,
        content: str,
        metadata: dict[str, Any] | None = None,
    ) -> uuid.UUID:
        [vector] = await get_embedder().embed([content])
        memory = Memory(
            agent_id=agent_id,
            content=content,
            embedding=vector,
            metadata_=metadata or {},
        )
        self.session.add(memory)
        await self.session.flush()
        return memory.id

    async def search(
        self,
        *,
        agent_id: uuid.UUID,
        query: str,
        k: int = 5,
        alpha: float = 0.2,
    ) -> list[MemoryHit]:
        [vector] = await get_embedder().embed([query])
        # pgvector cosine distance: <=> operator. similarity = 1 - distance.
        # Recency: 1 / (1 + age_days). Combined score is weighted by alpha.
        sql = text(
            """
            SELECT id, content, metadata,
                   1 - (embedding <=> CAST(:qvec AS vector)) AS cos_sim,
                   1.0 / (1.0 + EXTRACT(EPOCH FROM (NOW() - created_at)) / 86400.0)
                       AS recency
            FROM memories
            WHERE agent_id = :agent_id AND embedding IS NOT NULL
            ORDER BY embedding <=> CAST(:qvec AS vector)
            LIMIT :limit
            """
        )
        result = await self.session.execute(
            sql,
            {
                "agent_id": str(agent_id),
                "qvec": _to_vector_literal(vector),
                "limit": max(k * 2, k),
            },
        )
        hits: list[MemoryHit] = []
        for row in result.mappings():
            cos = float(row["cos_sim"])
            rec = float(row["recency"])
            score = (1.0 - alpha) * cos + alpha * rec
            hits.append(
                MemoryHit(
                    id=row["id"],
                    content=row["content"],
                    score=score,
                    metadata=row["metadata"] or {},
                )
            )
        hits.sort(key=lambda h: h.score, reverse=True)
        return hits[:k]

    async def all_for_agent(self, agent_id: uuid.UUID, limit: int = 100) -> list[Memory]:
        stmt = (
            select(Memory)
            .where(Memory.agent_id == agent_id)
            .order_by(Memory.created_at.desc())
            .limit(limit)
        )
        result = await self.session.execute(stmt)
        return list(result.scalars())

    async def delete(self, *, agent_id: uuid.UUID, memory_id: uuid.UUID) -> bool:
        """Delete one memory. Returns False if it doesn't exist or belongs to
        a different agent."""
        memory = await self.session.get(Memory, memory_id)
        if memory is None or memory.agent_id != agent_id:
            return False
        await self.session.delete(memory)
        await self.session.flush()
        return True

    async def clear(self, agent_id: uuid.UUID) -> int:
        stmt = delete(Memory).where(Memory.agent_id == agent_id)
        result = await self.session.execute(stmt)
        await self.session.flush()
        return int(getattr(result, "rowcount", 0) or 0)


def _to_vector_literal(vec: list[float]) -> str:
    return "[" + ",".join(f"{x:.7f}" for x in vec) + "]"
