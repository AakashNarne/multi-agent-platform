#!/usr/bin/env node
/**
 * check-tokens.mjs — CI gate. Fails if any generated region has drifted from
 * what design/tokens.json produces, i.e. if someone hand-edited inside the
 * markers or changed tokens.json without rebuilding.
 *
 * This is the enforcement half of the arrangement described in
 * build-tokens.mjs: the two apps keep hand-duplicated constants that fail
 * silently when they disagree, so the duplication is only safe if something
 * checks it.
 *
 *   node design/check-tokens.mjs
 */

import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));

const result = spawnSync(
  process.execPath,
  [join(HERE, "build-tokens.mjs"), "--check"],
  { stdio: "inherit" },
);

process.exit(result.status ?? 1);
