// KERNEL-COVERAGE: runtime-owner BATTLE.HIT_POINTS.MAXIMUM_DECREASE
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.EMANATION_AURA_ROLL_ADVANTAGE
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-aura-of-life-emanation-aura spell.invocation-holy-aura-emanation-aura spell.invocation-conjure-minor-elementals-emanation-aura
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.EMANATION_AURA_MEMBER_GRANTS
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spirit-guardians-moving-emanation
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MOVING_EMANATION_SAVE_DAMAGE
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.EMANATION_AURA_CONDITION_IMMUNITY
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.emanation-aura-member-grant
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.EMANATION_AURA_SAVING_THROW_BONUS
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.emanation-aura unit-feature.emanation-aura-radius
//
// A creature's Emanation auras and the creatures the table reports benefit
// from each.
// RAW: .references/srd-5.2.1/classes.md, Paladin, "Aura of Protection" ("You
// radiate a protective, unseeable aura in a 10-foot Emanation that originates
// from you. The aura is inactive while you have the Incapacitated condition.
// ... If another Paladin is present, a creature can benefit from only one Aura
// of Protection at a time; the creature chooses which aura while in them.")
// and "Aura Expansion" ("Your Aura of Protection is now a 30-foot
// Emanation."); rules-glossary.md, "Emanation [Area of Effect]";
// monsters-A-Z.md, Hobgoblin Captain, "Aura of Authority" ("While in a 10-foot
// Emanation originating from the hobgoblin, the hobgoblin and its allies have
// Advantage on attack rolls and saving throws, provided the hobgoblin doesn't
// have the Incapacitated condition."); spells.md, "Spirit
// Guardians" ("Protective spirits flit around you in a 15-foot Emanation ...
// When you cast this spell, you can designate creatures to be unaffected by
// it. Any other creature's Speed is halved in the Emanation").
import { Match, Schema } from "effect";
import { combatantIsOffBattlefield } from "./away-from-battlefield.ts";
import { combinedSpellEffects } from "./combining-spell-effects.ts";
import { isIncapacitated } from "@dnd/shared-algebras/conditions-algebra";
import type { Ability, Condition, DamageType } from "@dnd/shared/types";
import type { CreatureType } from "@dnd/shared/game-facts";
import type { MovementFeet, ReadonlyNonEmptyArray } from "@dnd/shared/types";
import { combatantOwnConditions } from "../active-effect/condition-ledger.ts";
import type { BattleTurnAnchor } from "../active-effect/types.ts";
import { characterUnitProcedureBindings } from "../character-execution-queries.ts";
import type {
  BattleActiveEffect,
  BattleCreatureState,
  BattleState,
  CasterMoveRepositionPersistentAreaSaveDamageActiveEffect,
} from "../battle-state-execution.ts";
import { boundPersistentAreaSaveDamageEffect } from "./persistent-area-save-damage-binding.ts";
import { creatureRetainedSpellProcedureExecution } from "../creature-spell-procedure.ts";
import type {
  SpellEmanationAuraMemberGrant,
  SpellEmanationAuraOriginRole,
} from "../procedure-execution/spell-procedure-execution.ts";
import type {
  BattleAreaId,
  BattleProcedureExecutionRef,
  CombatantId,
} from "../identity.ts";
import { zeroHpLifecycleIsTerminal } from "../zero-hp-lifecycle.ts";
import type { SpellCombiningKey } from "../procedure-execution/spell-combining-key.ts";
import type { UnitSupportProcedureExecution } from "../character-execution-vocabulary.ts";
import {
  EmanationAuraSchema,
  type EmanationAura,
  type EmanationAuraAdvantageRoll,
  type EmanationAuraMemberGrant,
} from "./procedure-execution-codecs.ts";

/**
 * The battle facts an aura's members and grants derive from: the creatures,
 * whose features give the auras, and the members the table reported.
 */
export type EmanationAuraBattle = Pick<
  BattleState,
  "combatants" | "companions" | "emanationAuraMembers"
>;

/**
 * What a member of an Emanation gains: a feature aura's grants, what each
 * foot its members move costs under a spell's Emanation that slows them
 * (Spirit Guardians halves their Speed: each foot costs 2, ASSUMPTIONS A100),
 * the Advantage on one ability's saving throws a caster has near the pack it
 * moves (Conjure Animals), or a spell aura's grants (Aura of Life). A spell's
 * grants name the spell, since castings of one spell don't combine.
 */
