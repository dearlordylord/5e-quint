// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.EMANATION_AURA_SAVING_THROW_BONUS
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.emanation-aura unit-feature.emanation-aura-radius
//
// What the creatures that benefit from an Emanation aura gain while it is
// active, and how the table reports who benefits.
// RAW: .references/srd-5.2.1/classes.md, Paladin, "Aura of Protection" ("You
// radiate a protective, unseeable aura in a 10-foot Emanation that originates
// from you. The aura is inactive while you have the Incapacitated condition.
// You and your allies in the aura gain a bonus to saving throws equal to your
// Charisma modifier (minimum bonus of +1). If another Paladin is present, a
// creature can benefit from only one Aura of Protection at a time; the
// creature chooses which aura while in them.") and "Aura Expansion" ("Your
// Aura of Protection is now a 30-foot Emanation."); rules-glossary.md,
// "Emanation [Area of Effect]".
import type { CombatantConditionsBattle } from "./combatant-conditions.ts";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type {
  BattleCreatureState,
  BattleD20RollModifierEmanationAuraTerm,
  BattleD20RollModifierTerm,
  BattleEmanationAuraMembers,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { combatantD20AbilityModifier } from "./druid-wild-shape.ts";
import { d20RollModifierTerms } from "./d20-roll-modifier-terms.ts";
import { wornItemSavingThrowTerms } from "./worn-items.ts";
import {
  battleEmanationAura,
  emanationAuraIsActive,
  emanationAurasBenefiting,
  sameEmanationAuraFeature,
  type BattleEmanationAuraOccurrence,
} from "./emanation-aura-membership.ts";

function emanationAuraSavingThrowBonus(
  state: CombatantConditionsBattle,
  origin: BattleCreatureState,
  aura: BattleEmanationAuraOccurrence,
): number {
  return aura.memberGrants.reduce(
    (total, grant) =>
      grant.kind === "savingThrowBonus"
        ? total +
          Math.max(
            grant.amount.minimum,
            combatantD20AbilityModifier(state, origin, grant.amount.ability),
          )
        : total,
    0,
  );
}

// Whether the aura's members gain a bonus to saving throws (Aura of
// Protection), which a spell's Emanation doesn't give.
function grantsSavingThrowBonus(aura: BattleEmanationAuraOccurrence): boolean {
  return aura.memberGrants.some((grant) => grant.kind === "savingThrowBonus");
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
    return origin === undefined ||
      !emanationAuraIsActive(state, aura) ||
      !grantsSavingThrowBonus(aura)
      ? []
      : [
          {
            source: "emanationAura" as const,
            sourceCombatantId: aura.originId,
            sourceProcedureRef: aura.auraRef,
            delta: {
              kind: "fixedNumber" as const,
              sign: "+" as const,
              amount: emanationAuraSavingThrowBonus(state, origin, aura),
            },
          },
        ];
  });
}

/**
 * An aura's members entry with these members: none when the list is empty,
 * since an aura with no members has no entry.
 */
export function emanationAuraMembersEntry(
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
 * The battle's aura members without those of one aura: a new casting's aura
 * has none until the table reports them, whoever an earlier casting's had.
 */
export function emanationAuraMembersWithout(
  state: Pick<BattleState, "emanationAuraMembers">,
  {
    originId,
    auraRef,
  }: Pick<BattleEmanationAuraMembers, "originId" | "auraRef">,
): readonly BattleEmanationAuraMembers[] {
  return state.emanationAuraMembers.filter(
    (entry) => entry.originId !== originId || entry.auraRef !== auraRef,
  );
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
      ? emanationAuraMembersEntry(
          entry,
          entry.memberIds.filter((id) => !report.memberIds.includes(id)),
        )
      : [entry];
  });
  return [...others, ...emanationAuraMembersEntry(report, report.memberIds)];
}

/**
 * The `d20RollModifiers` a saving throw hole carries for the roller, when it
 * shows each term itself: the roller's roll modifier effects and Exhaustion,
 * then the bonuses of auras and worn items. An absent roller has none.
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
          ...wornItemSavingThrowTerms(state, roller),
        ];
  return first === undefined ? {} : { d20RollModifiers: [first, ...rest] };
}
