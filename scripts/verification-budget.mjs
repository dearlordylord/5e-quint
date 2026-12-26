import { availableParallelism, totalmem } from "node:os";

// The rest is for the editor, agents and focused checks, which take no share.
const BUDGET_PART_OF_MEMORY = 3 / 4;
// GOMAXPROCS and the MBT workers are 2 by default, and each has helpers. Four
// commands on a shared host with 12 cores were too many: two tests that take
// milliseconds alone ran into Vitest's limit of 5 s.
const CORES_PER_COMMAND = 4;

/** Enough for the types of one package or for single test files. */
const DEFAULT_NEED_GIB = 3;
/** Estimated peaks, by the command that the lock runs. The first match counts. */
const KNOWN_NEEDS_GIB = [
  [/@dnd\/surface\b.*\bcoverage\b|\bcoverage\b.*--shard surface\b/, 9],
  [/\brun (test:turbo|coverage:body|quality:(repair:)?body)\b/, 15],
  [/\bworkspace-quality-harness\.mjs\b/, 15],
  [/@dnd\/(battle-runtime|mcp) (run )?test\s*($|[;&|])/, 15],
  [/\brun typecheck:turbo\b|\b(typecheck-workspace|affected-typecheck)\b/, 6],
];

function thisMachine() {
  return {
    memory: Math.min(totalmem(), process.constrainedMemory() || Infinity),
    cores: availableParallelism(),
  };
}

function setting(env, name) {
  const value = env[name];
  if (value !== undefined && !/^[1-9][0-9]{0,3}$/.test(value))
    throw new Error(`${name} must be a whole number from 1 to 9999.`);
  return value === undefined ? undefined : Number(value);
}

/** What the machine can give, and what one command takes of it. */
export function readVerificationBudget(
  command,
  env = process.env,
  { memory, cores } = thisMachine(),
) {
  const budgetGib =
    setting(env, "DND_VERIFICATION_BUDGET_GIB") ??
    Math.max(1, Math.floor((memory / 1024 ** 3) * BUDGET_PART_OF_MEMORY));
  const commands =
    setting(env, "DND_VERIFICATION_COMMANDS") ??
    (env.CI ? 1 : Math.max(1, Math.floor(cores / CORES_PER_COMMAND)));
  const needGib =
    env.DND_VERIFICATION_NEED_GIB === "all"
      ? budgetGib
      : (setting(env, "DND_VERIFICATION_NEED_GIB") ??
        KNOWN_NEEDS_GIB.find(([pattern]) => pattern.test(command))?.[1] ??
        DEFAULT_NEED_GIB);
  // A command that needs more than the budget still runs, but alone.
  return { budgetGib, commands, needGib: Math.min(needGib, budgetGib) };
}

if (process.argv[1] === import.meta.filename) {
  try {
    const { budgetGib, commands, needGib } = readVerificationBudget(
      process.argv.slice(2).join(" "),
    );
    process.stdout.write(`${budgetGib}\n${commands}\n${needGib}\n`);
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 64;
  }
}
