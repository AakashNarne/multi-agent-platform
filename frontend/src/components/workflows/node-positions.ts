/**
 * Per-workflow node-position persistence in localStorage — a crash-safety
 * net for unsaved drags; saved positions travel with the workflow
 * definition itself.
 */

type Position = { x: number; y: number };

const POSITIONS_KEY = "workflow-positions-v1";

interface PositionStore {
  [workflowId: string]: Record<string, Position>;
}

function readStore(): PositionStore {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(POSITIONS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed))
      return {};
    return parsed as PositionStore;
  } catch {
    return {};
  }
}

export function loadPositions(workflowId: string): Record<string, Position> {
  return readStore()[workflowId] ?? {};
}

export function savePosition(
  workflowId: string,
  nodeId: string,
  position: Position,
): void {
  if (typeof window === "undefined") return;
  const store = readStore();
  store[workflowId] = { ...(store[workflowId] ?? {}), [nodeId]: position };
  try {
    window.localStorage.setItem(POSITIONS_KEY, JSON.stringify(store));
  } catch {
    // localStorage may be full or disabled; positions just won't persist.
  }
}

export function clearPositions(workflowId: string): void {
  if (typeof window === "undefined") return;
  const store = readStore();
  delete store[workflowId];
  try {
    window.localStorage.setItem(POSITIONS_KEY, JSON.stringify(store));
  } catch {
    // ignore
  }
}
