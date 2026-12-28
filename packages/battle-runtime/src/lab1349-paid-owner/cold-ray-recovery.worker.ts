import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { deserialize, serialize } from "node:v8";
import {
  consumeColdRay,
  produceColdRay,
  type ColdRaySnapshot,
} from "./cold-ray-recovery.test-support.ts";

const [mode, snapshotFile] = process.argv.slice(2);
assert(snapshotFile, "Expected a local snapshot path");
if (mode === "produce") {
  writeFileSync(snapshotFile, serialize(produceColdRay()), { flag: "wx" });
}
const bytes = readFileSync(snapshotFile);
const digest = createHash("sha256").update(bytes).digest("hex");
if (mode !== "produce") {
  assert(
    mode === "held" ||
      mode === "failed" ||
      mode === "missing" ||
      mode === "poison",
  );
  // This is the local file emitted by the producer using the same Node version.
  assert.equal(
    consumeColdRay(deserialize(bytes) as ColdRaySnapshot, mode),
    mode,
  );
}
process.stdout.write(JSON.stringify({ pid: process.pid, digest, mode }));
