// Broken Cores, wrong rules and rules with one part removed. Each must be
// noticed, a broken Core by the scene that was named for it.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import * as realCore from "./core";
import type { Answer } from "./core";
import { play } from "./frozen";
import { checkIdentity } from "./identity-checks";
import { lawScenes } from "./law-scenes";
import { ownScenes as firstOwn, playOwn } from "./own-scenes";
import { UNWRITTEN, furtherScenes, scenes, wrongAnswers } from "./settings";
import { decodeRule } from "./schema";
import { documents, saved } from "./table";
import type { Core } from "./table";

/** Every frozen scene that can be played to its end. */
export const playable = [...scenes, ...furtherScenes].filter(
  ({ id }) => !UNWRITTEN[id],
);
export const ownScenes = [...firstOwn, ...lawScenes];
export const own = (
  core: Core,
  scene: (typeof ownScenes)[number],
  rules?: Parameters<typeof playOwn>[2],
  published?: ReadonlyMap<string, unknown>,
) => {
  try {
    return playOwn(core, scene, rules, published);
  } catch (error) {
    return `${scene.id}: ${error}`;
  }
};

// ---- The frozen wrong answers ----

export function wrongAnswerProblems(core: Core): string[] {
  const played = new Map(
    playable.map((scene) => [scene.id, play(core, scene)]),
  );
  const names: Record<string, string> = {
    shield: "Shield",
    uncannyDodge: "Uncanny Dodge",
  };
  return wrongAnswers.flatMap(({ scene, at, submitted }) => {
    const here = played.get(scene);
    if (!here) return [`not in this fight: ${scene}`];
    const { meantFor, answer } = submitted;
    const offered = names[answer];
    // The question the answer was given to: here, or in a scene that asks it.
    const asked = [here, ...played.values()].flatMap(({ asked }) =>
      asked.filter(({ step }) => step === meantFor),
    );
    const meant = offered
      ? asked.find(({ question }) => question.about === offered)
      : asked[0];
    const value: Answer = offered
      ? true
      : answer === "decline"
        ? false
        : [Number(answer)];
    return here.asked
      .filter(({ step }) => step === at)
      .flatMap(({ save, question, answer: right }) => {
        // The second copy of a right answer arrives after the first.
        const twice = meantFor === at && meant?.question.id === question.id;
        const now = twice ? core.submit(save, question.id, right) : save;
        const before = JSON.stringify(now);
        try {
          core.submit(saved(now), meant!.question.id, value);
          return [`${scene} at ${at} accepts ${answer} meant for ${meantFor}`];
        } catch (error) {
          if (!(error instanceof core.Refused)) throw error;
        }
        return JSON.stringify(now) === before ? [] : [`${scene} changed`];
      });
  });
}

// ---- Broken Cores ----

type Patch = readonly [from: string, to: string];
/** Core with exactly these pieces of its text replaced. */
function brokenCore(name: string, patches: readonly Patch[]): Core {
  const root = new URL("../../../../../../", import.meta.url);
  const folder = new URL(`node_modules/.cache/rule-contract/${name}/`, root);
  mkdirSync(folder, { recursive: true });
  const text = (file: string) =>
    readFileSync(new URL(file, import.meta.url), "utf8");
  const files = ["core.ts", "truth.ts", "world.ts", "identity.ts", "schema.ts"];
  const core = Object.fromEntries(files.map((file) => [file, text(file)]));
  for (const [from, to] of patches) {
    const [file, another] = files.filter(
      (file) => core[file].split(from).length === 2,
    );
    if (!file || another)
      throw new Error(`${name}: not exactly one place has ${from}`);
    core[file] = core[file].replace(from, () => to);
  }
  for (const file of files) writeFileSync(new URL(file, folder), core[file]);
  return createRequire(import.meta.url)(
    fileURLToPath(new URL("core.ts", folder)),
  );
}

