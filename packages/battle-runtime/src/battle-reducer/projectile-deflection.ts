// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.PROJECTILE_DEFLECTION
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-wind-wall
// RAW: .references/srd-5.2.1/spells.md "Wind Wall": "Arrows, bolts, and other
// ordinary projectiles launched at targets behind the wall are deflected upward
// and miss automatically." The table says that the target is behind the wall
// and that the projectile is ordinary (ASSUMPTIONS.md A155); this owns that the
// wall still stands and that only a ranged attack launches a projectile.
import type { SupportedAttackActionOption } from "../battle-action-options.ts";
import type { BattleState } from "../battle-state-execution.ts";
import type { BattleEffectExecutionRef } from "../identity.ts";
import { nonEmptyArrayProperty } from "../optional-property.ts";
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
  return areaDeflectsProjectiles(state, deflectedBy)
    ? null
    : "projectileDeflectedBy must name an active area that deflects projectiles.";
}

/** What a ranged attack's target question says of the areas that may deflect it. */
export function projectileDeflectionRequest(
  state: BattleState,
  attack: SupportedAttackActionOption,
) {
  return nonEmptyArrayProperty(
    "projectileDeflectingEffectRefs",
    attackTargetConstraint(attack).kind === "rangedRange"
      ? [...state.combatants.values()].flatMap(({ activeEffects }) =>
          activeEffects
            .map(({ effectRef }) => effectRef)
            .filter((effectRef) => areaDeflectsProjectiles(state, effectRef)),
        )
      : [],
  );
}

function areaDeflectsProjectiles(
  state: BattleState,
  effectRef: BattleEffectExecutionRef,
): boolean {
  const area = boundPersistentAreaSaveDamageEffectForRef(state, effectRef);
  return (
    area?.kind === "stationary" &&
    area.facts.hazard.kind === "deflectingWindAfterAppearance"
  );
}
