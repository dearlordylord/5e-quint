// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-save-protected-creatures
// KERNEL-COVERAGE: runtime-owner BATTLE.PERCEPTION.OBSERVER_SIGHT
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
import {
  magicalEffectTargetsInterdictionMessage,
  SPELL_MAGICAL_EFFECT_SOURCE,
} from "./magic-suppression-magical-effect-interdiction.ts";
import type {
  BattleObserverSenses,
  ObserverSightSpatialFacts,
} from "./observer-sight.ts";
import { spellInvocationEffectiveSpellLevel } from "./spells-effective-level.ts";
import { combatantIdsReachableBy } from "./enclosing-barrier.ts";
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
  return combatantIdsReachableBy(state, actorId).filter(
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
 * the table places them (ASSUMPTIONS.md A106).
 */
function creaturesTheCasterCouldSee(
  state: BattleState,
  actorId: CombatantId,
  battleObserverSenses: BattleObserverSenses | undefined,
): readonly CombatantId[] {
  return creaturesTheSpellCanAffect(state, actorId).filter(
    (targetId) =>
      creatureChoiceSight({
        state,
        observerId: actorId,
        targetId,
        battleObserverSenses,
      }).tag !== "cannotSee",
  );
}

/**
 * The caster chooses none or up to the feature's count of the other creatures
 * it could see; the table's sight facts settle the rest. An area's save outcome
 * later names which ones the spell affects. A spell with a single target
 * affects only that creature, so it is the only choice. With nobody to choose
 * there is no question.
 */
export function spellSaveProtectedCreaturesHole(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation;
  readonly protection: SpellSaveProtectedCreaturesForCast;
  /** Undefined where the battle's own record of the senses is read. */
  readonly battleObserverSenses: BattleObserverSenses | undefined;
  readonly affects:
    | { readonly kind: "area" }
    | {
        readonly kind: "singleTarget";
        readonly targetId: CombatantId | undefined;
      };
}): BattleSpellTargetListHole | null {
  const {
    state,
    actorId,
    invocation,
    protection,
    battleObserverSenses,
    affects,
  } = input;
  const choices = creaturesTheCasterCouldSee(
    state,
    actorId,
    battleObserverSenses,
  ).filter((id) => affects.kind === "area" || id === affects.targetId);
  if (choices.length === 0) return null;
  return {
    kind: "spellTargetList",
    holeId: spellSaveProtectedCreaturesHoleId(invocation),
    holeInstanceKey: holeInstanceKey(
      `battle:spell:save-protected-creatures:${invocation.procedure}`,
    ),
    label: "Creatures the caster protects from the spell's save",
    sourceProcedureRef: invocation.sourceProcedureRef,
    minTargets: 0,
    maxTargets:
      affects.kind === "area" ? protection.maxCreatures : choices.length,
    spatialTargeting: { kind: "individualTargets" },
    choices,
    requiresTableSpatialFact: true,
    targetSightRequest: targetSightRequest({
      kind: "actorSeesTarget",
      state,
      actorId,
      targetIds: choices,
      battleObserverSenses,
    }),
  };
}

/** This question's facts are a spellTarget entry's own fields. */
const SIGHT_FACTS_MISSING =
  "Whether the caster sees it depends on a special sense: supply distanceFeet and targetSightFacts on its spellTarget entry.";

/** Why the table's sight facts rule out a chosen creature, or null. */
export function protectedCreaturesSightIssue(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly targetIds: readonly CombatantId[];
  readonly spatialFacts: readonly BattleTargetSpatialFact[] | undefined;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): string | null {
  const { state, actorId, targetIds, battleObserverSenses } = input;
  for (const targetId of targetIds) {
    const sightFacts = protectedCreatureSightFacts(
      input.spatialFacts ?? [],
      actorId,
      targetId,
    );
    if (typeof sightFacts === "string") return `${targetId}: ${sightFacts}`;
    const issue = creatureChoiceSightIssue({
      state,
      observerId: actorId,
      targetId,
      battleObserverSenses,
      sightFacts,
    });
    if (issue !== null) {
      return `${targetId}: ${
        issue === "factsMissing"
          ? SIGHT_FACTS_MISSING
          : targetSightIssueMessage(issue)
      }`;
    }
  }
  return null;
}

/** The caster's sight of the creature, as the table's spellTarget fact gives it. */
function protectedCreatureSightFacts(
  spatialFacts: readonly BattleTargetSpatialFact[],
  casterId: CombatantId,
  targetId: CombatantId,
): ObserverSightSpatialFacts | string | undefined {
  const fact = spatialFacts.find(
    (candidate) =>
      candidate.kind === "spellTarget" &&
      candidate.casterId === casterId &&
      candidate.targetId === targetId,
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
