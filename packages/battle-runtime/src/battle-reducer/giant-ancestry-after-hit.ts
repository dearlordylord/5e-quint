// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.giant-ancestry-after-hit
//
// The Giant Ancestry benefits that act when a Goliath hits with an attack roll
// and deals damage (SRD 5.2.1 character-origins.md, Goliath). Fire's Burn and
// Frost's Chill join the hit's damage, as Sneak Attack does; Frost's Chill
// lowers the target's Speed once the damage is dealt. Hill's Tumble
// (hills-tumble.ts) comes once the damage is dealt, as Slow does. Each spends
// one of the trait's uses when it is taken (ASSUMPTIONS.md A199).
import { movementDeltaFeet } from "@dnd/shared/types";
import type {
  AttackDamageRider,
  BattleCreatureState,
  BattleState,
  CharacterBattleCreatureState,
  OfferedAttackDamageRider,
} from "../battle-state-execution.ts";
import {
  characterBattleResourceIsUseCount,
  resourceHasUsesRemaining,
  spendCharacterResourceUse,
  type CharacterBattleUseCountResourceState,
} from "../character-battle-resource-execution.ts";
import type { UnitSupportProcedureExecution } from "../character-execution-queries.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import { combatantActiveDruidWildShape } from "./druid-wild-shape-form-state.ts";

type GiantAncestryAfterHitExecution = Extract<
  UnitSupportProcedureExecution,
  { readonly kind: "giantAncestryAfterHit" }
>;

export type GiantAncestryAfterHit = {
  readonly actor: CharacterBattleCreatureState;
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly name: string;
  readonly afterHit: GiantAncestryAfterHitExecution["afterHit"];
  readonly resource: CharacterBattleUseCountResourceState;
};

const isCharacter = (
  creature: BattleCreatureState | undefined,
): creature is CharacterBattleCreatureState =>
  creature?.origin.kind === "character";

/**
 * The attacker's chosen Giant Ancestry benefit after a hit, with its uses. A
 * Wild Shape form keeps no species trait (SRD 5.2.1 classes.md, Wild Shape,
 * "Game Statistics"), so an attacker in a form has none.
 */
export function giantAncestryAfterHit(
  state: BattleState,
  attackerId: CombatantId,
): GiantAncestryAfterHit | null {
  const actor = state.combatants.get(attackerId);
  if (
    !isCharacter(actor) ||
    combatantActiveDruidWildShape(state, actor) !== null
  )
    return null;
  for (const { procedureRef, procedure } of actor.origin.execution
    .procedureBindings) {
    const binding = giantAncestryBinding(procedure);
    if (binding === null) continue;
    const resource = actor.origin.resources.find(
      (candidate) => candidate.resourcePoolRef === binding.resourcePoolRef,
    );
    /* v8 ignore start -- @preserve -- Admitted Giant Ancestry invariant: its binding spends the trait's use-count pool, which the character's resources hold. */
    if (
      resource === undefined ||
      !characterBattleResourceIsUseCount(resource)
    ) {
      return null;
    }
    /* v8 ignore stop -- @preserve */
    return {
      actor,
      procedureRef,
      name: binding.execution.name,
      afterHit: binding.execution.afterHit,
      resource,
    };
  }
  return null;
}

type Procedure =
  CharacterBattleCreatureState["origin"]["execution"]["procedureBindings"][number]["procedure"];

/** A Giant Ancestry binding after a hit, which spends a use-count pool. */
function giantAncestryBinding(procedure: Procedure): {
  readonly execution: GiantAncestryAfterHitExecution;
  readonly resourcePoolRef: CharacterBattleUseCountResourceState["resourcePoolRef"];
} | null {
  return procedure.kind === "unitSupportProfile" &&
    typeof procedure.execution === "object" &&
    procedure.execution.kind === "giantAncestryAfterHit" &&
    procedure.source.kind === "resourcePool"
    ? {
        execution: procedure.execution,
        resourcePoolRef: procedure.source.resourcePoolRef,
      }
    : null;
}

