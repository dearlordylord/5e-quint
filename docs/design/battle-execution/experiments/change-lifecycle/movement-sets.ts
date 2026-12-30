// The movement scenes that failed on ordered-hit/core.ts, their passing
// counterparts and two that check consequences already owed. Worlds, questions,
// answers and results come from scenes.ts and are only read here. This file
// supplies the few movement rules those scenes use, since Core owns none.
import {
  registrationPair,
  scenes,
} from "../composition-series/movement-and-control/scenes";
import type { Scene } from "../composition-series/movement-and-control/scenes";
import { strike } from "./attack-stand-in";
import {
  ask,
  begin,
  canReact,
  damage,
  effectsOn,
  fallProne,
  inOrder,
  isIncapacitated,
  isUnconscious,
  place,
  read,
  regain,
  roll,
  roundDown,
  spend,
  spendMovement,
  yesNo,
} from "./core";
import type { Creature, Id, Place, Procedure, Rule, World } from "./core";
import { worldWith } from "./plays";
import type { Has, Spec } from "./plays";
import { fall, feetBetween, grappled, readied } from "./rules";

type Area = Readonly<{
  spell: string;
  x: readonly [from: number, to: number];
  y: readonly [from: number, to: number];
}>;
const area = (label: string): Rule<Area> => ({ label, concentration: true });
const areas = { "Spike Growth": area("Spike Growth"), Web: area("Web") };
const restrainedByWeb: Rule = {
  label: "Restrained",
  concentration: true,
  gives: { condition: "restrained" },
};
const slowed: Rule = { label: "Ray of Frost" };
const isArea = (rule: Rule<never>) =>
  rule === areas["Spike Growth"] || rule === areas.Web;

const at = (creature: Creature): Place => {
  if (!creature.at) throw new Error("No position");
  return creature.at;
};
const covers = ({ x, y }: Area, [px, py]: Place) =>
  px >= x[0] && px <= x[1] && py >= y[0] && py <= y[1];
const look = (id: Id) => read(({ creatures }) => creatures[id]);

function* weaponAttack(
  id: string,
  attacker: Id,
  target: Id,
  shields = false,
): Procedure<void> {
  const near = yield* read(
    ({ creatures }) =>
      feetBetween(at(creatures[attacker]), at(creatures[target])) <= 5,
  );
  yield* strike({
    id,
    attacker,
    target,
    weapon: ["weapon", 1, 6],
    bonus: 5,
    within5Feet: near,
    shields,
  });
}

function* opportunityAttacks(
  label: string,
  id: Id,
  from: Place,
  to: Place,
  watchers: readonly Id[],
): Procedure<void> {
  for (const watcher of watchers) {
    const leaves = yield* read((world) => {
      const here = at(world.creatures[watcher]);
      return (
        watcher !== id &&
        canReact(world, watcher) &&
        feetBetween(here, from) <= 5 &&
        feetBetween(here, to) > 5
      );
    });
    if (!leaves) continue;
    const name = `${label} ${watcher}`;
    const choice = yield* ask(
      `${name} Opportunity Attack?`,
      (answer): answer is false | "weapon" =>
        answer === false || answer === "weapon",
    );
    if (choice === false) continue;
    yield* spend(watcher, "reaction");
    yield* weaponAttack(`${name} hit`, watcher, id);
  }
}
const cannotMove = (world: World, id: Id) =>
  isIncapacitated(world, id) ||
  effectsOn(world, id).some(({ rule }) => rule === grappled);

function* step(label: string, id: Id, to: Place, watchers: readonly Id[]) {
  const before = yield* read((world) => {
    const dragged = world.effects.filter(
      ({ rule, by }) => rule === grappled && by === id,
    );
    const difficult = world.effects.some(
      ({ rule, facts }) => isArea(rule) && covers(facts as Area, to),
    );
    const cost = 5 * (1 + Number(difficult) + Number(dragged.length > 0));
    const { spent = 0 } = world.creatures[id];
    return {
      cost,
      from: at(world.creatures[id]),
      prone: world.creatures[id].prone,
      stuck: cannotMove(world, id) || spent + cost > 30,
    };
  });
  if (before.stuck) return false;
  yield* opportunityAttacks(label, id, before.from, to, watchers);
  const goesOn = yield* read(
    (world) =>
      !cannotMove(world, id) &&
      world.creatures[id].prone === before.prone &&
      at(world.creatures[id]).join() === before.from.join(),
  );
  if (!goesOn) return false;
  yield* spendMovement(id, before.cost);
  const dragged = yield* read(({ effects }) =>
    effects
      .filter(({ rule, by }) => rule === grappled && by === id)
      .map(({ on }) => on),
  );
  yield* place(label, [
    [id, to],
    ...dragged.map((on) => [on, before.from] as const),
  ]);
  yield* enterAreas(label, [id, ...dragged]);
  return true;
}
// Damage for the distance traveled is owed from here on, whatever happens to
// the spell. These items keep their facts and nobody looks at the spell again.
function* enterAreas(label: string, travelers: readonly Id[]) {
  const spikes = yield* read((world) =>
    travelers.flatMap((id) =>
      world.effects
        .filter(
          ({ rule, facts }) =>
            rule === areas["Spike Growth"] &&
            covers(facts as Area, at(world.creatures[id])),
        )
        .map(({ by }) => ({ id, by })),
    ),
  );
  yield* inOrder(
    `${label} order`,
    spikes.map(({ id, by }) => ({
      name: `${id} Spike Growth`,
      *run(): Procedure<void> {
        const name = `${label} ${id} Spike Growth`;
        const [a, b] = yield* roll(name, { count: 2, sides: 4 });
        yield* damage({
          label: name,
          source: by,
          target: id,
          dealt: { piercing: a + b },
        });
      },
    })),
  );
}

