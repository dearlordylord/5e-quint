// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-save-protected-creatures
// RAW: .references/srd-5.2.1/classes.md "Sculpt Spells": "When you cast an
// Evocation spell that affects other creatures that you can see, you can
// choose a number of them equal to 1 plus the spell's level. The chosen
// creatures automatically succeed on their saving throws against the spell,
// and they take no damage if they would normally take half damage on a
// successful save." The spell's level is the level it is cast at
// (ASSUMPTIONS.md A164).
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";

import type {
  BattleCreatureState,
  BattleExecutableSpellInvocation,
  BattleHoleId,
  BattleSpellTargetListHole,
  BattleState,
} from "../battle-state-execution.ts";
import { spellSaveProtectedCreatures } from "../character-execution-queries.ts";
import type { CombatantId } from "../identity.ts";
import { combatantIdsOnBattlefield } from "./away-from-battlefield.ts";
import {
  magicalEffectTargetsInterdictionMessage,
  SPELL_MAGICAL_EFFECT_SOURCE,
} from "./magic-suppression-magical-effect-interdiction.ts";
import { spellInvocationEffectiveSpellLevel } from "./spells-effective-level.ts";

/** A caster feature's protection for one cast, and how many it protects. */
export type SpellSaveProtectedCreaturesForCast = {
  readonly maxCreatures: number;
};

/**
 * The caster's feature that protects chosen creatures from this cast's save,
 * when one admits the spell's school; the count is 1 plus the level it is
 * cast at.
 */
export function spellSaveProtectedCreaturesForCast(
  caster: BattleCreatureState | undefined,
  invocation: BattleExecutableSpellInvocation,
): SpellSaveProtectedCreaturesForCast | null {
  if (caster?.origin.kind !== "character") return null;
  return spellSaveProtectedCreatures(caster.origin.execution).some(
    ({ spellFilter }) =>
      spellFilter.school === invocation.spellRuleFacts.school,
  )
    ? { maxCreatures: 1 + spellInvocationEffectiveSpellLevel(invocation) }
    : null;
}

export function spellSaveProtectedCreaturesHoleId(invocation: {
  readonly procedure: BattleExecutableSpellInvocation["procedure"];
}): BattleHoleId {
  return holeId(
    `battle:spell:save-protected-creatures:${invocation.procedure}`,
  );
}

/** The other creatures on the battlefield that a spell can affect. */
export function creaturesTheSpellCanAffect(
  state: BattleState,
  actorId: CombatantId,
): readonly CombatantId[] {
  return combatantIdsOnBattlefield(state).filter(
    (targetId) =>
      targetId !== actorId &&
      magicalEffectTargetsInterdictionMessage({
        state,
        source: SPELL_MAGICAL_EFFECT_SOURCE,
        targetIds: [targetId],
      }) === null,
  );
}

/**
 * The caster chooses none or up to the feature's count of the other creatures
 * the spell can affect. The table rules which of them the caster can see; the
 * save outcome later names which ones the spell affects.
 */
export function spellSaveProtectedCreaturesHole(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
  protection: SpellSaveProtectedCreaturesForCast,
): BattleSpellTargetListHole {
  return {
    kind: "spellTargetList",
    holeId: spellSaveProtectedCreaturesHoleId(invocation),
    holeInstanceKey: holeInstanceKey(
      `battle:spell:save-protected-creatures:${invocation.procedure}`,
    ),
    label: "Creatures the caster protects from the spell's save",
    sourceProcedureRef: invocation.sourceProcedureRef,
    minTargets: 0,
    maxTargets: protection.maxCreatures,
    spatialTargeting: { kind: "individualTargets" },
    choices: creaturesTheSpellCanAffect(state, actorId),
    requiresTableSpatialFact: true,
  };
}

/** Why the chosen creatures don't answer the question, or null when they do. */
export function creatureSelectionIssue(
  {
    minTargets,
    maxTargets,
    choices,
  }: Pick<BattleSpellTargetListHole, "minTargets" | "maxTargets" | "choices">,
  targetIds: readonly CombatantId[],
): string | null {
  if (
    targetIds.length >= minTargets &&
    targetIds.length <= maxTargets &&
    new Set(targetIds).size === targetIds.length &&
    targetIds.every((targetId) => choices.includes(targetId))
  ) {
    return null;
  }
  const count =
    minTargets === maxTargets
      ? `${maxTargets} creature`
      : `${minTargets} to ${maxTargets} different creatures`;
  return `Choose ${count} from: ${choices.join(", ") || "none"}.`;
}
