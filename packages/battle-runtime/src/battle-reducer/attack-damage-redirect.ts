// Attack damage reduction zero-damage redirect handling extracted from dispatcher.ts.

// RAW-COVERAGE: runtime-owner RAW-QCORE7-MOVEMENT-GRAPPLE-001 RAW-PTG-REACTIONS-002 RAW-PTG-REACTIONS-004 RAW-PTG-REACTIONS-005 RAW-PTG-REACTIONS-006 RAW-QCORE9-UNIT-FEATURE-PROFILES-001 RAW-QCORE10-SPELL-PROCEDURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.action-surge-resource unit-feature.attack-action-attack-count-scaling unit-feature.attack-damage-reduction-zero-damage-redirect unit-feature.attack-damage-rider unit-feature.attack-roll-miss-to-hit-replacement unit-feature.bonus-action-dash-temporary-hit-points unit-feature.bonus-action-ongoing-rage unit-feature.d20-test-feature-die unit-feature.first-attack-roll-reckless-advantage unit-feature.passive-ranged-attack-roll-bonus unit-feature.passive-speed-bonus unit-feature.passive-speed-kind-grants unit-feature.reaction-roll-or-damage-reduction unit-feature.save-damage-replacement unit-feature.self-bonus-action-healing unit-feature.weapon-damage-dice-roll-choice unit-feature.zero-hit-point-replacement spell.creature-type-protection-and-charm spell.invocation-attack-roll-advantage-save spell.invocation-chained-attack-damage spell.invocation-damage-reduction spell.invocation-damage-save-or-attack spell.invocation-condition-save spell.hit-point-restoration spell.invocation-marked-damage-rider spell.invocation-roll-modifier spell.invocation-weapon-damage-rider spell.reaction-shield spell.readied-action-time-spell spell.scalar-buff

