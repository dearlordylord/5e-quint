// Cunning Strike Rogue damage-exchange rider.
// RAW-COVERAGE: runtime-owner RAW-QCORE9-UNIT-FEATURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.cunning-strike
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.cunning-strike-option-grant

import { characterAbilityScores } from "../character-creature-execution-facts.ts";
import {
  battleCreatureWithActiveEffects,
  givesCondition,
} from "../active-effect/condition-ledger.ts";
import {
  AGAINST_NONMAGICAL_EFFECT,
  savingThrowTargetModifiers,
} from "./saving-throw-modifier-collector.ts";
import { unprovokingMovementTableFacts } from "./movement-fact-requests.ts";
import { savingThrowOutcomesThatStand } from "./d20-test-rolls-that-stand.ts";
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  difficultyClass,
  SIZES,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type { Ability, Size } from "@dnd/surface/surface/types";
import { Match } from "effect";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";

import type {
  AttackDamageRider,
  BattleCunningStrikeDamageContinuation,
  BattleCunningStrikeOption,
  BattleCunningStrikeOptionFill,
  BattleCunningStrikeOptionHole,
  BattleCunningStrikeOptionSelection,
  BattleCunningStrikeSelectedOption,
  BattleFill,
  BattleCunningStrikeEndTurnCoverFactsHole,
  BattleMovementHole,
  BattleResolutionResult,
  BattleState,
  BattleToolPossessionFactsHole,
  BattleUnitFeatureSavingThrowOutcomeHole,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import type { SaveFailedAtDamage } from "./interrupt-execution.ts";
import type {
  CunningStrikeEquipmentGatedConditionSaveEffect,
  CunningStrikeHideInvisibleEndSuppressionEffect,
  CunningStrikeEndTurnCoverDegree,
  CunningStrikeOption,
  CunningStrikePostDamageMovementEffect,
  CunningStrikeQualifyingCoverDegree,
  CunningStrikeSizeGatedConditionSaveEffect,
} from "../unit-feature-execution-constants.ts";
import {
  CUNNING_STRIKE_OPTION_GRANT_SUPPORT_PROFILE,
  CUNNING_STRIKE_SUPPORT_PROFILE,
} from "../unit-feature-execution-constants.ts";
import {
  extendSavingThrowOngoingFeatures,
  ongoingFeatureEnemyRelationshipDecisionRequired,
} from "./attack-roll.ts";
import { parseSavingThrowRelationshipFacts } from "./roll-trigger-relationship-facts.ts";
import { battleCreatureStateWithKnockOutPreservedConditions } from "./creature-state-execution.ts";
import { scoreModifier } from "./domain-helpers.ts";
import { conditionApplicationPreventedByConditionImmunity } from "./spell-condition-effects-helpers.ts";
import { combatantEffectiveSize } from "./druid-wild-shape.ts";
import {
  CUNNING_STRIKE_MOVEMENT_HOLE_ID,
  CUNNING_STRIKE_MOVEMENT_HOLE_INSTANCE,
  CUNNING_STRIKE_END_TURN_COVER_HOLE_ID,
  CUNNING_STRIKE_END_TURN_COVER_HOLE_INSTANCE,
  CUNNING_STRIKE_OPTION_HOLE_ID,
  CUNNING_STRIKE_OPTION_HOLE_INSTANCE,
  CUNNING_STRIKE_SAVE_HOLE_ID,
  CUNNING_STRIKE_SAVE_HOLE_INSTANCE,
  CUNNING_STRIKE_TOOL_POSSESSION_HOLE_ID,
  CUNNING_STRIKE_TOOL_POSSESSION_HOLE_INSTANCE,
} from "./domain-constants.ts";
import {
  combatantProficiencyBonus,
  halfCurrentSpeedMovementBudget,
} from "./movement-speed.ts";
import { applyBattleMovement } from "./battle-movement.ts";
import { parseBattleMovement } from "./movement-procedures.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { mapReadonlyNonEmptyArray } from "../readonly-non-empty-array.ts";
import { invalidResult } from "./result-helpers.ts";
import type { BattleSubject } from "../battle-subjects.ts";

const byCunningStrikeEffectKind = Match.discriminator("kind");

export type CunningStrikeContext = BattleCunningStrikeSelectedOption;

type CunningStrikeMovementBudget = ReturnType<
  typeof halfCurrentSpeedMovementBudget
>;

type CunningStrikeAfterDamageFills = {
  readonly savingThrow:
    | Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>
    | undefined;
  readonly movement:
    | Extract<BattleFill, { readonly kind: "movement" }>
    | undefined;
  readonly toolPossession:
    | Extract<BattleFill, { readonly kind: "toolPossessionFacts" }>
    | undefined;
  readonly endTurnCover:
    | Extract<BattleFill, { readonly kind: "cunningStrikeEndTurnCoverFacts" }>
    | undefined;
};

export type CunningStrikeAfterDamageResult =
  | { readonly tag: "ok"; readonly state: BattleState }
  | {
      readonly tag: "saveFailed";
      readonly state: BattleState;
      readonly failedSave: SaveFailedAtDamage;
    }
  | {
      readonly tag: "needsHoles";
      readonly holes: ReadonlyNonEmptyArray<
        | ReturnType<typeof cunningStrikeSavingThrowHole>
        | ReturnType<typeof cunningStrikeToolPossessionHole>
        | ReturnType<typeof cunningStrikeMovementHole>
        | ReturnType<typeof cunningStrikeEndTurnCoverHole>
      >;
    }
  | { readonly tag: "invalid"; readonly message: string };

/** The save an effect's target failed, if the effect asked one and it failed. */
export function cunningStrikeFailedSave(
  result: Extract<
    CunningStrikeAfterDamageResult,
    { readonly tag: "ok" | "saveFailed" }
  >,
): SaveFailedAtDamage | null {
  return result.tag === "saveFailed" ? result.failedSave : null;
}

/**
 * The result at a Reaction attack, where a step of the hit opens no Reaction
 * window of its own (ASSUMPTIONS.md A90): a failed save is simply done.
 */
export function cunningStrikeAfterDamageAtReactionAttack(
  result: CunningStrikeAfterDamageResult,
): Exclude<CunningStrikeAfterDamageResult, { readonly tag: "saveFailed" }> {
  return result.tag === "saveFailed"
    ? { tag: "ok", state: result.state }
    : result;
}

export function eligibleCunningStrikeContexts(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  /** The damage riders the hit's damage gets. */
  readonly hitDamageRiders: readonly AttackDamageRider[];
  readonly hiddenBeforeAttack: CunningStrikeContext["hiddenBeforeAttack"];
}): readonly CunningStrikeContext[] {
  const attacker = input.state.combatants.get(input.attackerId);
  const target = input.state.combatants.get(input.targetId);
  if (
    attacker?.origin.kind !== "character" ||
    target === undefined ||
    input.hitDamageRiders.length === 0
  ) {
    return [];
  }
  const targetSize = combatantEffectiveSize(input.state, target);
  const characterOrigin = attacker.origin;
  const execution = characterOrigin.execution;
  const baseCunningStrikeProcedures = execution.procedureBindings.flatMap(
    (binding) => {
      const procedure = binding.procedure;
      return procedure.kind === "unitSupportProfile" &&
        typeof procedure.execution === "object" &&
        procedure.execution.kind === CUNNING_STRIKE_SUPPORT_PROFILE
        ? [
            {
              procedureRef: binding.procedureRef,
              execution: procedure.execution,
            },
          ]
        : [];
    },
  );
  return execution.procedureBindings.flatMap((binding) => {
    if (binding.procedure.kind !== "unitSupportProfile") return [];
    const supportProfile = binding.procedure.execution;
    if (
      typeof supportProfile !== "object" ||
      (supportProfile.kind !== CUNNING_STRIKE_SUPPORT_PROFILE &&
        supportProfile.kind !== CUNNING_STRIKE_OPTION_GRANT_SUPPORT_PROFILE)
    ) {
      return [];
    }
    const baseProfile =
      supportProfile.kind === CUNNING_STRIKE_SUPPORT_PROFILE
        ? supportProfile
        : baseCunningStrikeProcedures.find(
            (candidate) =>
              candidate.procedureRef ===
              supportProfile.optionGrant.sourceProcedureRef,
          )?.execution;
    if (baseProfile === undefined) {
      return [];
    }
    const sourceRider = input.hitDamageRiders.find(
      (rider) =>
        rider.procedureRef ===
        baseProfile.cunningStrike.trigger.damageRiderProcedureRef,
    );
    if (sourceRider === undefined) {
      return [];
    }
    const options =
      supportProfile.kind === CUNNING_STRIKE_SUPPORT_PROFILE
        ? supportProfile.cunningStrike.options
        : [supportProfile.optionGrant.option];
    return options.flatMap((option) =>
      cunningStrikeOptionEligibleForTarget(
        option,
        targetSize,
        input.hiddenBeforeAttack,
      )
        ? [
            {
              attackerId: input.attackerId,
              targetId: input.targetId,
              procedureRef: binding.procedureRef,
              sourceDamageRiderProcedureRef: sourceRider.procedureRef,
              support: baseProfile,
              option,
              hiddenBeforeAttack: input.hiddenBeforeAttack,
            },
          ]
        : [],
    );
  });
}