export type BattleEmanationAuraMemberGrant =
  | EmanationAuraMemberGrant
  | {
      readonly kind: "movementCostMultiplier";
      readonly multiplier: number;
      readonly spellCombiningKey: SpellCombiningKey;
    }
  | {
      readonly kind: "abilitySavingThrowAdvantage";
      readonly ability: Ability;
      readonly spellCombiningKey: SpellCombiningKey;
    }
  | (SpellEmanationAuraMemberGrant & {
      readonly spellCombiningKey: SpellCombiningKey;
    });

/**
 * Where an Emanation comes from: a feature or Stat Block trait of its origin,
 * which is in its own aura, or a spell its origin cast. A spell's Emanation
 * affects its origin only as the spell says, and never the creatures the
 * caster designated at casting. The area near a pack its caster moves affects
 * its caster alone, when the table reports the caster there.
 */
export type BattleEmanationAuraSource =
  | { readonly kind: "feature"; readonly aura: EmanationAura }
  | {
      readonly kind: "spellArea";
      readonly origin: SpellEmanationAuraOriginRole | "onlyMember";
      readonly unaffectedCreatureIds: readonly CombatantId[];
      /** The turn the spell was cast on. */
      readonly castOn: BattleTurnAnchor;
    };

/**
 * One Emanation a creature has, at its current size, with what its members
 * gain: a feature aura's own grants and those its augments add, or a spell's.
 */
export type BattleEmanationAuraOccurrence = {
  readonly originId: CombatantId;
  readonly auraRef: BattleProcedureExecutionRef;
  readonly source: BattleEmanationAuraSource;
  readonly radiusFeet: MovementFeet;
  /** The area it surrounds, when it surrounds one instead of its origin. */
  readonly aroundAreaId?: BattleAreaId;
  readonly memberGrants: ReadonlyNonEmptyArray<BattleEmanationAuraMemberGrant>;
};

type UnitSupportExecutionBinding = {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly execution: Exclude<UnitSupportProcedureExecution, string>;
};

// The largest size the creature's features give the aura (Aura Expansion's
// 30 feet over Aura of Protection's 10).
function emanationAuraRadiusFeet(
  executions: readonly UnitSupportExecutionBinding[],
  auraRef: BattleProcedureExecutionRef,
  aura: EmanationAura,
): MovementFeet {
  return executions.reduce<MovementFeet>(
    (largest, { execution }) =>
      execution.kind === "emanationAuraRadius" &&
      execution.auraRef === auraRef &&
      execution.radiusFeet > largest
        ? execution.radiusFeet
        : largest,
    aura.radiusFeet,
  );
}

// The grants the creature's augments add to the aura's members (Aura of
// Courage, Aura of Devotion).
function emanationAuraAugmentMemberGrants(
  executions: readonly UnitSupportExecutionBinding[],
  auraRef: BattleProcedureExecutionRef,
): readonly EmanationAuraMemberGrant[] {
  return executions.flatMap(({ execution }) =>
    execution.kind === "emanationAuraMemberGrant" &&
    execution.auraRef === auraRef
      ? [execution.grant]
      : [],
  );
}

// The auras the creature's own Stat Block gives it (Aura of Authority).
function statBlockEmanationAurasOf(
  creature: BattleCreatureState,
): readonly BattleEmanationAuraOccurrence[] {
  if (creature.origin.kind !== "statBlock") return [];
  return creature.origin.execution.procedureBindings.flatMap(
    ({ procedureRef, procedure }) =>
      procedure.kind === "emanationAura"
        ? [
            {
              originId: creature.combatantId,
              auraRef: procedureRef,
              source: { kind: "feature" as const, aura: procedure.aura },
              radiusFeet: procedure.aura.radiusFeet,
              memberGrants: procedure.aura.memberGrants,
            },
          ]
        : [],
  );
}

