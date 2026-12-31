import { isDeepStrictEqual } from "node:util";
import { findings } from "../composition-series/mastery-and-miss/findings";
import { sets } from "../composition-series/mastery-and-miss/sets";
import type { Case } from "../composition-series/mastery-and-miss/sets";
import { attackCase } from "../composition-series/scenarios";
import type { Scene } from "../composition-series/scenarios";
import { resolveAttack, run, set } from "./attack";
import type { Attack, Procedure, Rules, World } from "./attack";
import { expected } from "./expectations";
import type { Question } from "./expectations";
import { addedPlays, frozenPlays } from "./plays";
import type { Play } from "./plays";
import {
  brutalStrike,
  cunningStrikeTrip,
  firesBurn,
  hellishRebuke,
  holyAura,
  rayAt,
  recklessAttack,
  releaseReadied,
  shield,
  sneakAttack,
  topple,
} from "./rules";

class Divergence extends Error {}

type Turn = Readonly<{
  body: () => Procedure<unknown>;
  questions: readonly Question[];
}>;

/** Plays the turns and stops at the first question that differs. */
function play(
  initial: World,
  rules: readonly Rules[],
  turns: readonly Turn[],
  lastAnswerIsIllegal = false,
) {
  let world = initial;
  let result: unknown;
  for (const [index, { body, questions }] of turns.entries()) {
    const at = (question: number) =>
      `turn ${index + 1}, question ${question + 1}`;
    let asked = 0;
    try {
      ({ world, result } = run(
        body(),
        { ...world, turn: index + 1 },
        questions.map(([, answer]) => answer),
        rules,
        (prompt, _world, question) => {
          if (lastAnswerIsIllegal && question === questions.length)
            throw new Divergence(
              `accepted the illegal answer, then asked "${prompt}"`,
            );
          const wanted = questions[question]?.[0] ?? "no more questions";
          if (prompt !== wanted)
            throw new Divergence(
              `${at(question)}: expected "${wanted}", asked "${prompt}"`,
            );
          asked = question + 1;
        },
      ));
    } catch (error) {
      if (error instanceof Divergence || !(error instanceof Error)) throw error;
      if (error.message.startsWith("Unused fixture answers"))
        throw new Divergence(
          `${at(asked)}: expected "${questions[asked][0]}", procedure ended`,
        );
      if (lastAnswerIsIllegal && asked === questions.length)
        return { world, result };
      throw new Divergence(`${at(asked - 1)}: ${error.message}`);
    }
  }
  if (lastAnswerIsIllegal) throw new Divergence("accepted the illegal answer");
  return { world, result };
}

function outcomeOf(attempt: () => void): string {
  try {
    attempt();
    return "pass";
  } catch (error) {
    if (error instanceof Divergence) return error.message;
    throw error;
  }
}

function check(
  world: World,
  after: Readonly<Record<string, Readonly<Record<string, unknown>>>>,
) {
  for (const [id, wanted] of Object.entries(after)) {
    const actual: Readonly<Record<string, unknown>> = world.creatures[id];
    for (const [key, value] of Object.entries(wanted)) {
      if (!isDeepStrictEqual(actual[key], value))
        throw new Divergence(
          `${id}.${key}: expected ${JSON.stringify(value)}, got ${JSON.stringify(actual[key])}`,
        );
    }
  }
}

function permutations<Item>(items: readonly Item[]): (readonly Item[])[] {
  if (items.length < 2) return [items];
  return items.flatMap((item, index) =>
    permutations(items.toSpliced(index, 1)).map((rest) => [item, ...rest]),
  );
}

type Report = Readonly<{ name: string; result: string; wanted: string }>;
export let orders = 0;

function everyOrder(
  rules: readonly Rules[],
  attempt: (rules: readonly Rules[]) => void,
): string {
  const [first, ...others] = permutations(rules).map((order) => {
    orders += 1;
    return outcomeOf(() => attempt(order));
  });
  return others.every((other) => other === first)
    ? first
    : `depends on registration: ${[...new Set([first, ...others])].join(" | ")}`;
}

function frozenCase(scene: Case, { rules, turns }: Play): string {
  return everyOrder(rules, (order) => {
    const { world } = play(
      scene.world,
      order,
      scene.turns.map(({ questions }, index) => ({
        body: turns[index],
        questions,
      })),
      scene.lastAnswerIsIllegal,
    );
    if (!scene.lastAnswerIsIllegal) check(world, scene.after);
  });
}

export const reports: Report[] = [];

for (const { mechanics, cases } of sets) {
  const key = mechanics.join("+");
  const plays = frozenPlays[key];
  if (Object.keys(plays).length !== cases.length)
    throw new Error(`${key} does not play every frozen case`);
  for (const scene of cases) {
    const name = `${key}: ${scene.name}`;
    const wanted =
      scene.role === "broken"
        ? findings[name]
        : // The frozen witness records the old order, which must now be refused.
          scene.role === "witness"
          ? 'turn 1, question 3: expected "flame Hellish Rebuke?", asked "flame Concentration DC 10 fails?"'
          : "pass";
    const result = frozenCase(scene, plays[scene.name]);
    reports.push({ name: `[${scene.role}] ${name}`, result, wanted });
  }
}

