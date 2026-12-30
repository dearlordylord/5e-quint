import { spendConfiguredSpellCastResources } from "./spell-active-effect-resolution.ts";
import type { CharacterBattleMetamagicOptionFact } from "../character-battle-resource-execution.ts";
import { spellCastingTimeResourceForSpellCast } from "./spells-resolve-resources.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-object-contact-damage
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ray-of-enfeeblement-damage-penalty
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-magic-suppression-magical-effect-interdiction
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.HEAT_METAL_OBJECT_CONTACT_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.ANTIMAGIC_FIELD_MAGICAL_EFFECT_INTERDICTION

import { creatureIsMistCloud } from "../active-effect/mist-cloud-form.ts";
import type { SpellCurseDamageRider } from "../active-effect/types.ts";
import {
  resolveSpellDamageRollWithCurses,
  spellCurseDamageRidersForTargets,
  spellCurseDamageTo,
  withSpellCurseDamageRiders,
} from "./spell-curse-damage.ts";
import { savingThrowTargetModifiers } from "./saving-throw-modifier-collector.ts";
import { saveDcForQuestion } from "./spell-save-dc.ts";
import {
  nonEmptyArrayProperty,
  optionalProperty,
} from "../optional-property.ts";
import { spendActivationResource } from "@dnd/shared-algebras/action-economy-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  damageAmount as toDamageAmount,
  type DamageType,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import { Result } from "effect";
import { isReadonlyArrayNonEmpty } from "effect/Array";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";
import { characterExecutionWithObjectContactDamageRepeat } from "../character-execution-queries.ts";
import type { ObjectContactDamageRepeatSpellProcedureExecution } from "../character-execution.ts";
import {
  type ActionSpellBattleResolutionInput,
  type BattleAfterDamageEvent,
  type BattleActiveEffect,
  type BattleCreatureState,
  type BattleDroppedObjectOutcome,
  type BattleHoleId,
  type BattleOrdinaryHole,
  type BattleObjectContactSavingThrowOutcomeHole,
  type BattleObjectContactTargetSpatialFact,
  type BattleObjectDropResolutionHole,
  type BattleResolutionResult,
  type BattleRolledDiceFill,
  type BattleState,
  type BattleExecutableSpellInvocation,
  type BonusActionSpellBattleResolutionInput,
  type ObjectContactPenaltyActiveEffect,
  type SupportedSpellInvocation,
} from "../battle-state-execution.ts";
import {
  maybeOpenSpellCastInterruptWindow,
  openAfterDamageSequenceInterruptWindow,
} from "./interrupt-execution.ts";
import { spellReplayContinuation } from "./spell-reaction-continuation.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import type { BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import {
  type BattleEffectExecutionRef,
  type BattleObjectId,
  type BattleProcedureExecutionRef,
  type CombatantId,
} from "../identity.ts";
import {
  damageDispositionFillFor,
  damageDispositionFillsValidation,
  damageDispositionForTarget,
  zeroHitPointReplacementDispositionHole,
} from "./attack-damage-apply.ts";
import {
  concentrationSavingThrowHole,
  damageLifecycleConcentrationSavingThrowHoles,
  damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck,
  damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveHoles,
  fillsMatchingHoleIds,
} from "./damage-apply.ts";
import { saveGatedConditionDamageOccurrenceKeyForHoleTarget } from "./staged-condition-repeat-save.ts";
import {
  battleDamageTargets,
  type BattleDamageTarget,
} from "./damage-target-projection.ts";
import {
  resolveDamageRelationshipSequence,
  pendingDamageRelationshipResult,
} from "./damage-relationship-decisions.ts";
import { deduplicateBattleHolesById } from "./hole-helpers.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import { reactionSpellTargetFactsForAfterDamage } from "./reaction-triggered-spells.ts";
import { battleStateAfterTargetActionEarlyEndForActor } from "./targeting-save-interdiction.ts";
import {
  spellCastInterruptFrame,
  spellCastMetamagicApplicationsInput,
} from "./spell-cast-interrupt-frame.ts";
import {
  damageRollAdjustmentRefusal,
  applyAvailableSourceDamageRollPenalty,
  sourceDamageRollPenaltyRollHoleForDamageRoll,
  sourceDamageRollPenaltyRollForDamageRoll,
  unexpectedSourceDamageRollPenaltyRoll,
  damageByTypeWithCurseDamage,
  damageTakenByTarget,
  spellDamageReductionRollChecks,
  type DamageTaken,
  type SpellDamageReductionConsumption,
} from "./damage-helpers.ts";
import {
  resolvedSpellDamageApplication,
  spellDamageByTypeForTarget,
  spellDamageHole,
  validateSpellDamageFill,
} from "./spells-damage-fills.ts";
import {
  spellDamageRollAbilityModifierOptions,
  spellDamageRollAbilityModifierResolution,
  spellDamageRollWithAbilityModifiers,
  type SpellDamageRollAbilityModifierAddition,
  type SpellDamageRollAbilityModifierOptions,
  withSpellDamageRollAbilityModifierOptions,
} from "./spell-damage-roll-ability-modifier.ts";
import {
  laterSpellDamageRollAbilityModifierOptions,
  type LaterSpellDamageRollSource,
  stateWithLaterSpellDamageRollAbilityModifierUses,
} from "./spell-damage-roll-ability-modifier-uses.ts";
import { currentTurnAnchor } from "./spell-casting-turn.ts";
import { spellInvocationEffectiveSpellLevel } from "./spells-effective-level.ts";
import { type SpellFillSet } from "./spells-resolve-fill-set.ts";
import { concentrationSavingThrowFillFor } from "./spells-resolve-fill-helpers.ts";
import {
  spellManufacturedMetalObjectTargetFact,
  objectContactDamageSourceProcedureRef,
  spellObjectContactTargetsHole,
  spellObjectContactTargetsHoleId,
  spellObjectTargetHole,
} from "./spells-targeting.ts";
import {
  magicSuppressionOngoingSpellEffectRefForActiveEffect,
  ongoingSpellEffectSuppressedByMagicSuppressionEmanation,
} from "./magic-suppression-ongoing-effect.ts";
import {
  SPELL_MAGICAL_EFFECT_SOURCE,
  magicalEffectTargetsInterdictionMessage,
} from "./magic-suppression-magical-effect-interdiction.ts";

type ObjectContactDamageInvocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: "objectContactDamage" }
>;
type ObjectContactDamageRepeatInvocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: "objectContactDamageRepeat" }
>;
type ObjectContactDamageAnyInvocation =
  | ObjectContactDamageInvocation
  | ObjectContactDamageRepeatInvocation;
type OkSpellFillSet = Extract<SpellFillSet, { readonly tag: "ok" }>;
type ObjectContactHoldingOrWearingRelation = Extract<
  BattleObjectContactTargetSpatialFact,
  { readonly kind: "spellObjectHoldingOrWearing" }
