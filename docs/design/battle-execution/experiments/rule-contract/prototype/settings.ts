// Between the frozen files, which are loaded unedited, and the names and the
// table of this prototype. Nothing here is an expectation.
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import type { Action, Creature, Fact, Instance, World } from "./core";
import { battle, begunIn, documents, held } from "./table";
import type { Input } from "./table";

// ---- The part of the frozen shape that is read here ----

export type State = Record<string, unknown>;
export type Step = Readonly<{
  step: "event" | "choice" | "roll" | "recheck" | "damage";
  id: string;
  text: string;
  kind: "attack" | "save" | "dice";
  by: string;
  decider: string;
  target: string;
  legal: readonly string[];
  answer: string;
  dice: string;
  values: readonly number[];
  add?: readonly Readonly<{ from: string; amount: number; die?: string }>[];
  total: number;
  mode?: "advantage";
  ac: number;
  dc: number;
  dcFrom?: string;
  against: string;
  outcome: string;
  roll: string;
  to: string;
  from: string;
  type: string;
  work: readonly (
    | Readonly<{ start: number }>
    | Readonly<{ halvedBy: string; to: number }>
  )[];
  sameAs?: string;
  taken: number;
  then?: State;
}>;
export type Scene = Readonly<{
  id: string;
  variantOf?: Readonly<{ label: string }>;
  start: State;
  steps: readonly Step[];
  end: State;
}>;
export type WrongAnswer = Readonly<{
  scene: string;
  at: string;
  submitted: Readonly<{ meantFor: string; answer: string | number }>;
}>;

const place = process.env.EXPECTATIONS ?? "../expectations";
const load = (name: string) => {
  const file = new URL(`${place}/${name}`, import.meta.url);
  if (!existsSync(file)) throw new Error(`Nothing frozen at ${file.pathname}`);
  return createRequire(import.meta.url)(fileURLToPath(file));
};
const { scenes: fight, wrongAnswers: wrong, cast } = load("fight.ts");
export const scenes: readonly Scene[] = fight;
export const wrongAnswers: readonly WrongAnswer[] = wrong;
export const furtherScenes: readonly Scene[] =
  load("further-rules.ts").furtherScenes;
/**
 * Great Weapon Fighting is not written: no second SRD rule at levels 1 to 5
 * counts a die as another number. So the 1 stays a 1, and this is where it shows.
 */
export const UNWRITTEN: Readonly<Record<string, string>> = {
  "great-weapon-savage-attacker":
    "a1.dice.second: the fixed modifier is 0, not 2",
};

/** Every frozen scene that can be played to its end. */
export const playable = [...scenes, ...furtherScenes].filter(
  ({ id }) => !UNWRITTEN[id],
);

// ---- From frozen names to ours ----

export const EFFECT: Readonly<Record<string, string>> = {
  wardingBond: "warding_bond",
  holdPerson: "hold_person",
  shield: "shield",
  flamingSphere: "flaming_sphere",
  bane: "bane",
  bless: "bless",
  fireShield: "fire_shield",
  sanctuary: "sanctuary",
};
/** How a frozen option appears in our questions. */
const SHOWN: Readonly<Record<string, string>> = {
  shield: "Shield",
  uncannyDodge: "Uncanny Dodge",
  deal: "Graze",
  hellishRebuke: "Hellish Rebuke",
  holdPerson: "Hold Person (tough)",
  flamingSphere: "Flaming Sphere (sphere)",
  push: "Push (attacker)",
  damage: "the attack's damage",
  counterspell: "Counterspell",
  featherFall: "Feather Fall",
  attack: "Nick",
  twice: "Savage Attacker",
  "drop to 1": "Relentless Endurance",
  "lose the attack": "nobody",
  blesser: "Concentration (blesser)",
  holder: "Concentration (holder)",
  steadyAim: "Steady Aim",
  dash: "Dash",
  disengage: "Disengage",
  hide: "Hide",
};
export const shown = (name: string) => SHOWN[name] ?? name;
export const NO: readonly string[] = ["decline", "reduce to 0"];
/** Frozen causes of a save in our names. The others are the name of a rule. */
const AGAINST: Readonly<Record<string, string>> = {
  "losing Concentration": "Concentration",
  "The rescuer's Counterspell": "Counterspell",
  "The enemy's spell": "Hold Person",
};
export const against = (cause: string) => AGAINST[cause] ?? cause;
/** Every name that a frozen file may use for this cause of damage. */
export function namesOfCause(from: string): readonly string[] {
  const isWeapon = [...documents.values()].every(
    (one: any) => one.name !== from,
  );
  if (from === "the fall") return ["The fall"];
  return isWeapon
    ? [
        "The attack",
        "The attack, 7 + Strength 3",
        `The ${from[0].toUpperCase()}${from.slice(1)}`,
      ]
    : [from];
}
export const typeOf = (type: string) =>
  type === "the same damage" ? "untyped" : type.toLowerCase();

