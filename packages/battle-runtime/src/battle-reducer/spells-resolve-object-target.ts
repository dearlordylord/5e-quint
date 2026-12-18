import { Result } from "effect";
import { armorClassBehindCover } from "@dnd/shared-algebras/cover-algebra";
import { prepareAttackRollInput } from "./attack-roll-admission.ts";
// Shared object-target spell attack resolution for direct casts and readied releases.
// KERNEL-COVERAGE: runtime-owner BATTLE.DAMAGE.OBJECT_DAMAGE_TRANSITION

import {
  attackRollHits,
  attackRollResultIsValid,
} from "@dnd/shared-algebras/attack-roll-algebra";
import {
  type ActionSpellBattleResolutionInput,
  type BonusActionSpellBattleResolutionInput,
  type BattleExecutableSpellInvocation,
  type BattleObjectDamageOutcome,
  type BattleObjectIgnitionOutcome,
  type BattleCreatureState,
  type BattleResolutionResult,
  type BattleRolledDiceFill,
  type BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { ATTACK_ROLL_HOLE_ID } from "./battle-runtime-protocol.ts";
import {
  nonEmptyArrayProperty,
  optionalProperty,
} from "../optional-property.ts";
import { attackRollIsCriticalHit } from "./attack-resolution.ts";
import {
  spellAttackRollAfterRollDecisions,
  attackRollHoleAskedAfterRoll,
  battleStateAfterAttackRollAfterRollUses,
} from "./attack-roll-after-roll-decisions.ts";
import {
  attackRollModeMatches,
  consumeSelfAttackRollEffects,
  requiredSpellObjectTargetAttackRollMode,
  recordCurrentTurnAttackRoll,
} from "./attack-roll.ts";
import { maybeOpenInterruptWindow } from "./interrupt-execution.ts";
import { spellReplayContinuation } from "./spell-reaction-continuation.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import {
  spellCastInterruptFrame,
  spellCastMetamagicApplicationsInput,
} from "./spell-cast-interrupt-frame.ts";
import { invalidResult } from "./result-helpers.ts";

import { needsHolesResult } from "./needs-holes-result.ts";
import { resolveAnyAttackHitUsesForSubject } from "./attack-hit-uses.ts";
import {
  spellAttackRerollUnsupportedIssue,
  spellDamageRerollUnsupportedIssue,
} from "./spell-reroll-issues.ts";
import {
  spellDamageWithRollAbilityModifiers,
  withSpellDamageRollAbilityModifierOptions,
} from "./spell-damage-roll-ability-modifier.ts";
import {
  spellAttackDamageRollAbilityModifierOptions,
  spellAttackDamageRollOptionsResolution,
} from "./spell-attack-damage-roll-options.ts";
import {
  transmutedSpellDamageInvocation,
  type SpellMetamagicApplicationFact,
} from "./metamagic-support.ts";
import {
  spellCastingTimeResourceForSpellCast,
  spendSpellCastResources,
} from "./spells-resolve-resources.ts";
import {
  applyAvailableSourceDamageRollPenalty,
  sourceDamageRollPenaltyRollForDamageRoll,
  sourceDamageRollPenaltyRollHoleForDamageRoll,
  unexpectedSourceDamageRollPenaltyRoll,
} from "./damage-helpers.ts";
import {
  applySpellLightEmitterEffects,
  spellObjectDamageByType,
  objectDamageComponentsFromMap,
  objectDamageOutcomeFromComponents,
  spellObjectIgnitionFact,
  spellObjectTargetFact,
  admitSpellObjectTargetSight,
  spellObjectTargetSightFailureMessage,
  spellObjectAttackRollHole,
  spellDamageHole,
  validateSpellDamageFill,
  type RuntimeExecutableDamageSpellProcedure,
} from "./spells-holes-fills.ts";
import type { SpellFillSet } from "./spells-resolve-fill-set.ts";
import { endHeldLightSpellEffect } from "./spells-holes-fills.ts";

type SpellProcedureActionCostOverride = "magicAction" | "bonusAction";