>["relation"];
type ObjectContactTargetSelection = {
  readonly tag: "ok";
  readonly targetIds: readonly CombatantId[];
  readonly spatialFacts: readonly BattleObjectContactTargetSpatialFact[];
  readonly holdingOrWearingByTarget: ReadonlyMap<
    CombatantId,
    ObjectContactHoldingOrWearingRelation
  >;
};
export function resolveObjectContactDamageSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation<ObjectContactDamageInvocation>;
  readonly fillSet: OkSpellFillSet;
  readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
}): BattleResolutionResult {
  const unrelatedFills = objectContactDamageUnrelatedFillsMessage(
    input.fillSet,
    { allowObjectTarget: true, allowSpellCastReactionFacts: true },
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (unrelatedFills !== null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.input.state, "invalidFill", unrelatedFills);
  }
  /* v8 ignore stop -- @preserve */
  if (input.fillSet.objectTarget === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      spellObjectTargetHole(input.actorId, input.invocation),
    ]);
  }
  const objectTarget = input.fillSet.objectTarget;
  const metalFact = spellManufacturedMetalObjectTargetFact(
    objectTarget.spatialFacts.filter(
      (
        fact,
      ): fact is Extract<
        (typeof objectTarget.spatialFacts)[number],
        { readonly kind: "spellManufacturedMetalObjectTarget" }
      > => fact.kind === "spellManufacturedMetalObjectTarget",
    ),
    input.actorId,
    objectTarget.objectId,
    input.invocation,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (metalFact === null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Object-contact damage requires a visible manufactured metal object within spell range.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const contactSelection = validateObjectContactTargets({
    state: input.input.state,
    actorId: input.actorId,
    objectId: objectTarget.objectId,
    invocation: input.invocation,
    fillSet: input.fillSet,
    requiresObjectWithinRange: false,
  });
  if (contactSelection.tag === "needsHoles") {
    return needsHolesResult(input.input.state, input.input.subject, [
      contactSelection.hole,
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (contactSelection.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      contactSelection.message,
    );
  }
  /* v8 ignore stop -- @preserve */

  const spellCastReactionWindow = maybeOpenSpellCastInterruptWindow(
    input.input.state,
    spellCastInterruptFrame({
      casterId: input.actorId,
      invocation: input.invocation,
      targetIds: contactSelection.targetIds,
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

  // The damage roll is asked for as the cast leaves things, so a spell the
  // caster's new Concentration ends adds nothing to it.
  if (contactSelection.targetIds.length > 0) {
    const spentResources = spendConfiguredSpellCastResources({
      resolution: input,
      state: input.input.state,
    });
    /* v8 ignore start -- @preserve -- Spell-spend admission immediately precedes this commit; interrupted continuations redispatch through admission. */
    if (spentResources.tag === "invalid") {
      return spentResources;
    }
    /* v8 ignore stop -- @preserve */
    const stagedEffect = applyObjectContactDamageActiveEffect({
      state: spentResources.state,
      actorId: input.actorId,
      objectId: objectTarget.objectId,
      invocation: input.invocation,
    });
    const damageResolution = resolveObjectContactDamage({
      state: stagedEffect,
      needsHolesState: input.input.state,
      errorState: input.input.state,
      subject: input.input.subject,
      fillSet: input.fillSet,
      actorId: input.actorId,
      invocation: input.invocation,
      objectId: objectTarget.objectId,
      targetIds: contactSelection.targetIds,
      contactFacts: contactSelection.spatialFacts,
      holdingOrWearingByTarget: contactSelection.holdingOrWearingByTarget,
      abilityModifierOptions: objectContactDamageAbilityModifierOptions(
        input.input.state.combatants.get(input.actorId),
        input.invocation,
      ),
    });
    if (damageResolution.tag !== "resolved") {
      return damageResolution;
    }
    return finishObjectContactDamageResolution({
      state: damageResolution.state,
      subject: input.input.subject,
      events: damageResolution.events,
      droppedObjects: damageResolution.droppedObjects,
      ...optionalProperty(
        "handledInterruptTrigger",
        input.input.handledInterruptTrigger,
      ),
    });
  }

  const damageResolution = resolveObjectContactDamage({
    state: input.input.state,
    errorState: input.input.state,
    subject: input.input.subject,
    fillSet: input.fillSet,
    actorId: input.actorId,
    invocation: input.invocation,
    objectId: objectTarget.objectId,
    targetIds: contactSelection.targetIds,
    contactFacts: contactSelection.spatialFacts,
    holdingOrWearingByTarget: contactSelection.holdingOrWearingByTarget,
    abilityModifierOptions: objectContactDamageAbilityModifierOptions(
      input.input.state.combatants.get(input.actorId),
      input.invocation,
    ),
  });
  if (damageResolution.tag !== "resolved") {
    return damageResolution;
  }
  const spentResources = spendConfiguredSpellCastResources({
    resolution: input,
    state: damageResolution.state,
  });
  /* v8 ignore start -- @preserve -- No-contact resolution cannot change spell resources after admission; interrupted continuations redispatch through admission. */
  if (spentResources.tag === "invalid") {
    return spentResources;
  }
  /* v8 ignore stop -- @preserve */
  const effected = applyObjectContactDamageActiveEffect({
    state: spentResources.state,
    actorId: input.actorId,
    objectId: objectTarget.objectId,
    invocation: input.invocation,
  });
  return finishObjectContactDamageResolution({
    state: effected,
    subject: input.input.subject,
    events: damageResolution.events,
    droppedObjects: damageResolution.droppedObjects,
    ...optionalProperty(
      "handledInterruptTrigger",
      input.input.handledInterruptTrigger,
    ),
  });
}

export function resolveObjectContactDamageRepeatSpellAct(input: {
  readonly input: BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation<ObjectContactDamageRepeatInvocation>;
  readonly fillSet: OkSpellFillSet;
}): BattleResolutionResult {
  const unrelatedFills = objectContactDamageUnrelatedFillsMessage(
    input.fillSet,
    { allowObjectTarget: false, allowSpellCastReactionFacts: false },
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (unrelatedFills !== null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.input.state, "invalidFill", unrelatedFills);
  }
  /* v8 ignore stop -- @preserve */
  if (
    ongoingSpellEffectSuppressedByMagicSuppressionEmanation(
      input.input.state,
      magicSuppressionOngoingSpellEffectRefForActiveEffect(
        input.invocation.activeEffect,
      ),
    )
  ) {
    return invalidResult(
      input.input.state,
      "staleSubject",
      "Object-contact damage is suppressed by magic-suppression emanation.",
    );
  }
  const contactSelection = validateObjectContactTargets({
    state: input.input.state,
    actorId: input.actorId,
    objectId: input.invocation.activeEffect.objectId,
    invocation: input.invocation,
    fillSet: input.fillSet,
    requiresObjectWithinRange: true,
  });
  if (contactSelection.tag === "needsHoles") {
    return needsHolesResult(input.input.state, input.input.subject, [
      contactSelection.hole,
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (contactSelection.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      contactSelection.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  const actionState = battleStateAfterTargetActionEarlyEndForActor(
    input.input.state,
    input.actorId,
  );
  const repeatSource: LaterSpellDamageRollSource = {
    sourceCombatantId: input.actorId,
    sourceProcedureRef: input.invocation.activeEffect.sourceProcedureRef,
    castOn: input.invocation.activeEffect.startedOn,
  };
  const damageResolution = resolveObjectContactDamage({
    state: actionState,
    errorState: input.input.state,
    subject: input.input.subject,
    fillSet: input.fillSet,
    actorId: input.actorId,
    invocation: input.invocation,
    objectId: input.invocation.activeEffect.objectId,
    targetIds: contactSelection.targetIds,
    contactFacts: contactSelection.spatialFacts,
    holdingOrWearingByTarget: contactSelection.holdingOrWearingByTarget,
    abilityModifierOptions: laterSpellDamageRollAbilityModifierOptions(
      input.input.state,
      repeatSource,
      input.invocation.activeEffect.damage.damageType,
    ),
  });
  if (damageResolution.tag !== "resolved") {
    return damageResolution;
  }
  const recorded =
    input.fillSet.damageRoll === undefined
      ? damageResolution.state
      : stateWithLaterSpellDamageRollAbilityModifierUses(
          damageResolution.state,
          repeatSource,
          input.fillSet.damageRoll,
        );
  const spent = spendActivationResource(recorded.currentTurnResources, {
    kind: "bonusAction",
  });
  /* v8 ignore start -- @preserve -- Repeat admission proves this spend; damage lifecycle cannot consume the caster's Bonus Action, and interruptions redispatch. */
  if (Result.isFailure(spent)) {
    return invalidResult(
      input.input.state,
      "staleSubject",
      "Bonus Action spell is no longer available for the current actor.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return finishObjectContactDamageResolution({
    state: { ...recorded, currentTurnResources: spent.success },
    subject: input.input.subject,
    events: damageResolution.events,
    droppedObjects: damageResolution.droppedObjects,
    ...optionalProperty(
      "handledInterruptTrigger",
      input.input.handledInterruptTrigger,
    ),
  });
}

function validateObjectContactTargets(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly objectId: BattleObjectId;
  readonly invocation: BattleExecutableSpellInvocation<ObjectContactDamageAnyInvocation>;
  readonly fillSet: OkSpellFillSet;
  readonly requiresObjectWithinRange: boolean;
}):
  | {
      readonly tag: "needsHoles";
      readonly hole: ReturnType<typeof spellObjectContactTargetsHole>;
    }
  | { readonly tag: "invalid"; readonly message: string }
  | ObjectContactTargetSelection {
  const hole = spellObjectContactTargetsHole({
    state: input.state,
    sourceCombatantId: input.actorId,
    objectId: input.objectId,
    invocation: input.invocation,
    requiresObjectWithinRange: input.requiresObjectWithinRange,
  });
  const fill = input.fillSet.objectContactTargets;
  if (fill === undefined) {
    return { tag: "needsHoles", hole };
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    fill.holeId !==
    spellObjectContactTargetsHoleId({
      procedure: input.invocation.procedure,
      objectId: input.objectId,
    })
  ) {
    return {
      tag: "invalid",
      message:
        "Object-contact target fill must use the selected spell object-contact hole.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const targetIds = fill.targetIds;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (targetIds.length !== new Set(targetIds).size) {
    return {
      tag: "invalid",
      message: "Object-contact target fill must not repeat a combatant.",
    };
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (targetIds.some((targetId) => !input.state.combatants.has(targetId))) {
    return {
      tag: "invalid",
      message: "Object-contact targets must be combatants in this battle.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const antimagicInterdiction = magicalEffectTargetsInterdictionMessage({
    state: input.state,
    source: SPELL_MAGICAL_EFFECT_SOURCE,
    targetIds,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (antimagicInterdiction !== null) {
    return { tag: "invalid", message: antimagicInterdiction };
  }
  /* v8 ignore stop -- @preserve */
  const rangeFacts = fill.spatialFacts.filter(
    (
      fact,
    ): fact is Extract<
      BattleObjectContactTargetSpatialFact,
      { readonly kind: "spellObjectWithinSpellRange" }
    > => fact.kind === "spellObjectWithinSpellRange",
  );
  const matchingRangeFacts = rangeFacts.filter(
    (fact) =>
      fact.sourceCombatantId === input.actorId &&
      fact.sourceProcedureRef === hole.objectContact.sourceProcedureRef &&
      fact.objectId === input.objectId &&
      fact.rangeFeet ===
        (input.invocation.procedure === "objectContactDamageRepeat"
          ? input.invocation.activeEffect.rangeFeet
          : input.invocation.rangeFeet),
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.requiresObjectWithinRange && matchingRangeFacts.length !== 1) {
    return {
      tag: "invalid",
      message:
        "Repeated object-contact damage requires exactly one matching object-within-range witness.",
    };
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!input.requiresObjectWithinRange && rangeFacts.length > 0) {
    return {
      tag: "invalid",
      message:
        "Initial object-contact damage does not use an object-within-range repeat witness.",
    };
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (rangeFacts.length !== matchingRangeFacts.length) {
    return {
      tag: "invalid",
      message:
        "Object-within-range witness must match the selected spell object.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const contactFacts = fill.spatialFacts.filter(
    (
      fact,
    ): fact is Extract<
      BattleObjectContactTargetSpatialFact,
      { readonly kind: "spellObjectPhysicalContact" }
    > => fact.kind === "spellObjectPhysicalContact",
  );
  const selectedTargetIds = new Set(targetIds);
  const matchingContactFacts = contactFacts.filter(
    (fact) =>
      fact.sourceCombatantId === input.actorId &&
      fact.sourceProcedureRef === hole.objectContact.sourceProcedureRef &&
      fact.objectId === input.objectId &&
      selectedTargetIds.has(fact.targetId),
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (matchingContactFacts.length !== contactFacts.length) {
    return {
      tag: "invalid",
      message: "Physical-contact witnesses must match selected targets.",
    };
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    targetIds.some(
      (targetId) =>
        !matchingContactFacts.some((fact) => fact.targetId === targetId),
    )
  ) {
    return {
      tag: "invalid",
      message:
        "Every object-contact target must have a matching physical-contact witness.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const holdingOrWearingFacts = fill.spatialFacts.filter(
    (
      fact,
    ): fact is Extract<
      BattleObjectContactTargetSpatialFact,
      { readonly kind: "spellObjectHoldingOrWearing" }
    > => fact.kind === "spellObjectHoldingOrWearing",
  );
  const matchingHoldingOrWearingFacts = holdingOrWearingFacts.filter(
    (fact) =>
      fact.sourceCombatantId === input.actorId &&
      fact.sourceProcedureRef === hole.objectContact.sourceProcedureRef &&
      fact.objectId === input.objectId &&
      selectedTargetIds.has(fact.targetId),
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (matchingHoldingOrWearingFacts.length !== holdingOrWearingFacts.length) {
    return {
      tag: "invalid",
      message:
        "Holding-or-wearing witnesses must match selected object-contact targets.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const holdingOrWearingTargets = new Set(
    matchingHoldingOrWearingFacts.map((fact) => fact.targetId),
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (holdingOrWearingTargets.size !== matchingHoldingOrWearingFacts.length) {
    return {
      tag: "invalid",
      message:
        "Object-contact target fill must not repeat a holding-or-wearing witness for the same combatant.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const holdingOrWearingByTarget = new Map<
    CombatantId,
    ObjectContactHoldingOrWearingRelation
  >(
    matchingHoldingOrWearingFacts.map((fact) => [fact.targetId, fact.relation]),
  );
  return {
    tag: "ok",
    targetIds,
    spatialFacts: fill.spatialFacts,
    holdingOrWearingByTarget,
  };
}

function resolveObjectContactDamage(input: {
  readonly state: BattleState;
  readonly needsHolesState?: BattleState;
  readonly errorState: BattleState;
  readonly subject:
    | ActionSpellBattleResolutionInput["subject"]
    | BonusActionSpellBattleResolutionInput["subject"];
  readonly fillSet: OkSpellFillSet;
  readonly actorId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation<ObjectContactDamageAnyInvocation>;
  readonly objectId: BattleObjectId;
  readonly targetIds: readonly CombatantId[];
  readonly contactFacts: readonly BattleObjectContactTargetSpatialFact[];
  readonly holdingOrWearingByTarget: ReadonlyMap<
    CombatantId,
    ObjectContactHoldingOrWearingRelation
  >;
  /** The ability modifiers the caster's features can add to the damage roll. */
  readonly abilityModifierOptions: SpellDamageRollAbilityModifierOptions;
}):
  | {
      readonly tag: "resolved";
      readonly state: BattleState;
      readonly events: readonly BattleAfterDamageEvent[];
      readonly droppedObjects: readonly BattleDroppedObjectOutcome[];
    }
  | Extract<
      BattleResolutionResult,
      { readonly tag: "needsHoles" | "invalid" }
    > {
  const needsHolesState = input.needsHolesState ?? input.state;
  if (input.targetIds.length === 0) {
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (
      input.fillSet.damageRoll !== undefined ||
      input.fillSet.concentrationSavingThrows.length > 0 ||
      input.fillSet.damageDispositions.length > 0 ||
      input.fillSet.saveGatedConditionWithRepeatDamageRepeatSaves.length > 0 ||
      input.fillSet.objectContactSavingThrowOutcome !== undefined ||
      input.fillSet.objectDropResolution !== undefined ||
      input.fillSet.sourceDamageRollPenaltyRolls.length +
        input.fillSet.spellDamageReductionRolls.length >
        0
    ) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.errorState,
        "invalidFill",
        "Object-contact damage fills are not valid when no contact creatures are selected.",
      );
    }
    /* v8 ignore stop -- @preserve */
    return {
      tag: "resolved",
      state: input.state,
      events: [],
      droppedObjects: [],
    };
  }
  const damageRoll = input.fillSet.damageRoll;
  const curseRiders = spellCurseDamageRidersForTargets(
    input.state,
    input.actorId,
    input.targetIds,
  );
  if (damageRoll === undefined) {
    return needsHolesResult(needsHolesState, input.subject, [
      objectContactDamageRollHole(
        input.invocation,
        input.abilityModifierOptions,
        curseRiders,
      ),
    ]);
  }
  const damageRollResolution = objectContactDamageRollResolution(
    input.invocation,
    input.abilityModifierOptions,
    damageRoll,
    curseRiders,
  );
  if (damageRollResolution.tag === "invalid") {
    return invalidResult(
      input.errorState,
      "invalidFill",
      damageRollResolution.message,
    );
  }
  const sourceCombatant = input.state.combatants.get(input.actorId);
  const damageTargets = battleDamageTargets({
    state: input.state,
    targetIds: input.targetIds,
    damageForTarget: () =>
      spellDamageByTypeForTarget(
        input.state,
        damageRollResolution.invocation,
        damageRollResolution.ownRoll,
      ),
  });
  const expectedSourcePenaltyHoles = damageTargets.flatMap(
    ({ damage: damageByType }) => {
      const hole = sourceDamageRollPenaltyRollHoleForDamageRoll(
        sourceCombatant,
        damageByType,
        damageRoll.holeId,
      );
      return hole === null ? [] : [hole];
    },
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    unexpectedSourceDamageRollPenaltyRoll(
      input.fillSet.sourceDamageRollPenaltyRolls,
      expectedSourcePenaltyHoles,
    ) !== undefined
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.errorState,
      "invalidFill",
      "Source damage roll penalty does not match an active source-side damage penalty.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const lowered = objectContactDamageAfterLoweringDice({
    state: input.state,
    fillSet: input.fillSet,
    sourceCombatant,
    damageRollHoleId: damageRoll.holeId,
    curseDamage: damageRollResolution.curseDamage,
    damageTargets,
  });
  if (lowered.tag === "invalid")
    return invalidResult(input.errorState, "invalidFill", lowered.message);
  if (lowered.tag === "needsHoles")
    return needsHolesResult(needsHolesState, input.subject, lowered.holes);
  const resolvedDamageTargets = lowered.targets;
  const concentrationSaves = resolvedDamageTargets.flatMap(
    ({ target, damage }) =>
      damageLifecycleConcentrationSavingThrowHoles({
        state: input.state,
        target,
        damageAmount: damage.damageAmount,
      }),
  );
  const missingConcentrationSaves = concentrationSaves.filter(
    (concentrationSave) =>
      concentrationSavingThrowFillFor(
        input.fillSet.concentrationSavingThrows,
        concentrationSave,
      ) === undefined,
  );
  if (isReadonlyArrayNonEmpty(missingConcentrationSaves)) {
    return needsHolesResult(
      needsHolesState,
      input.subject,
      missingConcentrationSaves,
    );
  }
  const concentrationSaveIds = new Set<BattleHoleId>(
    concentrationSaves.map((hole) => hole.holeId),
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fillSet.concentrationSavingThrows.some(
      (fill) => !concentrationSaveIds.has(fill.holeId),
    )
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.errorState,
      "invalidFill",
      "Concentration Saving Throw fill is only valid for a concentrating damaged target.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const damageDispositionHoles = resolvedDamageTargets.flatMap(
    ({ target, damage }) => {
      const hole = zeroHitPointReplacementDispositionHole({
        state: input.state,
        damageSourceId: input.actorId,
        target,
        damageAmount: damage.damageAmount,
      });
      return hole === null ? [] : [hole];
    },
  );
  const damageDispositionValidation = damageDispositionFillsValidation({
    holes: damageDispositionHoles,
    fills: input.fillSet.damageDispositions,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (damageDispositionValidation !== null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.errorState,
      "invalidFill",
      damageDispositionValidation,
    );
  }
  /* v8 ignore stop -- @preserve */
  const missingDamageDispositionHoles: BattleOrdinaryHole[] =
    damageDispositionHoles.filter(
      (hole) =>
        damageDispositionFillFor(input.fillSet.damageDispositions, hole) ===
        undefined,
    );
  if (isReadonlyArrayNonEmpty(missingDamageDispositionHoles)) {
    return needsHolesResult(
      needsHolesState,
      input.subject,
      missingDamageDispositionHoles,
    );
  }
  const stagedConditionSaveChecks = resolvedDamageTargets.map(
    ({ target, damage }) => {
      const holes =
        damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveHoles({
          state: input.state,
          target,
          damageAmount: damage.damageAmount,
          damageOccurrenceKey:
            saveGatedConditionDamageOccurrenceKeyForHoleTarget({
              holeId: damageRoll.holeId,
              targetId: target.combatantId,
            }),
        });
      return damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck(
        {
          state: input.state,
          target,
          damageAmount: damage.damageAmount,
          fills: fillsMatchingHoleIds(
            input.fillSet.saveGatedConditionWithRepeatDamageRepeatSaves,
            holes,
          ),
          damageOccurrenceKey:
            saveGatedConditionDamageOccurrenceKeyForHoleTarget({
              holeId: damageRoll.holeId,
              targetId: target.combatantId,
            }),
        },
      );
    },
  );
  const invalidStagedConditionSaveCheck = stagedConditionSaveChecks.find(
    (check) => check.tag === "invalid",
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (invalidStagedConditionSaveCheck?.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.errorState,
      "invalidFill",
      invalidStagedConditionSaveCheck.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  const missingStagedConditionSaveHoles: BattleOrdinaryHole[] =
    stagedConditionSaveChecks.flatMap((check) =>
      check.tag === "needsHoles"
        ? check.holes.map((hole): BattleOrdinaryHole => hole)
        : [],
    );
  if (isReadonlyArrayNonEmpty(missingStagedConditionSaveHoles)) {
    return needsHolesResult(
      needsHolesState,
      input.subject,
      missingStagedConditionSaveHoles,
    );
  }
  const stagedConditionSaveHoleIds = new Set<BattleHoleId>(
    stagedConditionSaveChecks.flatMap((check) =>
      check.tag === "invalid" ? [] : check.holes.map((hole) => hole.holeId),
    ),
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fillSet.saveGatedConditionWithRepeatDamageRepeatSaves.some(
      (fill) => !stagedConditionSaveHoleIds.has(fill.holeId),
    )
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.errorState,
      "invalidFill",
      "damage-triggered repeat-save condition damage repeat save fill must match a requested damaged target.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const damagedHoldingOrWearingTargets =
    objectContactDamagedHoldingOrWearingTargets({
      damageTargets: resolvedDamageTargets,
      holdingOrWearingByTarget: input.holdingOrWearingByTarget,
    });
  const objectContactSaveHole = objectContactSavingThrowOutcomeHole({
    state: input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    objectId: input.objectId,
    targets: damagedHoldingOrWearingTargets,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    objectContactSaveHole === null &&
    input.fillSet.objectContactSavingThrowOutcome !== undefined
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.errorState,
      "invalidFill",
      "Object-contact saving throw outcome is only valid for a damaged creature holding or wearing the spell object.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (
    objectContactSaveHole !== null &&
    input.fillSet.objectContactSavingThrowOutcome === undefined
  ) {
    return needsHolesResult(needsHolesState, input.subject, [
      objectContactSaveHole,
    ]);
  }
  if (
    objectContactSaveHole !== null &&
    input.fillSet.objectContactSavingThrowOutcome !== undefined
  ) {
    const saveValidation = objectContactSavingThrowFillValidation({
      fill: input.fillSet.objectContactSavingThrowOutcome,
      hole: objectContactSaveHole,
    });
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (saveValidation !== null) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(input.errorState, "invalidFill", saveValidation);
    }
    /* v8 ignore stop -- @preserve */
  }
  const failedSaveTargetIds =
    input.fillSet.objectContactSavingThrowOutcome === undefined
      ? []
      : input.fillSet.objectContactSavingThrowOutcome.value.outcomes
          .filter((outcome) => !outcome.succeeded)
          .map((outcome) => outcome.targetId);
  // "or drop the object if it can": a misty cloud can't drop what it holds
  // (spells.md "Heat Metal" and "Gaseous Form"), so nothing is left to ask.
  const canDrop = (targetId: CombatantId) =>
    !creatureIsMistCloud(input.state.combatants.get(targetId));
  const ableToDropTargetIds = failedSaveTargetIds.filter(canDrop);
  const objectDropHole =
    ableToDropTargetIds.length === 0
      ? null
      : objectDropResolutionHole({
          actorId: input.actorId,
          invocation: input.invocation,
          objectId: input.objectId,
          targetIds: ableToDropTargetIds,
        });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    objectDropHole === null &&
    input.fillSet.objectDropResolution !== undefined
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.errorState,
      "invalidFill",
      "Object drop resolution is only valid for failed object-contact saving throws.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (
    objectDropHole !== null &&
    input.fillSet.objectDropResolution === undefined
  ) {
    return needsHolesResult(needsHolesState, input.subject, [objectDropHole]);
  }
  if (
    objectDropHole !== null &&
    input.fillSet.objectDropResolution !== undefined
  ) {
    const dropValidation = objectDropResolutionFillValidation({
      fill: input.fillSet.objectDropResolution,
      hole: objectDropHole,
    });
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (dropValidation !== null) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(input.errorState, "invalidFill", dropValidation);
    }
    /* v8 ignore stop -- @preserve */
  }
  const droppedObjects =
    input.fillSet.objectDropResolution?.value.outcomes.flatMap(
      (outcome): readonly BattleDroppedObjectOutcome[] =>
        outcome.result.kind === "dropped"
          ? [
              {
                kind: "objectDropped",
                actorId: outcome.targetId,
                objectId: input.objectId,
                source: {
                  kind: "spell",
                  sourceCombatantId: input.actorId,
                  sourceProcedureRef: objectContactDamageSourceProcedureRef(
                    input.invocation,
                  ),
                },
              },
            ]
          : [],
    ) ?? [];
  const penaltyTargetIds = [
    ...failedSaveTargetIds.filter((targetId) => !canDrop(targetId)),
    ...(input.fillSet.objectDropResolution?.value.outcomes.flatMap(
      (outcome): readonly CombatantId[] =>
        outcome.result.kind === "notDropped" ? [outcome.targetId] : [],
    ) ?? []),
  ];
  const damageDispositionByTargetId = new Map(
    resolvedDamageTargets.map(({ target }) => [
      target.combatantId,
      damageDispositionForTarget(
        damageDispositionHoles,
        input.fillSet.damageDispositions,
        target.combatantId,
      ),
    ]),
  );
  const related = resolveDamageRelationshipSequence({
    state: input.state,
    items: resolvedDamageTargets,
    application: (state, damageTarget) => {
      const targetId = damageTarget.target.combatantId;
      const { damageAmount } = damageTarget.damage;
      const target = state.combatants.get(targetId);
      /* v8 ignore start -- @preserve -- Validated target IDs are unique current members; an earlier damage application can remove only its own zero-HP familiar, never a distinct later target. */
      if (target === undefined) {
        return undefined;
      }
      /* v8 ignore stop -- @preserve */
      const concentrationSave = concentrationSavingThrowHole(
        state,
        target,
        damageAmount,
      );
      const concentrationLifecycleHoles =
        damageLifecycleConcentrationSavingThrowHoles({
          state,
          target,
          damageAmount,
        });
      const concentrationLifecycleFills = fillsMatchingHoleIds(
        input.fillSet.concentrationSavingThrows,
        concentrationLifecycleHoles,
      );
      const stagedConditionLifecycleHoles =
        damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveHoles({
          state,
          target,
          damageAmount,
          damageOccurrenceKey:
            saveGatedConditionDamageOccurrenceKeyForHoleTarget({
              holeId: damageRoll.holeId,
              targetId,
            }),
        });
      const stagedConditionLifecycleFills = fillsMatchingHoleIds(
        input.fillSet.saveGatedConditionWithRepeatDamageRepeatSaves,
        stagedConditionLifecycleHoles,
      );

      return resolvedSpellDamageApplication(
        state,
        { ...damageTarget.damage, targetId },
        false,
        {
          concentrationSavingThrow:
            concentrationSave === null
              ? undefined
              : concentrationSavingThrowFillFor(
                  concentrationLifecycleFills,
                  concentrationSave,
                ),
          linkedDefenseResistanceDamageShareConcentrationSavingThrows:
            concentrationLifecycleFills,
          damageDisposition: damageDispositionByTargetId.get(targetId),
          saveGatedConditionDamageRepeatSave: {
            kind: "repeatSave",
            fills: stagedConditionLifecycleFills,
            occurrenceKey: saveGatedConditionDamageOccurrenceKeyForHoleTarget({
              holeId: damageRoll.holeId,
              targetId,
            }),
          },
          damageSourceId: input.actorId,
          spatialFacts: input.fillSet.targetSpatialFacts,
        },
      );
    },
    damageEventHoleId: damageRoll.holeId,
    fills: input.fillSet.damageRelationshipDecisions.receivedFills(),
    scope: {
      kind: "targets",
      targetIds: resolvedDamageTargets.map(({ target }) => target.combatantId),
    },
  });
  if (related.tag !== "ok")
    return pendingDamageRelationshipResult(related, {
      errorState: input.errorState,
      awaitState: needsHolesState,
      subject: input.subject,
    });
  const damaged = related.state;
  const penalized = applyObjectContactPenalties({
    state: damaged,
    actorId: input.actorId,
    invocation: input.invocation,
    objectId: input.objectId,
    targetIds: penaltyTargetIds,
  });
  return {
    tag: "resolved",
    state: penalized,
    droppedObjects,
    events: resolvedDamageTargets.map(({ target, damage }) => ({
      damageSourceId: input.actorId,
      damagedId: target.combatantId,
      damageAmount: toDamageAmount(damage.damageAmount),
      reactionSpellTargetFacts: reactionSpellTargetFactsForAfterDamage({
        facts: input.contactFacts,
        damagedId: target.combatantId,
        damageSourceId: input.actorId,
      }),
    })),
  };
}

function objectContactDamagedHoldingOrWearingTargets(input: {
  readonly damageTargets: readonly BattleDamageTarget<DamageTaken>[];
  readonly holdingOrWearingByTarget: ReadonlyMap<
    CombatantId,
    ObjectContactHoldingOrWearingRelation
  >;
}): readonly BattleCreatureState[] {
  return input.damageTargets.flatMap(({ target, damage }) => {
    const relation = input.holdingOrWearingByTarget.get(target.combatantId);
    if (relation === undefined) {
      return [];
    }
    return damage.damageAmount <= 0 ? [] : [target];
  });
}

function objectContactSavingThrowOutcomeHole(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation<ObjectContactDamageAnyInvocation>;
  readonly objectId: BattleObjectId;
  readonly targets: readonly BattleCreatureState[];
}): BattleObjectContactSavingThrowOutcomeHole | null {
  if (input.targets.length === 0) {
    return null;
  }
  const key = objectContactSavingThrowOutcomeHoleKey({
    actorId: input.actorId,
    procedureRef: objectContactDamageSourceProcedureRef(input.invocation),
    objectId: input.objectId,
  });
  return {
    kind: "savingThrowOutcome",
    outcomeTargeting: "targetList",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `Spell holding or wearing Constitution save`,
    objectContactSave: {
      sourceCombatantId: input.actorId,
      sourceProcedureRef: objectContactDamageSourceProcedureRef(
        input.invocation,
      ),
      objectId: input.objectId,
      targetIds: input.targets.map((target) => target.combatantId),
    },
    ability: "con",
    dc: saveDcForQuestion(
      input.state,
      {
        sourceCombatantId: input.actorId,
        sourceProcedureRef: objectContactDamageSourceProcedureRef(
          input.invocation,
        ),
      },
      { kind: "caster_spell_save_dc" },
    ),
    areaChoices: [],
    ...savingThrowTargetModifiers(
      input.state,
      { ability: "con", against: SPELL_MAGICAL_EFFECT_SOURCE },
      input.targets.map((target) => target.combatantId),
    ),
  };
}

function objectContactSavingThrowOutcomeHoleKey(input: {
  readonly actorId: CombatantId;
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly objectId: BattleObjectId;
}): string {
  return `battle:spell:object-contact-damage:holding-wearing-save:${input.actorId}:${input.procedureRef}:${input.objectId}`;
}

/* v8 ignore start -- @preserve -- Malformed object-contact save witness: discovery fixes the object save hole, excludes area facts, and names each holding-or-wearing target exactly once. */
function objectContactSavingThrowFillValidation(input: {
  readonly fill: Extract<
    OkSpellFillSet["objectContactSavingThrowOutcome"],
    object
  >;
  readonly hole: BattleObjectContactSavingThrowOutcomeHole;
}): string | null {
  if (input.fill.holeId !== input.hole.holeId) {
    return "Object-contact saving throw outcome must use the selected spell object save hole.";
  }
  if ("area" in input.fill.value) {
    return "Object-contact saving throw outcome must not include area facts.";
  }
  return exactOutcomeTargetsValidation({
    outcomes: input.fill.value.outcomes,
    targetIds: input.hole.objectContactSave.targetIds,
    message:
      "Object-contact saving throw outcomes must match damaged holding-or-wearing targets exactly once.",
  });
}
/* v8 ignore stop -- @preserve */

function objectDropResolutionHole(input: {
  readonly actorId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation<ObjectContactDamageAnyInvocation>;
  readonly objectId: BattleObjectId;
  readonly targetIds: readonly CombatantId[];
}): BattleObjectDropResolutionHole {
  const key = objectDropResolutionHoleKey({
    actorId: input.actorId,
    procedureRef: objectContactDamageSourceProcedureRef(input.invocation),
    objectId: input.objectId,
  });
  return {
    kind: "objectDropResolution",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `Spell object drop resolution`,
    objectDrop: {
      sourceCombatantId: input.actorId,
      sourceProcedureRef: objectContactDamageSourceProcedureRef(
        input.invocation,
      ),
      objectId: input.objectId,
      targetIds: input.targetIds,
    },
  };
}

function objectDropResolutionHoleKey(input: {
  readonly actorId: CombatantId;
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly objectId: BattleObjectId;
}): string {
  return `battle:spell:object-contact-damage:drop-resolution:${input.actorId}:${input.procedureRef}:${input.objectId}`;
}

function objectDropResolutionFillValidation(input: {
  readonly fill: Extract<OkSpellFillSet["objectDropResolution"], object>;
  readonly hole: BattleObjectDropResolutionHole;
}): string | null {
  if (input.fill.holeId !== input.hole.holeId) {
    return "Object drop resolution must use the selected spell object drop hole.";
  }
  return exactOutcomeTargetsValidation({
    outcomes: input.fill.value.outcomes,
    targetIds: input.hole.objectDrop.targetIds,
    message:
      "Object drop resolution outcomes must match failed object-contact saves exactly once.",
  });
}

/* v8 ignore start -- @preserve -- Malformed outcome target set: callers supply targets from their discovered typed holes, so duplicate, missing, and unrelated target ids are forged raw fills. */
function exactOutcomeTargetsValidation(input: {
  readonly outcomes: readonly { readonly targetId: CombatantId }[];
  readonly targetIds: readonly CombatantId[];
  readonly message: string;
}): string | null {
  const outcomeTargetIds = input.outcomes.map((outcome) => outcome.targetId);
  if (outcomeTargetIds.length !== new Set(outcomeTargetIds).size) {
    return input.message;
  }
  const targetIds = new Set(input.targetIds);
  if (
    outcomeTargetIds.length !== targetIds.size ||
    outcomeTargetIds.some((targetId) => !targetIds.has(targetId))
  ) {
    return input.message;
  }
  return null;
}
/* v8 ignore stop -- @preserve */

function applyObjectContactPenalties(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation<ObjectContactDamageAnyInvocation>;
  readonly objectId: BattleObjectId;
  readonly targetIds: readonly CombatantId[];
}): BattleState {
  if (input.targetIds.length === 0) {
    return input.state;
  }
  const sourceEffectRef =
    input.invocation.procedure === "objectContactDamageRepeat"
      ? input.invocation.activeEffect.effectRef
      : input.state.combatants
          .get(input.actorId)
          ?.activeEffects.find(
            (
              effect,
            ): effect is Extract<
              BattleActiveEffect,
              { readonly kind: "spellObjectContactDamage" }
            > =>
              effect.kind === "spellObjectContactDamage" &&
              effect.sourceProcedureRef === input.invocation.sourceProcedureRef,
          )?.effectRef;
  if (sourceEffectRef === undefined) {
    return input.state;
  }
  if (
    !objectContactDamageEffectIsActive({
      state: input.state,
      actorId: input.actorId,
      effectRef: sourceEffectRef,
    })
  ) {
    return input.state;
  }
  let combatants = input.state.combatants;
  for (const targetId of input.targetIds) {
    const target = combatants.get(targetId);
    if (target === undefined) {
      continue;
    }
    const effect: Omit<ObjectContactPenaltyActiveEffect, "effectRef"> & {
      readonly effectRef?: never;
    } = {
      kind: "selfAttackRollAndAbilityCheckRollMode",
      sourceEffectRef,
      sourceProcedureRef: objectContactDamageSourceProcedureRef(
        input.invocation,
      ),
      sourceCombatantId: input.actorId,
      mode: "disadvantage",
      expiresAt: {
        kind: "startOfTurn",
        combatantId: input.actorId,
      },
    };
    const allocation = allocateBattleEffectOccurrenceForCreature({
      owner: target,
      effect,
    });
    combatants = new Map(combatants).set(targetId, {
      ...allocation.owner,
      activeEffects: [
        ...allocation.owner.activeEffects.filter(
          (candidate) =>
            !(
              candidate.kind === "selfAttackRollAndAbilityCheckRollMode" &&
              candidate.sourceEffectRef === effect.sourceEffectRef
            ),
        ),
        allocation.effect,
      ],
    });
  }
  return { ...input.state, combatants };
}

function objectContactDamageEffectIsActive(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly effectRef: BattleEffectExecutionRef;
}): boolean {
  const actor = input.state.combatants.get(input.actorId);
  return (
    actor?.activeEffects.some(
      (effect) =>
        effect.kind === "spellObjectContactDamage" &&
        effect.effectRef === input.effectRef,
    ) ?? false
  );
}

function applyObjectContactDamageActiveEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly objectId: BattleObjectId;
  readonly invocation: BattleExecutableSpellInvocation<ObjectContactDamageInvocation>;
}): BattleState {
  const actor = input.state.combatants.get(input.actorId);
  /* v8 ignore start -- @preserve -- Admitted object-contact spell invocations retain a character actor across resource and effect state transitions. */
  if (actor === undefined) {
    return input.state;
  }
  /* v8 ignore stop -- @preserve */
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: actor,
    effect: {
      kind: "spellObjectContactDamage",
      sourceProcedureRef: input.invocation.sourceProcedureRef,
      sourceCombatantId: input.actorId,
      sourceSpellLevel: spellInvocationEffectiveSpellLevel(input.invocation),
      objectId: input.objectId,
      rangeFeet: input.invocation.rangeFeet,
      damage: input.invocation.damage,
      startedOn: currentTurnAnchor(input.state),
      expiresAt: {
        kind: "concentration",
        combatantId: input.actorId,
        durationTicks: input.invocation.durationTicks,
      },
    },
  });
  const effect = allocation.effect;
  const owner = allocation.owner;
  if (owner.origin.kind !== "character") return input.state;
  const repeatExecution = {
    procedure: "objectContactDamageRepeat" as const,
    activeEffectRef: effect.effectRef,
    activeEffectSourceProcedureRef: effect.sourceProcedureRef,
  } satisfies ObjectContactDamageRepeatSpellProcedureExecution;
  return {
    ...input.state,
    combatants: new Map(input.state.combatants).set(input.actorId, {
      ...owner,
      activeEffects: [
        ...actor.activeEffects.filter(
          (candidate) =>
            !(
              candidate.kind === "spellObjectContactDamage" &&
              candidate.sourceProcedureRef === effect.sourceProcedureRef
            ),
        ),
        effect,
      ],
      origin: {
        ...owner.origin,
        execution: characterExecutionWithObjectContactDamageRepeat(
          owner.origin.execution,
          repeatExecution,
        ),
      },
    }),
  };
}

function finishObjectContactDamageResolution(input: {
  readonly state: BattleState;
  readonly subject:
    | ActionSpellBattleResolutionInput["subject"]
    | BonusActionSpellBattleResolutionInput["subject"];
  readonly events: readonly BattleAfterDamageEvent[];
  readonly droppedObjects: readonly BattleDroppedObjectOutcome[];
  readonly handledInterruptTrigger?: BattleInterruptTrigger;
}): BattleResolutionResult {
  if (input.events.length > 0) {
    const afterDamageReactionWindow = openAfterDamageSequenceInterruptWindow({
      state: input.state,
      subject: input.subject,
      events: input.events,
      objectDamages: [],
      objectIgnitions: [],
      droppedObjects: input.droppedObjects,
      handledInterruptTrigger: input.handledInterruptTrigger,
    });
    if (afterDamageReactionWindow.tag === "needsHoles") {
      return afterDamageReactionWindow;
    }
  }
  return {
    tag: "resolved",
    state: input.state,
    snapshot: snapshotBattle(input.state),
    ...nonEmptyArrayProperty("droppedObjects", input.droppedObjects),
  };
}

function objectContactDamageUnrelatedFillsMessage(
  fillSet: OkSpellFillSet,
  options: {
    readonly allowObjectTarget: boolean;
    readonly allowSpellCastReactionFacts: boolean;
  },
): string | null {
  if (
    fillSet.targetId !== undefined ||
    (!options.allowObjectTarget && fillSet.objectTarget !== undefined) ||
    fillSet.targetSpatialFacts.length > 0 ||
    fillSet.targetAllocation !== undefined ||
    fillSet.targetList !== undefined ||
    fillSet.attackRoll !== undefined ||
    fillSet.savingThrowOutcomes !== undefined ||
    fillSet.skillChoice !== undefined ||
    fillSet.targetAbilityChoices !== undefined ||
    fillSet.abilityChoice !== undefined ||
    fillSet.temporaryAbilityCheckRollModeActiveEffectCount !== undefined ||
    fillSet.compelledBehaviorOptionChoice !== undefined ||
    fillSet.selfTransformationModeChoice !== undefined ||
    fillSet.conditionChoice !== undefined ||
    fillSet.areaChoice !== undefined ||
    fillSet.movableLightPlacement !== undefined ||
    fillSet.damageTypeChoice !== undefined ||
    (!options.allowSpellCastReactionFacts &&
      fillSet.reactionSpellTargetFacts.length > 0) ||
    fillSet.duplicateHitInterceptionRoll !== undefined ||
    fillSet.movement !== undefined ||
    fillSet.attackBurstDamageRoll !== undefined ||
    fillSet.healingRoll !== undefined
  ) {
    return options.allowObjectTarget
      ? "Object-contact damage uses only object target, contact target, damage, and damage lifecycle fills."
      : "Repeated object-contact damage uses only contact target, damage, and damage lifecycle fills.";
  }
  return null;
}

type ExecutableObjectContactDamageInvocation =
  BattleExecutableSpellInvocation<ObjectContactDamageAnyInvocation>;

/** The modifiers the caster can add to Heat Metal's damage roll at casting. */
function objectContactDamageAbilityModifierOptions(
  caster: BattleCreatureState | undefined,
  invocation: BattleExecutableSpellInvocation<ObjectContactDamageInvocation>,
): SpellDamageRollAbilityModifierOptions {
  return spellDamageRollAbilityModifierOptions(
    caster,
    invocation.spellRuleFacts,
    [invocation.damage.damageType],
  );
}

/**
 * The object-contact damage roll hole, with the modifiers it offers and the
 * caster's curses on the creatures in contact.
 */
function objectContactDamageRollHole(
  invocation: ExecutableObjectContactDamageInvocation,
  abilityModifierOptions: SpellDamageRollAbilityModifierOptions,
  curseRiders: readonly SpellCurseDamageRider[],
): ReturnType<typeof spellDamageHole> {
  const hole = spellDamageHole(invocation);
  return withSpellCurseDamageRiders(
    withSpellDamageRollAbilityModifierOptions(hole, abilityModifierOptions),
    curseRiders,
  );
}

/**
 * The object-contact damage with the modifier the caster added to its roll, or
 * why the damage roll fill doesn't match its hole.
 */
function objectContactDamageRollResolution(
  invocation: ExecutableObjectContactDamageInvocation,
  abilityModifierOptions: SpellDamageRollAbilityModifierOptions,
  damageRoll: BattleRolledDiceFill,
  curseRiders: readonly SpellCurseDamageRider[],
) {
  return resolveSpellDamageRollWithCurses(damageRoll, curseRiders, (ownRoll) =>
    spellDamageRollAbilityModifierResolution({
      offered: abilityModifierOptions ?? [],
      damageRoll: ownRoll,
      invocation,
      validateRolledDamage: (rolledDamage) =>
        validateSpellDamageFill(rolledDamage, invocation, false),
      applyAdditions: objectContactDamageWithAbilityModifiers,
    }),
  );
}

/** The object-contact damage with the added amounts in its one roll. */
function objectContactDamageWithAbilityModifiers(
  invocation: ExecutableObjectContactDamageInvocation,
  additions: readonly SpellDamageRollAbilityModifierAddition[],
): ExecutableObjectContactDamageInvocation {
  return invocation.procedure === "objectContactDamage"
    ? {
        ...invocation,
        damage: spellDamageRollWithAbilityModifiers(
          invocation.damage,
          additions,
          0,
        ),
      }
    : {
        ...invocation,
        activeEffect: {
          ...invocation.activeEffect,
          damage: spellDamageRollWithAbilityModifiers(
            invocation.activeEffect.damage,
            additions,
            0,
          ),
        },
      };
}

/**
 * Each holder's damage after the caster's Ray of Enfeeblement 1d8
 * (spells.md:4499) and the holder's Resistance die (spells.md:4632).
 */
function objectContactDamageAfterLoweringDice(input: {
  readonly state: BattleState;
  readonly fillSet: OkSpellFillSet;
  readonly sourceCombatant: BattleCreatureState | undefined;
  readonly damageRollHoleId: BattleHoleId;
  readonly curseDamage: Parameters<typeof spellCurseDamageTo>[0];
  readonly damageTargets: readonly BattleDamageTarget<
    ReadonlyMap<DamageType, number>
  >[];
}):
  | {
      readonly tag: "ok";
      readonly targets: readonly BattleDamageTarget<
        DamageTaken & {
          readonly spellDamageReductionConsumption: SpellDamageReductionConsumption;
        }
      >[];
    }
  | { readonly tag: "invalid"; readonly message: string }
  | {
      readonly tag: "needsHoles";
      readonly holes: ReadonlyNonEmptyArray<BattleOrdinaryHole>;
    } {
  const penalized = input.damageTargets.map(({ target, damage }) => ({
    target,
    check: applyAvailableSourceDamageRollPenalty(
      input.sourceCombatant,
      damage,
      input.damageRollHoleId,
      sourceDamageRollPenaltyRollForDamageRoll(
        input.fillSet.sourceDamageRollPenaltyRolls,
        input.sourceCombatant,
        damage,
        input.damageRollHoleId,
      ),
    ),
  }));
  const refused = penalized.find(({ check }) => check.tag === "invalid");
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (refused?.check.tag === "invalid")
    return {
      tag: "invalid",
      message: damageRollAdjustmentRefusal(
        refused.check,
        "Source damage roll penalty does not match an active source-side damage penalty.",
      ),
    };
  /* v8 ignore stop -- @preserve */
  const penaltyHoles = deduplicateBattleHolesById(
    penalized.flatMap(({ check }) =>
      check.tag === "needsHoles" ? [...check.holes] : [],
    ),
  );
  if (isReadonlyArrayNonEmpty(penaltyHoles))
    return { tag: "needsHoles", holes: penaltyHoles };
  const reduction = spellDamageReductionRollChecks(
    penalized.flatMap(({ target, check }) =>
      check.tag === "ok"
        ? [
            {
              target,
              damageByType: damageByTypeWithCurseDamage(
                input.state,
                check.damageByType,
                spellCurseDamageTo(input.curseDamage, target.combatantId),
              ),
            },
          ]
        : [],
    ),
    input.fillSet.spellDamageReductionRolls,
  );
  if (reduction.tag !== "ok") return reduction;
  return {
    tag: "ok",
    targets: reduction.reductions.map(
      ({ target, damageByType, consumption }) => ({
        target,
        damage: {
          ...damageTakenByTarget(input.state, target, damageByType),
          spellDamageReductionConsumption: consumption,
        },
      }),
    ),
  };
}