function characterEmanationAurasOf(
  creature: BattleCreatureState,
): readonly BattleEmanationAuraOccurrence[] {
  if (creature.origin.kind !== "character") return [];
  const executions = characterUnitProcedureBindings(
    creature.origin.execution,
  ).flatMap(({ procedureRef, procedure }): UnitSupportExecutionBinding[] =>
    procedure.kind === "unitSupportProfile" &&
    typeof procedure.execution === "object"
      ? [{ procedureRef, execution: procedure.execution }]
      : [],
  );
  return executions.flatMap(({ procedureRef, execution }) => {
    if (execution.kind !== "emanationAura") return [];
    const [first, ...rest] = execution.aura.memberGrants;
    return [
      {
        originId: creature.combatantId,
        auraRef: procedureRef,
        source: { kind: "feature" as const, aura: execution.aura },
        radiusFeet: emanationAuraRadiusFeet(
          executions,
          procedureRef,
          execution.aura,
        ),
        memberGrants: [
          first,
          ...rest,
          ...emanationAuraAugmentMemberGrants(executions, procedureRef),
        ],
      },
    ];
  });
}

// The Emanation of a spell the creature cast that moves with it and slows its
// members (Spirit Guardians), with what each foot its members move costs.
function slowingSpellEmanationAuraOf(
  creature: BattleCreatureState,
  effect: Extract<
    BattleActiveEffect,
    { readonly kind: "persistentAreaSaveDamage" }
  >,
): readonly BattleEmanationAuraOccurrence[] {
  if (effect.lifecycle !== "originAttached") return [];
  const bound = boundPersistentAreaSaveDamageEffect(creature, effect);
  if (bound?.kind !== "originAttached") return [];
  const memberSpeed = bound.facts.lifecycle.memberSpeed;
  if (memberSpeed.kind === "unchanged") return [];
  return [
    {
      originId: creature.combatantId,
      auraRef: bound.effect.sourceProcedureRef,
      source: {
        kind: "spellArea" as const,
        origin: "unaffected" as const,
        unaffectedCreatureIds: bound.effect.unaffectedCreatureIds,
        castOn: bound.effect.castOn,
      },
      radiusFeet: bound.facts.targeting.radiusFeet,
      memberGrants: [
        {
          kind: "movementCostMultiplier" as const,
          multiplier: memberSpeed.denominator / memberSpeed.numerator,
          spellCombiningKey: bound.facts.spellCombiningKey,
        },
      ],
    },
  ];
}

// The area near a pack the creature moves in which it has Advantage on one
// ability's saving throws (Conjure Animals' Strength saves within 5 feet).
function casterMovedPackAuraOf(
  creature: BattleCreatureState,
  effect: CasterMoveRepositionPersistentAreaSaveDamageActiveEffect,
): readonly BattleEmanationAuraOccurrence[] {
  const bound = boundPersistentAreaSaveDamageEffect(creature, effect);
  if (bound?.kind !== "casterMoveReposition") return [];
  const { ability, withinFeet } =
    bound.facts.lifecycle.casterSavingThrowAdvantage;
  return [
    {
      originId: creature.combatantId,
      auraRef: bound.effect.sourceProcedureRef,
      source: {
        kind: "spellArea" as const,
        origin: "onlyMember" as const,
        unaffectedCreatureIds: [],
        castOn: bound.effect.castOn,
      },
      radiusFeet: withinFeet,
      aroundAreaId: bound.effect.areaId,
      memberGrants: [
        {
          kind: "abilitySavingThrowAdvantage" as const,
          ability,
          spellCombiningKey: bound.facts.spellCombiningKey,
        },
      ],
    },
  ];
}

// The aura of a spell the creature cast that gives its members the spell's
// grants: Aura of Life's always include its caster, Holy Aura's include it
// when the table reports the caster among the creatures it chose.
function grantingSpellEmanationAuraOf(
  creature: BattleCreatureState,
  effect: Extract<BattleActiveEffect, { readonly kind: "spellEmanationAura" }>,
): readonly BattleEmanationAuraOccurrence[] {
  const facts = creatureRetainedSpellProcedureExecution(
    creature,
    effect.sourceProcedureRef,
  );
  if (facts?.procedure !== "spellEmanationAura") return [];
  const [first, ...rest] = facts.memberGrants.map((grant) => ({
    ...grant,
    spellCombiningKey: facts.spellCombiningKey,
  }));
  return [
    {
      originId: creature.combatantId,
      auraRef: effect.sourceProcedureRef,
      source: {
        kind: "spellArea",
        origin: facts.originRole,
        unaffectedCreatureIds: [],
        castOn: effect.castOn,
      },
      radiusFeet: facts.targeting.radiusFeet,
      memberGrants: [first, ...rest],
    },
  ];
}

