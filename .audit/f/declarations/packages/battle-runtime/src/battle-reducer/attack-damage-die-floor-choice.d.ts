import type { RolledDiceGroup } from "@dnd/shared-algebras/runtime-hole-algebra";
import type { BattleProcedureExecutionRef } from "../identity.ts";
import type { AttackDamageComponent } from "./statblock-attacks.ts";
export declare const ATTACK_DAMAGE_DIE_FLOOR_CHOICE_SELECTIONS: readonly [
  "apply",
  "decline",
];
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
export declare function attackDamageDieFloorChoiceProcedureRefs(
  procedureRefs: readonly BattleProcedureExecutionRef[],
): AttackDamageDieFloorChoiceProcedureRefs | null;
/** Whether the floor is applied to the given die of the damage roll. */
export declare function attackDamageDieFloorApplied(
  choice: AttackDamageDieFloorChoiceFill | null,
  groupIndex: number,
  dieIndex: number,
): boolean;
/**
 * How a damage roll's group counts toward the attack's damage: its dice add
 * to the damage, or take damage away (Enlarge/Reduce's "1d4 less damage").
 */
export type AttackDamageGroupOperation = Pick<
  AttackDamageComponent,
  "operation"
>;
/**
 * Why a die-by-die floor choice does not fit the damage roll: it must give one
 * selection for each rolled die, and apply the floor only to a damage die (not
 * one that takes damage away) that shows a 1 or 2. `components` lists each
 * group's operation, in the order of `groups`.
 */
export declare function attackDamageDieFloorChoiceDiceIssue(
  choice: AttackDamageDieFloorChoiceFill,
  groups: readonly RolledDiceGroup[],
  components: readonly AttackDamageGroupOperation[],
): string | null;
