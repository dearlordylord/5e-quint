// spells.md, "Sanctuary": "any creature who targets the warded creature with
// an attack roll or a damaging spell must succeed on a Wisdom saving throw or
// either choose a new target or lose the attack or spell."
import type {
  BattleFill,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import { optionalProperty } from "../optional-property.ts";
import { ATTACK_TARGET_HOLE_ID } from "./battle-runtime-protocol.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import type { attackTargetHole } from "./hole-helpers.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import type { ReactionAttackSubject } from "./reaction-attack-option.ts";
import { invalidResult } from "./result-helpers.ts";
import { targetingSaveInterdictionCheck } from "./targeting-save-interdiction.ts";

/**
 * The ward's save before a reaction attack's roll, or null once it is passed
 * or there is no ward. A failed save loses the attack: the Reaction is spent
 * and nothing is fired or thrown. An Opportunity Attack has no other target.
 * A released readied attack could take another creature in reach, but it
 * can't move there yet.
 */
export function reactionAttackWardResult(input: {
  readonly state: BattleState;
  readonly subject: ReactionAttackSubject;
  readonly fills: readonly BattleFill[];
  readonly targetHole: ReturnType<typeof attackTargetHole>;
}): BattleResolutionResult | null {
  const { state, subject, targetHole } = input;
  const {
    requiresThrownWeaponLanding: _landing,
    endsReactionIfImpossible: _impossible,
    ...attack
  } = targetHole.attack;
  const check = targetingSaveInterdictionCheck({
    state,
    attack,
    targetChoices: [subject.targetId],
    ...optionalProperty(
      "damageTakenReactionRequests",
      targetHole.damageTakenReactionRequests,
    ),
    triggeringProcedureRef: subject.procedureRef,
    triggeringCombatantId: subject.reactorId,
    wardedCombatantId: subject.targetId,
    triggeringTargetEventId: ATTACK_TARGET_HOLE_ID,
    replacementTargetKind: "attackRoll",
    fills: input.fills,
  });
  if (check.tag === "needsHoles") {
    return needsHolesResult(state, subject, [check.hole]);
  }
  if (check.tag === "invalid") {
    return invalidResult(state, "invalidFill", check.message);
  }
  if (check.tag === "lost") {
    return { tag: "resolved", state, snapshot: snapshotBattle(state) };
  }
  return null;
}
