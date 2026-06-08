from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import Literal

# Pure-Python aggregation. Lives outside the ORM layer so it can be unit-tested
# without a live database; the API endpoint feeds in plain rows pulled from
# SQLAlchemy.


BucketSize = Literal["hour", "day"]


@dataclass(slots=True)
class StatusCounts:
    pending: int = 0
    running: int = 0
    completed: int = 0
    failed: int = 0
    cancelled: int = 0

    def increment(self, status: str) -> None:
        if hasattr(self, status):
            setattr(self, status, getattr(self, status) + 1)


@dataclass(slots=True)
class LatencySummary:
    """Per-bucket end-to-end run latency. Sample size = `samples`. Sorted
    durations would be ideal for true p50/p95; for in-process aggregation over
    modest fleet sizes we compute exactly without bucketing the durations."""

    samples: int = 0
    p50_ms: int = 0
    p95_ms: int = 0
    max_ms: int = 0


@dataclass(slots=True)
class Bucket:
    """One row in the time-series. The timestamp is the *start* of the bucket
    in UTC; the consumer formats it for display."""

    ts: str
    status: StatusCounts = field(default_factory=StatusCounts)
    runs: int = 0
    tokens_in: int = 0
    tokens_out: int = 0
    latency: LatencySummary = field(default_factory=LatencySummary)


@dataclass(slots=True)
class RunStats:
    bucket_size: BucketSize
    since: str
    until: str
    total_runs: int
    status: StatusCounts
    tokens_in_total: int
    tokens_out_total: int
    latency: LatencySummary
    buckets: list[Bucket]


@dataclass(slots=True)
class RunSample:
    """Minimum row shape `aggregate_runs` needs. The DB layer projects Run
    rows down to this shape via a single SELECT so we don't pull every column.
    """

    created_at: datetime
    completed_at: datetime | None
    status: str
    tokens_in: int = 0
    tokens_out: int = 0


def aggregate_runs(
    rows: list[RunSample],
    *,
    bucket_size: BucketSize,
    since: datetime,
    until: datetime,
) -> RunStats:
    """Bucket runs by `created_at` (UTC-floored to hour or day) and aggregate
    per bucket + over the whole window."""

    if until < since:
        raise ValueError("until must be >= since")

    delta = timedelta(hours=1) if bucket_size == "hour" else timedelta(days=1)
    buckets: dict[datetime, Bucket] = {}
    cursor = _floor(since, bucket_size)
    end = _floor(until, bucket_size)
    while cursor <= end:
        buckets[cursor] = Bucket(ts=cursor.isoformat())
        cursor += delta

    durations: list[int] = []
    per_bucket_durations: dict[datetime, list[int]] = defaultdict(list)

    overall_status = StatusCounts()
    tokens_in_total = 0
    tokens_out_total = 0

    for r in rows:
        if r.created_at < since or r.created_at > until:
            continue
        bucket_ts = _floor(r.created_at, bucket_size)
        bucket = buckets.get(bucket_ts)
        if bucket is None:
            # Drop rows outside the requested window range.
            continue
        bucket.runs += 1
        bucket.status.increment(r.status)
        overall_status.increment(r.status)
        bucket.tokens_in += max(0, r.tokens_in)
        bucket.tokens_out += max(0, r.tokens_out)
        tokens_in_total += max(0, r.tokens_in)
        tokens_out_total += max(0, r.tokens_out)
        if r.completed_at is not None and r.completed_at >= r.created_at:
            dur_ms = int((r.completed_at - r.created_at).total_seconds() * 1000)
            durations.append(dur_ms)
            per_bucket_durations[bucket_ts].append(dur_ms)

    for ts, ds in per_bucket_durations.items():
        b = buckets[ts]
        b.latency = _latency_summary(ds)

    return RunStats(
        bucket_size=bucket_size,
        since=since.astimezone(UTC).isoformat(),
        until=until.astimezone(UTC).isoformat(),
        total_runs=sum(b.runs for b in buckets.values()),
        status=overall_status,
        tokens_in_total=tokens_in_total,
        tokens_out_total=tokens_out_total,
        latency=_latency_summary(durations),
        buckets=sorted(buckets.values(), key=lambda b: b.ts),
    )


def _floor(dt: datetime, bucket_size: BucketSize) -> datetime:
    dt = dt.astimezone(UTC) if dt.tzinfo is not None else dt.replace(tzinfo=UTC)
    if bucket_size == "hour":
        return dt.replace(minute=0, second=0, microsecond=0)
    return dt.replace(hour=0, minute=0, second=0, microsecond=0)


def _latency_summary(samples: list[int]) -> LatencySummary:
    if not samples:
        return LatencySummary()
    sorted_samples = sorted(samples)
    n = len(sorted_samples)
    return LatencySummary(
        samples=n,
        p50_ms=_percentile(sorted_samples, 0.50),
        p95_ms=_percentile(sorted_samples, 0.95),
        max_ms=sorted_samples[-1],
    )


def _percentile(sorted_samples: list[int], p: float) -> int:
    """Nearest-rank percentile. Good enough for small to medium sample sizes
    and avoids interpolation surprises in the dashboard."""

    if not sorted_samples:
        return 0
    if p <= 0:
        return sorted_samples[0]
    if p >= 1:
        return sorted_samples[-1]
    # 1-indexed nearest-rank: ceil(p * n)
    n = len(sorted_samples)
    rank = max(1, min(n, int(p * n + 0.9999999)))
    return sorted_samples[rank - 1]
