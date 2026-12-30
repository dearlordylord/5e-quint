import { spendConfiguredSpellCastResources } from "./spell-active-effect-resolution.ts";
import type { CharacterBattleMetamagicOptionFact } from "../character-battle-resource-execution.ts";
import { spellCastingTimeResourceForSpellCast } from "./spells-resolve-resources.ts";
// Prepared-slot repeated-damage-allocation spell resolution extracted from spells-resolve.ts.
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ray-of-enfeeblement-damage-penalty
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier

import type { SpellCurseDamageRider } from "../active-effect/types.ts";
import { optionalProperty } from "../optional-property.ts";
import {
  resolveSpellDamageRollWithCurses,
  spellCurseDamageRidersForTargets,
  withSpellCurseDamageRiders,
} from "./spell-curse-damage.ts";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { isReadonlyArrayNonEmpty } from "effect/Array";
import type { DamageType } from "@dnd/surface/surface/types";
import {
  type ActionSpellBattleResolutionInput,
  type BonusActionSpellBattleResolutionInput,
  type BattleAfterDamageEvent,
  type BattleAllocatedSpellDamageRollHole,
  type BattleCreatureState,
  type BattleFill,
  type BattleHoleId,
  type BattleResolutionResult,
  type BattleRolledDiceFill,
  type BattleState,
  type BattleSpellTargetAllocationSpatialFact,
  type BattleTargetSpatialFact,
  type BattleExecutableSpellInvocation,
} from "../battle-state-execution.ts";
import {
  maybeOpenSpellCastInterruptWindow,
  openAfterDamageSequenceInterruptWindow,
} from "./interrupt-execution.ts";
import {
  goesOffAsReaction,
  spellReplayContinuation,
} from "./spell-reaction-continuation.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import type { CombatantId } from "../identity.ts";
import { pendingDamageRelationshipResult } from "./damage-relationship-decisions.ts";
import {
  dealSpellDamageToSeveralCreatures,
  type SpellDamageToCreature,
} from "./spell-damage-to-several-creatures.ts";
import {
  damageRollAdjustmentRefusal,
  addDamageAmountForType,
  applyAvailableSourceDamageRollPenalty,
  sourceDamageRollPenaltyRollHoleForDamageRoll,
  sourceDamageRollPenaltyRollForDamageRoll,
  unexpectedSourceDamageRollPenaltyRoll,
} from "./damage-helpers.ts";

import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import { reactionSpellTargetFactsForAfterDamage } from "./reaction-triggered-spells.ts";
import {
  spellCastInterruptFrame,
  spellCastMetamagicApplicationsInput,
} from "./spell-cast-interrupt-frame.ts";
import {
  allocationsWithMovedTarget,
  fillsWithMovedTarget,
  battleStateAfterTargetActionEarlyEndForActor,
  targetingSaveInterdictionCheck,
} from "./targeting-save-interdiction.ts";
import {
  allocatedSpellDamageDice,
  repeatedDamageAllocationNegatedForTarget,
  spellDamageHole,
  spellTargetAllocationHole,
  validatePreparedSlotSpellDamageGroups,
  validateSpellDamageFill,
  validateSpellTargetAllocation,
} from "./spells-holes-fills.ts";
import {
  additionAmountForGroup,
  spellDamageRollAbilityModifierAdditionsResolution,
  spellDamageRollAbilityModifierOptions,
  type SpellDamageRollAbilityModifierAddition,
  withSpellDamageRollAbilityModifierOptions,
} from "./spell-damage-roll-ability-modifier.ts";

import { type SpellFillSet } from "./spells-resolve-fill-set.ts";
import { spellFillSet } from "./spells-resolve-fill-set.ts";
import { spendSpellCastResources } from "./spells-resolve-resources.ts";

export function resolvePreparedSlotSpellRelease(input: {
  readonly input: ActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "repeatedDamageAllocation" }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
}): BattleResolutionResult {
  return resolvePreparedSlotSpellAct({
    ...input,
    opensSpellCastReactionWindow: false,
    spendsCastResources: false,
    opensAfterDamageReactionWindow: goesOffAsReaction(input.input),
  });
}

