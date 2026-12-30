// How each frozen fight is reached and moved on: who is there, what was cast
// before it, and what a player or the GM starts at which step. The scenes say
// such things in words (`event`, `setUp`) or leave them to the first question.
import type {
  CreatureId,
  Scene,
} from "../../../docs/design/battle-execution/experiments/rule-contract/expectations/types.ts";
import type {
  Act,
  CastingsAnswered,
} from "./native-frozen-fights-table.test-support.ts";
import type { Loadout } from "./native-frozen-fights-sheets.test-support.ts";

/** An act before the scene. `fails` lists who fails a save that it asks for. */
export type Before = Act & {
  readonly fails?: readonly CreatureId[];
  /** An attack that hits: its total, its dice, and Concentration breaks. */
  readonly breaks?: { readonly natural: number; readonly dice: number[] };
};

export type Stage = {
  /** Everybody in the battle, in Initiative order. */
  readonly order: readonly CreatureId[];
  readonly loadouts?: Partial<Record<CreatureId, Loadout>>;
  readonly before: readonly Before[];
  /** Hit Points at the start of the battle, where `before` lowers them. */
  readonly hpAtFirst?: Partial<Record<CreatureId, number>>;
  readonly castingsAnswered?: CastingsAnswered;
  readonly falling?: readonly CreatureId[];
  /**
   * What begins at a step: the step's `id`, or `event 4` for the event that is
   * step 4 of the scene, counted from 0.
   */
  readonly acts: Readonly<Record<string, readonly Act[]>>;
};

const endTurns = (...by: readonly CreatureId[]): readonly Before[] =>
  by.map((creature) => ({ act: "endTurn", by: creature }));
const attack = (
  by: CreatureId,
  weapon: string,
  at: CreatureId,
): Extract<Act, { readonly act: "attack" }> => ({
  act: "attack",
  by,
  weapon,
  at,
});
const swing = attack("attacker", "Greatsword", "rogue");
const hammer = attack("attacker", "Warhammer", "rogue");
const strikeTiefling = attack("attacker", "Greatsword", "tieflingCleric");

/** The Bond in the first round and Hold Person in the second. */
const bondThenHold = (caster: "cleric" | "orcCleric"): readonly Before[] => [
  ...endTurns("attacker", "rogue"),
  { act: "cast", by: caster, spell: "warding_bond", on: ["rogue"] },
  ...endTurns(caster, "tough", "attacker", "rogue"),
  {
    act: "cast",
    by: caster,
    spell: "hold_person",
    on: ["tough"],
    fails: ["tough"],
  },
];
const toughEndsTurnHeld: Before = {
  act: "endTurn",
  by: "tough",
  fails: ["tough"],
};
const bothSpells = {
  spells: ["warding_bond", "hold_person"],
  slots: [{ spellLevel: 2, count: 2 }],
} satisfies Loadout;

/** The attacker's turn, with the Bond on the Rogue and the Tough held. */
const bonded: Stage = {
  order: ["attacker", "rogue", "cleric", "tough"],
  loadouts: { cleric: bothSpells },
  before: [...bondThenHold("cleric"), ...endTurns("cleric"), toughEndsTurnHeld],
  acts: { "a1.roll": [swing], "a2.roll": [swing] },
};
const hammered: Stage = {
  ...bonded,
  loadouts: { cleric: bothSpells, attacker: { weapon: "warhammer" } },
  acts: { "a1.roll": [hammer] },
};
/** The Tough's turn, a moment earlier. */
const toughsTurn: Stage = {
  ...bonded,
  before: [...bondThenHold("cleric"), ...endTurns("cleric")],
  acts: { "event 0": endTurns("tough") },
};
const besideTheSphere: Stage = {
  order: ["attacker", "rogue", "cleric", "wizard", "tough"],
  loadouts: {
    cleric: bothSpells,
    wizard: {
      spells: ["flaming_sphere"],
      slots: [{ spellLevel: 2, count: 1 }],
    },
  },
  before: [
    ...endTurns("attacker", "rogue"),
    { act: "cast", by: "cleric", spell: "warding_bond", on: ["rogue"] },
    ...endTurns("cleric", "wizard", "tough", "attacker", "rogue"),
    {
      act: "cast",
      by: "cleric",
      spell: "hold_person",
      on: ["tough"],
      fails: ["tough"],
    },
    ...endTurns("cleric"),
    { act: "cast", by: "wizard", spell: "flaming_sphere", on: [] },
    ...endTurns("wizard"),
  ],
  acts: { "event 0": [{ act: "endTurnBesideSphere", by: "tough" }] },
};