function cunningStrikeOptionOffered(
  context: CunningStrikeContext,
): BattleCunningStrikeOption {
  return {
    procedureRef: context.procedureRef,
    optionId: context.option.selectionId,
    sourceDamageRiderProcedureRef: context.sourceDamageRiderProcedureRef,
    dieCost: {
      dice: context.option.cost.dice,
      dieSize: context.option.cost.dieSize,
    },
  };
}

function cunningStrikeOptionHole(
  actorId: CombatantId,
  contexts: ReadonlyNonEmptyArray<CunningStrikeContext>,
): BattleCunningStrikeOptionHole {
  return {
    kind: "cunningStrikeOption",
    holeId: CUNNING_STRIKE_OPTION_HOLE_ID,
    holeInstanceKey: CUNNING_STRIKE_OPTION_HOLE_INSTANCE,
    label: "Add a Cunning Strike effect to this hit's Sneak Attack",
    actorId,
    options: mapReadonlyNonEmptyArray(contexts, cunningStrikeOptionOffered),
  };
}

function selectedCunningStrikeContext(
  contexts: readonly CunningStrikeContext[],
  selection: BattleCunningStrikeOptionSelection,
): CunningStrikeContext | null {
  return (
    contexts.find(
      (context) =>
        context.procedureRef === selection.procedureRef &&
        context.option.selectionId === selection.optionId,
    ) ?? null
  );
}