export function resolvePreparedSlotSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "repeatedDamageAllocation" }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
  readonly opensSpellCastReactionWindow?: boolean;
  readonly spendsCastResources?: boolean;
  readonly opensAfterDamageReactionWindow?: boolean;
}): BattleResolutionResult {
  const allocationHole = spellTargetAllocationHole(
    input.input.state,
    input.actorId,
    input.invocation,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.fillSet.targetId !== undefined) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Repeated-damage slot spells use spell target allocation fills, not a single-target fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.fillSet.attackRoll !== undefined) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      `Spell does not use an attack roll.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (input.fillSet.targetAllocation === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      allocationHole,
    ]);
  }
  const targetAllocation = input.fillSet.targetAllocation;
  const allocationValidation = validateSpellTargetAllocation(
    input.input.state,
    input.actorId,
    input.invocation,
    targetAllocation.allocations,
    targetAllocation.spatialFacts,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (allocationValidation !== null) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      allocationValidation,
    );
  }
  /* v8 ignore stop -- @preserve */

  for (const allocation of targetAllocation.allocations) {
    const interdictionCheck = targetingSaveInterdictionCheck({
      state: input.input.state,
      triggeringProcedureRef: input.invocation.sourceProcedureRef,
      triggeringCombatantId: input.actorId,
      wardedCombatantId: allocation.targetId,
      triggeringTargetEventId: allocationHole.holeId,
      targetChoices: allocationHole.choices,
      replacementTargetKind: "nonAttack",
      spellTargetSpatialFactRequest:
        allocationHole.spellTargetSpatialFactRequest,
      ...optionalProperty(
        "damageTakenReactionRequests",
        allocationHole.damageTakenReactionRequests,
      ),
      fills: input.input.fills,
    });
    if (interdictionCheck.tag === "notWarded") {
      continue;
    }
    if (interdictionCheck.tag === "saveSucceeded") {
      continue;
    }
    if (interdictionCheck.tag === "needsHoles") {
      return needsHolesResult(input.input.state, input.input.subject, [
        interdictionCheck.hole,
      ]);
    }
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (interdictionCheck.tag === "invalid") {
      return invalidResult(
        input.input.state,
        "invalidFill",
        interdictionCheck.message,
      );
    }
    /* v8 ignore stop -- @preserve */
    if (interdictionCheck.tag === "lost") {
      return input.spendsCastResources === false
        ? {
            tag: "resolved",
            state: input.input.state,
            snapshot: snapshotBattle(input.input.state),
          }
        : spendConfiguredSpellCastResources({
            resolution: input,
            state: input.input.state,
          });
    }

    const replacementFacts = spellAllocationSpatialFacts(
      interdictionCheck.spatialFacts,
    );
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (replacementFacts === null) {
      return invalidResult(
        input.input.state,
        "invalidFill",
        "attack-redirection ward replacement multi-projectile automatic-hit spell target must include allocation-compatible spell target facts.",
      );
    }
    /* v8 ignore stop -- @preserve */
    const replacementTarget = input.input.state.combatants.get(
      interdictionCheck.targetId,
    );
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (replacementTarget === undefined) {
      return invalidResult(
        input.input.state,
        "invalidFill",
        "attack-redirection ward replacement multi-projectile automatic-hit spell target must be a combatant in this battle.",
      );
    }
    /* v8 ignore stop -- @preserve */
    const originalAllocationFill = input.input.fills.find(
      (
        fill,
      ): fill is Extract<
        BattleFill,
        { readonly kind: "spellTargetAllocation" }
      > =>
        fill.kind === "spellTargetAllocation" &&
        fill.holeId === allocationHole.holeId,
    );
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (originalAllocationFill === undefined) {
      return invalidResult(
        input.input.state,
        "invalidFill",
        "attack-redirection ward replacement requires the original multi-projectile automatic-hit spell allocation fill.",
      );
    }
    /* v8 ignore stop -- @preserve */
    const allocations = allocationsWithMovedTarget(
      targetAllocation.allocations,
      allocation.targetId,
      replacementTarget.combatantId,
    );
    const spatialFacts = [
      ...originalAllocationFill.spatialFacts.filter(
        (fact) =>
          fact.kind !== "spellTarget" || fact.targetId !== allocation.targetId,
      ),
      ...replacementFacts,
    ];
    const fills = fillsWithMovedTarget({
      fills: input.input.fills,
      originalFill: originalAllocationFill,
      movedFill: {
        ...originalAllocationFill,
        value: { allocations },
        spatialFacts,
      },
    });
    const fillSet = spellFillSet(
      fills,
      input.invocation,
      input.invocation.sourceProcedureRef,
      input.actorId,
      input.input.state,
    );
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (fillSet.tag === "invalid") {
      return invalidResult(input.input.state, "invalidFill", fillSet.message);
    }
    /* v8 ignore stop -- @preserve */
    return resolvePreparedSlotSpellAct({
      ...input,
      input: { ...input.input, fills },
      fillSet,
    });
  }

  if (input.opensSpellCastReactionWindow !== false) {
    const spellCastReactionWindow = maybeOpenSpellCastInterruptWindow(
      input.input.state,
      spellCastInterruptFrame({
        casterId: input.actorId,
        invocation: input.invocation,
        targetIds: targetAllocation.allocations.map(
          (allocation) => allocation.targetId,
        ),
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
  }

  const allocatedDamageDice = allocatedSpellDamageDice(
    targetAllocation.allocations,
    input.invocation.damage.expr,
  );
  const curseRiders = spellCurseDamageRidersForTargets(
    input.input.state,
    input.actorId,
    targetAllocation.allocations.map(({ targetId }) => targetId),
  );
  if (input.fillSet.damageRoll == null) {
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (input.fillSet.sourceDamageRollPenaltyRolls.length > 0) {
      return invalidResult(
        input.input.state,
        "invalidFill",
        "Source damage roll penalty does not match an active source-side damage penalty.",
      );
    }
    /* v8 ignore stop -- @preserve */
    return needsHolesResult(input.input.state, input.input.subject, [
      repeatedDamageAllocationDamageRollHole(
        input.input.state.combatants.get(input.actorId),
        input.invocation,
        allocatedDamageDice,
        curseRiders,
      ),
    ]);
  }
  const damageRoll = input.fillSet.damageRoll;
  const damageRollResolution = repeatedDamageAllocationDamageRollResolution({
    caster: input.input.state.combatants.get(input.actorId),
    invocation: input.invocation,
    damageRoll,
    allocatedDamageDice,
    curseRiders,
  });
  if (damageRollResolution.tag === "invalid") {
    return invalidResult(
      input.input.state,
      "invalidFill",
      damageRollResolution.message,
    );
  }
  const abilityModifierAdditions = damageRollResolution.additions;

  const source = input.input.state.combatants.get(input.actorId);
  const expectedSourcePenaltyHoles = targetAllocation.allocations.flatMap(
    (allocation, allocationIndex) => {
      const target = input.input.state.combatants.get(allocation.targetId);
      /* v8 ignore start -- @preserve -- Validated allocation IDs come from the current combatant map; resolver state transitions replace combatant values without deleting keys. */
      if (target === undefined) {
        return [];
      }
      /* v8 ignore stop -- @preserve */
      const damageByType = repeatedDamageAllocationSpellDamageByType(
        input.input.state,
        target,
        input.invocation,
        damageRollResolution.ownRoll,
        allocationIndex,
        allocation.count,
        abilityModifierAdditions,
      );
      const hole = sourceDamageRollPenaltyRollHoleForDamageRoll(
        source,
        damageByType,
        repeatedDamageAllocationSourceDamageRollHoleId(
          damageRoll.holeId,
          allocationIndex,
        ),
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
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Source damage roll penalty does not match an active source-side damage penalty.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const creatures: SpellDamageToCreature[] = [];
  for (const [
    allocationIndex,
    allocation,
  ] of targetAllocation.allocations.entries()) {
    const target = input.input.state.combatants.get(allocation.targetId);
    /* v8 ignore start -- @preserve -- Validated allocation IDs come from the current combatant map; resolver state transitions replace combatant values without deleting keys. */
    if (target === undefined) {
      continue;
    }
    /* v8 ignore stop -- @preserve */
    const damageByType = repeatedDamageAllocationSpellDamageByType(
      input.input.state,
      target,
      input.invocation,
      damageRollResolution.ownRoll,
      allocationIndex,
      allocation.count,
      abilityModifierAdditions,
    );
    const sourcePenaltyDamageRollHoleId =
      repeatedDamageAllocationSourceDamageRollHoleId(
        damageRoll.holeId,
        allocationIndex,
      );
    const sourcePenalty = applyAvailableSourceDamageRollPenalty(
      source,
      damageByType,
      sourcePenaltyDamageRollHoleId,
      sourceDamageRollPenaltyRollForDamageRoll(
        input.fillSet.sourceDamageRollPenaltyRolls,
        source,
        damageByType,
        sourcePenaltyDamageRollHoleId,
      ),
    );
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (sourcePenalty.tag === "invalid") {
      return invalidResult(
        input.input.state,
        "invalidFill",
        damageRollAdjustmentRefusal(
          sourcePenalty,
          "Source damage roll penalty does not match an active source-side damage penalty.",
        ),
      );
    }
    /* v8 ignore stop -- @preserve */
    if (sourcePenalty.tag === "needsHoles") {
      return needsHolesResult(input.input.state, input.input.subject, [
        ...sourcePenalty.holes,
      ]);
    }
    creatures.push({
      targetId: allocation.targetId,
      damageByType: sourcePenalty.damageByType,
    });
  }
  const dealt = dealSpellDamageToSeveralCreatures({
    state:
      input.spendsCastResources === false
        ? input.input.state
        : battleStateAfterTargetActionEarlyEndForActor(
            input.input.state,
            input.actorId,
          ),
    sourceProcedureRef: input.invocation.sourceProcedureRef,
    casterId: input.actorId,
    damageRollHoleId: damageRoll.holeId,
    creatures,
    curseDamage: damageRollResolution.curseDamage,
    fillSet: input.fillSet,
  });
  if (dealt.tag !== "ok")
    return pendingDamageRelationshipResult(dealt, {
      errorState: input.input.state,
      awaitState: input.input.state,
      subject: input.input.subject,
    });
  const spent = paidPreparedSlotSpell(input, dealt.state);
  if (spent.tag === "invalid") {
    return spent;
  }
  const nextState = spent.state;
  if (input.opensAfterDamageReactionWindow !== false) {
    const afterDamageEvents = dealt.results.map(
      ({ targetId, amount }): BattleAfterDamageEvent => ({
        damageSourceId: input.actorId,
        damagedId: targetId,
        damageAmount: amount,
        reactionSpellTargetFacts: reactionSpellTargetFactsForAfterDamage({
          facts: targetAllocation.spatialFacts,
          damagedId: targetId,
          damageSourceId: input.actorId,
        }),
      }),
    );
    const afterDamageReactionWindow = openAfterDamageSequenceInterruptWindow({
      state: nextState,
      subject: input.input.subject,
      events: afterDamageEvents,
      objectDamages: [],
      objectIgnitions: [],
      droppedObjects: [],
      handledInterruptTrigger: input.input.handledInterruptTrigger,
    });
    if (afterDamageReactionWindow.tag === "needsHoles") {
      return afterDamageReactionWindow;
    }
  }

  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

/** The battle once the spell is paid for. A released spell was paid for when it was readied. */
function paidPreparedSlotSpell(
  input: Parameters<typeof resolvePreparedSlotSpellAct>[0],
  damaged: BattleState,
): ReturnType<typeof spendSpellCastResources> {
  return input.spendsCastResources === false
    ? { tag: "resolved", state: damaged, snapshot: snapshotBattle(damaged) }
    : spendConfiguredSpellCastResources({ resolution: input, state: damaged });
}

function spellAllocationSpatialFacts(
  facts: readonly BattleTargetSpatialFact[],
): readonly BattleSpellTargetAllocationSpatialFact[] | null {
  const allocationFacts = facts.filter(
    (fact): fact is BattleSpellTargetAllocationSpatialFact =>
      fact.kind === "spellTarget" ||
      fact.kind === "damageSourceWithinReactionRange",
  );
  return allocationFacts.length === facts.length ? allocationFacts : null;
}

function repeatedDamageAllocationSourceDamageRollHoleId(
  damageRollHoleId: BattleHoleId,
  allocationIndex: number,
): BattleHoleId {
  return holeId(`${damageRollHoleId}:allocation:${allocationIndex}`);
}

function repeatedDamageAllocationSpellDamageByType(
  state: BattleState,
  target: BattleCreatureState,
  invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "repeatedDamageAllocation" }
  >,
  damageRoll: Extract<BattleFill, { readonly kind: "rolledDice" }>,
  allocationIndex: number,
  repeatedEffectCount: number,
  abilityModifierAdditions: readonly SpellDamageRollAbilityModifierAddition[],
): ReadonlyMap<DamageType, number> {
  if (repeatedDamageAllocationNegatedForTarget(state, target)) {
    return new Map();
  }
  const group = damageRoll.value[allocationIndex];
  /* v8 ignore start -- @preserve -- validatePreparedSlotSpellDamageGroups proves one dense dice group per validated allocation entry before this helper is called. */
  if (group === undefined) {
    return new Map();
  }
  /* v8 ignore stop -- @preserve */
  const diceTotal = group.results.reduce(
    (groupTotal, dieResult): number => groupTotal + Number(dieResult),
    0,
  );
  // The caster's modifier joins one dart's roll: it is added once to its
  // target's damage, not once per dart.
  const flat =
    (invocation.damage.expr.flat ?? 0) * repeatedEffectCount +
    additionAmountForGroup(abilityModifierAdditions, allocationIndex);
  return addDamageAmountForType(
    new Map(),
    invocation.damage.damageType,
    diceTotal + flat,
  );
}

type RepeatedDamageAllocationInvocation = Extract<
  BattleExecutableSpellInvocation,
  { readonly procedure: "repeatedDamageAllocation" }
>;

type AllocatedDamageDice =
  BattleAllocatedSpellDamageRollHole["allocatedDamageDice"];

/** The modifiers the caster can add to one target's roll (one dart's). */
function repeatedDamageAllocationAbilityModifierOptions(
  caster: BattleCreatureState | undefined,
  invocation: RepeatedDamageAllocationInvocation,
  allocatedDamageDice: AllocatedDamageDice,
): ReturnType<typeof spellDamageRollAbilityModifierOptions> {
  const options = spellDamageRollAbilityModifierOptions(
    caster,
    invocation.spellRuleFacts,
    allocatedDamageDice.groups.map(() => invocation.damage.damageType),
  );
  // Every group deals the same damage type, so the label names the target.
  const labeled = allocatedDamageDice.groups.flatMap((group, groupIndex) =>
    (options ?? [])
      .filter((option) => option.groupIndex === groupIndex)
      .map((option) => ({
        ...option,
        label: `${option.label} of the darts at ${group.targetId}`,
      })),
  );
  return isReadonlyArrayNonEmpty(labeled) ? labeled : null;
}

/**
 * The allocated damage roll hole, with the modifiers it offers and the
 * caster's curses on the darts' targets.
 */
function repeatedDamageAllocationDamageRollHole(
  caster: BattleCreatureState | undefined,
  invocation: RepeatedDamageAllocationInvocation,
  allocatedDamageDice: AllocatedDamageDice,
  curseRiders: readonly SpellCurseDamageRider[],
): BattleAllocatedSpellDamageRollHole {
  const { spellTargetDamageRiders: _hitRiders, ...damageHole } =
    spellDamageHole(invocation);
  const hole = { ...damageHole, allocatedDamageDice };
  const modifiers = repeatedDamageAllocationAbilityModifierOptions(
    caster,
    invocation,
    allocatedDamageDice,
  );
  return withSpellCurseDamageRiders(
    withSpellDamageRollAbilityModifierOptions(hole, modifiers),
    curseRiders,
  );
}

/**
 * The amounts the caster's chosen modifiers add to the targets' rolls, or why
 * the allocated damage roll fill doesn't match its hole.
 */
function repeatedDamageAllocationDamageRollResolution(input: {
  readonly caster: BattleCreatureState | undefined;
  readonly invocation: RepeatedDamageAllocationInvocation;
  readonly damageRoll: BattleRolledDiceFill;
  readonly allocatedDamageDice: AllocatedDamageDice;
  readonly curseRiders: readonly SpellCurseDamageRider[];
}) {
  return resolveSpellDamageRollWithCurses(
    input.damageRoll,
    input.curseRiders,
    (ownRoll) =>
      spellDamageRollAbilityModifierAdditionsResolution({
        offered:
          repeatedDamageAllocationAbilityModifierOptions(
            input.caster,
            input.invocation,
            input.allocatedDamageDice,
          ) ?? [],
        damageRoll: ownRoll,
        validateRolledDamage: (rolledDamage) =>
          validateSpellDamageFill(rolledDamage, input.invocation, false) ??
          validatePreparedSlotSpellDamageGroups(
            rolledDamage,
            input.allocatedDamageDice,
          ),
      }),
  );
}
