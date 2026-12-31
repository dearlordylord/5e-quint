import { spellTargetRefusal } from "./spells-targeting.ts";
import { spendConfiguredSpellCastResources } from "./spell-active-effect-resolution.ts";
import type { CharacterBattleMetamagicOptionFact } from "../character-battle-resource-execution.ts";
import { spellAttackRollHits } from "./spell-attack-roll-hits.ts";
import {
  spellDamageApplication,
  spellDamageTypes,
} from "./spells-damage-fills.ts";
import { spellCurseDamageRiders } from "./spell-curse-damage.ts";
import {
  SINGLE_ATTACK_KEY,
  spellHitTargetDamageRiders,
} from "./spell-emanation-target-damage.ts";
import { prepareAttackRollInput } from "./attack-roll-admission.ts";
import { spellCastingTimeResourceForSpellCast } from "./spells-resolve-resources.ts";
import { ATTACK_ROLL_HOLE_ID } from "./battle-runtime-protocol.ts";
// Held-light, rider, ready, and release spell resolution extracted from spells-resolve.ts.
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spell-created-held-object spell.invocation-glyph-stored-summon-object-placement
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ray-of-enfeeblement-damage-penalty
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.d20-test-natural-one-reroll
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-dancing-lights-movable-dim-light
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DANCING_LIGHTS_EMITTER_LIFECYCLE

import {
  nonEmptyArrayProperty,
  optionalProperty,
} from "../optional-property.ts";
import {
  spendAction,
  spendActivationResource,
} from "@dnd/shared-algebras/action-economy-algebra";
import { attackRollResultIsValid } from "@dnd/shared-algebras/attack-roll-algebra";
import { Result, Match } from "effect";
import {
  type ActionSpellBattleResolutionInput,
  type BattleActiveEffect,
  type BattleResolutionInputForSubject,
  type BattleResolutionResult,
  type BattleMovableLightPlacementValue,
  type BattleShovePushOutcome,
  type BattleState,
  type BattleCreatureState,
  type BattleExecutableSpellInvocation,
  type BonusActionSpellBattleResolutionInput,
  type SpellTargetDamageRider,
} from "../battle-state-execution.ts";
import {
  attackRollIsCriticalHit,
  spellAttackRollHitIsCritical,
} from "./attack-resolution.ts";
import { spellAttackDuplicateHit } from "./spell-attack-duplicates.ts";
import { openSpellAttackHitWindow } from "./spell-attack-hit-window.ts";
import { maybeOpenSpellCastInterruptWindow } from "./interrupt-execution.ts";
import {
  goesOffAsReaction,
  spellReplayContinuation,
} from "./spell-reaction-continuation.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { spellAttackRerollUnsupportedIssue } from "./spell-reroll-issues.ts";
import {
  spellAttackDamageRollAbilityModifierOptions,
  spellAttackDamageWithRollOptionsWithoutReroll,
} from "./spell-attack-damage-roll-options.ts";
import {
  type BattleSpellDamageRollAbilityModifierOption,
  withSpellDamageRollAbilityModifierOptions,
} from "./spell-damage-roll-ability-modifier.ts";
import {
  spellAttackRiderDamageRollAbilityModifierOptions,
  spellOwnDamageGroupCount,
  spellTargetDamageRidersWithAbilityModifiers,
  stateWithSpellAttackRiderDamageRollAbilityModifierUses,
  withSpellAttackRiderDamageRollAbilityModifierOptions,
} from "./spell-attack-rider-damage-roll-ability-modifier.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import { battleMovableLightId, type CombatantId } from "../identity.ts";
import {
  damageDispositionFillFor,
  damageDispositionFillsValidation,
  damageDispositionForTarget,
  zeroHitPointReplacementDispositionHole,
} from "./attack-damage-apply.ts";
import {
  attackRollModeStands,
  attackRollRerollMode,
  consumeHelpAttackForAttackRoll,
  recordAttackRollOngoingFeatures,
  requiredSpellAttackRollMode,
} from "./attack-roll.ts";
import { armorClassAgainstAttack } from "./armor-class-collector.ts";
import {
  applyMovableLightSpellEffect,
  applySpatialMeleeSpellAttackProxyEffect,
  movableLightFromEffect,
  repositionMovableLightSpellEffect,
  type MovableLightCastPlan,
  type MovableLightRepositionPlan,
} from "./spells-active-effects.ts";
import {
  breakBattleConcentration,
  concentrationSavingThrowHole,
  damageLifecycleConcentrationSavingThrowFillCheck,
  damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck,
  fillsMatchingHoleIds,
  damageLifecycleConcentrationSavingThrowHoles,
} from "./damage-apply.ts";
import { saveGatedConditionDamageOccurrenceKeyForHole } from "./staged-condition-repeat-save.ts";
import { resolveSpellDamageApplication } from "./damage-relationship-decisions.ts";
import {
  damageRollAdjustmentRefusal,
  applyAvailableSourceDamageRollPenalty,
  damageAmountByTypeAfterTargetAdjustments,
  sourceDamageRollPenaltyRollHoleForDamageRoll,
  sourceDamageRollPenaltyRollForDamageRoll,
  unexpectedSourceDamageRollPenaltyRoll,
  spellDamageReductionRollCheck,
} from "./damage-helpers.ts";
import {
  spellAttackRollAfterRollDecisions,
  attackRollHoleAskedAfterRoll,
  battleStateAfterAttackRollAfterRollUses,
} from "./attack-roll-after-roll-decisions.ts";
import { attackRollAfterAcceptedReductions } from "./reaction-lowered-rolls.ts";
import { attackRollThatStands } from "./d20-test-rolls-that-stand.ts";
import { revealHidden } from "./hole-helpers.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import { resolveAnyAttackHitUsesForSubject } from "./attack-hit-uses.ts";
import {
  cantripHitPushOfferFor,
  NO_PUSH,
  distanceAfterCantripPushes,
} from "./cantrip-hit-push.ts";
import { damageAmount as toDamageAmount } from "@dnd/shared/types";
import { reactionSpellTargetFactsForAfterDamage } from "./reaction-triggered-spells.ts";
import { openSpellAttackAfterDamageWindow } from "./spell-attack-after-damage-window.ts";
import { spellAttackMeleeHit } from "./melee-hit-on-creature.ts";
import { battleStateAfterTargetActionEarlyEndForActor } from "./targeting-save-interdiction.ts";
import { expendSpellSlot } from "./spell-effects.ts";
import {
  releaseSpellCreatedHeldObjectState,
  applyCreatureSpellAttackHitEffects,
  spellAttackRollHole,
  spellObjectTargetHole,
  spellDamageByTypeForTarget,
  spellDamageHole,
  type RuntimeExecutableDamageSpellProcedure,
  selectedSpellAttackDamageProcedure,
  spellTargetHole,
  spellTargetAdmission,
  storedSpellTargetCover,
  validateSpellDamageFill,
} from "./spells-holes-fills.ts";
import { markSpellSlotExpendedThisTurn } from "./spell-turn-resources.ts";
import {
  clearPendingAttackRollMissToHitReplacementSelection,
  recordAttackRollMissToHitReplacementUsed,
  selectedAttackRollMissToHitReplacement,
  attackRollHitAfterMissToHitReplacement,
} from "./statblock-attacks.ts";
import {
  isSpellAccessResource,
  spendSpellAccessResource,
} from "./spells-resolve-resources.ts";
import { resolveChainedSpellAttackDamageAct } from "./spells-resolve-chained.ts";
import { resolveStoredGlyphAttackBurstSaveDamageSpellRelease } from "./spells-resolve-attack-burst.ts";
import {
  spellCastInterruptFrame,
  spellCastMetamagicApplicationsInput,
} from "./spell-cast-interrupt-frame.ts";
import type { ReadiedSpellRuntimeLaneInvocation } from "./spell-execution-facts.ts";
import type { StoredGlyphSpellReleasePlan } from "./spell-procedure-profiles/resolution-contract.ts";

import { resolvePreparedSlotSpellRelease } from "./spells-resolve-prepared-slot.ts";
import { resolveSaveGateDamageSpellRelease } from "./spells-resolve-save-gates.ts";
import { spellFillSet, type SpellFillSet } from "./spells-resolve-fill-set.ts";
import { resolveReadiedSpellObjectTarget } from "./spells-resolve-object-target.ts";
import {
  readiedSpellTargetSelection,
  type ReadiedCreatureSpellFillSet,
} from "./spells-resolve-readied-target.ts";
import { readiedSpellAttackWard } from "./readied-spell-attack-ward.ts";
import { fillsBelongToSpellCastHoles } from "./fill-hole-protocol.ts";
import { concentrationSavingThrowFillFor } from "./spells-resolve-fill-helpers.ts";
import {
  spellMovableLightPlacementHole,
  spatialMeleeSpellAttackProxyPositionHole,
  spatialMeleeSpellAttackProxyPositionInvalidReason,
} from "./spells-targeting.ts";

type StoredGlyphAreaRelease = Extract<
  StoredGlyphSpellReleasePlan,
  { readonly kind: "ordinaryArea" }
>;
type StoredGlyphTriggeringCreatureRelease = Extract<
  StoredGlyphSpellReleasePlan,
  { readonly kind: "ordinaryTriggeringCreature" }
>;
type StoredGlyphDirectTargetReleaseInvocation = Extract<
  StoredGlyphTriggeringCreatureRelease["invocation"],
  {
    readonly procedure:
      | "attackBurstSaveDamage"
      | "spatialMeleeSpellAttackProxy";
  }
>;

export type SpellReleaseRequest =
  | {
      readonly kind: "readiedSpell";
      readonly invocation: BattleExecutableSpellInvocation<ReadiedSpellRuntimeLaneInvocation>;
    }
  | {
      readonly kind: "storedGlyphArea";
      readonly invocation: StoredGlyphAreaRelease["invocation"];
      readonly anchorId: StoredGlyphAreaRelease["anchorId"];
    }
  | {
      readonly kind: "storedGlyphTriggeringCreature";
      readonly invocation: StoredGlyphTriggeringCreatureRelease["invocation"];
      readonly targetId: StoredGlyphTriggeringCreatureRelease["targetId"];
    };

