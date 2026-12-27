import assert from "node:assert/strict";
import { resolve } from "node:path";
import { affectedWorkspace, verificationPlan } from "./affected-typecheck.mjs";

const args = process.argv.slice(2);
assert(
  args.length === 2 && args[0] === "--base" && args[1],
  "Usage: pnpm plan:verification --base <revision>",
);
const workspace = affectedWorkspace(
  resolve(import.meta.dirname, ".."),
  args[1],
);
process.stdout.write(`${JSON.stringify(verificationPlan(workspace))}\n`);
