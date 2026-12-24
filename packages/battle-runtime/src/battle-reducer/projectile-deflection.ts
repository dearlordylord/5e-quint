// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.PROJECTILE_DEFLECTION
// RAW: .references/srd-5.2.1/spells.md "Wind Wall": "Arrows, bolts, and other
// ordinary projectiles launched at targets behind the wall are deflected upward
// and miss automatically." The table says that the target is behind the wall
// and that the projectile is ordinary (ASSUMPTIONS.md A155); this owns that the
// wall still stands and that only a ranged attack launches a projectile.
import type {
  BattleAttackRollResult,
  BattleState,
} from "../battle-state-execution.ts";
import type { SupportedAttackActionOption } from "../battle-action-options.ts";
import type { BattleEffectExecutionRef } from "../identity.ts";
import { boundPersistentAreaSaveDamageEffectForRef } from "./persistent-area-save-damage-binding.ts";
import { attackTargetConstraint } from "./statblock-attacks.ts";

/** Why the table can't say that an area deflects an attack; null when it can, or says nothing. */
export function projectileDeflectionIssue(
  state: BattleState,
  attack: SupportedAttackActionOption,
  deflectedBy: BattleEffectExecutionRef | undefined,
): string | null {
  if (deflectedBy === undefined) return null;
  if (attackTargetConstraint(attack).kind !== "rangedRange") {
    return "projectileDeflectedBy is only for a ranged attack.";
  }
  const area = boundPersistentAreaSaveDamageEffectForRef(state, deflectedBy);
  return area?.kind === "stationary" &&
    area.facts.hazard.kind === "deflectingWindAfterAppearance"
    ? null
    : "projectileDeflectedBy must name an active area that deflects projectiles.";
}

/**
 * Whether an attack roll hits, and whether it misses in a way that an added die
 * might mend: a deflected projectile's roll never does either.
 */
export function attackRollVerdicts(
  projectileDeflected: boolean,
  hitsArmorClass: (roll: BattleAttackRollResult) => boolean,
): {
  readonly hits: (roll: BattleAttackRollResult) => boolean;
  readonly isMissAnAddedDieCouldMend: (roll: BattleAttackRollResult) => boolean;
} {
  return {
    hits: (roll) => !projectileDeflected && hitsArmorClass(roll),
    isMissAnAddedDieCouldMend: (roll) =>
      !projectileDeflected && !hitsArmorClass(roll),
  };
}