/** What is broken, the scene that notices, and how. */
const broken: readonly (readonly [string, string, readonly Patch[]])[] = [
  [
    "answers matched by position",
    "wrong answers",
    [
      ["if (now.question.id !== questionId)", "if (false)"],
      ["{ to: questionId, answer }", "{ to: now.question.id, answer }"],
    ],
  ],
  [
    "a question that does not say which event caused it",
    "wrong answers",
    [
      ["[history, ...path,", "[path,"],
      ['[["action", world.settled]]', '[["action"]]'],
    ],
  ],
  [
    "owed work dropped with its source",
    "owed-share",
    [
      [
        "(isOver(table, instance) && onlyEndsItself(operations))",
        "isOver(table, instance)",
      ],
    ],
  ],
  [
    "a save kept that could only end a spell already over",
    "repeated-save-dropped",
    [["(isOver(table, instance) && onlyEndsItself(operations))", "false"]],
  ],
  [
    "a tie settled by installation",
    "turn-end-hold-first",
    [
      [
        "if (free.length === 1) return free[0].work;",
        "if (free.length > 0) return due.find((one) => free.some(({ work }) => work === one))!;",
      ],
    ],
  ],
  [
    "a change for one attack applied to every attack",
    "reaction-already-spent",
    [
      [
        'if (until && "happening" in until && until.happening !== happening)',
        "if (false)",
      ],
      ['!(until && "happening" in until && until.happening === id)', "true"],
    ],
  ],
  [
    "the price taken on refusal",
    "declined-then-sibling-attack",
    [
      [
        "  if (yes) yield* payAndDo(table, cause, by, price, operations);",
        "  yield* payAndDo(table, cause, by, price, yes ? operations : []);",
      ],
    ],
  ],
  [
    "a Reaction that waits for the other consequences",
    "push-before-damage",
    [["return one.isReaction && !other.isReaction;", "return false;"]],
  ],
  [
    "one fixed reading of the Concentration save",
    "reaction-first-bane",
    [
      ['return reading === "save_first";', "return true;"],
      ['return reading === "reaction_first";', "return false;"],
    ],
  ],
  // An action is checked, proposed and only then paid for.
  [
    "a Reaction spell cast without its trigger",
    "not-a-lawful-action",
    [['if (spell!.time === "reaction") return `${id} needs its trigger`;', ""]],
  ],
  [
    "a slot paid for a target that cannot be chosen",
    "out-of-reach",
    [["if (wrong !== undefined)", "if (false)"]],
  ],
  [
    "an attack beyond reach",
    "not-a-lawful-action",
    [["distance(table, by, target) > 5", "distance(table, by, target) > 500"]],
  ],
  [
    "movement with a Speed of 0",
    "not-a-lawful-action",
    [
      [
        'isHelpless(table, id) || gifts(table, id, "no_speed").length > 0',
        "false",
      ],
    ],
  ],
  [
    "the slot expended before the spell can be countered",
    "counterspell-on-counterspell",
    [
      [
        "  else world.castWithSlot = [...world.castWithSlot, caster];",
        "  else {\n    world.castWithSlot = [...world.castWithSlot, caster];\n    slots[way] -= 1;\n  }",
      ],
      ["  if (way !== FREE) slots[way] -= 1;", ""],
    ],
  ],
  [
    "a countered spell that takes its slot for the turn",
    "counterspell-on-hold-person",
    [
      [
        "world.castWithSlot.filter((id) => id !== caster)",
        "world.castWithSlot",
      ],
    ],
  ],
  [
    "a Reaction spell that nobody can answer",
    "counterspell-on-shield",
    [
      [
        "  yield* before(table, proposed, undefined, () => event);",
        "  if (!effect) yield* before(table, proposed, undefined, () => event);",
      ],
    ],
  ],
  [
    "a cancelled spell that takes effect",
    "counterspell-on-counterspell",
    [["  if (proposed.cancelled) {", "  if (false) {"]],
  ],
  [
    "a cancelled attack that goes on",
    "sanctuary-new-target",
    [["  if (aimed.cancelled) {", "  if (false) {"]],
  ],
  // One event, several creatures.
  [
    "one target's damage and all it causes before the next target's",
    "fireball-blesser-saves-first",
    [
      [
        "  yield* deal(table, path, blows);\n  for (const [name",
        "  for (const blow of blows) yield* deal(table, path, [blow]);\n  for (const [name",
      ],
    ],
  ],
  [
    "each target's damage settled after the last one's is taken",
    "fireball-on-a-bonded-pair",
    [
      [
        "  for (const { blow, worked, path, fate } of fates) {",
        "  for (const { blow, path, fate } of fates) {\n    endWhatIsOver(table);\n    const worked = adjusted(table, blow);",
      ],
    ],
  ],
  [
    "an event of several creatures that concerns only the first",
    "feather-fall-chooses-two",
    [
      [
        "[many]: left.flatMap((who) => who[many] ?? [])",
        "[many]: left[0][many]!",
      ],
    ],
  ],
  [
    "two damages of one effect that don't know of each other",
    "two-damages-of-one-effect",
    [["left.get(to) ?? world.creatures[to]", "world.creatures[to]"]],
  ],
  // The same spell from two castings.
  [
    "the same spell counted twice",
    "two-clerics-bless-one-fighter",
    [
      [
        'if (instance.at === "" || !ruleOf(table, instance).spell) return false;',
        "return false;",
      ],
    ],
  ],
  [
    "the earliest casting instead of the most recent",
    "two-fire-shields-burn-once",
    [
      [
        "(one.since ?? 0) > (instance.since ?? 0)",
        "(one.since ?? 0) < (instance.since ?? 0)",
      ],
    ],
  ],
  // Order from what depends on what.
  [
    "a change to this attack put after its damage",
    "free-dodge",
    [
      [
        "if (one.changes.some((amount) => other.reads.includes(amount))) return true;",
        "",
      ],
    ],
  ],
  [
    "everything that lasts this attack put before its damage",
    "a-harmless-gift-has-no-place-before-the-damage",
    [
      [
        '            ? "damage_taken"\n            : undefined;',
        '            ? "damage_taken"\n            : "damage_taken";',
      ],
    ],
  ],
  [
    "a dependency read only from the outermost operation",
    "a-halving-behind-a-save-still-comes-first",
    [
      [
        "  everyOperation(operations).flatMap((one) => {",
        "  operations.flatMap((one) => {",
      ],
    ],
  ],
  [
    "flames at the hit and not after the attack",
    "fire-shield-outlives-its-caster",
    [["waits: statement.wait !== undefined,", "waits: false,"]],
  ],
  [
    "dice rolled against the dead",
    "no-flames-for-the-dead",
    [["if (![...whole, ...halved].some(alive)) return [];", ""]],
  ],
  [
    "a place asked for an option that changes nothing yet",
    "nick-keeps-the-bonus-action",
    [["one.onlyGivesOptions !== other.onlyGivesOptions", "false"]],
  ],
  // What is true is read in one way.
  [
    "a condition on a gift forgotten",
    "a-die-under-a-condition",
    [
      [
        "(statement.while ?? []).every((one) => holds(table, one, who))",
        "true",
      ],
    ],
  ],
  [
    "Resistance that does not know the attack",
    "resistance-for-one-attack",
    [
      [
        'gifts(table, to, "resistance", happening?.id)',
        'gifts(table, to, "resistance")',
      ],
    ],
  ],
  [
    "an end that hears only of damage taken",
    "a-die-under-a-condition",
    [
      [
        "return all.some((event) => concerned(",
        "return events.some((event) => concerned(",
      ],
    ],
  ],
  [
    "an answer to being killed outright",
    "killed-outright",
    [["    !outright,\n", "    true,\n"]],
  ],
  [
    "a limit for each rule and not for all that share it",
    "nick-keeps-the-bonus-action",
    [
      [
        "!world.usedThisTurn.includes(limitOf(id, oncePerTurn))",
        "!world.usedThisTurn.includes(limitOf(id, oncePerTurn + rule.id))",
      ],
    ],
  ],
];
/** Broken in what a question is. The line of identity-checks.ts that notices. */
const confused: readonly (readonly [string, string, readonly Patch[]])[] = [
  [
    "a question without the accepted answers before it",
    "the two offers are two questions",
    [["    table.history = digest(table.history, to, answer);\n", ""]],
  ],
  [
    "a question without the world its action began in",
    "the same roll in another world is another question",
    [["{ ...world, rules: world.rules.toSorted(byId) },", ""]],
  ],
  [
    "a digest that depends on the order of the instances",
    "every instance in another place changes nothing",
    [["{ ...world, rules: world.rules.toSorted(byId) }", "world"]],
  ],
  [
    "names joined into one text",
    "a / b attacks c is not a attacks b / c",
    [
      [
        '["attack", attacker, target, given.weapon]',
        "`${attacker} attacks ${target}`",
      ],
      ['["of", decider]', "0"],
    ],
  ],
  [
    "repeated ids accepted",
    "two instances with one id",
    [["if (twice !== undefined)", "if (false)"]],
  ],
];
/** Plausible mistakes that decode. Only a play can notice them. */
const miswritten: readonly (readonly [string, string, string])[] = [
  ["shield", '"before"', '"after"'],
  ["rogue_uncanny_dodge", '"after"', '"before"'],
  ["mastery_graze", '"this_item"', '"any"'],
];