const tieflingHolds: Stage = {
  order: ["attacker", "tieflingCleric", "tough"],
  loadouts: {
    tieflingCleric: {
      spells: ["hold_person"],
      slots: [{ spellLevel: 2, count: 1 }],
    },
  },
  before: [
    ...endTurns("attacker"),
    {
      act: "cast",
      by: "tieflingCleric",
      spell: "hold_person",
      on: ["tough"],
      fails: ["tough"],
    },
    ...endTurns("tieflingCleric"),
    toughEndsTurnHeld,
  ],
  acts: { "a1.roll": [strikeTiefling] },
};
const tieflingBanes: Stage = {
  order: ["attacker", "tieflingCleric"],
  loadouts: {
    tieflingCleric: { spells: ["bane"], slots: [{ spellLevel: 1, count: 1 }] },
  },
  before: [
    ...endTurns("attacker"),
    {
      act: "cast",
      by: "tieflingCleric",
      spell: "bane",
      on: ["attacker"],
      fails: ["attacker"],
    },
    ...endTurns("tieflingCleric"),
  ],
  acts: { "a1.roll": [strikeTiefling] },
};

const oneThirdLevelSlot = [{ spellLevel: 3, count: 1 }] as const;
const fireballOnBoth: Stage = {
  order: ["enemyWizard", "blesser", "holder", "tough"],
  loadouts: {
    enemyWizard: { spells: ["fireball"], slots: oneThirdLevelSlot },
    blesser: { spells: ["bless"], slots: [{ spellLevel: 1, count: 1 }] },
    holder: { spells: ["hold_person"], slots: [{ spellLevel: 2, count: 1 }] },
  },
  before: [
    ...endTurns("enemyWizard"),
    { act: "cast", by: "blesser", spell: "bless", on: ["holder"] },
    ...endTurns("blesser"),
    {
      act: "cast",
      by: "holder",
      spell: "hold_person",
      on: ["tough"],
      fails: ["tough"],
    },
    ...endTurns("holder"),
    toughEndsTurnHeld,
  ],
  acts: {
    "event 0": [
      {
        act: "cast",
        by: "enemyWizard",
        spell: "fireball",
        on: ["blesser", "holder"],
      },
    ],
  },
};