const readiedAttack = (matches: string, shields = false): Rule =>
  readied(
    "attack",
    "damage",
    ({ label }) => label.endsWith(matches),
    (label) => `${label} readied attack?`,
    (guard, label) => weaponAttack(`${label} guard`, guard, "runner", shields),
  );
const readiedCure: Rule = readied(
  "Cure Wounds",
  "damage",
  ({ label }) => label.endsWith("hit"),
  (label) => `${label} readied Cure Wounds?`,
  function* (_by, label) {
    const [a, b] = yield* roll(`${label} Cure Wounds`, { count: 2, sides: 8 });
    // This suite's Cleric adds 2, the other suite's 3.
    yield* regain("ogre", a + b + 2, label);
  },
);
const readiedRay: Rule = readied(
  "Ray",
  "damage",
  ({ label }) => label.endsWith("Spike Growth"),
  (label) => `${label} readied Ray?`,
  (archmage, label) =>
    strike({
      id: `${label} Ray`,
      attacker: archmage,
      target: "runner",
      weapon: ["Ray of Frost", 1, 8],
      type: "cold",
      bonus: 5,
      flat: 0,
      within5Feet: false,
      then: () => begin(slowed, { by: archmage, on: "runner" }),
    }),
);

function* walk(watchers: readonly Id[], id: Id, path: readonly Place[]) {
  for (const [index, to] of path.entries())
    if (!(yield* step(`${id} step ${index + 1}`, id, to, watchers))) return;
}
// The push writes a position and knows nothing about grapples.
function* readiedBlast(): Procedure<void> {
  if (!(yield* yesNo("ogre step 1 readied Blast?"))) return;
  yield* spend("warlock", "reaction");
  const id = "ogre step 1 Blast";
  yield* strike({
    id,
    attacker: "warlock",
    target: "ogre",
    weapon: ["Eldritch Blast", 1, 10],
    type: "force",
    bonus: 5,
    flat: 0,
    within5Feet: false,
    rider: {
      name: "Repelling Blast",
      *resolve() {
        if (!(yield* yesNo(`${id} push 10 feet?`))) return;
        const [x, y] = at(yield* look("ogre"));
        yield* place(id, [["ogre", [x, y + 10]]]);
      },
    },
  });
}
function* thunderwave(): Procedure<void> {
  const failed = yield* yesNo("Thunderwave runner Constitution save fails?");
  const [a, b] = yield* roll("Thunderwave damage", { count: 2, sides: 8 });
  yield* damage({
    label: "Thunderwave",
    source: "wizard",
    target: "runner",
    dealt: { thunder: failed ? a + b : roundDown((a + b) / 2) },
  });
  if (!failed) return;
  for (const label of ["Thunderwave push 1", "Thunderwave push 2"]) {
    const [x, y] = at(yield* look("runner"));
    yield* place(label, [["runner", [x + 5, y]]]);
  }
}

type Play = Readonly<{
  id: string;
  readied?: Has;
  play: (watchers: readonly Id[]) => Procedure<unknown>;
  order?: readonly string[];
  amends?: Spec["amends"];
}>;
// The guard is 5 feet from an Unconscious runner. "Any attack roll that hits you
// is a Critical Hit if the attacker is within 5 feet of you",
// rules-glossary.md:1515. scenes.ts froze a single die for this hit, while
// `critical-on-dying` in cases.ts froze two for the same facts.
const criticalHit: Spec["amends"] = {
  prompt: "runner step 1 runner Spike Growth guard damage weapon",
  answer: [2, 2],
  diverges:
    'after "runner step 1 runner Spike Growth guard damage weapon": Invalid fixture answer: runner step 1 runner Spike Growth guard damage weapon',
};
const guard = (rule: Rule): Has => ({ rule, on: "guard" });
const drag = (watchers: readonly Id[]) => walk(watchers, "ogre", [[15, 0]]);
const throughThorns = (watchers: readonly Id[]) =>
  walk(watchers, "runner", [
    [5, 0],
    [10, 0],
  ]);
function* dragAndBlast(watchers: readonly Id[]) {
  yield* drag(watchers);
  yield* readiedBlast();
}
const landing = () => fall("runner", 10);
const ray = {
  readied: { rule: readiedRay, on: "archmage" },
  play: throughOneThorn,
} as const;
function throughOneThorn(watchers: readonly Id[]) {
  return walk(watchers, "runner", [[5, 0]]);
}

