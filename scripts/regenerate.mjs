import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const step = (name, ...args) => ({ name, command: "pnpm", args });

export const REGENERATION_STEPS = [
  step("Surface Dhall JSON peers", "generate:surface-content-json"),
  step("Surface aggregates and publications", "generate:surface-publication"),
  step("Surface portable cases", "generate:surface-portable-cases"),
  step(
    "MCP continuation descriptor",
    "--filter",
    "@dnd/mcp",
    "generate:continuation-codec",
  ),
  step("Opaque Oracle schemas", "generate:opaque-oracle-schemas"),
  step("Opaque Oracle corpus", "write:opaque-oracle-corpus"),
  step(
    "Stat-block procedure pressure",
    "generate:stat-block-procedure-pressure",
  ),
  step(
    "Stat-block execution reconciliation",
    "generate:stat-block-execution-reconciliation",
  ),
  step(
    "RAW coverage reports",
    "exec",
    "node",
    "scripts/raw-coverage-check.cjs",
    "--write",
  ),
  step(
    "Rules-kernel coverage reports",
    "rules-kernel-coverage:check",
    "--write",
  ),
  step(
    "Unit-profile coverage reports",
    "unit-profile-coverage:check",
    "--write",
  ),
  step(
    "SDK/RAW integration inventory",
    "sdk-raw-integration-inventory:check",
    "--write",
  ),
  step(
    "Spell lifecycle owner manifest",
    "spell-lifecycle-owner-manifest:write",
  ),
  step("Authored-id site certificate", "check:authored-id-dispatch", "--write"),
];

export function runRegeneration(steps = REGENERATION_STEPS, report = console) {
  for (const { name, command, args } of steps) {
    report.log(`[regenerate] ${name}`);
    const result = spawnSync(command, args, { stdio: "inherit" });
    if (result.error || result.status !== 0) {
      const reason =
        result.error?.message ??
        (result.signal ? `signal ${result.signal}` : `exit ${result.status}`);
      report.error(`[regenerate] Failed generator: ${name} (${reason}).`);
      return { status: result.status ?? 1, signal: result.signal };
    }
  }
  report.log(
    "[regenerate] All generators completed. Review the generated diff.",
  );
  return { status: 0, signal: null };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  if (process.argv.length !== 2) {
    console.error("Usage: pnpm regenerate");
    process.exitCode = 64;
  } else {
    const result = runRegeneration();
    if (result.signal) process.kill(process.pid, result.signal);
    else process.exitCode = result.status;
  }
}
