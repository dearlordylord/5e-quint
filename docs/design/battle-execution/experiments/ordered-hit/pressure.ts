import { suppliedAdjacentSight } from "./fixture-observer-sight";
import assert from "node:assert/strict";

import {
  resolveAttack,
  run,
  update,
  yesNo,
  type Attack,
  type Rules,
  type World,
} from "./core";
import { cunningStrikeTrip } from "./cunning-strike-trip";
import { firesBurn } from "./fires-burn";
import { hellishRebuke, holyAura, shield, topple } from "./rules";
import { sneakAttack } from "./sneak-attack";

// Run with pnpm exec tsx docs/design/battle-execution/experiments/ordered-hit/pressure.ts.
function* permutations<T>(options: readonly T[]): Generator<T[]> {
  if (options.length === 0) yield [];
  for (const [index, option] of options.entries()) {
    const remaining = options.filter((_, position) => position !== index);
    for (const rest of permutations(remaining)) yield [option, ...rest];
  }
}

type DialogueStep = readonly [prompt: string, answer: unknown];

function play(
  attack: Attack,
  rules: readonly Rules[],
  world: World,
  dialogue: readonly DialogueStep[],
  observe?: (world: World, index: number) => void,
) {
  return run(
    resolveAttack(attack, rules, (_, sources) =>
      Object.fromEntries(sources.map(({ name, dice }) => [name, dice])),
    ),
    world,
    dialogue.map(([, answer]) => answer),
    {
      rules,
      observeQuestion(question, world, index) {
        assert.equal(question, dialogue[index]?.[0], `Question ${index + 1}`);
        observe?.(world, index);
      },
    },
  );
}

const base = { hp: 40, maxHp: 40, ac: 15, reaction: true, slot: true };
const shot = {
  id: "shot",
  attacker: "a",
  target: "b",
  bonus: 7,
  rollSources: [{ source: "Supplied shot advantage", mode: "advantage" }],
  flatDamage: 4,
  baseDamage: { name: "weapon", dice: { count: 1, sides: 6 } },
} satisfies Attack;
const melee = { ...shot, id: "melee", rollSources: undefined };
const meleeWorld: World = {
  creatures: {
    a: base,
    b: { ...base, aura: { id: "aura", dc: 17 } },
    ally: base,
  },
  turn: 1,
  losses: {},
};
const meleeRules = { Topple: topple("ally"), "Holy Aura": holyAura };
const meleeSteps = {
  damage: [
    ["melee damage weapon", [4]],
    ["melee Concentration DC 10 at Advantage fails?", true],
  ],
  Topple: [
    ["melee Topple?", true],
    ["melee Topple Constitution DC 16 fails?", true],
    ["melee readied Ray after failed save?", true],
    ["melee Ray attack", [17]],
    ["melee Ray damage Ray of Frost", [5]],
  ],
  "Holy Aura": [["melee Holy Aura Constitution DC 17 fails?", true]],
} satisfies Record<string, DialogueStep[]>;
type MeleeOffer = keyof typeof meleeRules;
const meleeOffers: MeleeOffer[] = ["Topple", "Holy Aura"];
const legalOrders = [...permutations([...meleeOffers, "damage"] as const)];

function checkMeleeOrders() {
  for (const offer of meleeOffers) {
    const damageSteps =
      offer === "Topple" ? meleeSteps.damage.slice(0, 1) : meleeSteps.damage;
    const { world } = play(melee, [meleeRules[offer]], meleeWorld, [
      ["melee attack", [9]],
      ["melee damage first?", true],
      ...damageSteps,
      ...meleeSteps[offer],
    ]);
    assert.equal(world.creatures.b.hp, 32);
  }

  let completeRuns = 0;
  for (const registration of permutations(meleeOffers)) {
    const offered = ["damage", ...registration];
    const orderQuestion = `melee order hit consequences (${offered.map((name, index) => `${index}: ${name}`).join(", ")})`;
    for (const selected of legalOrders) {
      const positions = selected.map((name) => offered.indexOf(name));
      const dialogue: DialogueStep[] = [
        ["melee attack", [9]],
        [orderQuestion, positions],
        ...selected.flatMap((name) => meleeSteps[name]),
      ];
      const { world } = play(
        melee,
        registration.map((name) => meleeRules[name]),
        meleeWorld,
        dialogue,
        (state, index) => {
          if (dialogue[index][0] !== meleeSteps["Holy Aura"][0][0]) return;
          const damageHappened =
            selected.indexOf("damage") < selected.indexOf("Holy Aura");
          assert.equal(state.creatures.b.hp, damageHappened ? 32 : 40);
          assert.equal(
            state.creatures.b.aura?.id,
            damageHappened ? undefined : "aura",
          );
        },
      );
      assert.deepEqual(world.losses, { melee: 8, "melee Ray": 5 });
      assert.equal(world.creatures.a.hp, 35);
      assert.equal(world.creatures.b.hp, 32);
      assert.equal(world.creatures.a.blinded, true);
      assert.equal(world.creatures.b.prone, true);
      assert.equal(world.creatures.b.aura, undefined);
      assert.equal(world.creatures.ally.reaction, false);
      completeRuns++;
    }
  }

  const orderQuestion =
    "melee order hit consequences (0: damage, 1: Topple, 2: Holy Aura)";
  const invalidOrders = [
    [0, 1, 1],
    [0, 1],
    [0, 1, 3],
    [0, 1, "2"],
    [0, , 2],
  ];
  for (const invalid of invalidOrders) {
    assert.throws(
      () =>
        play(melee, Object.values(meleeRules), meleeWorld, [
          ["melee attack", [9]],
          [orderQuestion, invalid],
        ]),
      (error) =>
        error instanceof Error &&
        error.message === `Invalid fixture answer: ${orderQuestion}`,
    );
  }

  console.log("Melee ordering", {
    twoItemControls: meleeOffers.length,
    distinctLegalOrders: legalOrders.length,
    registrationOrders: 2,
    completeRuns,
    invalidOrdersRejectedAtQuestion: invalidOrders.length,
  });
}

