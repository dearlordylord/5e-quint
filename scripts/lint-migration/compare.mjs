import { spawnSync } from "node:child_process";
import { writeFileSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";

// This experiment never changes the enforced lint configuration.
const [candidateConfig, oxlint, destination = "/tmp/dnd-lint-comparison.json"] =
  process.argv.slice(2);
if (!candidateConfig || !oxlint)
  throw new Error(
    "Usage: compare.mjs <candidate-config> <oxlint-executable> [report]",
  );
if (process.env.DND_RESOURCE_LOCK_KIND !== "broad")
  throw new Error("Run under the shared broad resource lock");
const run = (command, args) => {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    maxBuffer: 128 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  return {
    command,
    args,
    status: result.status,
    signal: result.signal,
    stdout: result.stdout,
    stderr: result.stderr,
  };
};
const lock = run("scripts/assert-resource-lock.sh", ["broad"]);
if (lock.status !== 0) throw new Error(lock.stderr);
const candidateSha256 = createHash("sha256")
  .update(readFileSync(candidateConfig))
  .digest("hex");
const revision = run("git", ["rev-parse", "HEAD"]);
const dirty = run("git", ["status", "--porcelain"]);
const versions = {
  eslint: run("pnpm", ["exec", "eslint", "--version"]),
  oxlint: run(oxlint, ["--version"]),
};
const eslint = run("pnpm", ["exec", "eslint", ".", "--format", "json"]);
const candidate = run(oxlint, [
  "--config",
  candidateConfig,
  "--type-aware",
  "--format",
  "json",
  ".",
]);
writeFileSync(
  destination,
  JSON.stringify(
    {
      revision,
      dirty,
      candidateConfig,
      candidateSha256,
      versions,
      eslint,
      candidate,
    },
    null,
    2,
  ),
);
console.log(destination);
if (
  [eslint, candidate].some(
    (result) => result.signal || result.status === null || result.status > 1,
  )
)
  process.exitCode = 2;

try {
  const eslintResults = JSON.parse(eslint.stdout);
  const oxlintResults = JSON.parse(candidate.stdout);
  if (
    !Array.isArray(eslintResults) ||
    !Array.isArray(oxlintResults.diagnostics)
  )
    throw new Error("Unexpected diagnostic format");
} catch (error) {
  console.error("Comparison unavailable:", error.message);
  process.exitCode = 2;
}
