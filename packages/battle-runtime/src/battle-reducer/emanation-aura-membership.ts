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
// Emanation."); rules-glossary.md, "Emanation [Area of Effect]".
import { Schema } from "effect";
import { isIncapacitated } from "@dnd/shared-algebras/conditions-algebra";
import type { Condition } from "@dnd/shared/types";
import type { MovementFeet, ReadonlyNonEmptyArray } from "@dnd/shared/types";
import { combatantConditionsApartFromAuras } from "../active-effect/condition-ledger.ts";
import { characterUnitProcedureBindings } from "../character-execution-queries.ts";
import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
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
 * One Emanation aura a creature has, at its current size, with what its
 * members gain: the aura's own grants and those its augments add.
 */
export type BattleEmanationAuraOccurrence = {
  readonly originId: CombatantId;
  readonly auraRef: BattleProcedureExecutionRef;
  readonly aura: EmanationAura;
  readonly radiusFeet: MovementFeet;
  readonly memberGrants: ReadonlyNonEmptyArray<EmanationAuraMemberGrant>;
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

/**
 * The creature's Emanation auras, each at the largest size its features give
 * it, with the grants its augments add.
 */
export function emanationAurasOf(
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
        aura: execution.aura,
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
 * Whether the aura gives its grants now: its origin is in the battle and
 * doesn't have the condition that makes it inactive.
 */
export function emanationAuraIsActive(
  state: EmanationAuraBattle,
  aura: BattleEmanationAuraOccurrence,
): boolean {
  const origin = state.combatants.get(aura.originId);
  return (
    origin !== undefined &&
    !isIncapacitated(combatantConditionsApartFromAuras(origin))
  );
}

const equivalentEmanationAuras = Schema.toEquivalence(EmanationAuraSchema);

// Whether two auras are auras of one feature, of which a creature benefits
// from only one: battle execution carries no feature identity, so auras of one
// feature are those with the same authored facts.
export function sameEmanationAuraFeature(
  first: BattleEmanationAuraOccurrence,
  second: BattleEmanationAuraOccurrence,
): boolean {
  return equivalentEmanationAuras(first.aura, second.aura);
}

/**
 * The auras the creature benefits from: each aura the table reports it in,
 * and its own aura unless the table reports it in another aura of that
 * feature. The table lists a creature in only the aura it chose (ASSUMPTIONS
 * A97).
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
