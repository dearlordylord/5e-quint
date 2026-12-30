// How each frozen set is played through the new contract. The starting facts,
// questions, answers and results come from cases.ts and expectations.ts and are
// only read here.
import { cases } from "../composition-series/healing-and-duration/cases";
import type { Case } from "../composition-series/healing-and-duration/cases";
import { strike } from "./attack-stand-in";
import type { Strike } from "./attack-stand-in";
import {
  begin,
  damage,
  deathSave,
  effectsOn,
  endTurn,
  maximum,
  roll,
  startTurn,
  yesNo,
} from "./core";
import type { Effect, Id, Procedure, Rule, World } from "./core";
import { expectations } from "./expectations";
import type { ExpectationId, Step } from "./expectations";
import {
  acidArrow,
  aid,
  bane,
  barkskin,
  bless,
  burning,
  castFalseLife,
  chillTouch,
  cureWounds,
  deathWard,
  defenses,
  fly,
  healingWord,
  hellishRebuke,
  heroism,
  holdPerson,
  knockedOut,
  rayOfEnfeeblement,
  readied,
  relentlessEndurance,
  shieldOfFaith,
  sleep,
  stonesEndurance,
  wardingBond,
} from "./rules";

export type Spec = Readonly<{
  id: string;
  kind: Case["kind"];
  world: World;
  play: () => Procedure<unknown>;
  questions: readonly (readonly [prompt: string, answer: unknown])[];
  end: Readonly<Record<Id, Readonly<Record<string, unknown>>>>;
  facts: (world: World, id: Id) => Readonly<Record<string, unknown>>;
  losses?: Readonly<Record<string, number>>;
  orders?: readonly (readonly string[])[];
  // One frozen answer contradicts the SRD. The set must fail exactly there, and
  // pass when only that answer changes.
  amends?: Readonly<{ prompt: string; answer: unknown; diverges: string }>;
  // Two frozen suites word one Core question differently.
  wording?: (prompt: string) => string;
}>;

export type Has = Readonly<{
  rule: Rule<never>;
  on: Id;
  by?: Id;
  facts?: unknown;
  // Effects of one casting share this.
  casting?: number;
}>;
// The world holds effects in the order they began.
export const worldWith = (
  creatures: World["creatures"],
  has: readonly Has[],
  without?: Step,
): World => ({
  creatures,
  effects: has.map(
    ({ rule, on, by = on, facts, casting }, index): Effect => ({
      rule,
      on,
      by,
      facts,
      since: index + 1,
      casting: casting ?? index + 1,
    }),
  ),
  next: has.length + 1,
  receipts: [],
  ...(without && { without }),
});

type Play = Readonly<{
  play: () => Procedure<unknown>;
  // What the frozen start does not record: traits, hazards, readied actions.
  first?: readonly Has[];
  last?: readonly Has[];
  bond?: Rule<never>;
  noTrait?: true;
  // The step of Core that the original case removed as an installed rule.
  without?: Step;
}>;

const spellsAtStart: Readonly<Record<string, Has["rule"]>> = {
  Bless: bless,
  Heroism: heroism,
  "Hold Person": holdPerson,
  Sleep: sleep,
  Bane: bane,
  "Ray of Enfeeblement": rayOfEnfeeblement,
  "Knocked out": knockedOut,
};
// Facts the frozen `effects` lists never mention.
const unrecorded = new Set([
  "Relentless Endurance",
  "Hellish Rebuke",
  "Stone's Endurance",
  "Defenses",
  "Burning",
  "Acid Arrow",
  "Cure Wounds",
  "shot",
]);