function checkEqualLabels() {
  const rules: Rules[] = ["a", "b"].map((owner) => ({
    *offer() {
      return {
        name: "Resolve effect",
        *resolve() {
          if (yield* yesNo(`melee apply effect for ${owner}?`)) {
            yield* update(owner, (creature) => ({
              ...creature,
              blinded: true,
            }));
          }
        },
      };
    },
  }));
  const { world } = play(melee, rules, meleeWorld, [
    ["melee attack", [9]],
    [
      "melee order hit consequences (0: damage, 1: Resolve effect, 2: Resolve effect)",
      [2, 0, 1],
    ],
    ["melee apply effect for b?", true],
    ["melee damage weapon", [4]],
    ["melee apply effect for a?", false],
  ]);
  assert.deepEqual(world.losses, { melee: 8 });
  assert.equal(world.creatures.b.blinded, true);
  assert.equal(world.creatures.a.blinded, undefined);
}

const sneakGrant = Symbol();
const fireGrant = Symbol();
const shotRules = {
  "Sneak Attack": sneakAttack(sneakGrant, 3),
  "Fire's Burn": firesBurn(fireGrant),
  Trip: cunningStrikeTrip(sneakGrant, {
    dc: 15,
    holder: "ally",
    targetIsLargeOrSmaller: true,
  }),
  "Hellish Rebuke": hellishRebuke("b", { a: suppliedAdjacentSight }),
  Shield: shield,
};
type ShotRule = keyof typeof shotRules;
const shotRuleNames = Object.keys(shotRules) as ShotRule[];
const behaviorLevels = {
  "Weapon attack": 1,
  "Sneak Attack": 1,
  "Fire's Burn": 1,
  Trip: 5,
  "Hellish Rebuke": 1,
  Shield: 1,
  "Readied Ray of Frost": 1,
  Topple: 1,
  "Holy Aura": 15,
};

function* shotConfigurations() {
  const uses = ["spent", "decline", "accept"] as const;
  for (const sneak of uses)
    for (const burn of uses)
      for (const defense of [
        "decline",
        "shieldMiss",
        "shieldHit",
        "unavailable",
      ] as const)
        for (const trip of sneak === "accept" && defense !== "shieldMiss"
          ? (["decline", "save", "fail", "rayMiss", "rayHit"] as const)
          : (["none"] as const))
          for (const rebuke of defense === "decline" ? [false, true] : [false])
            yield { sneak, burn, defense, trip, rebuke };
}

const configurations = [...shotConfigurations()];

