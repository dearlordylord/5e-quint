// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.giant-ancestry-after-hit
//
// Hill's Tumble, the Giant Ancestry benefit that comes once a Goliath's hit
// with an attack roll deals damage (SRD 5.2.1 character-origins.md, Goliath;
// ASSUMPTIONS.md A199).
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import type {
  BattleAttackOutcomePoint,
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { creatureSizeIsAtMost } from "../statblock-attack-hit-condition-support.ts";
import { battleCreatureStateWithKnockOutPreservedConditions } from "./creature-state-execution.ts";
import { combatantEffectiveSize } from "./druid-wild-shape.ts";
import {
  giantAncestryAfterHit,
  stateWithUseSpent,
} from "./giant-ancestry-after-hit.ts";
import { resourceHasUsesRemaining } from "../character-battle-resource-execution.ts";
import { conditionApplicationPreventedByConditionImmunity } from "./spell-condition-effects-helpers.ts";
import {
  offeredTriggeredUse,
  triggeredUseEntry,
  type TriggeredUseBodyEntry,
} from "./triggered-use-stage.ts";

/**
 * Hill's Tumble, offered once a hit on a Large or smaller creature has dealt
 * damage, while a use remains: "you can give that target the Prone condition".
 */
export function hillsTumbleDamageDealtEntry(input: {
  readonly state: BattleState;
  readonly attacker: BattleCreatureState;
  readonly target: BattleCreatureState;
  readonly point: BattleAttackOutcomePoint;
}): TriggeredUseBodyEntry | null {
  const benefit = giantAncestryAfterHit(
    input.state,
    input.attacker.combatantId,
  );
  if (
    benefit === null ||
    benefit.afterHit.kind !== "prone" ||
    !resourceHasUsesRemaining(benefit.resource) ||
    !creatureSizeIsAtMost(
      combatantEffectiveSize(input.state, input.target),
      benefit.afterHit.targetSizeAtMost,
    ) ||
    conditionApplicationPreventedByConditionImmunity(
      input.state,
      input.target,
      "prone",
    )
  ) {
    return null;
  }
  const targetId = input.target.combatantId;
  return triggeredUseEntry(
    offeredTriggeredUse({
      useRef: benefit.procedureRef,
      actorId: input.attacker.combatantId,
      actsOn: [targetId],
      label: `${benefit.name}: give the target the Prone condition`,
    }),
    () => ({
      followUps: [],
      run: (state) => ({
        tag: "ok",
        state: stateWithTargetProne(
          stateWithUseSpent(state, benefit),
          targetId,
        ),
        shovePushes: [],
        movedCreatureIds: [],
      }),
    }),
  );
}

function stateWithTargetProne(
  state: BattleState,
  targetId: CombatantId,
): BattleState {
  const target = state.combatants.get(targetId);
  if (target === undefined) return state;
  return {
    ...state,
    combatants: new Map(state.combatants).set(
      targetId,
      battleCreatureStateWithKnockOutPreservedConditions(
        target,
        applyCondition(target.standaloneConditions, "prone"),
      ),
    ),
  };
}