export function cunningStrikeDamageContinuation(
  selected: CunningStrikeContext | null,
): BattleCunningStrikeDamageContinuation | undefined {
  return selected === null ? undefined : { selected, fills: [] };
}

/** The Cunning Strike effect a hit's Sneak Attack carries, once decided. */
export type CunningStrikeOptionDecided = {
  readonly tag: "decided";
  /** The effect added, or `null` when none is. */
  readonly cunningStrike: CunningStrikeContext | null;
  /** The hit's damage riders, the Sneak Attack less the effect's die cost. */
  readonly attackDamageRiders: readonly AttackDamageRider[];
};

/**
 * Decides the Cunning Strike effect added to the Sneak Attack a hit took. The
 * creature chooses before the damage roll, since the effect's dice are removed
 * before rolling (SRD 5.2.1 "Level 5: Cunning Strike"). With no effect it can
 * add, nothing is asked.
 */
function decideCunningStrikeOption(input: {
  readonly actorId: CombatantId;
  readonly fill: BattleCunningStrikeOptionFill | undefined;
  readonly hitDamageRiders: readonly AttackDamageRider[];
  readonly contexts: readonly CunningStrikeContext[];
}):
  | CunningStrikeOptionDecided
  | { readonly tag: "needsHole"; readonly hole: BattleCunningStrikeOptionHole }
  | { readonly tag: "invalid"; readonly message: string } {
  const [firstContext, ...otherContexts] = input.contexts;
  if (firstContext === undefined) {
    return input.fill === undefined
      ? {
          tag: "decided",
          cunningStrike: null,
          attackDamageRiders: input.hitDamageRiders,
        }
      : {
          tag: "invalid",
          message: "This hit offers no Cunning Strike effect.",
        };
  }
  if (input.fill === undefined) {
    return {
      tag: "needsHole",
      hole: cunningStrikeOptionHole(input.actorId, [
        firstContext,
        ...otherContexts,
      ]),
    };
  }
  return Match.value(input.fill.value).pipe(
    Match.discriminatorsExhaustive("kind")({
      decline: (): CunningStrikeOptionDecided => ({
        tag: "decided",
        cunningStrike: null,
        attackDamageRiders: input.hitDamageRiders,
      }),
      use: ({ option }) =>
        cunningStrikeOptionUsed({
          option,
          contexts: input.contexts,
          hitDamageRiders: input.hitDamageRiders,
        }),
    }),
  );
}