// The Emanations of the spells the creature cast that move with it, and the
// area near a pack it moves.
function spellEmanationAurasOf(
  creature: BattleCreatureState,
): readonly BattleEmanationAuraOccurrence[] {
  return creature.activeEffects.flatMap(
    (effect): readonly BattleEmanationAuraOccurrence[] =>
      effect.kind === "persistentAreaSaveDamage"
        ? effect.lifecycle === "casterMoveReposition"
          ? casterMovedPackAuraOf(creature, effect)
          : slowingSpellEmanationAuraOf(creature, effect)
        : effect.kind === "spellEmanationAura"
          ? grantingSpellEmanationAuraOf(creature, effect)
          : [],
  );
}

/**
 * The creature's Emanations: its feature auras, each at the largest size its
 * features give it, with the grants its augments add, or its Stat Block's
 * auras, then the Emanations of the spells it cast that move with it and the
 * area near a pack it moves.
 */
export function emanationAurasOf(
  creature: BattleCreatureState,
): readonly BattleEmanationAuraOccurrence[] {
  return [
    ...characterEmanationAurasOf(creature),
    ...statBlockEmanationAurasOf(creature),
    ...spellEmanationAurasOf(creature),
  ];
}

/** Every Emanation aura in the battle. */
export function battleEmanationAuras(
  state: EmanationAuraBattle,
): readonly BattleEmanationAuraOccurrence[] {
  return [...state.combatants.values()].flatMap(emanationAurasOf);
}

/** The aura with this origin and procedure, if the battle has it. */
export function battleEmanationAura(
  state: EmanationAuraBattle,
  originId: CombatantId,
  auraRef: BattleProcedureExecutionRef,
): BattleEmanationAuraOccurrence | undefined {
  const origin = state.combatants.get(originId);
  return origin === undefined
    ? undefined
    : emanationAurasOf(origin).find((aura) => aura.auraRef === auraRef);
}

/** The members the table last reported for an aura: none until it reports. */
export function reportedEmanationAuraMemberIds(
  state: EmanationAuraBattle,
  aura: Pick<BattleEmanationAuraOccurrence, "originId" | "auraRef">,
): readonly CombatantId[] {
  return (
    state.emanationAuraMembers.find(
      (entry) =>
        entry.originId === aura.originId && entry.auraRef === aura.auraRef,
    )?.memberIds ?? []
  );
}

/**
 * Whether the aura gives its grants now: its origin is on the battlefield and,
 * for a feature or trait aura, is alive and doesn't have the condition that
 * makes the aura inactive. A spell's Emanation lasts as long as the spell.
 */
export function emanationAuraIsActive(
  state: EmanationAuraBattle,
  aura: BattleEmanationAuraOccurrence,
): boolean {
  const origin = state.combatants.get(aura.originId);
  return (
    origin !== undefined &&
    !combatantIsOffBattlefield(state, origin) &&
    Match.value(aura.source).pipe(
      Match.discriminatorsExhaustive("kind")({
        feature: () =>
          !zeroHpLifecycleIsTerminal(origin) &&
          !isIncapacitated(combatantOwnConditions(origin)),
        spellArea: () => true,
      }),
    )
  );
}

const equivalentEmanationAuras = Schema.toEquivalence(EmanationAuraSchema);

// Whether two auras are auras of one feature, of which a creature benefits
// from only one: battle execution carries no feature identity, so auras of one
// feature are those with the same authored facts. A creature benefits from
// every Aura of Authority it is in. A spell's Emanation is no feature aura.
export function sameEmanationAuraFeature(
  first: BattleEmanationAuraOccurrence,
  second: BattleEmanationAuraOccurrence,
): boolean {
  return (
    first.source.kind === "feature" &&
    second.source.kind === "feature" &&
    first.source.aura.overlap === "oneAuraOfThisFeature" &&
    equivalentEmanationAuras(first.source.aura, second.source.aura)
  );
}

// Whether the aura's origin is in it without a report: a feature aura's
// always is, a spell's Emanation's when the spell says so.
function emanationAuraIncludesOrigin(
  aura: BattleEmanationAuraOccurrence,
): boolean {
  return Match.value(aura.source).pipe(
    Match.discriminatorsExhaustive("kind")({
      feature: () => true,
      spellArea: ({ origin }) => origin === "member",
    }),
  );
}