const attack = (attacker: string, target: string, weapon: string): Input => ({
  action: { kind: "attack", attacker, target, weapon },
});
const act = (action: Action): Input => ({ action });
const endTurn = act({ kind: "end_turn" });
type Todo =
  | readonly Input[]
  /** The table is told exactly this. */
  | Fact
  | Readonly<{ weapon: string }>
  | Readonly<{ refused: Input }>;
/** What the table does at a frozen event, or what it is told, by exact text. */
export const EVENTS: Readonly<Record<string, Todo>> = {
  "The attacker holds the Warhammer in one hand.": { weapon: "warhammer" },
  "The attacker ends its turn without the second attack. The Rogue's turn starts.":
    [{ action: { kind: "end_turn" } }],
  "The Rogue and the Cleric do nothing on their turns. The Tough's turn ends.":
    Array(3).fill({ action: { kind: "end_turn" } }),
  "The lights go out before the turn. The Dwarf has Darkvision; the Human Rogue does not and cannot see the attacker.":
    [{ sight: { of: "rogue", cannotSee: ["attacker"] } }],
  "The Tough's turn starts. It can take no action, and its turn ends.": [
    { turn: "tough" },
    { action: { kind: "end_turn" } },
  ],
  "This continues `share-breaks-concentration`. The Tough's turn starts, it takes the Dodge action, and its turn ends.":
    [{ turn: "tough" }, { action: { kind: "end_turn" } }],
  "The Wizard's Flaming Sphere stands within 5 feet of the Tough. The Tough's turn ends.":
    [{ turn: "tough" }, { action: { kind: "end_turn" } }],
  "The Tough fails the Dexterity save against Flaming Sphere without a roll.": {
    kind: "failed_without_a_roll",
    by: "tough",
    against: "Flaming Sphere",
  },
  "The attacker failed its save against the Tiefling's Bane earlier.": [],
  "The enemy Wizard begins to cast Fireball at the Wizard, who sees it from 50 feet away. The rescuer is 100 feet from the caster.":
    [
      act({
        kind: "cast",
        caster: "enemyWizard",
        spell: "fireball",
        at: [50, 0],
      }),
    ],
  "The Wizard's Counterspell dissipates. Its Reaction is wasted and its slot is not expended. Fireball is cast.":
    { kind: "cancelled", what: "spell", by: "wizard", name: "Counterspell" },
  "The enemy Wizard's Fireball covers both. Bless adds a die to the holder's saves only.":
    [
      act({
        kind: "cast",
        caster: "enemyWizard",
        spell: "fireball",
        at: [30, 0],
      }),
    ],
  "Two allies and the Goblin Boss fall 40 feet at once. The Wizard stands on the edge and sees all three within 60 feet.":
    [
      act({
        kind: "fall",
        who: ["allyOne", "allyTwo", "goblinBoss"],
        feet: 40,
      }),
    ],
  "The allies land at 60 feet per round. They take no damage, are not Prone, and the spell ends for each as it lands.":
    [],
  "The Rogue holds a Scimitar and a Dagger and can use both masteries. It has no Advantage and no ally beside the goblin, so no Sneak Attack.":
    { weapon: "scimitar" },
  "The Fighter attacks with a Longsword, which has nothing for a miss.": {
    weapon: "longsword",
  },
  "On an enemy's turn a spell with a save DC of 13 calls for the Fighter's Wisdom save.":
    [
      { turn: "enemy" },
      act({
        kind: "cast",
        caster: "enemy",
        spell: "hold_person",
        targets: ["fighter"],
      }),
    ],
  "The Cleric's Sanctuary wards the Rogue. No other spell is active. Both stand within 5 feet of the attacker, not of each other. The attacker targets the Rogue.":
    [attack("attacker", "rogue", "greatsword")],
  "The attacker targets the Rogue with its second attack.": [
    attack("attacker", "rogue", "greatsword"),
  ],
  "The goblin's second attack never begins. Its turn ends.": {
    refused: attack("goblinBoss", "warlock", "scimitar"),
  },
};

