// An action goes on after a Reaction as if what the Reaction left had been
// there from the start. The same action is played to its end
// (a) with the Reactions already spent,
// (b) with every Reaction declined, and
// (c) with every Reaction taken.
// (a) and (b) ask the same and end the same. (c) asks and ends as (a) does on a
// battle that starts with what the Reaction leaves: after Shield, a target whose
// Armor Class was 5 higher all along.
// (b) and (c) save and load the battle at every question. The play they are
// compared with doesn't, so that what a save loses shows too.
// A Reaction that drops the creature in the middle of its action is played last.
import { armorClass } from "@dnd/shared-algebras/armor-class-algebra";
import { classLevel, Hp, movementFeet, resourceCount } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  allyId,
  attackerId,
  DAMAGE_DIE,
  played,
  secondTargetId,
  targetId,
  type Act,
  type Answers,
  type Play,
  type Played,
  type Question,
  type Seed,
} from "./action-after-reaction.test-support.ts";
import { battleAmmunitionStock } from "./battle-ammunition.ts";
import type { BattleReadiedSpellTrigger } from "./battle-interrupt-triggers.ts";
import { attackActionOptionsForActor } from "./battle-reducer/attack-damage-apply.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  battleRuntimeSessionWithState,
  type BattleRuntimeSession,
} from "./battle-runtime-context.ts";
import {
  battleId,
  cantripSpellInvocationRef,
  characterBattleFeatureInitForTest,
  characterSeed,
  cuttingWordsAttackOnlyUnit,
  cuttingWordsResource,
  endTurn,
  fighterAttackSubject,
  greataxeWeaponMasterySelections,
  grazeWeaponMasterySelections,
  huntersPreyUnitRef,
  longswordWeaponMasterySelections,
  masteryCleaveUnitRefs,
  masteryGrazeUnitRefs,
  masteryToppleUnitRefs,
  quarterstaffWeaponMasterySelections,
  recklessAttackFeature,
  requireCharacterSpellProcedureRefForTest,
  requireResolved,
  resolveReadySpellForTest,
  startBattleSessionRight,
  statBlockAttackSubjectForTest,
  supportedBattleUnitRef,
  tacticalMasterReplacementUnitRefs,
  testDaggerAttack,
  testGrazeWeaponAttack,
  testGrazeWeaponUnitRef,
  testGreataxeAttack,
  testLongswordAttack,
  testQuarterstaffAttack,
  testSlingAttack,
  testSlingUnitRef,
  uncannyDodgeUnit,
  unitLibrary,
  withBardicInspirationDie,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { battleEffectExecutionOrdinal } from "./identity.ts";
import {
  discoverBattleActCandidates,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import { monster } from "./stat-block-attack-rider.test-support.ts";
import { battleUnitRefWithSupportProfiles } from "./unit-feature-support.ts";
import {
  bonusSpellAct,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

type Creature =
  BattleState["combatants"] extends ReadonlyMap<CombatantId, infer Value>
    ? Value
    : never;
type Character = Extract<Creature["origin"], { readonly kind: "character" }>;
type Change = (state: BattleState) => BattleState;

/** The seed of a character with all that the seeds give it. */
const merged = (...seeds: readonly Seed[]): Seed =>
  seeds.reduce<Seed>(
    (all, seed) => ({
      ...all,
      ...seed,
      unitFeatures: [...(all.unitFeatures ?? []), ...(seed.unitFeatures ?? [])],
      characterUnitRefs: [
        ...(all.characterUnitRefs ?? []),
        ...(seed.characterUnitRefs ?? []),
      ],
      resources: [...(all.resources ?? []), ...(seed.resources ?? [])],
    }),
    {},
  );

const units = (...ids: readonly string[]) =>
  ids.map((id) => supportedBattleUnitRef(unitLibrary.requireUnit(id)));

const spellcaster = ({
  className = "wizard",
  cantrips = [],
  prepared = [],
  spellLevel = 1,
}: {
  readonly className?: "wizard" | "paladin";
  readonly cantrips?: readonly string[];
  readonly prepared?: readonly string[];
  readonly spellLevel?: 1 | 2 | 3;
}): Seed => ({
  spellcasting: wizardSpellcasting({
    className,
    cantrips: cantrips.map((id) => spellRecord(id)),
    preparedSpells: prepared.map((id) => spellRecord(id)),
    spellSlots: [{ spellLevel, count: 1 }],
  }),
});
const shieldCaster = spellcaster({ prepared: ["shield"] });
const counterspeller = spellcaster({
  prepared: ["counterspell"],
  spellLevel: 3,
});

const barbarian: Seed = {
  classLevels: [{ className: "barbarian", level: 9 }],
  unitFeatures: [recklessAttackFeature()],
  characterUnitRefs: units("barbarian_brutal_strike"),
};
const tactician: Seed = {
  weaponMasteries: longswordWeaponMasterySelections(),
  characterUnitRefs: tacticalMasterReplacementUnitRefs(),
};
const cleaver: Seed = {
  attack: testGreataxeAttack(),
  weaponMasteries: greataxeWeaponMasterySelections(),
  characterUnitRefs: masteryCleaveUnitRefs(),
};

const defensiveTactics = unitLibrary.requireUnit("ranger_defensive_tactics");
const multiattackDefense: Seed = {
  characterUnitRefs: [
    Result.getOrThrow(
      battleUnitRefWithSupportProfiles({
        unit: defensiveTactics,
        unitRef: {
          unitId: defensiveTactics.id,
          selectedOption: {
            kind: "attackRollDefense",
            selection: "repeatAttackerAfterHitDisadvantage",
          },
        },
      }),
    ),
  ],
};
const uncannyDodge: Seed = {
  unitFeatures: [
    characterBattleFeatureInitForTest(uncannyDodgeUnit(), [
      { className: "rogue", level: classLevel(5) },
    ]),
  ],
  characterUnitRefs: units("rogue_uncanny_dodge"),
};
const cuttingWords: Seed = {
  classLevels: [{ className: "bard", level: 3 }],
  resources: [cuttingWordsResource({ unit: cuttingWordsAttackOnlyUnit() })],
  characterUnitRefs: [
    {
      unit: cuttingWordsAttackOnlyUnit(),
      supportProfiles: ["reactionRollOrDamageReduction"],
    },
  ],
};
const retaliation: Seed = {
  attack: testLongswordAttack(),
  unitFeatures: [
    characterBattleFeatureInitForTest(
      unitLibrary.requireUnit("barbarian_retaliation"),
      [{ className: "barbarian", level: classLevel(10) }],
    ),
  ],
  characterUnitRefs: units("barbarian_retaliation"),
};

const thrownDagger: Act = ({ state }) => {
  const option = attackActionOptionsForActor(state, attackerId).find(
    (candidate) =>
      candidate.kind === "weapon" &&
      candidate.weaponDelivery?.kind === "thrown",
  );
  if (option?.kind !== "weapon") throw new Error("Expected a throw.");
  return {
    tag: "action",
    actorId: attackerId,
    action: "attack",
    procedureRef: option.procedureRef,
    attackAbility: option.ability,
    attackDamageType: option.weapon.damage.damageType,
    weaponDelivery: "thrown",
  };
};
const multiattack: Act = ({ state }) => {
  const act = discoverBattleActCandidates(state).find(
    ({ subject }) =>
      subject.tag === "action" && subject.action === "multiattack",
  );
  if (act === undefined) throw new Error("Expected Multiattack.");
  return act.subject;
};

/** A Reaction window that an action opens when every Reaction can be taken. */
type Window = keyof typeof WINDOWS;
const WINDOWS = {
  cast: { by: allyId, choices: "spellCast: castTriggeredReactionSpell" },
  hit: {
    by: targetId,
    choices: "attackHit: attackDamageReduction, castTriggeredReactionSpell",
  },
  damage: { by: targetId, choices: "afterDamage: castTriggeredReactionSpell" },
} as const;

/** Asked of a casting only when somebody could react to it. */
const CASTING_FACTS = "targetSpatialFacts: Spell-cast Reaction facts";

type ActionCase = {
  readonly action: string;
  readonly attacker: Seed | { readonly slug: string };
  readonly acts: Play["acts"];
  /** Whether the target acts, and the attacker reacts to it. */
  readonly onTargetsTurn?: true;
  /** The windows when all decline, when they aren't windowsOf's. */
  readonly windows?: readonly Window[];
  /** Whether its damage reaches both the target and the creature beside it. */
  readonly hitsBoth?: true;
  /** The question that it asks only when somebody could react to it. */
  readonly asksOfReactions?: string;
  /** What the target of the attack has besides its Reaction. */
  readonly target?: Seed;
  readonly prepared?: Change;
  /** Whether another creature stands beside the target. */
  readonly besideAnother?: true;
  readonly castsSpell?: true;
  /** Whether it meets every Reaction. The others meet Shield. */
  readonly representative?: true;
  /** Whether it is made from more than 5 feet away. */
  readonly ranged?: true;
  /** The damage of the first hit, when the target takes more hits. */
  readonly firstHit?: number;
  readonly answers?: Omit<Answers, "total" | "spellSaver">;
};

const withWeapon = (name: string): Play["acts"] => [
  ({ state }) => fighterAttackSubject(state, name),
];
const withStatBlockAttacks = (...names: readonly string[]): Play["acts"] =>
  names.map(
    (name) =>
      ({ state }) =>
        statBlockAttackSubjectForTest(state, attackerId, name, "actions"),
  );
const casting = (spellId: string): Play["acts"] => [
  (session) => spellAct({ session, spellId }).subject,
];

/** The other creature's Help gives the first attack roll alone Advantage. */
const helped: Change = (state) => ({
  ...state,
  helpAttacks: [
    {
      helperId: secondTargetId,
      allyId: attackerId,
      targetEnemyId: targetId,
      expiresAt: { kind: "startOfTurn", combatantId: secondTargetId },
    },
  ],
});

const ACTIONS: readonly ActionCase[] = [
  {
    action: "a Longsword",
    attacker: {},
    acts: withWeapon("Longsword"),
    representative: true,
  },
  {
    action: "a Longsword with Help",
    attacker: {},
    acts: withWeapon("Longsword"),
    prepared: helped,
    besideAnother: true,
  },
  {
    action: "a Sling's bullet",
    attacker: {
      attack: testSlingAttack(),
      characterUnitRefs: [testSlingUnitRef()],
      ammunitionStocks: [battleAmmunitionStock("sling_bullet", 5)],
    },
    acts: withWeapon("Sling"),
    ranged: true,
  },
  {
    action: "a thrown Dagger",
    attacker: { attack: testDaggerAttack() },
    acts: [thrownDagger],
    ranged: true,
  },
  {
    action: "a declined Brutal Strike",
    attacker: barbarian,
    acts: withWeapon("Longsword"),
    answers: { decisions: { "Use Brutal Strike": "decline" } },
  },
  {
    action: "a Brutal Strike",
    attacker: barbarian,
    acts: withWeapon("Longsword"),
    answers: { decisions: { "Brutal Strike": "hamstring_blow" } },
  },
  {
    action: "Tactical Master's Slow",
    attacker: tactician,
    acts: withWeapon("Longsword"),
    answers: { decisions: { "Tactical Master mastery replacement": "slow" } },
  },
  {
    action: "a declined Tactical Master",
    attacker: tactician,
    acts: withWeapon("Longsword"),
    answers: {
      decisions: { "Tactical Master mastery replacement": "decline" },
    },
  },
  {
    action: "Topple",
    representative: true,
    attacker: {
      attack: testQuarterstaffAttack(),
      weaponMasteries: quarterstaffWeaponMasterySelections(),
      characterUnitRefs: masteryToppleUnitRefs(),
    },
    acts: withWeapon("Quarterstaff"),
  },
  {
    action: "Graze",
    attacker: {
      attack: testGrazeWeaponAttack(),
      weaponMasteries: grazeWeaponMasterySelections(),
      characterUnitRefs: [...masteryGrazeUnitRefs(), testGrazeWeaponUnitRef()],
    },
    acts: withWeapon(testGrazeWeaponUnitRef().unit.id),
  },
  {
    action: "a Divine Smite",
    representative: true,
    attacker: {
      classLevels: [{ className: "paladin", level: 5 }],
      ...spellcaster({ className: "paladin", prepared: ["divine_smite"] }),
    },
    acts: withWeapon("Longsword"),
    windows: ["hit", "cast", "damage"],
    asksOfReactions: CASTING_FACTS,
  },
  {
    action: "a Cleave past the target",
    hitsBoth: true,
    representative: true,
    attacker: cleaver,
    acts: withWeapon("Greataxe"),
    besideAnother: true,
  },
  {
    action: "a Cleave into the target",
    hitsBoth: true,
    representative: true,
    attacker: cleaver,
    acts: withWeapon("Greataxe"),
    besideAnother: true,
    answers: { firstTarget: secondTargetId },
  },
  {
    action: "a Longsword against Multiattack Defense",
    attacker: {},
    acts: withWeapon("Longsword"),
    target: multiattackDefense,
  },
  {
    action: "a Cleave into Multiattack Defense",
    hitsBoth: true,
    attacker: cleaver,
    acts: withWeapon("Greataxe"),
    target: multiattackDefense,
    besideAnother: true,
    answers: { firstTarget: secondTargetId },
  },
  {
    action: "a Stirge that attaches",
    attacker: { slug: "stirge" },
    acts: withStatBlockAttacks("Proboscis"),
  },
  {
    action: "an Allosaurus that gains a Bite",
    attacker: { slug: "allosaurus" },
    acts: withStatBlockAttacks("Claws"),
    answers: {
      facts: [
        {
          kind: "attackerMovedStraightTowardTarget",
          attackerId,
          targetId,
          movedFeet: movementFeet(30),
        },
      ],
    },
  },
  {
    action: "an Opportunity Attack",
    attacker: {},
    acts: [
      () => ({ tag: "runtimeCommand", actorId: targetId, command: "move" }),
    ],
    onTargetsTurn: true,
    asksOfReactions: "targetChoice: Attack target",
  },
  {
    action: "a Brown Bear's Multiattack",
    attacker: { slug: "brown_bear" },
    acts: [multiattack, ...withStatBlockAttacks("Bite", "Claw")],
    windows: ["hit", "damage", "hit", "damage"],
    firstHit: DAMAGE_DIE + 3,
  },
  {
    action: "Fire Bolt",
    attacker: spellcaster({ cantrips: ["fire_bolt"] }),
    acts: casting("fire_bolt"),
    castsSpell: true,
    ranged: true,
  },
  {
    action: "Scorching Ray",
    representative: true,
    windows: ["cast", "hit", "hit", "hit", "damage", "damage", "damage"],
    attacker: spellcaster({ prepared: ["scorching_ray"], spellLevel: 2 }),
    prepared: helped,
    besideAnother: true,
    acts: casting("scorching_ray"),
    castsSpell: true,
    ranged: true,
    firstHit: DAMAGE_DIE + (DAMAGE_DIE + 1),
  },
  {
    action: "Chromatic Orb",
    attacker: spellcaster({ prepared: ["chromatic_orb"] }),
    acts: casting("chromatic_orb"),
    castsSpell: true,
    ranged: true,
  },
  {
    action: "a Chromatic Orb that leaps from the target",
    hitsBoth: true,
    attacker: spellcaster({ prepared: ["chromatic_orb"] }),
    acts: casting("chromatic_orb"),
    castsSpell: true,
    ranged: true,
    besideAnother: true,
    answers: { dice: { "3d8": [3, 3, 4] } },
  },
  {
    action: "a Chromatic Orb that leaps to the target",
    hitsBoth: true,
    attacker: spellcaster({ prepared: ["chromatic_orb"] }),
    acts: casting("chromatic_orb"),
    castsSpell: true,
    ranged: true,
    besideAnother: true,
    answers: { dice: { "3d8": [3, 3, 4] }, firstTarget: secondTargetId },
  },
  {
    // It is paid for at its hit.
    action: "Spiritual Weapon",
    attacker: spellcaster({ prepared: ["spiritual_weapon"], spellLevel: 2 }),
    acts: [
      (session) =>
        bonusSpellAct({ session, spellId: "spiritual_weapon" }).subject,
    ],
    castsSpell: true,
    ranged: true,
  },
  {
    action: "Ice Knife",
    attacker: spellcaster({ prepared: ["ice_knife"] }),
    acts: casting("ice_knife"),
    windows: ["cast", "hit", "damage", "damage"],
    castsSpell: true,
    ranged: true,
    firstHit: DAMAGE_DIE,
  },
];

const withCreature =
  (id: CombatantId, change: (creature: Creature) => Creature): Change =>
  (state) => {
    const creature = state.combatants.get(id);
    return creature === undefined
      ? state
      : {
          ...state,
          combatants: new Map(state.combatants).set(id, change(creature)),
        };
  };
const withCharacter = (
  id: CombatantId,
  change: (character: Character) => Character,
): Change =>
  withCreature(id, (creature) => {
    if (creature.origin.kind !== "character")
      throw new Error(`Expected ${id} to be a character.`);
    return { ...creature, origin: change(creature.origin) };
  });
const all =
  (...changes: readonly Change[]): Change =>
  (state) =>
    changes.reduce((changed, change) => change(changed), state);

const unchanged: Change = (state) => state;

const withReaction = (available: boolean, ids: readonly CombatantId[]) =>
  all(
    ...ids.map((id) =>
      withCreature(id, (creature) => ({
        ...creature,
        reactionAvailable: available,
      })),
    ),
  );

const withArmorClass = (id: CombatantId, value: number): Change => {
  const base = {
    kind: "ability_sum",
    base: armorClass(value),
    abilityModifiers: ["dex"],
    source: "default_unarmored",
  } as const;
  return all(
    withCreature(id, (creature) => ({
      ...creature,
      armorClass: { ...creature.armorClass, base },
    })),
    withCharacter(id, (character) => ({
      ...character,
      unarmoredArmorClassBases: { shielded: base, unshielded: base },
    })),
  );
};

/** The spell cast in this turn, and the slot it took. */
const slotSpent = (id: CombatantId): Change =>
  all(
    withCharacter(id, (character) => {
      const { spellcasting } = character;
      if (spellcasting === undefined) throw new Error("Expected a caster.");
      return {
        ...character,
        spellcasting: {
          ...spellcasting,
          spellSlots: spellcasting.spellSlots.map((slot) => ({
            ...slot,
            expended: slot.count,
          })),
        },
      };
    }),
    ({ currentTurnResources, ...state }) => ({
      ...state,
      currentTurnResources: {
        ...currentTurnResources,
        levelOnePlusSpellCastsThisTurn: [
          ...currentTurnResources.levelOnePlusSpellCastsThisTurn,
          id,
        ],
        spellSlotUsesThisTurn: [
          ...currentTurnResources.spellSlotUsesThisTurn,
          { kind: "committed", combatantId: id },
        ],
      },
    }),
  );
/**
 * The turn lists its castings as they come. A Reaction's comes after the
 * casting of the action that it interrupts, and here it is there from the start.
 */
const withCastingsInAnyOrder: Change = ({
  currentTurnResources,
  ...state
}) => ({
  ...state,
  currentTurnResources: {
    ...currentTurnResources,
    levelOnePlusSpellCastsThisTurn: [
      ...currentTurnResources.levelOnePlusSpellCastsThisTurn,
    ].sort(),
    spellSlotUsesThisTurn: [...currentTurnResources.spellSlotUsesThisTurn].sort(
      (one, other) => one.combatantId.localeCompare(other.combatantId),
    ),
  },
});
const withHitPoints = (
  id: CombatantId,
  changed: (hitPoints: number) => number,
): Change =>
  withCreature(
    id,
    (creature) =>
      ({ ...creature, hp: Hp(changed(Number(creature.hp))) }) as Creature,
  );
const hitPointsOf = (state: BattleState, id: CombatantId) =>
  Number(state.combatants.get(id)?.hp);
const withoutUses = (id: CombatantId): Change =>
  withCharacter(id, (character) => ({
    ...character,
    resources: character.resources.map((resource) => ({
      ...resource,
      usesRemaining: resourceCount(0),
    })) as Character["resources"],
  }));

const ARMOR_CLASS = 10;
/** A roll that hits, and whether it still does past Shield's +5. */
const THROUGH = ARMOR_CLASS + 5;
const TURNED = ARMOR_CLASS + 4;

/**
 * A Reaction. It meets the `representative` actions, or every action when it
 * says so.
 */
type ReactionCase = {
  readonly reaction: string;
  readonly target: Seed;
  readonly attacker?: Seed;
  readonly ally?: Seed;
  readonly meetsEveryAction?: true;
  /** The actions that can meet it; any when omitted. */
  readonly against?: (action: ActionCase) => boolean;
  /** Against which the runtime is known to go wrong, and how. */
  readonly wrongAgainst?: {
    readonly issue: string;
    readonly action: (action: ActionCase) => boolean;
    /** Whether it is offered, and spent, without doing anything. */
    readonly offered: boolean;
  };
  readonly total: number;
  readonly prepared?: Change;
  /** Who is offered a Reaction, in order. */
  readonly offered: readonly CombatantId[];
  /** Who of them declines it. */
  readonly declines?: CombatantId;
  readonly spellSaver?: CombatantId;
  readonly spellWithstood?: true;
  /** What the table is asked for the Reaction itself. */
  readonly asks?: readonly string[];
  /** What the Reaction leaves for the action to go on with. */
  readonly leaves?: Change;
  /** The first attack roll as the Reaction leaves it. */
  readonly leavesTotal?: number;
  /** What it leaves at the end that would change the action from the start. */
  readonly adds?: (
    end: BattleState,
    start: BattleState,
    action: ActionCase,
  ) => BattleState;
};

/**
 * Shield's effect as a target whose Armor Class is 5 higher while the action
 * lasts. At its end the +5 is the effect's, the first that the creature gained.
 */
const shieldCast = (
  id: CombatantId,
): { readonly leaves: Change; readonly adds: Change } => ({
  leaves: all(
    slotSpent(id),
    withArmorClass(id, ARMOR_CLASS + 5),
    withCreature(id, (creature) => ({
      ...creature,
      nextEffectOrdinal: battleEffectExecutionOrdinal(
        Number(creature.nextEffectOrdinal) + 1,
      ),
    })),
  ),
  adds: all(
    withArmorClass(id, ARMOR_CLASS),
    withCreature(id, (creature) => ({
      ...creature,
      activeEffects: [
        expect.objectContaining({
          kind: "spellArmorClassBonus",
          bonus: 5,
          sourceCombatantId: id,
          expiresAt: { kind: "startOfTurn", combatantId: id },
        }) as Creature["activeEffects"][number],
        ...creature.activeEffects,
      ],
    })),
  ),
});

const LONGSWORD_DAMAGE = DAMAGE_DIE + 3;
const REBUKE_DAMAGE = DAMAGE_DIE + (DAMAGE_DIE + 1);
const RETALIATION_ROLL = "attackRoll: weapon_longsword attack roll";
/** Where the target can retaliate, and not with an attack of its own turn. */
const inMelee = ({ ranged, onTargetsTurn }: ActionCase) =>
  ranged === undefined && onTargetsTurn === undefined;
/** Counterspell is offered for nothing but Shield. */
const castsNothing = ({ attacker }: ActionCase) =>
  !("spellcasting" in attacker);
const spellSave = "savingThrowOutcome: Spell Saving Throw outcome";

const cleavesIntoTarget = ({ castsSpell, answers }: ActionCase) =>
  castsSpell === undefined && answers?.firstTarget === secondTargetId;

const REACTIONS: readonly ReactionCase[] = [
  {
    reaction: "Shield, and still a hit",
    meetsEveryAction: true,
    target: shieldCaster,
    total: THROUGH,
    offered: [targetId],
    ...shieldCast(targetId),
  },
  {
    reaction: "Shield, and a miss",
    meetsEveryAction: true,
    target: shieldCaster,
    total: TURNED,
    offered: [targetId],
    ...shieldCast(targetId),
  },
  {
    reaction: "Shield, a miss, and a Bardic Inspiration die",
    meetsEveryAction: true,
    target: shieldCaster,
    total: TURNED,
    prepared: (state) => withBardicInspirationDie(state, attackerId),
    offered: [targetId],
    ...shieldCast(targetId),
  },
  {
    reaction: "Uncanny Dodge",
    target: uncannyDodge,
    wrongAgainst: {
      issue: "#1337",
      action: (action) =>
        action.castsSpell === true || cleavesIntoTarget(action),
      offered: true,
    },
    total: THROUGH,
    offered: [targetId],
    // Half of the hit's damage, rounded down, is all that the target loses.
    adds: (end, start, { firstHit }) =>
      withHitPoints(targetId, (left) => {
        const hit = firstHit ?? hitPointsOf(start, targetId) - left;
        return left + Math.ceil(hit / 2);
      })(end),
  },
  {
    reaction: "Cutting Words, and still a hit",
    target: cuttingWords,
    total: ARMOR_CLASS + 1,
    offered: [targetId],
    leaves: withoutUses(targetId),
    leavesTotal: ARMOR_CLASS,
  },
  {
    reaction: "Cutting Words, and a miss",
    target: cuttingWords,
    total: ARMOR_CLASS,
    offered: [targetId],
    leaves: withoutUses(targetId),
    leavesTotal: ARMOR_CLASS - 1,
  },
  {
    reaction: "Shield, and Counterspell to it",
    target: shieldCaster,
    ally: counterspeller,
    against: castsNothing,
    total: TURNED,
    offered: [targetId, allyId],
    spellSaver: targetId,
    asks: [spellSave],
    leaves: slotSpent(allyId),
  },
  {
    reaction: "Shield, and Counterspell to it declined",
    target: shieldCaster,
    ally: counterspeller,
    against: castsNothing,
    total: TURNED,
    offered: [targetId, allyId],
    declines: allyId,
    ...shieldCast(targetId),
  },
  {
    reaction: "Counterspell to a smite",
    target: {},
    ally: counterspeller,
    against: ({ action }) => action === "a Divine Smite",
    total: THROUGH,
    offered: [allyId],
    spellSaver: attackerId,
    asks: [
      "triggeredUseDecision: Use with this hit's damage roll",
      CASTING_FACTS,
      spellSave,
    ],
    // The casting wastes the Bonus Action that it takes.
    leaves: all(slotSpent(allyId), ({ currentTurnResources, ...state }) => ({
      ...state,
      currentTurnResources: {
        ...currentTurnResources,
        currentHasBonusAction: false,
      },
    })),
  },
  {
    reaction: "Counterspell that the caster withstands",
    meetsEveryAction: true,
    target: {},
    ally: counterspeller,
    against: ({ castsSpell }) => castsSpell === true,
    total: THROUGH,
    offered: [allyId],
    spellSaver: attackerId,
    spellWithstood: true,
    asks: [spellSave],
    leaves: slotSpent(allyId),
  },
  {
    reaction: "Retaliation",
    target: retaliation,
    against: inMelee,
    total: THROUGH,
    offered: [targetId],
    asks: [
      RETALIATION_ROLL,
      "rolledDice: weapon_longsword damage (1d8+3-slashing)",
    ],
    leaves: withHitPoints(attackerId, (left) => left - LONGSWORD_DAMAGE),
  },
  {
    reaction: "Retaliation, and Shield to it",
    target: retaliation,
    attacker: shieldCaster,
    against: (action) =>
      inMelee(action) &&
      castsNothing(action) &&
      !("slug" in action.attacker || "classLevels" in action.attacker),
    total: TURNED,
    offered: [targetId, attackerId],
    asks: [RETALIATION_ROLL],
    leaves: shieldCast(attackerId).leaves,
    adds: shieldCast(attackerId).adds,
  },
  {
    reaction: "Hellish Rebuke",
    target: spellcaster({ prepared: ["hellish_rebuke"] }),
    total: THROUGH,
    offered: [targetId],
    spellSaver: attackerId,
    asks: [spellSave, "rolledDice: Spell damage (2d10-fire)"],
    leaves: all(
      slotSpent(targetId),
      withHitPoints(attackerId, (left) => left - REBUKE_DAMAGE),
    ),
  },
];

/** Every Reaction that a target and its ally can be offered to one attack. */
const EVERY_REACTION = {
  target: merged(
    uncannyDodge,
    spellcaster({ prepared: ["shield", "hellish_rebuke"] }),
  ),
  ally: counterspeller,
};

const rayReadiedFor =
  (session: BattleRuntimeSession, trigger: BattleReadiedSpellTrigger): Change =>
  (state) => {
    const ready = resolveReadySpellForTest({
      state,
      actorId: allyId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        allyId,
        cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
      ),
      trigger,
    });
    return requireResolved(
      endTurn({ state: requireResolved(ready).state, actorId: allyId }),
    ).state;
  };

const battle = (
  action: ActionCase,
  reaction: Pick<ReactionCase, "target" | "attacker" | "ally" | "prepared"> & {
    /** What the ally's Ray of Frost, Readied on its turn, waits for. */
    readonly allyReadiesFor?: BattleReadiedSpellTrigger;
  },
): BattleRuntimeSession => {
  const { allyReadiesFor } = reaction;
  const tough: Seed = { currentHp: 200, maxHp: 200 };
  const unarmed: Seed = { ...tough, attack: null };
  const session = startBattleSessionRight({
    battleId: battleId("action-after-reaction"),
    combatants: [
      "slug" in action.attacker
        ? monster(action.attacker.slug, attackerId, 20)
        : characterSeed({
            ...merged(tough, action.attacker, reaction.attacker ?? {}),
            initiative: 20,
          }),
      characterSeed({
        ...merged(unarmed, action.target ?? {}, reaction.target),
        combatantId: targetId,
        displayName: "Target",
        initiative: action.onTargetsTurn === undefined ? 10 : 30,
      }),
      ...(action.besideAnother === undefined
        ? []
        : [
            characterSeed({
              ...unarmed,
              combatantId: secondTargetId,
              displayName: "Another",
              initiative: 9,
            }),
          ]),
      ...(reaction.ally === undefined
        ? []
        : [
            characterSeed({
              ...merged(unarmed, reaction.ally),
              combatantId: allyId,
              displayName: "Ally",
              initiative: allyReadiesFor === undefined ? 8 : 30,
            }),
          ]),
    ],
  });
  const { state } = session;
  const sturdy = withCreature(attackerId, (creature) => ({
    ...creature,
    maxHp: Hp(200),
  }));
  const armored = all(
    sturdy,
    withHitPoints(attackerId, () => 200),
    ...[...state.combatants.values()].flatMap(({ combatantId, origin }) =>
      origin.kind === "character"
        ? [withArmorClass(combatantId, ARMOR_CLASS)]
        : [],
    ),
  );
  return battleRuntimeSessionWithState(
    session,
    all(
      allyReadiesFor === undefined
        ? unchanged
        : rayReadiedFor(session, allyReadiesFor),
      armored,
      action.prepared ?? unchanged,
      reaction.prepared ?? unchanged,
    )(state),
  );
};

const playedOn = (
  session: BattleRuntimeSession,
  start: BattleState,
  action: ActionCase,
  {
    reactions,
    declines,
    savedAtQuestions,
    ...answers
  }: Pick<Play, "reactions" | "declines" | "savedAtQuestions"> &
    Pick<Answers, "total" | "firstTotal" | "spellSaver" | "spellWithstood">,
): Played =>
  played({
    session: battleRuntimeSessionWithState(session, start),
    acts: action.acts,
    answers: { ...action.answers, ...answers },
    reactions,
    declines,
    savedAtQuestions,
  });

/** The windows that the action opens when all decline. */
const windowsOf = ({ castsSpell, windows }: ActionCase): readonly Window[] =>
  windows ?? [
    ...(castsSpell === undefined ? [] : (["cast"] as const)),
    "hit",
    "damage",
  ];

/** The questions without the last run of those that the Reaction asked. */
const without = (
  asked: readonly Question[],
  run: readonly string[],
): readonly Question[] => {
  const at = asked
    .flatMap((_, from) =>
      run.every((question, step) => asked[from + step]?.question === question)
        ? [from]
        : [],
    )
    .at(-1);
  if (at === undefined) throw new Error(`Nobody asked ${run.join(", ")}.`);
  return [...asked.slice(0, at), ...asked.slice(at + run.length)];
};

describe.each([
  {
    declined: "every Reaction",
    meets: () => true,
    ...EVERY_REACTION,
    offered: undefined,
  },
  {
    // The action goes on after its casting with no other window in between.
    declined: "Counterspell to a spell",
    meets: ({ castsSpell }: ActionCase) => castsSpell === true,
    target: {},
    ally: counterspeller,
    offered: [allyId],
  },
  {
    // The failed save comes before the damage and knocks the target Prone, which
    // would give a new attack roll Advantage.
    declined: "a spell Readied for a failed save",
    meets: ({ action }: ActionCase) => action === "Topple",
    target: {},
    ally: spellcaster({ cantrips: ["ray_of_frost"] }),
    allyReadiesFor: "saveFailed" as const,
    offered: [allyId],
  },
])("$declined declined", ({ meets, offered, ...reactions }) => {
  test.each(ACTIONS.filter(meets))("$action", (action) => {
    const session = battle(action, reactions);
    const reactors = [targetId, allyId];
    const playedFrom = (start: BattleState, savedAtQuestions: boolean) =>
      playedOn(session, start, action, {
        reactions: "declined",
        savedAtQuestions,
        total: THROUGH,
      });

    const spent = playedFrom(
      withReaction(false, reactors)(session.state),
      false,
    );
    const declined = playedFrom(session.state, true);

    expect.soft(spent.offered).toEqual([]);
    const windows = windowsOf(action).map((window) => WINDOWS[window]);
    expect
      .soft(declined.offered)
      .toEqual(offered ?? windows.map(({ by }) => by));
    if (offered === undefined)
      expect
        .soft(declined.choices)
        .toEqual(windows.map(({ choices }) => choices));
    expect
      .soft(
        action.asksOfReactions === undefined
          ? declined.asked
          : without(declined.asked, [action.asksOfReactions]),
      )
      .toEqual(spent.asked);
    // The action is what its name says, and not a plain hit in every play.
    const asked = spent.asked.map(({ question }) => question);
    for (const label of Object.keys(action.answers?.decisions ?? {}))
      expect.soft(asked.join()).toContain(`: ${label}`);
    if (action.hitsBoth)
      for (const id of [targetId, secondTargetId])
        expect.soft(hitPointsOf(spent.end, id)).toBeLessThan(200);
    expect.soft(declined.end).toEqual(withReaction(true, reactors)(spent.end));
  });
});

describe.each(REACTIONS)("$reaction", (reaction) => {
  const { against = () => true, wrongAgainst } = reaction;
  const isWrong = (action: ActionCase) => wrongAgainst?.action(action) ?? false;
  const actions = ACTIONS.filter(
    (action) =>
      (reaction.meetsEveryAction ?? action.representative ?? false) &&
      against(action),
  );

  const goesOnAsIfItWasThereFromTheStart = (action: ActionCase) => {
    const { offered, declines, total, leaves, leavesTotal, adds } = reaction;
    const { spellWithstood = false } = reaction;
    const spellSaver = reaction.spellSaver ?? targetId;
    const session = battle(action, reaction);
    const { state } = session;
    const takers = offered.filter((id) => id !== declines);

    const taken = playedOn(session, state, action, {
      reactions: "taken",
      declines,
      savedAtQuestions: true,
      total,
      spellSaver,
      spellWithstood,
    });
    const alike = playedOn(
      session,
      all(withReaction(false, takers), leaves ?? unchanged)(state),
      action,
      {
        reactions: "declined",
        savedAtQuestions: false,
        total,
        firstTotal: leavesTotal,
        spellSaver,
      },
    );

    if (
      reaction.reaction === "Shield, a miss, and a Bardic Inspiration die" &&
      action.action === "a Longsword"
    ) {
      const rolls = taken.asked.filter(({ question }) =>
        question.startsWith("attackRoll:"),
      );
      expect(rolls).toHaveLength(2);
      expect(rolls[0]!.bardicInspirationOffered).toBeUndefined();
      expect(rolls[1]!.bardicInspirationOffered).toBe(true);
      const addedDie = taken.asked.indexOf(rolls[1]!);
      const damage = taken.asked.findIndex(({ question }) =>
        question.startsWith("rolledDice:"),
      );
      expect(damage).toBeGreaterThan(addedDie);
      expect(
        state.combatants
          .get(attackerId)
          ?.activeEffects.some(({ kind }) => kind === "bardicInspirationDie"),
      ).toBe(true);
      expect(
        taken.end.combatants
          .get(attackerId)
          ?.activeEffects.some(({ kind }) => kind === "bardicInspirationDie"),
      ).toBe(false);
    }

    expect.soft(taken.offered).toEqual(offered);
    expect.soft(alike.offered).toEqual([]);
    expect.soft(without(taken.asked, reaction.asks ?? [])).toEqual(alike.asked);
    expect
      .soft(withCastingsInAnyOrder(taken.end))
      .toEqual(
        withCastingsInAnyOrder((adds ?? unchanged)(alike.end, state, action)),
      );
  };

  test.each(actions.filter((action) => !isWrong(action)))(
    "$action",
    goesOnAsIfItWasThereFromTheStart,
  );

  // The Reaction does nothing. Once the issue is repaired this goes red, and
  // the Reaction's `wrongAgainst` can go.
  const wrong = actions.filter(isWrong);
  if (wrongAgainst !== undefined)
    test.each(wrong)(
      `$action, wrong as ${wrongAgainst.issue} says`,
      (action) => {
        const session = battle(action, reaction);
        const { total } = reaction;
        const taken = playedOn(session, session.state, action, {
          reactions: "taken",
          savedAtQuestions: true,
          total,
        });
        const unreacted = playedOn(
          session,
          withReaction(false, [targetId])(session.state),
          action,
          { reactions: "declined", savedAtQuestions: false, total },
        );
        expect(taken.offered).toEqual(wrongAgainst.offered ? [targetId] : []);
        expect(taken.asked).toEqual(unreacted.asked);
        expect(taken.end).toEqual(
          withReaction(!wrongAgainst.offered, [targetId])(unreacted.end),
        );
      },
    );
});

// ASSUMPTIONS.md A190: a Reaction takes back nothing of what has begun, though
// it drops the creature that began it to 0 Hit Points.
describe("A creature that a Reaction drops to 0 Hit Points", () => {
  const rayReadiedForThe = (allyReadiesFor: BattleReadiedSpellTrigger) => ({
    target: {},
    ally: spellcaster({ cantrips: ["ray_of_frost"] }),
    allyReadiesFor,
  });
  const bless: ActionCase = {
    action: "Bless",
    attacker: spellcaster({ prepared: ["bless"] }),
    acts: casting("bless"),
    castsSpell: true,
  };
  const declinedHordeBreaker: ActionCase = {
    action: "a declined Horde Breaker",
    attacker: {
      classLevels: [{ className: "ranger", level: 3 }],
      characterUnitRefs: [huntersPreyUnitRef("hordeBreaker")],
    },
    acts: withWeapon("Longsword"),
    besideAnother: true,
    answers: { decisions: { "Use Horde Breaker": "decline" } },
  };
  const actionCalled = (name: string): ActionCase => {
    const found = [...ACTIONS, bless, declinedHordeBreaker].find(
      ({ action }) => action === name,
    );
    if (found === undefined) throw new Error(`No action is called ${name}.`);
    return found;
  };

  /** The action of a creature with 1 Hit Point, with the Reactions and without. */
  const playedByTheWeak = (
    name: string,
    reaction: Parameters<typeof battle>[1],
  ) => {
    const action = actionCalled(name);
    const session = battle(action, {
      ...reaction,
      prepared: withHitPoints(attackerId, () => 1),
    });
    const unreacted = playedOn(
      session,
      withReaction(false, [targetId, allyId])(session.state),
      action,
      { reactions: "declined", savedAtQuestions: false, total: THROUGH },
    );
    const { end, asked } = playedOn(session, session.state, action, {
      reactions: "taken",
      savedAtQuestions: true,
      total: THROUGH,
      spellSaver: attackerId,
    });
    expect(hitPointsOf(end, attackerId)).toBe(0);
    return {
      end,
      asked,
      unreacted: unreacted.end,
      askedUnreacted: unreacted.asked,
    };
  };
  /** A monster that dies has no turn left to end. */
  const expectTheTurnToEnd = (state: BattleState) => {
    if (currentActorId(state) === attackerId)
      expect(endTurn({ state, actorId: attackerId }).tag).toBe("resolved");
  };

  test.each([
    ["attackHit", "a Longsword"],
    ["attackHit", "a thrown Dagger"],
    ["attackHit", "Topple"],
    ["attackHit", "a Stirge that attaches"],
    ["attackHit", "an Allosaurus that gains a Bite"],
    ["attackHit", "Fire Bolt"],
    ["attackHit", "Scorching Ray"],
    ["attackHit", "a Chromatic Orb that leaps from the target"],
    ["attackHit", "Ice Knife"],
    ["spellCast", "Fire Bolt"],
    ["spellCast", "Scorching Ray"],
    ["spellCast", "Spiritual Weapon"],
    ["spellCast", "Ice Knife"],
  ] as const)(
    "at its %s goes on with %s, and concentrates on nothing",
    (trigger, name) => {
      const { end, unreacted } = playedByTheWeak(
        name,
        rayReadiedForThe(trigger),
      );
      for (const id of [targetId, secondTargetId])
        expect(hitPointsOf(end, id)).toBe(hitPointsOf(unreacted, id));
      expect(end.combatants.get(attackerId)?.concentration).toBeNull();
      expectTheTurnToEnd(end);
    },
  );

  test("casts a Concentration spell that ends at once", () => {
    const { end, unreacted } = playedByTheWeak(
      "Bless",
      rayReadiedForThe("spellCast"),
    );
    expect(unreacted.combatants.get(targetId)?.activeEffects).toHaveLength(1);
    expect(end.combatants.get(targetId)?.activeEffects).toEqual([]);
    expect(end.combatants.get(attackerId)?.concentration).toBeNull();
    expectTheTurnToEnd(end);
  });

  test("loses a Cleave, but not one already rolled for", () => {
    for (const reaction of [
      rayReadiedForThe("attackHit"),
      { target: spellcaster({ prepared: ["hellish_rebuke"] }) },
    ]) {
      const { end, asked, unreacted } = playedByTheWeak(
        "a Cleave past the target",
        reaction,
      );
      expect(hitPointsOf(unreacted, secondTargetId)).toBeLessThan(200);
      expect(hitPointsOf(end, secondTargetId)).toBe(200);
      expect(asked.map(({ question }) => question).join()).not.toContain(
        "Cleave",
      );
      expectTheTurnToEnd(end);
    }
    // The ray answers the Shield that the Cleave's roll brings on.
    const { end, unreacted } = playedByTheWeak("a Cleave into the target", {
      ...rayReadiedForThe("spellCast"),
      target: shieldCaster,
    });
    expect(hitPointsOf(end, targetId)).toBeLessThan(200);
    expect(hitPointsOf(end, targetId)).toBe(hitPointsOf(unreacted, targetId));
    expectTheTurnToEnd(end);
  });

  test("loses a Cleave whose answers all came with the attack", () => {
    const { acts } = actionCalled("a Cleave past the target");
    const play: Omit<Play, "reactions"> = {
      session: battle(actionCalled("a Cleave past the target"), {
        target: spellcaster({ prepared: ["hellish_rebuke"] }),
        prepared: withHitPoints(attackerId, () => 1),
      }),
      acts,
      answers: { total: THROUGH, spellSaver: attackerId },
      savedAtQuestions: false,
    };
    const declined = played({ ...play, reactions: "declined" });
    expect(hitPointsOf(declined.end, secondTargetId)).toBeLessThan(200);
    const { end } = played({
      ...play,
      reactions: "taken",
      ahead: declined.given,
    });
    expect(hitPointsOf(end, attackerId)).toBe(0);
    expect(hitPointsOf(end, targetId)).toBe(
      hitPointsOf(declined.end, targetId),
    );
    expect(hitPointsOf(end, secondTargetId)).toBe(200);
    expectTheTurnToEnd(end);
  });

  test.each([
    {
      reaction: "a spell Readied for its hit",
      ...rayReadiedForThe("attackHit"),
    },
    {
      reaction: "Hellish Rebuke",
      target: spellcaster({ prepared: ["hellish_rebuke"] }),
    },
  ])("is no longer offered Horde Breaker after $reaction", (reaction) => {
    const { end, asked, unreacted, askedUnreacted } = playedByTheWeak(
      "a declined Horde Breaker",
      reaction,
    );
    const offersHordeBreaker = (questions: readonly Question[]) =>
      questions.some(({ question }) => question.endsWith("Use Horde Breaker"));
    expect(offersHordeBreaker(askedUnreacted)).toBe(true);
    expect(offersHordeBreaker(asked)).toBe(false);
    expect(hitPointsOf(end, targetId)).toBe(hitPointsOf(unreacted, targetId));
    expectTheTurnToEnd(end);
  });
});
