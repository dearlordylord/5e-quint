import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  existsSync,
  readFileSync,
  writeFileSync,
  rmSync,
} from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
export const root = fileURLToPath(new URL("../../", import.meta.url));
export function lintLive(code, file, additionalPaths = []) {
  const path = resolve(root, file);
  const previous = existsSync(path) ? readFileSync(path) : undefined;
  mkdirSync(dirname(path), { recursive: true });
  try {
    writeFileSync(path, code);
    const result = spawnSync(
      process.execPath,
      [
        resolve(root, "node_modules/oxlint/bin/oxlint"),
        "--config",
        resolve(root, "oxlint.config.ts"),
        "--format",
        "json",
        path,
        ...additionalPaths,
      ],
      { cwd: root, encoding: "utf8" },
    );
    assert.ok([0, 1].includes(result.status), result.stderr);
    return JSON.parse(result.stdout);
  } finally {
    if (previous !== undefined) writeFileSync(path, previous);
    else rmSync(path, { force: true });
  }
}