// ---- The sheets of the fight ----

const HELD: Record<string, readonly [rule: string, item?: string][]> = {
  attacker: [
    ["mastery_graze", "greatsword"],
    ["mastery_push", "warhammer"],
  ],
  rogue: [["shield"], ["rogue_uncanny_dodge"]],
  cleric: [["warding_bond"], ["hold_person"]],
  tieflingCleric: [["hold_person"], ["hellish_rebuke"], ["bane"]],
  wizard: [["flaming_sphere"]],
};
const melee = {
  attackBonus: cast.attacker.attackBonus,
  abilityModifier: cast.attacker.damageModifier,
  melee: true,
};
const SHEETS: Record<string, Partial<Creature>> = {
  attacker: {
    maxHp: cast.attacker.maxHp,
    ac: cast.attacker.ac,
    saves: { dex: cast.attacker.dexteritySave },
    weapons: {
      greatsword: { ...melee, dice: { count: 2, sides: 6 }, type: "slashing" },
      warhammer: {
        ...melee,
        dice: { count: 1, sides: 8 },
        type: "bludgeoning",
      },
    },
  },
  rogue: {
    maxHp: cast.rogue.maxHp,
    ac: cast.rogue.ac,
    freeCastings: { shield: cast.rogue.resources.shieldCastings },
  },
  cleric: {
    maxHp: cast.cleric.maxHp,
    ac: cast.cleric.ac,
    saves: { con: cast.cleric.constitutionSave },
    spellSaveDc: cast.cleric.spellSaveDc,
    slots: { 2: 1 },
  },
  tieflingCleric: {
    maxHp: cast.tieflingCleric.maxHp,
    ac: cast.tieflingCleric.ac,
    saves: { con: cast.tieflingCleric.constitutionSave },
    spellSaveDc: cast.tieflingCleric.spellSaveDc,
    freeCastings: { hellish_rebuke: 1 },
  },
  tough: {
    kind: "monster",
    hp: cast.tough.maxHp,
    maxHp: cast.tough.maxHp,
    ac: cast.tough.ac,
    saves: { wis: cast.tough.wisdomSave, dex: cast.tough.dexteritySave },
  },
  wizard: { spellSaveDc: cast.wizard.spellSaveDc },
};

// ---- The sheets of the further rules ----

