// An action goes on after a Reaction as if what the Reaction left had been
// there from the start. The same action is played to its end
// (a) with the Reactions already spent,
// (b) with every Reaction declined, and
// (c) with every Reaction taken.
// (a) and (b) ask the same and end the same. (c) asks and ends as (a) does on a
// battle that starts with what the Reaction leaves: after Shield, a target whose
// Armor Class was 5 higher all along.
import { armorClass } from "@dnd/shared-algebras/armor-class-algebra";
import {
  HEROIC_INSPIRATION_AVAILABLE,
  NO_HEROIC_INSPIRATION,
} from "@dnd/shared/game-facts";
import {
  classLevel,
  d20Roll,
  Hp,
  movementFeet,
  resourceCount,
} from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  allyId,
  attackerId,
  DAMAGE_DIE,
  played,
  secondTargetId,
  targetId,
  type Answers,
  type Play,
  type Played,
  type Question,
  type Seed,
} from "./action-after-reaction.test-support.ts";
import { battleAmmunitionStock } from "./battle-ammunition.ts";
import { attackActionOptionsForActor } from "./battle-reducer/attack-damage-apply.ts";
import {
  battleRuntimeSessionWithState,
  type BattleRuntimeSession,
} from "./battle-runtime-context.ts";
import {
  battleId,
  characterBattleFeatureInitForTest,
  characterSeed,
  cuttingWordsAttackOnlyUnit,
  cuttingWordsResource,
  fighterAttackSubject,
  greataxeWeaponMasterySelections,
  grazeWeaponMasterySelections,
  longswordWeaponMasterySelections,
  masteryCleaveUnitRefs,
  masteryGrazeUnitRefs,
  masteryToppleUnitRefs,
  quarterstaffWeaponMasterySelections,
  recklessAttackFeature,
  savingThrowOutcomeFill,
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
import { HEROIC_INSPIRATION_REROLL_EFFECT_KIND } from "./battle-state-execution.ts";
import { battleEffectExecutionOrdinal } from "./identity.ts";
import type { BattleState, BattleSubject, CombatantId } from "./index.ts";
import { monster } from "./stat-block-attack-rider.test-support.ts";
import { battleUnitRefWithSupportProfiles } from "./unit-feature-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

type Creature =
  BattleState["combatants"] extends ReadonlyMap<infer _Id, infer Value>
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

const caster = (
  spells: readonly string[],
  spellLevel: 1 | 3 = 1,
  className: "wizard" | "paladin" = "wizard",
): Seed => ({
  spellcasting: wizardSpellcasting({
    className,
    cantrips: [],
    preparedSpells: spells.map((id) => spellRecord(id)),
    spellSlots: [{ spellLevel, count: 1 }],
  }),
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

type AttackCase = {
  readonly attack: string;
  readonly attacker: Seed | { readonly slug: string };
  readonly subject: (state: BattleState) => BattleSubject;
  /** Who is offered a Reaction when all decline: to the hit, to its damage. */
  readonly windows?: readonly CombatantId[];
  /** What the target of the attack has besides its Reaction. */
  readonly target?: Seed;
  /** Whether another creature stands beside the target. */
  readonly besideAnother?: true;
  /** Whether it is made from more than 5 feet away. */
  readonly ranged?: true;
  readonly answers?: Omit<Answers, "total" | "spellSaver">;
};

const withWeapon = (name: string) => (state: BattleState) =>
  fighterAttackSubject(state, name);

/**
 * Only the hit's: the question of Cleave's second target doesn't ask for the
 * facts that Hellish Rebuke needs.
 */
const CLEAVE_WINDOWS = [targetId];

const ATTACKS: readonly AttackCase[] = [
  { attack: "a Longsword", attacker: {}, subject: withWeapon("Longsword") },
  {
    attack: "a Sling's bullet",
    attacker: {
      attack: testSlingAttack(),
      characterUnitRefs: [testSlingUnitRef()],
      ammunitionStocks: [battleAmmunitionStock("sling_bullet", 5)],
    },
    subject: withWeapon("Sling"),
    ranged: true,
  },
  {
    attack: "a thrown Dagger",
    attacker: { attack: testDaggerAttack() },
    subject: (state) => {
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
    },
    ranged: true,
  },
  {
    attack: "a declined Brutal Strike",
    attacker: barbarian,
    subject: withWeapon("Longsword"),
    answers: { decisions: { "Use Brutal Strike": "decline" } },
  },
  {
    attack: "a Brutal Strike",
    attacker: barbarian,
    subject: withWeapon("Longsword"),
    answers: { decisions: { "Brutal Strike": "hamstring_blow" } },
  },
  {
    attack: "Tactical Master's Slow",
    attacker: tactician,
    subject: withWeapon("Longsword"),
    answers: { decisions: { "Tactical Master mastery replacement": "slow" } },
  },
  {
    attack: "a declined Tactical Master",
    attacker: tactician,
    subject: withWeapon("Longsword"),
    answers: {
      decisions: { "Tactical Master mastery replacement": "decline" },
    },
  },
  {
    attack: "Topple",
    attacker: {
      attack: testQuarterstaffAttack(),
      weaponMasteries: quarterstaffWeaponMasterySelections(),
      characterUnitRefs: masteryToppleUnitRefs(),
    },
    subject: withWeapon("Quarterstaff"),
  },
  {
    attack: "Graze",
    attacker: {
      attack: testGrazeWeaponAttack(),
      weaponMasteries: grazeWeaponMasterySelections(),
      characterUnitRefs: [...masteryGrazeUnitRefs(), testGrazeWeaponUnitRef()],
    },
    subject: withWeapon(testGrazeWeaponUnitRef().unit.id),
  },
  {
    attack: "a Divine Smite",
    attacker: {
      classLevels: [{ className: "paladin", level: 5 }],
      ...caster(["divine_smite"], 1, "paladin"),
    },
    subject: withWeapon("Longsword"),
    windows: [targetId, allyId, targetId],
  },
  {
    attack: "a Cleave past the target",
    attacker: cleaver,
    subject: withWeapon("Greataxe"),
    besideAnother: true,
  },
  {
    attack: "a Cleave into the target",
    attacker: cleaver,
    subject: withWeapon("Greataxe"),
    windows: CLEAVE_WINDOWS,
    besideAnother: true,
    answers: { firstTarget: secondTargetId },
  },
  {
    attack: "a Longsword against Multiattack Defense",
    attacker: {},
    subject: withWeapon("Longsword"),
    target: multiattackDefense,
  },
  {
    attack: "a Cleave into Multiattack Defense",
    attacker: cleaver,
    subject: withWeapon("Greataxe"),
    target: multiattackDefense,
    windows: CLEAVE_WINDOWS,
    besideAnother: true,
    answers: { firstTarget: secondTargetId },
  },
  {
    attack: "a Stirge that attaches",
    attacker: { slug: "stirge" },
    subject: (state) =>
      statBlockAttackSubjectForTest(state, attackerId, "Proboscis", "actions"),
  },
  {
    attack: "an Allosaurus that gains a Bite",
    attacker: { slug: "allosaurus" },
    subject: (state) =>
      statBlockAttackSubjectForTest(state, attackerId, "Claws", "actions"),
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

type ReactionCase = {
  readonly reaction: string;
  readonly target: Seed;
  readonly attacker?: Seed;
  readonly ally?: Seed;
  /** The attacks it is played against; all of them when omitted. */
  readonly against?: (attack: AttackCase) => boolean;
  /** Against which the runtime is known to go wrong. */
  readonly wrongAgainst?: readonly string[];
  readonly total: number;
  readonly prepared?: Change;
  /** Who is offered a Reaction, in order. */
  readonly offered: readonly CombatantId[];
  /** Who of them declines it. */
  readonly declines?: CombatantId;
  readonly spellSaver?: CombatantId;
  /** What the table is asked for the Reaction itself. */
  readonly asks?: readonly string[];
  /** What the Reaction leaves for the action to go on with. */
  readonly leaves?: Change;
  /** The roll that the Reaction leaves. */
  readonly leavesTotal?: number;
  /** What it leaves at the end that would change the action from the start. */
  readonly adds?: (end: BattleState, start: BattleState) => BattleState;
};

/**
 * Shield's effect as a target whose Armor Class is 5 higher while the action
 * lasts. At its end the +5 is the effect's, the first that the creature gained.
 */
const shieldCast = (
  id: CombatantId,
): Required<Pick<ReactionCase, "leaves" | "adds">> => ({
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
const REBUKE_DAMAGE = DAMAGE_DIE * 2;
const RETALIATION_ROLL = "attackRoll: weapon_longsword attack roll";
/** Vex, Sap and the like reach the next attack roll, which is Retaliation's. */
const nextRollMade = (id: CombatantId): Change =>
  withCreature(id, (creature) => ({
    ...creature,
    activeEffects: creature.activeEffects.filter(
      ({ kind }) => kind !== "nextAttackRollBySelf",
    ),
  }));
const inMelee = ({ ranged }: AttackCase) => ranged === undefined;
/** Asked of a casting only when somebody could react to it. */
const CASTING_FACTS = "targetSpatialFacts: Spell-cast Reaction facts";
const spellSave = "savingThrowOutcome: Spell Saving Throw outcome";

const CLEAVES_INTO_TARGET = ATTACKS.flatMap(({ attack, windows }) =>
  windows === CLEAVE_WINDOWS ? [attack] : [],
);

const REACTIONS: readonly ReactionCase[] = [
  {
    reaction: "Shield, and still a hit",
    target: caster(["shield"]),
    total: THROUGH,
    offered: [targetId],
    ...shieldCast(targetId),
  },
  {
    reaction: "Shield, and a miss",
    target: caster(["shield"]),
    total: TURNED,
    offered: [targetId],
    ...shieldCast(targetId),
  },
  {
    reaction: "Shield, a miss, and a Bardic Inspiration die",
    target: caster(["shield"]),
    total: TURNED,
    prepared: (state) => withBardicInspirationDie(state, attackerId),
    offered: [targetId],
    ...shieldCast(targetId),
  },
  {
    // It takes half of the one hit that the target takes.
    reaction: "Uncanny Dodge",
    target: uncannyDodge,
    total: THROUGH,
    offered: [targetId],
    adds: (end, start) =>
      withHitPoints(targetId, (left) => {
        const whole = hitPointsOf(start, targetId);
        return whole - Math.floor((whole - left) / 2);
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
    target: caster(["shield"]),
    ally: caster(["counterspell"], 3),
    total: TURNED,
    offered: [targetId, allyId],
    spellSaver: targetId,
    asks: [spellSave],
    leaves: slotSpent(allyId),
  },
  {
    reaction: "Shield, and Counterspell to it declined",
    target: caster(["shield"]),
    ally: caster(["counterspell"], 3),
    against: ({ attack }) => attack !== "a Divine Smite",
    total: TURNED,
    offered: [targetId, allyId],
    declines: allyId,
    ...shieldCast(targetId),
  },
  {
    reaction: "Counterspell to a smite",
    target: {},
    ally: caster(["counterspell"], 3),
    against: ({ attack }) => attack === "a Divine Smite",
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
    adds: nextRollMade(targetId),
  },
  {
    reaction: "Retaliation, and Shield to it",
    target: retaliation,
    attacker: caster(["shield"]),
    against: (attack) =>
      inMelee(attack) &&
      !("slug" in attack.attacker || "classLevels" in attack.attacker),
    total: TURNED,
    offered: [targetId, attackerId],
    asks: [RETALIATION_ROLL],
    leaves: shieldCast(attackerId).leaves,
    adds: (end, start) =>
      all(
        (state) => shieldCast(attackerId).adds(state, start),
        nextRollMade(targetId),
      )(end),
  },
  {
    reaction: "Hellish Rebuke",
    target: caster(["hellish_rebuke"]),
    // The question of Cleave's second target doesn't ask for the facts that the
    // Reaction needs, so nobody is offered it after Cleave's damage.
    wrongAgainst: CLEAVES_INTO_TARGET,
    total: THROUGH,
    offered: [targetId],
    spellSaver: attackerId,
    asks: [spellSave, "rolledDice: Spell damage (2d10-fire)"],
    leaves: withHitPoints(attackerId, (left) => left - REBUKE_DAMAGE),
    // The turn lists its castings in order, and a smite comes first.
    adds: slotSpent(targetId),
  },
];

/** Every Reaction that a target and its ally can be offered to one attack. */
const EVERY_REACTION = {
  target: merged(uncannyDodge, caster(["shield", "hellish_rebuke"])),
  ally: caster(["counterspell"], 3),
};

const battle = (
  attack: AttackCase,
  reaction: Pick<ReactionCase, "target" | "attacker" | "ally" | "prepared">,
): BattleRuntimeSession => {
  const tough: Seed = { currentHp: 200, maxHp: 200 };
  const unarmed: Seed = { ...tough, attack: null };
  const session = startBattleSessionRight({
    battleId: battleId("action-after-reaction"),
    combatants: [
      "slug" in attack.attacker
        ? monster(attack.attacker.slug, attackerId, 20)
        : characterSeed({
            ...merged(tough, attack.attacker, reaction.attacker ?? {}),
            initiative: 20,
          }),
      characterSeed({
        ...merged(unarmed, attack.target ?? {}, reaction.target),
        combatantId: targetId,
        displayName: "Target",
        initiative: 10,
      }),
      ...(attack.besideAnother === undefined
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
              initiative: 8,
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
    all(armored, reaction.prepared ?? unchanged)(state),
  );
};

const playedOn = (
  session: BattleRuntimeSession,
  start: BattleState,
  attack: AttackCase,
  {
    reactions,
    declines,
    ...answers
  }: Pick<Play, "reactions" | "declines"> &
    Pick<Answers, "total" | "spellSaver">,
): Played =>
  played({
    session: battleRuntimeSessionWithState(session, start),
    subject: attack.subject,
    answers: { ...attack.answers, ...answers },
    reactions,
    declines,
  });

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
  return at === undefined
    ? asked
    : [...asked.slice(0, at), ...asked.slice(at + run.length)];
};

// Shield's caster fails the save against Counterspell and rerolls it with its
// Heroic Inspiration. The hit stands, and Topple asks it for another save.
test("Heroic Inspiration spent in a window isn't offered on the hit's save after it", () => {
  const topple = ATTACKS.find(({ attack }) => attack === "Topple");
  if (topple === undefined) throw new Error("Expected Topple.");
  const session = battle(topple, {
    target: {
      ...caster(["shield"]),
      heroicInspiration: HEROIC_INSPIRATION_AVAILABLE,
    },
    ally: caster(["counterspell"], 3),
  });
  const failed = { succeeded: false, naturalD20: 2 };
  const offers: boolean[] = [];
  const { end, offered } = played({
    session,
    subject: topple.subject,
    reactions: "taken",
    answers: {
      total: THROUGH,
      own: (hole) => {
        if (hole.kind !== "savingThrowOutcome") return undefined;
        const offersReroll =
          "heroicInspirationRerolls" in hole &&
          hole.heroicInspirationRerolls !== undefined;
        offers.push(offersReroll);
        return savingThrowOutcomeFill(hole, [
          {
            targetId,
            ...failed,
            ...(offersReroll
              ? {
                  d20TestRerolls: [
                    offers.length <= 2
                      ? {
                          kind: "reroll" as const,
                          effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
                          replacement: {
                            succeeded: true,
                            d20TestRoll: {
                              tag: "single" as const,
                              naturalD20: d20Roll(18),
                            },
                          },
                        }
                      : {
                          kind: "decline" as const,
                          effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
                        },
                  ] as const,
                }
              : {}),
          },
        ]);
      },
    },
  });

  expect(offered).toEqual([targetId, allyId]);
  expect(offers).toEqual([false, true, false]);
  const target = end.combatants.get(targetId);
  expect(
    target?.origin.kind === "character" && target.origin.heroicInspiration,
  ).toEqual(NO_HEROIC_INSPIRATION);
});

describe("every Reaction declined", () => {
  test.each(ATTACKS)("$attack", (attack) => {
    const session = battle(attack, EVERY_REACTION);
    const reactors = [targetId, allyId];
    const playedFrom = (start: BattleState) =>
      playedOn(session, start, attack, {
        reactions: "declined",
        total: THROUGH,
      });

    const spent = playedFrom(withReaction(false, reactors)(session.state));
    const declined = playedFrom(session.state);

    expect.soft(spent.offered).toEqual([]);
    expect
      .soft(declined.offered)
      .toEqual(attack.windows ?? [targetId, targetId]);
    expect.soft(without(declined.asked, [CASTING_FACTS])).toEqual(spent.asked);
    expect.soft(declined.end).toEqual(withReaction(true, reactors)(spent.end));
  });
});

describe.each(REACTIONS)("$reaction", (reaction) => {
  const { against = () => true, wrongAgainst = [] } = reaction;
  const attacks = ATTACKS.filter(against);
  const goesWrong = ({ attack }: AttackCase) => wrongAgainst.includes(attack);

  const goesOnAsIfItWasThereFromTheStart = (attack: AttackCase) => {
    const { offered, declines, total, leaves, leavesTotal, adds } = reaction;
    const spellSaver = reaction.spellSaver ?? targetId;
    const session = battle(attack, reaction);
    const { state } = session;
    const takers = offered.filter((id) => id !== declines);

    const taken = playedOn(session, state, attack, {
      reactions: "taken",
      declines,
      total,
      spellSaver,
    });
    const alike = playedOn(
      session,
      all(withReaction(false, takers), leaves ?? unchanged)(state),
      attack,
      { reactions: "declined", total: leavesTotal ?? total, spellSaver },
    );

    expect.soft(taken.offered).toEqual(offered);
    expect.soft(alike.offered).toEqual([]);
    expect.soft(without(taken.asked, reaction.asks ?? [])).toEqual(alike.asked);
    expect.soft(taken.end).toEqual((adds ?? unchanged)(alike.end, state));
  };

  test.each(attacks.filter((attack) => !goesWrong(attack)))(
    "$attack",
    goesOnAsIfItWasThereFromTheStart,
  );
  test.fails.each(attacks.filter(goesWrong))(
    "$attack",
    goesOnAsIfItWasThereFromTheStart,
  );
});
