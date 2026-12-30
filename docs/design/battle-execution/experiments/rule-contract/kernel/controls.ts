// Broken kernels, broken data and one broken host. Each must fail the scene
// that is named for it. How many other scenes notice says what a law is worth.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { UNWRITTEN } from "../prototype/settings";
import type { Core } from "../prototype/table";
import type { Save } from "../prototype/world";
import type { KernelOf } from "./host";
import { asCore, every, groups, others } from "./judges";
import { kernelOf } from "./kernel";

type Patch = readonly [from: string, to: string];
/** The kernel with exactly these pieces of its text replaced. */
function brokenKernel(name: string, patches: readonly Patch[]): KernelOf {
  const root = new URL("../../../../../../", import.meta.url);
  const folder = new URL("node_modules/.cache/rule-kernel/", root);
  mkdirSync(folder, { recursive: true });
  let code = readFileSync(new URL("kernel.ts", import.meta.url), "utf8");
  for (const [from, to] of patches) {
    if (code.split(from).length !== 2)
      throw new Error(`${name}: not exactly one place has ${from}`);
    code = code.replace(from, () => to);
  }
  for (const module of [
    "../prototype/identity",
    "../prototype/schema",
    "./host",
  ])
    code = code.replaceAll(
      `"${module}"`,
      JSON.stringify(fileURLToPath(new URL(module, import.meta.url))),
    );
  const file = new URL(`${name.replaceAll(/\W+/g, "-")}.ts`, folder);
  writeFileSync(file, code);
  return createRequire(import.meta.url)(fileURLToPath(file)).kernelOf;
}

const COLLECT =
  'const due = all.flatMap((event) => responses("after", event));';
type Control = Readonly<{ what: string; noticedBy: string; core: () => Core }>;
const kernel = (
  what: string,
  noticedBy: string,
  ...patches: readonly Patch[]
): Control => ({
  ...{ what, noticedBy },
  core: () => asCore(brokenKernel(what, patches)),
});

/** The four that the experiment had to have, and the boundary itself. */
const asked: readonly Control[] = [
  kernel(
    "Shield is offered on a miss",
    "a-miss-offers-nothing",
    [
      "pattern.kind !== event.kind ||",
      '(pattern.kind !== event.kind && !(pattern.kind === "attack_hit" && event.kind === "attack_missed")) ||',
    ],
    [
      "if (statement.kind !== kind) return [];",
      'if (statement.kind !== kind && event.kind !== "attack_missed") return [];',
    ],
  ),
  kernel("the order is reversed", "shield-declined-then-dodge", [
    "comesFirst(one, work)",
    "comesFirst(work, one)",
  ]),
  kernel("owed work is dropped with its source", "owed-share", [
    "(isOver(instance) && onlyEndsItself(operations))",
    "isOver(instance)",
  ]),
  kernel(
    "a question is identified by its position",
    "shield-declined-then-dodge installed backwards",
    [
      '["rule", instance.id, instance.at, index]',
      '["rule", host.rulesInForce().findIndex(({ id }) => id === instance.id), index]',
    ],
  ),
  kernel(
    "a later attack gets no values, as in the frozen interface",
    "shield-counts-in-a-later-native-attack",
    ["states: statements.filter(isTrueMeanwhile)", "states: []"],
  ),
  {
    what: "the published Shield gives 1 and not 5",
    noticedBy: "shield-counts-in-a-later-native-attack",
    core() {
      const core = asCore(kernelOf);
      const edit = (save: Save): Save => ({
        ...save,
        rules: JSON.parse(
          JSON.stringify(save.rules).replaceAll('"bonus":5', '"bonus":1'),
        ),
      });
      return {
        ...core,
        open: (save: Save, watch: never) => core.open(edit(save), watch),
        submit: (save: Save, id: string, answer: unknown) =>
          core.submit(edit(save), id, answer),
        look: (save: Save, id: string) => core.look(edit(save), id),
      } as unknown as Core;
    },
  },
  {
    what: "the host shows only what is already saved",
    noticedBy: "shield-leaves-nothing-to-dodge",
    core: () => asCore(kernelOf, { readsOnlyWhatIsSaved: true }),
  },
];

/** Then a question says only which clause of which rule asks it. */
const NO_CAUSE: Patch = ["path: [...event.path, [", "path: [["];

