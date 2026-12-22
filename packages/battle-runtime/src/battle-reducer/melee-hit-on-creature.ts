import type { MovementFeet } from "@dnd/shared/types";
import type { SpellAttackKind } from "../active-effect/execution-vocabulary.ts";
import type { SupportedAttackActionOption } from "../battle-action-options.ts";
import type { BattleTargetSpatialFact } from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { spellAttackRange } from "../procedure-execution/spell-attack-kind.ts";
import { attackTargetDistanceFeet } from "./attack-spatial.ts";
import { attackTargetConstraint } from "./statblock-attacks.ts";

/**
 * A melee attack roll's hit on a creature, for what only such a hit triggers.
 * A ranged attack roll's hit, or a hit on an object or a duplicate, is none.
 */
export type MeleeHitOnCreature = {
  readonly targetId: CombatantId;
  /** The distance the hit's facts state between the attacker and the target. */
  readonly statedDistanceFeet: MovementFeet | null;
  /** The reach the target must be within, when the attack has one. */
  readonly reachFeet: MovementFeet | null;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
};

/** A weapon or Stat Block attack roll's hit, if it is a melee attack. */
export function weaponAttackMeleeHit(input: {
  readonly attack: SupportedAttackActionOption;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
}): MeleeHitOnCreature | null {
  const constraint = attackTargetConstraint(input.attack);
  return constraint.kind === "meleeReach"
    ? {
        targetId: input.targetId,
        statedDistanceFeet: attackTargetDistanceFeet(
          input.targetSpatialFacts,
          input.attackerId,
          input.targetId,
          input.attack,
        ),
        reachFeet: constraint.reachFeet,
        targetSpatialFacts: input.targetSpatialFacts,
      }
    : null;
}

/**
 * A spell's attack roll's hit, if the spell's attack is a melee one. The caster
 * is the attacker, wherever the attack comes from (ASSUMPTIONS.md A111), and
 * the spell's range doesn't bound how far the caster is.
 */
export function spellAttackMeleeHit(input: {
  readonly attackKind: SpellAttackKind;
  readonly casterId: CombatantId;
  readonly targetId: CombatantId;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
}): MeleeHitOnCreature | null {
  if (spellAttackRange(input.attackKind) !== "melee") return null;
  const stated = input.targetSpatialFacts.find(
    (
      fact,
    ): fact is Extract<
      BattleTargetSpatialFact,
      { readonly kind: "spellTarget" }
    > =>
      fact.kind === "spellTarget" &&
      fact.casterId === input.casterId &&
      fact.targetId === input.targetId,
  );
  return {
    targetId: input.targetId,
    statedDistanceFeet: stated?.distanceFeet ?? null,
    reachFeet: null,
    targetSpatialFacts: input.targetSpatialFacts,
  };
}
