import { isDeepStrictEqual } from "node:util";

import { resolveAttack, run } from "../../ordered-hit/core";
import type { Rules, World } from "../../ordered-hit/core";
import type { Combatant } from "./mechanics";
import { findings } from "./findings";
import { sets } from "./sets";
import type { Case } from "./sets";

class Divergence extends Error {}

function playCase(scene: Case): string {
  let world: World = scene.world;
  let illegalAnswerGiven = false;
  try {
    for (const [index, { play, questions }] of scene.turns.entries()) {
      const at = (question: number) =>
        `turn ${index + 1}, question ${question + 1}`;
      let asked = 0;
      try {
        ({ world } = run(
          play(),
          { ...world, turn: index + 1 },
          questions.map(([, answer]) => answer),
          {
            rules: scene.rules,
            observeQuestion(prompt, _world, question) {
              const expected = questions[question]?.[0] ?? "no more questions";
              if (illegalAnswerGiven)
                throw new Divergence(
                  `accepted the illegal answer, then asked "${prompt}"`,
                );
              if (prompt !== expected)
                throw new Divergence(
                  `${at(question)}: expected "${expected}", asked "${prompt}"`,
                );
              asked = question + 1;
              illegalAnswerGiven =
                scene.lastAnswerIsIllegal === true &&
                asked === questions.length;
            },
          },
        ));
      } catch (error) {
        if (error instanceof Divergence || !(error instanceof Error))
          throw error;
        if (error.message.startsWith("Unused fixture answers"))
          throw new Divergence(
            `${at(asked)}: expected "${questions[asked][0]}", procedure ended`,
          );
        if (illegalAnswerGiven) return "pass";
        throw new Divergence(`${at(asked - 1)}: ${error.message}`);
      }
    }
  } catch (error) {
    if (error instanceof Divergence) return error.message;
    throw error;
  }
  if (scene.lastAnswerIsIllegal) return "accepted the illegal answer";
  for (const [id, expected] of Object.entries(scene.after)) {
    const actual: Combatant = world.creatures[id];
    for (const [key, value] of Object.entries(expected)) {
      const found: unknown = Object.entries(actual).find(
        ([name]) => name === key,
      )?.[1];
      if (!isDeepStrictEqual(found, value))
        return `${id}.${key}: expected ${JSON.stringify(value)}, got ${JSON.stringify(found)}`;
    }
  }
  return "pass";
}

// Which rule fields does Core reach on each path? Each field reports its name.
function reachedFields(die: number): readonly string[] {
  const reached: string[] = [];
  const everyField: Rules = {
    rollSources: () => () => {
      reached.push("rollSources");
      return [];
    },
    *defend() {
      reached.push("defend");
    },
    *offer() {
      reached.push("offer");
      return undefined;
    },
    *damage() {
      reached.push("damage");
      return undefined;
    },
    *damageTaken() {
      reached.push("damageTaken");
    },
  };
  const creature = { hp: 22, maxHp: 22, ac: 15 };
  run(
    resolveAttack(
      {
        id: "probe",
        attacker: "striker",
        target: "target",
        bonus: 5,
        flatDamage: 3,
        baseDamage: { name: "weapon", dice: { count: 1, sides: 6 } },
      },
      [everyField],
      () => undefined,
    ),
    { creatures: { striker: creature, target: creature }, turn: 1, losses: {} },
    die + 5 >= 15 ? [[die], [4]] : [[die]],
    { rules: [everyField] },
  );
  return reached;
}

let unexpected = 0;
const unused = new Set(Object.keys(findings));
for (const { mechanics, lowestLevel, nestedAttacks, cases } of sets) {
  const set = mechanics.join("+");
  console.log(`${set} (level ${lowestLevel}, nested attacks ${nestedAttacks})`);
  for (const scene of cases) {
    const result = playCase(scene);
    const key = `${set}: ${scene.name}`;
    unused.delete(key);
    const recorded = findings[key] ?? "pass";
    const matches = result === recorded;
    if (!matches) unexpected += 1;
    console.log(
      `  ${matches ? "as recorded" : "UNRECORDED "} [${scene.role}] ${scene.name}: ${result}`,
    );
  }
}
const scenes = sets.map(({ cases }) => cases[0]);
console.log(
  JSON.stringify({
    layer: "fixture Core over Runtime resolveOrderedHit",
    sets: sets.length,
    scenesPassing: scenes.filter((scene) => playCase(scene) === "pass").length,
    reachedOnHit: reachedFields(12),
    reachedOnMiss: reachedFields(5),
    unexpected,
  }),
);
if (unexpected > 0 || unused.size > 0) process.exitCode = 1;