/** One law less in each. */
const laws: readonly Control[] = [
  kernel("ordered-hit's own order: every order is asked", "uncanny-dodge", [
    "(one) => comesFirst(one, work)",
    "() => false",
  ]),
  kernel("a tie is settled by installation", "turn-end-hold-first", [
    "if (free.length === 1) return free[0].work;",
    "return free.toSorted((a, b) => due.indexOf(a.work) - due.indexOf(b.work))[0].work;",
  ]),
  kernel("a change may come after the damage it changes", "free-dodge", [
    "if (one.changes?.some((amount) => other.reads?.includes(amount))) return true;",
    "",
  ]),
  kernel("a Reaction waits for the rest", "push-before-damage", [
    "return one.isReaction === true && !other.isReaction;",
    "return false;",
  ]),
  kernel(
    "no ruling between a save and a Reaction",
    "save-first-bane",
    [
      'if (one.ruled && other.isReaction) return one.ruled === "before_reactions";',
      "",
    ],
    [
      'if (other.ruled && one.isReaction) return other.ruled === "after_reactions";',
      "",
    ],
  ),
  kernel("an option for later needs a place", "nick-keeps-the-bonus-action", [
    "if (one.onlyGivesOptions || other.onlyGivesOptions)",
    "if (false)",
  ]),
  kernel("the same spell counts twice", "two-clerics-bless-one-fighter", [
    'if (instance.at === "" || !ruleOf(instance).spell) return false;',
    "return false;",
  ]),
  kernel(
    "what ends is gone before its work is collected",
    "fireball-on-a-bonded-pair",
    [COLLECT, `host.end(all.flatMap(endedBy));\n      ${COLLECT}`],
  ),
  kernel(
    "nobody asks again whether the event stands",
    "one-defence-is-enough",
    [
      "const done = new Set<string>();",
      "const done = new Set<string>();\n      let first: Event | undefined;",
    ],
    [
      "instead ? undefined : standing()",
      "instead ? undefined : (first ??= standing())",
    ],
  ),
  kernel(
    "nothing waits until the attack is over",
    "burned-after-being-pushed-away",
    ["waits: statement.wait !== undefined,", "waits: false,"],
  ),
  kernel(
    "an event concerns only the first creature",
    "feather-fall-chooses-two",
    ["left.flatMap((who) => who[many] ?? [])", "left[0][many]!"],
  ),
  kernel(
    "a change for one attack holds for all",
    "a-dodge-halves-only-the-attack",
    ["onlyFor !== happening ||", ""],
  ),
  kernel("a repeated save outlives its spell", "repeated-save-dropped", [
    "(isOver(instance) && onlyEndsItself(operations))",
    "false",
  ]),
  {
    what: "neither the battle's history nor the event names a question",
    noticedBy: "frozen wrong answers",
    core: () =>
      asCore(brokenKernel("no cause", [NO_CAUSE]), { forgetsHistory: true }),
  },
];

/** What a control changes: every scene and check that notices. */
function noticing(core: Core): readonly string[] {
  const seen = every.flatMap(({ id, judge }) => {
    const { problem, questions } = judge(core);
    if (problem && problem !== `${id} at ${UNWRITTEN[id]}`) return [id];
    if (UNWRITTEN[id]) return [];
    const reversed = judge(core, (count) =>
      Array.from({ length: count }, (_, at) => count - 1 - at),
    );
    return reversed.problem || !isDeepStrictEqual(questions, reversed.questions)
      ? [`${id} installed backwards`]
      : [];
  });
  const checks = others.flatMap(({ id, judge }) => {
    try {
      return judge(core) ? [id] : [];
    } catch {
      return [id];
    }
  });
  return [...seen, ...checks];
}

export function checkControls(
  report: (problem: string | undefined, line: string) => void,
) {
  const none = noticing(asCore(kernelOf));
  report(none[0], "the kernel itself: nothing notices");
  const isLawScene = new Set(groups.laws.map(({ id }) => id));
  const needed = new Set<string>();
  for (const control of [...asked, ...laws]) {
    const { what, noticedBy, core } = control;
    const seen = noticing(core());
    const ids = seen
      .map((one) => one.split(" installed ")[0])
      .filter((id) => isLawScene.has(id));
    if (laws.includes(control)) for (const id of ids) needed.add(id);
    report(
      seen.includes(noticedBy)
        ? undefined
        : `${what}: ${noticedBy} does not notice, but ${seen.join(", ") || "nothing"}`,
      `${what}. Noticed by ${noticedBy} and ${seen.length - 1} more, ${ids.length} of them law scenes`,
    );
  }
  // Either half of a name is enough to refuse the frozen wrong answers.
  for (const [what, core] of [
    ["the event", asCore(brokenKernel("no cause", [NO_CAUSE]))],
    ["the history", asCore(kernelOf, { forgetsHistory: true })],
  ] as const)
    report(
      others[0].judge(core),
      `questions without ${what} are noticed only by ${noticing(core).join(", ") || "nothing"}`,
    );
  const scenes = [...needed].toSorted();
  report(
    undefined,
    `${scenes.length} law scenes notice that one law is gone: ${scenes.join(", ")}`,
  );
}
