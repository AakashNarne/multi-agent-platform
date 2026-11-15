/**
 * Stable React keys for streamed run events. Events carry no id of their own,
 * but each one is a distinct object kept by reference in the event log, so a
 * key minted on first sight stays with that event for as long as it is shown
 * — even when the log is cleared and replayed after a reconnect.
 */

import type { RunEvent } from "./types";

const keys = new WeakMap<RunEvent, number>();
let next = 0;

export function eventKey(event: RunEvent): number {
  let key = keys.get(event);
  if (key === undefined) {
    next += 1;
    key = next;
    keys.set(event, key);
  }
  return key;
}