const blade = (
  attackBonus: number,
  abilityModifier: number,
  count: number,
  sides: number,
) => ({
  ...{ attackBonus, abilityModifier, melee: true },
  dice: { count, sides },
  type: "slashing" as const,
});
const wizard = {
  maxHp: 32,
  saves: { con: 2, dex: 2 },
  spellSaveDc: 15,
  slots: { 3: 1 },
};
const cleric = {
  maxHp: 38,
  ac: 16,
  saves: { con: 2, dex: 0 },
  spellSaveDc: 15,
};
const goblinBoss: Partial<Creature> = {
  kind: "monster",
  hp: 21,
  maxHp: 21,
  ac: 17,
  saves: { dex: 2 },
  weapons: { scimitar: blade(4, 2, 1, 6) },
};
const attacker = {
  ...{ maxHp: 54, ac: 17, saves: { wis: 1 } },
  weapons: { greatsword: blade(6, 3, 2, 6) },
};
type Begun = readonly [
  rule: string,
  on: string,
  source: string,
  rounds: number,
];
type Setting = Readonly<{
  /** The first one has the turn. */
  creatures: Readonly<Record<string, Partial<Creature>>>;
  held: readonly (readonly [on: string, rule: string, item?: string])[];
  begun: readonly Begun[];
}>;
const burning: Setting = {
  creatures: {
    enemyWizard: wizard,
    blesser: { ...cleric, at: [30, 0] },
    holder: { ...wizard, at: [35, 0] },
    outsider: { at: [35, 30] },
  },
  held: [["enemyWizard", "fireball"]],
  begun: [
    ["bless", "holder", "blesser", 10],
    ["hold_person", "outsider", "holder", 10],
  ],
};
const FURTHER: Readonly<Record<string, Setting>> = {
  "counterspell-on-counterspell": {
    creatures: {
      enemyWizard: wizard,
      wizard: { ...wizard, at: [50, 0] },
      rescuer: { ...wizard, at: [100, 0] },
    },
    held: [
      ["enemyWizard", "fireball"],
      ["wizard", "counterspell"],
      ["rescuer", "counterspell"],
    ],
    begun: [],
  },
  "fireball-blesser-saves-first": burning,
  "fireball-holder-saves-first": burning,
  "fire-shield-outlives-its-caster": {
    creatures: {
      attacker,
      wizard: { ...wizard, ac: 12, maxHp: 44, at: [5, 0] },
    },
    held: [],
    begun: [["fire_shield", "wizard", "wizard", 100]],
  },
  "feather-fall-chooses-two": {
    creatures: {
      wizard: { ...wizard, slots: { 1: 4 } },
      allyOne: { maxHp: 20 },
      allyTwo: { maxHp: 20 },
      goblinBoss,
    },
    held: [["wizard", "feather_fall"]],
    begun: [],
  },
  "nick-keeps-the-bonus-action": {
    creatures: {
      rogue: {
        weapons: {
          scimitar: { ...blade(7, 4, 1, 6), light: true },
          dagger: { ...blade(7, 4, 1, 4), type: "piercing", light: true },
        },
      },
      goblinBoss: { ...goblinBoss, at: [5, 0] },
    },
    held: [
      ["rogue", "mastery_nick", "scimitar"],
      ["rogue", "mastery_nick", "dagger"],
      ["rogue", "property_light", "scimitar"],
      ["rogue", "property_light", "dagger"],
      ["rogue", "rogue_cunning_action"],
      ["rogue", "rogue_steady_aim"],
    ],
    begun: [],
  },
  "great-weapon-savage-attacker": {
    creatures: {
      fighter: { weapons: { greatsword: blade(5, 3, 2, 6) } },
      goblinBoss: { ...goblinBoss, at: [5, 0] },
    },
    held: [["fighter", "savage_attacker"]],
    begun: [],
  },
  "bless-with-bane": {
    creatures: {
      fighter: { saves: { wis: 1 }, weapons: { longsword: blade(5, 3, 1, 8) } },
      goblinBoss: { ...goblinBoss, at: [5, 0] },
      cleric,
      baner: { spellSaveDc: 13, at: [20, 5] },
      enemy: { spellSaveDc: 13, slots: { 2: 1 }, at: [20, 0] },
    },
    held: [["enemy", "hold_person"]],
    begun: [
      ["bless", "fighter", "cleric", 10],
      ["bane", "fighter", "baner", 10],
    ],
  },
  "sanctuary-new-target": {
    creatures: {
      attacker,
      rogue: { maxHp: 43, ac: 16, at: [5, 0] },
      cleric: { ...cleric, at: [0, 5] },
    },
    held: [["cleric", "sanctuary"]],
    begun: [["sanctuary", "rogue", "cleric", 100]],
  },
  "relentless-endurance-keeps-the-bond": {
    creatures: {
      attacker,
      rogue: { maxHp: 43, ac: 16, at: [5, 0] },
      orcCleric: {
        ...cleric,
        uses: { relentless_endurance: 1 },
        at: [30, 0],
      },
      tough: { kind: "monster", at: [35, 0] },
    },
    held: [["orcCleric", "relentless_endurance"]],
    begun: [
      ["warding_bond", "rogue", "orcCleric", 600],
      ["hold_person", "tough", "orcCleric", 10],
    ],
  },
  "rebuke-stops-the-second-attack": {
    creatures: {
      goblinBoss,
      warlock: {
        ...{ maxHp: 17, ac: 13, spellSaveDc: 13, slots: { 1: 2 } },
        at: [5, 0],
      },
    },
    held: [["warlock", "hellish_rebuke"]],
    begun: [],
  },
};

