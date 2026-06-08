from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest

from app.monitoring.stats import (
    RunSample,
    aggregate_runs,
)


def _sample(
    minutes_ago: int,
    *,
    status: str = "completed",
    duration_ms: int | None = 200,
    tokens_in: int = 10,
    tokens_out: int = 5,
) -> RunSample:
    now = datetime.now(UTC)
    created = now - timedelta(minutes=minutes_ago)
    completed = (
        created + timedelta(milliseconds=duration_ms) if duration_ms is not None else None
    )
    return RunSample(
        created_at=created,
        completed_at=completed,
        status=status,
        tokens_in=tokens_in,
        tokens_out=tokens_out,
    )


def test_aggregate_empty_input_returns_zero_buckets() -> None:
    until = datetime.now(UTC)
    since = until - timedelta(hours=3)
    stats = aggregate_runs([], bucket_size="hour", since=since, until=until)
    assert stats.total_runs == 0
    assert stats.tokens_in_total == 0
    assert stats.tokens_out_total == 0
    assert len(stats.buckets) == 4  # hour-floor of since..until inclusive
    assert all(b.runs == 0 for b in stats.buckets)


def test_aggregate_hourly_buckets_count_runs() -> None:
    until = datetime.now(UTC)
    since = until - timedelta(hours=3)
    rows = [
        _sample(5),    # newest hour
        _sample(10),
        _sample(70),   # 1h ago bucket
        _sample(130),  # 2h ago bucket
    ]
    stats = aggregate_runs(rows, bucket_size="hour", since=since, until=until)
    assert stats.total_runs == 4
    # Each bucket should hold the correct number of runs.
    counts = [b.runs for b in stats.buckets]
    # Newest bucket has 2, prior two each have 1.
    assert counts[-1] == 2
    assert counts[-2] == 1
    assert counts[-3] == 1


def test_aggregate_status_counts_per_bucket_and_overall() -> None:
    until = datetime.now(UTC)
    since = until - timedelta(hours=1)
    rows = [
        _sample(2, status="completed"),
        _sample(3, status="completed"),
        _sample(4, status="failed"),
        _sample(5, status="running", duration_ms=None),
    ]
    stats = aggregate_runs(rows, bucket_size="hour", since=since, until=until)
    assert stats.status.completed == 2
    assert stats.status.failed == 1
    assert stats.status.running == 1


def test_aggregate_token_sums() -> None:
    until = datetime.now(UTC)
    since = until - timedelta(hours=1)
    rows = [
        _sample(5, tokens_in=100, tokens_out=50),
        _sample(10, tokens_in=200, tokens_out=80),
    ]
    stats = aggregate_runs(rows, bucket_size="hour", since=since, until=until)
    assert stats.tokens_in_total == 300
    assert stats.tokens_out_total == 130


def test_aggregate_ignores_negative_tokens() -> None:
    until = datetime.now(UTC)
    since = until - timedelta(hours=1)
    rows = [_sample(5, tokens_in=-5, tokens_out=-5)]
    stats = aggregate_runs(rows, bucket_size="hour", since=since, until=until)
    assert stats.tokens_in_total == 0
    assert stats.tokens_out_total == 0


def test_aggregate_latency_percentiles_from_completed_runs() -> None:
    until = datetime.now(UTC)
    since = until - timedelta(hours=1)
    rows = [
        _sample(5, duration_ms=100),
        _sample(6, duration_ms=200),
        _sample(7, duration_ms=300),
        _sample(8, duration_ms=400),
        _sample(9, duration_ms=500),
        _sample(10, duration_ms=600),
        _sample(11, duration_ms=700),
        _sample(12, duration_ms=800),
        _sample(13, duration_ms=900),
        _sample(14, duration_ms=1000),
    ]
    stats = aggregate_runs(rows, bucket_size="hour", since=since, until=until)
    assert stats.latency.samples == 10
    # Nearest-rank: p50 → rank 5 → 500ms; p95 → rank 10 → 1000ms.
    assert stats.latency.p50_ms == 500
    assert stats.latency.p95_ms == 1000
    assert stats.latency.max_ms == 1000


def test_aggregate_skips_running_rows_from_latency() -> None:
    until = datetime.now(UTC)
    since = until - timedelta(hours=1)
    rows = [
        _sample(5, duration_ms=100),  # completed
        _sample(6, status="running", duration_ms=None),  # not yet finished
    ]
    stats = aggregate_runs(rows, bucket_size="hour", since=since, until=until)
    assert stats.latency.samples == 1
    assert stats.latency.p50_ms == 100


def test_aggregate_day_buckets_floor_correctly() -> None:
    until = datetime.now(UTC)
    since = until - timedelta(days=2)
    rows = [
        _sample(60 * 5),    # ~5h ago — today bucket
        _sample(60 * 30),   # ~1.25 days ago — yesterday's bucket
    ]
    stats = aggregate_runs(rows, bucket_size="day", since=since, until=until)
    # Three day-buckets in a 2-day window (today, yesterday, day-before).
    assert len(stats.buckets) == 3
    assert stats.total_runs == 2


def test_aggregate_drops_rows_outside_window() -> None:
    until = datetime.now(UTC)
    since = until - timedelta(hours=1)
    rows = [
        _sample(5),         # in window
        _sample(60 * 24),   # day ago — outside
    ]
    stats = aggregate_runs(rows, bucket_size="hour", since=since, until=until)
    assert stats.total_runs == 1


def test_aggregate_rejects_inverted_window() -> None:
    until = datetime.now(UTC)
    since = until + timedelta(hours=1)
    with pytest.raises(ValueError):
        aggregate_runs([], bucket_size="hour", since=since, until=until)


def test_aggregate_per_bucket_latency_p50() -> None:
    until = datetime.now(UTC)
    since = until - timedelta(hours=2)
    # Two runs in the most recent hour, distinct durations.
    rows = [
        _sample(5, duration_ms=200),
        _sample(10, duration_ms=400),
    ]
    stats = aggregate_runs(rows, bucket_size="hour", since=since, until=until)
    last_bucket = stats.buckets[-1]
    assert last_bucket.latency.samples == 2
    # Nearest-rank p50 for two samples → rank 1 → smaller of the two → 200.
    assert last_bucket.latency.p50_ms == 200