/**
 * Fire's Burn's or Frost's Chill's damage, offered at a hit while a use
 * remains: "you can also deal 1d10 Fire damage to that target".
 */
export function giantAncestryDamageRiders(
  state: BattleState,
  attackerId: CombatantId,
): readonly OfferedAttackDamageRider[] {
  const benefit = giantAncestryAfterHit(state, attackerId);
  if (
    benefit === null ||
    benefit.afterHit.kind !== "extraDamage" ||
    !resourceHasUsesRemaining(benefit.resource)
  ) {
    return [];
  }
  const { damage, speedReductionFeet } = benefit.afterHit;
  const slows =
    speedReductionFeet === 0
      ? ""
      : `, and the target's Speed ${speedReductionFeet} feet lower until the start of your next turn`;
  return [
    {
      attackerId,
      procedureRef: benefit.procedureRef,
      optional: true,
      damage,
      useLabel: `${benefit.name}: ${damage.dice}d${damage.dieSize} ${capitalized(damage.damageType)} damage with this hit's damage roll${slows}`,
    },
  ];
}

function capitalized(word: string): string {
  return `${word.charAt(0).toUpperCase()}${word.slice(1)}`;
}

/** The battle once the uses of the Giant Ancestry damage the hit took are spent. */
export function stateWithGiantAncestryDamageUsesSpent(
  state: BattleState,
  riders: readonly AttackDamageRider[],
): BattleState {
  return riders.reduce((current, rider) => {
    const benefit = giantAncestryAfterHit(current, rider.attackerId);
    return benefit?.procedureRef === rider.procedureRef
      ? stateWithUseSpent(current, benefit)
      : current;
  }, state);
}

/**
 * Frost's Chill's Speed reduction, once the hit that took its damage has dealt
 * damage: "reduce its Speed by 10 feet until the start of your next turn". Two
 * reductions from it don't add up.
 */
export function stateAfterFrostsChill(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly riders: readonly AttackDamageRider[];
  readonly damageAmount: number;
}): BattleState {
  const benefit = giantAncestryAfterHit(input.state, input.attackerId);
  const target = input.state.combatants.get(input.targetId);
  if (
    benefit === null ||
    benefit.afterHit.kind !== "extraDamage" ||
    benefit.afterHit.speedReductionFeet === 0 ||
    target === undefined ||
    input.damageAmount <= 0 ||
    !input.riders.some((rider) => rider.procedureRef === benefit.procedureRef)
  ) {
    return input.state;
  }
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: target,
    effect: {
      kind: "speedModifier",
      sourceProcedureRef: benefit.procedureRef,
      sourceCombatantId: input.attackerId,
      change: {
        kind: "delta",
        deltaFeet: movementDeltaFeet(-benefit.afterHit.speedReductionFeet),
      },
      overlap: { kind: "reductionCap", feature: "frostsChill" },
      expiresAt: { kind: "startOfTurn", combatantId: input.attackerId },
    },
  });
  return {
    ...input.state,
    combatants: new Map(input.state.combatants).set(input.targetId, {
      ...allocation.owner,
      activeEffects: [...allocation.owner.activeEffects, allocation.effect],
    }),
  };
}

export function stateWithUseSpent(
  state: BattleState,
  benefit: GiantAncestryAfterHit,
): BattleState {
  const actor = state.combatants.get(benefit.actor.combatantId);
  if (!isCharacter(actor)) return state;
  return {
    ...state,
    combatants: new Map(state.combatants).set(actor.combatantId, {
      ...actor,
      origin: {
        ...actor.origin,
        resources: actor.origin.resources.map((candidate) =>
          candidate.resourcePoolRef === benefit.resource.resourcePoolRef &&
          resourceHasUsesRemaining(candidate)
            ? spendCharacterResourceUse(candidate)
            : candidate,
        ),
      },
    }),
  };
}