/** The chosen Cunning Strike effect, with its die cost taken off the Sneak Attack. */
function cunningStrikeOptionUsed(input: {
  readonly option: BattleCunningStrikeOptionSelection;
  readonly contexts: readonly CunningStrikeContext[];
  readonly hitDamageRiders: readonly AttackDamageRider[];
}):
  | CunningStrikeOptionDecided
  | { readonly tag: "invalid"; readonly message: string } {
  const context = selectedCunningStrikeContext(input.contexts, input.option);
  if (context === null) {
    return {
      tag: "invalid",
      message: "Selected Cunning Strike option is not offered at this hit.",
    };
  }
  const sourceRider = input.hitDamageRiders.find(
    (rider) => rider.procedureRef === context.sourceDamageRiderProcedureRef,
  );
  const riderAfterCost =
    sourceRider === undefined
      ? null
      : attackDamageRiderWithCunningStrikeCost(sourceRider, context);
  /* v8 ignore start -- @preserve -- Internal invariant: an offered option's Sneak Attack is taken and has the dice to pay its cost. */
  if (riderAfterCost === null) {
    return {
      tag: "invalid",
      message:
        "Cunning Strike requires enough dice of the Sneak Attack it spends.",
    };
  }
  /* v8 ignore stop -- @preserve */
  return {
    tag: "decided",
    cunningStrike: context,
    attackDamageRiders: input.hitDamageRiders.map((rider) =>
      rider.procedureRef === context.sourceDamageRiderProcedureRef
        ? riderAfterCost
        : rider,
    ),
  };
}

/**
 * The Cunning Strike question at a hit, for the attack and Opportunity Attack
 * paths: the effect decided, or the result that asks it or refuses the fill.
 * A miss offers no effect. Cleave and Horde Breaker follow-up attacks do not
 * ask it yet: they take the Sneak Attack, if offered, without an effect.
 */
export function cunningStrikeOptionAtHit(input: {
  readonly fill: BattleCunningStrikeOptionFill | undefined;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly hit: boolean;
  /** The damage riders the hit's damage gets, after its uses. */
  readonly hitDamageRiders: readonly AttackDamageRider[];
  readonly hiddenBeforeAttack: CunningStrikeContext["hiddenBeforeAttack"];
  /** The state after the attack roll, which the question is asked in. */
  readonly attackRolledState: BattleState;
  /** The state a refused fill is reported against. */
  readonly invalidState: BattleState;
  readonly subject: BattleSubject;
}):
  | CunningStrikeOptionDecided
  | { readonly tag: "result"; readonly result: BattleResolutionResult } {
  const decided = decideCunningStrikeOption({
    actorId: input.attackerId,
    fill: input.fill,
    hitDamageRiders: input.hitDamageRiders,
    contexts: input.hit
      ? eligibleCunningStrikeContexts({
          state: input.attackRolledState,
          attackerId: input.attackerId,
          targetId: input.targetId,
          hitDamageRiders: input.hitDamageRiders,
          hiddenBeforeAttack: input.hiddenBeforeAttack,
        })
      : [],
  });
  return Match.value(decided).pipe(
    Match.when({ tag: "decided" }, (value) => value),
    Match.when({ tag: "invalid" }, ({ message }) => ({
      tag: "result" as const,
      result: invalidResult(input.invalidState, "invalidFill", message),
    })),
    Match.when({ tag: "needsHole" }, ({ hole }) => ({
      tag: "result" as const,
      result: needsHolesResult(input.attackRolledState, input.subject, [hole]),
    })),
    Match.exhaustive,
  );
}