// ---- The table before the first step ----

/** The fight is set up from its state alone. */
function settingOfFight({ start }: Scene): Setting {
  const ids = [
    ...new Set(
      Object.keys(start)
        .filter((key) => !key.startsWith("effect."))
        .map((key) => key.split(".")[0]),
    ),
  ];
  const at = (x: unknown) => [(x ?? 100) as number, 0] as const;
  const holder = ids.includes("tieflingCleric") ? "tieflingCleric" : "cleric";
  const isOn = (spell: string) => start[`effect.${spell}`] === "active";
  const spells: readonly (readonly [string, Begun])[] = [
    ["wardingBond", ["warding_bond", "rogue", "cleric", 600]],
    ["holdPerson", ["hold_person", "tough", holder, 10]],
    ["bane", ["bane", "attacker", holder, 10]],
    ["flamingSphere", ["flaming_sphere", "sphere", "wizard", 10]],
  ];
  const order = [...cast.initiative, "tieflingCleric", "wizard"];
  return {
    creatures: Object.fromEntries([
      ...order
        .filter((id) => ids.includes(id))
        .map((id) => [id, { ...SHEETS[id], at: at(start[`${id}.x`]) }]),
      ...(isOn("flamingSphere")
        ? [["sphere", { kind: "object", humanoid: false, at: at(15) }]]
        : []),
    ]),
    held: ids.flatMap((id) =>
      (HELD[id] ?? []).map(([rule, item]) => [id, rule, item] as const),
    ),
    begun: spells.flatMap(([spell, one]) => (isOn(spell) ? [one] : [])),
  };
}

/** Which of the things that a rule begins is meant, where it has several. */
const WHERE: Readonly<Record<string, string>> = {
  fire_shield: "/options/0/",
};
/** Another text may have what it begins in another place. */
export function worldOf(
  scene: Scene,
  texts: ReadonlyMap<string, unknown> = documents,
): World {
  const setting = FURTHER[scene.id] ?? settingOfFight(scene);
  const creatures = Object.fromEntries(
    Object.entries(setting.creatures).map(([id, sheet]) => {
      const { hp, tempHp, reaction } = Object.fromEntries(
        ["hp", "tempHp", "reaction"].map((field) => [
          field,
          scene.start[`${id}.${field}`],
        ]),
      ) as Record<string, any>;
      const now = hp ?? sheet.hp ?? sheet.maxHp ?? 1;
      return [
        id,
        {
          maxHp: now,
          ...sheet,
          hp: now,
          temporaryHp: tempHp ?? 0,
          reaction: reaction !== "spent",
        },
      ];
    }),
  );
  const rules: Instance[] = [
    ...setting.held.map(([on, rule, item]) => held(on, rule, item)),
    ...setting.begun.map(([rule, on, source, rounds]) =>
      begunIn(rule, WHERE[rule] ?? "", on, source, rounds, texts.get(rule)),
    ),
  ];
  const order = Object.keys(creatures).filter((id) => id !== "sphere");
  return battle({ creatures, rules, order }).world;
}