export const stages: Readonly<Record<Scene["id"], Stage>> = {
  "shield-then-graze": bonded,
  "uncanny-dodge": bonded,
  "declined-then-sibling-attack": bonded,
  "share-breaks-concentration": bonded,
  "share-drops-the-caster": bonded,
  "natural-20-with-shield": bonded,
  "reaction-already-spent": bonded,
  "reaction-returns-without-shield": {
    ...bonded,
    acts: {
      "a1.roll": [swing],
      "event 4": endTurns("attacker"),
      "event 5": endTurns("rogue", "cleric", "tough"),
      "a2.roll": [swing],
    },
  },
  "unseen-attacker": {
    ...bonded,
    acts: { "a1.roll": [{ ...swing, unseen: true }] },
  },
  "push-before-damage": hammered,
  "damage-before-push": hammered,
  "dodge-then-push-before-damage": hammered,
  "repeated-save-succeeds": toughsTurn,
  "repeated-save-fails": toughsTurn,
  // The scene goes on from `share-breaks-concentration`, so that is played first.
  "repeated-save-after-the-spell": {
    ...bonded,
    hpAtFirst: { rogue: 43, cleric: 38 },
    before: [
      ...bonded.before,
      { ...swing, breaks: { natural: 12, dice: [6, 6] } },
      ...endTurns("attacker", "rogue", "cleric"),
    ],
    acts: {
      "event 0": [{ act: "dodge", by: "tough" }, ...endTurns("tough")],
    },
  },
  "turn-end-hold-first": besideTheSphere,
  "turn-end-sphere-first": besideTheSphere,
  "temporary-hit-points": bonded,
  "protected-creature-drops": bonded,
  "save-first-hold-person": tieflingHolds,
  "reaction-first-hold-person": tieflingHolds,
  "save-first-bane": tieflingBanes,
  "reaction-first-bane": tieflingBanes,
  "attacker-orders-save-first-bane": tieflingBanes,
  "attacker-orders-reaction-first-bane": tieflingBanes,
  "counterspell-on-counterspell": {
    order: ["enemyWizard", "wizard", "rescuer"],
    loadouts: {
      enemyWizard: { spells: ["fireball"], slots: oneThirdLevelSlot },
      wizard: { spells: ["counterspell"], slots: oneThirdLevelSlot },
      rescuer: { spells: ["counterspell"], slots: oneThirdLevelSlot },
    },
    before: [],
    // The rescuer is 100 feet from the enemy Wizard and 50 from the Wizard.
    castingsAnswered: { enemyWizard: ["wizard"], wizard: ["rescuer"] },
    acts: {
      "event 0": [
        { act: "cast", by: "enemyWizard", spell: "fireball", on: ["wizard"] },
      ],
    },
  },
  "fireball-blesser-saves-first": fireballOnBoth,
  "fireball-holder-saves-first": fireballOnBoth,
  "fire-shield-outlives-its-caster": {
    order: ["attacker", "wizard"],
    loadouts: {
      wizard: {
        spells: ["fire_shield"],
        slots: [{ spellLevel: 4, count: 1 }],
      },
    },
    before: [
      ...endTurns("attacker"),
      { act: "cast", by: "wizard", spell: "fire_shield", on: [] },
      ...endTurns("wizard"),
    ],
    acts: {
      "a1.roll": [attack("attacker", "Greatsword", "wizard")],
      "fireShield.dice": [{ act: "flames" }],
    },
  },
  "feather-fall-chooses-two": {
    order: ["wizard", "allyOne", "allyTwo", "goblinBoss"],
    loadouts: {
      wizard: {
        spells: ["feather_fall"],
        slots: [{ spellLevel: 1, count: 4 }],
      },
    },
    before: [],
    falling: ["allyOne", "allyTwo", "goblinBoss"],
    acts: {
      "event 0": [{ act: "fall", who: "goblinBoss" }],
      "fall.dice.goblinBoss": [{ act: "land", who: "goblinBoss" }],
      "event 5": [
        { act: "land", who: "allyOne" },
        { act: "land", who: "allyTwo" },
      ],
    },
  },
  "nick-keeps-the-bonus-action": {
    order: ["rogue", "goblinBoss"],
    before: [],
    acts: {
      "a1.roll": [attack("rogue", "Scimitar", "goblinBoss")],
      "a2.roll": [{ act: "nick", by: "rogue", at: "goblinBoss" }],
    },
  },
  "great-weapon-savage-attacker": {
    order: ["fighter", "goblinBoss"],
    before: [],
    acts: { "a1.roll": [attack("fighter", "Greatsword", "goblinBoss")] },
  },
  "bless-with-bane": {
    order: ["cleric", "tieflingCleric", "fighter", "warlock", "goblinBoss"],
    loadouts: {
      cleric: { spells: ["bless"], slots: [{ spellLevel: 1, count: 1 }] },
      tieflingCleric: {
        spells: ["bane"],
        slots: [{ spellLevel: 1, count: 1 }],
      },
      fighter: { weapon: "longsword" },
      // The scene names no spell. The Warlock's save DC is the scene's 13.
      warlock: {
        spells: ["hideous_laughter"],
        slots: [{ spellLevel: 1, count: 2 }],
      },
    },
    before: [
      { act: "cast", by: "cleric", spell: "bless", on: ["fighter"] },
      ...endTurns("cleric"),
      {
        act: "cast",
        by: "tieflingCleric",
        spell: "bane",
        on: ["fighter"],
        fails: ["fighter"],
      },
      ...endTurns("tieflingCleric"),
    ],
    acts: {
      "a1.roll": [attack("fighter", "Longsword", "goblinBoss")],
      "event 2": [
        ...endTurns("fighter"),
        {
          act: "cast",
          by: "warlock",
          spell: "hideous_laughter",
          on: ["fighter"],
        },
      ],
    },
  },
  "sanctuary-new-target": {
    order: ["attacker", "cleric", "rogue"],
    loadouts: {
      cleric: { spells: ["sanctuary"], slots: [{ spellLevel: 1, count: 1 }] },
    },
    before: [
      ...endTurns("attacker"),
      { act: "cast", by: "cleric", spell: "sanctuary", on: ["rogue"] },
      ...endTurns("cleric", "rogue"),
    ],
    acts: { "a1.sanctuary": [swing], "a2.sanctuary": [swing] },
  },
  "relentless-endurance-keeps-the-bond": {
    order: ["attacker", "rogue", "orcCleric", "tough"],
    loadouts: { orcCleric: bothSpells },
    before: [
      ...bondThenHold("orcCleric"),
      ...endTurns("orcCleric"),
      toughEndsTurnHeld,
    ],
    acts: { "a1.roll": [swing] },
  },
  "rebuke-stops-the-second-attack": {
    order: ["goblinBoss", "warlock"],
    loadouts: {
      warlock: {
        spells: ["hellish_rebuke"],
        slots: [{ spellLevel: 1, count: 2 }],
      },
    },
    before: [],
    acts: {
      "a1.roll": [
        { act: "multiattack", by: "goblinBoss" },
        attack("goblinBoss", "Scimitar", "warlock"),
      ],
    },
  },
};
