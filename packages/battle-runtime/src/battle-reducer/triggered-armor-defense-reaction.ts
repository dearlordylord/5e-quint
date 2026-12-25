import type {
  BattleExecutableSpellInvocation,
  BattleInterruptCheckpointInput,
  SupportedSpellInvocation,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";

export function triggeredArmorDefenseSpellMatchesTrigger(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      SupportedSpellInvocation,
      { readonly procedure: "triggeredArmorDefense" }
    >
  >,
  frame: BattleInterruptCheckpointInput,
  reactorId: CombatantId,
): boolean {
  if (frame.trigger === "attackHit") {
    return true;
  }
  // SRD 5.2.1 "Shield": "targeted by the Magic Missile spell". Who is only near
  // enough to counter it isn't.
  return (
    frame.trigger === "spellCast" &&
    frame.targetIds.includes(reactorId) &&
    frame.spellProcedure === "repeatedDamageAllocation" &&
    invocation.negatesRepeatedDamageAllocation
  );
}