for (const [name, { world, questions, after }] of Object.entries(expected)) {
  const { rules, turns } = addedPlays[name as keyof typeof expected];
  const result = everyOrder(rules, (order) =>
    check(play(world, order, [{ body: turns[0], questions }]).world, after),
  );
  reports.push({ name: `[added] ${name}`, result, wanted: "pass" });
}

// The composition series writes its own expected questions, Hit Points and
// costs for the existing rules. Its generator lists responses and damage dice
// in registration order, so each scene uses the one order that is lawful here.
const pool = Symbol("Sneak Attack");
const attacking = (id: string, attacker: string, target: string) =>
  rayAt(id, attacker, target, 0);
const releaseRay = () =>
  releaseReadied(
    "ally",
    "swing readied Ray after failed save?",
    attacking("swing Ray", "ally", "striker"),
  );
const attackRules = {
  brutal: brutalStrike,
  topple: topple(16, releaseRay),
  sneak: sneakAttack(pool, 3),
  trip: cunningStrikeTrip(pool, 15, releaseRay),
  burn: firesBurn,
  aura: holyAura,
};
const tableRules = { shield, rebuke: hellishRebuke("target") };

function seriesCase(scene: Scene): string {
  const scenario = attackCase(scene);
  const has = (id: string) => scene.registration.some((rule) => rule === id);
  const mode = has("aura") ? "disadvantage" : has("sneak") && "advantage";
  const supplied: Rules = {
    modifier: () => () =>
      mode ? { name: "Supplied roll mode", mode } : undefined,
  };
  const own = scene.registration.flatMap((id) =>
    id in attackRules ? [attackRules[id as keyof typeof attackRules]] : [],
  );
  const table = scene.registration.flatMap((id) =>
    id in tableRules ? [tableRules[id as keyof typeof tableRules]] : [],
  );
  const swing = (rules: readonly Rules[]): Attack => ({
    id: "swing",
    attacker: "striker",
    target: "target",
    bonus: 8,
    flatDamage: 0,
    baseDamage: { name: "weapon", dice: { count: 1, sides: 6 } },
    rules: [...rules, supplied, recklessAttack],
    rollFacts: {
      strengthBased: has("brutal"),
      ownTurn: true,
      recklessAttackUsed: has("brutal"),
      brutalStrikeAvailable: has("brutal"),
    },
  });
  return everyOrder(own, (order) => {
    for (const responses of [table, table.toReversed()]) {
      const { world, result } = play(scenario.world, responses, [
        {
          body: function* () {
            return (yield* resolveAttack(swing(order)))?.dice;
          },
          questions: scenario.questions,
        },
      ]);
      scenario.verify(world, result, (label, actual, wanted) => {
        if (!isDeepStrictEqual(actual, wanted))
          throw new Divergence(
            `${label}: expected ${JSON.stringify(wanted)}, got ${JSON.stringify(actual)}`,
          );
      });
    }
  });
}

const both = [true, false];
const auraScenes = permutations([0, 1, 2]).flatMap((order) =>
  both.map(
    (auraEnds): Scene => ({
      registration: ["aura", "topple"],
      order,
      auraEnds,
    }),
  ),
);
const defended = (["decline", "block", "survive"] as const).flatMap((defense) =>
  ([undefined, "decline", "miss", "hit"] as const).flatMap((ready) =>
    both.flatMap((fails) =>
      both.map((useRebuke) => ({ defense, ready, fails, useRebuke })),
    ),
  ),
);
const series: Readonly<Record<string, readonly Scene[]>> = {
  "damage, Holy Aura and Topple in all six orders": auraScenes,
  "Brutal Strike, Topple, Shield, Rebuke, readied Ray": defended.flatMap(
    (choices) =>
      both.map(
        (damageFirst): Scene => ({
          registration: ["brutal", "topple", "shield", "rebuke"],
          damageFirst,
          ...choices,
        }),
      ),
  ),
  "Fire's Burn, Sneak Attack, Trip, Shield, Rebuke, readied Ray":
    defended.flatMap((choices) =>
      both.flatMap((useSneak) =>
        both.map(
          (useBurn): Scene => ({
            registration: ["burn", "sneak", "trip", "shield", "rebuke"],
            useSneak,
            useBurn,
            ...choices,
          }),
        ),
      ),
    ),
  "Holy Aura, Rebuke": both.map((auraEnds) => ({
    registration: ["aura", "rebuke"],
    auraEnds,
  })),
};
for (const [name, scenes] of Object.entries(series)) {
  const results = new Set(scenes.map(seriesCase));
  reports.push({
    name: `[series, ${scenes.length} variants] ${name}`,
    result: [...results].join(" | "),
    wanted: "pass",
  });
}

// Two rules that change one fact at one moment are a defect, not an order.
const claims = (ac: number): Rules => ({
  hit: () => () => set("target", { ac }),
});
reports.push({
  name: "[guard] two conflicting changes at one hit",
  result: everyOrder([claims(1), claims(2)], (order) => {
    const { world, questions } =
      expected["a natural 1 misses AC 5 and still Grazes"];
    play(world, order, [
      {
        body: () => resolveAttack(rayAt("swing", "striker", "target", 5)),
        questions: [[questions[0][0], [12]]],
      },
    ]);
  }),
  wanted: "turn 1, question 1: Two changes at one moment conflict.",
});
