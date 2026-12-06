import type { RolledDiceGroup } from "@dnd/shared-algebras/runtime-hole-algebra";
import type { BattleProcedureExecutionRef } from "../identity.ts";
import { ATTACK_DAMAGE_DIE_FLOOR_MINIMUM_RESULT } from "../unit-feature-execution-constants.ts";

export const ATTACK_DAMAGE_DIE_FLOOR_CHOICE_SELECTIONS = [
  "apply",
  "decline",
] as const;

export type AttackDamageDieFloorChoiceSelection =
  (typeof ATTACK_DAMAGE_DIE_FLOOR_CHOICE_SELECTIONS)[number];

/**
 * A damage die floor (Great Weapon Fighting: "you can treat any 1 or 2 on a
 * damage die as a 3") chosen die by die. `dice` holds one selection for each
 * die of the damage roll, group by group as the fill's `value` lists them.
 */
export type AttackDamageDieFloorChoiceFill = {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly dice: readonly (readonly AttackDamageDieFloorChoiceSelection[])[];
};

export type AttackDamageDieFloorChoiceProcedureRefs = readonly [
  BattleProcedureExecutionRef,
  ...BattleProcedureExecutionRef[],
];

export function attackDamageDieFloorChoiceProcedureRefs(
  procedureRefs: readonly BattleProcedureExecutionRef[],
): AttackDamageDieFloorChoiceProcedureRefs | null {
  const [first, ...rest] = procedureRefs;
  return first === undefined ? null : [first, ...rest];
}

/** Whether the floor is applied to the given die of the damage roll. */
export function attackDamageDieFloorApplied(
  choice: AttackDamageDieFloorChoiceFill | null,
  groupIndex: number,
  dieIndex: number,
): boolean {
  return choice?.dice[groupIndex]?.[dieIndex] === "apply";
}

/**
 * Why a die-by-die floor choice does not fit the damage roll: it must give one
 * selection for each rolled die, and apply the floor only to a die that shows
 * a 1 or 2.
 */
export function attackDamageDieFloorChoiceDiceIssue(
  choice: AttackDamageDieFloorChoiceFill,
  groups: readonly RolledDiceGroup[],
): string | null {
  if (
    choice.dice.length !== groups.length ||
    groups.some(
      (group, index) => choice.dice[index]?.length !== group.results.length,
    )
  ) {
    return "Attack damage die floor choice must select for each rolled damage die.";
  }
  const misapplied = groups.some((group, groupIndex) =>
    group.results.some(
      (result, dieIndex) =>
        attackDamageDieFloorApplied(choice, groupIndex, dieIndex) &&
        Number(result) >= ATTACK_DAMAGE_DIE_FLOOR_MINIMUM_RESULT,
    ),
  );
  return misapplied
    ? "Attack damage die floor applies only to a damage die showing 1 or 2."
    : null;
}
