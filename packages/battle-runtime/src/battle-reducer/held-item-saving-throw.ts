// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.HELD_CHARGE_SAVING_THROW
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.held-charge-saving-throw
// The save a held item's activation makes one visible creature take, and the
// condition a failed one gives. RAW (SRD 5.2.1, magic-items.md, "Wand of
// Paralysis"): "a creature you can see within 60 feet of yourself. The target
// must succeed on a DC 15 Constitution saving throw or have the Paralyzed
// condition for 1 minute. At the end of each of the target's turns, it repeats
// the save, ending the effect on itself on a success."
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { difficultyClass, movementFeet } from "@dnd/shared/types";
import { Result } from "effect";
import { battleCreatureWithActiveEffects } from "../active-effect/condition-ledger.ts";
import type {
  BattleFill,
  BattleState,
  BattleUnitFeatureSavingThrowOutcomeHole,
} from "../battle-state-execution.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";
import type { HeldItemSavingThrowOutcome } from "../held-item-activation-outcome.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import { zeroHpLifecycleIsTerminal } from "../zero-hp-lifecycle.ts";
import {
  extendSavingThrowOngoingFeatures,
  ongoingFeatureEnemyRelationshipDecisionRequired,
} from "./attack-roll.ts";
import { combatantsOnBattlefield } from "./away-from-battlefield.ts";
import { savingThrowOutcomesThatStand } from "./d20-test-rolls-that-stand.ts";
import { breakConcentrationIfCombatantIsIncapacitated } from "./damage-apply.ts";
import {
  featureTargetEvidenceIssue,
  featureTargetFacts,
} from "./feature-target-evidence.ts";
import {
  MAGIC_ITEM_MAGICAL_EFFECT_SOURCE,
  magicalEffectTargetsInterdictedByMagicSuppressionEmanation,
} from "./magic-suppression-magical-effect-interdiction.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import { parseSavingThrowRelationshipFacts } from "./roll-trigger-relationship-facts.ts";
import { conditionApplicationPreventedByConditionImmunity } from "./spell-condition-effects-helpers.ts";
import { unitFeatureSavingThrowProjection } from "./unit-feature-saving-throw.ts";
import {
  creatureChoiceSight,
  targetSightRequest,
} from "./visible-creature-choice.ts";

/** An activation's save, by the creature holding the item. */
export type HeldItemSavingThrow = {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  /** The item in hand, as the source of the condition. */
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly outcome: HeldItemSavingThrowOutcome;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
};

type HeldItemSavingThrowHole = Extract<
  BattleUnitFeatureSavingThrowOutcomeHole,
  { readonly targetSpatialFactRequest: object }
>;

type SavingThrowFill = Extract<
  BattleFill,
  { readonly kind: "savingThrowOutcome" }
>;

/** The creatures the holder could see, before the table places them. */
function heldItemSavingThrowTargetIds({
  state,
  actorId,
  battleObserverSenses,
}: HeldItemSavingThrow): readonly CombatantId[] {
  return combatantsOnBattlefield(state).flatMap((target) => {
    const { combatantId: targetId } = target;
    return !zeroHpLifecycleIsTerminal(target) &&
      creatureChoiceSight({
        state,
        observerId: actorId,
        targetId,
        battleObserverSenses,
      }).tag !== "cannotSee" &&
      !magicalEffectTargetsInterdictedByMagicSuppressionEmanation({
        state,
        source: MAGIC_ITEM_MAGICAL_EFFECT_SOURCE,
        targetIds: [targetId],
      })
      ? [targetId]
      : [];
  });
}

/** The choice of the creature with its save, or undefined if there is none. */
export function heldItemSavingThrowHole(
  input: HeldItemSavingThrow,
  key: string,
): HeldItemSavingThrowHole | undefined {
  const { state, actorId, sourceProcedureRef, outcome } = input;
  const { ability, dc, onFail, target } = outcome;
  const targetIds = heldItemSavingThrowTargetIds(input);
  if (targetIds.length === 0) return undefined;
  return {
    kind: "savingThrowOutcome",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `Held item ${ability.toUpperCase()} Saving Throw against ${onFail.condition}`,
    targetSpatialFactRequest: {
      kind: "unitFeatureVisibleTargetWithinRange",
      actorId,
      sourceProcedureRef,
      rangeFeet: movementFeet(target.rangeFeet),
    },
    targetSightRequest: targetSightRequest({
      kind: "actorSeesTarget",
      state,
      actorId,
      targetIds,
      battleObserverSenses: input.battleObserverSenses,
    }),
    ...unitFeatureSavingThrowProjection({
      state,
      actorId,
      targetIds,
      ability,
      dc: { kind: "fixed", dc: difficultyClass(dc.dc) },
      against: MAGIC_ITEM_MAGICAL_EFFECT_SOURCE,
      avoidsConditions: [onFail.condition],
    }),
  };
}