const plays: readonly Play[] = [
  ...(["before", "after"] as const).map((when) => ({
    id: `readied Cure Wounds registered ${when} Unconscious, on a dropped grappler`,
    readied: { rule: readiedCure, on: "cleric" },
    play: drag,
  })),
  ...(["damage", "push"] as const).map((first) => ({
    id: `readied Repelling Blast separates a grapple, ${first} first`,
    play: dragAndBlast,
  })),
  {
    id: "readied attack on a landing, Prone written after the damage",
    readied: guard(readiedAttack("fall")),
    play: landing,
  },
  {
    id: "readied attack on a landing, Prone written before the damage",
    readied: guard(readiedAttack("fall")),
    *play() {
      yield* fallProne("runner");
      yield* landing();
    },
  },
  {
    id: "Thunderwave off a ledge into a readied attack",
    readied: guard(readiedAttack("fall")),
    *play() {
      yield* thunderwave();
      yield* landing();
    },
  },
  ...(["before", "after"] as const).map((when) => ({
    id: `readied attack registered ${when} Unconscious`,
    readied: guard(readiedAttack("")),
    play: throughThorns,
  })),
  {
    id: "the same hit while Unconscious, Shield not registered",
    amends: criticalHit,
    readied: guard(readiedAttack("")),
    play: throughThorns,
  },
  {
    id: "Shield while Unconscious",
    amends: criticalHit,
    readied: guard(readiedAttack("", true)),
    play: throughThorns,
  },
  {
    id: "Web's Concentration save registered before the readied Ray",
    order: ["Concentration", "Ray"],
    ...ray,
  },
  {
    id: "Web's Concentration save registered after the readied Ray",
    order: ["Ray", "Concentration"],
    ...ray,
  },
  {
    id: "druid dragged through the spikes the druid concentrates on",
    play: (watchers) =>
      walk(watchers, "ogre", [
        [15, 0],
        [20, 0],
      ]),
  },
  {
    id: "grappler drops while dragging through spikes",
    *play(watchers) {
      yield* walk(watchers, "ogre", [
        [15, 0],
        [20, 0],
      ]);
      yield* walk(watchers, "captive", [[5, 0]]);
    },
  },
];

function load({ world }: Scene, { readied: held }: Play): World {
  const creatures: Record<Id, Creature> = {};
  const has: Has[] = [];
  for (const [id, mover] of Object.entries(world)) {
    const { hp, maxHp, ac, reaction, slot = false, at, spent } = mover;
    creatures[id] = { hp, maxHp, ac, slot, at, spent, reaction: !!reaction };
    const { concentration, grappledBy } = mover;
    for (const { spell, x, y } of mover.areas ?? []) {
      if (spell !== "Web" && spell !== "Spike Growth")
        throw new Error(`No rule for ${spell}`);
      has.push({ rule: areas[spell], on: id, facts: { spell, x, y } });
      if (concentration === spell)
        creatures[id] = { ...creatures[id], concentration: has.length };
    }
    if (grappledBy) has.push({ rule: grappled, on: id, by: grappledBy });
  }
  for (const [id, { restrained }] of Object.entries(world)) {
    if (!restrained) continue;
    const casting = creatures[restrained.caster].concentration;
    if (casting === undefined) throw new Error("Nobody holds this spell");
    has.push({ rule: restrainedByWeb, on: id, by: restrained.caster, casting });
  }
  return worldWith(creatures, [...has, ...(held ? [held] : [])]);
}
function facts(world: World, id: Id) {
  const effects = effectsOn(world, id);
  const find = (rule: Rule<never>) =>
    effects.find((effect) => effect.rule === rule);
  return {
    ...world.creatures[id],
    unconscious: isUnconscious(world, id) || undefined,
    grappledBy: find(grappled)?.by,
    restrained: find(restrainedByWeb)?.by,
    speedReduction: find(slowed) && 10,
    areas: effects.filter(({ rule }) => isArea(rule)).map(({ facts }) => facts),
  };
}

export const movementSets: readonly Spec[] = plays.map((play) => {
  const scene = [...scenes, ...registrationPair].find(
    ({ id }) => id === play.id,
  );
  if (!scene) throw new Error(`No scene ${play.id}`);
  const watchers = Object.entries(scene.world).flatMap(([id, { watches }]) =>
    watches ? [id] : [],
  );
  return {
    id: play.id,
    kind: play.order ? "given order" : "rules",
    world: load(scene, play),
    play: () => play.play(watchers),
    questions: scene.questions,
    end: scene.final,
    facts,
    ...(play.order && { orders: [play.order] }),
    ...(play.amends && { amends: play.amends }),
    wording: (prompt) =>
      prompt.replace(
        /: \S+ Concentration DC (\d+) fails\?$/,
        " Concentration save DC $1 fails?",
      ),
  };
});