/**
 * Whether the table may report the aura's origin among its members: only the
 * caster of a spell whose Emanation affects the creatures the caster chooses
 * (Holy Aura), who may choose itself, and the caster of a pack, whose area
 * affects nobody else.
 */
export function emanationAuraOriginReportable(
  aura: BattleEmanationAuraOccurrence,
): boolean {
  return Match.value(aura.source).pipe(
    Match.discriminatorsExhaustive("kind")({
      feature: () => false,
      spellArea: ({ origin }) =>
        origin === "reported" || origin === "onlyMember",
    }),
  );
}

/** Whether the aura's origin is the only creature it can affect. */
export function emanationAuraAffectsOnlyOrigin(
  aura: BattleEmanationAuraOccurrence,
): boolean {
  return (
    aura.source.kind === "spellArea" && aura.source.origin === "onlyMember"
  );
}

/**
 * The auras the creature benefits from: each aura the table reports it in,
 * and its own feature aura unless the table reports it in another aura of
 * that feature, or the Emanation of its own spell that includes it. The
 * table lists a creature in only the aura it chose (ASSUMPTIONS A97).
 */
export function emanationAurasBenefiting(
  state: EmanationAuraBattle,
  creatureId: CombatantId,
): readonly BattleEmanationAuraOccurrence[] {
  const auras = battleEmanationAuras(state);
  const reportedIn = auras.filter((aura) =>
    reportedEmanationAuraMemberIds(state, aura).includes(creatureId),
  );
  const own = auras.filter(
    (aura) =>
      aura.originId === creatureId &&
      emanationAuraIncludesOrigin(aura) &&
      !reportedIn.some((chosen) => sameEmanationAuraFeature(chosen, aura)),
  );
  return [...reportedIn, ...own];
}

/**
 * The conditions the creature is immune to because it benefits from an active
 * aura that grants Immunity to them (Aura of Courage: Frightened; Aura of
 * Devotion: Charmed). RAW: classes.md, Paladin, "Aura of Courage": "You and
 * your allies have Immunity to the Frightened condition while in your Aura of
 * Protection. If a Frightened ally enters the aura, that condition has no
 * effect on that ally while there."
 */
export function emanationAuraConditionImmunities(
  state: EmanationAuraBattle,
  creatureId: CombatantId,
): readonly Condition[] {
  return emanationAurasBenefiting(state, creatureId).flatMap((aura) =>
    emanationAuraIsActive(state, aura)
      ? aura.memberGrants.flatMap((grant) =>
          grant.kind === "conditionImmunity" ? grant.conditions : [],
        )
      : [],
  );
}

/**
 * What each foot the creature moves costs, in feet of its movement, under the
 * active Emanations it is a member of that slow it: of the Emanations of one
 * spell only the most potent applies ("Combining Spell Effects"). A Speed
 * halved in the Emanation makes each foot moved while a member cost 2 feet,
 * so the movement it has left halves on entering and doubles on leaving
 * (ASSUMPTIONS A100).
 */
export function emanationAuraMovementCostMultiplier(
  state: EmanationAuraBattle,
  creatureId: CombatantId,
): number {
  const multipliers = emanationAurasBenefiting(state, creatureId)
    .filter((aura) => emanationAuraIsActive(state, aura))
    .flatMap((aura) =>
      aura.memberGrants.flatMap((grant) =>
        grant.kind === "movementCostMultiplier" ? [grant] : [],
      ),
    );
  return combinedSpellEffects(
    multipliers,
    ({ multiplier }) => multiplier,
  ).reduce((product, { multiplier }) => product * multiplier, 1);
}

type SpellAuraGrant<Kind extends SpellEmanationAuraMemberGrant["kind"]> =
  Extract<BattleEmanationAuraMemberGrant, { readonly kind: Kind }>;

function isSpellAuraGrant<Kind extends SpellEmanationAuraMemberGrant["kind"]>(
  grant: BattleEmanationAuraMemberGrant,
  kind: Kind,
): grant is SpellAuraGrant<Kind> {
  return grant.kind === kind;
}

/** A spell aura's grant of one kind, with the aura that gives it. */
export type SpellAuraGrantOccurrence<
  Kind extends SpellEmanationAuraMemberGrant["kind"],
