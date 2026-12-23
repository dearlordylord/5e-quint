// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.FORCED_MOVEMENT_ON_HIT
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SHORT_LIVED_EFFECT_ON_HIT
// The Advantage or Disadvantage a stat block attack's hit gives a later attack
// roll.
import { Match } from "effect";
import type {
  StatBlockAttackActionOption,
  SupportedAttackActionOption,
} from "../battle-action-options.ts";
import type { BattleState } from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import { battleWithSourceProcedureEffect } from "./source-procedure-effect.ts";
import {
  END_OF_NEXT_TURN_DURING_TURN,
  endOfNextTurnExpiration,
} from "./spell-end-target-state.ts";

/** The battle once a creature is hit, with what the next attack roll gains. */
export function battleWithStatBlockAttackNextAttackRollRider(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly attack: StatBlockAttackActionOption;
}): BattleState {
  const { state, attackerId, targetId, attack } = input;
  const rider = attack.attack.onHit.nextAttackRollRider;
  if (rider === undefined) return state;
  const source = {
    sourceProcedureRef: attack.procedureRef,
    sourceCombatantId: attackerId,
  };
  return Match.value(rider).pipe(
    Match.when({ rolls: "byTarget" }, ({ mode }) =>
      battleWithSourceProcedureEffect({
        state,
        combatantId: targetId,
        effect: {
          kind: "nextAttackRollBySelf",
          ...source,
          mode,
          expiresAt: endOfNextTurnExpiration(
            state,
            targetId,
            END_OF_NEXT_TURN_DURING_TURN,
          ),
        },
      }),
    ),
    Match.when({ rolls: "againstTarget" }, ({ mode }) =>
      battleWithSourceProcedureEffect({
        state,
        combatantId: targetId,
        effect: {
          kind: "nextAttackRollAgainstSelf",
          ...source,
          mode,
          expiresAt: { kind: "startOfTurn", combatantId: attackerId },
        },
      }),
    ),
    Match.when({ rolls: "byAttacker" }, () =>
      battleWithAttackersNextAttackRollRider({ state, attackerId, attack }),
    ),
    Match.exhaustive,
  );
}

/**
 * The battle once the attack hits, creature or object, with the Advantage it
 * gives its attacker's next attack roll "before the end of this turn": the
 * turn being taken, whoever takes it.
 */
export function battleWithAttackersNextAttackRollRider(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly attack: SupportedAttackActionOption;
}): BattleState {
  const { state, attackerId, attack } = input;
  const rider =
    attack.kind === "statBlockAttack"
      ? attack.attack.onHit.nextAttackRollRider
      : undefined;
  if (attack.kind !== "statBlockAttack" || rider?.rolls !== "byAttacker") {
    return state;
  }
  return battleWithSourceProcedureEffect({
    state,
    combatantId: attackerId,
    effect: {
      kind: "nextAttackRollBySelf",
      sourceProcedureRef: attack.procedureRef,
      sourceCombatantId: attackerId,
      mode: rider.mode,
      expiresAt: {
        kind: "endOfTurn",
        combatantId: currentActorId(state),
        round: state.initiative.round,
      },
    },
  });
}