type TargetedSpellReleaseInvocation = Extract<
  RuntimeExecutableDamageSpellProcedure,
  {
    readonly procedure:
      | "attackBurstSaveDamage"
      | "spellAttackDamage"
      | "spatialMeleeSpellAttackProxy";
  }
>;

type TargetedSpellReleaseFillSet = Extract<
  SpellFillSet,
  { readonly tag: "ok" }
>;
type TargetedSpellDamageRoll = NonNullable<
  TargetedSpellReleaseFillSet["damageRoll"]
>;
type TargetedSpellSourceDamagePenaltyRoll =
  TargetedSpellReleaseFillSet["sourceDamageRollPenaltyRolls"][number];
type TargetedSpellDamageByType = ReturnType<typeof spellDamageByTypeForTarget>;
type TargetedSpellSourcePenaltyDamageByType = Extract<
  ReturnType<typeof applyAvailableSourceDamageRollPenalty>,
  { readonly tag: "ok" }
>["damageByType"];

type TargetedSpellReleaseAfterTargetInput = {
  readonly targetCover: import("@dnd/shared-algebras/cover-algebra").DirectTargetCover;
  readonly input: ActionSpellBattleResolutionInput;
  readonly invocation: TargetedSpellReleaseInvocation;
  readonly fillSet: TargetedSpellReleaseFillSet;
  readonly target: BattleCreatureState;
};

/** A released spell that makes an attack roll. */
type SpellAttackReleaseInput = TargetedSpellReleaseAfterTargetInput & {
  readonly invocation: Extract<
    TargetedSpellReleaseInvocation,
    { readonly procedure: "spellAttackDamage" | "spatialMeleeSpellAttackProxy" }
  >;
};

type NonSpiritualSpellReleaseRequest =
  | Exclude<
      SpellReleaseRequest,
      { readonly kind: "storedGlyphTriggeringCreature" }
    >
  | (Omit<
      Extract<
        SpellReleaseRequest,
        { readonly kind: "storedGlyphTriggeringCreature" }
      >,
      "invocation"
    > & {
      readonly invocation: Exclude<
        StoredGlyphTriggeringCreatureRelease["invocation"],
        {
          readonly procedure:
            | "attackBurstSaveDamage"
            | "spatialMeleeSpellAttackProxy";
        }
      >;
    });

type NonChainedSpellReleaseInvocation = Exclude<
  NonSpiritualSpellReleaseRequest["invocation"],
  { readonly procedure: "chainedSpellAttackDamage" }
>;

type ReadySpellBattleResolutionInput = ActionSpellBattleResolutionInput & {
  readonly subject: ActionSpellBattleResolutionInput["subject"] & {
    readonly mode: Extract<
      ActionSpellBattleResolutionInput["subject"]["mode"],
      { readonly tag: "ready" }
    >;
  };
};

export function resolveReleaseSpellCreatedHeldObjectCommand(
  input: BattleResolutionInputForSubject<
    Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "releaseSpellCreatedHeldObject";
      }
    >
  >,
): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.fills.length > 0) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Spell-created held object release does not accept fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const released = releaseSpellCreatedHeldObjectState({
    state: input.state,
    actorId: input.subject.actorId,
    effectRef: input.subject.effectRef,
  });
  if (released.tag === "invalid") {
    return invalidResult(input.state, "staleSubject", released.message);
  }
  return {
    tag: "resolved",
    state: released.state,
    snapshot: snapshotBattle(released.state),
  };
}

export function resolveMovableLightCastSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "movableLightManifestation";
      readonly operation: "create";
    }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
}): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (movableLightFillSetHasUnrelatedFills(input.fillSet)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Movable-light manifestation uses only a movable-light placement fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const placement = input.fillSet.movableLightPlacement?.value;
  if (placement === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      spellMovableLightPlacementHole(
        input.invocation,
        input.invocation.form,
        [],
      ),
    ]);
  }
  const placementPlan = movableLightCastPlacementPlan(
    input.actorId,
    input.invocation,
    placement,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (Result.isFailure(placementPlan)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      placementPlan.failure,
    );
  }
  /* v8 ignore stop -- @preserve */
  const spellCastReactionWindow = maybeOpenSpellCastInterruptWindow(
    input.input.state,
    spellCastInterruptFrame({
      casterId: input.actorId,
      invocation: input.invocation,
      targetIds: [],
      reactionSpellTargetFacts: input.fillSet.reactionSpellTargetFacts,
      castingResource: spellCastingTimeResourceForSpellCast({
        invocation: input.invocation,
      }),
      ...spellCastMetamagicApplicationsInput(input.metamagicApplications),
      continuation: spellReplayContinuation(input.input),
    }),
    input.input,
  );
  if (spellCastReactionWindow !== null) {
    return spellCastReactionWindow;
  }
  const resourced = spendConfiguredSpellCastResources({
    resolution: input,
    state: input.input.state,
  });
  /* v8 ignore start -- @preserve -- Defensive internal guard: dispatcher admission proves this cantrip's Magic Action, and spell-cast interrupt replay cannot spend the caster's Action before this synchronous commit. */
  if (resourced.tag === "invalid") return resourced;
  /* v8 ignore stop -- @preserve */
  const effected = applyMovableLightSpellEffect(
    resourced.state,
    input.actorId,
    input.invocation,
    placementPlan.success,
  );
  return {
    tag: "resolved",
    state: effected,
    snapshot: snapshotBattle(effected),
  };
}

export function resolveMovableLightRepositionSpellAct(input: {
  readonly input: BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "movableLightManifestation";
      readonly operation: "reposition";
    }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
}): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (movableLightFillSetHasUnrelatedFills(input.fillSet)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Movable-light manifestation uses only a movable-light placement fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const activeEffect = input.input.state.combatants
    .get(input.actorId)
    ?.activeEffects.find(
      (
        candidate,
      ): candidate is Extract<
        BattleActiveEffect,
        { readonly kind: "movableLightManifestation" }
      > =>
        candidate.kind === "movableLightManifestation" &&
        candidate.effectRef === input.invocation.activeEffectRef &&
        candidate.sourceProcedureRef ===
          input.invocation.sourceManifestationProcedureRef &&
        candidate.sourceCombatantId === input.actorId,
    );
  if (activeEffect === undefined) {
    return invalidResult(
      input.input.state,
      "staleSubject",
      "Movable-light reposition requires an active manifestation from this spell.",
    );
  }
  const placement = input.fillSet.movableLightPlacement?.value;
  if (placement === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      spellMovableLightPlacementHole(
        input.invocation,
        activeEffect.form,
        movableLightFromEffect(activeEffect).map((light) => light.lightId),
      ),
    ]);
  }
  const placementPlan = movableLightRepositionPlacementPlan(
    input.invocation,
    activeEffect,
    placement,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (Result.isFailure(placementPlan)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      placementPlan.failure,
    );
  }
  /* v8 ignore stop -- @preserve */
  const effected = repositionMovableLightSpellEffect(
    input.input.state,
    input.actorId,
    placementPlan.success,
  );
  const spent = spendActivationResource(effected.currentTurnResources, {
    kind: "bonusAction",
  });
  /* v8 ignore start -- @preserve -- Defensive internal guard: dispatcher admission proves the Bonus Action is available, and the preceding synchronous light reposition does not spend turn resources. */
  if (Result.isFailure(spent)) {
    return invalidResult(
      input.input.state,
      "staleSubject",
      "Bonus Action spell is no longer available for the current actor.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const state = {
    ...effected,
    currentTurnResources: spent.success,
  };
  return {
    tag: "resolved",
    state,
    snapshot: snapshotBattle(state),
  };
}

function movableLightCastPlacementPlan(
  actorId: CombatantId,
  invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "movableLightManifestation";
      readonly operation: "create";
    }
  >,
  placement: BattleMovableLightPlacementValue,
): Result.Result<MovableLightCastPlan, string> {
  if (placement.mode !== "cast" || placement.form !== invocation.form) {
    return Result.fail(
      "Movable-light placement does not match the selected form.",
    );
  }
  if (placement.form === "combinedMediumForm") {
    return placement.light.distanceFromCasterFeet > invocation.rangeFeet
      ? Result.fail("Movable-light placement must be within spell range.")
      : Result.succeed({
          form: "combinedMediumForm",
          light: {
            lightId: battleMovableLightId(
              `${actorId}:${invocation.sourceProcedureRef}:combinedMediumForm:1`,
            ),
            positionId: placement.light.positionId,
          },
        });
  }
  const placements = oneToFourFromArray(placement.lights);
  if (placements === null) {
    return Result.fail(
      "Movable-light separate form requires one to four lights.",
    );
  }
  const placementError = movableLightSeparatePlacementError(
    placements,
    invocation.rangeFeet,
    invocation.spacingFeet,
  );
  if (placementError !== null) {
    return Result.fail(placementError);
  }
  return Result.succeed({
    form: "separateLights",
    lights: mapOneToFour(placements, (light, index) => ({
      lightId: battleMovableLightId(
        `${actorId}:${invocation.sourceProcedureRef}:separateLights:${index + 1}`,
      ),
      positionId: light.positionId,
    })),
  });
}

