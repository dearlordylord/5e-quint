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
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import { spellSaveProtectedCreatures } from "../character-execution-queries.ts";
import type { CombatantId } from "../identity.ts";
import { combatantIdsOnBattlefield } from "./away-from-battlefield.ts";
import {
  magicalEffectTargetsInterdictionMessage,
  SPELL_MAGICAL_EFFECT_SOURCE,
} from "./magic-suppression-magical-effect-interdiction.ts";
import type { ObserverSightSpatialFacts } from "./observer-sight.ts";
import { spellInvocationEffectiveSpellLevel } from "./spells-effective-level.ts";
import {
  creatureChoiceSight,
  creatureChoiceSightIssue,
  targetSightIssueMessage,
  targetSightRequest,
} from "./visible-creature-choice.ts";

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
 * The other creatures the spell can affect that the caster could see, before
 * the table places them (ASSUMPTIONS.md A106). The senses are those the battle
 * state records, so discovery and resolution offer the same creatures.
 */
function creaturesTheCasterCouldSee(
  state: BattleState,
  actorId: CombatantId,
): readonly CombatantId[] {
  return creaturesTheSpellCanAffect(state, actorId).filter(
    (targetId) =>
      creatureChoiceSight({
        state,
        observerId: actorId,
        targetId,
        battleObserverSenses: undefined,
      }).tag !== "cannotSee",
  );
}

/**
 * The caster chooses none or up to the feature's count of the other creatures
 * it could see; the table's sight facts settle the rest. The save outcome
 * later names which ones the spell affects.
 */
export function spellSaveProtectedCreaturesHole(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
  protection: SpellSaveProtectedCreaturesForCast,
): BattleSpellTargetListHole {
  const choices = creaturesTheCasterCouldSee(state, actorId);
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
    choices,
    requiresTableSpatialFact: true,
    targetSightRequest: targetSightRequest({
      kind: "actorSeesTarget",
      state,
      actorId,
      targetIds: choices,
      battleObserverSenses: undefined,
    }),
  };
}

/** Why the table's sight facts rule out a chosen creature, or null. */
export function protectedCreaturesSightIssue(
  state: BattleState,
  actorId: CombatantId,
  targetIds: readonly CombatantId[],
  spatialFacts: readonly BattleTargetSpatialFact[] = [],
): string | null {
  for (const targetId of targetIds) {
    const sightFacts = protectedCreatureSightFacts(spatialFacts, targetId);
    if (typeof sightFacts === "string") return `${targetId}: ${sightFacts}`;
    const issue = creatureChoiceSightIssue({
      state,
      observerId: actorId,
      targetId,
      battleObserverSenses: undefined,
      sightFacts,
    });
    if (issue !== null) {
      return `${targetId}: ${targetSightIssueMessage(issue)}`;
    }
  }
  return null;
}

/** The caster's sight of the creature, as the table's spellTarget fact gives it. */
function protectedCreatureSightFacts(
  spatialFacts: readonly BattleTargetSpatialFact[],
  targetId: CombatantId,
): ObserverSightSpatialFacts | string | undefined {
  const fact = spatialFacts.find(
    (candidate) =>
      candidate.kind === "spellTarget" && candidate.targetId === targetId,
  );
  if (fact?.kind !== "spellTarget" || fact.targetSightFacts === undefined) {
    return undefined;
  }
  if (fact.distanceFeet === undefined) {
    return "sight facts for a protected creature need its distanceFeet.";
  }
  return {
    distanceFeet: fact.distanceFeet,
    cover: fact.cover ?? "none",
    ...fact.targetSightFacts,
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