/**
 * What the save does to the battle once the activation is paid for, or why the
 * fill doesn't answer the hole.
 */
export function heldItemSavingThrowEffect(
  input: HeldItemSavingThrow,
  hole: HeldItemSavingThrowHole,
  fill: BattleFill,
): Result.Result<(paid: BattleState) => BattleState, string> {
  if (fill.kind !== "savingThrowOutcome" || fill.holeId !== hole.holeId)
    return Result.fail(
      "The saving throw does not answer this held item activation.",
    );
  const { state, actorId, battleObserverSenses } = input;
  const save = saveOfOneListedCreature(hole, fill);
  if (save === undefined)
    return Result.fail(
      "The held item targets one of the creatures its hole lists.",
    );
  const { targetId, succeeded } = save;
  const evidenceIssue = featureTargetEvidenceIssue({
    state,
    spatialFacts: fill.spatialFacts,
    request: hole.targetSpatialFactRequest,
    targetId,
    battleObserverSenses,
  });
  if (evidenceIssue !== null) return Result.fail(evidenceIssue);
  if (statesTotalCover(hole, fill, targetId))
    return Result.fail("The sightFacts put the target behind Total Cover.");
  const relationshipFacts = parseSavingThrowRelationshipFacts(
    fill.relationshipFacts ?? [],
    actorId,
    [targetId],
    ongoingFeatureEnemyRelationshipDecisionRequired(
      state,
      actorId,
      "enemySavingThrow",
    ),
  );
  if (relationshipFacts === null)
    return Result.fail(
      "Relationship facts must answer the saving throw's request.",
    );
  return Result.succeed((paid) => {
    const afterSave = extendSavingThrowOngoingFeatures(
      paid,
      actorId,
      [targetId],
      relationshipFacts,
    );
    return succeeded
      ? afterSave
      : stateWithFailedSaveCondition(input, afterSave, targetId);
  });
}

/** The one save the fill gives, if it is for a creature the hole lists. */
function saveOfOneListedCreature(
  hole: HeldItemSavingThrowHole,
  fill: SavingThrowFill,
) {
  const { outcomes } = savingThrowOutcomesThatStand(fill.value);
  return outcomes.length === 1
    ? outcomes.find(({ targetId }) => hole.targetIds.includes(targetId))
    : undefined;
}

/** Whether the holder sees the creature through something it can't target past. */
function statesTotalCover(
  hole: HeldItemSavingThrowHole,
  { spatialFacts = [] }: SavingThrowFill,
  targetId: CombatantId,
): boolean {
  return featureTargetFacts(
    spatialFacts,
    hole.targetSpatialFactRequest,
    targetId,
  ).some(
    (fact) =>
      fact.kind === "unitFeatureVisibleTargetWithinRange" &&
      fact.sightFacts?.cover === "total",
  );
}

/** Another failed save against the same item replaces its earlier condition. */
function stateWithFailedSaveCondition(
  { actorId, sourceProcedureRef, outcome }: HeldItemSavingThrow,
  state: BattleState,
  targetId: CombatantId,
): BattleState {
  const { ability, dc, onFail, durationTicks } = outcome;
  const target = state.combatants.get(targetId);
  if (
    target === undefined ||
    conditionApplicationPreventedByConditionImmunity(
      state,
      target,
      onFail.condition,
    )
  )
    return state;
  const { owner, effect } = allocateBattleEffectOccurrenceForCreature({
    owner: target,
    effect: {
      kind: "condition",
      magical: true,
      conditions: [onFail.condition],
      end: {
        kind: "endTurnSave",
        save: { ability, dc: { kind: "fixed", dc: difficultyClass(dc.dc) } },
        heightenedSpellTargetDisadvantage: null,
        damageSave: null,
      },
      turnStartDamage: null,
      turnRestriction: null,
      speed: null,
      sourceCombatantId: actorId,
      sourceProcedureRef,
      outlivesSource: true,
      expiresAt: { kind: "duration", durationTicks },
    },
  });
  return breakConcentrationIfCombatantIsIncapacitated(
    {
      ...state,
      combatants: new Map(state.combatants).set(
        targetId,
        battleCreatureWithActiveEffects(owner, [
          ...owner.activeEffects.filter(
            (earlier) =>
              !(
                earlier.kind === "condition" &&
                earlier.sourceCombatantId === actorId &&
                earlier.sourceProcedureRef === sourceProcedureRef
              ),
          ),
          effect,
        ]),
      ),
    },
    targetId,
  );
}
