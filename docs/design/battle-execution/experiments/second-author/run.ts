// Plays every scene with the predicted answers and prints where it left the
// prediction. Then replays what observations.ts records, with and without the
// rules under trial. It fails only if a scene no longer goes as recorded.
import { isDeepStrictEqual } from "node:util";
import * as attack from "../attack-lifecycle/attack";
import * as change from "../change-lifecycle/core";
import { attackObservations, changeObservations } from "./observations";
import type { Observation } from "./observations";
import { attackPredictions, changePredictions } from "./predictions";
import type { Prediction } from "./predictions";
import { attackScenes, bothCores, changeScenes, swings } from "./scenes";
import type { AttackScene, ChangeScene } from "./scenes";

type Seen = Readonly<{
  prompts: readonly string[];
  creatures: Readonly<Record<string, object>>;
  error?: string;
}>;
const ids = ["striker", "target", "second", "ally"];

function playAttack(
  scene: AttackScene,
  answers: readonly unknown[],
  leaveOut = false,
): Seen {
  const { creatures, mine, others = [], weapon = [] } = scene;
  const without = leaveOut ? mine : [];
  const rules = [...mine, ...others].filter(
    (rule) => !weapon.includes(rule) && !without.includes(rule),
  );
  const world: attack.World = {
    creatures: Object.fromEntries(
      ids.map((id) => [id, { hp: 22, maxHp: 22, ac: 15, ...creatures[id] }]),
    ),
    turn: 1,
    losses: {},
  };
  const prompts: string[] = [];
  let last = world;
  try {
    const { world: end } = attack.run(
      swings(scene, without),
      world,
      answers,
      rules,
      (p, w) => {
        prompts.push(p);
        last = w;
      },
    );
    return { prompts, creatures: end.creatures };
  } catch (error) {
    return { prompts, creatures: last.creatures, error: String(error) };
  }
}

// Leaves a rule out. One that says when it ends stays and never ends, because
// its absence would look the same as its end.
function* withoutMine<Facts>(
  rule: change.Rule<Facts>,
  start: Parameters<typeof change.begin<Facts>>[1],
): change.Procedure<void> {
  if (!rule.ends) return;
  const { ends: _ends, ...endless } = rule;
  yield* change.begin<Facts>(endless, start);
}

function playChange(
  { creatures, play }: ChangeScene,
  answers: readonly unknown[],
  leaveOut = false,
): Seen {
  const world: change.World = {
    creatures: Object.fromEntries(
      ids.map((id) => [
        id,
        { hp: 22, maxHp: 22, ac: 15, reaction: true, ...creatures[id] },
      ]),
    ),
    effects: [],
    next: 1,
    active: "striker",
    receipts: [],
  };
  const shown = (now: change.World) =>
    Object.fromEntries(
      ids.map((id) => [
        id,
        {
          ...now.creatures[id],
          effects: change.effectsOn(now, id).map(({ rule }) => rule.label),
        },
      ]),
    );
  const prompts: string[] = [];
  let last = world;
  try {
    const { world: end } = change.run(
      play(leaveOut ? withoutMine : change.begin),
      world,
      answers,
      {
        observe: (p, _index, w) => {
          prompts.push(p);
          last = w;
        },
      },
    );
    return { prompts, creatures: shown(end) };
  } catch (error) {
    return { prompts, creatures: shown(last), error: String(error) };
  }
}

export function differences({ questions, after }: Prediction, seen: Seen) {
  const found: string[] = [];
  const count = Math.max(questions.length, seen.prompts.length);
  for (let i = 0; i < count; i += 1) {
    const [expected] = questions[i] ?? [];
    const actual = seen.prompts[i];
    if (expected !== undefined && actual?.includes(expected)) continue;
    found.push(
      `question ${i + 1}: predicted ${expected ?? "none"}, asked ${actual ?? "none"}`,
    );
    break;
  }
  for (const [id, facts] of Object.entries(after)) {
    for (const [name, value] of Object.entries(facts)) {
      const now: unknown = Reflect.get(seen.creatures[id], name);
      if (!isDeepStrictEqual(now, value))
        found.push(
          `${id}.${name}: predicted ${JSON.stringify(value)}, is ${JSON.stringify(now)}`,
        );
    }
  }
  if (seen.error) found.push(seen.error);
  return found;
}

const answersOf = ({ questions }: Prediction) =>
  questions.map(([, answer]) => answer);
let unexplained = 0;

// `play` gets the answers and whether to leave the rules under trial out.
function report(
  name: string,
  prediction: Prediction,
  observation: Observation | undefined,
  hasMine: boolean,
  play: (answers: readonly unknown[], leaveOut: boolean) => Seen,
) {
  const found = differences(prediction, play(answersOf(prediction), false));
  const actual = observation ?? prediction;
  const seen = play(answersOf(actual), false);
  const left = differences(actual, seen);
  const control = hasMine
    ? differences(actual, play(answersOf(actual), true))
    : undefined;
  console.log(
    found.length === 0
      ? `as predicted    ${name}`
      : `DIFFERS ${observation?.fault ?? "UNEXPLAINED"}  ${name}`,
  );
  if (found.length > 0) {
    console.log(`    ${found[0]}`);
    if (observation) console.log(`    ${observation.why}`);
  }
  for (const line of left) console.log(`    NOT AS RECORDED ${line}`);
  if (left.length > 0 || (found.length === 0) !== (observation === undefined))
    unexplained += 1;
  if (control?.length === 0) {
    unexplained += 1;
    console.log("    NO CONTROL: the same play without my rules");
  } else if (control && process.argv.includes("--controls"))
    console.log(`    without my rules: ${control[0]}`);
  if (process.argv.includes("--prompts"))
    for (const prompt of seen.prompts) console.log(`      ? ${prompt}`);
}

console.log("Attack side");
for (const [name, scene] of Object.entries(attackScenes))
  report(
    name,
    Reflect.get(attackPredictions, name),
    Reflect.get(attackObservations, name),
    scene().mine.length > 0,
    (answers, leaveOut) => playAttack(scene(), answers, leaveOut),
  );
console.log("\nChange side");
for (const [name, scene] of Object.entries(changeScenes))
  report(
    name,
    Reflect.get(changePredictions, name),
    Reflect.get(changeObservations, name),
    true,
    (answers, leaveOut) => playChange(scene, answers, leaveOut),
  );
console.log("\nOne contract's damage inside the other");
const stopped = playAttack(bothCores, [[14], true, [4]]).error;
console.log(`compiles and stops: ${stopped}`);
if (!stopped?.startsWith("TypeError")) unexplained += 1;
if (unexplained > 0) {
  console.log(`\n${unexplained} scenes are not as recorded`);
  process.exitCode = 1;
}
