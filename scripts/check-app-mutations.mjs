import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  checkMutationFiles,
  mutationPolicyFiles,
} from "./check-mutation-policy.mjs";

const root = fileURLToPath(new URL("../", import.meta.url)).replace(/\/$/, "");
const files = execFileSync(
  "git",
  [
    "ls-files",
    "--cached",
    "--others",
    "--exclude-standard",
    "packages/app/src",
  ],
  {
    cwd: root,
    encoding: "utf8",
  },
)
  .trim()
  .split("\n")
  .map((file) => resolve(root, file));
const diagnostics = checkMutationFiles(
  resolve(root, "packages/app/tsconfig.json"),
  mutationPolicyFiles(root, files),
);
console.log(JSON.stringify(diagnostics));
if (diagnostics.length) process.exitCode = 1;