function movableLightRepositionPlacementPlan(
  invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "movableLightManifestation";
      readonly operation: "reposition";
    }
  >,
  effect: Extract<
    BattleActiveEffect,
    { readonly kind: "movableLightManifestation" }
  >,
  placement: BattleMovableLightPlacementValue,
): Result.Result<MovableLightRepositionPlan, string> {
  if (placement.mode !== "reposition") {
    return Result.fail("Movable-light movement requires reposition placement.");
  }
  if (placement.form !== effect.form) {
    return Result.fail(
      "Movable-light movement form does not match the active manifestation.",
    );
  }
  const placements =
    placement.form === "combinedMediumForm"
      ? [placement.light]
      : placement.lights;
  if (
    placements.some(
      (candidate) => candidate.moveDistanceFeet > invocation.maxMoveFeet,
    )
  ) {
    return Result.fail("Movable-light reposition exceeds its movement limit.");
  }
  const currentMovableLightIds = movableLightFromEffect(effect).map(
    (movableLight) => movableLight.lightId,
  );
  const placedLightIds = placements.map((candidate) => candidate.lightId);
  const narrowedPlacements = oneToFourFromArray(placements);
  if (
    narrowedPlacements === null ||
    placedLightIds.length !== new Set(placedLightIds).size ||
    placedLightIds.length !== currentMovableLightIds.length ||
    placedLightIds.some((lightId) => !currentMovableLightIds.includes(lightId))
  ) {
    return Result.fail(
      "Movable-light movement must place each active light identity.",
    );
  }
  const inRange = oneToFourFromArray(
    narrowedPlacements.filter(
      (candidate) => candidate.distanceFromCasterFeet <= invocation.rangeFeet,
    ),
  );
  if (inRange === null) {
    return Result.succeed({
      kind: "removeEffect",
      effect,
    });
  }
  if (placement.form === "separateLights") {
    const placementError = movableLightSeparatePlacementError(
      inRange,
      invocation.rangeFeet,
      invocation.spacingFeet,
    );
    if (placementError !== null) {
      return Result.fail(placementError);
    }
    return Result.succeed({
      kind: "replaceEffect",
      effect,
      effectShape: {
        form: "separateLights",
        lights: mapOneToFour(inRange, ({ lightId, positionId }) => ({
          lightId,
          positionId,
        })),
      },
    });
  }
  return Result.succeed({
    kind: "replaceEffect",
    effect,
    effectShape: {
      form: "combinedMediumForm",
      light: {
        lightId: placement.light.lightId,
        positionId: placement.light.positionId,
      },
    },
  });
}

function movableLightFillSetHasUnrelatedFills(
  fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>,
): boolean {
  return (
    fillSet.targetId !== undefined ||
    fillSet.objectTarget !== undefined ||
    fillSet.targetSpatialFacts.length > 0 ||
    fillSet.targetAllocation !== undefined ||
    fillSet.targetList !== undefined ||
    fillSet.attackSequencePartFills.some(
      (attackSequencePartFill) =>
        attackSequencePartFill.target !== undefined ||
        attackSequencePartFill.attackRoll !== undefined ||
        attackSequencePartFill.damageRoll !== undefined,
    ) ||
    fillSet.attackRoll !== undefined ||
    fillSet.savingThrowOutcomes !== undefined ||
    fillSet.skillChoice !== undefined ||
    fillSet.targetAbilityChoices !== undefined ||
    fillSet.abilityChoice !== undefined ||
    fillSet.compelledBehaviorOptionChoice !== undefined ||
    fillSet.areaChoice !== undefined ||
    fillSet.damageTypeChoice !== undefined ||
    fillSet.concentrationSavingThrows.length > 0 ||
    fillSet.saveGatedConditionWithRepeatDamageRepeatSaves.length > 0 ||
    fillSet.damageDispositions.length > 0 ||
    fillSet.damageRoll !== undefined ||
    fillSet.movement !== undefined ||
    fillSet.spellDamageReductionRolls.length > 0 ||
    fillSet.attackBurstDamageRoll !== undefined ||
    fillSet.healingRoll !== undefined
  );
}

type OneToFour<T> =
  | readonly [T]
  | readonly [T, T]
  | readonly [T, T, T]
  | readonly [T, T, T, T];

function oneToFourFromArray<T>(values: readonly T[]): OneToFour<T> | null {
  return values.length === 1
    ? [values[0]!]
    : values.length === 2
      ? [values[0]!, values[1]!]
      : values.length === 3
        ? [values[0]!, values[1]!, values[2]!]
        : values.length === 4
          ? [values[0]!, values[1]!, values[2]!, values[3]!]
          : null;
}

function mapOneToFour<T, U>(
  values: OneToFour<T>,
  mapValue: (value: T, index: number) => U,
): OneToFour<U> {
  return values.length === 1
    ? [mapValue(values[0], 0)]
    : values.length === 2
      ? [mapValue(values[0], 0), mapValue(values[1], 1)]
      : values.length === 3
        ? [
            mapValue(values[0], 0),
            mapValue(values[1], 1),
            mapValue(values[2], 2),
          ]
        : [
            mapValue(values[0], 0),
            mapValue(values[1], 1),
            mapValue(values[2], 2),
            mapValue(values[3], 3),
          ];
}

function movableLightSeparatePlacementError(
  placements: OneToFour<{
    readonly distanceFromCasterFeet: number;
    readonly nearestSiblingDistanceFeet?: number;
  }>,
  rangeFeet: number,
  spacingFeet: number,
): string | null {
  if (
    placements.some((candidate) => candidate.distanceFromCasterFeet > rangeFeet)
  ) {
    return "Movable-light placement must be within spell range.";
  }
  if (
    placements.length > 1 &&
    placements.some(
      (candidate) =>
        candidate.nearestSiblingDistanceFeet === undefined ||
        candidate.nearestSiblingDistanceFeet > spacingFeet,
    )
  ) {
    return "Separate movable lights must remain within their spacing limit.";
  }
  return null;
}