function load(start: Case["start"], play: Play): World {
  const has: Has[] = [...(play.first ?? [])];
  const creatures: Record<Id, World["creatures"][Id]> = {};
  for (const [id, being] of Object.entries(start)) {
    const { effects = {}, concentration: _, relentless, ...facts } = being;
    creatures[id] = facts;
    if (relentless && !play.noTrait)
      has.push({ rule: relentlessEndurance, on: id });
    for (const name of Object.keys(effects)) {
      if (name === "Warding Bond") {
        has.push({ rule: play.bond ?? wardingBond, on: id, by: "cleric" });
        continue;
      }
      const caster = Object.entries(start).find(
        ([, { concentration }]) => concentration === name,
      )?.[0];
      has.push({
        rule: spellsAtStart[name],
        on: id,
        ...(caster !== undefined && { by: caster }),
        ...(name === "Heroism" && { facts: { modifier: 3 } }),
      });
    }
  }
  const world = worldWith(
    creatures,
    [...has, ...(play.last ?? [])],
    play.without,
  );
  for (const { rule, by, casting } of world.effects)
    if (rule.concentration)
      creatures[by] = { ...creatures[by], concentration: casting };
  return world;
}

function facts(world: World, id: Id) {
  const creature = world.creatures[id];
  const effects = effectsOn(world, id).map(({ rule }) => rule.label);
  const concentration = world.effects.find(
    ({ casting }) => casting === creature.concentration,
  );
  return {
    ...creature,
    maxHp: maximum(world, id),
    tempHp: creature.tempHp ?? 0,
    dead: creature.dead ?? false,
    prone: creature.prone ?? false,
    stable: creature.stable ?? false,
    deathFailures: creature.deathFailures ?? 0,
    deathSuccesses: creature.deathSuccesses ?? 0,
    relentless: effects.includes("Relentless Endurance"),
    concentration: concentration?.rule.label,
    effects: effects.filter((name) => !unrecorded.has(name)).toSorted(),
  };
}

const hit = (
  id: string,
  attacker: Id,
  target: Id,
  weapon: Strike["weapon"],
  more: Partial<Strike> = {},
) => strike({ id, attacker, target, weapon, ...more });
const far = { within5Feet: false } as const;
const bow = ["shortbow", 1, 6] as const;
const cure = (patient: Id, when: "falls" | "is struck"): Rule =>
  readied(
    "Cure Wounds",
    "damage",
    (happened, { creatures }) =>
      happened.kind === "damage" &&
      happened.creature === patient &&
      (when === "is struck" ||
        (creatures[patient].hp === 0 && happened.hpLost > 0)),
    (label) => `${label}: readied Cure Wounds?`,
    cureWounds(patient),
  );
const shotAt = (
  victim: Id,
  kind: Parameters<typeof readied>[1],
  trigger: Parameters<typeof readied>[2],
) =>
  readied(
    "shot",
    kind,
    trigger,
    (label) => `${label}: readied shot?`,
    (archer) => hit("shot", archer, victim, bow, far),
  );
const orc = { on: "orc" } as const;

const swingAtDruid = () => hit("swing", "foe", "druid", ["club", 1, 4]);
function* fatalToWizard() {
  yield* hit("swing", "foe", "wizard", ["greatsword", 2, 6]);
  yield* healingWord("cleric", "wizard");
}
const aidThisTurn = (on: Id) =>
  begin(aid, { by: "foe", on, until: { edge: "end", turnOf: "foe" } });
const necrotic = ["necrotic", 1, 10] as const;
const chillingHit = (attacker = "foe") =>
  hit("Chill Touch", attacker, "orc", necrotic, {
    flat: 0,
    type: "necrotic",
    then: () =>
      begin(chillTouch, {
        by: attacker,
        on: "orc",
        until: { edge: "end", turnOf: attacker },
      }),
  });
const shotWhenHeldIsHurt: Has = {
  rule: shotAt("wizard", "damage", ({ creature }) => creature === "held"),
  on: "archer",
};

