import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { deserialize, serialize } from "node:v8";
import type { BattleRuntimeContinuation } from "../battle-runtime-transaction.ts";
import {
  consumeColdWeapon,
  produceColdWeapon,
} from "./cold-weapon-recovery.test-support.ts";

const [mode, snapshotFile] = process.argv.slice(2);
assert(snapshotFile, "Expected a local snapshot path");
if (mode === "produce") {
  writeFileSync(snapshotFile, serialize(produceColdWeapon()), { flag: "wx" });
}
const bytes = readFileSync(snapshotFile);
const digest = createHash("sha256").update(bytes).digest("hex");
if (mode !== "produce") {
  assert(mode === "shield" || mode === "decline");
  consumeColdWeapon(
    deserialize(bytes) as BattleRuntimeContinuation,
    mode === "shield",
  );
}
process.stdout.write(JSON.stringify({ pid: process.pid, digest, mode }));
