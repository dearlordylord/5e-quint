import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { checkExplicitCallResults } from "./eslint-rules/domain-native-session.mjs";
import { filterTypedDiscardDiagnostics } from "./eslint-rules/typed-discard-exemptions.mjs";
import {
  checkMutationFiles,
  mutationPolicyFiles,
} from "./check-mutation-policy.mjs";
import { inlineSuppressionDiagnostics } from "./check-inline-suppressions.mjs";

export function candidateStatus(report, semantic, mutations, suppressions) {
  const diagnostics = filterTypedDiscardDiagnostics(
    report.diagnostics,
    semantic.exemptions,
  );
  return {
    diagnostics,
    failed:
      diagnostics.length > 0 ||
      semantic.diagnostics.length > 0 ||
      mutations.length > 0 ||
      suppressions.length > 0,
  };
}

export function suppressionPolicyFiles(files) {
  return files.filter(
    (file) =>
      /^packages\/(mcp|surface)\/.*\.(ts|tsx|mts|cts|js|mjs|cjs)$/.test(file) &&
      !/^packages\/surface\/content\//.test(file) &&
      !/(?:^|\/)(?:node_modules|dist|build|coverage|\.output|\.audit|\.artifacts|\.scratch|\.agents|\.quint-cache|\.references|\.turbo|\.worktrees)\//.test(
        file,
      ) &&
      !/\.gen\./.test(file),
  );
}

export function runCandidate(
  root,
  paths = ["."],
  semanticCheck = checkExplicitCallResults,
) {
  const fix = paths.includes("--fix");
  paths = paths.filter((path) => path !== "--fix");
  if (paths.length === 0) paths = ["."];
  const result = spawnSync(
    "pnpm",
    [
      "exec",
      "oxlint",
      "--type-aware",
      "--config",
      "oxlint.config.ts",
      "--format",
      "json",
      "--report-unused-disable-directives",
      ...(fix ? ["--fix"] : []),
      ...paths,
    ],
    { cwd: root, encoding: "utf8", maxBuffer: 128 * 1024 * 1024 },
  );
  if (result.error) throw result.error;
  if (![0, 1].includes(result.status))
    throw new Error(result.stderr || result.stdout);
  const report = JSON.parse(result.stdout);
  if (
    !Array.isArray(report.diagnostics) ||
    !Number.isInteger(report.number_of_files) ||
    report.number_of_files < 1
  )
    throw new Error("Oxlint did not report a nonempty file inventory");
  const listed = spawnSync(
    "git",
    [
      "ls-files",
      "-z",
      "--cached",
      "--others",
      "--exclude-standard",
      "--",
      ...paths,
    ],
    { cwd: root, encoding: "utf8" },
  );
  if (listed.error) throw listed.error;
  if (listed.status !== 0) throw new Error(listed.stderr);
  const files = [...new Set(listed.stdout.split("\0").filter(Boolean))];
  const semantic = semanticCheck(root);
  const mutationFiles = mutationPolicyFiles(
    root,
    files.map((file) => resolve(root, file)),
  );
  const mutations = mutationFiles.length
    ? checkMutationFiles(
        resolve(root, "packages/app/tsconfig.json"),
        mutationFiles,
      )
    : [];
  const suppressions = inlineSuppressionDiagnostics(
    suppressionPolicyFiles(files).map((file) => resolve(root, file)),
  );
  return {
    ...report,
    ...candidateStatus(report, semantic, mutations, suppressions),
    semantic: semantic.diagnostics,
    mutations,
    suppressions,
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const root = fileURLToPath(new URL("../", import.meta.url)).replace(
    /\/$/,
    "",
  );
  const result = runCandidate(
    root,
    process.argv.slice(2).length ? process.argv.slice(2) : ["."],
  );
  console.log(JSON.stringify(result, null, 2));
  if (result.failed) process.exitCode = 1;
}
