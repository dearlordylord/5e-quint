// KERNEL-COVERAGE: runtime-owner BATTLE.SANCTUARY.TARGETING_INTERDICTION BATTLE.SPELL.DIRECT_CONDITION_LIFECYCLE
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import type {
  BattleExecutableSpellInvocation,
  BattleAttackTargetRequest,
  BattleAttackRollRelationshipFact,
  BattleCreatureState,
  BattleFill,
  BattleWardNewTargetFactRequest,
  BattleHoleId,
  BattleTargetingSaveInterdictionFailedOutcome,
  BattleTargetingSaveInterdictionOutcomeHole,
  BattleTargetChoiceHole,
  BattleTargetSightRequest,
  BattleSpellLeapTargetSpatialFactRequest,
  BattleSpellTargetSpatialFactRequest,
  BattleState,
  TargetingSaveInterdictionSpellInvocation,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import { battleCreatureWithSpellActiveEffects } from "../active-effect/lifecycle.ts";
import { battleStateAfterDirectConditionTargetActionEarlyEndForActor } from "./direct-condition-lifecycle.ts";
import { ongoingFeatureEnemyRelationshipDecisionRequired } from "./attack-roll.ts";
import { withThrownWeaponLandingFrom } from "./thrown-weapon-attack.ts";
import { parseAttackRollRelationshipFacts } from "./roll-trigger-relationship-facts.ts";
import {
  targetingSaveInterdictionConsequenceThatStands,
  targetingSaveInterdictionNewTarget,
} from "./d20-test-rolls-that-stand.ts";
import { savingThrowD20RollModifierHoleField } from "./emanation-aura.ts";
import { SPELL_MAGICAL_EFFECT_SOURCE } from "./magic-suppression-magical-effect-interdiction.ts";
import {
  savingThrowContributions,
  savingThrowRollModeFromContributions,
} from "./saving-throw-modifier-collector.ts";
import {
  nonEmptyArrayProperty,
  optionalProperty,
} from "../optional-property.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";
import {
  boundTargetingSaveInterdictionEffect,
  type BoundTargetingSaveInterdictionEffect,
} from "./spell-modifier-binding.ts";

/** Why a ward's save that stands failed is refused without what it does. */
export const TARGETING_SAVE_INTERDICTION_FAILED_OUTCOME_REQUIRED_MESSAGE =
  "A failed save against the ward needs failedOutcome: a new target, or the attack or spell lost.";

/** Why a failed save is refused without what it does, when the question offers no new target. */
export const TARGETING_SAVE_INTERDICTION_LOSS_REQUIRED_MESSAGE =
  "A failed save against the ward needs failedOutcome loseAttackOrSpell: the tools can't turn this attack or spell to another creature.";

const failedOutcomeRequiredMessage = (choices: readonly CombatantId[]) =>
  choices.length === 0
    ? TARGETING_SAVE_INTERDICTION_LOSS_REQUIRED_MESSAGE
    : TARGETING_SAVE_INTERDICTION_FAILED_OUTCOME_REQUIRED_MESSAGE;

type TargetingSaveInterdictionCheckCommon =
  | { readonly tag: "notWarded" }
  | { readonly tag: "invalid"; readonly message: string }
  | { readonly tag: "saveSucceeded" }
  | { readonly tag: "lost" };

type TargetingSaveInterdictionOutcomeFill = Extract<
  BattleFill,
  { readonly kind: "targetingSaveInterdictionOutcome" }
>;

export type AttackRollTargetingSaveInterdictionCheck =
  | TargetingSaveInterdictionCheckCommon
  | {
      readonly tag: "needsHoles";
      readonly hole: Extract<
        BattleTargetingSaveInterdictionOutcomeHole,
        { readonly replacementTargetKind: "attackRoll" }
      >;
    }
  | {
      readonly tag: "newTarget";
      readonly outcomeFill: TargetingSaveInterdictionOutcomeFill;
      readonly targetId: CombatantId;
      readonly spatialFacts: Extract<
        BattleTargetingSaveInterdictionFailedOutcome,
        { readonly kind: "newTarget" }
      >["spatialFacts"];
      readonly relationshipFacts:
        | readonly []
        | readonly [
            BattleAttackRollRelationshipFact,
            ...BattleAttackRollRelationshipFact[],
          ];
    };

type AttackRollInterdictionReplacementTarget = Extract<
  AttackRollTargetingSaveInterdictionCheck,
  { readonly tag: "newTarget" }
>;
type AttackRollInterdictionNewTargetOutcome = Extract<
  BattleTargetingSaveInterdictionFailedOutcome,
  { readonly kind: "newTarget"; readonly replacementTargetKind: "attackRoll" }
>;

export function targetChoiceFillAfterAttackRedirectionWardAttackRollReplacement(input: {
  readonly fill: Extract<BattleFill, { readonly kind: "targetChoice" }>;
  readonly replacement: Omit<
    AttackRollInterdictionReplacementTarget,
    "outcomeFill"
  >;
}): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  const replacementFill = {
    ...input.fill,
    value: input.replacement.targetId,
    spatialFacts: withThrownWeaponLandingFrom(
      input.fill.spatialFacts ?? [],
      input.replacement.spatialFacts,
    ),
  };
  const [firstRelationshipFact, ...remainingRelationshipFacts] =
    input.replacement.relationshipFacts;
  return firstRelationshipFact === undefined
    ? replacementFill
    : {
        ...replacementFill,
        relationshipFacts: [
          firstRelationshipFact,
          ...remainingRelationshipFacts,
        ],
      };
}

