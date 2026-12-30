// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
import { combatantAnchoredAreaOriginIs } from "./spell-area-origin.ts";
// Granted area Save damage: the Magic action a spell grants the creature it is
// attached to, and the strike a casting makes at once.
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-dragons-breath-granted-action
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DRAGONS_BREATH_GRANTED_ACTION
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-call-lightning-strikes
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CALL_LIGHTNING_STRIKES
import {
  canSpendAction,
  spendAction,
} from "@dnd/shared-algebras/action-economy-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import * as Result from "effect/Result";
import { isReadonlyArrayNonEmpty } from "effect/Array";
import type { CombatantId } from "../identity.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import { spellActiveEffectExecutionRef } from "../effect-execution-ref.ts";
import {
  applyBattleHitPointDamage,
  concentrationSavingThrowHole,
  damageLifecycleConcentrationSavingThrowHoles,
  fillsMatchingHoleIds,
  resolveSaveGatedConditionDamageRepeatSave,
} from "./damage-apply.ts";
import { damageDispositionQuestions } from "./shared-damage-disposition.ts";
import { casterSeesPoint } from "./caster-sight.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import { savingThrowOutcomesThatStand } from "./d20-test-rolls-that-stand.ts";
import {
  damageRollAdjustmentRefusal,
  applyAvailableSpellDamageReduction,
  applySourceDamageRollPenaltyFromRolls,
  damageAmountByTypeAfterTargetAdjustments,
  damageAmountByTypeEntriesToMap,
  damageByTypeWithCurseDamage,
  isSourceDamageRollPenaltyRollFill,
  isSpellDamageReductionRollFill,
  LOWERING_DIE_MISMATCH,
  spellDamageReductionRollForTarget,
  damageTakenByTarget,
} from "./damage-helpers.ts";
import { extendSavingThrowOngoingFeatures } from "./attack-roll.ts";
import { parseSavingThrowRelationshipFacts } from "./roll-trigger-relationship-facts.ts";
import { combatantCanTakeActions } from "./creature-state-execution.ts";

import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import { damageDispositionFillsValidation } from "./attack-damage-apply.ts";
import { battleStateAfterTargetActionEarlyEndForActor } from "./targeting-save-interdiction.ts";
import type {
  BattleAttackDamageDispositionHole,
  BattleCreatureState,
  BattleGrantedAreaSaveDamageActionArea,
  BattleGrantedAreaSaveDamageActionDamageRollHole,
  BattleFill,
  BattleHoleId,
  BattleResolutionInputForSubject,
  BattleResolutionResult,
  BattleSpellAreaChoice,
  BattleState,
} from "../battle-state-execution.ts";
import {
  type LaterSpellDamageRoll,
  laterSpellDamageRollHole,
  laterSpellDamageRollIssue,
  laterSpellRolledDamage,
} from "./later-spell-damage.ts";
import { spellCurseDamageTo } from "./spell-curse-damage.ts";
import { damageAfterHalfDamageSave } from "./save-damage-result.ts";
import { stateWithLaterSpellDamageRollAbilityModifierUses } from "./spell-damage-roll-ability-modifier-uses.ts";
import { snapshotBattle } from "./battle-snapshot.ts";

import {
  grantedAreaSaveDamageActionSavingThrowOutcomeHole,
  type GrantedAreaSaveDamageActionEffect,
  type GrantedAreaSaveDamageActionSubject,
} from "./granted-area-save-damage-discovery.ts";
import { boundGrantedAreaSaveDamageActionEffect } from "./spell-modifier-binding.ts";
import { ongoingFeatureEnemyRelationshipDecisionRequired } from "./ongoing-feature-relationship.ts";
import { grantedAreaSaveDamageActionHoleKey } from "./selected-effect-hole-key.ts";
import { saveGatedConditionDamageOccurrenceKeyForHoleTarget } from "./staged-condition-repeat-save.ts";
type ExpectedGrantedAreaSaveDamageFill = {
  readonly kind: BattleFill["kind"];
  readonly holeId: BattleHoleId;
};
type GrantedAreaSaveDamageActionDamageEntry = {
  readonly targetId: CombatantId;
  readonly targetForHoles: BattleCreatureState;
  readonly damageByType: ReturnType<typeof damageAmountByTypeEntriesToMap>;
  readonly spellDamageReductionRoll:
    | Extract<BattleFill, { readonly kind: "rolledDice" }>
    | undefined;
  readonly damageAmount: number;
  readonly spellDamageReductionHoles: readonly ExpectedGrantedAreaSaveDamageFill[];
};
type GrantedAreaSaveDamageActionOutcomes = NonNullable<
  ReturnType<typeof savingThrowFillFor>
>["value"]["outcomes"];