// ---- Rules with one part removed ----

/** Parts whose absence no play here can show, and why. */
const REDUNDANT: Record<string, string> = {
  'warding_bond without within_feet {"kind":"within_feet","from":"me","to":"source","feet":60}':
    "beyond 60 feet the Bond itself is over",
  'fire_shield without within_feet {"kind":"within_feet","from":"me","to":"attacker","feet":5}':
    "no weapon here reaches further than 5 feet",
};
/** The twenty rules that this prototype is about, and what they needed. */
const RULES = [...documents.keys()];
/** Every part of a rule that can be left out, each with the rule without it. */
function* withoutOnePart(rule: string) {
  const inLists = ["statements", "if", "while", "pay", "do", "onFail"];
  const optional = [
    "wait",
    "oncePerTurn",
    "orNobody",
    "withoutModifier",
    "but",
    "morePerSlotLevel",
  ];
  function* parts(
    at: any,
    path: readonly (string | number)[] = [],
  ): Generator<readonly (string | number)[]> {
    if (typeof at !== "object" || at === null) return;
    for (const [key, value] of Object.entries(at)) {
      if (optional.includes(key)) yield [...path, key];
      if (inLists.includes(key) && Array.isArray(value))
        for (const index of value.keys()) yield [...path, key, index];
      yield* parts(value, [...path, Array.isArray(at) ? Number(key) : key]);
    }
  }
  const text = JSON.stringify(documents.get(rule));
  for (const path of parts(JSON.parse(text))) {
    const copy = JSON.parse(text);
    const last = path[path.length - 1];
    const parent = path.slice(0, -1).reduce((at, key) => at[key], copy);
    const part = parent[last];
    let label = `${last} ${JSON.stringify(part)}`;
    if (Array.isArray(parent)) {
      const key = path[path.length - 2];
      const { kind, event, effect, when } = part;
      label = `${kind ?? key} ${JSON.stringify(effect ?? event ?? when ?? part)}`;
      parent.splice(Number(last), 1);
      if (parent.length === 0) {
        const above = path.slice(0, -2).reduce((at, key) => at[key], copy);
        if (key === "statements" || key === "do") continue;
        if (key === "pay") above.pay = "nothing";
        else if (key !== "onFail") delete above[key];
      }
    } else delete parent[last];
    try {
      decodeRule(copy);
    } catch {
      continue;
    }
    yield { part: label, published: new Map([...documents, [rule, copy]]) };
  }
}

