// The checks. Each prints what it did and exits 1 on any difference.
//   run.ts scenes            the frozen fight and the author's own scenes
//   run.ts orders [scene]    the same under every order of installation
//   run.ts restarts [scene]  a new process at every question
//   run.ts controls          broken Cores and missing rules must be noticed
//   run.ts identity          what a question is, and what may not decide anything
//   run.ts judge [scene]     every declared value of a frozen scene is read
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import * as realCore from "./core";
import type { Answer, Question } from "./core";
import { play, rulesIn, scenes, wrongAnswers } from "./frozen";
import type { Setup } from "./frozen";
import { checkIdentity } from "./identity-checks";
import { mutations } from "./mutations";
import { ownScenes, playOwn } from "./own-scenes";
import { documents, inputs, saved } from "./table";
import type { Core } from "./table";

const [what = "scenes", only] = process.argv.slice(2);
const chosen = scenes.filter(({ id }) => !only || id === only);
let failed = 0;
const report = (problem: string | undefined, line: string) => {
  if (problem) failed += 1;
  console.log(problem ? `FAIL ${problem}` : `ok   ${line}`);
};

function permutations<A>(items: readonly A[]): A[][] {
  if (items.length < 2) return [[...items]];
  return items.flatMap((item, index) =>
    permutations(items.toSpliced(index, 1)).map((rest) => [item, ...rest]),
  );
}
const own = (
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

function checkScenes() {
  let questions = 0;
  for (const scene of scenes) {
    const { problem, asked } = play(realCore, scene);
    questions += asked.length;
    report(problem, `${scene.id}, ${asked.length} questions`);
  }
  for (const scene of ownScenes)
    report(own(realCore, scene), `${scene.id} (own)`);
  console.log(`${scenes.length} frozen scenes, ${questions} questions`);
}

function checkOrders() {
  for (const scene of chosen) {
    const ids = (played: ReturnType<typeof play>) =>
      played.asked.map(({ question }) => question);
    const expected = ids(play(realCore, scene));
    const orders = permutations(rulesIn(scene));
    let problem: string | undefined;
    const compare = (played: ReturnType<typeof play>, order: string) => {
      problem ??=
        played.problem ??
        (isDeepStrictEqual(ids(played), expected)
          ? undefined
          : `${scene.id} asks something else installed ${order}`);
    };
    for (const installed of orders)
      compare(play(realCore, scene, { installed }), installed.join(", "));
    compare(play(realCore, scene, { reversed: true }), "backwards");
    report(problem, `${scene.id} in ${orders.length + 1} arrangements`);
  }
  for (const scene of ownScenes) {
    if (only && only !== scene.id) continue;
    const orders = permutations(scene.rules);
    const problems = orders.flatMap(
      (rules) => own(realCore, scene, rules) ?? [],
    );
    report(problems[0], `${scene.id} in ${orders.length} arrangements`);
  }
}

/** A frozen scene with one value changed must fail. */
function checkJudge() {
  let changed = 0;
  const unread: string[] = [];
  for (const scene of chosen)
    for (const { what, scene: wrong } of mutations(scene)) {
      changed += 1;
      if (!play(realCore, wrong).problem) unread.push(`${scene.id}: ${what}`);
    }
  for (const line of unread) report(line, line);
  console.log(`${changed} changed values, ${unread.length} not read`);
}

// ---- Restarts ----

const byDefault = (question: Question): Answer =>
  question.kind === "yes_no"
    ? true
    : question.kind === "choose"
      ? question.among[0].id
      : Array(question.count).fill(1);
/** Answers of the wrong form for the question that is open. */
const misshapen = (question: Question) => {
  const { id: to } = question;
  const answers: unknown[] = [null, "", "decline", 1, [], [0], [21], {}];
  if (question.kind === "yes_no") answers.push([1]);
  else answers.push(true, false);
  if (question.kind === "roll")
    answers.push(
      Array(question.count + 1).fill(1),
      Array(question.count).fill(1.5),
      Array(question.count).fill(question.sides + 1),
    );
  return answers.map((answer) => ({ to, answer }));
};

function inNewProcess(job: unknown): Promise<any> {
  const file = fileURLToPath(new URL("resume.ts", import.meta.url));
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["--import", "tsx", file], {
      stdio: ["pipe", "pipe", "inherit"],
    });
    let text = "";
    child.stdout.on("data", (part) => (text += part));
    child.on("error", reject);
    child.on("close", (code) =>
      code === 0
        ? resolve(JSON.parse(text))
        : reject(new Error(`exit ${code}`)),
    );
    child.stdin.end(JSON.stringify(job));
  });
}