export function resolveReadySpellAct(
  input: ReadySpellBattleResolutionInput,
  invocation: BattleExecutableSpellInvocation<ReadiedSpellRuntimeLaneInvocation>,
): BattleResolutionResult {
  const fillSet = spellFillSet(
    input.fills,
    invocation,
    input.subject.procedureRef,
    input.subject.actorId,
    input.state,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (fillSet.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.state, "invalidFill", fillSet.message);
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!fillsBelongToSpellCastHoles(input.fills)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Ready Spell accepts only spell-cast Reaction trigger facts.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Defensive lifecycle guard: Ready spends the caster's only Magic-capable Action, and supported extra-action grants cannot Ready another spell before the held spell expires. */
  if (input.state.readiedSpells.has(input.subject.actorId)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "This caster is already holding a readied spell.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const castingState = invocation.spellRuleFacts.components.verbal
    ? revealHidden(input.state, input.subject.actorId)
    : input.state;
  const spellCastState = battleStateAfterTargetActionEarlyEndForActor(
    castingState,
    input.subject.actorId,
  );
  const spellCastReactionWindow = maybeOpenSpellCastInterruptWindow(
    spellCastState,
    spellCastInterruptFrame({
      casterId: input.subject.actorId,
      invocation,
      targetIds: [],
      reactionSpellTargetFacts: fillSet.reactionSpellTargetFacts,
      castingResource: { kind: "magicAction" },
      continuation: spellReplayContinuation(input),
    }),
    input,
  );
  if (spellCastReactionWindow !== null) {
    return spellCastReactionWindow;
  }

  const afterPriorConcentration = breakBattleConcentration(
    spellCastState,
    input.subject.actorId,
  );
  const refreshedActor = afterPriorConcentration.combatants.get(
    input.subject.actorId,
  );
  /* v8 ignore start -- @preserve -- Defensive internal guard: invocation admission proves a character caster, and synchronous Concentration teardown preserves that combatant and origin. */
  if (refreshedActor?.origin.kind !== "character") {
    return invalidResult(
      input.state,
      "staleSubject",
      "Ready Spell caster is no longer available.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const concentratingActor = {
    ...refreshedActor,
    concentration: {
      sourceProcedureRef: input.subject.procedureRef,
      effectKind: "readiedSpell" as const,
    },
  };
  const withConcentration = {
    ...afterPriorConcentration,
    combatants: new Map(afterPriorConcentration.combatants).set(
      input.subject.actorId,
      concentratingActor,
    ),
    readiedSpells: new Map(afterPriorConcentration.readiedSpells).set(
      input.subject.actorId,
      {
        procedureRef: input.subject.procedureRef,
        trigger: input.subject.mode.trigger,
        expiresAt: {
          kind: "startOfTurn" as const,
          combatantId: input.subject.actorId,
        },
      },
    ),
  };
  const spent = spendAction(withConcentration.currentTurnResources, "magic");
  /* v8 ignore start -- @preserve -- Defensive internal guard: dispatcher Magic-action admission runs before Ready resolution, and the preceding synchronous setup does not spend an Action. */
  if (Result.isFailure(spent)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Magic action is no longer available for the current actor.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const paid = stateAfterReadiedSpellPayment(
    { ...withConcentration, currentTurnResources: spent.success },
    input.subject.actorId,
    invocation,
    input.state,
  );
  if (paid.tag === "invalid") return paid;
  return {
    tag: "resolved",
    state: paid.state,
    snapshot: snapshotBattle(paid.state),
  };
}

/**
 * A Readied spell is cast as normal, "which includes expending any resources
 * used to cast it" (SRD 5.2.1 Rules Glossary, "Ready [Action]"), and only its
 * release waits.
 */
function stateAfterReadiedSpellPayment(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<ReadiedSpellRuntimeLaneInvocation>,
  errorState: BattleState,
): ReturnType<typeof spendSpellAccessResource> {
  const { resource } = invocation;
  if (isSpellAccessResource(resource))
    return spendSpellAccessResource(
      state,
      actorId,
      resource,
      invocation,
      errorState,
    );
  if (resource.tag !== "spellSlot") return { tag: "resolved", state };
  const turnResources = markSpellSlotExpendedThisTurn(
    state.currentTurnResources,
    actorId,
  );
  /* v8 ignore start -- @preserve -- Defensive internal guard: spell discovery and interrupt-checkpoint admission reject a second committed Spell Slot use before Ready resolution. */
  if (Result.isFailure(turnResources)) {
    return invalidResult(
      errorState,
      "staleSubject",
      "This turn has already expended a Spell Slot.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return {
    tag: "resolved",
    state: {
      ...expendSpellSlot(state, actorId, resource),
      currentTurnResources: turnResources.success,
    },
  };
}

export function resolveSpellRelease(
  input: ActionSpellBattleResolutionInput,
  request: SpellReleaseRequest,
): BattleResolutionResult {
  if (request.kind === "storedGlyphTriggeringCreature") {
    const invocation = request.invocation;
    if (invocation.procedure === "attackBurstSaveDamage") {
      const fillSet = spellFillSet(
        input.fills,
        invocation,
        invocation.sourceProcedureRef,
        input.subject.actorId,
        input.state,
      );
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered holes. */
      if (fillSet.tag === "invalid") {
        return invalidResult(input.state, "invalidFill", fillSet.message);
      }
      /* v8 ignore stop -- @preserve */
      return resolveStoredGlyphAttackBurstSaveDamageSpellRelease({
        input,
        actorId: input.subject.actorId,
        invocation,
        fillSet,
        triggeringTargetId: request.targetId,
      });
    }
    return invocation.procedure === "spatialMeleeSpellAttackProxy"
      ? resolveStoredGlyphDirectTargetRelease(
          input,
          invocation,
          request.targetId,
        )
      : resolveNonSpiritualSpellRelease(input, { ...request, invocation });
  }
  return resolveNonSpiritualSpellRelease(input, request);
}

function resolveNonSpiritualSpellRelease(
  input: ActionSpellBattleResolutionInput,
  request: NonSpiritualSpellReleaseRequest,
): BattleResolutionResult {
  const candidateInvocation = request.invocation;
  if (candidateInvocation.procedure === "chainedSpellAttackDamage") {
    return resolveChainedSpellAttackDamageAct({
      input,
      actorId: input.subject.actorId,
      invocation: candidateInvocation,
      opensSpellCastReactionWindow: false,
      spendsCastResources: false,
    });
  }
  const fillSet = spellFillSet(
    input.fills,
    candidateInvocation,
    candidateInvocation.sourceProcedureRef,
    input.subject.actorId,
    input.state,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (fillSet.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.state, "invalidFill", fillSet.message);
  }
  /* v8 ignore stop -- @preserve */
  return resolveNonSpiritualSelectedInvocation({
    input,
    request,
    candidateInvocation,
    fillSet,
  });
}

function resolveNonSpiritualSelectedInvocation(input: {
  readonly input: ActionSpellBattleResolutionInput;
  readonly request: NonSpiritualSpellReleaseRequest;
  readonly candidateInvocation: NonChainedSpellReleaseInvocation;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
}): BattleResolutionResult {
  const selectedInvocation = selectedSpellAttackDamageProcedure(
    input.candidateInvocation,
    input.fillSet.damageTypeChoice,
  );
  if (selectedInvocation.tag === "needsHoles") {
    return needsHolesResult(input.input.state, input.input.subject, [
      selectedInvocation.hole,
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: the selected invocation must satisfy the admitted spell release procedure contract. */
  if (selectedInvocation.tag === "invalid") {
    return invalidResult(
      input.input.state,
      "invalidFill",
      selectedInvocation.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  const invocation = selectedInvocation.invocation;
  if (invocation.procedure === "saveGatedDamage") {
    return resolveSaveGateDamageSpellRelease({
      input: input.input,
      actorId: input.input.subject.actorId,
      invocation,
      fillSet: input.fillSet,
      ...optionalProperty(
        "selfOriginAreaAnchorId",
        input.request.kind === "storedGlyphArea"
          ? input.request.anchorId
          : undefined,
      ),
    });
  }
  if (invocation.procedure === "repeatedDamageAllocation") {
    return resolvePreparedSlotSpellRelease({
      input: input.input,
      actorId: input.input.subject.actorId,
      invocation,
      fillSet: input.fillSet,
    });
  }
  if (invocation.procedure === "spellAttackDamage") {
    return Match.value(
      readiedSpellTargetSelection(input.fillSet, invocation),
    ).pipe(
      Match.discriminatorsExhaustive("tag")({
        invalid: (selection) =>
          invalidResult(input.input.state, "invalidFill", selection.message),
        none: () =>
          needsHolesResult(input.input.state, input.input.subject, [
            spellTargetHole(
              input.input.state,
              input.input.subject.actorId,
              invocation,
            ),
            ...(invocation.targeting.kind === "singleCreatureOrObject"
              ? [spellObjectTargetHole(input.input.subject.actorId, invocation)]
              : []),
          ]),
        creature: (selection) =>
          resolveWardedTargetedSpellRelease({
            input: input.input,
            request: input.request,
            invocation,
            fillSet: selection.fillSet,
          }),
        object: (selection) =>
          resolveReadiedSpellObjectTarget({
            input: input.input,
            actorId: input.input.subject.actorId,
            invocation,
            fillSet: selection.fillSet,
          }),
      }),
    );
  }
  return invocation;
}

/**
 * A released readied spell attack meets its target's ward first: the save
 * keeps it, loses it, or moves it to another creature that it can target.
 */
function resolveWardedTargetedSpellRelease(input: {
  readonly input: ActionSpellBattleResolutionInput;
  readonly request: NonSpiritualSpellReleaseRequest;
  readonly invocation: Extract<
    TargetedSpellReleaseInvocation,
    { readonly procedure: "spellAttackDamage" }
  >;
  readonly fillSet: ReadiedCreatureSpellFillSet;
}): BattleResolutionResult {
  const { request, fillSet } = input;
  const ward =
    request.kind === "readiedSpell"
      ? readiedSpellAttackWard({
          input: input.input,
          invocation: input.invocation,
          targetId: fillSet.targetId,
          targetSpatialFacts: fillSet.targetSpatialFacts,
        })
      : null;
  if (ward?.tag === "result") return ward.result;
  if (ward?.tag === "moved") {
    return resolveNonSpiritualSpellRelease(
      { ...input.input, fills: ward.fills },
      request,
    );
  }
  return resolveTargetedSpellRelease(
    input.input,
    input.invocation,
    fillSet,
    fillSet.targetId,
    request.kind === "storedGlyphTriggeringCreature" &&
      fillSet.targetId === request.targetId,
  );
}

function resolveStoredGlyphDirectTargetRelease(
  input: ActionSpellBattleResolutionInput,
  candidateInvocation: StoredGlyphDirectTargetReleaseInvocation,
  targetId: CombatantId,
): BattleResolutionResult {
  const fillSet = spellFillSet(
    input.fills,
    candidateInvocation,
    candidateInvocation.sourceProcedureRef,
    input.subject.actorId,
    input.state,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (fillSet.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.state, "invalidFill", fillSet.message);
  }
  /* v8 ignore stop -- @preserve */
  const selectedInvocation = selectedSpellAttackDamageProcedure(
    candidateInvocation,
    fillSet.damageTypeChoice,
  );
  if (selectedInvocation.tag === "needsHoles") {
    return needsHolesResult(input.state, input.subject, [
      selectedInvocation.hole,
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (selectedInvocation.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      selectedInvocation.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  const invocation = selectedInvocation.invocation;
  if (invocation.procedure === "spatialMeleeSpellAttackProxy") {
    if (fillSet.spatialMeleeSpellAttackProxyPosition === undefined) {
      return needsHolesResult(input.state, input.subject, [
        spatialMeleeSpellAttackProxyPositionHole(invocation),
      ]);
    }
    const placementError = spatialMeleeSpellAttackProxyPositionInvalidReason(
      fillSet.spatialMeleeSpellAttackProxyPosition,
      invocation,
    );
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (placementError !== null) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(input.state, "invalidFill", placementError);
    }
    /* v8 ignore stop -- @preserve */
  }
  return resolveTargetedSpellRelease(
    input,
    invocation,
    fillSet,
    targetId,
    true,
  );
}

function resolveTargetedSpellRelease(
  input: ActionSpellBattleResolutionInput,
  invocation: TargetedSpellReleaseInvocation,
  fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>,
  targetId: CombatantId,
  storedGlyphRetargetingMatches: boolean,
): BattleResolutionResult {
  const target = input.state.combatants.get(targetId);
  const targetCover = storedGlyphRetargetingMatches
    ? storedSpellTargetCover(
        fillSet.targetSpatialFacts,
        input.subject.actorId,
        targetId,
        invocation,
      )
    : (spellTargetAdmission(
        input.state,
        input.subject.actorId,
        targetId,
        invocation,
        fillSet.targetSpatialFacts,
      )?.cover ?? null);
  /* v8 ignore start -- @preserve -- Malformed resolution input: the target must satisfy the emitted spell targeting contract. */
  if (target == null || targetCover === null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      storedGlyphRetargetingMatches
        ? "Readied spell target must be a combatant within the selected spell's supported range."
        : spellTargetRefusal(
            "Readied spell target must be a combatant within the selected spell's supported range.",
            input.state,
            input.subject.actorId,
            targetId,
            invocation,
            fillSet.targetSpatialFacts,
          ),
    );
  }
  /* v8 ignore stop -- @preserve */
  return resolveTargetedSpellReleaseAfterTarget({
    targetCover,
    input,
    invocation,
    fillSet,
    target,
  });
}

function resolveTargetedSpellReleaseAfterTarget(
  input: TargetedSpellReleaseAfterTargetInput,
): BattleResolutionResult {
  const attackPreparation = resolveTargetedSpellAttackPreparation(input);
  if (attackPreparation.tag === "result") return attackPreparation.result;
  const {
    spellTargetDamageRiders,
    releaseResolutionStateAfterHitUses,
    shovePushes,
  } = attackPreparation;
  return resolveTargetedSpellDamage({
    input: input.input,
    invocation: input.invocation,
    fillSet: input.fillSet,
    target: input.target,
    spellTargetDamageRiders,
    releaseResolutionStateAfterHitUses,
    ...optionalProperty("shovePushes", shovePushes),
  });
}

type TargetedSpellAttackPreparation =
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | {
      readonly tag: "ready";
      readonly spellTargetDamageRiders: readonly SpellTargetDamageRider[];
      readonly releaseResolutionStateAfterHitUses: BattleState | null;
      /** The creatures the hit pushed (Repelling Blast). */
      readonly shovePushes?: readonly BattleShovePushOutcome[];
    };

type TargetedSpellAttackRollPreparation =
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | {
      readonly tag: "ready";
      readonly effectiveAttackRoll: ReturnType<typeof attackRollThatStands>;
      readonly ordinaryHit: boolean;
      readonly missToHitReplacement: ReturnType<
        typeof selectedAttackRollMissToHitReplacement
      >;
      readonly releaseAttackRolledState: BattleState;
    };

/** Whether the release goes on after the Reactions to its spell's hit. */
const releasedHitReactionsAreDone = (
  input: ActionSpellBattleResolutionInput,
): boolean => input.handledInterruptTrigger === "attackHit";

function targetedSpellAttackRollIssue(
  judgedRoll: Parameters<typeof attackRollModeStands>[0],
): string | null {
  if (!attackRollResultIsValid(judgedRoll.roll)) {
    return "Spell attack roll result is outside the d20 attack-roll protocol.";
  }
  const spellAttackRerollIssue = spellAttackRerollUnsupportedIssue(
    judgedRoll.roll,
  );
  if (spellAttackRerollIssue !== null) return spellAttackRerollIssue;
  return attackRollModeStands(judgedRoll)
    ? null
    : "Readied spell attack roll mode does not match the current attack-roll rule.";
}

function prepareTargetedSpellAttackRoll(
  input: TargetedSpellReleaseAfterTargetInput,
): TargetedSpellAttackRollPreparation {
  const calculatedRollMode = requiredSpellAttackRollMode(
    input.input.state,
    input.input.subject.actorId,
    input.target,
    input.invocation,
    input.fillSet.targetSpatialFacts,
    input.fillSet.targetEnemyProximity,
    input.input.battleObserverSenses,
  );
  const rollInput = prepareAttackRollInput({
    errorState: input.input.state,
    requiredRollMode: calculatedRollMode,
    attackRoll: input.fillSet.attackRoll,
    requestRoll: (requiredRollMode) =>
      needsHolesResult(input.input.state, input.input.subject, [
        spellAttackRollHole(
          input.input.state,
          input.input.subject.actorId,
          input.invocation,
          requiredRollMode,
        ),
      ]),
  });
  if (rollInput.tag === "result") return rollInput;
  const { attackRoll } = rollInput;
  const hitReactionsAreDone = releasedHitReactionsAreDone(input.input);
  const judgedRoll = {
    roll: attackRoll,
    requiredMode: rollInput.requiredRollMode,
    hitReactionsAreDone,
  };
  const requiredRollMode = attackRollRerollMode(judgedRoll);
  const attackRollError = targetedSpellAttackRollIssue(judgedRoll);
  if (attackRollError !== null) {
    return {
      tag: "result",
      result: invalidResult(input.input.state, "invalidFill", attackRollError),
    };
  }
  const targetArmorClass = armorClassAgainstAttack(
    input.input.state,
    input.target,
    input.targetCover,
  );
  const afterRoll = spellAttackRollAfterRollDecisions({
    judgedRoll,
    state: input.input.state,
    subject: input.input.subject,
    attackerId: input.input.subject.actorId,
    attackRollHoleId: ATTACK_ROLL_HOLE_ID,
    misses: (roll) =>
      !spellAttackRollHits(input.target, roll, targetArmorClass),
  });
  if (afterRoll.tag === "decisionsRequired") {
    return {
      tag: "result",
      result: needsHolesResult(input.input.state, input.input.subject, [
        attackRollHoleAskedAfterRoll(
          spellAttackRollHole(
            input.input.state,
            input.input.subject.actorId,
            input.invocation,
            requiredRollMode,
          ),
          afterRoll.ask,
        ),
      ]),
    };
  }
  if (afterRoll.tag === "invalid") {
    return {
      tag: "result",
      result: invalidResult(input.input.state, "invalidFill", afterRoll.issue),
    };
  }
  const effectiveAttackRoll = afterRoll.roll;
  const ordinaryHit = spellAttackRollHits(
    input.target,
    effectiveAttackRoll,
    targetArmorClass,
  );
  const missToHitReplacement = selectedAttackRollMissToHitReplacement({
    state: input.input.state,
    subject: input.input.subject,
    attackerId: input.input.subject.actorId,
    targetId: input.target.combatantId,
    attackRoll: effectiveAttackRoll,
    ordinaryHit,
    hitReactionsAreDone: judgedRoll.hitReactionsAreDone,
  });
  if (
    attackRoll.missToHitReplacementProcedureRef !== undefined &&
    missToHitReplacement === null
  ) {
    return {
      tag: "result",
      result: invalidResult(
        input.input.state,
        "invalidFill",
        ordinaryHit
          ? "Attack-roll miss-to-hit replacement can only be selected after a miss."
          : "Attack-roll miss-to-hit replacement is not available for this spell attack roll.",
      ),
    };
  }
  const releaseAttackRolledState = recordAttackRollMissToHitReplacementUsed(
    consumeHelpAttackForAttackRoll(
      recordAttackRollOngoingFeatures(
        battleStateAfterAttackRollAfterRollUses(
          input.input.state,
          afterRoll.uses,
        ),
        input.input.subject.actorId,
        input.target.combatantId,
        afterRoll.activation,
        input.fillSet.targetRelationshipFacts,
        attackRollHitAfterMissToHitReplacement(
          ordinaryHit,
          missToHitReplacement,
        ),
      ),
      input.input.subject.actorId,
      input.target.combatantId,
      judgedRoll,
    ),
    input.input.subject.actorId,
    missToHitReplacement,
    {
      subject: input.input.subject,
      targetId: input.target.combatantId,
      attackRoll: effectiveAttackRoll,
    },
  );
  return {
    tag: "ready",
    effectiveAttackRoll,
    ordinaryHit,
    missToHitReplacement,
    releaseAttackRolledState,
  };
}

function resolveTargetedSpellAttackPreparation(
  input: TargetedSpellReleaseAfterTargetInput,
): TargetedSpellAttackPreparation {
  if (
    input.invocation.procedure !== "spellAttackDamage" &&
    input.invocation.procedure !== "spatialMeleeSpellAttackProxy"
  ) {
    return input.fillSet.attackRoll != null
      ? {
          tag: "result",
          result: invalidResult(
            input.input.state,
            "invalidFill",
            "multi-projectile automatic-hit spell does not use an attack roll.",
          ),
        }
      : {
          tag: "ready",
          spellTargetDamageRiders: spellCurseDamageRiders(
            input.input.state,
            input.input.subject.actorId,
            input.target.combatantId,
          ),
          releaseResolutionStateAfterHitUses: null,
        };
  }
  const rollPreparation = prepareTargetedSpellAttackRoll(input);
  if (rollPreparation.tag === "result") return rollPreparation;
  return resolveTargetedSpellAttackAfterRoll(
    { ...input, invocation: input.invocation },
    rollPreparation,
  );
}

function resolveTargetedSpellAttackAfterRoll(
  input: SpellAttackReleaseInput,
  rollPreparation: Extract<
    TargetedSpellAttackRollPreparation,
    { readonly tag: "ready" }
  >,
): TargetedSpellAttackPreparation {
  const {
    effectiveAttackRoll,
    ordinaryHit,
    missToHitReplacement,
    releaseAttackRolledState,
  } = rollPreparation;
  const hit = attackRollHitAfterMissToHitReplacement(
    ordinaryHit,
    missToHitReplacement,
  );
  const critical = spellAttackRollHitIsCritical({
    battle: releaseAttackRolledState,
    roll: effectiveAttackRoll,
    hit,
    attackerId: input.input.subject.actorId,
    target: input.target,
    invocation: input.invocation,
    targetSpatialFacts: input.fillSet.targetSpatialFacts,
  });
  const duplicate = releasedSpellDuplicateHit(input, rollPreparation, hit);
  if (duplicate !== null) return duplicate;
  const targetDamage = spellHitTargetDamageRiders({
    resolution: input.input,
    state: releaseAttackRolledState,
    attackerId: input.input.subject.actorId,
    targetId: input.target.combatantId,
    hit,
    attackKey: SINGLE_ATTACK_KEY,
  });
  if (targetDamage.tag === "result") return targetDamage;
  const spellTargetDamageRiders = targetDamage.riders;
  const hitWindow = hit
    ? openReleasedSpellHitWindow({
        ...input,
        effectiveAttackRoll,
        releaseAttackRolledState,
        spellTargetDamageRiders,
      })
    : null;
  if (hitWindow !== null) return { tag: "result", result: hitWindow };
  const hitUses = resolveAnyAttackHitUsesForSubject({
    state: releaseAttackRolledState,
    subject: input.input.subject,
    invalidFillState: input.input.state,
    actorId: input.input.subject.actorId,
    attackRollHoleId: ATTACK_ROLL_HOLE_ID,
    hit,
    criticalHit: critical,
    fills: input.fillSet.triggeredUseFills,
    meleeHit: spellAttackMeleeHit({
      attackKind: input.invocation.attackKind,
      casterId: input.input.subject.actorId,
      targetId: input.target.combatantId,
      targetSpatialFacts: input.fillSet.targetSpatialFacts,
    }),
    ...cantripHitPushOfferFor({
      invocation: input.invocation,
      casterId: input.input.subject.actorId,
      targetId: input.target.combatantId,
      targetSpatialFacts: input.fillSet.targetSpatialFacts,
    }),
  });
  if (hitUses.tag === "result") return hitQuestionBeforeRelease(input, hitUses);
  return resolveTargetedSpellAttackDamageOutcome({
    ...input,
    hit,
    critical,
    spellTargetDamageRiders,
    releaseResolutionStateAfterHitUses: stateWithReleasedForce(
      input,
      hitUses.state,
    ),
    shovePushes: hitUses.shovePushes,
  });
}

/** A question at the release's hit keeps the state from before the release. */
function hitQuestionBeforeRelease(
  { input: { state } }: SpellAttackReleaseInput,
  { result }: { readonly result: BattleResolutionResult },
): { readonly tag: "result"; readonly result: BattleResolutionResult } {
  return {
    tag: "result",
    result:
      result.tag === "needsHoles"
        ? { ...result, state, snapshot: snapshotBattle(state) }
        : result,
  };
}

/**
 * What Mirror Image does to a readied spell's hit: it asks for the duplicates'
 * roll, or one of them takes the hit, and the target nothing.
 *
 * Limit: a Glyph of Warding's stored single attack passes the duplicates here and
 * opens no window at its hit, while a stored Ice Knife
 * (spells-resolve-attack-burst.ts) does both. The SRD doesn't say whether a stored
 * spell's attack is a creature's hit (spells.md, Mirror Image: "Each time a creature
 * hits you"), so neither is a rule.
 */
function releasedSpellDuplicateHit(
  input: SpellAttackReleaseInput,
  {
    effectiveAttackRoll,
    releaseAttackRolledState,
  }: Extract<TargetedSpellAttackRollPreparation, { readonly tag: "ready" }>,
  hit: boolean,
): Extract<TargetedSpellAttackPreparation, { readonly tag: "result" }> | null {
  const { input: resolution, fillSet, target } = input;
  if (!goesOffAsReaction(resolution)) return null;
  const duplicateHit = spellAttackDuplicateHit({
    state: releaseAttackRolledState,
    attackerId: resolution.subject.actorId,
    target,
    hit,
    hitReactionsAreDone: releasedHitReactionsAreDone(resolution),
    fillSet,
    battleObserverSenses: resolution.battleObserverSenses,
  });
  switch (duplicateHit.tag) {
    case "notAvailable":
    case "hitCaster":
      return null;
    case "needsHoles":
      return {
        tag: "result",
        result: needsHolesResult(resolution.state, resolution.subject, [
          duplicateHit.hole,
        ]),
      };
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    case "invalid":
      return {
        tag: "result",
        result: invalidResult(
          resolution.state,
          "invalidFill",
          duplicateHit.message,
        ),
      };
    /* v8 ignore stop -- @preserve */
    case "hitDuplicate":
      return releasedSpellHitsDuplicate(
        input,
        duplicateHit.state,
        attackRollIsCriticalHit(effectiveAttackRoll),
        releaseAttackRolledState,
      );
  }
}

function releasedSpellHitsDuplicate(
  input: SpellAttackReleaseInput,
  stateAfterDuplicate: BattleState,
  criticalHit: boolean,
  beforeDuplicateDestroyed: BattleState,
): Extract<TargetedSpellAttackPreparation, { readonly tag: "result" }> {
  const hitUses = resolveAnyAttackHitUsesForSubject({
    state: stateAfterDuplicate,
    meleeHit: null,
    beforeDuplicateDestroyed,
    subject: input.input.subject,
    invalidFillState: input.input.state,
    actorId: input.input.subject.actorId,
    attackRollHoleId: ATTACK_ROLL_HOLE_ID,
    hit: true,
    // The duplicate has none of the target's conditions.
    criticalHit,
    fills: input.fillSet.triggeredUseFills,
    ...NO_PUSH,
  });
  if (hitUses.tag === "result") return hitQuestionBeforeRelease(input, hitUses);
  const { state } = hitUses;
  return {
    tag: "result",
    result: { tag: "resolved", state, snapshot: snapshotBattle(state) },
  };
}

/** The battle with the force that the released spell makes, if it makes one. */
function stateWithReleasedForce(
  input: SpellAttackReleaseInput,
  state: BattleState,
): BattleState {
  const { invocation, fillSet } = input;
  return invocation.procedure === "spatialMeleeSpellAttackProxy" &&
    invocation.operation === "createAndAttack" &&
    fillSet.spatialMeleeSpellAttackProxyPosition !== undefined
    ? applySpatialMeleeSpellAttackProxyEffect({
        state,
        actorId: input.input.subject.actorId,
        forcePositionId:
          fillSet.spatialMeleeSpellAttackProxyPosition.positionId,
        repeatTargeting: {
          kind: "fixedCombatant",
          combatantId: input.target.combatantId,
        },
        invocation,
      })
    : state;
}

/**
 * The Reactions to a readied spell's hit. A Glyph of Warding's stored single attack
 * opens no window here (the limit at `releasedSpellDuplicateHit`).
 */
function openReleasedSpellHitWindow(
  input: SpellAttackReleaseInput & {
    readonly effectiveAttackRoll: ReturnType<typeof attackRollThatStands>;
    readonly releaseAttackRolledState: BattleState;
    readonly spellTargetDamageRiders: readonly SpellTargetDamageRider[];
  },
) {
  return goesOffAsReaction(input.input)
    ? openSpellAttackHitWindow({
        input: input.input,
        stateAfterRoll: input.releaseAttackRolledState,
        targetId: input.target.combatantId,
        attackRoll: input.effectiveAttackRoll,
        attackKind: input.invocation.attackKind,
        damageTypes: spellDamageTypes(input.invocation),
        riders: input.spellTargetDamageRiders,
        continuation: spellReplayContinuation(input.input),
      })
    : null;
}

function resolveTargetedSpellAttackDamageOutcome(
  input: TargetedSpellReleaseAfterTargetInput & {
    readonly hit: boolean;
    readonly critical: boolean;
    readonly spellTargetDamageRiders: readonly SpellTargetDamageRider[];
    readonly releaseResolutionStateAfterHitUses: BattleState;
    readonly shovePushes: readonly BattleShovePushOutcome[];
  },
): TargetedSpellAttackPreparation {
  return input.hit
    ? resolveTargetedSpellAttackHitDamageOutcome(input)
    : resolveTargetedSpellAttackMissDamageOutcome(input);
}

function resolveTargetedSpellAttackHitDamageOutcome(
  input: TargetedSpellReleaseAfterTargetInput & {
    readonly hit: boolean;
    readonly critical: boolean;
    readonly spellTargetDamageRiders: readonly SpellTargetDamageRider[];
    readonly releaseResolutionStateAfterHitUses: BattleState;
    readonly shovePushes: readonly BattleShovePushOutcome[];
  },
): TargetedSpellAttackPreparation {
  if (input.fillSet.damageRoll !== undefined) {
    return {
      tag: "ready",
      spellTargetDamageRiders: input.spellTargetDamageRiders,
      releaseResolutionStateAfterHitUses:
        input.releaseResolutionStateAfterHitUses,
      ...nonEmptyArrayProperty("shovePushes", input.shovePushes),
    };
  }
  if (input.fillSet.sourceDamageRollPenaltyRolls.length > 0) {
    return {
      tag: "result",
      result: invalidResult(
        input.input.state,
        "invalidFill",
        "Source damage roll penalty does not match an active source-side damage penalty.",
      ),
    };
  }
  const hole = spellDamageHole(
    input.invocation,
    input.critical,
    input.spellTargetDamageRiders,
  );
  // A readied or stored spell attack was cast; its release makes the roll.
  const modifiers = withSpellAttackRiderDamageRollAbilityModifierOptions(
    spellAttackDamageRollAbilityModifierOptions(
      input.input.state.combatants.get(input.input.subject.actorId),
      input.invocation,
    ),
    releaseRiderDamageRollAbilityModifierOptions(input),
  );
  return {
    tag: "result",
    result: needsHolesResult(input.input.state, input.input.subject, [
      withSpellDamageRollAbilityModifierOptions(hole, modifiers),
    ]),
  };
}

function resolveTargetedSpellAttackMissDamageOutcome(
  input: TargetedSpellReleaseAfterTargetInput & {
    readonly hit: boolean;
    readonly critical: boolean;
    readonly spellTargetDamageRiders: readonly SpellTargetDamageRider[];
    readonly releaseResolutionStateAfterHitUses: BattleState;
  },
): TargetedSpellAttackPreparation {
  if (
    input.fillSet.damageRoll != null ||
    input.fillSet.damageDispositions.length > 0 ||
    input.fillSet.sourceDamageRollPenaltyRolls.length > 0
  ) {
    return {
      tag: "result",
      result: invalidResult(
        input.input.state,
        "invalidFill",
        "Spell damage can only be filled after a hit.",
      ),
    };
  }
  return {
    tag: "result",
    result: {
      tag: "resolved",
      state: input.releaseResolutionStateAfterHitUses,
      snapshot: snapshotBattle(input.releaseResolutionStateAfterHitUses),
    },
  };
}

/** What the hit's riders' rolls offer, read before the release's damage. */
function releaseRiderDamageRollAbilityModifierOptions(input: {
  readonly input: TargetedSpellReleaseAfterTargetInput["input"];
  readonly invocation: TargetedSpellReleaseInvocation;
  readonly spellTargetDamageRiders: readonly SpellTargetDamageRider[];
}): readonly BattleSpellDamageRollAbilityModifierOption[] {
  return spellAttackRiderDamageRollAbilityModifierOptions(
    input.input.state,
    spellOwnDamageGroupCount(input.invocation),
    input.spellTargetDamageRiders,
  );
}

type TargetedSpellDamageInput = Pick<
  TargetedSpellReleaseAfterTargetInput,
  "input" | "invocation" | "fillSet" | "target"
> & {
  readonly spellTargetDamageRiders: readonly SpellTargetDamageRider[];
  readonly releaseResolutionStateAfterHitUses: BattleState | null;
  readonly shovePushes?: readonly BattleShovePushOutcome[];
};

type TargetedSpellDamageWithRollInput = TargetedSpellDamageInput & {
  readonly damageRoll: TargetedSpellDamageRoll;
};

type TargetedSpellDamagePreparation =
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | {
      readonly tag: "ready";
      /** The spell with the caster's chosen damage roll modifiers added. */
      readonly invocation: TargetedSpellDamageInput["invocation"];
      /** The riders with their castings' chosen modifiers added. */
      readonly spellTargetDamageRiders: readonly SpellTargetDamageRider[];
      readonly damageRoll: TargetedSpellDamageRoll;
      readonly releaseDamageBaseState: BattleState;
      readonly critical: boolean;
      readonly sourceDamageRollPenaltyRoll:
        | TargetedSpellSourceDamagePenaltyRoll
        | undefined;
      readonly sourcePenaltyDamageByType: TargetedSpellSourcePenaltyDamageByType;
    };

type TargetedSpellSourceDamagePreparation =
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | {
      readonly tag: "ready";
      readonly sourceDamageRollPenaltyRoll:
        | TargetedSpellSourceDamagePenaltyRoll
        | undefined;
      readonly sourcePenaltyDamageByType: TargetedSpellSourcePenaltyDamageByType;
    };

type TargetedSpellDamageLifecycleInput = TargetedSpellDamageWithRollInput & {
  readonly releaseDamageBaseState: BattleState;
  readonly critical: boolean;
  readonly sourceDamageRollPenaltyRoll:
    | TargetedSpellSourceDamagePenaltyRoll
    | undefined;
  readonly sourcePenaltyDamageByType: TargetedSpellSourcePenaltyDamageByType;
};

function resolveTargetedSpellDamage(
  input: TargetedSpellDamageInput,
): BattleResolutionResult {
  const preparation = prepareTargetedSpellDamage(input);
  if (preparation.tag === "result") return preparation.result;
  return resolveTargetedSpellDamageLifecycle({
    ...input,
    ...preparation,
  });
}

function prepareTargetedSpellDamage(
  input: TargetedSpellDamageInput,
): TargetedSpellDamagePreparation {
  const damageRoll = input.fillSet.damageRoll;
  if (damageRoll == null) {
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (input.fillSet.sourceDamageRollPenaltyRolls.length > 0) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return {
        tag: "result",
        result: invalidResult(
          input.input.state,
          "invalidFill",
          "Source damage roll penalty does not match an active source-side damage penalty.",
        ),
      };
    }
    /* v8 ignore stop -- @preserve */
    return {
      tag: "result",
      result: needsHolesResult(input.input.state, input.input.subject, [
        spellDamageHole(input.invocation),
      ]),
    };
  }
  return prepareTargetedSpellDamageWithRoll({
    ...input,
    damageRoll,
  });
}

function targetedSpellReleaseAttackRoll(
  input: TargetedSpellDamageInput,
): ReturnType<typeof attackRollThatStands> | undefined {
  if (
    input.invocation.procedure !== "spellAttackDamage" &&
    input.invocation.procedure !== "spatialMeleeSpellAttackProxy"
  ) {
    return undefined;
  }
  const attackRoll = input.fillSet.attackRoll;
  return attackRoll == null
    ? undefined
    : attackRollThatStands(
        attackRollAfterAcceptedReductions({
          state: input.input.state,
          subject: input.input.subject,
          holeId: ATTACK_ROLL_HOLE_ID,
          attackRoll,
        }),
      );
}

function prepareTargetedSpellDamageWithRoll(
  input: TargetedSpellDamageWithRollInput,
): TargetedSpellDamagePreparation {
  const releaseDamageBaseState =
    input.releaseResolutionStateAfterHitUses ?? input.input.state;
  const effectiveReleaseAttackRoll = targetedSpellReleaseAttackRoll(input);
  const critical =
    effectiveReleaseAttackRoll !== undefined &&
    spellAttackRollHitIsCritical({
      battle: input.input.state,
      roll: effectiveReleaseAttackRoll,
      hit: true,
      attackerId: input.input.subject.actorId,
      target: input.target,
      invocation: input.invocation,
      targetSpatialFacts: input.fillSet.targetSpatialFacts,
    });
  const damageValidation = validateSpellDamageFill(
    input.damageRoll,
    input.invocation,
    critical,
    input.spellTargetDamageRiders,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (damageValidation !== null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return {
      tag: "result",
      result: invalidResult(input.input.state, "invalidFill", damageValidation),
    };
  }
  /* v8 ignore stop -- @preserve */
  // The release offers no Empowered Spell reroll, so it rejects one.
  const withRollOptions = spellAttackDamageWithRollOptionsWithoutReroll(
    input.input.state.combatants.get(input.input.subject.actorId),
    input.invocation,
    input.damageRoll,
    releaseRiderDamageRollAbilityModifierOptions(input),
  );
  if (withRollOptions.tag === "invalid") {
    return {
      tag: "result",
      result: invalidResult(
        input.input.state,
        "invalidFill",
        withRollOptions.message,
      ),
    };
  }
  const invocation = withRollOptions.invocation;
  const spellTargetDamageRiders = spellTargetDamageRidersWithAbilityModifiers(
    spellOwnDamageGroupCount(input.invocation),
    input.spellTargetDamageRiders,
    withRollOptions.additions,
  );
  const spellDamageByType = spellDamageByTypeForTarget(
    releaseDamageBaseState,
    invocation,
    input.damageRoll,
    "full",
    spellTargetDamageRiders,
    critical,
  );
  const sourcePreparation = resolveTargetedSpellSourceDamagePreparation({
    ...input,
    invocation,
    releaseDamageBaseState,
    spellDamageByType,
  });
  if (sourcePreparation.tag === "result") return sourcePreparation;
  return {
    tag: "ready",
    invocation,
    spellTargetDamageRiders,
    damageRoll: input.damageRoll,
    releaseDamageBaseState,
    critical,
    sourceDamageRollPenaltyRoll: sourcePreparation.sourceDamageRollPenaltyRoll,
    sourcePenaltyDamageByType: sourcePreparation.sourcePenaltyDamageByType,
  };
}

function resolveTargetedSpellSourceDamagePreparation(
  input: TargetedSpellDamageWithRollInput & {
    readonly releaseDamageBaseState: BattleState;
    readonly spellDamageByType: TargetedSpellDamageByType;
  },
): TargetedSpellSourceDamagePreparation {
  const damageSource = input.releaseDamageBaseState.combatants.get(
    input.input.subject.actorId,
  );
  const expectedSourcePenaltyHole =
    sourceDamageRollPenaltyRollHoleForDamageRoll(
      damageSource,
      input.spellDamageByType,
      input.damageRoll.holeId,
    );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    unexpectedSourceDamageRollPenaltyRoll(
      input.fillSet.sourceDamageRollPenaltyRolls,
      expectedSourcePenaltyHole === null ? [] : [expectedSourcePenaltyHole],
    ) !== undefined
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return {
      tag: "result",
      result: invalidResult(
        input.input.state,
        "invalidFill",
        "Source damage roll penalty does not match an active source-side damage penalty.",
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  const sourceDamageRollPenaltyRoll = sourceDamageRollPenaltyRollForDamageRoll(
    input.fillSet.sourceDamageRollPenaltyRolls,
    damageSource,
    input.spellDamageByType,
    input.damageRoll.holeId,
  );
  const sourcePenalty = applyAvailableSourceDamageRollPenalty(
    damageSource,
    input.spellDamageByType,
    input.damageRoll.holeId,
    sourceDamageRollPenaltyRoll,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (sourcePenalty.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return {
      tag: "result",
      result: invalidResult(
        input.input.state,
        "invalidFill",
        damageRollAdjustmentRefusal(
          sourcePenalty,
          "Source damage roll penalty does not match an active source-side damage penalty.",
        ),
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  if (sourcePenalty.tag === "needsHoles") {
    return {
      tag: "result",
      result: needsHolesResult(input.input.state, input.input.subject, [
        ...sourcePenalty.holes,
      ]),
    };
  }
  return {
    tag: "ready",
    sourceDamageRollPenaltyRoll,
    sourcePenaltyDamageByType: sourcePenalty.damageByType,
  };
}

type TargetedSpellDamageAmountInput = Pick<
  TargetedSpellDamageLifecycleInput,
  | "input"
  | "fillSet"
  | "target"
  | "releaseDamageBaseState"
  | "damageRoll"
  | "shovePushes"
> & { readonly spellDamageAmount: number };

type TargetedSpellConcentrationPreparation =
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | {
      readonly tag: "ready";
      readonly concentrationFill: ReturnType<
        typeof concentrationSavingThrowFillFor
      >;
      readonly concentrationLifecycleFills: TargetedSpellReleaseFillSet["concentrationSavingThrows"];
    };

type TargetedSpellStagedConditionPreparation =
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | {
      readonly tag: "ready";
      readonly stagedConditionLifecycleFills: TargetedSpellReleaseFillSet["saveGatedConditionWithRepeatDamageRepeatSaves"];
    };

type TargetedSpellDamageDispositionPreparation =
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | {
      readonly tag: "ready";
      readonly damageDisposition: ReturnType<typeof damageDispositionForTarget>;
    };

type TargetedSpellDamageResolvedLifecycleInput =
  TargetedSpellDamageAmountInput & {
    readonly critical: boolean;
    readonly sourceDamageRollPenaltyRoll:
      | TargetedSpellSourceDamagePenaltyRoll
      | undefined;
    readonly spellDamageReductionRoll:
      | TargetedSpellReleaseFillSet["spellDamageReductionRolls"][number]
      | undefined;
    readonly spellTargetDamageRiders: readonly SpellTargetDamageRider[];
    readonly concentrationFill: ReturnType<
      typeof concentrationSavingThrowFillFor
    >;
    readonly concentrationLifecycleFills: TargetedSpellReleaseFillSet["concentrationSavingThrows"];
    readonly damageDisposition: ReturnType<typeof damageDispositionForTarget>;
    readonly stagedConditionLifecycleFills: TargetedSpellReleaseFillSet["saveGatedConditionWithRepeatDamageRepeatSaves"];
    readonly invocation: TargetedSpellReleaseInvocation;
  };

function resolveTargetedSpellConcentrationLifecycle(
  input: TargetedSpellDamageAmountInput,
): TargetedSpellConcentrationPreparation {
  const concentrationSave = concentrationSavingThrowHole(
    input.releaseDamageBaseState,
    input.target,
    input.spellDamageAmount,
  );
  const concentrationLifecycleHoles =
    damageLifecycleConcentrationSavingThrowHoles({
      state: input.releaseDamageBaseState,
      target: input.target,
      damageAmount: input.spellDamageAmount,
    });
  const concentrationLifecycleFills = fillsMatchingHoleIds(
    input.fillSet.concentrationSavingThrows,
    concentrationLifecycleHoles,
  );
  const concentrationFill =
    concentrationSave === null
      ? undefined
      : concentrationSavingThrowFillFor(
          concentrationLifecycleFills,
          concentrationSave,
        );
  const concentrationSaveCheck =
    damageLifecycleConcentrationSavingThrowFillCheck({
      state: input.releaseDamageBaseState,
      target: input.target,
      damageAmount: input.spellDamageAmount,
      fills: input.fillSet.concentrationSavingThrows,
    });
  if (concentrationSaveCheck.tag === "needsHoles") {
    return {
      tag: "result",
      result: needsHolesResult(input.input.state, input.input.subject, [
        ...concentrationSaveCheck.holes,
      ]),
    };
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (concentrationSaveCheck.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return {
      tag: "result",
      result: invalidResult(
        input.input.state,
        "invalidFill",
        concentrationSaveCheck.message,
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  return {
    tag: "ready",
    concentrationFill,
    concentrationLifecycleFills,
  };
}

function resolveTargetedSpellStagedConditionLifecycle(
  input: TargetedSpellDamageAmountInput,
): TargetedSpellStagedConditionPreparation {
  const stagedConditionSaveCheck =
    damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck({
      state: input.releaseDamageBaseState,
      target: input.target,
      damageAmount: input.spellDamageAmount,
      fills: input.fillSet.saveGatedConditionWithRepeatDamageRepeatSaves,
      damageOccurrenceKey: saveGatedConditionDamageOccurrenceKeyForHole(
        input.damageRoll.holeId,
      ),
    });
  if (stagedConditionSaveCheck.tag === "needsHoles") {
    return {
      tag: "result",
      result: needsHolesResult(input.input.state, input.input.subject, [
        ...stagedConditionSaveCheck.holes,
      ]),
    };
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (stagedConditionSaveCheck.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return {
      tag: "result",
      result: invalidResult(
        input.input.state,
        "invalidFill",
        stagedConditionSaveCheck.message,
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  return {
    tag: "ready",
    stagedConditionLifecycleFills: fillsMatchingHoleIds(
      input.fillSet.saveGatedConditionWithRepeatDamageRepeatSaves,
      stagedConditionSaveCheck.holes,
    ),
  };
}

function resolveTargetedSpellDamageDisposition(
  input: TargetedSpellDamageAmountInput,
): TargetedSpellDamageDispositionPreparation {
  const damageDispositionHole = zeroHitPointReplacementDispositionHole({
    state: input.releaseDamageBaseState,
    damageSourceId: input.input.subject.actorId,
    target: input.target,
    damageAmount: input.spellDamageAmount,
  });
  const damageDispositionValidation = damageDispositionFillsValidation({
    holes: damageDispositionHole === null ? [] : [damageDispositionHole],
    fills: input.fillSet.damageDispositions,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (damageDispositionValidation !== null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return {
      tag: "result",
      result: invalidResult(
        input.input.state,
        "invalidFill",
        damageDispositionValidation,
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  if (
    damageDispositionHole !== null &&
    damageDispositionFillFor(
      input.fillSet.damageDispositions,
      damageDispositionHole,
    ) === undefined
  ) {
    return {
      tag: "result",
      result: needsHolesResult(input.input.state, input.input.subject, [
        damageDispositionHole,
      ]),
    };
  }
  return {
    tag: "ready",
    damageDisposition: damageDispositionForTarget(
      damageDispositionHole === null ? [] : [damageDispositionHole],
      input.fillSet.damageDispositions,
      input.target.combatantId,
    ),
  };
}

function resolveTargetedSpellDamageLifecycle(
  lifecycleInput: TargetedSpellDamageLifecycleInput,
): BattleResolutionResult {
  const {
    input,
    invocation,
    fillSet,
    target,
    spellTargetDamageRiders,
    releaseDamageBaseState,
    critical,
    sourceDamageRollPenaltyRoll,
    sourcePenaltyDamageByType,
  } = lifecycleInput;
  const reduction = spellDamageReductionRollCheck(
    target,
    sourcePenaltyDamageByType,
    fillSet.spellDamageReductionRolls,
  );
  if (reduction.tag === "needsHoles")
    return needsHolesResult(input.state, input.subject, [...reduction.holes]);
  if (reduction.tag === "invalid")
    return invalidResult(input.state, "invalidFill", reduction.message);
  const spellDamageAmount = damageAmountByTypeAfterTargetAdjustments(
    input.state,
    reduction.target,
    reduction.damageByType,
  );
  const damageAmountInput = {
    input,
    fillSet,
    target,
    releaseDamageBaseState,
    damageRoll: lifecycleInput.damageRoll,
    spellDamageAmount,
    ...optionalProperty("shovePushes", lifecycleInput.shovePushes),
  } satisfies TargetedSpellDamageAmountInput;
  const concentrationPreparation =
    resolveTargetedSpellConcentrationLifecycle(damageAmountInput);
  if (concentrationPreparation.tag === "result") {
    return concentrationPreparation.result;
  }
  const dispositionPreparation =
    resolveTargetedSpellDamageDisposition(damageAmountInput);
  if (dispositionPreparation.tag === "result") {
    return dispositionPreparation.result;
  }
  const stagedConditionPreparation =
    resolveTargetedSpellStagedConditionLifecycle(damageAmountInput);
  if (stagedConditionPreparation.tag === "result") {
    return stagedConditionPreparation.result;
  }
  return applyTargetedSpellDamageLifecycle({
    ...damageAmountInput,
    invocation,
    critical,
    sourceDamageRollPenaltyRoll,
    spellDamageReductionRoll: reduction.roll,
    spellTargetDamageRiders,
    concentrationFill: concentrationPreparation.concentrationFill,
    concentrationLifecycleFills:
      concentrationPreparation.concentrationLifecycleFills,
    damageDisposition: dispositionPreparation.damageDisposition,
    stagedConditionLifecycleFills:
      stagedConditionPreparation.stagedConditionLifecycleFills,
  });
}

function applyTargetedSpellDamageLifecycle(
  input: TargetedSpellDamageResolvedLifecycleInput,
): BattleResolutionResult {
  const application = spellDamageApplication(
    input.releaseDamageBaseState,
    input.target.combatantId,
    input.invocation,
    input.damageRoll,
    input.critical,
    {
      concentrationSavingThrow: input.concentrationFill,
      linkedDefenseResistanceDamageShareConcentrationSavingThrows:
        input.concentrationLifecycleFills,
      damageDisposition: input.damageDisposition,
      spellTargetDamageRiders: input.spellTargetDamageRiders,
      sourceDamageRollPenaltyRoll: input.sourceDamageRollPenaltyRoll,
      spellDamageReductionRoll: input.spellDamageReductionRoll,
      saveGatedConditionDamageRepeatSave: {
        kind: "repeatSave",
        fills: input.stagedConditionLifecycleFills,
        occurrenceKey: saveGatedConditionDamageOccurrenceKeyForHole(
          input.damageRoll.holeId,
        ),
      },
      damageSourceId: input.input.subject.actorId,
      spatialFacts: input.fillSet.targetSpatialFacts,
    },
  );
  const damage = resolveSpellDamageApplication(application, {
    state: input.releaseDamageBaseState,
    damageEventHoleId: input.damageRoll.holeId,
    fills: input.input.fills,
  });
  if (damage.tag === "needsHoles")
    return needsHolesResult(
      input.input.state,
      input.input.subject,
      damage.holes,
    );
  if (damage.tag === "invalid")
    return invalidResult(input.input.state, "invalidFill", damage.message);
  const damaged = stateWithSpellAttackRiderDamageRollAbilityModifierUses(
    damage.state,
    spellOwnDamageGroupCount(input.invocation),
    input.spellTargetDamageRiders,
    input.damageRoll,
  );
  const effected = applyCreatureSpellAttackHitEffects(
    damaged,
    input.input.subject.actorId,
    input.target.combatantId,
    input.invocation,
  );
  const resolvedState = {
    ...effected,
    currentTurnResources: clearPendingAttackRollMissToHitReplacementSelection(
      effected.currentTurnResources,
      input.input.subject.actorId,
    ),
  };
  return afterReleasedSpellDamage(input, resolvedState);
}

/**
 * The Reactions to a readied spell's damage, or the resolved release. A
 * Glyph of Warding's stored spell opens no window here.
 */
function afterReleasedSpellDamage(
  input: TargetedSpellDamageResolvedLifecycleInput,
  state: BattleState,
): BattleResolutionResult {
  return goesOffAsReaction(input.input)
    ? openSpellAttackAfterDamageWindow({
        input: input.input,
        state,
        ...releasedSpellDamage(input),
        deferredMarkedSecondary: undefined,
      })
    : {
        tag: "resolved",
        state,
        snapshot: snapshotBattle(state),
        ...optionalProperty("shovePushes", input.shovePushes),
      };
}

/** The released spell's damage to its target, which Reactions can answer. */
function releasedSpellDamage(input: TargetedSpellDamageResolvedLifecycleInput) {
  const casterId = input.input.subject.actorId;
  const damagedId = input.target.combatantId;
  const shovePushes = input.shovePushes ?? [];
  return {
    shovePushes,
    primaryEvent: {
      damageSourceId: casterId,
      damagedId,
      damageAmount: toDamageAmount(input.spellDamageAmount),
      reactionSpellTargetFacts: reactionSpellTargetFactsForAfterDamage({
        facts: input.fillSet.targetSpatialFacts,
        damagedId,
        damageSourceId: casterId,
      }),
      ...distanceAfterCantripPushes({
        casterId,
        damagedId,
        facts: input.fillSet.targetSpatialFacts,
        pushes: shovePushes,
      }),
    },
  };
}
