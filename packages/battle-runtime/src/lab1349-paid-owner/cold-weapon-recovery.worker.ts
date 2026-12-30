import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { deserialize, serialize } from "node:v8";
import type { BattleRuntimeContinuation } from "../battle-runtime-transaction.ts";
import {
  consumeColdWeapon,
  produceColdWeapon,
  produceColdSlow,
  consumeColdSlow,
} from "./cold-weapon-recovery.test-support.ts";

const [mode, snapshotFile] = process.argv.slice(2);
assert(snapshotFile, "Expected a local snapshot path");
if (mode === "produce" || mode === "produceSlow") {
  writeFileSync(
    snapshotFile,
    serialize(mode === "produce" ? produceColdWeapon() : produceColdSlow()),
    { flag: "wx" },
  );
}
const bytes = readFileSync(snapshotFile);
const digest = createHash("sha256").update(bytes).digest("hex");
if (mode === "slowUse" || mode === "slowDecline") {
  consumeColdSlow(
    deserialize(bytes) as BattleRuntimeContinuation,
    mode === "slowUse",
  );
} else if (mode !== "produce" && mode !== "produceSlow") {
  assert(mode === "shield" || mode === "decline");
  consumeColdWeapon(
    deserialize(bytes) as BattleRuntimeContinuation,
    mode === "shield",
  );
}
process.stdout.write(JSON.stringify({ pid: process.pid, digest, mode }));
