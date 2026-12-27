import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";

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
const revision = run("git", ["rev-parse", "HEAD"]);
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
  "packages",
  "scripts",
]);
writeFileSync(
  destination,
  JSON.stringify({ revision, versions, eslint, candidate }, null, 2),
);
console.log(destination);
if (
  [eslint, candidate].some(
    (result) => result.signal || result.status === null || result.status > 1,
  )
)
  process.exitCode = 2;
