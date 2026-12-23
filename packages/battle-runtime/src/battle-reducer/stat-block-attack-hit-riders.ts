// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.ATTACH_ON_HIT
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.BURNING_ON_HIT
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.FORCED_MOVEMENT_ON_HIT
import type { AttackRollResult } from "@dnd/shared-algebras/runtime-hole-algebra";
import type { SupportedAttackActionOption } from "../battle-action-options.ts";
import type {
  BattleShovePushOutcome,
  BattleState,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { battleWithStatBlockAttackBurning } from "./burning.ts";
import { battleWithStatBlockAttackAttachment } from "./stat-block-attachment.ts";
import { resolveStatBlockAttackForcedMovement } from "./stat-block-forced-movement.ts";
import { battleWithHitGrantedAttack } from "./stat-block-hit-granted-attack.ts";
import { battleWithStatBlockAttackNextAttackRollRider } from "./stat-block-next-attack-roll.ts";
import { applyStatBlockAttackHitConditionRiders } from "./statblock-attack-hit-condition-riders.ts";

/**
 * What a stat block attack's hit does besides its damage, in the order it is
 * printed: a push or pull, then a condition, then Advantage or Disadvantage on
 * a next attack roll, then a fire, then an attachment, then an attack it grants. Conditions until a
 * turn and limits come with the damage instead. A miss, or another kind of attack,
 * changes nothing.
 */
export function attackHitRiders(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly attack: SupportedAttackActionOption;
  readonly attackRoll: AttackRollResult;
  readonly hit: boolean;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
}):
  | {
      readonly tag: "ok";
      readonly state: BattleState;
      readonly shovePushes: readonly BattleShovePushOutcome[];
    }
  | { readonly tag: "invalid"; readonly message: string } {
  const { attack, attackerId, targetId } = input;
  const target = input.state.combatants.get(targetId);
  if (!input.hit || attack.kind !== "statBlockAttack" || target === undefined) {
    return { tag: "ok", state: input.state, shovePushes: [] };
  }
  const moved = resolveStatBlockAttackForcedMovement({
    ...input,
    attack,
    target,
  });
  if (moved.tag === "invalid") return moved;
  const state = applyStatBlockAttackHitConditionRiders({
    state: moved.state,
    attackerId,
    target,
    attack,
  });
  return {
    ...moved,
    state: battleWithHitGrantedAttack({
      state: battleWithStatBlockAttackAttachment({
        state: battleWithStatBlockAttackBurning({
          state: battleWithStatBlockAttackNextAttackRollRider({
            state,
            attackerId,
            targetId,
            attack,
          }),
          attackerId,
          targetId,
          attack,
        }),
        attackerId,
        targetId,
        attack,
        attackRoll: input.attackRoll,
      }),
      attackerId,
      targetId,
      attack,
    }),
  };
}