// Every case of a set shares its play. `changed` says what a control removes.
const plays: Readonly<Record<string, Play>> = {
  "false-life-massive-damage": {
    *play() {
      yield* castFalseLife("wizard");
      yield* fatalToWizard();
    },
  },
  "warding-bond-fall": {
    *play() {
      const dice = yield* roll("60-foot fall", { count: 6, sides: 6 });
      const bludgeoning = dice.reduce((sum, die) => sum + die, 0);
      yield* damage({
        label: "fall",
        target: "warded",
        dealt: { bludgeoning },
      });
    },
  },
  "heroism-absorbs-then-ends": {
    *play() {
      yield* startTurn("bard");
      yield* hit("stab", "foe", "bard", ["dagger", 1, 4], { flat: 0 });
      yield* startTurn("bard");
    },
  },
  "relentless-concentration": {
    play: () => hit("swing", "foe", "orc", ["mace", 1, 6]),
  },
  "chill-touch-healing-word": {
    *play() {
      yield* chillingHit();
      yield* healingWord("cleric", "orc");
    },
  },
  "knocked-out-healing-word": {
    first: [{ rule: hellishRebuke, on: "warlock" }],
    *play() {
      yield* healingWord("cleric", "warlock");
      yield* hit("arrow", "foe", "warlock", bow, far);
    },
  },
  "critical-on-dying": {
    first: [{ rule: cure("fighter", "is struck"), on: "cleric" }],
    play: () => hit("stab", "foe", "fighter", ["dagger", 1, 4]),
  },
  "third-failure-kills": {
    *play() {
      yield* deathSave("fighter");
      yield* healingWord("cleric", "fighter");
    },
  },
  "healing-resets-failures": {
    *play() {
      yield* healingWord("cleric", "fighter");
      yield* hit("first", "foe", "fighter", bow, far);
      yield* hit("second", "foe", "fighter", bow, far);
    },
  },
  "cure-between-attacks": {
    first: [{ rule: cure("fighter", "falls"), on: "cleric" }],
    *play() {
      yield* hit("first", "foe", "fighter", ["scimitar", 1, 6]);
      yield* hit("second", "foe", "fighter", ["scimitar", 1, 6]);
    },
  },
  "aid-massive-damage": {
    *play() {
      yield* aidThisTurn("fighter");
      yield* hit("swing", "foe", "fighter", ["greatsword", 2, 6]);
      yield* endTurn("foe");
    },
  },
  "aid-ends-at-full": {
    *play() {
      yield* aidThisTurn("full");
      yield* endTurn("foe");
    },
  },
  "burning-heroism": {
    last: [{ rule: burning, on: "bard" }],
    play: () => startTurn("bard"),
  },
  "acid-arrow-sleep": {
    first: [{ rule: acidArrow, on: "sleeper", by: "wizard" }],
    play: () => endTurn("sleeper"),
  },
  "caster-falls-at-turn-end": {
    first: [{ rule: acidArrow, on: "held", by: "wizard" }, shotWhenHeldIsHurt],
    play: () => endTurn("held"),
  },
  "bane-rebuke": {
    first: [{ rule: hellishRebuke, on: "warlock" }],
    *play() {
      const dice = yield* roll("Burning Hands", { count: 3, sides: 6 });
      const fire = dice.reduce((sum, die) => sum + die, 0);
      yield* damage({
        label: "flames",
        source: "wizard",
        target: "warlock",
        dealt: { fire },
      });
    },
  },
  "enfeebled-rebuke": {
    first: [{ rule: hellishRebuke, on: "warlock" }],
    play: () => hit("frost", "wizard", "warlock", ["cold", 1, 8], { flat: 0 }),
  },
  "barkskin-shield-of-faith": {
    *play() {
      yield* begin(shieldOfFaith, { by: "cleric", on: "druid" });
      yield* begin(barkskin, { by: "druid", on: "druid" });
      yield* begin(bless, { by: "cleric", on: "cleric" });
      yield* swingAtDruid();
    },
  },
};
const changed: Readonly<Record<string, Partial<Play>>> = {
  "false-life-massive-damage/without-false-life": { play: fatalToWizard },
  "warding-bond-fall/without-resistance": {
    bond: { ...wardingBond, gives: {} },
  },
  "heroism-absorbs-then-ends/removal-of-refund": {
    without: "absorb damage with Temporary Hit Points",
  },
  "relentless-concentration/without-relentless": { noTrait: true },
  "relentless-concentration/installed-first/removal": { noTrait: true },
  "chill-touch-healing-word/without-prohibition": {
    *play() {
      yield* hit("Chill Touch", "foe", "orc", necrotic, { flat: 0 });
      yield* healingWord("cleric", "orc");
    },
  },
  "critical-on-dying/without-critical": {
    play: () => hit("arrow", "foe", "fighter", bow, far),
  },
  "healing-resets-failures/removal-of-reset": {
    without: "clear death saves on regaining",
  },
  "cure-between-attacks/removal-of-prone": {
    without: "fall Prone with Unconscious before anyone responds",
  },
  "aid-massive-damage/without-aid": {
    play: () => hit("swing", "foe", "fighter", ["greatsword", 2, 6]),
  },
  "burning-heroism/without-burning": { last: [] },
  "burning-heroism/burning-first-given/removal": {
    without: "ask for the Concentration save",
  },
  "acid-arrow-sleep/without-acid": { first: [] },
  "acid-arrow-sleep/acid-first-given/removal": {
    without: "end at once what the change ends",
  },
  "caster-falls-at-turn-end/without-acid": { first: [shotWhenHeldIsHurt] },
  "caster-falls-at-turn-end/acid-first-given/removal": {
    without: "lose Concentration when Incapacitated",
  },
  "bane-rebuke/concentration-first-given/removal": {
    without: "ask for the Concentration save",
  },
  "barkskin-shield-of-faith/barkskin-cast-first": {
    *play() {
      yield* begin(barkskin, { by: "druid", on: "druid" });
      yield* begin(shieldOfFaith, { by: "cleric", on: "druid" });
      yield* swingAtDruid();
    },
  },
  "barkskin-shield-of-faith/without-barkskin": {
    *play() {
      yield* begin(shieldOfFaith, { by: "cleric", on: "druid" });
      yield* begin(bless, { by: "cleric", on: "cleric" });
      yield* swingAtDruid();
    },
  },
};