export function resolveCunningStrikeAfterAttackDamage(input: {
  readonly state: BattleState;
  readonly selected: CunningStrikeContext | null;
  readonly savingThrow:
    | Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>
    | undefined;
  readonly movement:
    | Extract<BattleFill, { readonly kind: "movement" }>
    | undefined;
  readonly toolPossession:
    | Extract<BattleFill, { readonly kind: "toolPossessionFacts" }>
    | undefined;
  readonly endTurnCover:
    | Extract<BattleFill, { readonly kind: "cunningStrikeEndTurnCoverFacts" }>
    | undefined;
}): CunningStrikeAfterDamageResult {
  if (input.selected === null) {
    return input.savingThrow === undefined &&
      input.movement === undefined &&
      input.toolPossession === undefined &&
      input.endTurnCover === undefined
      ? { tag: "ok", state: input.state }
      : {
          tag: "invalid",
          message:
            "Cunning Strike after-damage fills require a selected Cunning Strike option.",
        };
  }
  const selected = input.selected;
  return Match.value(selected.option.effect).pipe(
    byCunningStrikeEffectKind("equipmentGatedConditionSave", (effect) =>
      resolveCunningStrikeEquipmentGatedConditionSave(
        input.state,
        selected,
        effect,
        {
          savingThrow: input.savingThrow,
          toolPossession: input.toolPossession,
          movement: input.movement,
          endTurnCover: input.endTurnCover,
        },
      ),
    ),
    byCunningStrikeEffectKind("sizeGatedConditionSave", (effect) =>
      resolveCunningStrikeSizeGatedConditionSave(
        input.state,
        selected,
        effect,
        {
          savingThrow: input.savingThrow,
          toolPossession: input.toolPossession,
          movement: input.movement,
          endTurnCover: input.endTurnCover,
        },
      ),
    ),
    byCunningStrikeEffectKind("postDamageMovement", (effect) =>
      resolveCunningStrikePostDamageMovement(input.state, selected, effect, {
        savingThrow: input.savingThrow,
        toolPossession: input.toolPossession,
        movement: input.movement,
        endTurnCover: input.endTurnCover,
      }),
    ),
    byCunningStrikeEffectKind("hideInvisibleEndSuppression", (effect) =>
      resolveCunningStrikeHideInvisibleEndSuppression(
        input.state,
        selected,
        effect,
        {
          savingThrow: input.savingThrow,
          toolPossession: input.toolPossession,
          movement: input.movement,
          endTurnCover: input.endTurnCover,
        },
      ),
    ),
    Match.exhaustive,
  );
}

function attackDamageRiderWithCunningStrikeCost(
  rider: AttackDamageRider,
  context: CunningStrikeContext,
): AttackDamageRider | null {
  if (
    rider.damage.dieSize !== context.option.cost.dieSize ||
    rider.damage.dice <= context.option.cost.dice
  ) {
    return null;
  }
  return {
    ...rider,
    damage: {
      ...rider.damage,
      dice: rider.damage.dice - context.option.cost.dice,
    },
  };
}

function cunningStrikeOptionEligibleForTarget(
  option: CunningStrikeOption,
  targetSize: Size,
  hiddenBeforeAttack: CunningStrikeContext["hiddenBeforeAttack"],
): boolean {
  return Match.value(option.effect).pipe(
    byCunningStrikeEffectKind("equipmentGatedConditionSave", () => true),
    byCunningStrikeEffectKind("postDamageMovement", () => true),
    byCunningStrikeEffectKind(
      "hideInvisibleEndSuppression",
      () => hiddenBeforeAttack !== null,
    ),
    byCunningStrikeEffectKind(
      "sizeGatedConditionSave",
      (effect) =>
        SIZES.indexOf(targetSize) <= SIZES.indexOf(effect.target.maxSize),
    ),
    Match.exhaustive,
  );
}

function resolveCunningStrikeEquipmentGatedConditionSave(
  state: BattleState,
  context: CunningStrikeContext,
  effect: CunningStrikeEquipmentGatedConditionSaveEffect,
  fills: CunningStrikeAfterDamageFills,
): CunningStrikeAfterDamageResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (fills.movement !== undefined || fills.endTurnCover !== undefined) {
    return {
      tag: "invalid",
      message:
        "Cunning Strike equipment-gated condition effect does not accept movement or cover fills.",
    };
  }
  /* v8 ignore stop -- @preserve */
  if (fills.toolPossession === undefined) {
    return {
      tag: "needsHoles",
      holes: [
        cunningStrikeToolPossessionHole(
          context.attackerId,
          effect.requires.equipment.toolId,
        ),
      ],
    };
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    fills.toolPossession.holeId !== CUNNING_STRIKE_TOOL_POSSESSION_HOLE_ID ||
    !fills.toolPossession.value.toolIdsOnPerson.includes(
      effect.requires.equipment.toolId,
    )
  ) {
    return {
      tag: "invalid",
      message:
        "Cunning Strike equipment-gated condition effect requires the configured tool on the Rogue's person.",
    };
  }
  /* v8 ignore stop -- @preserve */
  if (fills.savingThrow === undefined) {
    return {
      tag: "needsHoles",
      holes: [
        cunningStrikeSavingThrowHole(state, context, {
          ability: effect.save.ability,
          condition: effect.onFail.condition,
        }),
      ],
    };
  }
  return resolveCunningStrikeSavingThrow(
    state,
    context,
    fills.savingThrow,
    (savingThrowState) =>
      applyCunningStrikeConditionEndTurnSaveFailure(
        savingThrowState,
        context,
        effect,
      ),
  );
}

