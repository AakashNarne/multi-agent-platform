#!/usr/bin/env python3
"""Graphify drift watcher: flags nodes newly crossing a connection-count threshold."""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent
GRAPH_PATH = ROOT / "graphify-out" / "graph.json"
STATE_DIR = ROOT / ".graphify-drift"
SNAPSHOT_PATH = STATE_DIR / "last_snapshot.json"
LOG_PATH = STATE_DIR / "drift_log.txt"


def run_graphify_update() -> None:
    subprocess.run(["graphify", "update", "."], cwd=ROOT, check=True)


def load_graph() -> dict:
    with GRAPH_PATH.open() as f:
        return json.load(f)


def compute_connections(graph: dict) -> dict[str, int]:
    counts: Counter[str] = Counter()
    for link in graph.get("links", []):
        counts[link["source"]] += 1
        counts[link["target"]] += 1
    for node in graph.get("nodes", []):
        counts.setdefault(node["id"], 0)
    return dict(counts)


def node_label(graph: dict, node_id: str) -> str:
    for node in graph.get("nodes", []):
        if node["id"] == node_id:
            return node.get("label", node_id)
    return node_id


def load_snapshot() -> dict[str, int]:
    if SNAPSHOT_PATH.exists():
        with SNAPSHOT_PATH.open() as f:
            return json.load(f)
    return {}


def save_snapshot(counts: dict[str, int]) -> None:
    STATE_DIR.mkdir(exist_ok=True)
    with SNAPSHOT_PATH.open("w") as f:
        json.dump(counts, f, indent=2, sort_keys=True)


def main() -> None:
    parser = argparse.ArgumentParser(description="Graphify drift watcher")
    parser.add_argument("--threshold", type=int, default=6)
    args = parser.parse_args()

    run_graphify_update()
    graph = load_graph()
    counts = compute_connections(graph)
    previous = load_snapshot()
    first_run = not previous

    newly_crossed = []
    growth = []
    for node_id, count in counts.items():
        prev_count = previous.get(node_id, 0)
        if not first_run and prev_count <= args.threshold < count:
            newly_crossed.append((node_id, prev_count, count))
        if not first_run:
            delta = count - prev_count
            if delta > 0:
                growth.append((node_id, prev_count, count, delta))

    growth.sort(key=lambda x: x[3], reverse=True)
    top_growth = growth[:5]

    most_connected = sorted(counts.items(), key=lambda x: x[1], reverse=True)[:5]

    lines = []
    ts = datetime.now(timezone.utc).isoformat()
    lines.append(f"=== drift check {ts} ===")
    if first_run:
        lines.append(f"first run: baseline snapshot established ({len(counts)} nodes)")
    else:
        if newly_crossed:
            lines.append(f"NEWLY CROSSED threshold ({args.threshold}):")
            for node_id, prev_count, count in newly_crossed:
                lines.append(f"  {node_label(graph, node_id)} ({node_id}): {prev_count} -> {count}")
        else:
            lines.append(f"no node newly crossed threshold ({args.threshold})")

        lines.append("top 5 fastest-growing nodes:")
        for node_id, prev_count, count, delta in top_growth:
            lines.append(f"  {node_label(graph, node_id)} ({node_id}): {prev_count} -> {count} (+{delta})")

    lines.append("top 5 most-connected nodes overall:")
    for node_id, count in most_connected:
        lines.append(f"  {node_label(graph, node_id)} ({node_id}): {count}")

    summary = "\n".join(lines)
    print(summary)

    STATE_DIR.mkdir(exist_ok=True)
    with LOG_PATH.open("a") as f:
        f.write(summary + "\n\n")

    save_snapshot(counts)


if __name__ == "__main__":
    sys.exit(main())
