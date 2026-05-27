from __future__ import annotations

from app.memory.embedder import StubEmbedder


async def test_stub_embedder_is_deterministic() -> None:
    emb = StubEmbedder(dim=384)
    [a1] = await emb.embed(["hello world"])
    [a2] = await emb.embed(["hello world"])
    assert a1 == a2
    assert len(a1) == 384


async def test_stub_embedder_differs_per_text() -> None:
    emb = StubEmbedder(dim=384)
    [a] = await emb.embed(["alpha"])
    [b] = await emb.embed(["beta"])
    assert a != b


async def test_stub_embedder_normalized() -> None:
    emb = StubEmbedder(dim=384)
    [v] = await emb.embed(["normalize me"])
    norm_sq = sum(x * x for x in v)
    assert abs(norm_sq - 1.0) < 1e-6