/**
 * The answers to a spell or attack once a ward moved one of its targets. The
 * outcome that moved it stays: a second ward's question doesn't offer the
 * creature that the first one already turned the attack away from.
 */
export function fillsWithMovedTarget<Moved extends BattleFill>(input: {
  readonly fills: readonly BattleFill[];
  readonly originalFill: Moved;
  readonly movedFill: Moved;
}): readonly BattleFill[] {
  return input.fills.map((fill) =>
    fill === input.originalFill ? input.movedFill : fill,
  );
}

/**
 * Whether a submitted target answer is the one that wards moved to the recorded
 * answer. An interrupted procedure records its answers with the target moved,
 * and the original arrives again with the outcomes that moved it, in the order
 * they were asked.
 */
export function targetFillMovedByWard(
  recorded: BattleFill,
  submitted: BattleFill,
  submittedFills: readonly BattleFill[],
): boolean {
  if (
    !sameTargetFillKind(recorded, submitted) ||
    recorded.holeId !== submitted.holeId
  )
    return false;
  const recordedAllocations = targetAllocations(recorded);
  let allocations = targetAllocations(submitted);
  for (const fill of submittedFills) {
    if (fill.kind !== "targetingSaveInterdictionOutcome") continue;
    const movedAllocations = allocationsMovedByOutcome(
      allocations,
      fill,
      submitted.holeId,
    );
    if (movedAllocations === null) continue;
    if (sameAllocations(movedAllocations, recordedAllocations)) return true;
    allocations = movedAllocations;
  }
  return false;
}

/** Redirection relates two answers of the same target-question kind. */
function sameTargetFillKind(
  recorded: BattleFill,
  submitted: BattleFill,
): boolean {
  return (
    recorded.kind === submitted.kind &&
    (recorded.kind === "targetChoice" ||
      recorded.kind === "spellTargetAllocation")
  );
}

/**
 * Null when the outcome moves none of these targets. An outcome fill names its
 * ward and target answer only at the end of its hole id, which
 * `targetingSaveInterdictionOutcomeHole` builds.
 */
function allocationsMovedByOutcome(
  allocations: readonly TargetAllocation[],
  { holeId: outcomeHoleId, value }: TargetingSaveInterdictionOutcomeFill,
  targetEventId: BattleHoleId,
): readonly TargetAllocation[] | null {
  const newTarget = targetingSaveInterdictionNewTarget(value);
  if (newTarget === undefined) return null;
  const { replacementTargetKind, targetId: replacementId } = newTarget;
  const warded = allocations.find(({ targetId }) =>
    outcomeHoleId.endsWith(
      `:${targetId}:${targetEventId}:${replacementTargetKind}`,
    ),
  );
  return warded === undefined
    ? null
    : allocationsWithMovedTarget(allocations, warded.targetId, replacementId);
}

