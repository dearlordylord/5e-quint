// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.ATTACH_ON_HIT
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.BURNING_ON_HIT
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.FORCED_MOVEMENT_ON_HIT
import type { AttackRollResult } from "@dnd/shared-algebras/runtime-hole-algebra";
import type { SupportedAttackActionOption } from "../battle-action-options.ts";
import type {
  BattleResolutionResult,
  BattleShovePushOutcome,
  BattleState,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import { battleWithStatBlockAttackBurning } from "./burning.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import { battleWithStatBlockAttackAttachment } from "./stat-block-attachment.ts";
import { resolveStatBlockAttackForcedMovement } from "./stat-block-forced-movement.ts";
import { battleWithHitGrantedAttack } from "./stat-block-hit-granted-attack.ts";
import { battleWithStatBlockAttackNextAttackRollRider } from "./stat-block-next-attack-roll.ts";
import {
  attackWithSmotheringDecision,
  type SmotheringDecisionFill,
} from "./stat-block-smothering.ts";
import { applyStatBlockAttackHitConditionRiders } from "./statblock-attack-hit-condition-riders.ts";

/**
 * What a stat block attack's hit does besides its damage, in the order it is
 * printed: a push or pull, then a condition, then Advantage or Disadvantage on
 * a next attack roll, then a fire, then an attachment, then an attack it grants. Conditions until a
 * turn and limits come with the damage instead. A miss, or another kind of attack,
 * changes nothing. A hit that can smother its target asks first whether it does,
 * and the attack it returns says so.
 */
export function attackHitRiders<
  Attack extends SupportedAttackActionOption,
>(input: {
  readonly state: BattleState;
  readonly invalidState: BattleState;
  readonly attackRolledState: BattleState;
  readonly subject: BattleSubject;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly attack: Attack;
  readonly smotheringDecision: SmotheringDecisionFill | undefined;
  readonly attackRoll: AttackRollResult;
  readonly hit: boolean;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
}):
  | {
      readonly tag: "ok";
      readonly attack: Attack;
      readonly state: BattleState;
      readonly shovePushes: readonly BattleShovePushOutcome[];
    }
  | { readonly tag: "result"; readonly result: BattleResolutionResult } {
  const { attackerId, targetId } = input;
  const target = input.state.combatants.get(targetId);
  const smothering = attackWithSmotheringDecision({
    ...input,
    target,
    fill: input.smotheringDecision,
  });
  if (smothering.tag === "invalid") {
    return invalidHit(input.invalidState, smothering.message);
  }
  if (smothering.tag === "needsHole") {
    return {
      tag: "result",
      result: needsHolesResult(input.attackRolledState, input.subject, [
        smothering.hole,
      ]),
    };
  }
  const settledAttack = smothering.attack;
  const attack: SupportedAttackActionOption = settledAttack;
  if (!input.hit || attack.kind !== "statBlockAttack" || target === undefined) {
    return {
      tag: "ok",
      attack: settledAttack,
      state: input.state,
      shovePushes: [],
    };
  }
  const moved = resolveStatBlockAttackForcedMovement({
    ...input,
    attack,
    target,
  });
  if (moved.tag === "invalid") {
    return invalidHit(input.invalidState, moved.message);
  }
  const state = applyStatBlockAttackHitConditionRiders({
    state: moved.state,
    attackerId,
    target,
    attack,
  });
  return {
    ...moved,
    attack: settledAttack,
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

function invalidHit(state: BattleState, message: string) {
  return {
    tag: "result" as const,
    result: invalidResult(state, "invalidFill", message),
  };
}