function playOf(id: string): Play {
  const base = plays[id.split("/")[0]];
  if (!base) throw new Error(`No play for ${id}`);
  return { ...base, ...changed[id] };
}
// "given order" cases leave the order question out and supply its answer. The
// same names, from the sibling case that does ask.
function suppliedOrder({ id }: Case) {
  const base = id.replace(/-given(\/removal)?$/, "");
  if (base === id) return undefined;
  const sibling = cases.find((each) => each.id === base);
  const asked = sibling?.questions.find(([prompt]) => /\(0: /.test(prompt));
  if (!asked) throw new Error(`No order to supply for ${id}`);
  const names = asked[0]
    .slice(asked[0].indexOf("(") + 1, -1)
    .split(", ")
    .map((option) => option.slice(3));
  return [(asked[1] as readonly number[]).map((index) => names[index])];
}

export const healingSets: readonly Spec[] = cases.map((entry) => {
  const play = playOf(entry.id);
  const orders = suppliedOrder(entry);
  return {
    id: entry.id,
    kind: entry.kind,
    world: load(entry.start, play),
    play: play.play,
    questions: entry.questions,
    end: entry.end,
    facts,
    ...(entry.losses && { losses: entry.losses }),
    ...(orders && { orders }),
  };
});

// ---- The author's own sets -------------------------------------------------

const being = (hp: number, maxHp: number) => ({
  hp,
  maxHp,
  ac: 13,
  reaction: true,
  slot: true,
});
// Knocking out is the attacker's choice, and the condition comes with it.
function* swingWithMercy(): Procedure<void> {
  let spared = false;
  yield* damage({
    label: "swing",
    source: "foe",
    target: "orc",
    dealt: { bludgeoning: 6 },
    instead: ({ label, creature }) =>
      function* () {
        spared = yield* yesNo(`${label}: knock out ${creature}?`);
        return spared ? 1 : undefined;
      },
    *then() {
      if (spared) yield* begin(knockedOut, { by: "foe", on: "orc" });
    },
  });
}
const own: Readonly<
  Record<
    ExpectationId,
    Readonly<{
      creatures: World["creatures"];
      has?: readonly Has[];
      play: () => Procedure<unknown>;
    }>
  >
> = {
  "order-of-application": {
    creatures: { target: being(40, 40) },
    has: [
      {
        rule: defenses({ resistance: "all", vulnerability: ["fire"] }),
        on: "target",
      },
      { rule: defenses({ reduction: 5 }), on: "target" },
    ],
    play: () =>
      damage({ label: "flames", target: "target", dealt: { fire: 28 } }),
  },
  "reduction-shared-between-types": {
    creatures: { target: being(20, 20) },
    has: [
      {
        rule: defenses({ resistance: ["fire"], reduction: 5 }),
        on: "target",
      },
    ],
    play: () =>
      damage({
        label: "storm",
        target: "target",
        dealt: { fire: 9, cold: 5 },
      }),
  },
  "stones-endurance-before-resistance": {
    creatures: { foe: being(20, 20), target: being(20, 20) },
    has: [
      { rule: stonesEndurance, on: "target", facts: { constitution: 3 } },
      { rule: defenses({ resistance: ["piercing"] }), on: "target" },
    ],
    play: () =>
      damage({
        label: "swing",
        source: "foe",
        target: "target",
        dealt: { piercing: 15 },
      }),
  },
  "immunity-is-no-damage": {
    creatures: { target: being(20, 20), archer: being(12, 12) },
    has: [
      { rule: defenses({ immunity: ["poison"] }), on: "target" },
      { rule: bless, on: "target" },
      { rule: shotAt("target", "damage", () => true), on: "archer" },
    ],
    play: () =>
      damage({ label: "cloud", target: "target", dealt: { poison: 10 } }),
  },
  "temporary-hit-points-at-zero": {
    creatures: { fighter: { ...being(0, 10), tempHp: 5, prone: true } },
    play: () =>
      damage({ label: "sting", target: "fighter", dealt: { piercing: 3 } }),
  },
  "damage-at-zero-equals-maximum": {
    creatures: { fighter: { ...being(0, 10), prone: true } },
    play: () =>
      damage({ label: "crush", target: "fighter", dealt: { bludgeoning: 10 } }),
  },
  "stable-until-damaged": {
    creatures: { fighter: { ...being(0, 10), prone: true, deathFailures: 2 } },
    *play() {
      for (let turn = 1; turn <= 4; turn += 1) {
        yield* startTurn("fighter");
        yield* endTurn("fighter");
      }
      yield* damage({
        label: "sting",
        target: "fighter",
        dealt: { piercing: 1 },
      });
    },
  },
  "natural-one-then-twenty": {
    creatures: { fighter: { ...being(0, 10), prone: true } },
    *play() {
      yield* startTurn("fighter");
      yield* endTurn("fighter");
      yield* startTurn("fighter");
    },
  },
  "knock-out-spares-relentless": {
    creatures: {
      foe: being(20, 20),
      orc: being(4, 10),
      cleric: being(8, 8),
    },
    has: [{ rule: relentlessEndurance, ...orc }],
    *play() {
      yield* swingWithMercy();
      yield* healingWord("cleric", "orc");
    },
  },
  "knock-out-declined": {
    creatures: { foe: being(20, 20), orc: being(4, 10) },
    has: [{ rule: relentlessEndurance, ...orc }],
    play: swingWithMercy,
  },
  "death-ward-against-massive-damage": {
    creatures: { fighter: being(4, 10) },
    has: [{ rule: deathWard, on: "fighter" }],
    play: () =>
      damage({
        label: "boulder",
        target: "fighter",
        dealt: { bludgeoning: 30 },
      }),
  },
  "chill-touch-runs-out": {
    creatures: {
      wizard: being(8, 8),
      orc: being(8, 20),
      cleric: being(8, 8),
    },
    *play() {
      yield* startTurn("wizard");
      yield* chillingHit("wizard");
      yield* endTurn("wizard");
      yield* healingWord("cleric", "orc");
      yield* startTurn("wizard");
      yield* endTurn("wizard");
      yield* healingWord("cleric", "orc");
    },
  },
  "waking-is-seen": {
    creatures: {
      warlock: { ...being(1, 9), prone: true },
      cleric: being(8, 8),
      archer: being(12, 12),
    },
    has: [
      { rule: knockedOut, on: "warlock" },
      {
        rule: shotAt(
          "warlock",
          "regained",
          ({ creature }) => creature === "warlock",
        ),
        on: "archer",
      },
    ],
    play: () => healingWord("cleric", "warlock"),
  },
  "casting-is-seen": {
    creatures: {
      fighter: { ...being(0, 10), prone: true },
      cleric: being(8, 8),
      archer: being(12, 12),
    },
    has: [
      {
        rule: shotAt("cleric", "cast", ({ creature }) => creature === "cleric"),
        on: "archer",
      },
    ],
    play: () => healingWord("cleric", "fighter"),
  },
  "failed-death-save-is-seen": {
    creatures: {
      fighter: { ...being(0, 10), prone: true, deathFailures: 1 },
      cleric: being(8, 8),
    },
    has: [
      {
        rule: readied(
          "Cure Wounds",
          "deathSaveFailed",
          ({ creature }) => creature === "fighter",
          (label) => `${label}: readied Cure Wounds?`,
          cureWounds("fighter"),
        ),
        on: "cleric",
      },
    ],
    play: () => deathSave("fighter"),
  },
  "ending-is-seen": {
    creatures: {
      wizard: being(14, 14),
      held: being(12, 12),
      archer: being(12, 12),
    },
    has: [
      { rule: holdPerson, on: "held", by: "wizard" },
      {
        rule: shotAt(
          "held",
          "ended",
          (happened) =>
            happened.kind === "ended" && happened.rule === holdPerson,
        ),
        on: "archer",
      },
    ],
    play: () => endTurn("held"),
  },
  "fall-is-owed-after-the-caster-is-healed": {
    creatures: {
      foe: being(20, 20),
      druid: being(5, 12),
      ally: being(10, 10),
      cleric: being(8, 8),
    },
    has: [
      { rule: cure("druid", "falls"), on: "cleric" },
      { rule: fly, on: "ally", by: "druid", facts: { feet: 10 } },
    ],
    play: () => hit("stab", "foe", "druid", ["dagger", 1, 4]),
  },
  "aid-ends-below-five": {
    creatures: { orc: being(1, 10), foe: being(20, 20) },
    has: [{ rule: relentlessEndurance, ...orc }],
    *play() {
      yield* begin(aid, {
        by: "foe",
        on: "orc",
        until: { edge: "end", turnOf: "foe" },
      });
      yield* damage({
        label: "scratch",
        target: "orc",
        dealt: { slashing: 3 },
      });
      yield* endTurn("foe");
    },
  },
};
export const ownSets: readonly Spec[] = expectations.map((entry) => {
  const { creatures, has = [], play } = own[entry.id];
  const world = worldWith(creatures, has);
  const concentrating: Record<Id, World["creatures"][Id]> = { ...creatures };
  for (const { rule, by, casting } of world.effects)
    if (rule.concentration)
      concentrating[by] = { ...concentrating[by], concentration: casting };
  return {
    id: entry.id,
    kind: "rules",
    world: { ...world, creatures: concentrating },
    play,
    questions: entry.questions,
    end: entry.end,
    facts,
  };
});