type TargetAllocation = {
  readonly targetId: CombatantId;
  readonly count: number;
};

/** What a target answer gives each creature. Any other answer names none. */
function targetAllocations(fill: BattleFill): readonly TargetAllocation[] {
  if (fill.kind === "targetChoice") return [{ targetId: fill.value, count: 1 }];
  return fill.kind === "spellTargetAllocation" ? fill.value.allocations : [];
}

/** Gives a warded creature's part of a spell to its new target. */
export function allocationsWithMovedTarget(
  allocations: readonly TargetAllocation[],
  wardedId: CombatantId,
  replacementId: CombatantId,
): readonly TargetAllocation[] {
  const counts = new Map<CombatantId, number>();
  for (const { targetId, count } of allocations) {
    const movedId = targetId === wardedId ? replacementId : targetId;
    counts.set(movedId, (counts.get(movedId) ?? 0) + count);
  }
  return Array.from(counts, ([targetId, count]) => ({ targetId, count }));
}

function sameAllocations(
  left: readonly TargetAllocation[],
  right: readonly TargetAllocation[],
): boolean {
  return (
    left.length === right.length &&
    left.every(({ targetId, count }) =>
      right.some(
        (allocation) =>
          allocation.targetId === targetId && allocation.count === count,
      ),
    )
  );
}

type NonAttackTargetingSaveInterdictionCheck =
  | TargetingSaveInterdictionCheckCommon
  | {
      readonly tag: "needsHoles";
      readonly hole: Extract<
        BattleTargetingSaveInterdictionOutcomeHole,
        { readonly replacementTargetKind: "nonAttack" }
      >;
    }
  | {
      readonly tag: "newTarget";
      readonly outcomeFill: TargetingSaveInterdictionOutcomeFill;
      readonly targetId: CombatantId;
      readonly spatialFacts: Extract<
        BattleTargetingSaveInterdictionFailedOutcome,
        {
          readonly kind: "newTarget";
          readonly replacementTargetKind: "nonAttack";
        }
      >["spatialFacts"];
    };

type TargetingSaveInterdictionInput = {
  readonly attack?: BattleAttackTargetRequest;
  /** The creatures the attack or spell could target, the warded one among them. */
  readonly targetChoices: readonly CombatantId[];
  readonly state: BattleState;
  readonly triggeringProcedureRef: BattleProcedureExecutionRef;
  readonly triggeringCombatantId: CombatantId;
  readonly wardedCombatantId: CombatantId;
  readonly triggeringTargetEventId: BattleHoleId;
  readonly fills: readonly BattleFill[];
  readonly spellTargetSpatialFactRequest?: BattleSpellTargetSpatialFactRequest;
  readonly spellLeapTargetSpatialFactRequest?: BattleSpellLeapTargetSpatialFactRequest;
  /** What the first question says of the caster's sight of its targets. */
  readonly targetSightRequest?: BattleTargetSightRequest;
  readonly targetSpatialFactRequest?: BattleWardNewTargetFactRequest;
  readonly spellAttackFactRequests?: BattleTargetChoiceHole["spellAttackFactRequests"];
  /** Those of the question for the first target. */
  readonly damageTakenReactionRequests?: BattleTargetChoiceHole["damageTakenReactionRequests"];
};

