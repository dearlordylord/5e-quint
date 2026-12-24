// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-haste-positive
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.HASTE_POSITIVE_EFFECTS

import { grantSpellEffectActionResource } from "@dnd/shared-algebras/action-economy-algebra";
import { spellActiveEffectExecutionRef } from "../effect-execution-ref.ts";
import type { RuntimeActionResource } from "@dnd/shared-algebras/action-economy-algebra";
import { Result } from "effect";

import type {
  BattleActiveEffect,
  BattleCreatureState,
  BattleState,
  BattleTurnResources,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { sameSpellCombiningKey } from "../procedure-execution/spell-combining-key.ts";
import { combinedSpellEffects } from "./combining-spell-effects.ts";
import { currentActorId } from "./creature-state-leaves.ts";

type SpellGrantedActionResourceEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "spellGrantedActionResource" }
>;

/**
 * A turn's resources with the actions spell effects add to it. RAW "Combining
 * Spell Effects": castings of one spell add one action, not one each.
 */
export function spellGrantedActionResourceTurnResources(
  resources: BattleTurnResources,
  actor: BattleCreatureState | undefined,
): BattleTurnResources {
  return turnResourcesWithGrantedActions(
    resources,
    combinedSpellEffects(spellGrantedActions(actor), equallyPotent),
  );
}

/**
 * The battle once an effect that adds an action to a creature's turns begins on
 * these targets. On the target's own turn the action comes at once, unless
 * another casting of the same spell has added one to this turn already.
 */
export function battleStateWithCurrentActorSpellGrantedActionResourcesForTargets(
  state: BattleState,
  targetIds: readonly CombatantId[],
): BattleState {
  const actorId = currentActorId(state);
  if (!targetIds.includes(actorId)) {
    return state;
  }

  const grants = spellGrantedActions(state.combatants.get(actorId));
  return {
    ...state,
    currentTurnResources: turnResourcesWithGrantedActions(
      state.currentTurnResources,
      grants.filter((grant) =>
        grants.every(
          (other) =>
            other === grant ||
            !sameSpellCombiningKey(
              other.spellCombiningKey,
              grant.spellCombiningKey,
            ),
        ),
      ),
    ),
  };
}

const equallyPotent = (): number => 0;

function spellGrantedActions(
  creature: BattleCreatureState | undefined,
): readonly SpellGrantedActionResourceEffect[] {
  return creature?.activeEffects.filter(isSpellGrantedActionResource) ?? [];
}

function turnResourcesWithGrantedActions(
  resources: BattleTurnResources,
  grants: readonly SpellGrantedActionResourceEffect[],
): BattleTurnResources {
  return grants.reduce((nextResources, effect) => {
    const granted = grantSpellEffectActionResource(
      nextResources,
      spellActiveEffectExecutionRef(effect),
      effect.restriction,
    );
    return Result.isFailure(granted) ? nextResources : granted.success;
  }, resources);
}

/**
 * The battle once these effects on the current actor have ended: an action one
 * of them added to this turn, if not taken yet, goes with it, unless another
 * casting of the same spell still adds one.
 */
export function battleStateWithoutCurrentActorSpellGrantedActionResourcesForEffects(
  state: BattleState,
  endedEffects: readonly BattleActiveEffect[],
): BattleState {
  const { currentTurnResources: resources } = state;
  const endedGrants = endedEffects
    .filter(isSpellGrantedActionResource)
    .filter((grant) =>
      resources.actionResources.some((resource) =>
        spellEffectActionResourceMatchesEffect(resource, grant),
      ),
    );
  if (endedGrants.length === 0) return state;

  const stillGranted = combinedSpellEffects(
    spellGrantedActions(state.combatants.get(currentActorId(state))),
    equallyPotent,
  ).filter((grant) =>
    endedGrants.some((ended) =>
      sameSpellCombiningKey(ended.spellCombiningKey, grant.spellCombiningKey),
    ),
  );
  return {
    ...state,
    currentTurnResources: turnResourcesWithGrantedActions(
      {
        ...resources,
        actionResources: resources.actionResources.filter(
          (resource) =>
            !endedGrants.some((grant) =>
              spellEffectActionResourceMatchesEffect(resource, grant),
            ),
        ),
      },
      stillGranted,
    ),
  };
}

function isSpellGrantedActionResource(
  effect: BattleActiveEffect,
): effect is SpellGrantedActionResourceEffect {
  return effect.kind === "spellGrantedActionResource";
}

function spellEffectActionResourceMatchesEffect(
  resource: RuntimeActionResource,
  effect: SpellGrantedActionResourceEffect,
): boolean {
  return (
    resource.source === "spellEffect" &&
    resource.sourceEffectRef === spellActiveEffectExecutionRef(effect)
  );
}
