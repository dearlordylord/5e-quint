// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.EMANATION_AURA_SAVING_THROW_BONUS
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.emanation-aura unit-feature.emanation-aura-radius
//
// A creature's Emanation auras, the creatures the table reports benefit from
// each, and what each of them gains while the aura is active.
// RAW: .references/srd-5.2.1/classes.md, Paladin, "Aura of Protection" ("You
// radiate a protective, unseeable aura in a 10-foot Emanation that originates
// from you. The aura is inactive while you have the Incapacitated condition.
// You and your allies in the aura gain a bonus to saving throws equal to your
// Charisma modifier (minimum bonus of +1). If another Paladin is present, a
// creature can benefit from only one Aura of Protection at a time; the
// creature chooses which aura while in them.") and "Aura Expansion" ("Your
// Aura of Protection is now a 30-foot Emanation."); rules-glossary.md,
// "Emanation [Area of Effect]".
import { isIncapacitated } from "@dnd/shared-algebras/conditions-algebra";
import type { MovementFeet } from "@dnd/shared/types";
import { combatantConditions } from "../active-effect/condition-ledger.ts";
import { characterUnitProcedureBindings } from "../character-execution-queries.ts";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type {
  BattleCreatureState,
  BattleD20RollModifierEmanationAuraTerm,
  BattleD20RollModifierTerm,
  BattleEmanationAuraMembers,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import { combatantD20AbilityModifier } from "./druid-wild-shape.ts";
import type { EmanationAura } from "./procedure-execution-codecs.ts";
import { d20RollModifierTerms } from "./d20-roll-modifier-terms.ts";

/** One Emanation aura a creature has, at its current size. */
export type BattleEmanationAuraOccurrence = {
  readonly originId: CombatantId;
  readonly auraRef: BattleProcedureExecutionRef;
  readonly aura: EmanationAura;
  readonly radiusFeet: MovementFeet;
};

/**
 * The creature's Emanation auras, each at the largest size its features give
 * it (Aura Expansion's 30 feet over Aura of Protection's 10).
 */
export function emanationAurasOf(
  creature: BattleCreatureState,
): readonly BattleEmanationAuraOccurrence[] {
  if (creature.origin.kind !== "character") return [];
  const executions = characterUnitProcedureBindings(
    creature.origin.execution,
  ).flatMap(({ procedureRef, procedure }) =>
    procedure.kind === "unitSupportProfile" &&
    typeof procedure.execution === "object"
      ? [{ procedureRef, execution: procedure.execution }]
      : [],
  );
  return executions.flatMap(({ procedureRef, execution }) => {
    if (execution.kind !== "emanationAura") return [];
    const radiusFeet = executions.reduce<MovementFeet>(
      (largest, candidate) =>
        candidate.execution.kind === "emanationAuraRadius" &&
        candidate.execution.auraRef === procedureRef &&
        candidate.execution.radiusFeet > largest
          ? candidate.execution.radiusFeet
          : largest,
      execution.aura.radiusFeet,
    );
    return [
      {
        originId: creature.combatantId,
        auraRef: procedureRef,
        aura: execution.aura,
        radiusFeet,
      },
    ];
  });
}

/** Every Emanation aura in the battle. */
export function battleEmanationAuras(
  state: BattleState,
): readonly BattleEmanationAuraOccurrence[] {
  return [...state.combatants.values()].flatMap(emanationAurasOf);
}

/** The aura with this origin and procedure, if the battle has it. */
export function battleEmanationAura(
  state: BattleState,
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
  state: BattleState,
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
  state: BattleState,
  aura: BattleEmanationAuraOccurrence,
): boolean {
  const origin = state.combatants.get(aura.originId);
  return origin !== undefined && !isIncapacitated(combatantConditions(origin));
}

// Whether two auras are auras of one feature, so a creature benefits from
// only one of them: auras that let a creature benefit from one aura of their
// feature and grant the same things.
function sameEmanationAuraFeature(
  first: BattleEmanationAuraOccurrence,
  second: BattleEmanationAuraOccurrence,
): boolean {
  const a = first.aura;
  const b = second.aura;
  return (
    a.overlap === "oneAuraOfThisFeature" &&
    b.overlap === "oneAuraOfThisFeature" &&
    a.members === b.members &&
    a.inactiveWhileOriginHas === b.inactiveWhileOriginHas &&
    a.memberGrants.length === b.memberGrants.length &&
    a.memberGrants.every((grant, index) => {
      const other = b.memberGrants[index];
      return (
        other !== undefined &&
        grant.kind === other.kind &&
        grant.amount.kind === other.amount.kind &&
        grant.amount.ability === other.amount.ability &&
        grant.amount.minimum === other.amount.minimum
      );
    })
  );
}

/**
 * The auras the creature benefits from: each aura the table reports it in,
 * and its own aura unless the table reports it in another aura of that
 * feature. The table lists a creature in only the aura it chose (ASSUMPTIONS
 * A97).
 */
export function emanationAurasBenefiting(
  state: BattleState,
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

function emanationAuraSavingThrowBonus(
  origin: BattleCreatureState,
  aura: BattleEmanationAuraOccurrence,
): number {
  return aura.aura.memberGrants.reduce(
    (total, grant) =>
      total +
      Math.max(
        grant.amount.minimum,
        combatantD20AbilityModifier(origin, grant.amount.ability),
      ),
    0,
  );
}

/**
 * The bonus each active aura the creature benefits from adds to its saving
 * throws (Aura of Protection: the origin's Charisma modifier, at least +1).
 */
export function emanationAuraSavingThrowTerms(
  state: BattleState,
  roller: BattleCreatureState,
): readonly BattleD20RollModifierEmanationAuraTerm[] {
  return emanationAurasBenefiting(state, roller.combatantId).flatMap((aura) => {
    const origin = state.combatants.get(aura.originId);
    return origin === undefined || !emanationAuraIsActive(state, aura)
      ? []
      : [
          {
            source: "emanationAura" as const,
            sourceCombatantId: aura.originId,
            sourceProcedureRef: aura.auraRef,
            delta: {
              kind: "fixedNumber" as const,
              sign: "+" as const,
              amount: emanationAuraSavingThrowBonus(origin, aura),
            },
          },
        ];
  });
}

function withMemberIds(
  entry: Pick<BattleEmanationAuraMembers, "originId" | "auraRef">,
  memberIds: readonly CombatantId[],
): readonly BattleEmanationAuraMembers[] {
  const [first, ...rest] = memberIds;
  return first === undefined
    ? []
    : [
        {
          originId: entry.originId,
          auraRef: entry.auraRef,
          memberIds: [first, ...rest],
        },
      ];
}

/**
 * The battle's aura members after the table reports the creatures that
 * benefit from an aura: the aura's entry replaced, and each reported creature
 * dropped from every other aura of that feature, since a creature benefits
 * from only one of them. An aura left with no members has no entry.
 */
export function emanationAuraMembersAfterReport(
  state: BattleState,
  report: Pick<BattleEmanationAuraMembers, "originId" | "auraRef"> & {
    readonly memberIds: readonly CombatantId[];
  },
): readonly BattleEmanationAuraMembers[] {
  const reported = battleEmanationAura(state, report.originId, report.auraRef);
  const others = state.emanationAuraMembers.flatMap((entry) => {
    if (entry.originId === report.originId && entry.auraRef === report.auraRef)
      return [];
    const entryAura = battleEmanationAura(state, entry.originId, entry.auraRef);
    const sameFeature =
      reported !== undefined &&
      entryAura !== undefined &&
      sameEmanationAuraFeature(reported, entryAura);
    return sameFeature
      ? withMemberIds(
          entry,
          entry.memberIds.filter((id) => !report.memberIds.includes(id)),
        )
      : [entry];
  });
  return [...others, ...withMemberIds(report, report.memberIds)];
}

/**
 * The `d20RollModifiers` a saving throw hole carries for the roller, when it
 * shows each term itself: the roller's roll modifier effects and Exhaustion,
 * then an aura's bonus. An absent roller has none.
 */
export function savingThrowD20RollModifierHoleField(
  state: BattleState,
  roller: BattleCreatureState | undefined,
): {
  readonly d20RollModifiers?: ReadonlyNonEmptyArray<BattleD20RollModifierTerm>;
} {
  const [first, ...rest] =
    roller === undefined
      ? []
      : [
          ...d20RollModifierTerms(roller, { kind: "saving_throw" }),
          ...emanationAuraSavingThrowTerms(state, roller),
        ];
  return first === undefined ? {} : { d20RollModifiers: [first, ...rest] };
}