function checkShot(
  registration: readonly ShotRule[],
  { sneak, burn, defense, trip, rebuke }: (typeof configurations)[number],
) {
  const initial: World = {
    creatures: {
      a: { ...base, fireBurnUses: burn === "spent" ? 0 : 1 },
      b: { ...base, reaction: defense !== "unavailable" },
      ally: base,
    },
    losses: {},
    turn: 1,
    sneakUsed: sneak === "spent" ? 1 : undefined,
  };
  const hit = defense !== "shieldMiss";
  const shieldCast = defense === "shieldMiss" || defense === "shieldHit";
  const sneakUse = hit && sneak === "accept";
  const burnUse = hit && burn === "accept";
  const tripUse = sneakUse && trip !== "decline";
  const rayRelease = trip === "rayHit" || trip === "rayMiss";
  const prone = trip === "fail" || rayRelease;
  const dialogue: DialogueStep[] = [
    ["shot attack (advantage)", [defense === "shieldHit" ? 14 : 9, 2]],
  ];
  const rolled: Record<string, number[]> = {};
  if (defense !== "unavailable") dialogue.push(["shot Shield?", shieldCast]);
  if (hit) {
    for (const rule of registration) {
      if (rule === "Sneak Attack" && sneak !== "spent")
        dialogue.push(["shot Sneak Attack?", sneakUse]);
      if (rule === "Fire's Burn" && burn !== "spent")
        dialogue.push(["shot Fire's Burn?", burnUse]);
    }
    if (sneakUse) dialogue.push(["shot Trip?", tripUse]);
    rolled.weapon = [4];
    dialogue.push(["shot damage weapon", rolled.weapon]);
    for (const rule of registration) {
      if (rule === "Sneak Attack" && sneakUse) {
        rolled[rule] = tripUse ? [5, 3] : [5, 3, 1];
        dialogue.push(["shot damage Sneak Attack", rolled[rule]]);
      }
      if (rule === "Fire's Burn" && burnUse) {
        rolled[rule] = [7];
        dialogue.push(["shot damage Fire's Burn", rolled[rule]]);
      }
    }
    if (tripUse) dialogue.push(["shot Trip Dexterity DC 15 fails?", prone]);
    if (prone)
      dialogue.push(["shot readied Ray after failed save?", rayRelease]);
    if (rayRelease)
      dialogue.push(["shot Ray attack", [trip === "rayHit" ? 17 : 6]]);
    if (trip === "rayHit") dialogue.push(["shot Ray damage Ray of Frost", [5]]);
    if (defense === "decline") dialogue.push(["shot Hellish Rebuke?", rebuke]);
    if (rebuke)
      dialogue.push(
        ["shot Hellish Rebuke save succeeds", true],
        ["shot Hellish Rebuke damage", [4, 6]],
      );
  }

  const { world, result } = play(
    shot,
    registration.map((name) => shotRules[name]),
    initial,
    dialogue,
  );
  const { a, b, ally } = world.creatures;
  const shotLoss =
    (hit ? 8 : 0) + (sneakUse ? (tripUse ? 8 : 9) : 0) + (burnUse ? 7 : 0);
  assert.deepEqual(result, hit ? rolled : undefined);
  assert.deepEqual(world.losses, {
    ...(hit ? { shot: shotLoss } : {}),
    ...(trip === "rayHit" ? { "shot Ray": 5 } : {}),
    ...(rebuke ? { "shot Hellish Rebuke": 5 } : {}),
  });
  assert.equal(b.hp, 40 - shotLoss);
  assert.equal(a.hp, 40 - (rebuke ? 5 : 0) - (trip === "rayHit" ? 5 : 0));
  assert.equal(a.fireBurnUses, burn === "spent" || burnUse ? 0 : 1);
  assert.equal(b.ac, shieldCast ? 20 : 15);
  assert.equal(b.reaction, defense === "decline" && !rebuke);
  assert.equal(b.slot, !shieldCast && !rebuke);
  assert.equal(!!b.prone, prone);
  assert.equal(ally.reaction, !rayRelease);
  assert.equal(world.sneakUsed === 1, sneakUse || sneak === "spent");

  return {
    dialogue,
    // A behavior counts here when it was used, including an unsuccessful Ray.
    interaction: [
      "Weapon attack",
      ...(shieldCast ? ["Shield"] : []),
      ...(sneakUse ? ["Sneak Attack"] : []),
      ...(burnUse ? ["Fire's Burn"] : []),
      ...(tripUse ? ["Trip"] : []),
      ...(rayRelease ? ["Readied Ray of Frost"] : []),
      ...(rebuke ? ["Hellish Rebuke"] : []),
    ],
    rayAndRebuke: rayRelease && rebuke,
  };
}

checkMeleeOrders();
checkEqualLabels();

const registrationOrders = [...permutations(shotRuleNames)];
const dialogues = new Set<string>();
const interactions = new Set<string>();
let rayAndRebukeRuns = 0;
for (const registration of registrationOrders) {
  for (const configuration of configurations) {
    const { dialogue, interaction, rayAndRebuke } = checkShot(
      registration,
      configuration,
    );
    dialogues.add(JSON.stringify(dialogue));
    interactions.add(JSON.stringify(interaction));
    if (rayAndRebuke) rayAndRebukeRuns++;
  }
}

const runs = configurations.length * registrationOrders.length;
console.log("Shortbow pressure", {
  runs,
  configurations: configurations.length,
  registrationOrders: registrationOrders.length,
  distinctDialogs: dialogues.size,
  repeatedDialogs: runs - dialogues.size,
  distinctUsedBehaviorSets: interactions.size,
  rayAndRebukeRuns,
});
console.log(
  "Behavior weights by first character level, with no separate upgrade exercised",
  Object.entries(behaviorLevels).map(([behavior, level]) => ({
    behavior,
    level,
    weight: 100 - (70 * (level - 1)) / 19,
  })),
);