import {
  damageRollAdjustmentRefusal,
  applyAvailableSpellDamageReduction,
  damageTakenByTarget,
  LOWERING_DIE_MISMATCH,
  sourceDamageRollPenaltyRollFillMatchesDamageRoll,
  spellDamageReductionRollForTarget,
  type DamageTaken,
  applySourceDamageRollPenaltyFromRolls,
} from "./damage-helpers.ts";
import {
  AGAINST_NONMAGICAL_EFFECT,
  savingThrowTargetModifiers,
} from "./saving-throw-modifier-collector.ts";
import { savingThrowOutcomesThatStand } from "./d20-test-rolls-that-stand.ts";
import {
  damageAmount as toDamageAmount,
  type DamageAmount,
  movementFeet,
  type DamageType,
  type MovementFeet,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";

import { Match } from "effect";
import { isReadonlyArrayNonEmpty } from "effect/Array";

import {
  resourceHasUsesRemaining,
  spendCharacterResourceUse,
  type CharacterBattleResourceState,
} from "../character-battle-resource-execution.ts";

import { CombatantId } from "../identity.ts";

import {
  attackHitPointDamageApplication,
  finishAttackDamageApplication,
  resolveSaveGatedConditionDamageRepeatSave,
} from "./damage-apply.ts";
import { factAnswersRequest } from "./chosen-target-fact.ts";
import { saveGatedConditionDamageOccurrenceKeyForHoleTarget } from "./staged-condition-repeat-save.ts";
import {
  resolveDamageRelationshipApplication,
  type DamageRelationshipDecisionsByHole,
} from "./damage-relationship-decisions.ts";

import {
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DAMAGE_TYPE_HOLE_ID,
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DAMAGE_TYPE_HOLE_INSTANCE,
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DECISION_HOLE_ID,
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DECISION_HOLE_INSTANCE,
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DAMAGE_HOLE_ID,
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DAMAGE_HOLE_INSTANCE,
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SAVE_HOLE_ID,
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SAVE_HOLE_INSTANCE,
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_TARGET_HOLE_ID,
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_TARGET_HOLE_INSTANCE,
} from "./domain-constants.ts";

import { attackDamageEventEntries } from "./attack-damage-events.ts";
import {
  reactionModifierProcedureSource,
  rolledDiceFillTotal,
} from "./reaction-modifiers.ts";
export {
  attackDamageEventAfterPendingReduction,
  attackDamageEventAfterPendingReductions,
  attackDamageEventAmountBeforeTargetAdjustments,
  attackDamageEventAmountForTarget,
  attackDamageEventEntries,
  attackDamageEventWithEntries,
  attackFillsForAttackHitReplay,
  damageAmountByTypeEntriesAfterScalarReduction,
} from "./attack-damage-events.ts";

import type {
  AttackDamageReductionRedirectTargetGate,
  AttackDamageReductionZeroDamageRedirectAvailableOffer,
  AttackDamageReductionZeroDamageRedirectOffer,
  AttackDamageReductionZeroDamageRedirectSelection,
  BattleAttackDamageEvent,
  BattleAttackKindForRedirect,
  BattleCreatureState,
  BattleFill,
  BattleHole,
  BattleOrdinaryHole,
  BattlePendingAttackDamageReduction,
  BattleRolledDiceFill,
  BattleState,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import { zeroHpLifecycleIsTerminal } from "./creature-state-leaves.ts";
import { combatantsReachableBy } from "./enclosing-barrier.ts";
import {
  extendSavingThrowOngoingFeatures,
  ongoingFeatureEnemyRelationshipDecisionRequired,
} from "./attack-roll.ts";
import { parseSavingThrowRelationshipFacts } from "./roll-trigger-relationship-facts.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import {
  creatureChoiceSight,
  creatureChoiceSightIssue,
  targetSightIssueMessage,
  targetSightRequest,
} from "./visible-creature-choice.ts";

type RedirectPending =
  | { readonly next: "decision" }
  | { readonly next: "target" }
  | { readonly next: "save"; readonly targetId: CombatantId }
  | { readonly next: "damageType"; readonly choices: readonly DamageType[] }
  | { readonly next: "damage" };

type RealizedRedirectDamage =
  | { readonly kind: "missing" }
  | { readonly kind: "mixed"; readonly choices: readonly DamageType[] }
  | { readonly kind: "single"; readonly damageType: DamageType };

function realizedRedirectDamage(
  event: BattleAttackDamageEvent,
): RealizedRedirectDamage {
  const types = new Set(
    attackDamageEventEntries(event)
      .filter(({ amount }) => amount > 0)
      .map(({ damageType }) => damageType),
  );
  const first = types.values().next().value;
  if (first === undefined) return { kind: "missing" };
  return types.size === 1
    ? { kind: "single", damageType: first }
    : { kind: "mixed", choices: [...types] };
}

/**
 * The dice that lower the redirected damage: Ray of Enfeeblement on the
 * creature that redirects it, and Resistance on the creature it hits.
 */
export type RedirectLoweringDice = {
  readonly penalty: readonly BattleRolledDiceFill[];
  readonly reduction: BattleRolledDiceFill | undefined;
};

const unaskedLoweringDie = {
  tag: "invalid",
  message: LOWERING_DIE_MISMATCH,
} as const;

function loweringDiceSent({ penalty, reduction }: RedirectLoweringDice) {
  return penalty.length > 0 || reduction !== undefined;
}

/** A Monk who doesn't redirect the damage deals none, so no die lowers it. */
function declinedRedirect(input: {
  readonly state: BattleState;
  readonly redirectLoweringDice: RedirectLoweringDice;
}) {
  return loweringDiceSent(input.redirectLoweringDice)
    ? unaskedLoweringDie
    : {
        tag: "ok" as const,
        state: input.state,
        damageRepeatSaveHoleIds: [],
      };
}

/** Dice that lower the damage come only with the redirected damage. */
function refusingEarlyLoweringDice(
  selection: RedirectSelectionResult,
  dice: RedirectLoweringDice,
): RedirectSelectionResult {
  return (selection.tag === "pending" || selection.tag === "saved") &&
    loweringDiceSent(dice)
    ? unaskedLoweringDie
    : selection;
}

/** The Ray of Enfeeblement dice the table rolled for the redirected damage. */
export function redirectSourceDamageRollPenaltyRolls(
  rolls: readonly BattleRolledDiceFill[],
): readonly BattleRolledDiceFill[] {
  return rolls.filter((roll) =>
    sourceDamageRollPenaltyRollFillMatchesDamageRoll(
      roll,
      ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DAMAGE_HOLE_ID,
    ),
  );
}

/**
 * The Resistance dice of the attack's target and of the creature Deflect
 * Attacks redirects the damage to. Each die is known by its question. Two dice
 * that neither answer the target's question are both sent on, so that one of
 * them is refused.
 */
export function attackAndRedirectSpellDamageReductionRolls(input: {
  readonly target: BattleCreatureState;
  readonly damageByType: ReadonlyMap<DamageType, number>;
  readonly first: BattleRolledDiceFill | undefined;
  readonly second: BattleRolledDiceFill | undefined;
  readonly redirectTargetChosen: boolean;
}): {
  readonly target: BattleRolledDiceFill | undefined;
  readonly redirect: BattleRolledDiceFill | undefined;
} {
  const { first, second } = input;
  if (!input.redirectTargetChosen) return { target: first, redirect: second };
  const dice = [first, second].flatMap((die) =>
    die === undefined ? [] : [die],
  );
  const target = spellDamageReductionRollForTarget(
    dice,
    input.target,
    input.damageByType,
  );
  const others = dice.filter((die) => die !== target);
  return { target: target ?? others[1], redirect: others[0] };
}

type RedirectSelectionResult =
  | { readonly tag: "pending"; readonly pending: RedirectPending }
  | { readonly tag: "invalid" | "unsupported"; readonly message: string }
  | AttackDamageReductionZeroDamageRedirectSelection;

export const redirectRejectionReasons = {
  invalid: "invalidFill",
  unsupported: "unsupportedActOption",
} as const;

export function attackDamageReductionZeroDamageRedirectSelection(input: {
  readonly state: BattleState;
  readonly reactorId: CombatantId;
  readonly offer: AttackDamageReductionZeroDamageRedirectOffer;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
  readonly realizedDamage: RealizedRedirectDamage;
  readonly target:
    | Extract<BattleFill, { readonly kind: "targetChoice" }>
    | undefined;
  readonly save:
    | Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>
    | undefined;
  readonly damage: BattleRolledDiceFill | undefined;
  readonly damageType: DamageType | undefined;
}): RedirectSelectionResult {
  const { damage, damageType, offer, reactorId, save, state, target } = input;
  if (target === undefined) {
    return [save, damage, damageType].every((fill) => fill === undefined)
      ? { tag: "pending", pending: { next: "target" } }
      : {
          tag: "invalid",
          message:
            "Choose the redirect target before resolving its save or damage.",
        };
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    !attackDamageReductionRedirectResourceAvailable(state, reactorId, offer)
  ) {
    return {
      tag: "invalid",
      message:
        "Attack damage reduction redirect requires an available projected resource.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const targetIssue = redirectTargetIssue(input, target);
  if (targetIssue !== null) return { tag: "invalid", message: targetIssue };
  if (input.realizedDamage.kind === "missing")
    return {
      tag: "unsupported",
      message:
        "The original hit supplies no positive damage type for this redirect.",
    };
  if (save === undefined) {
    return damage === undefined && damageType === undefined
      ? { tag: "pending", pending: { next: "save", targetId: target.value } }
      : {
          tag: "invalid",
          message: "Resolve the redirect saving throw before its damage.",
        };
  }
  return redirectSavingThrowResult({
    targetId: target.value,
    save,
    damage,
    offer,
    realizedDamage: input.realizedDamage,
    damageType,
  });
}

/** The feature's range for each kind of attack it redirects. */
const REDIRECT_RANGE_FEET = {
  melee: movementFeet(5),
  ranged: movementFeet(60),
} as const satisfies Record<BattleAttackKindForRedirect, MovementFeet>;

type RedirectTargetInput = {
  readonly state: BattleState;
  readonly reactorId: CombatantId;
  readonly offer: AttackDamageReductionZeroDamageRedirectOffer;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
};

/** Whether the target was offered and the table places it within reach. */
function redirectTargetIsEligible(
  input: RedirectTargetInput,
  target: Extract<BattleFill, { readonly kind: "targetChoice" }>,
): boolean {
  const { state, reactorId, offer, battleObserverSenses } = input;
  return (
    attackDamageReductionZeroDamageRedirectTargetChoices(
      state,
      reactorId,
      battleObserverSenses,
    ).includes(target.value) &&
    hasAttackDamageReductionRedirectTargetSpatialFact(
      target.spatialFacts ?? [],
      reactorId,
      target.value,
      offer.attackKind,
      offer.targetGate,
    )
  );
}

/** Why the reactor can't redirect the attack to the target. */
function redirectTargetIssue(
  input: RedirectTargetInput,
  target: Extract<BattleFill, { readonly kind: "targetChoice" }>,
): string | null {
  const { state, reactorId, offer, battleObserverSenses } = input;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!redirectTargetIsEligible(input, target)) {
    return "Attack damage reduction redirect target is not eligible.";
  }
  /* v8 ignore stop -- @preserve */
  const facts = redirectTargetFacts(
    target.spatialFacts ?? [],
    reactorId,
    target.value,
    offer.attackKind,
  );
  for (const { sightFacts } of facts) {
    const issue = creatureChoiceSightIssue({
      state,
      observerId: reactorId,
      targetId: target.value,
      battleObserverSenses,
      sightFacts,
      withinFeet: REDIRECT_RANGE_FEET[offer.attackKind],
    });
    if (issue !== null) return targetSightIssueMessage(issue);
    if (offer.attackKind === "ranged" && sightFacts?.cover === "total") {
      return "The sightFacts put the redirect target behind Total Cover.";
    }
  }
  return null;
}

function redirectSavingThrowResult(input: {
  readonly targetId: CombatantId;
  readonly save: Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>;
  readonly damage: BattleRolledDiceFill | undefined;
  readonly damageType: DamageType | undefined;
  readonly offer: AttackDamageReductionZeroDamageRedirectOffer;
  readonly realizedDamage: Exclude<RealizedRedirectDamage, { kind: "missing" }>;
}): RedirectSelectionResult {
  const { targetId, save, damage, offer, realizedDamage, damageType } = input;
  const outcome = savingThrowOutcomesThatStand(save.value).outcomes.find(
    (candidate) => candidate.targetId === targetId,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if ("area" in save.value) {
    return {
      tag: "invalid",
      message:
        "Attack damage reduction redirect save must not include spell area facts.",
    };
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (outcome === undefined || save.value.outcomes.length !== 1) {
    return {
      tag: "invalid",
      message:
        "Attack damage reduction redirect save must name the redirect target once.",
    };
  }
  /* v8 ignore stop -- @preserve */
  if (outcome.succeeded) {
    if (damageType !== undefined) return unexpectedRedirectDamageType;
    if (
      damage !== undefined &&
      rolledDiceFillTotal(damage, offer.damageDice) === null
    )
      return invalidRedirectDamageRoll;
    return { tag: "saved", targetId };
  }
  return failedRedirectDamage(
    targetId,
    damage,
    offer.damageDice,
    realizedDamage,
    damageType,
  );
}

const invalidRedirectDamageRoll = {
  tag: "invalid",
  message:
    "Attack damage reduction redirect damage must match its projected dice.",
} as const;

const unexpectedRedirectDamageType = {
  tag: "invalid",
  message:
    "Choose a redirect damage type only after a failed save against an attack that dealt multiple damage types.",
} as const;

function failedRedirectDamage(
  targetId: CombatantId,
  damage: BattleRolledDiceFill | undefined,
  dice: AttackDamageReductionZeroDamageRedirectOffer["damageDice"],
  realizedDamage: Exclude<RealizedRedirectDamage, { kind: "missing" }>,
  damageTypeChoice: DamageType | undefined,
): RedirectSelectionResult {
  const damageType = redirectDamageTypeAfterFailedSave(
    realizedDamage,
    damageTypeChoice,
  );
  if (typeof damageType !== "string") {
    return damageType.tag === "pending" && damage !== undefined
      ? {
          tag: "invalid",
          message: "Choose the redirect damage type before rolling its damage.",
        }
      : damageType;
  }
  if (damage === undefined)
    return { tag: "pending", pending: { next: "damage" } };
  const redirectedDamageRoll = rolledDiceFillTotal(damage, dice);
  return redirectedDamageRoll === null
    ? invalidRedirectDamageRoll
    : {
        tag: "damage",
        targetId,
        damageType,
        redirectedDamageRoll,
      };
}

function redirectDamageTypeAfterFailedSave(
  realizedDamage: Exclude<RealizedRedirectDamage, { kind: "missing" }>,
  choice: DamageType | undefined,
):
  | DamageType
  | Extract<RedirectSelectionResult, { readonly tag: "pending" }>
  | typeof unexpectedRedirectDamageType
  | { readonly tag: "invalid"; readonly message: string } {
  if (realizedDamage.kind === "single") {
    return choice === undefined
      ? realizedDamage.damageType
      : unexpectedRedirectDamageType;
  }
  if (choice === undefined) {
    return {
      tag: "pending",
      pending: { next: "damageType", choices: realizedDamage.choices },
    };
  }
  return realizedDamage.choices.includes(choice)
    ? choice
    : {
        tag: "invalid",
        message:
          "The redirect damage type must be one of the positive damage types dealt by the attack.",
      };
}

export function resolveAttackDamageReductionZeroDamageRedirectAfterReduction(input: {
  readonly state: BattleState;
  readonly reductions: readonly BattlePendingAttackDamageReduction[];
  readonly originalDamageEvent: BattleAttackDamageEvent;
  readonly reducedDamageBeforeTargetAdjustments: DamageAmount;
  readonly redirectDamageType: DamageType | undefined;
  readonly redirectDecision:
    | Extract<BattleFill, { readonly kind: "unitFeatureDecision" }>
    | undefined;
  readonly redirectTarget:
    | Extract<BattleFill, { readonly kind: "targetChoice" }>
    | undefined;
  readonly redirectSave:
    | Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>
    | undefined;
  readonly redirectDamage:
    | Extract<BattleFill, { readonly kind: "rolledDice" }>
    | undefined;
  readonly redirectLoweringDice: RedirectLoweringDice;
  readonly saveGatedConditionWithRepeatDamageRepeatSaves: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[];
  readonly damageRelationshipDecisions: DamageRelationshipDecisionsByHole;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}):
  | {
      readonly tag: "ok";
      readonly state: BattleState;
      readonly damageRepeatSaveHoleIds: readonly BattleHole["holeId"][];
    }
  | {
      readonly tag: "needsHoles";
      readonly state: BattleState;
      readonly holes: ReadonlyNonEmptyArray<BattleOrdinaryHole>;
    }
  | Extract<RedirectSelectionResult, { readonly message: string }> {
  const redirectReductions = input.reductions.flatMap((reduction) =>
    reduction.zeroDamageRedirect === undefined
      ? []
      : [
          {
            reactorId: reduction.reactorId,
            procedureRef: reduction.procedureRef,
            redirect: reduction.zeroDamageRedirect,
          },
        ],
  );
  const offers = redirectReductions.flatMap(
    ({ reactorId, procedureRef, redirect }) => {
      const source = reactionModifierProcedureSource(
        input.state,
        reactorId,
        procedureRef,
      );
      return source === undefined
        ? []
        : [{ reactorId, procedureRef, ...source, redirect }];
    },
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (offers.length !== redirectReductions.length) {
    return {
      tag: "invalid",
      message:
        "Attack damage reduction redirect procedure binding is no longer available.",
    };
  }
  /* v8 ignore stop -- @preserve */
  if (offers.length === 0) {
    return redirectInputWithoutOffer(input);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (offers.length > 1) {
    return {
      tag: "invalid",
      message:
        "Attack damage reduction redirect expects exactly one zero-damage redirect offer.",
    };
  }
  /* v8 ignore stop -- @preserve */
  if (Number(input.reducedDamageBeforeTargetAdjustments) !== 0) {
    return redirectInputWithoutOffer(input);
  }
  const offer = offers[0];
  const election = attackDamageReductionRedirectElection(input);
  if (election.tag === "invalid") return election;
  if (election.tag === "declined") return declinedRedirect(input);
  const relationshipFacts =
    input.redirectSave === undefined || input.redirectTarget === undefined
      ? []
      : parseSavingThrowRelationshipFacts(
          input.redirectSave.relationshipFacts ?? [],
          offer.reactorId,
          [input.redirectTarget.value],
          ongoingFeatureEnemyRelationshipDecisionRequired(
            input.state,
            offer.reactorId,
            "enemySavingThrow",
          ),
        );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (relationshipFacts === null) {
    return {
      tag: "invalid",
      message:
        "Attack damage reduction redirect relationship facts must answer the saving-throw hole request.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const realizedDamage = realizedRedirectDamage(input.originalDamageEvent);
  const selection = refusingEarlyLoweringDice(
    election.tag === "pending"
      ? election
      : attackDamageReductionZeroDamageRedirectSelection({
          realizedDamage,
          state: input.state,
          reactorId: offer.reactorId,
          offer: offer.redirect,
          battleObserverSenses: input.battleObserverSenses,
          target: input.redirectTarget,
          save: input.redirectSave,
          damage: input.redirectDamage,
          damageType: input.redirectDamageType,
        }),
    input.redirectLoweringDice,
  );
  if ("message" in selection) {
    return selection;
  }
  if (selection.tag === "pending") {
    const holes = attackDamageReductionZeroDamageRedirectHoles(
      input.state,
      offer,
      selection.pending,
      realizedDamage,
      input.battleObserverSenses,
    );
    if (!isReadonlyArrayNonEmpty(holes)) {
      return { tag: "ok", state: input.state, damageRepeatSaveHoleIds: [] };
    }
    return {
      tag: "needsHoles",
      state: input.state,
      holes,
    };
  }
  const resourceSpent = spendAttackDamageReductionRedirectResource(
    extendSavingThrowOngoingFeatures(
      input.state,
      offer.reactorId,
      [selection.targetId],
      relationshipFacts,
    ),
    offer.reactorId,
    offer.redirect,
  );
  if (selection.tag === "saved") {
    const issue =
      input.damageRelationshipDecisions.unexpectedFillForAbsentEvent(
        ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DAMAGE_HOLE_ID,
      );
    if (issue !== null) return { tag: "invalid", message: issue };
    return { tag: "ok", state: resourceSpent, damageRepeatSaveHoleIds: [] };
  }
  return resolveFailedAttackDamageReductionRedirect({
    input,
    offer,
    resourceSpent,
    selection,
  });
}

type RedirectInput = Parameters<
  typeof resolveAttackDamageReductionZeroDamageRedirectAfterReduction
>[0];

function redirectInputWithoutOffer(
  input: RedirectInput,
): ReturnType<
  typeof resolveAttackDamageReductionZeroDamageRedirectAfterReduction
> {
  return [
    input.redirectDamageType,
    input.redirectDecision,
    input.redirectTarget,
    input.redirectSave,
    input.redirectDamage,
  ].some((fill) => fill !== undefined) ||
    loweringDiceSent(input.redirectLoweringDice)
    ? {
        tag: "invalid",
        message:
          "Attack damage reduction redirect is only available when the reduction makes the attack damage 0.",
      }
    : { tag: "ok", state: input.state, damageRepeatSaveHoleIds: [] };
}

function attackDamageReductionRedirectElection(
  input: RedirectInput,
):
  | Extract<RedirectSelectionResult, { readonly tag: "pending" }>
  | { readonly tag: "accepted" | "declined" }
  | { readonly tag: "invalid"; readonly message: string } {
  const {
    redirectDecision,
    redirectTarget,
    redirectSave,
    redirectDamage,
    redirectDamageType,
  } = input;
  const hasRedirectFills = [
    redirectTarget,
    redirectSave,
    redirectDamage,
    redirectDamageType,
  ].some((fill) => fill !== undefined);
  if (redirectDecision === undefined) {
    // An atomic redirect bundle can express election through its chosen target.
    return hasRedirectFills
      ? { tag: "accepted" }
      : { tag: "pending", pending: { next: "decision" } };
  }
  if (redirectDecision.value === "use") return { tag: "accepted" };
  return redirectDecision.value === "decline" && !hasRedirectFills
    ? { tag: "declined" }
    : {
        tag: "invalid",
        message:
          "Choose whether to use the attack damage reduction redirect. A decline cannot include any remaining redirect facts.",
      };
}

function resolveFailedAttackDamageReductionRedirect(input: {
  readonly input: Parameters<
    typeof resolveAttackDamageReductionZeroDamageRedirectAfterReduction
  >[0];
  readonly offer: AttackDamageReductionZeroDamageRedirectAvailableOffer;
  readonly resourceSpent: BattleState;
  readonly selection: Extract<
    AttackDamageReductionZeroDamageRedirectSelection,
    { readonly tag: "damage" }
  >;
}): ReturnType<
  typeof resolveAttackDamageReductionZeroDamageRedirectAfterReduction
> {
  const { offer, resourceSpent, selection } = input;
  const redirectTarget = resourceSpent.combatants.get(selection.targetId);
  if (redirectTarget === undefined) {
    return loweringDiceSent(input.input.redirectLoweringDice)
      ? unaskedLoweringDie
      : { tag: "ok", state: resourceSpent, damageRepeatSaveHoleIds: [] };
  }
  const lowered = loweredRedirectDamage({
    state: resourceSpent,
    reactorId: offer.reactorId,
    target: redirectTarget,
    dice: input.input.redirectLoweringDice,
    damageByType: new Map([
      [
        selection.damageType,
        Math.max(
          0,
          selection.redirectedDamageRoll +
            Number(offer.redirect.damageAbilityModifier),
        ),
      ],
    ]),
  });
  if (lowered.tag === "invalid")
    return {
      tag: "invalid",
      message: damageRollAdjustmentRefusal(lowered, unaskedLoweringDie.message),
    };
  if (lowered.tag === "needsHoles") {
    return {
      tag: "needsHoles",
      state: input.input.state,
      holes: lowered.holes,
    };
  }
  const state = {
    ...resourceSpent,
    combatants: new Map(resourceSpent.combatants).set(
      selection.targetId,
      lowered.target,
    ),
  };
  return applyAcceptedAttackDamageReductionRedirect({
    state,
    target: lowered.target,
    targetId: selection.targetId,
    damage: damageTakenByTarget(state, lowered.target, lowered.damageByType),
    damageSourceId: offer.reactorId,
    fills: input.input.saveGatedConditionWithRepeatDamageRepeatSaves,
    spatialFacts: input.input.redirectTarget?.spatialFacts ?? [],
    relationshipFills: input.input.damageRelationshipDecisions.fillsForEvent(
      ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DAMAGE_HOLE_ID,
    ),
  });
}

/**
 * The redirected damage less the die of Ray of Enfeeblement on the creature
 * that redirects it, then less the die of Resistance on the creature it hits.
 */
function loweredRedirectDamage(input: {
  readonly state: BattleState;
  readonly reactorId: CombatantId;
  readonly target: BattleCreatureState;
  readonly dice: RedirectLoweringDice;
  readonly damageByType: ReadonlyMap<DamageType, number>;
}): ReturnType<typeof applyAvailableSpellDamageReduction> {
  const reactor = input.state.combatants.get(input.reactorId);
  const holeId = ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DAMAGE_HOLE_ID;
  const { roll: penaltyRoll, result: penalized } =
    applySourceDamageRollPenaltyFromRolls(
      reactor,
      input.damageByType,
      holeId,
      input.dice.penalty,
    );
  if (input.dice.penalty.some((die) => die !== penaltyRoll)) {
    return { tag: "invalid", reason: "noMatchingEffect" };
  }
  if (penalized.tag !== "ok") return penalized;
  return applyAvailableSpellDamageReduction(
    input.target,
    penalized.damageByType,
    input.dice.reduction,
  );
}

function applyAcceptedAttackDamageReductionRedirect(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly targetId: CombatantId;
  readonly damage: DamageTaken;
  readonly damageSourceId: CombatantId;
  readonly fills: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[];
  readonly spatialFacts: NonNullable<
    Extract<BattleFill, { readonly kind: "targetChoice" }>["spatialFacts"]
  >;
  readonly relationshipFills: readonly BattleFill[];
}): ReturnType<
  typeof resolveAttackDamageReductionZeroDamageRedirectAfterReduction
> {
  const damageRepeatSave = resolveSaveGatedConditionDamageRepeatSave({
    state: input.state,
    target: input.target,
    damageAmount: input.damage.damageAmount,
    fills: input.fills,
    damageOccurrenceKey: saveGatedConditionDamageOccurrenceKeyForHoleTarget({
      holeId: ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DAMAGE_HOLE_ID,
      targetId: input.targetId,
    }),
  });
  if (damageRepeatSave.tag === "invalid") {
    return damageRepeatSave;
  }
  if (damageRepeatSave.tag === "needsHoles") {
    return {
      tag: "needsHoles",
      state: input.state,
      holes: damageRepeatSave.missingHoles,
    };
  }
  const attackDamage: Parameters<typeof attackHitPointDamageApplication>[0] = {
    state: input.state,
    attackerId: input.damageSourceId,
    targetId: input.targetId,
    damageAmount: toDamageAmount(input.damage.damageAmount),
    damageTypes: input.damage.damageTypes,
    deathFailuresAtZeroHp: 1,
    damageDisposition: { kind: "ordinaryDamage" },
    attackDamageRiders: [],
    saveGatedConditionDamageRepeatSave: damageRepeatSave.context,
    spatialFacts: input.spatialFacts,
  };
  const application = attackHitPointDamageApplication(attackDamage);
  const damage =
    application === undefined
      ? { tag: "ok" as const, state: input.state, consumedFills: [] }
      : resolveDamageRelationshipApplication({
          application,
          damageEventHoleId:
            ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DAMAGE_HOLE_ID,
          fills: input.relationshipFills,
        });
  if (damage.tag === "invalid") return damage;
  if (damage.tag === "needsHoles")
    return { tag: "needsHoles", state: input.state, holes: damage.holes };
  return {
    tag: "ok",
    damageRepeatSaveHoleIds: damageRepeatSave.holes.map((hole) => hole.holeId),
    state:
      application === undefined
        ? input.state
        : finishAttackDamageApplication(attackDamage, damage.state),
  };
}

export function attackDamageReductionZeroDamageRedirectHoles(
  state: BattleState,
  offer: AttackDamageReductionZeroDamageRedirectAvailableOffer,
  pending: RedirectPending,
  realizedDamage: RealizedRedirectDamage,
  battleObserverSenses: BattleObserverSenses | undefined,
): readonly BattleOrdinaryHole[] {
  if (
    attackDamageReductionRedirectResourceAvailable(
      state,
      offer.reactorId,
      offer.redirect,
    ) === false ||
    realizedDamage.kind === "missing"
  ) {
    return [];
  }
  if (pending.next === "decision") {
    return [
      {
        kind: "unitFeatureDecision",
        holeId: ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DECISION_HOLE_ID,
        holeInstanceKey:
          ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DECISION_HOLE_INSTANCE,
        label: "Spend a Focus Point to redirect the reduced attack damage?",
        choices: ["use", "decline"],
      },
    ];
  }
  if (pending.next === "damageType") {
    return [
      {
        kind: "damageTypeChoice",
        holeId:
          ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DAMAGE_TYPE_HOLE_ID,
        holeInstanceKey:
          ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DAMAGE_TYPE_HOLE_INSTANCE,
        sourceProcedureRef: offer.procedureRef,
        label: "Choose the redirect damage type from the original attack",
        choices: pending.choices,
      },
    ];
  }
  if (pending.next === "damage") {
    return [
      {
        kind: "rolledDice",
        holeId: ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DAMAGE_HOLE_ID,
        holeInstanceKey:
          ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DAMAGE_HOLE_INSTANCE,
        label: "Attack damage reduction redirected damage",
      },
    ];
  }
  if (pending.next === "target") {
    const choices = attackDamageReductionZeroDamageRedirectTargetChoices(
      state,
      offer.reactorId,
      battleObserverSenses,
    );
    return [
      {
        kind: "targetChoice",
        holeId: ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_TARGET_HOLE_ID,
        holeInstanceKey:
          ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_TARGET_HOLE_INSTANCE,
        label: "Attack damage reduction redirect target",
        choices,
        acceptsDecline: true,
        requiresTableSpatialFact: true,
        targetSpatialFactRequest: redirectTargetFactRequest(
          offer.reactorId,
          offer.redirect.attackKind,
        ),
        targetSightRequest: targetSightRequest({
          kind: "actorSeesTarget",
          state,
          actorId: offer.reactorId,
          targetIds: choices,
          battleObserverSenses,
        }),
      },
    ];
  }
  const targetChoices = [pending.targetId];
  const saveHole = {
    kind: "savingThrowOutcome",
    holeId: ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SAVE_HOLE_ID,
    holeInstanceKey:
      ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SAVE_HOLE_INSTANCE,
    label: "Attack damage reduction redirect Dexterity saving throw",
    ...(ongoingFeatureEnemyRelationshipDecisionRequired(
      state,
      offer.reactorId,
      "enemySavingThrow",
    )
      ? {
          relationshipFactRequest: {
            kind: "savingThrowTargetIsEnemy" as const,
            actorId: offer.reactorId,
          },
        }
      : {}),
    ability: offer.redirect.saveAbility,
    dc: { kind: "fixed", dc: offer.redirect.saveDc },
    targetIds: targetChoices,
    ...savingThrowTargetModifiers(
      state,
      {
        ability: offer.redirect.saveAbility,
        against: AGAINST_NONMAGICAL_EFFECT,
      },
      targetChoices,
    ),
  } satisfies BattleOrdinaryHole;
  return [saveHole];
}

export function attackDamageReductionZeroDamageRedirectTargetChoices(
  state: BattleState,
  reactorId: CombatantId,
  battleObserverSenses: BattleObserverSenses | undefined,
): readonly CombatantId[] {
  return combatantsReachableBy(state, reactorId)
    .filter(
      (target) =>
        !zeroHpLifecycleIsTerminal(target) &&
        creatureChoiceSight({
          state,
          observerId: reactorId,
          targetId: target.combatantId,
          battleObserverSenses,
        }).tag !== "cannotSee",
    )
    .map(({ combatantId }) => combatantId);
}

export function attackDamageReductionRedirectResourceAvailable(
  state: BattleState,
  reactorId: CombatantId,
  offer: AttackDamageReductionZeroDamageRedirectOffer,
): boolean {
  const reactor = state.combatants.get(reactorId);
  return attackDamageReductionRedirectResource(reactor, offer) !== undefined;
}

export function spendAttackDamageReductionRedirectResource(
  state: BattleState,
  reactorId: CombatantId,
  offer: AttackDamageReductionZeroDamageRedirectOffer,
): BattleState {
  const reactor = state.combatants.get(reactorId);
  if (reactor?.origin.kind !== "character") {
    return state;
  }
  const resource = attackDamageReductionRedirectResource(reactor, offer);
  if (resource === undefined) return state;
  return {
    ...state,
    combatants: new Map(state.combatants).set(reactorId, {
      ...reactor,
      origin: {
        ...reactor.origin,
        resources: reactor.origin.resources.map((candidate) =>
          candidate === resource && resourceHasUsesRemaining(candidate)
            ? spendCharacterResourceUse(candidate)
            : candidate,
        ),
      },
    }),
  };
}

export function attackDamageReductionRedirectResource(
  reactor: BattleCreatureState | undefined,
  offer: AttackDamageReductionZeroDamageRedirectOffer,
): CharacterBattleResourceState | undefined {
  if (reactor?.origin.kind !== "character") return undefined;
  return reactor.origin.resources.find(
    (resource) =>
      resource.resourcePoolRef === offer.spends.resourcePoolRef &&
      offer.spends.amount === 1 &&
      resourceHasUsesRemaining(resource),
  );
}

/** The fact that places a creature within reach of this kind of attack's redirect. */
function redirectTargetFactRequest(
  sourceId: CombatantId,
  attackKind: BattleAttackKindForRedirect,
) {
  return {
    kind:
      attackKind === "melee"
        ? "meleeRedirectTargetWithin5Feet"
        : "rangedRedirectTargetWithin60FeetWithoutTotalCover",
    sourceId,
  } as const;
}

/** The table's facts that place the target within reach of this kind of attack's redirect. */
function redirectTargetFacts(
  facts: readonly BattleTargetSpatialFact[],
  sourceId: CombatantId,
  targetId: CombatantId,
  attackKind: BattleAttackKindForRedirect,
) {
  const request = redirectTargetFactRequest(sourceId, attackKind);
  return facts.flatMap((fact) =>
    factAnswersRequest(fact, request) && fact.targetId === targetId
      ? [fact]
      : [],
  );
}

export function hasAttackDamageReductionRedirectTargetSpatialFact(
  facts: readonly BattleTargetSpatialFact[],
  sourceId: CombatantId,
  targetId: CombatantId,
  attackKind: BattleAttackKindForRedirect,
  targetGate: AttackDamageReductionRedirectTargetGate,
): boolean {
  return Match.value(attackKind).pipe(
    Match.when(
      "melee",
      () =>
        targetGate.melee === "visibleWithin5Feet" &&
        redirectTargetFacts(facts, sourceId, targetId, attackKind).length > 0,
    ),
    Match.when(
      "ranged",
      () =>
        targetGate.ranged === "visibleWithin60FeetWithoutTotalCover" &&
        redirectTargetFacts(facts, sourceId, targetId, attackKind).length > 0,
    ),
    Match.exhaustive,
  );
}