export function resolveGrantedAreaSaveDamageActionCommand(
  input: BattleResolutionInputForSubject<GrantedAreaSaveDamageActionSubject>,
): BattleResolutionResult {
  const actor = input.state.combatants.get(input.subject.actorId);
  if (
    !combatantCanTakeActions(input.state, actor) ||
    !canSpendAction(input.state.currentTurnResources, "magic")
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Magic action is no longer available for Granted area Save damage.",
    );
  }
  const effect = activeGrantedAreaSaveDamageActionEffect(
    input.state,
    actor,
    input.subject,
  );
  if (effect === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Granted area Save damage requires an active target-attached effect.",
    );
  }
  return resolveGrantedAreaSaveDamageStrike({
    state: input.state,
    holdState: input.state,
    subject: input.subject,
    actorId: input.subject.actorId,
    battleObserverSenses: input.battleObserverSenses,
    fills: input.fills,
    effect,
    // The resolver proves Magic-action availability before processing fills,
    // and fill processing does not modify turn resources.
    takeAction: (state) => ({
      ...state,
      currentTurnResources: Result.getOrThrow(
        spendAction(state.currentTurnResources, "magic"),
      ),
    }),
  });
}

/**
 * One strike of a granted area save-damage action: the Magic Action an effect
 * grants (Dragon's Breath's exhalation, Call Lightning's later bolts), or the
 * strike a casting makes at once (Call Lightning's first bolt).
 */
export type GrantedAreaSaveDamageStrike = {
  /** The state the strike resolves in. */
  readonly state: BattleState;
  /** The state the battle stays in while the strike needs holes or is refused. */
  readonly holdState: BattleState;
  readonly subject: BattleSubject;
  readonly actorId: CombatantId;
  /** The senses the runtime session knows, for a point the actor must see. */
  readonly battleObserverSenses: BattleObserverSenses | undefined;
  readonly fills: readonly BattleFill[];
  readonly effect: GrantedAreaSaveDamageActionEffect;
  /** The state once the strike's action is taken. */
  readonly takeAction: (state: BattleState) => BattleState;
};

