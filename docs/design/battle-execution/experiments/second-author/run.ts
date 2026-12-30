// Plays every scene with the predicted answers and prints where it left the
// prediction. Divergences are the result here, so they do not fail the run.
import { isDeepStrictEqual } from "node:util";
import * as attack from "../attack-lifecycle/attack";
import * as change from "../change-lifecycle/core";
import { attackPredictions, changePredictions } from "./predictions";
import type { Prediction } from "./predictions";
import { attackScenes, changeScenes, swings } from "./scenes";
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

function* nothingBegins(): change.Procedure<void> {}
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
      play(leaveOut ? nothingBegins : change.begin),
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

function report(name: string, prediction: Prediction, seen: Seen) {
  const found = differences(prediction, seen);
  console.log(`${found.length ? "DIFFERS" : "as predicted"}  ${name}`);
  for (const line of found) console.log(`    ${line}`);
  if (process.argv.includes("--prompts"))
    for (const prompt of seen.prompts) console.log(`      ? ${prompt}`);
}
const answersOf = ({ questions }: Prediction) =>
  questions.map(([, answer]) => answer);

console.log("Attack side");
for (const [name, scene] of Object.entries(attackScenes)) {
  const prediction: Prediction = Reflect.get(attackPredictions, name);
  report(name, prediction, playAttack(scene(), answersOf(prediction)));
}
console.log("\nChange side");
for (const [name, scene] of Object.entries(changeScenes)) {
  const prediction: Prediction = Reflect.get(changePredictions, name);
  report(name, prediction, playChange(scene, answersOf(prediction)));
}