async function checkRestarts() {
  // Every question that any scene asks, with an answer that fits it there.
  const everywhere = new Map(
    scenes.flatMap((scene) =>
      play(realCore, scene).asked.map(({ question }) => [
        question.id,
        { to: question.id, answer: byDefault(question) },
      ]),
    ),
  );
  let restarts = 0;
  let refusals = 0;
  for (const scene of chosen) {
    const played = play(realCore, scene);
    const seen = JSON.parse(
      JSON.stringify(inputs(realCore, played.first, played.inputs)),
    );
    const problems = await Promise.all(
      played.asked.map(async ({ save, question, given }) => {
        const wrong = [
          ...[...everywhere.values()].filter(({ to }) => to !== question.id),
          ...misshapen(question),
        ];
        const rest = played.inputs.slice(given);
        const result = await inNewProcess({ save, wrong, rest });
        restarts += 1;
        refusals += wrong.length;
        const place = `${scene.id} restarted at ${question.id}`;
        if (result.accepted.length > 0)
          return `${place} accepted ${JSON.stringify(result.accepted[0])}`;
        if (!result.unchanged) return `${place} changed the save`;
        return isDeepStrictEqual(result.seen, seen.slice(given))
          ? undefined
          : `${place} goes on differently`;
      }),
    );
    report(
      problems.find((problem) => problem),
      `${scene.id}, ${problems.length} new processes`,
    );
  }
  console.log(`${restarts} restarts, ${refusals} wrong answers`);
}

// ---- The frozen wrong answers ----