export function targetingSaveInterdictionCheck(
  input: TargetingSaveInterdictionInput & {
    readonly replacementTargetKind: "attackRoll";
  },
): AttackRollTargetingSaveInterdictionCheck;
export function targetingSaveInterdictionCheck(
  input: TargetingSaveInterdictionInput & {
    readonly replacementTargetKind: "nonAttack";
  },
): NonAttackTargetingSaveInterdictionCheck;
export function targetingSaveInterdictionCheck(
  input: TargetingSaveInterdictionInput & {
    readonly replacementTargetKind: "attackRoll" | "nonAttack";
  },
):
  | AttackRollTargetingSaveInterdictionCheck
  | NonAttackTargetingSaveInterdictionCheck {
  const effect = activeTargetingSaveInterdictionEffect(
    input.state,
    input.wardedCombatantId,
  );
  if (effect === undefined) {
    return { tag: "notWarded" };
  }
  const hole = targetingSaveInterdictionOutcomeHole({
    state: input.state,
    triggeringProcedureRef: input.triggeringProcedureRef,
    triggeringCombatantId: input.triggeringCombatantId,
    wardedCombatantId: input.wardedCombatantId,
    triggeringTargetEventId: input.triggeringTargetEventId,
    ...(input.spellTargetSpatialFactRequest === undefined
      ? {}
      : {
          spellTargetSpatialFactRequest: input.spellTargetSpatialFactRequest,
        }),
    ...optionalProperty("targetSightRequest", input.targetSightRequest),
    ...optionalProperty(
      "targetSpatialFactRequest",
      input.targetSpatialFactRequest,
    ),
    ...optionalProperty(
      "spellAttackFactRequests",
      input.spellAttackFactRequests,
    ),
    ...optionalProperty(
      "damageTakenReactionRequests",
      input.damageTakenReactionRequests,
    ),
    ...(input.spellLeapTargetSpatialFactRequest === undefined
      ? {}
      : {
          spellLeapTargetSpatialFactRequest:
            input.spellLeapTargetSpatialFactRequest,
        }),
    replacementTargetKind: input.replacementTargetKind,
    ...(input.attack === undefined ? {} : { attack: input.attack }),
    targetChoices: input.targetChoices,
    fills: input.fills,
    effect,
  });
  const matchingFills = input.fills.filter(
    (fill): fill is TargetingSaveInterdictionOutcomeFill =>
      fill.kind === "targetingSaveInterdictionOutcome" &&
      fill.holeId === hole.holeId,
  );
  if (matchingFills.length === 0) {
    return hole.replacementTargetKind === "attackRoll"
      ? { tag: "needsHoles", hole }
      : { tag: "needsHoles", hole };
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (matchingFills.length > 1) {
    return {
      tag: "invalid",
      message: "Targeting-save interdiction was filled twice.",
    };
  }
  /* v8 ignore stop -- @preserve */
  return targetingSaveInterdictionOutcomeCheck(input, matchingFills[0]!);
}

function activeTargetingSaveInterdictionEffect(
  state: BattleState,
  wardedCombatantId: CombatantId,
): BoundTargetingSaveInterdictionEffect | undefined {
  const durableEffect = state.combatants
    .get(wardedCombatantId)
    ?.activeEffects.find(
      (candidate) => candidate.kind === "targetingSaveInterdiction",
    );
  return durableEffect?.kind === "targetingSaveInterdiction"
    ? boundTargetingSaveInterdictionEffect(state, durableEffect)
    : undefined;
}

function targetingSaveInterdictionOutcomeCheck(
  input: TargetingSaveInterdictionInput & {
    readonly replacementTargetKind: "attackRoll" | "nonAttack";
  },
  outcomeFill: TargetingSaveInterdictionOutcomeFill,
):
  | AttackRollTargetingSaveInterdictionCheck
  | NonAttackTargetingSaveInterdictionCheck {
  const consequence = targetingSaveInterdictionConsequenceThatStands(
    outcomeFill.value,
  );
  if (consequence.tag === "succeeded") {
    return { tag: "saveSucceeded" };
  }
  if (consequence.tag === "failureMissing") {
    return {
      tag: "invalid",
      message: failedOutcomeRequiredMessage(replacementTargetChoices(input)),
    };
  }
  const outcome = consequence.failure;
  if (outcome.kind === "loseAttackOrSpell") {
    return { tag: "lost" };
  }
  if (!replacementTargetChoices(input).includes(outcome.targetId)) {
    return {
      tag: "invalid",
      message: `${outcome.targetId} isn't one of the creatures that the attack or spell can target instead.`,
    };
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (outcome.replacementTargetKind !== input.replacementTargetKind) {
    return {
      tag: "invalid",
      message:
        "Interdiction replacement target facts must match the triggering procedure.",
    };
  }
  /* v8 ignore stop -- @preserve */
  if (outcome.replacementTargetKind === "nonAttack") {
    return {
      tag: "newTarget",
      outcomeFill,
      targetId: outcome.targetId,
      spatialFacts: outcome.spatialFacts,
    };
  }
  return attackRollTargetingSaveInterdictionOutcomeCheck(
    input,
    outcomeFill,
    outcome,
  );
}

function attackRollTargetingSaveInterdictionOutcomeCheck(
  input: TargetingSaveInterdictionInput,
  outcomeFill: TargetingSaveInterdictionOutcomeFill,
  outcome: AttackRollInterdictionNewTargetOutcome,
): AttackRollTargetingSaveInterdictionCheck {
  const relationshipFacts = parseAttackRollRelationshipFacts(
    outcome.relationshipFacts ?? [],
    input.triggeringCombatantId,
    outcome.targetId,
    ongoingFeatureEnemyRelationshipDecisionRequired(
      input.state,
      input.triggeringCombatantId,
      "attackRollAgainstEnemy",
    ),
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (relationshipFacts === null) {
    return {
      tag: "invalid",
      message:
        "Interdiction replacement relationship facts must answer the attack-roll hole request.",
    };
  }
  /* v8 ignore stop -- @preserve */
  return {
    tag: "newTarget",
    outcomeFill,
    targetId: outcome.targetId,
    spatialFacts: outcome.spatialFacts,
    relationshipFacts,
  };
}

type TargetingSaveInterdictionOutcomeHoleInput = {
  readonly attack?: BattleAttackTargetRequest;
  readonly targetChoices: readonly CombatantId[];
  readonly fills: readonly BattleFill[];
  readonly state: BattleState;
  readonly triggeringProcedureRef: BattleProcedureExecutionRef;
  readonly triggeringCombatantId: CombatantId;
  readonly wardedCombatantId: CombatantId;
  readonly triggeringTargetEventId: BattleHoleId;
  readonly effect: BoundTargetingSaveInterdictionEffect;
  readonly spellTargetSpatialFactRequest?: BattleSpellTargetSpatialFactRequest;
  readonly spellLeapTargetSpatialFactRequest?: BattleSpellLeapTargetSpatialFactRequest;
  /** What the first question says of the caster's sight of its targets. */
  readonly targetSightRequest?: BattleTargetSightRequest;
  readonly targetSpatialFactRequest?: BattleWardNewTargetFactRequest;
  readonly spellAttackFactRequests?: BattleTargetChoiceHole["spellAttackFactRequests"];
  /** Those of the question for the first target. */
  readonly damageTakenReactionRequests?: BattleTargetChoiceHole["damageTakenReactionRequests"];
};

function targetingSaveInterdictionOutcomeHole(
  input: TargetingSaveInterdictionOutcomeHoleInput & {
    readonly replacementTargetKind: "attackRoll";
  },
): Extract<
  BattleTargetingSaveInterdictionOutcomeHole,
  { readonly replacementTargetKind: "attackRoll" }
>;
function targetingSaveInterdictionOutcomeHole(
  input: TargetingSaveInterdictionOutcomeHoleInput & {
    readonly replacementTargetKind: "nonAttack";
  },
): Extract<
  BattleTargetingSaveInterdictionOutcomeHole,
  { readonly replacementTargetKind: "nonAttack" }
>;
function targetingSaveInterdictionOutcomeHole(
  input: TargetingSaveInterdictionOutcomeHoleInput & {
    readonly replacementTargetKind: "attackRoll" | "nonAttack";
  },
): BattleTargetingSaveInterdictionOutcomeHole;
function targetingSaveInterdictionOutcomeHole(
  input: TargetingSaveInterdictionOutcomeHoleInput & {
    readonly replacementTargetKind: "attackRoll" | "nonAttack";
  },
): BattleTargetingSaveInterdictionOutcomeHole {
  const holeKey = [
    "battle",
    "targeting-save-interdiction",
    input.effect.sourceProcedureRef,
    input.effect.sourceCombatantId,
    input.triggeringCombatantId,
    input.wardedCombatantId,
    input.triggeringTargetEventId,
    input.replacementTargetKind,
  ].join(":");
  const roller = input.state.combatants.get(input.triggeringCombatantId);
  const choices = replacementTargetChoices(input);
  const base = {
    kind: "targetingSaveInterdictionOutcome" as const,
    holeId: holeId(holeKey),
    holeInstanceKey: holeInstanceKey(holeKey),
    label: "Targeting-interdiction Wisdom save and outcome",
    sourceProcedureRef: input.effect.sourceProcedureRef,
    triggeringProcedureRef: input.triggeringProcedureRef,
    sourceCombatantId: input.effect.sourceCombatantId,
    wardedCombatantId: input.wardedCombatantId,
    triggeringCombatantId: input.triggeringCombatantId,
    triggeringTargetEventId: input.triggeringTargetEventId,
    ability: input.effect.save.ability,
    dc: input.effect.save.dc,
    choices,
    ...newTargetDamageTakenReactionRequestsField(
      input.damageTakenReactionRequests,
      input.triggeringCombatantId,
      choices,
    ),
    ...interdictionSaveRollFields(
      input.state,
      roller,
      input.effect.save.ability,
    ),
    ...savingThrowD20RollModifierHoleField(input.state, roller),
  };
  return input.replacementTargetKind === "attackRoll"
    ? {
        ...base,
        replacementTargetKind: "attackRoll",
        ...(input.attack === undefined ? {} : { attack: input.attack }),
        ...(input.spellTargetSpatialFactRequest === undefined
          ? {}
          : {
              spellTargetSpatialFactRequest:
                input.spellTargetSpatialFactRequest,
            }),
        ...optionalProperty(
          "targetSpatialFactRequest",
          input.targetSpatialFactRequest,
        ),
        ...optionalProperty(
          "spellAttackFactRequests",
          input.spellAttackFactRequests,
        ),
        ...(input.spellLeapTargetSpatialFactRequest === undefined
          ? {}
          : {
              spellLeapTargetSpatialFactRequest:
                input.spellLeapTargetSpatialFactRequest,
            }),
        ...(ongoingFeatureEnemyRelationshipDecisionRequired(
          input.state,
          input.triggeringCombatantId,
          "attackRollAgainstEnemy",
        )
          ? {
              relationshipFactRequest: {
                kind: "attackRollTargetIsEnemy" as const,
                attackerId: input.triggeringCombatantId,
              },
            }
          : {}),
      }
    : {
        ...base,
        replacementTargetKind: "nonAttack",
        ...optionalProperty(
          "spellTargetSpatialFactRequest",
          input.spellTargetSpatialFactRequest,
        ),
        ...(input.targetSightRequest === undefined
          ? {}
          : {
              targetSightRequest: {
                ...input.targetSightRequest,
                sightFactsRequiredFor:
                  input.targetSightRequest.sightFactsRequiredFor.filter((id) =>
                    choices.includes(id),
                  ),
              },
            }),
      };
}

/**
 * The requests for an attack or a spell that takes another target: those of the
 * first question for the creatures that can still be chosen.
 */
function newTargetDamageTakenReactionRequestsField(
  requests: BattleTargetChoiceHole["damageTakenReactionRequests"],
  attackerId: CombatantId,
  targetIds: readonly CombatantId[],
): Pick<BattleTargetChoiceHole, "damageTakenReactionRequests"> {
  return nonEmptyArrayProperty(
    "damageTakenReactionRequests",
    (requests ?? []).filter(({ reactorId, damageSourceId }) =>
      targetIds.includes(reactorId === attackerId ? damageSourceId : reactorId),
    ),
  );
}

/**
 * A new target is one the attack or spell could take, other than the warded
 * creature and those whose wards moved this target before it was asked for.
 */
function replacementTargetChoices(
  input: Pick<
    TargetingSaveInterdictionInput,
    "targetChoices" | "wardedCombatantId" | "triggeringTargetEventId" | "fills"
  > & { readonly replacementTargetKind: "attackRoll" | "nonAttack" },
): readonly CombatantId[] {
  const outcomes = input.fills.filter(
    (fill) => fill.kind === "targetingSaveInterdictionOutcome",
  );
  const isAbout = (outcome: TargetingSaveInterdictionOutcomeFill, id: string) =>
    outcome.holeId.endsWith(
      `:${id}:${input.triggeringTargetEventId}:${input.replacementTargetKind}`,
    );
  const own = outcomes.findIndex((outcome) =>
    isAbout(outcome, input.wardedCombatantId),
  );
  const earlier = own === -1 ? outcomes : outcomes.slice(0, own);
  return input.targetChoices.filter(
    (id) =>
      id !== input.wardedCombatantId &&
      !earlier.some(
        (outcome) =>
          isAbout(outcome, id) &&
          targetingSaveInterdictionNewTarget(outcome.value) !== undefined,
      ),
  );
}

/**
 * How the triggering creature rolls the save, which is against a spell, or that
 * it succeeds without rolling. An absent creature has neither.
 */
function interdictionSaveRollFields(
  state: BattleState,
  roller: BattleCreatureState | undefined,
  ability: BoundTargetingSaveInterdictionEffect["save"]["ability"],
): Pick<
  BattleTargetingSaveInterdictionOutcomeHole,
  "rollMode" | "automaticSuccess"
> {
  if (roller === undefined) return {};
  const contributions = savingThrowContributions(state, roller, {
    ability,
    against: SPELL_MAGICAL_EFFECT_SOURCE,
  });
  return contributions.some(({ role }) => role === "automaticSuccess")
    ? { automaticSuccess: true }
    : optionalProperty(
        "rollMode",
        savingThrowRollModeFromContributions(contributions),
      );
}

export function battleStateAfterTargetActionEarlyEndForActor(
  state: BattleState,
  actorId: CombatantId,
): BattleState {
  const actor = state.combatants.get(actorId);
  if (actor === undefined) {
    return state;
  }
  const remainingTargetingInterdictionEffects = actor.activeEffects.filter(
    (effect) => effect.kind !== "targetingSaveInterdiction",
  );
  const stateAfterTargetingInterdictionEnd =
    remainingTargetingInterdictionEffects.length === actor.activeEffects.length
      ? state
      : {
          ...state,
          combatants: new Map(state.combatants).set(
            actorId,
            battleCreatureWithSpellActiveEffects(
              actor,
              remainingTargetingInterdictionEffects,
            ),
          ),
        };
  return battleStateAfterDirectConditionTargetActionEarlyEndForActor(
    stateAfterTargetingInterdictionEnd,
    actorId,
  );
}

export function combatantWithTargetingSaveInterdiction(
  target: BattleCreatureState,
  invocation: BattleExecutableSpellInvocation<TargetingSaveInterdictionSpellInvocation>,
): BattleCreatureState {
  const replacing = target.activeEffects.filter(
    (effect) =>
      effect.kind === "targetingSaveInterdiction" &&
      effect.sourceProcedureRef === invocation.sourceProcedureRef,
  );
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: target,
    effect: {
      kind: "targetingSaveInterdiction",
      sourceCombatantId: invocation.activeEffect.sourceCombatantId,
      sourceProcedureRef: invocation.sourceProcedureRef,
      expiresAt: invocation.activeEffect.expiresAt,
    },
  });
  return battleCreatureWithSpellActiveEffects(allocation.owner, [
    ...allocation.owner.activeEffects.filter(
      (effect) => !replacing.includes(effect),
    ),
    allocation.effect,
  ]);
}
