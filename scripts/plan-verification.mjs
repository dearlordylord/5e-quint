import assert from "node:assert/strict";
import { resolve } from "node:path";
import {
  affectedWorkspace,
  verificationPlan,
  workspaceTypecheckCommand,
} from "./affected-typecheck.mjs";

const args = process.argv.slice(2);
assert(
  (args.length === 2 || args.length === 4) &&
    args[0] === "--base" &&
    args[1] &&
    !args[1].startsWith("--") &&
    (args.length === 2 ||
      (args[2] === "--typechecks" &&
        ["packages", "workspace"].includes(args[3]))),
  "Usage: pnpm plan:verification --base <revision> [--typechecks packages|workspace]",
);
const workspace = affectedWorkspace(
  resolve(import.meta.dirname, ".."),
  args[1],
);
const typechecks = args[3] ?? "packages";
const workspaceCommand =
  typechecks === "workspace"
    ? workspaceTypecheckCommand(resolve(import.meta.dirname, ".."))
    : undefined;
process.stdout.write(
  `${JSON.stringify(verificationPlan(workspace, { typechecks, workspaceCommand }))}\n`,
);
