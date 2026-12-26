import { availableParallelism, totalmem } from "node:os";

// "Measured" below is the highest sum of PSS over a command's processes, taken
// every 5 s in December 2026 on the shared Linux host with 12 cores and 58 GB.

// Assumed. The rest is for the editor, agents and focused checks, which take no
// share.
const BUDGET_PART_OF_MEMORY = 3 / 4;
// Measured on the shared host: with four commands at once, two tests that take
// milliseconds alone ran into Vitest's limit of 5 s. Assumed: two are fine.
const CORES_PER_COMMAND = 6;

/**
 * For a script or a shell chain that names nothing below. Measured: such chains
 * of other sessions took 1.7 to 5.6.
 */
const DEFAULT_NEED_GIB = 6;
/** The need of one step of a command. The first match counts. */
const KNOWN_NEEDS_GIB = [
  // Surface coverage: reported from another machine, with 16 cores and 30 GB.
  [/@dnd\/surface\b.*\bcoverage\b|\bcoverage\b.*--shard surface\b/, 9],
  // Coverage: reported from that machine, with five workers.
  [/(\s|--|:)coverage(?![\w./-])|\bworkspace-quality-harness\.mjs\b/, 15],
  [/\brun quality:(repair:)?body\b/, 15],
  // Measured: 6.3 for a single test of it, which builds and packs the client.
  [/\bconsumer-distribution\.test\.ts\b/, 7],
  // Named test files. Measured: 0.9 for one and 0.7 for three.
  [/(^|[\s"'=])[^\s"'*]+\.(test|spec)\.[cm]?[jt]sx?(?![\w.-])/, 3],
  // The full suite of battle-runtime. Measured: 2.0 with its one worker.
  [
    /\bpnpm (--filter|-F|-C|--dir)[ =]["']?(@dnd\/|(\S*\/)?packages\/)battle-runtime["']? (run )?test(?![\w.:-])/,
    4,
  ],
  // Any other test run without a file. Assumed: MCP's suite was at 3.6 after 14
  // minutes and was never measured to its end.
  [
    /(?<![\w.-])vitest(?![\w.-])|\b(p?npm|yarn|turbo)\b.*\s(t|test(:turbo)?)(?![\w.:-])|\s--test\b/,
    15,
  ],
  // The model-based suite. Measured: 3.2 with the default number of workers.
  [/\bpnpm (-s |--silent )?(run )?mbt(:body)?(?![\w.:/-])/, 4],
  // The types of the whole workspace in one process. Measured: 6.8.
  [
    /\btsconfig\.workspace\.json\b|\b(typecheck:turbo|typecheck-workspace|affected-typecheck)\b/,
    7,
  ],
  // The types of several packages. Reported from the machine above.
  [/\s(-r|--recursive)\s.*\btypecheck\b|\bturbo\b.*\stypecheck\b/, 6],
  [/(--filter|-F)[ =].*(--filter|-F)[ =].*\stypecheck\b/, 6],
  [/(--filter|-F)[ =]["']?(\S*[*{]|\.{3}|\S+\.{3})\S*.*\stypecheck\b/, 6],
  // The types of one package. Measured: 3.6 for battle-runtime.
  [/\stypecheck(?![\w.:-])|(?<![\w.-])tsc(?![\w.-])/, 4],
];

/** The largest known need among the steps of a command. */
function needOf(command) {
  const needs = command
    .replace(/--exclude[ =]\S+/g, "")
    .split(/[;&|\n]+/)
    .flatMap(
      (step) =>
        KNOWN_NEEDS_GIB.find(([pattern]) => pattern.test(step))?.[1] ?? [],
    );
  return needs.length === 0 ? DEFAULT_NEED_GIB : Math.max(...needs);
}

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

function isCi({ CI = "" }) {
  return !["", "0", "false"].includes(CI.toLowerCase());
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
    (isCi(env) ? 1 : Math.max(1, Math.floor(cores / CORES_PER_COMMAND)));
  const needGib =
    env.DND_VERIFICATION_NEED_GIB === "all"
      ? budgetGib
      : (setting(env, "DND_VERIFICATION_NEED_GIB") ?? needOf(command));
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