function resolveCunningStrikeSavingThrow(
  state: BattleState,
  context: CunningStrikeContext,
  fill: NonNullable<CunningStrikeAfterDamageFills["savingThrow"]>,
  applyFailure: (state: BattleState) => BattleState,
): CunningStrikeAfterDamageResult {
  const validation = validateCunningStrikeSavingThrow(fill, context.targetId);
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (validation !== null) {
    return { tag: "invalid", message: validation };
  }
  /* v8 ignore stop -- @preserve */
  const relationshipFacts = parseSavingThrowRelationshipFacts(
    fill.relationshipFacts ?? [],
    context.attackerId,
    [context.targetId],
    ongoingFeatureEnemyRelationshipDecisionRequired(
      state,
      context.attackerId,
      "enemySavingThrow",
    ),
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (relationshipFacts === null) {
    return {
      tag: "invalid",
      message:
        "Cunning Strike relationship facts must answer the saving-throw hole request.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const savingThrowState = extendSavingThrowOngoingFeatures(
    state,
    context.attackerId,
    [context.targetId],
    relationshipFacts,
  );
  return savingThrowOutcomesThatStand(fill.value).outcomes[0]?.succeeded ===
    true
    ? { tag: "ok", state: savingThrowState }
    : {
        tag: "saveFailed",
        state: applyFailure(savingThrowState),
        failedSave: {
          targetId: context.targetId,
          sourceProcedureRef: context.procedureRef,
        },
      };
}

function resolveCunningStrikeSizeGatedConditionSave(
  state: BattleState,
  context: CunningStrikeContext,
  effect: CunningStrikeSizeGatedConditionSaveEffect,
  fills: CunningStrikeAfterDamageFills,
): CunningStrikeAfterDamageResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    fills.movement !== undefined ||
    fills.toolPossession !== undefined ||
    fills.endTurnCover !== undefined
  ) {
    return {
      tag: "invalid",
      message:
        "Cunning Strike size-gated condition effect only accepts the requested Saving Throw.",
    };
  }
  /* v8 ignore stop -- @preserve */
  if (fills.savingThrow === undefined) {
    return {
      tag: "needsHoles",
      holes: [
        cunningStrikeSavingThrowHole(state, context, {
          ability: effect.save.ability,
          condition: effect.onFail.condition,
        }),
      ],
    };
  }
  return resolveCunningStrikeSavingThrow(
    state,
    context,
    fills.savingThrow,
    (savingThrowState) =>
      applyCunningStrikeImmediateConditionFailure(
        savingThrowState,
        context,
        effect,
      ),
  );
}