type ObjectTargetSpellAttackInvocation =
  | Extract<
      BattleExecutableSpellInvocation,
      { readonly procedure: "heldLightHurl" }
    >
  | Extract<
      RuntimeExecutableDamageSpellProcedure,
      { readonly procedure: "spellAttackDamage" }
    >;

type ObjectTargetSpellAttackFillSet = Extract<
  SpellFillSet,
  { readonly tag: "ok" }
> & {
  readonly objectTarget: NonNullable<
    Extract<SpellFillSet, { readonly tag: "ok" }>["objectTarget"]
  >;
};

type ObjectTargetSpellAttackInput = {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: ObjectTargetSpellAttackInvocation;
  readonly fillSet: ObjectTargetSpellAttackFillSet;
};

type DirectCastObjectTargetInput = ObjectTargetSpellAttackInput & {
  readonly actionCostOverride?: SpellProcedureActionCostOverride;
  readonly metamagicApplications?: readonly SpellMetamagicApplicationFact[];
};

type ReadiedObjectTargetInput = ObjectTargetSpellAttackInput & {
  readonly input: ActionSpellBattleResolutionInput;
};

type ObjectTargetSpellAttackCoreInput = ObjectTargetSpellAttackInput & {
  readonly metamagicApplications?: readonly SpellMetamagicApplicationFact[];
};

type ObjectTargetSpellAttackCoreResult =
  | Exclude<BattleResolutionResult, { readonly tag: "resolved" }>
  | {
      readonly tag: "terminal";
      readonly state: BattleState;
      readonly objectDamages: readonly BattleObjectDamageOutcome[];
      readonly objectIgnitions: readonly BattleObjectIgnitionOutcome[];
    };

export function stateAfterResolvedHeldLightHurl(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
): BattleState {
  return invocation.procedure === "heldLightHurl"
    ? endHeldLightSpellEffect(state, actorId, invocation)
    : state;
}

export function resolveDirectCastObjectTarget(
  input: DirectCastObjectTargetInput,
): BattleResolutionResult {
  const spellCastReactionWindow = maybeOpenInterruptWindow(
    input.input.state,
    spellCastInterruptFrame({
      casterId: input.actorId,
      invocation: input.invocation,
      targetIds: [],
      reactionSpellTargetFacts: input.fillSet.reactionSpellTargetFacts,
      castingResource: spellCastingTimeResourceForSpellCast({
        invocation: input.invocation,
        ...optionalProperty("actionCostOverride", input.actionCostOverride),
      }),
      ...spellCastMetamagicApplicationsInput(input.metamagicApplications ?? []),
      continuation: spellReplayContinuation(input.input),
    }),
    input.input.handledInterruptTrigger,
  );
  if (spellCastReactionWindow !== null) {
    return spellCastReactionWindow;
  }
  const coreResult = resolveObjectTargetSpellAttackCore(input);
  if (coreResult.tag !== "terminal") {
    return coreResult;
  }
  const resourced = spendSpellCastResources({
    state: coreResult.state,
    actorId: input.actorId,
    invocation: input.invocation,
    errorState: input.input.state,
    ...optionalProperty("actionCostOverride", input.actionCostOverride),
    ...optionalProperty("metamagicApplications", input.metamagicApplications),
  });
  if (resourced.tag !== "resolved") {
    return resourced;
  }
  return resolvedObjectTargetSpellAttackResult({
    ...coreResult,
    state: resourced.state,
  });
}

export function resolveReadiedSpellObjectTarget(
  input: ReadiedObjectTargetInput,
): BattleResolutionResult {
  const coreResult = resolveObjectTargetSpellAttackCore(input);
  if (coreResult.tag !== "terminal") {
    return coreResult;
  }
  return resolvedObjectTargetSpellAttackResult(coreResult);
}

