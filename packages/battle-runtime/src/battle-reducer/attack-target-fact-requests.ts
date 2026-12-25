// What an attack's target question asks the table beyond the target's distance:
// who sees whom, and whether an ally of the attacker is beside the target. The
// engine has no positions, so without these facts it assumes none of them.
import { isIncapacitated } from "@dnd/shared-algebras/conditions-algebra";
import type { SupportedAttackActionOption } from "../battle-action-options.ts";
import type {
  BattleAttackTargetFactRequest,
  BattleAttackTargetRequest,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { nonEmptyArrayProperty } from "../optional-property.ts";
import { combatantsOnBattlefield } from "./away-from-battlefield.ts";
import { combatantConditions } from "./combatant-conditions.ts";
import { resolveCombatantSight } from "./observer-senses.ts";
import { attackTurnsOnAllyBesideTarget } from "./statblock-attacks.ts";

/** The facts that could change this attack against one of its targets. */
export function attackTargetFactRequests(
  state: BattleState,
  attackerId: CombatantId,
  attack: SupportedAttackActionOption,
  targetIds: readonly CombatantId[],
): Pick<BattleAttackTargetRequest, "factRequests"> {
  const asksForAlly =
    attackTurnsOnAllyBesideTarget(state, attackerId, attack) &&
    targetIds.some((targetId) =>
      someoneCouldStandBeside(state, attackerId, targetId),
    );
  const requests: readonly BattleAttackTargetFactRequest[] = [
    ...(asksForAlly
      ? [{ kind: "attackerAllyWithin5FeetOfTarget" as const }]
      : []),
    ...(targetIds.some((targetId) => couldSee(state, attackerId, targetId))
      ? [
          {
            kind: "attackTargetDistance" as const,
            field: "targetSightFacts" as const,
          },
        ]
      : []),
    ...(targetIds.some((targetId) => couldSee(state, targetId, attackerId))
      ? [{ kind: "attackTargetCannotSeeAttacker" as const }]
      : []),
  ];
  return nonEmptyArrayProperty("factRequests", requests);
}

/** Someone else is in the battle who isn't Incapacitated. */
function someoneCouldStandBeside(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
): boolean {
  return combatantsOnBattlefield(state).some(
    (combatant) =>
      combatant.combatantId !== attackerId &&
      combatant.combatantId !== targetId &&
      !isIncapacitated(combatantConditions(state, combatant)),
  );
}

/**
 * Whether the table's facts can still decide the observer's sight. An observer
 * who is Blinded, or whose target is hidden from it, already doesn't see, and
 * the roll counts that without them.
 */
function couldSee(
  state: BattleState,
  observerId: CombatantId,
  targetId: CombatantId,
): boolean {
  return (
    resolveCombatantSight({
      state,
      observerId,
      targetId,
      battleObserverSenses: undefined,
      spatial: undefined,
    }).tag !== "doesNotSee"
  );
}