function resolveCunningStrikePostDamageMovement(
  state: BattleState,
  context: CunningStrikeContext,
  effect: CunningStrikePostDamageMovementEffect,
  fills: CunningStrikeAfterDamageFills,
): CunningStrikeAfterDamageResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    fills.savingThrow !== undefined ||
    fills.toolPossession !== undefined ||
    fills.endTurnCover !== undefined
  ) {
    return {
      tag: "invalid",
      message:
        "Cunning Strike post-damage movement only accepts movement fills.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const movementBudget = halfCurrentSpeedMovementBudget(
    state,
    context.attackerId,
  );
  if (fills.movement === undefined) {
    return {
      tag: "needsHoles",
      holes: [
        cunningStrikeMovementHole(state, context.attackerId, movementBudget),
      ],
    };
  }
  const speedKindBudget = movementBudget.speedKinds.find(
    (candidate) => candidate.kind === fills.movement?.value.speedKind,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (speedKindBudget === undefined) {
    return {
      tag: "invalid",
      message:
        "Cunning Strike movement speed kind is not represented by this combatant.",
    };
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    effect.movement.opportunityAttacks === "doesNotProvoke" &&
    fills.movement.value.provokedOpportunityAttacks.length > 0
  ) {
    return {
      tag: "invalid",
      message: "Cunning Strike movement does not provoke Opportunity Attacks.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const movement = parseBattleMovement(
    state,
    context.attackerId,
    fills.movement,
    {
      kind: "budgetedMovement",
      movementBudgetFeet: speedKindBudget.movementBudgetFeet,
      spendsTurnMovement: false,
    },
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (movement.tag === "invalid") {
    return { tag: "invalid", message: movement.message };
  }
  /* v8 ignore stop -- @preserve */
  return { tag: "ok", state: applyBattleMovement(state, movement.movement) };
}

function resolveCunningStrikeHideInvisibleEndSuppression(
  state: BattleState,
  context: CunningStrikeContext,
  effect: CunningStrikeHideInvisibleEndSuppressionEffect,
  fills: CunningStrikeAfterDamageFills,
): CunningStrikeAfterDamageResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    fills.savingThrow !== undefined ||
    fills.movement !== undefined ||
    fills.toolPossession !== undefined
  ) {
    return {
      tag: "invalid",
      message:
        "Cunning Strike Stealth Attack only accepts end-turn cover facts.",
    };
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (context.hiddenBeforeAttack === null) {
    return {
      tag: "invalid",
      message:
        "Cunning Strike Stealth Attack requires the Hide action's Invisible condition before the attack.",
    };
  }
  /* v8 ignore stop -- @preserve */
  if (fills.endTurnCover === undefined) {
    return {
      tag: "needsHoles",
      holes: [cunningStrikeEndTurnCoverHole(context, effect)],
    };
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (fills.endTurnCover.holeId !== CUNNING_STRIKE_END_TURN_COVER_HOLE_ID) {
    return {
      tag: "invalid",
      message: "Cunning Strike Stealth Attack cover facts use the wrong hole.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const endTurnCover = fills.endTurnCover.value.cover;
  if (
    !isCunningStrikeQualifyingCoverDegree(endTurnCover) ||
    !effect.ifTurnEndsBehindCover.includes(endTurnCover)
  ) {
    return { tag: "ok", state };
  }
  const attacker = state.combatants.get(context.attackerId);
  return attacker === undefined
    ? { tag: "ok", state }
    : {
        tag: "ok",
        state: {
          ...state,
          combatants: new Map(state.combatants).set(context.attackerId, {
            ...attacker,
            hidden: context.hiddenBeforeAttack,
          }),
        },
      };
}

function isCunningStrikeQualifyingCoverDegree(
  cover: CunningStrikeEndTurnCoverDegree,
): cover is CunningStrikeQualifyingCoverDegree {
  return cover === "threeQuarters" || cover === "total";
}

function cunningStrikeSavingThrowHole(
  state: BattleState,
  context: CunningStrikeContext,
  save: {
    readonly ability: Ability;
    readonly condition: "poisoned" | "prone";
  },
): BattleUnitFeatureSavingThrowOutcomeHole {
  return {
    kind: "savingThrowOutcome",
    holeId: CUNNING_STRIKE_SAVE_HOLE_ID,
    holeInstanceKey: CUNNING_STRIKE_SAVE_HOLE_INSTANCE,
    label: `Cunning Strike ${save.ability.toUpperCase()} Saving Throw`,
    ...(ongoingFeatureEnemyRelationshipDecisionRequired(
      state,
      context.attackerId,
      "enemySavingThrow",
    )
      ? {
          relationshipFactRequest: {
            kind: "savingThrowTargetIsEnemy" as const,
            actorId: context.attackerId,
          },
        }
      : {}),
    ability: save.ability,
    dc: requireCunningStrikeSaveDc(state, context),
    targetIds: [context.targetId],
    ...savingThrowTargetModifiers(
      state,
      {
        ability: save.ability,
        against: AGAINST_NONMAGICAL_EFFECT,
        avoidsConditions: [save.condition],
      },
      [context.targetId],
    ),
  };
}

function cunningStrikeToolPossessionHole(
  actorId: CombatantId,
  toolId: "poisoners_kit",
): BattleToolPossessionFactsHole {
  return {
    kind: "toolPossessionFacts",
    holeId: CUNNING_STRIKE_TOOL_POSSESSION_HOLE_ID,
    holeInstanceKey: CUNNING_STRIKE_TOOL_POSSESSION_HOLE_INSTANCE,
    label: "Cunning Strike Poisoner's Kit on person",
    actorId,
    toolIds: [toolId],
  };
}

function cunningStrikeMovementHole(
  state: BattleState,
  actorId: CombatantId,
  movementBudget: CunningStrikeMovementBudget,
): BattleMovementHole {
  return {
    kind: "movement",
    holeId: CUNNING_STRIKE_MOVEMENT_HOLE_ID,
    holeInstanceKey: CUNNING_STRIKE_MOVEMENT_HOLE_INSTANCE,
    label: "Cunning Strike Withdraw movement",
    actorId,
    movementBudgetFeet: movementBudget.movementBudgetFeet,
    speedKinds: movementBudget.speedKinds,
    ...unprovokingMovementTableFacts(state, actorId),
  };
}

function cunningStrikeEndTurnCoverHole(
  context: CunningStrikeContext,
  effect: CunningStrikeHideInvisibleEndSuppressionEffect,
): BattleCunningStrikeEndTurnCoverFactsHole {
  return {
    kind: "cunningStrikeEndTurnCoverFacts",
    holeId: CUNNING_STRIKE_END_TURN_COVER_HOLE_ID,
    holeInstanceKey: CUNNING_STRIKE_END_TURN_COVER_HOLE_INSTANCE,
    label: "Cunning Strike Stealth Attack end-turn cover",
    actorId: context.attackerId,
    coverDegrees: ["none", "half", ...effect.ifTurnEndsBehindCover],
  };
}

/* v8 ignore start -- @preserve -- Malformed Cunning Strike save witness: discovery fixes the saving-throw hole and the single attacked target, with no area projection. */
function validateCunningStrikeSavingThrow(
  fill: Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>,
  targetId: CombatantId,
): string | null {
  if (fill.holeId !== CUNNING_STRIKE_SAVE_HOLE_ID) {
    return "Cunning Strike Saving Throw uses the wrong hole.";
  }
  if ("area" in fill.value) {
    return "Cunning Strike Saving Throw outcome must not include area facts.";
  }
  return fill.value.outcomes.length === 1 &&
    fill.value.outcomes[0]?.targetId === targetId
    ? null
    : "Cunning Strike Saving Throw must target the attacked creature.";
}
/* v8 ignore stop -- @preserve */

function applyCunningStrikeConditionEndTurnSaveFailure(
  state: BattleState,
  context: CunningStrikeContext,
  effect: CunningStrikeEquipmentGatedConditionSaveEffect,
): BattleState {
  const target = state.combatants.get(context.targetId);
  if (
    target === undefined ||
    conditionApplicationPreventedByConditionImmunity(
      state,
      target,
      effect.onFail.condition,
    )
  ) {
    return state;
  }
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: target,
    effect: {
      kind: "condition",
      sourceProcedureRef: context.procedureRef,
      sourceCombatantId: context.attackerId,
      conditions: [effect.onFail.condition],
      end: {
        kind: "endTurnSave",
        save: {
          ability: effect.save.ability,
          dc: requireCunningStrikeSaveDc(state, context),
        },
        heightenedSpellTargetDisadvantage: null,
        damageSave: null,
      },
      turnStartDamage: null,
      turnRestriction: null,
      speed: null,
      expiresAt: {
        kind: "duration",
        durationTicks: effect.onFail.durationTicks,
      },
    },
  });
  return {
    ...state,
    combatants: new Map(state.combatants).set(
      context.targetId,
      battleCreatureWithActiveEffects(allocation.owner, [
        ...allocation.owner.activeEffects.filter(
          (candidate) =>
            !(
              candidate.kind === "condition" &&
              candidate.sourceProcedureRef === context.procedureRef &&
              candidate.sourceCombatantId === context.attackerId &&
              givesCondition(candidate, effect.onFail.condition)
            ),
        ),
        allocation.effect,
      ]),
    ),
  };
}

function applyCunningStrikeImmediateConditionFailure(
  state: BattleState,
  context: CunningStrikeContext,
  effect: CunningStrikeSizeGatedConditionSaveEffect,
): BattleState {
  const target = state.combatants.get(context.targetId);
  if (target === undefined) return state;
  return {
    ...state,
    combatants: new Map(state.combatants).set(
      context.targetId,
      battleCreatureStateWithKnockOutPreservedConditions(
        target,
        applyCondition(target.standaloneConditions, effect.onFail.condition),
      ),
    ),
  };
}

function requireCunningStrikeSaveDc(
  state: BattleState,
  context: CunningStrikeContext,
): BattleUnitFeatureSavingThrowOutcomeHole["dc"] {
  const actor = state.combatants.get(context.attackerId);
  if (actor === undefined) {
    throw new Error("Cunning Strike save DC requires an actor.");
  }
  if (actor.origin.kind !== "character") {
    throw new Error("Cunning Strike save DC requires a character actor.");
  }
  const abilityModifier = scoreModifier(
    characterAbilityScores(actor.origin)[
      context.support.cunningStrike.effectSaveDc.ability
    ],
  );
  return {
    kind: "fixed" as const,
    dc: difficultyClass(
      context.support.cunningStrike.effectSaveDc.base +
        abilityModifier +
        combatantProficiencyBonus(actor),
    ),
  };
}