/** Resolves one strike of a granted area save-damage action. */
export function resolveGrantedAreaSaveDamageStrike(
  input: GrantedAreaSaveDamageStrike,
): BattleResolutionResult {
  const { effect } = input;
  const saveHole = grantedAreaSaveDamageActionSavingThrowOutcomeHole(
    input.state,
    input.actorId,
    effect,
  );
  const saveFill = savingThrowFillFor(input.fills, saveHole.holeId);
  if (saveFill === undefined) {
    const fillsValidation = validateExpectedGrantedAreaSaveDamageFills(
      input.fills,
      [{ kind: "savingThrowOutcome", holeId: saveHole.holeId }],
    );
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (fillsValidation !== null) {
      return invalidResult(input.holdState, "invalidFill", fillsValidation);
    }
    /* v8 ignore stop -- @preserve */
    return needsHolesResult(input.holdState, input.subject, [saveHole]);
  }
  const saveIssue = strikeSavingThrowFillIssue(input, saveFill);
  if (saveIssue !== null) {
    return invalidResult(input.holdState, "invalidFill", saveIssue);
  }
  const outcomes = savingThrowOutcomesThatStand(saveFill.value).outcomes;
  const savingThrowTargetIds = outcomes.map((outcome) => outcome.targetId);
  const relationshipFacts = parseSavingThrowRelationshipFacts(
    saveFill.relationshipFacts ?? [],
    input.actorId,
    savingThrowTargetIds,
    ongoingFeatureEnemyRelationshipDecisionRequired(
      input.state,
      input.actorId,
      "enemySavingThrow",
    ),
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (relationshipFacts === null) {
    return invalidResult(
      input.holdState,
      "invalidFill",
      "Granted area Save damage relationship facts must answer the saving-throw hole request.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (outcomes.length === 0) {
    const fillsValidation = validateExpectedGrantedAreaSaveDamageFills(
      input.fills,
      [{ kind: "savingThrowOutcome", holeId: saveHole.holeId }],
    );
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (fillsValidation !== null) {
      return invalidResult(input.holdState, "invalidFill", fillsValidation);
    }
    /* v8 ignore stop -- @preserve */
    const resolvedState = battleStateAfterGrantedAreaSaveDamageAction(
      input,
      savingThrowTargetIds,
      relationshipFacts,
    );
    return {
      tag: "resolved",
      state: resolvedState,
      snapshot: snapshotBattle(resolvedState),
    };
  }

  return resolveGrantedAreaSaveDamageActionDamage({
    input,
    effect,
    saveHole,
    outcomes,
    savingThrowTargetIds,
    relationshipFacts,
  });
}

function resolveGrantedAreaSaveDamageActionDamage(stage: {
  readonly input: GrantedAreaSaveDamageStrike;
  readonly effect: GrantedAreaSaveDamageActionEffect;
  readonly saveHole: ReturnType<
    typeof grantedAreaSaveDamageActionSavingThrowOutcomeHole
  >;
  readonly outcomes: GrantedAreaSaveDamageActionOutcomes;
  readonly savingThrowTargetIds: readonly CombatantId[];
  readonly relationshipFacts: Parameters<
    typeof extendSavingThrowOngoingFeatures
  >[3];
}): BattleResolutionResult {
  const {
    effect,
    outcomes,
    saveHole,
    savingThrowTargetIds,
    relationshipFacts,
  } = stage;
  const input = stage.input;
  const damageRoll = grantedAreaSaveDamageActionDamageRoll(
    effect,
    savingThrowTargetIds,
  );
  const damageHole = grantedAreaSaveDamageActionDamageRollHole(
    input.state,
    effect,
    damageRoll,
  );
  const damageFill = rolledDiceFillFor(input.fills, damageHole.holeId);
  if (damageFill === undefined) {
    const damageFillsValidation = validateExpectedGrantedAreaSaveDamageFillKind(
      input.fills,
      "rolledDice",
      [damageHole.holeId],
    );
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (damageFillsValidation !== null) {
      return invalidResult(
        input.holdState,
        "invalidFill",
        damageFillsValidation,
      );
    }
    /* v8 ignore stop -- @preserve */
    return needsHolesResult(input.holdState, input.subject, [damageHole]);
  }
  const damageValidation = laterSpellDamageRollIssue(
    input.state,
    damageRoll,
    damageFill,
  );
  if (damageValidation !== null) {
    return invalidResult(input.holdState, "invalidFill", damageValidation);
  }

  const preparation = prepareGrantedAreaSaveDamageEntries({
    input,
    effect,
    outcomes,
    damageRoll,
    damageHole,
    damageFill,
  });
  if (preparation.tag === "resolution") return preparation.result;
  return resolveGrantedAreaSaveDamageLifecycle({
    input,
    saveHole,
    damageHole,
    effect,
    damageFill,
    savingThrowTargetIds,
    relationshipFacts,
    resolvedDamageEntries: preparation.entries,
  });
}

type ResolvedGrantedAreaSaveDamageActionDamageEntry =
  GrantedAreaSaveDamageActionDamageEntry & {
    readonly damageRepeatSave: Extract<
      ReturnType<typeof resolveSaveGatedConditionDamageRepeatSave>,
      { readonly tag: "ok" }
    >;
  };

type GrantedAreaSaveDamageEntryPreparation =
  | {
      readonly tag: "ok";
      readonly entries: readonly ResolvedGrantedAreaSaveDamageActionDamageEntry[];
    }
  | { readonly tag: "resolution"; readonly result: BattleResolutionResult };

function prepareGrantedAreaSaveDamageEntries(stage: {
  readonly input: GrantedAreaSaveDamageStrike;
  readonly effect: GrantedAreaSaveDamageActionEffect;
  readonly outcomes: GrantedAreaSaveDamageActionOutcomes;
  readonly damageRoll: LaterSpellDamageRoll;
  readonly damageHole: BattleGrantedAreaSaveDamageActionDamageRollHole;
  readonly damageFill: Extract<BattleFill, { readonly kind: "rolledDice" }>;
}): GrantedAreaSaveDamageEntryPreparation {
  const { input, effect, outcomes, damageRoll, damageHole, damageFill } = stage;

  const spellDamageReductionRolls = input.fills.filter(
    (fill): fill is Extract<BattleFill, { readonly kind: "rolledDice" }> =>
      fill.kind === "rolledDice" && isSpellDamageReductionRollFill(fill),
  );
  const damageEntriesByTarget: GrantedAreaSaveDamageActionDamageEntry[] = [];
  const rolled = laterSpellRolledDamage(input.state, damageRoll, damageFill);
  const penalized = exhaleRollAfterPenalty({
    input,
    effect,
    damageFill,
    rolledDamage: rolled.rolledDamage,
  });
  if (penalized.tag === "resolution") return penalized;
  const { rolledDamage, penaltyHoles } = penalized;
  const { curseDamage } = rolled;
  for (const outcome of outcomes) {
    // Saving-throw fill validation proves every affected outcome target belongs
    // to this battle before damage entries are projected.
    const target = input.state.combatants.get(outcome.targetId)!;
    const unadjusted = damageAfterHalfDamageSave({
      state: input.state,
      target,
      ability: effect.save.ability,
      savingThrowSucceeded: outcome.succeeded,
      rolledDamage,
    });
    const damageByType = damageByTypeWithCurseDamage(
      input.state,
      damageAmountByTypeEntriesToMap([
        { damageType: effect.damageType, amount: unadjusted },
      ]),
      spellCurseDamageTo(curseDamage, outcome.targetId),
    );
    const spellDamageReductionRoll = spellDamageReductionRollForTarget(
      spellDamageReductionRolls,
      target,
      damageByType,
    );
    const spellReduction = applyAvailableSpellDamageReduction(
      target,
      damageByType,
      spellDamageReductionRoll,
    );
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (spellReduction.tag === "invalid") {
      return {
        tag: "resolution",
        result: invalidResult(
          input.holdState,
          "invalidFill",
          damageRollAdjustmentRefusal(
            spellReduction,
            "Spell damage reduction roll does not match an unused matching damage-reduction spell effect.",
          ),
        ),
      };
    }
    /* v8 ignore stop -- @preserve */
    if (spellReduction.tag === "needsHoles") {
      return {
        tag: "resolution",
        result: needsHolesResult(input.holdState, input.subject, [
          ...spellReduction.holes,
        ]),
      };
    }
    damageEntriesByTarget.push({
      targetId: outcome.targetId,
      targetForHoles: spellReduction.target,
      damageByType,
      spellDamageReductionRoll,
      damageAmount: damageAmountByTypeAfterTargetAdjustments(
        input.state,
        spellReduction.target,
        spellReduction.damageByType,
      ),
      spellDamageReductionHoles: [
        ...penaltyHoles,
        ...(spellDamageReductionRoll === undefined
          ? []
          : [
              {
                kind: "rolledDice" as const,
                holeId: spellDamageReductionRoll.holeId,
              },
            ]),
      ],
    });
  }
  return resolveGrantedAreaDamageRepeatSaveEntries(
    input,
    damageHole,
    damageEntriesByTarget,
  );
}

/**
 * The exhale's roll less the 1d8 that a caster under Ray of Enfeeblement
 * subtracts from its damage rolls (spells.md:4499). The roll is the casting's,
 * as for its curses and modifiers (ASSUMPTIONS.md A227, A95, A130), so the
 * exhaling creature's Ray does not lower it.
 */
function exhaleRollAfterPenalty(stage: {
  readonly input: GrantedAreaSaveDamageStrike;
  readonly effect: GrantedAreaSaveDamageActionEffect;
  readonly damageFill: Extract<BattleFill, { readonly kind: "rolledDice" }>;
  readonly rolledDamage: number;
}):
  | {
      readonly tag: "ok";
      readonly rolledDamage: number;
      readonly penaltyHoles: readonly ExpectedGrantedAreaSaveDamageFill[];
    }
  | { readonly tag: "resolution"; readonly result: BattleResolutionResult } {
  const { input, effect, damageFill } = stage;
  const { roll, result } = applySourceDamageRollPenaltyFromRolls(
    input.state.combatants.get(effect.sourceCombatantId),
    damageAmountByTypeEntriesToMap([
      { damageType: effect.damageType, amount: stage.rolledDamage },
    ]),
    damageFill.holeId,
    input.fills.filter(
      (fill): fill is Extract<BattleFill, { readonly kind: "rolledDice" }> =>
        fill.kind === "rolledDice" && isSourceDamageRollPenaltyRollFill(fill),
    ),
  );
  if (result.tag === "needsHoles")
    return {
      tag: "resolution",
      result: needsHolesResult(input.holdState, input.subject, [
        ...result.holes,
      ]),
    };
  if (result.tag === "invalid")
    return {
      tag: "resolution",
      result: invalidResult(
        input.holdState,
        "invalidFill",
        damageRollAdjustmentRefusal(result, LOWERING_DIE_MISMATCH),
      ),
    };
  return {
    tag: "ok",
    rolledDamage: result.damageByType.get(effect.damageType) ?? 0,
    penaltyHoles:
      roll === undefined ? [] : [{ kind: "rolledDice", holeId: roll.holeId }],
  };
}

function resolveGrantedAreaDamageRepeatSaveEntries(
  input: GrantedAreaSaveDamageStrike,
  damageHole: BattleGrantedAreaSaveDamageActionDamageRollHole,
  damageEntriesByTarget: readonly GrantedAreaSaveDamageActionDamageEntry[],
): GrantedAreaSaveDamageEntryPreparation {
  const resolvedDamageEntries: ResolvedGrantedAreaSaveDamageActionDamageEntry[] =
    [];
  for (const entry of damageEntriesByTarget) {
    const damageRepeatSave = resolveSaveGatedConditionDamageRepeatSave({
      state: input.state,
      target: entry.targetForHoles,
      damageAmount: entry.damageAmount,
      fills: input.fills.filter(
        (
          fill,
        ): fill is Extract<
          BattleFill,
          { readonly kind: "savingThrowOutcome" }
        > => fill.kind === "savingThrowOutcome",
      ),
      damageOccurrenceKey: saveGatedConditionDamageOccurrenceKeyForHoleTarget({
        holeId: damageHole.holeId,
        targetId: entry.targetId,
      }),
    });
    if (damageRepeatSave.tag === "invalid") {
      return {
        tag: "resolution",
        result: invalidResult(
          input.holdState,
          "invalidFill",
          damageRepeatSave.message,
        ),
      };
    }
    if (damageRepeatSave.tag === "needsHoles") {
      return {
        tag: "resolution",
        result: needsHolesResult(
          input.holdState,
          input.subject,
          damageRepeatSave.missingHoles,
        ),
      };
    }
    resolvedDamageEntries.push({ ...entry, damageRepeatSave });
  }
  return { tag: "ok", entries: resolvedDamageEntries };
}

function resolveGrantedAreaSaveDamageLifecycle(stage: {
  readonly input: GrantedAreaSaveDamageStrike;
  readonly saveHole: ReturnType<
    typeof grantedAreaSaveDamageActionSavingThrowOutcomeHole
  >;
  readonly damageHole: BattleGrantedAreaSaveDamageActionDamageRollHole;
  readonly effect: GrantedAreaSaveDamageActionEffect;
  readonly damageFill: Extract<BattleFill, { readonly kind: "rolledDice" }>;
  readonly savingThrowTargetIds: readonly CombatantId[];
  readonly relationshipFacts: Parameters<
    typeof extendSavingThrowOngoingFeatures
  >[3];
  readonly resolvedDamageEntries: readonly ResolvedGrantedAreaSaveDamageActionDamageEntry[];
}): BattleResolutionResult {
  const {
    input,
    saveHole,
    damageHole,
    effect,
    damageFill,
    savingThrowTargetIds,
    relationshipFacts,
    resolvedDamageEntries,
  } = stage;
  const concentrationHoles = resolvedDamageEntries.flatMap((entry) => {
    return entry.damageAmount <= 0
      ? []
      : damageLifecycleConcentrationSavingThrowHoles({
          state: input.state,
          target: entry.targetForHoles,
          damageAmount: entry.damageAmount,
        });
  });
  const concentrationFills = input.fills.filter(
    (
      fill,
    ): fill is Extract<
      BattleFill,
      { readonly kind: "concentrationSavingThrow" }
    > => fill.kind === "concentrationSavingThrow",
  );
  const concentrationHoleIds = new Set(
    concentrationHoles.map((hole) => hole.holeId),
  );
  const missingConcentrationHoles = concentrationHoles.filter(
    (hole) => !concentrationFills.some((fill) => fill.holeId === hole.holeId),
  );
  if (isReadonlyArrayNonEmpty(missingConcentrationHoles)) {
    return needsHolesResult(
      input.holdState,
      input.subject,
      missingConcentrationHoles,
    );
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    concentrationFills.some((fill) => !concentrationHoleIds.has(fill.holeId))
  ) {
    return invalidResult(
      input.holdState,
      "invalidFill",
      "Concentration Saving Throw fill is only valid for a concentrating Granted area Save damage damage target.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const damageDispositions = input.fills.filter(
    (
      fill,
    ): fill is Extract<
      BattleFill,
      { readonly kind: "attackDamageDisposition" }
    > => fill.kind === "attackDamageDisposition",
  );
  const applied = applyGrantedAreaSaveDamageEntries({
    input,
    effect,
    damageFill,
    savingThrowTargetIds,
    relationshipFacts,
    resolvedDamageEntries,
    concentrationFills,
    damageDispositions,
  });
  if (applied.tag === "result") return applied.result;
  const { state: damaged, damageDispositionHoles } = applied;
  const dispositionValidation = damageDispositionFillsValidation({
    holes: damageDispositionHoles,
    fills: damageDispositions,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (dispositionValidation !== null) {
    return invalidResult(input.holdState, "invalidFill", dispositionValidation);
  }
  /* v8 ignore stop -- @preserve */
  const fillsValidation = validateExpectedGrantedAreaSaveDamageFills(
    input.fills,
    [
      { kind: "savingThrowOutcome", holeId: saveHole.holeId },
      { kind: "rolledDice", holeId: damageHole.holeId },
      ...resolvedDamageEntries.flatMap(
        (entry) => entry.spellDamageReductionHoles,
      ),
      ...resolvedDamageEntries.flatMap((entry) =>
        entry.damageRepeatSave.holes.map((hole) => ({
          kind: "savingThrowOutcome" as const,
          holeId: hole.holeId,
        })),
      ),
      ...concentrationHoles.map((hole) => ({
        kind: "concentrationSavingThrow" as const,
        holeId: hole.holeId,
      })),
      ...damageDispositionHoles.map((hole) => ({
        kind: "attackDamageDisposition" as const,
        holeId: hole.holeId,
      })),
    ],
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (fillsValidation !== null) {
    return invalidResult(input.holdState, "invalidFill", fillsValidation);
  }
  /* v8 ignore stop -- @preserve */

  return {
    tag: "resolved",
    state: damaged,
    snapshot: snapshotBattle(damaged),
  };
}

/**
 * Damages each creature in turn, and asks about a drop to 0 Hit Points when it
 * comes: damage that a creature shares can come before or after its own.
 */
function applyGrantedAreaSaveDamageEntries(stage: {
  readonly input: GrantedAreaSaveDamageStrike;
  readonly effect: GrantedAreaSaveDamageActionEffect;
  readonly damageFill: Extract<BattleFill, { readonly kind: "rolledDice" }>;
  readonly savingThrowTargetIds: readonly CombatantId[];
  readonly relationshipFacts: Parameters<
    typeof extendSavingThrowOngoingFeatures
  >[3];
  readonly resolvedDamageEntries: readonly ResolvedGrantedAreaSaveDamageActionDamageEntry[];
  readonly concentrationFills: readonly Extract<
    BattleFill,
    { readonly kind: "concentrationSavingThrow" }
  >[];
  readonly damageDispositions: readonly Extract<
    BattleFill,
    { readonly kind: "attackDamageDisposition" }
  >[];
}):
  | {
      readonly tag: "applied";
      readonly state: BattleState;
      readonly damageDispositionHoles: readonly BattleAttackDamageDispositionHole[];
    }
  | { readonly tag: "result"; readonly result: BattleResolutionResult } {
  const {
    input,
    effect,
    damageFill,
    savingThrowTargetIds,
    relationshipFacts,
    resolvedDamageEntries,
    concentrationFills,
    damageDispositions,
  } = stage;
  let damaged = stateWithLaterSpellDamageRollAbilityModifierUses(
    battleStateAfterGrantedAreaSaveDamageAction(
      input,
      savingThrowTargetIds,
      relationshipFacts,
    ),
    effect,
    damageFill,
  );
  const damageDispositionHoles: BattleAttackDamageDispositionHole[] = [];
  for (const entry of resolvedDamageEntries) {
    // Damage application preserves combatant membership, and fill validation
    // proved this target was present before the sequential damage lifecycle.
    const currentTarget = damaged.combatants.get(entry.targetId)!;
    const spellReduction = applyAvailableSpellDamageReduction(
      currentTarget,
      entry.damageByType,
      entry.spellDamageReductionRoll,
    );
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (spellReduction.tag !== "ok") {
      return {
        tag: "result",
        result: invalidResult(
          input.holdState,
          "invalidFill",
          damageRollAdjustmentRefusal(
            spellReduction,
            "Spell damage reduction state changed before Granted area Save damage damage could resolve.",
          ),
        ),
      };
    }
    /* v8 ignore stop -- @preserve */
    const damage = damageTakenByTarget(
      damaged,
      spellReduction.target,
      spellReduction.damageByType,
    );
    const { damageAmount } = damage;
    if (damageAmount <= 0) {
      continue;
    }
    const dispositions = damageDispositionQuestions({
      state: damaged,
      target: spellReduction.target,
      damageAmount,
      damageSourceId: input.actorId,
      damageEventHoleId: damageFill.holeId,
      fills: damageDispositions,
    });
    if (isReadonlyArrayNonEmpty(dispositions.missing)) {
      return {
        tag: "result",
        result: needsHolesResult(
          input.holdState,
          input.subject,
          dispositions.missing,
        ),
      };
    }
    damageDispositionHoles.push(...dispositions.holes);
    const targetConcentrationHole = concentrationSavingThrowHole(
      damaged,
      spellReduction.target,
      damageAmount,
    );
    const concentrationLifecycleHoles =
      damageLifecycleConcentrationSavingThrowHoles({
        state: damaged,
        target: spellReduction.target,
        damageAmount,
      });
    damaged = applyBattleHitPointDamage({
      saveGatedConditionDamageRepeatSave: entry.damageRepeatSave.context,
      state: damaged,
      target: spellReduction.target,
      ...damage,
      deathFailuresAtZeroHp: 1,
      damageSourceId: input.actorId,
      concentrationSavingThrow:
        targetConcentrationHole === null
          ? undefined
          : concentrationFills.find(
              (fill) => fill.holeId === targetConcentrationHole.holeId,
            ),
      linkedDefenseResistanceDamageShareConcentrationSavingThrows:
        fillsMatchingHoleIds(concentrationFills, concentrationLifecycleHoles),
      ...dispositions.answers,
    });
  }
  return { tag: "applied", state: damaged, damageDispositionHoles };
}

function battleStateAfterGrantedAreaSaveDamageAction(
  input: GrantedAreaSaveDamageStrike,
  targetIds: readonly CombatantId[],
  relationshipFacts: Parameters<typeof extendSavingThrowOngoingFeatures>[3],
): BattleState {
  return battleStateAfterTargetActionEarlyEndForActor(
    extendSavingThrowOngoingFeatures(
      input.takeAction(input.state),
      input.actorId,
      targetIds,
      relationshipFacts,
    ),
    input.actorId,
  );
}

/**
 * The strike's one damage roll, against every creature in the area. The
 * damage is the spell's, so its caster is the one whose curses add to it, not
 * the creature that exhales (ASSUMPTIONS.md A130).
 */
function grantedAreaSaveDamageActionDamageRoll(
  effect: GrantedAreaSaveDamageActionEffect,
  targetIds: readonly CombatantId[],
): LaterSpellDamageRoll {
  return {
    source: effect,
    damage: {
      expr: grantedAreaSaveDamageActionDamageExpr(effect),
      damageType: effect.damageType,
    },
    targetIds,
  };
}

/**
 * The strike's damage roll hole. Each strike's roll is a damage roll
 * of the casting that granted it, so it offers the caster's modifiers until
 * one of the casting's rolls takes one (ASSUMPTIONS.md A95).
 */
function grantedAreaSaveDamageActionDamageRollHole(
  state: BattleState,
  effect: GrantedAreaSaveDamageActionEffect,
  damageRoll: LaterSpellDamageRoll,
): BattleGrantedAreaSaveDamageActionDamageRollHole {
  const expr = grantedAreaSaveDamageActionDamageExpr(effect);
  const key = grantedAreaSaveDamageActionHoleKey(
    spellActiveEffectExecutionRef(effect),
    `damage-result:${expr.dice}d${expr.dieSize}`,
  );
  return laterSpellDamageRollHole<BattleGrantedAreaSaveDamageActionDamageRollHole>(
    state,
    damageRoll,
    {
      kind: "rolledDice",
      holeId: holeId(key),
      holeInstanceKey: holeInstanceKey(key),
      label: `Granted area Save damage damage (${expr.dice}d${expr.dieSize})`,
      grantedAreaSaveDamageAction: {
        sourceCombatantId: effect.sourceCombatantId,
        sourceProcedureRef: effect.sourceProcedureRef,
        damageType: effect.damageType,
        expr,
      },
    },
  );
}

function grantedAreaSaveDamageActionDamageExpr(
  effect: GrantedAreaSaveDamageActionEffect,
): {
  readonly dice: GrantedAreaSaveDamageActionEffect["damageDice"];
  readonly dieSize: GrantedAreaSaveDamageActionEffect["damageDieSize"];
} {
  return { dice: effect.damageDice, dieSize: effect.damageDieSize };
}

function activeGrantedAreaSaveDamageActionEffect(
  state: BattleState,
  actor: BattleCreatureState | undefined,
  subject: GrantedAreaSaveDamageActionSubject,
): GrantedAreaSaveDamageActionEffect | undefined {
  const effect = actor?.activeEffects.find(
    (candidate) =>
      candidate.kind === "grantedAreaSaveDamageAction" &&
      spellActiveEffectExecutionRef(candidate) === subject.effectRef,
  );
  return effect?.kind === "grantedAreaSaveDamageAction"
    ? boundGrantedAreaSaveDamageActionEffect(state, effect)
    : undefined;
}

function strikeSavingThrowFillIssue(
  input: GrantedAreaSaveDamageStrike,
  fill: Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>,
): string | null {
  return (
    validateGrantedAreaSaveDamageActionSavingThrowFill(
      input.state,
      input.actorId,
      input.effect.area,
      fill,
    ) ?? unseenStrikePointIssue(input, fill)
  );
}

/** A strike at a chosen point needs its caster to see it; a Cone has no point. */
function unseenStrikePointIssue(
  input: GrantedAreaSaveDamageStrike,
  fill: Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>,
): string | null {
  if (
    !("area" in fill.value) ||
    fill.value.area.kind !== "visiblePointSphereArea"
  ) {
    return null;
  }
  return casterSeesPoint({
    state: input.state,
    casterId: input.actorId,
    battleObserverSenses: input.battleObserverSenses,
    sightFacts: fill.value.area.casterSightFacts,
  })
    ? null
    : "The caster must see the point its strike falls on.";
}

/* v8 ignore start -- @preserve -- Malformed saving-throw validator: Granted area Save damage discovery supplies the actor-owned area, unique affected targets, and matching outcomes; admitted damage execution remains measured. */
function validateGrantedAreaSaveDamageActionSavingThrowFill(
  state: BattleState,
  actorId: CombatantId,
  effectArea: BattleGrantedAreaSaveDamageActionArea,
  fill: Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>,
): string | null {
  if (!("area" in fill.value)) {
    return "Granted area Save damage requires area facts.";
  }
  const area = fill.value.area;
  if (!combatantAnchoredAreaOriginIs(area, actorId)) {
    return "Granted area Save damage area must originate from the acting creature.";
  }
  const areaValidation = validateGrantedAreaSaveDamageActionArea(
    state,
    effectArea,
    area,
  );
  if (areaValidation !== null) {
    return areaValidation;
  }
  const affectedTargets = new Set(area.affectedTargetIds);
  const seenTargets = new Set<CombatantId>();
  for (const outcome of fill.value.outcomes) {
    if (!affectedTargets.has(outcome.targetId)) {
      return "Granted area Save damage Saving Throw outcomes must match the table-supplied area affected targets.";
    }
    if (seenTargets.has(outcome.targetId)) {
      return "Granted area Save damage Saving Throw outcomes must not duplicate targets.";
    }
    seenTargets.add(outcome.targetId);
  }
  return seenTargets.size === affectedTargets.size
    ? null
    : "Granted area Save damage Saving Throw outcomes must cover every table-supplied area affected target.";
}
/* v8 ignore stop -- @preserve */

/** A Cone takes plain area facts; a point also takes the caster's view of it. */
function strikeAreaKindIssue(
  effectArea: BattleGrantedAreaSaveDamageActionArea,
  area: BattleSpellAreaChoice,
): string | null {
  if (effectArea.kind === "pointSphereUnderHostArea") {
    return area.kind === "visiblePointSphereArea"
      ? null
      : "Granted area Save damage at a point requires visiblePointSphereArea facts, with the caster's sight of the point.";
  }
  return "kind" in area
    ? "Granted area Save damage uses plain area facts."
    : null;
}

/* v8 ignore start -- @preserve -- Malformed area-witness validator: the Granted area Save damage area hole fixes its geometry, origin, battle membership, and unique affected targets before resolution. */
function validateGrantedAreaSaveDamageActionArea(
  state: BattleState,
  effectArea: BattleGrantedAreaSaveDamageActionArea,
  area: Extract<
    BattleSpellAreaChoice,
    { readonly originAnchorId: CombatantId }
  >,
): string | null {
  if (!state.combatants.has(area.originAnchorId)) {
    return "Granted area Save damage area origin must be a combatant in this battle.";
  }
  const kindIssue = strikeAreaKindIssue(effectArea, area);
  if (kindIssue !== null) {
    return kindIssue;
  }
  const affectedTargets = new Set(area.affectedTargetIds);
  if (affectedTargets.size !== area.affectedTargetIds.length) {
    return "Granted area Save damage area affected targets must not duplicate targets.";
  }
  for (const targetId of affectedTargets) {
    if (!state.combatants.has(targetId)) {
      return "Granted area Save damage area affected target must be a combatant in this battle.";
    }
  }
  return null;
}
/* v8 ignore stop -- @preserve */

/* v8 ignore start -- @preserve -- Malformed fill-set validator: discovery publishes the exact Granted area Save damage hole kinds and identities; admitted fills are consumed after this boundary. */
function validateExpectedGrantedAreaSaveDamageFillKind(
  fills: readonly BattleFill[],
  kind: BattleFill["kind"],
  expectedHoleIds: readonly BattleHoleId[],
): string | null {
  const expected = new Set(expectedHoleIds);
  const seen = new Set<BattleHoleId>();
  for (const fill of fills) {
    if (fill.kind !== kind) {
      continue;
    }
    if (!expected.has(fill.holeId)) {
      return `Unexpected ${kind} fill for Granted area Save damage.`;
    }
    if (seen.has(fill.holeId)) {
      return `Duplicate ${kind} fill for Granted area Save damage.`;
    }
    seen.add(fill.holeId);
  }
  return null;
}
/* v8 ignore stop -- @preserve */

/* v8 ignore start -- @preserve -- Malformed fill-set validator: the resolver forwards only fills keyed by its discovered Granted area Save damage holes, so unexpected and duplicate keys are defensive rejections. */
function validateExpectedGrantedAreaSaveDamageFills(
  fills: readonly BattleFill[],
  expected: readonly ExpectedGrantedAreaSaveDamageFill[],
): string | null {
  const expectedKeys = new Set(expected.map(grantedAreaSaveDamageFillKey));
  const seen = new Set<string>();
  for (const fill of fills) {
    const key = grantedAreaSaveDamageFillKey(fill);
    if (!expectedKeys.has(key)) {
      return `Unexpected ${fill.kind} fill for Granted area Save damage.`;
    }
    if (seen.has(key)) {
      return `Duplicate ${fill.kind} fill for Granted area Save damage.`;
    }
    seen.add(key);
  }
  return null;
}
/* v8 ignore stop -- @preserve */

function grantedAreaSaveDamageFillKey(
  fill: ExpectedGrantedAreaSaveDamageFill,
): string {
  return `${fill.kind}:${fill.holeId}`;
}

function savingThrowFillFor(
  fills: readonly BattleFill[],
  expectedHoleId: BattleHoleId,
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> | undefined {
  return fills.find(
    (
      fill,
    ): fill is Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> =>
      fill.kind === "savingThrowOutcome" && fill.holeId === expectedHoleId,
  );
}

function rolledDiceFillFor(
  fills: readonly BattleFill[],
  expectedHoleId: BattleHoleId,
): Extract<BattleFill, { readonly kind: "rolledDice" }> | undefined {
  return fills.find(
    (fill): fill is Extract<BattleFill, { readonly kind: "rolledDice" }> =>
      fill.kind === "rolledDice" && fill.holeId === expectedHoleId,
  );
}
