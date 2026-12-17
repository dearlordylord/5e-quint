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
// Emanation."); rules-glossary.md, "Emanation [Area of Effect]"; spells.md,
// "Spirit Guardians" ("Protective spirits flit around you in a 15-foot
// Emanation ... When you cast this spell, you can designate creatures to be
// unaffected by it. Any other creature's Speed is halved in the Emanation").
import { Match, Schema } from "effect";
import { combinedSpellEffects } from "./combining-spell-effects.ts";
import { isIncapacitated } from "@dnd/shared-algebras/conditions-algebra";
import type { Condition } from "@dnd/shared/types";
import type { MovementFeet, ReadonlyNonEmptyArray } from "@dnd/shared/types";
import { combatantConditionsApartFromAuras } from "../active-effect/condition-ledger.ts";
import { characterUnitProcedureBindings } from "../character-execution-queries.ts";
import type {
  BattleActiveEffect,
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import { boundPersistentAreaSaveDamageEffect } from "./persistent-area-save-damage-binding.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import type { SpellCombiningKey } from "../procedure-execution/spell-combining-key.ts";
import type { UnitSupportProcedureExecution } from "../character-execution-vocabulary.ts";
import {
  EmanationAuraSchema,
  type EmanationAura,
  type EmanationAuraMemberGrant,
} from "./procedure-execution-codecs.ts";

/**
 * The battle facts an aura's members and grants derive from: the creatures,
 * whose features give the auras, and the members the table reported.
 */
export type EmanationAuraBattle = Pick<
  BattleState,
  "combatants" | "emanationAuraMembers"
>;

/**
 * What a member of an Emanation gains: a feature aura's grants, or what each
 * foot its members move costs under a spell's Emanation that slows them
 * (Spirit Guardians halves their Speed: each foot costs 2, ASSUMPTIONS A100).
 */
export type BattleEmanationAuraMemberGrant =
  | EmanationAuraMemberGrant
  | {
      readonly kind: "movementCostMultiplier";
      readonly multiplier: number;
      /** The spell, since castings of one spell don't combine. */
      readonly spellCombiningKey: SpellCombiningKey;
    };

/**
 * Where an Emanation comes from: a feature of its origin, whose origin is in
 * its own aura, or a spell its origin cast, whose origin and the creatures it
 * designated at casting are unaffected.
 */
export type BattleEmanationAuraSource =
  | { readonly kind: "feature"; readonly aura: EmanationAura }
  | {
      readonly kind: "spellArea";
      readonly unaffectedCreatureIds: readonly CombatantId[];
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

function featureEmanationAurasOf(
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

// The Emanations of the spells the creature cast that move with it (Spirit
// Guardians), each with what each foot its members move costs.
function spellEmanationAurasOf(
  creature: BattleCreatureState,
): readonly BattleEmanationAuraOccurrence[] {
  return creature.activeEffects.flatMap(
    (effect: BattleActiveEffect): BattleEmanationAuraOccurrence[] => {
      if (effect.kind !== "persistentAreaSaveDamage") return [];
      if (effect.lifecycle !== "originAttached") return [];
      const bound = boundPersistentAreaSaveDamageEffect(creature, effect);
      if (bound?.kind !== "originAttached") return [];
      return [
        {
          originId: creature.combatantId,
          auraRef: bound.effect.sourceProcedureRef,
          source: {
            kind: "spellArea" as const,
            unaffectedCreatureIds: bound.effect.unaffectedCreatureIds,
          },
          radiusFeet: bound.facts.targeting.radiusFeet,
          memberGrants: [
            {
              kind: "movementCostMultiplier" as const,
              multiplier:
                bound.facts.lifecycle.speedRatio.denominator /
                bound.facts.lifecycle.speedRatio.numerator,
              spellCombiningKey: bound.facts.spellCombiningKey,
            },
          ],
        },
      ];
    },
  );
}

/**
 * The creature's Emanations: its feature auras, each at the largest size its
 * features give it, with the grants its augments add, then the Emanations of
 * the spells it cast that move with it.
 */
export function emanationAurasOf(
  creature: BattleCreatureState,
): readonly BattleEmanationAuraOccurrence[] {
  return [
    ...featureEmanationAurasOf(creature),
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
 * Whether the aura gives its grants now: its origin is in the battle and, for
 * a feature aura, doesn't have the condition that makes it inactive. A spell's
 * Emanation lasts as long as the spell.
 */
export function emanationAuraIsActive(
  state: EmanationAuraBattle,
  aura: BattleEmanationAuraOccurrence,
): boolean {
  const origin = state.combatants.get(aura.originId);
  return (
    origin !== undefined &&
    Match.value(aura.source).pipe(
      Match.discriminatorsExhaustive("kind")({
        feature: () =>
          !isIncapacitated(combatantConditionsApartFromAuras(origin)),
        spellArea: () => true,
      }),
    )
  );
}

const equivalentEmanationAuras = Schema.toEquivalence(EmanationAuraSchema);

// Whether two auras are auras of one feature, of which a creature benefits
// from only one: battle execution carries no feature identity, so auras of one
// feature are those with the same authored facts. A spell's Emanation is no
// feature aura.
export function sameEmanationAuraFeature(
  first: BattleEmanationAuraOccurrence,
  second: BattleEmanationAuraOccurrence,
): boolean {
  return (
    first.source.kind === "feature" &&
    second.source.kind === "feature" &&
    equivalentEmanationAuras(first.source.aura, second.source.aura)
  );
}

/**
 * The auras the creature benefits from: each aura the table reports it in,
 * and its own feature aura unless the table reports it in another aura of
 * that feature. The table lists a creature in only the aura it chose
 * (ASSUMPTIONS A97). A spell's Emanation never includes its origin.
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
      aura.source.kind === "feature" &&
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