> = {
  readonly aura: BattleEmanationAuraOccurrence;
  /** The spell's Emanation the grant comes from. */
  readonly source: Extract<
    BattleEmanationAuraSource,
    { readonly kind: "spellArea" }
  >;
  readonly grant: SpellAuraGrant<Kind>;
};

// The spell grants of this kind the creature gains from the active auras it
// benefits from that reach it, each with its aura.
function spellAuraGrantOccurrencesBenefiting<
  Kind extends SpellEmanationAuraMemberGrant["kind"],
>(
  state: EmanationAuraBattle,
  creatureId: CombatantId,
  kind: Kind,
  reaches: (aura: BattleEmanationAuraOccurrence) => boolean,
): readonly SpellAuraGrantOccurrence<Kind>[] {
  return emanationAurasBenefiting(state, creatureId)
    .filter((aura) => emanationAuraIsActive(state, aura) && reaches(aura))
    .flatMap((aura) => {
      const source = aura.source;
      return source.kind === "spellArea"
        ? aura.memberGrants
            .filter((grant) => isSpellAuraGrant(grant, kind))
            .map((grant) => ({ aura, source, grant }))
        : [];
    });
}

// The spell grants of this kind the creature gains from the active auras it
// benefits from that reach it.
function spellAuraGrantsBenefiting<
  Kind extends SpellEmanationAuraMemberGrant["kind"],
>(
  state: EmanationAuraBattle,
  creatureId: CombatantId,
  kind: Kind,
  reaches: (aura: BattleEmanationAuraOccurrence) => boolean,
): readonly SpellAuraGrant<Kind>[] {
  return spellAuraGrantOccurrencesBenefiting(
    state,
    creatureId,
    kind,
    reaches,
  ).map(({ grant }) => grant);
}

/**
 * The extra damage the attacker's spells add to its hit on the creature: each
 * active Emanation of a spell the attacker cast that the creature benefits
 * from and that makes its caster's hits on its members deal more, with that
 * aura. RAW: spells.md, "Conjure Minor Elementals": "any attack you make
 * deals an extra 2d8 damage when you hit a creature in the Emanation".
 */
export function emanationAuraOriginAttackHitDamage(
  state: EmanationAuraBattle,
  attackerId: CombatantId,
  creatureId: CombatantId,
): readonly SpellAuraGrantOccurrence<"originAttackHitDamage">[] {
  return spellAuraGrantOccurrencesBenefiting(
    state,
    creatureId,
    "originAttackHitDamage",
    (aura) => aura.originId === attackerId,
  );
}

/**
 * Whether an active spell aura the creature benefits from gives it Resistance
 * to the damage type. RAW: spells.md, "Aura of Life": "While in the aura, you
 * and your allies have Resistance to Necrotic damage".
 */
export function emanationAuraResistsDamageType(
  state: EmanationAuraBattle,
  creatureId: CombatantId,
  damageType: DamageType,
): boolean {
  return spellAuraGrantsBenefiting(
    state,
    creatureId,
    "resistedDamageType",
    () => true,
  ).some((grant) => grant.damageType === damageType);
}

/**
 * Whether an active spell aura the creature benefits from keeps its Hit Point
 * maximum from being reduced. RAW: spells.md, "Aura of Life": "While in the
 * aura, you and your allies ... your Hit Point maximums can't be reduced."
 */
export function emanationAuraProtectsHitPointMaximum(
  state: EmanationAuraBattle,
  creatureId: CombatantId,
): boolean {
  return (
    spellAuraGrantsBenefiting(
      state,
      creatureId,
      "hitPointMaximumProtection",
      () => true,
    ).length > 0
  );
}

/**
 * Whether an active spell aura the creature benefits from gives it Advantage
 * on a saving throw with this ability, or with none for a Death Saving Throw.
 * RAW: spells.md, "Holy Aura": "While in the aura, creatures of your choice
 * have Advantage on all saving throws"; "Conjure Animals": "You have Advantage
 * on Strength saving throws while you're within 5 feet of the pack".
 */
export function emanationAuraGrantsSavingThrowAdvantage(
  state: EmanationAuraBattle,
  creatureId: CombatantId,
  ability: Ability | null,
): boolean {
  return emanationAurasBenefiting(state, creatureId)
    .filter((aura) => emanationAuraIsActive(state, aura))
    .some(({ memberGrants }) =>
      memberGrants.some(
        (grant) =>
          grant.kind === "savingThrowAdvantage" ||
          (grant.kind === "abilitySavingThrowAdvantage" &&
            grant.ability === ability),
      ),
    );
}

