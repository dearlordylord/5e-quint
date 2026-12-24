// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.paladin-sacred-weapon
// A feature that a creature uses "when you take the Attack action" and that
// makes no attack itself (Sacred Weapon) opens the Attack action: it takes the
// action, and every attack of that action is still to make. Only attacks can
// follow, as for the attacks Extra Attack leaves. SRD 5.2.1 classes.md, Level 3:
// Sacred Weapon: "When you take the Attack action, you can expend one use of
// your Channel Divinity to imbue one Melee weapon that you are holding".
import {
  actionResourceAllowsAdditionalAttacks,
  type BattleAttackActionAdditionalAttacks,
} from "@dnd/shared-algebras/action-economy-algebra";
import { Result } from "effect";

import type {
  BattleState,
  BattleTurnResources,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import { canOpenAttackAction } from "./attack-action-start.ts";
import {
  classFeatureExtraAttackForActor,
  spendAttackActionResource,
} from "./attack-resolution.ts";
import { ATTACK_ONLY_ACTION_RESOURCE_EXCLUDED_ACTIONS } from "./battle-runtime-protocol.ts";
import { combatantHasSaveGatedTurnConstraintAttackCap } from "./save-gated-turn-constraint-turn-resources.ts";

/**
 * The turn after the creature starts an Attack action without attacking: the
 * action is spent, and its attacks stay open for attacks only.
 */
export function turnResourcesWithOpenedAttackAction(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
}): Result.Result<BattleTurnResources, "no Attack action to start"> {
  const resources = input.state.currentTurnResources;
  if (!canOpenAttackAction(resources, input.actorId)) {
    return Result.fail("no Attack action to start");
  }
  const spent = spendAttackActionResource(resources);
  if (Result.isFailure(spent)) return Result.fail("no Attack action to start");
  const actor = input.state.combatants.get(input.actorId);
  const extraAttack =
    actionResourceAllowsAdditionalAttacks(spent.success.spentResource) &&
    !combatantHasSaveGatedTurnConstraintAttackCap(input.state, actor)
      ? classFeatureExtraAttackForActor(actor)
      : null;
  return Result.succeed({
    ...spent.success.state,
    actionResources: [
      ...spent.success.state.actionResources,
      {
        kind: "action",
        source: "classFeatureExtraAttack",
        sourceOwnerId: input.actorId,
        sourceProcedureRef:
          extraAttack?.sourceProcedureRef ?? input.sourceProcedureRef,
        restriction: {
          kind: "exclude",
          actions: ATTACK_ONLY_ACTION_RESOURCE_EXCLUDED_ACTIONS,
        },
        remainingAttacks: attacksOfOpenedAction(extraAttack?.additionalAttacks),
        firedLoadingWeaponObjectIds: [],
      },
    ],
  });
}

/**
 * One attack, and one more for each extra attack. Three extra attacks need
 * Fighter 20, which leaves no level for a feature that opens the action.
 */
function attacksOfOpenedAction(
  additionalAttacks: BattleAttackActionAdditionalAttacks | undefined,
): BattleAttackActionAdditionalAttacks {
  if (additionalAttacks === undefined) return 1;
  return additionalAttacks === 1 ? 2 : 3;
}