function wrongAnswerProblems(core: Core): string[] {
  const played = new Map(scenes.map((scene) => [scene.id, play(core, scene)]));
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

// ---- Controls ----

type Patch = readonly [from: string, to: string];
/** Core with exactly these pieces of its text replaced. */
function brokenCore(name: string, patches: readonly Patch[]): Core {
  const root = new URL("../../../../../../", import.meta.url);
  const folder = new URL(`node_modules/.cache/rule-contract/${name}/`, root);
  mkdirSync(folder, { recursive: true });
  const text = (file: string) =>
    readFileSync(new URL(file, import.meta.url), "utf8");
  let core = text("core.ts");
  for (const [from, to] of patches) {
    if (core.split(from).length !== 2)
      throw new Error(`${name}: not exactly one place has ${from}`);
    core = core.replace(from, () => to);
  }
  for (const file of ["schema.ts", "identity.ts"])
    writeFileSync(new URL(file, folder), text(file));
  writeFileSync(new URL("core.ts", folder), core);
  return createRequire(import.meta.url)(
    fileURLToPath(new URL("core.ts", folder)),
  );
}

const broken: readonly (readonly [string, string, readonly Patch[]])[] = [
  [
    "answers matched by position",
    "declined-then-sibling-attack",
    [
      ["if (now.question.id !== questionId)", "if (false)"],
      ["{ to: questionId, answer }", "{ to: now.question.id, answer }"],
    ],
  ],
  [
    "owed work dropped with its source",
    "owed-share",
    [
      [
        "(isOver(table, instance) && onlyEndsItself(statement.do))",
        "isOver(table, instance)",
      ],
    ],
  ],
  [
    "a save kept that could only end a spell already over",
    "repeated-save-dropped",
    [["(isOver(table, instance) && onlyEndsItself(statement.do))", "false"]],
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
      ["instance.until.attack === from.attack", "true"],
      ['"attack" in until && until.attack === id', "false"],
    ],
  ],
  [
    "the price taken on refusal",
    "declined-then-sibling-attack",
    [
      ["  if (!yes) return false;\n", ""],
      [
        "  return true;\n}\n\nfunction canPay",
        "  return yes === true;\n}\n\nfunction canPay",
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
  [
    "a change to this attack put after its damage",
    "free-dodge",
    [
      [
        'if (one.changesThisAttack && other.kind === "attack_damage") return true;',
        "",
      ],
    ],
  ],
  [
    "a question that does not say which event caused it",
    "declined-then-sibling-attack",
    [
      ["[history, ...path,", "[path,"],
      ['[["action", world.settled]]', '[["action"]]'],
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
        '["attack", attacker, target, action.weapon]',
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

/** Parts of the five rules whose absence no play can show. */
const REDUNDANT: Record<string, string> = {
  'warding_bond without within_feet {"kind":"within_feet","from":"me","to":"source","feet":60}':
    "beyond 60 feet the Bond itself is over",
};
const FIVE = [
  "shield",
  "rogue_uncanny_dodge",
  "hold_person",
  "warding_bond",
  "mastery_graze",
];
/** Every statement, condition and cost of a rule, each with the rule without it. */
function* withoutOnePart(rule: string) {
  const parts = ["statements", "if", "while", "pay"];
  function* lists(at: any, path: readonly string[]): Generator<string[]> {
    if (typeof at !== "object" || at === null) return;
    for (const [key, value] of Object.entries(at)) {
      if (parts.includes(key) && Array.isArray(value)) yield [...path, key];
      yield* lists(value, [...path, key]);
    }
  }
  const text = JSON.stringify(documents.get(rule));
  for (const path of lists(JSON.parse(text), [])) {
    const list = (of: any) => path.reduce((at, key) => at[key], of);
    for (const [index, part] of list(JSON.parse(text)).entries()) {
      const copy = JSON.parse(text);
      list(copy).splice(index, 1);
      const parent = path.slice(0, -1).reduce((at, key) => at[key], copy);
      const key = path[path.length - 1];
      if (parent[key].length === 0) {
        if (key === "statements") continue;
        if (key === "pay") parent.pay = "nothing";
        else delete parent[key];
      }
      const { kind, event, effect, when } = part;
      const said = effect ?? event ?? when ?? part;
      yield {
        part: `${kind ?? key} ${JSON.stringify(said)}`,
        published: new Map([...documents, [rule, copy]]),
      };
    }
  }
}

function checkControls() {
  const problemsWith = (core: Core, setup: Setup = {}) => {
    const problems = new Map<string, string>();
    for (const scene of scenes) {
      const { problem } = play(core, scene, setup);
      if (problem) problems.set(scene.id, problem);
    }
    if (setup.without) return problems;
    for (const scene of ownScenes) {
      const problem = own(core, scene, undefined, setup.published);
      if (problem) problems.set(scene.id, problem);
    }
    if (core !== realCore && problems.size === 0)
      for (const problem of wrongAnswerProblems(core))
        if (!problem.startsWith("not in this fight"))
          problems.set(problem.split(" ")[0], problem);
    return problems;
  };
  const noticed = (
    control: string,
    scene: string,
    problems: ReadonlyMap<string, string>,
  ) => {
    const problem = problems.get(scene);
    report(
      problem ? undefined : `${control} is not noticed by ${scene}`,
      `${control}. ${problems.size} differ. ${problem}`,
    );
  };
  const noticedByAny = (
    control: string,
    problems: ReadonlyMap<string, string>,
  ) => {
    const [first] = problems.values();
    if (first || !(control in REDUNDANT))
      report(
        first ? undefined : `${control}: nobody notices`,
        `${control}. ${problems.size} differ. ${first}`,
      );
    else console.log(`--   ${control}: ${REDUNDANT[control]}`);
  };
  for (const [control, scene, patches] of broken) {
    const core = brokenCore(control.replaceAll(/\W/g, "-"), patches);
    noticed(control, scene, problemsWith(core));
  }
  for (const [control, line, patches] of confused) {
    const core = brokenCore(control.replaceAll(/\W/g, "-"), patches);
    const problems = checkIdentity(core).flatMap(({ line, problem }) =>
      problem ? [[line, problem] as const] : [],
    );
    noticed(control, line, new Map(problems));
  }
  for (const [rule, from, to] of miswritten) {
    const text = JSON.stringify(documents.get(rule)).replaceAll(from, to);
    const published = new Map([...documents, [rule, JSON.parse(text)]]);
    noticedByAny(
      `${rule} written with ${to} for ${from}`,
      problemsWith(realCore, { published }),
    );
  }
  for (const rule of FIVE) {
    noticedByAny(`${rule} missing`, problemsWith(realCore, { without: rule }));
    for (const { part, published } of withoutOnePart(rule)) {
      const problems = problemsWith(realCore, { published });
      noticedByAny(`${rule} without ${part}`, problems);
    }
  }
}

if (what === "scenes") {
  checkScenes();
  const wrong = wrongAnswerProblems(realCore);
  const elsewhere = wrong.filter((line) => line.startsWith("not in"));
  for (const line of elsewhere) console.log(`--   ${line}`);
  const rest = wrong.filter((line) => !elsewhere.includes(line));
  report(
    rest[0],
    `${wrongAnswers.length - elsewhere.length} frozen wrong answers`,
  );
} else if (what === "orders") checkOrders();
else if (what === "restarts") void checkRestarts().then(finish);
else if (what === "controls") checkControls();
else if (what === "judge") checkJudge();
else if (what === "identity")
  for (const { line, problem } of checkIdentity(realCore))
    report(problem, line);
else throw new Error(`Unknown check: ${what}`);
function finish() {
  process.exitCode = failed ? 1 : 0;
}
finish();