/**
 * Whether an active feature or trait aura the creature benefits from gives it
 * Advantage on this kind of roll. RAW: monsters-A-Z.md, Hobgoblin Captain,
 * "Aura of Authority": "the hobgoblin and its allies have Advantage on attack
 * rolls and saving throws".
 */
export function emanationAuraGrantsD20RollAdvantage(
  state: EmanationAuraBattle,
  creatureId: CombatantId,
  roll: EmanationAuraAdvantageRoll,
): boolean {
  return emanationAurasBenefiting(state, creatureId).some(
    (aura) =>
      emanationAuraIsActive(state, aura) &&
      aura.memberGrants.some(
        (grant) =>
          grant.kind === "d20RollAdvantage" && grant.rolls.includes(roll),
      ),
  );
}

/**
 * Whether an attack roll by the attacker against the creature has
 * Disadvantage from an active spell aura the creature benefits from: only an
 * attacker that isn't a member of that same aura, which the caster didn't
 * choose, has it (ASSUMPTIONS A101). RAW: spells.md, "Holy Aura": "creatures
 * of your choice have Advantage on all saving throws, and other creatures
 * have Disadvantage on attack rolls against them."
 */
export function emanationAuraImposesAttackRollDisadvantage(
  state: EmanationAuraBattle,
  targetId: CombatantId,
  attackerId: CombatantId,
): boolean {
  const attackerAuras = emanationAurasBenefiting(state, attackerId);
  return (
    spellAuraGrantsBenefiting(
      state,
      targetId,
      "attackRollDisadvantageAgainst",
      (aura) =>
        !attackerAuras.some(
          (chosen) =>
            chosen.originId === aura.originId &&
            chosen.auraRef === aura.auraRef,
        ),
    ).length > 0
  );
}

/** A spell aura's saving throw for an attacker that hits a member, with its aura. */
export type EmanationAuraMeleeHitAttackerSave =
  SpellAuraGrantOccurrence<"meleeHitAttackerSave">;

/**
 * The saving throws an attacker of a creature type the grant names makes
 * after hitting the creature with a melee attack roll, from the active spell
 * auras the creature benefits from: of the castings of one spell only one
 * applies ("Combining Spell Effects"). RAW: spells.md, "Holy Aura": "when a
 * Fiend or an Undead hits an affected creature with a melee attack roll, the
 * attacker must succeed on a Constitution saving throw or have the Blinded
 * condition until the end of its next turn."
 */
export function emanationAuraMeleeHitAttackerSaves(
  state: EmanationAuraBattle,
  creatureId: CombatantId,
  attackerCreatureType: CreatureType,
): readonly EmanationAuraMeleeHitAttackerSave[] {
  return spellAuraGrantOccurrencesBenefiting(
    state,
    creatureId,
    "meleeHitAttackerSave",
    () => true,
  )
    .filter(({ grant }) =>
      grant.attackerCreatureTypes.includes(attackerCreatureType),
    )
    .filter(
      (save, index, saves) =>
        saves.findIndex(
          (earlier) =>
            earlier.grant.spellCombiningKey === save.grant.spellCombiningKey,
        ) === index,
    );
}

/**
 * The Hit Points an ally with 0 Hit Points regains as it starts its turn in
 * the active spell auras it benefits from, none when it is in none: of the
 * castings of one spell only the most potent applies ("Combining Spell
 * Effects"). The aura's own caster is no ally of itself. RAW: spells.md,
 * "Aura of Life": "If an ally with 0 Hit Points starts its turn in the aura,
 * that ally regains 1 Hit Point."
 */
export function emanationAuraZeroHitPointTurnStartHitPoints(
  state: EmanationAuraBattle,
  creatureId: CombatantId,
): number {
  const grants = spellAuraGrantsBenefiting(
    state,
    creatureId,
    "zeroHitPointTurnStartHealing",
    (aura) => aura.originId !== creatureId,
  );
  return combinedSpellEffects(grants, ({ hitPoints }) => hitPoints).reduce(
    (total, { hitPoints }) => total + hitPoints,
    0,
  );
}