function resolveObjectTargetSpellAttackCore(
  input: ObjectTargetSpellAttackCoreInput,
): ObjectTargetSpellAttackCoreResult {
  const objectFact = spellObjectTargetFact(
    input.fillSet.objectTarget.spatialFacts.filter(
      (
        fact,
      ): fact is Extract<
        (typeof input.fillSet.objectTarget.spatialFacts)[number],
        { readonly kind: "spellObjectTarget" }
      > => fact.kind === "spellObjectTarget",
    ),
    input.actorId,
    input.fillSet.objectTarget.objectId,
    input.invocation,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (objectFact === null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Spell object target must include a matching table-supplied range and object Armor Class fact.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const damageInvocation = transmutedSpellDamageInvocation(
    input.invocation,
    input.metamagicApplications,
  );
  const sight = admitSpellObjectTargetSight({
    facts: input.fillSet.objectTarget.spatialFacts,
    casterId: input.actorId,
    objectId: input.fillSet.objectTarget.objectId,
    sourceProcedureRef: input.invocation.sourceProcedureRef,
  });
  if (Result.isFailure(sight)) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      spellObjectTargetSightFailureMessage(sight.failure),
    );
  }
  const sightFact = sight.success;
  const ignitionFact =
    input.invocation.procedure === "spellAttackDamage" &&
    input.invocation.objectHitEffect.kind === "igniteFlammableUnattended"
      ? spellObjectIgnitionFact(
          input.fillSet.objectTarget.spatialFacts.filter(
            (
              fact,
            ): fact is Extract<
              (typeof input.fillSet.objectTarget.spatialFacts)[number],
              { readonly kind: "spellObjectIgnition" }
            > => fact.kind === "spellObjectIgnition",
          ),
          input.actorId,
          input.fillSet.objectTarget.objectId,
          input.invocation,
        )
      : null;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (objectTargetIgnitionFactIsMissing(input, ignitionFact)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Spell object target must include a matching table-supplied object ignition fact.",
    );
  }
  /* v8 ignore stop -- @preserve */

  const calculatedRollMode = requiredSpellObjectTargetAttackRollMode(
    input.input.state,
    input.actorId,
    input.invocation,
    input.fillSet.objectTarget.objectId,
    sightFact,
    input.fillSet.targetEnemyProximity,
  );
  const rollInput = prepareAttackRollInput({
    errorState: input.input.state,
    requiredRollMode: calculatedRollMode,
    attackRoll: input.fillSet.attackRoll,
    requestRoll: (requiredRollMode) =>
      needsHolesResult(input.input.state, input.input.subject, [
        spellObjectAttackRollHole(
          input.input.state,
          input.actorId,
          input.invocation,
          requiredRollMode,
        ),
      ]),
  });
  if (rollInput.tag === "result") return rollInput.result;
  const { requiredRollMode, attackRoll } = rollInput;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!attackRollResultIsValid(attackRoll)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Spell attack roll result is outside the d20 attack-roll protocol.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const spellAttackRerollIssue = spellAttackRerollUnsupportedIssue(attackRoll);
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (spellAttackRerollIssue !== null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      spellAttackRerollIssue,
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!attackRollModeMatches(attackRoll, requiredRollMode)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Spell attack roll mode does not match the current attack-roll rule.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const objectArmorClass = armorClassBehindCover(
    objectFact.armorClass,
    objectFact.cover,
  );
  const afterRoll = spellAttackRollAfterRollDecisions({
    state: input.input.state,
    subject: input.input.subject,
    attackerId: input.actorId,
    attackRollHoleId: ATTACK_ROLL_HOLE_ID,
    attackRoll: attackRoll,
    requiredRollMode,
    misses: (roll) => !attackRollHits(roll, objectArmorClass),
  });
  if (afterRoll.tag === "decisionsRequired") {
    return needsHolesResult(input.input.state, input.input.subject, [
      attackRollHoleAskedAfterRoll(
        spellObjectAttackRollHole(
          input.input.state,
          input.actorId,
          input.invocation,
          requiredRollMode,
        ),
        afterRoll.ask,
      ),
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (afterRoll.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.input.state, "invalidFill", afterRoll.issue);
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (attackRoll.missToHitReplacementProcedureRef !== undefined) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Object-target spell attacks do not use miss-to-hit replacements.",
    );
  }
  /* v8 ignore stop -- @preserve */

  const effectiveAttackRoll = afterRoll.roll;
  const hit = attackRollHits(effectiveAttackRoll, objectArmorClass);
  const critical = attackRollIsCriticalHit(effectiveAttackRoll);
  const spentState = battleStateAfterAttackRollAfterRollUses(
    input.input.state,
    afterRoll.uses,
  );
  const attackRolledState = consumeSelfAttackRollEffects(
    recordCurrentTurnAttackRoll(
      spentState,
      input.actorId,
      afterRoll.activation,
    ),
    input.actorId,
  );
  const hitUses = resolveAnyAttackHitUsesForSubject({
    state: attackRolledState,
    subject: input.input.subject,
    invalidFillState: attackRolledState,
    actorId: input.actorId,
    attackRollHoleId: ATTACK_ROLL_HOLE_ID,
    hit: hit,
    criticalHit: critical,
    fills: input.fillSet.triggeredUseFills,
  });
  if (hitUses.tag === "result") return hitUses.result;
  const postAttackHitUsesState = hitUses.state;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    !hit &&
    (input.fillSet.damageRoll != null ||
      input.fillSet.damageDispositions.length > 0 ||
      input.fillSet.sourceDamageRollPenaltyRolls.length > 0)
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Spell damage can only be filled after a hit.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (!hit) {
    return {
      tag: "terminal",
      state: stateAfterResolvedHeldLightHurl(
        postAttackHitUsesState,
        input.actorId,
        input.invocation,
      ),
      objectDamages: [],
      objectIgnitions: [],
    };
  }
  if (input.fillSet.damageRoll == null) {
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (input.fillSet.sourceDamageRollPenaltyRolls.length > 0) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.input.state,
        "invalidFill",
        "Source damage roll penalty does not match an active source-side damage penalty.",
      );
    }
    /* v8 ignore stop -- @preserve */
    return needsHolesResult(postAttackHitUsesState, input.input.subject, [
      objectTargetSpellDamageHole(
        postAttackHitUsesState.combatants.get(input.actorId),
        damageInvocation,
        critical,
      ),
    ]);
  }
  const damageValidation = validateSpellDamageFill(
    input.fillSet.damageRoll,
    damageInvocation,
    critical,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (damageValidation !== null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.input.state, "invalidFill", damageValidation);
  }
  /* v8 ignore stop -- @preserve */
  const modifiedDamage = objectTargetSpellDamageWithRollOptions(
    postAttackHitUsesState.combatants.get(input.actorId),
    damageInvocation,
    input.fillSet.damageRoll,
  );
  if (modifiedDamage.tag === "invalid") {
    return invalidResult(
      input.input.state,
      "invalidFill",
      modifiedDamage.message,
    );
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fillSet.concentrationSavingThrows.length > 0 ||
    input.fillSet.damageDispositions.length > 0 ||
    input.fillSet.spellDamageReductionRolls.length > 0
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Object-target spell damage does not use combatant damage, Concentration, or spell-reduction fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const objectDamageByType = spellObjectDamageByType(
    modifiedDamage.invocation,
    input.fillSet.damageRoll,
  );
  const objectDamageSource = postAttackHitUsesState.combatants.get(
    input.actorId,
  );
  const expectedSourcePenaltyHole =
    sourceDamageRollPenaltyRollHoleForDamageRoll(
      objectDamageSource,
      objectDamageByType,
      input.fillSet.damageRoll.holeId,
    );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    unexpectedSourceDamageRollPenaltyRoll(
      input.fillSet.sourceDamageRollPenaltyRolls,
      expectedSourcePenaltyHole === null ? [] : [expectedSourcePenaltyHole],
    ) !== undefined
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Source damage roll penalty does not match an active source-side damage penalty.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const sourceDamageRollPenaltyRoll = sourceDamageRollPenaltyRollForDamageRoll(
    input.fillSet.sourceDamageRollPenaltyRolls,
    objectDamageSource,
    objectDamageByType,
    input.fillSet.damageRoll.holeId,
  );
  const sourcePenalty = applyAvailableSourceDamageRollPenalty(
    objectDamageSource,
    objectDamageByType,
    input.fillSet.damageRoll.holeId,
    sourceDamageRollPenaltyRoll,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (sourcePenalty.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Source damage roll penalty does not match an active source-side damage penalty.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (sourcePenalty.tag === "needsHoles") {
    return needsHolesResult(postAttackHitUsesState, input.input.subject, [
      ...sourcePenalty.holes,
    ]);
  }

  const lit = applySpellLightEmitterEffects(
    postAttackHitUsesState,
    input.actorId,
    { kind: "object", objectId: input.fillSet.objectTarget.objectId },
    input.invocation,
  );
  const objectDamageComponents = objectDamageComponentsFromMap(
    sourcePenalty.damageByType,
  );
  if (objectDamageComponents.tag === "emptyDamageByType") {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "A resolved object-damage spell requires at least one rolled damage component.",
    );
  }
  const objectDamage = objectDamageOutcomeFromComponents({
    objectId: input.fillSet.objectTarget.objectId,
    components: objectDamageComponents.components,
    disposition: objectFact.damageDisposition,
  });
  const objectIgnitions =
    ignitionFact?.disposition.kind === "flammableUnattended"
      ? [
          {
            kind: "startsBurning" as const,
            objectId: input.fillSet.objectTarget.objectId,
            sourceCombatantId: input.actorId,
            sourceProcedureRef: input.invocation.sourceProcedureRef,
          },
        ]
      : [];

  return {
    tag: "terminal",
    state: stateAfterResolvedHeldLightHurl(
      lit,
      input.actorId,
      input.invocation,
    ),
    objectDamages: [objectDamage],
    objectIgnitions,
  };
}

/**
 * The object target's damage roll hole, with the ability modifiers the
 * caster's features can add to a cast spell attack's roll.
 */
function objectTargetSpellDamageHole(
  caster: BattleCreatureState | undefined,
  invocation: ObjectTargetSpellAttackInvocation,
  critical: boolean,
): ReturnType<typeof spellDamageHole> {
  const hole = spellDamageHole(invocation, critical);
  const modifiers = spellAttackDamageRollAbilityModifierOptions(
    caster,
    invocation,
  );
  return withSpellDamageRollAbilityModifierOptions(hole, modifiers);
}

/**
 * The spell's damage with the ability modifiers the caster added to the
 * object target's damage roll, or why the roll's options don't match its
 * hole. Empowered Spell isn't offered against an object.
 */
function objectTargetSpellDamageWithRollOptions<
  I extends ObjectTargetSpellAttackInvocation,
>(
  caster: BattleCreatureState | undefined,
  invocation: I,
  damageRoll: BattleRolledDiceFill,
):
  | { readonly tag: "invalid"; readonly message: string }
  | { readonly tag: "resolved"; readonly invocation: I } {
  const additions = spellAttackDamageRollOptionsResolution({
    empoweredRerollIssue: spellDamageRerollUnsupportedIssue(damageRoll),
    caster,
    invocation,
    damageRoll,
  });
  return additions.tag === "invalid"
    ? additions
    : {
        tag: "resolved",
        invocation: spellDamageWithRollAbilityModifiers(
          invocation,
          additions.additions,
        ),
      };
}

function objectTargetIgnitionFactIsMissing(
  input: ObjectTargetSpellAttackCoreInput,
  ignitionFact: ReturnType<typeof spellObjectIgnitionFact>,
): boolean {
  return (
    input.invocation.procedure === "spellAttackDamage" &&
    input.invocation.objectHitEffect.kind === "igniteFlammableUnattended" &&
    ignitionFact === null
  );
}

function resolvedObjectTargetSpellAttackResult(input: {
  readonly state: BattleState;
  readonly objectDamages: readonly BattleObjectDamageOutcome[];
  readonly objectIgnitions: readonly BattleObjectIgnitionOutcome[];
}): Extract<BattleResolutionResult, { readonly tag: "resolved" }> {
  return {
    tag: "resolved",
    state: input.state,
    snapshot: snapshotBattle(input.state),
    ...nonEmptyArrayProperty("objectDamages", input.objectDamages),
    ...nonEmptyArrayProperty("objectIgnitions", input.objectIgnitions),
  };
}
