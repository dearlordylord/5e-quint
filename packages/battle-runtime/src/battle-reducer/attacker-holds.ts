// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.ATTACH_ON_HIT
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.GRAPPLE_ON_HIT
import type { SupportedAttackActionOption } from "../battle-action-options.ts";
import type { BattleState } from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { attachmentsLetAttackTarget } from "./attachments.ts";
import { grapplesLetAttackTarget } from "./stat-block-grapple.ts";

/**
 * Whether what the attacker holds on to lets this attack target the creature:
 * its stat block attacks' grapples, and the creature it is attached to.
 */
export function attackerHoldsLetAttackTarget(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly attack: SupportedAttackActionOption;
}): boolean {
  const { attack } = input;
  return (
    grapplesLetAttackTarget(input) &&
    attachmentsLetAttackTarget({
      ...input,
      procedureRef: "procedureRef" in attack ? attack.procedureRef : undefined,
    })
  );
}