// ---- The jobs ----

export type Outcome = Readonly<{
  line: string;
  /** Nobody noticed. */
  problem?: string;
  /** Nobody can notice, for this reason. */
  redundant?: string;
}>;
const outcome = (control: string, seen: string | undefined): Outcome =>
  seen
    ? { line: `${control}. ${seen}` }
    : control in REDUNDANT
      ? { line: control, redundant: REDUNDANT[control] }
      : { line: control, problem: `${control}: nobody notices` };

/** The first scene that differs, of those that could. */
function firstDifference(published: ReadonlyMap<string, unknown>) {
  for (const scene of playable) {
    try {
      const { problem } = play(realCore, scene, { published });
      if (problem) return problem;
    } catch (error) {
      // The scene starts with something that this text no longer begins.
      return `${scene.id} can't be set up: ${error}`;
    }
  }
  for (const scene of ownScenes) {
    const problem = own(realCore, scene, undefined, published);
    if (problem) return problem;
  }
  return undefined;
}
const folderOf = (control: string) => control.replaceAll(/\W/g, "-");

/** Names of independent jobs, so that they can run side by side. */
export const jobs: ReadonlyMap<string, () => readonly Outcome[]> = new Map([
  [
    "cores",
    () => [
      ...broken.map(([control, scene, patches]) => {
        const core = brokenCore(folderOf(control), patches);
        const frozen = playable.find(({ id }) => id === scene);
        const mine = ownScenes.find(({ id }) => id === scene);
        const seen =
          scene === "wrong answers"
            ? wrongAnswerProblems(core)[0]
            : frozen
              ? play(core, frozen).problem
              : own(core, mine!);
        return outcome(control, seen);
      }),
      ...confused.map(([control, line, patches]) => {
        const checked = checkIdentity(brokenCore(folderOf(control), patches));
        const seen = checked.find((one) => one.line === line)!.problem;
        return outcome(control, seen);
      }),
      ...miswritten.map(([rule, from, to]) => {
        const text = JSON.stringify(documents.get(rule));
        const wrong = JSON.parse(text.replaceAll(from, to));
        return outcome(
          `${rule} written with ${to} for ${from}`,
          firstDifference(new Map([...documents, [rule, wrong]])),
        );
      }),
    ],
  ],
  ...RULES.map(
    (rule) =>
      [
        rule,
        () =>
          [...withoutOnePart(rule)].map(({ part, published }) =>
            outcome(`${rule} without ${part}`, firstDifference(published)),
          ),
      ] as const,
  ),
]);
