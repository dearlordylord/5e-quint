import type { BattleObserverSenses } from "./observer-sight.ts";
import { characterSpellProcedure } from "../character-execution-queries.ts";
import type {
  BattleHole,
  BattleReadiedSpell,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { movementHoleHasRemainingBudget } from "./movement-speed.ts";
import { isReadiedSpellInvocation } from "./spells-discovery.ts";
import {
  spellDamageTypeChoiceHole,
  spellObjectTargetHole,
  spellTargetAllocationHole,
  spellTargetHole,
} from "./spells-holes-fills.ts";
import { readiedMovementHole } from "./movement-holes.ts";
import { savingThrowOpeningHoles } from "./saving-throw-metamagic-holes.ts";

/** The held spell, while its caster still has it and it can be released. */
export function heldReadiedSpellInvocation(
  state: BattleState,
  casterId: CombatantId,
  { procedureRef }: Pick<BattleReadiedSpell, "procedureRef">,
) {
  const caster = state.combatants.get(casterId);
  if (caster?.origin.kind !== "character") return undefined;
  const invocation = characterSpellProcedure(
    caster.origin.execution,
    procedureRef,
    caster,
  );
  return invocation !== undefined && isReadiedSpellInvocation(invocation)
    ? invocation
    : undefined;
}

export function readiedSpellInitialHoles(
  state: BattleState,
  casterId: CombatantId,
  readied: BattleReadiedSpell,
): readonly BattleHole[] {
  const invocation = heldReadiedSpellInvocation(state, casterId, readied);
  if (invocation === undefined) return [];
  if (invocation.procedure === "saveGatedDamage") {
    return invocation.targeting.kind === "singleCombatant"
      ? [spellTargetHole(state, casterId, invocation)]
      : savingThrowOpeningHoles(state, casterId, invocation);
  }
  if (invocation.procedure === "repeatedDamageAllocation") {
    return [spellTargetAllocationHole(state, casterId, invocation)];
  }
  if (invocation.procedure === "chainedSpellAttackDamage") {
    return [spellDamageTypeChoiceHole(invocation)];
  }
  if (
    invocation.procedure === "spellAttackDamage" &&
    invocation.targeting.kind === "singleCreatureOrObject"
  ) {
    return [
      spellTargetHole(state, casterId, invocation),
      spellObjectTargetHole(casterId, invocation),
    ];
  }
  return [spellTargetHole(state, casterId, invocation)];
}

export function readiedMovementInitialHoles(
  state: BattleState,
  actorId: CombatantId,
  battleObserverSenses: BattleObserverSenses | undefined,
): readonly BattleHole[] {
  const hole = readiedMovementHole(state, actorId, battleObserverSenses);
  return movementHoleHasRemainingBudget(hole) ? [hole] : [];
}
