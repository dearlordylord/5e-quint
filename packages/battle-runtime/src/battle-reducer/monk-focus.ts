// Monk's Focus option execution.
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.monk-focus-battle-options unit-feature.open-hand-technique unit-feature.stunning-strike

import {
  rolledDiceTotal,
  validateRolledDiceForDiceExpr,
} from "@dnd/shared-algebras/runtime-dice-algebra";
import { spendActivationResource } from "@dnd/shared-algebras/action-economy-algebra";
import { Match } from "effect";
import * as Result from "effect/Result";
import type { SupportedAttackActionOption } from "../battle-action-options.ts";
import type {
  AdmittedMonkFocusOptionBattleResolutionInput,
  BattleCreatureState,
  BattleFill,
  BattleOrdinaryHole,
  BattleRolledDiceFill,
  BattleResolutionResult,
  BattleState,
  BattleTargetChoiceHole,
  BattleTurnResources,
  BattleUnitFeatureDecisionHole,
  BattleUnitFeatureRollHole,
  CharacterBattleCreatureState,
  MonkFocusOptionBattleResolutionInput,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import {
  resourceHasUsesRemaining,
  spendCharacterResourceUse,
  type CharacterBattleUseCountResourceState,
} from "../character-battle-resource-execution.ts";
import type { MonkFocusFlurryOfBlowsActionResource } from "./battle-runtime-protocol.ts";
import { applyDashToActor, applyDisengage } from "./mobility-actions.ts";
import { isCharacterBattleCreatureState } from "./creature-state-execution.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { representedMovementSpeedKinds } from "./movement-speed.ts";
import { invalidResult } from "./result-helpers.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { applyTemporaryHitPoints } from "./damage-apply.ts";
import { clearPendingAttackRollMissToHitReplacementSelection } from "./statblock-attacks.ts";
import {
  flurryOfBlowsStrikesForActor,
  heightenedPatientDefenseTemporaryHitPointsDiceExpr,
  heightenedPatientDefenseTemporaryHitPointsRollHole,
  heightenedStepOfTheWindCarryDecisionHole,
  heightenedStepOfTheWindCarryHole,
  isMonkFocusFlurryOfBlowsActionResource,
  monkFocusResourceForActor,
  monkFocusFlurryOfBlowsStrikeCount,
  monkHasHeightenedFocus,
} from "./monk-focus-discovery.ts";
import type { MonkFocusResourceFact } from "./monk-focus-discovery.ts";
export {
  flurryOfBlowsStrikesForActor,
  isMonkFocusFlurryOfBlowsActionResource,
  monkFocusActs,
  monkFocusResourceForActor,
} from "./monk-focus-discovery.ts";
export type { MonkFocusResourceFact } from "./monk-focus-discovery.ts";

export function resolveMonkFocusOption(
  input: AdmittedMonkFocusOptionBattleResolutionInput,
): BattleResolutionResult {
  const focus = monkFocusResourceForActor(
    input.state,
    input.subject.actorId,
    input.subject.procedureRef,
  );
  /* v8 ignore start -- @preserve -- Admitted-subject invariant: Monk Focus procedure admission proves the actor's bound support profile and its use-count resource pool before dispatch. */
  if (focus === null) {
    return invalidResult(
      input.state,
      "unsupportedActOption",
      "Monk Focus option requires the shared Focus Point resource.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (
    input.subject.option === "flurryOfBlows" &&
    flurryOfBlowsStrikesForActor(input.state, input.subject.actorId).length ===
      0
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Flurry of Blows requires an available Unarmed Strike target.",
    );
  }
  const spent = spendActivationResource(input.state.currentTurnResources, {
    kind: "bonusAction",
  });
  if (Result.isFailure(spent)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Monk Focus Bonus Action is no longer available.",
    );
  }
  const heightenedPatientDefenseRollRequest =
    heightenedPatientDefenseTemporaryHitPointsRollRequest(input, focus);
  const heightenedStepOfTheWindCarryRequest =
    heightenedStepOfTheWindCarryRequestForInput(input, focus);
  const pendingHole = monkFocusPendingHole(
    heightenedPatientDefenseRollRequest,
    heightenedStepOfTheWindCarryRequest,
  );
  if (pendingHole !== undefined) {
    return needsHolesResult(input.state, input.subject, [pendingHole]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (heightenedPatientDefenseRollRequest.tag === "invalid") {
    return invalidResult(
      input.state,
      "invalidFill",
      heightenedPatientDefenseRollRequest.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (heightenedStepOfTheWindCarryRequest.tag === "invalid") {
    return invalidResult(
      input.state,
      "invalidFill",
      heightenedStepOfTheWindCarryRequest.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fills.length > 0 &&
    heightenedPatientDefenseRollRequest.tag !== "roll" &&
    heightenedStepOfTheWindCarryRequest.tag !== "answered"
  ) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Monk Focus options accept no fills.",
    );
  }
  /* v8 ignore stop -- @preserve */

  return Match.value(input.subject).pipe(
    Match.discriminatorsExhaustive("option")({
      flurryOfBlows: () =>
        resolveFlurryOfBlowsActivation(input, focus, spent.success),
      patientDefense: (subject) =>
        Match.value(subject.mode).pipe(
          Match.when("freeDisengage", () =>
            resolved(applyDisengage(input.state, spent.success)),
          ),
          Match.when("focusDisengageDodge", () =>
            resolvePatientDefenseFocus(input, focus, spent.success),
          ),
          Match.exhaustive,
        ),
      stepOfTheWind: (subject) =>
        Match.value(subject.mode).pipe(
          Match.when("freeDash", () => {
            if (
              !representedMovementSpeedKinds(input.state, focus.actor).includes(
                subject.speedKind,
              )
            ) {
              return invalidResult(
                input.state,
                "unsupportedActOption",
                "Step of the Wind speed kind is not represented for this combatant.",
              );
            }
            return resolved(
              applyDashToActor(
                input.state,
                focus.actor,
                subject.speedKind,
                spent.success,
              ),
            );
          }),
          Match.when("focusDisengageDash", (mode) =>
            resolveStepOfTheWindFocus(
              {
                ...input,
                subject: { ...subject, mode },
              },
              focus,
              spent.success,
              heightenedStepOfTheWindCarryRequest,
            ),
          ),
          Match.exhaustive,
        ),
    }),
  );
}

function resolveFlurryOfBlowsActivation(
  input: MonkFocusOptionBattleResolutionInput,
  focus: MonkFocusResourceFact,
  spentResources: BattleTurnResources,
): BattleResolutionResult {
  if (!resourceHasUsesRemaining(focus.resource)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Flurry of Blows requires an unspent Focus Point.",
    );
  }
  const withSpentFocus = stateWithMonkFocusResource(
    input.state,
    focus.actor,
    spendCharacterResourceUse(focus.resource),
  );
  const nextState = {
    ...withSpentFocus,
    currentTurnResources: {
      ...spentResources,
      actionResources: [
        ...spentResources.actionResources,
        ...Array.from(
          { length: monkFocusFlurryOfBlowsStrikeCount(focus) },
          (): MonkFocusFlurryOfBlowsActionResource => ({
            kind: "action",
            source: "monkFocusFlurryOfBlows",
            sourceOwnerId: input.subject.actorId,
            sourceProcedureRef: input.subject.procedureRef,
          }),
        ),
      ],
    },
  };
  return resolved(nextState);
}

function resolvePatientDefenseFocus(
  input: MonkFocusOptionBattleResolutionInput,
  focus: MonkFocusResourceFact,
  spentResources: BattleTurnResources,
): BattleResolutionResult {
  if (!resourceHasUsesRemaining(focus.resource)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Patient Defense requires an unspent Focus Point for Dodge.",
    );
  }
  const withDisengage = applyDisengage(input.state, spentResources);
  const actor = withDisengage.combatants.get(input.subject.actorId);
  if (!isCharacterBattleCreatureState(actor)) {
    return invalidResult(
      input.state,
      "missingCombatant",
      "Patient Defense actor is not in this battle.",
    );
  }
  const dodgingActor = { ...actor, dodging: true };
  const withDodge = {
    ...withDisengage,
    combatants: new Map(withDisengage.combatants).set(
      actor.combatantId,
      dodgingActor,
    ),
  };
  const heightenedRoll = heightenedPatientDefenseTemporaryHitPointsRollRequest(
    input,
    focus,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (heightenedRoll.tag === "invalid" || heightenedRoll.tag === "needsRoll") {
    return invalidResult(
      input.state,
      "invalidFill",
      heightenedRoll.tag === "invalid"
        ? heightenedRoll.message
        : "Heightened Focus Patient Defense requires a Temporary Hit Points roll.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const withHeightenedTemporaryHitPoints =
    heightenedRoll.tag === "roll"
      ? stateWithHeightenedPatientDefenseTemporaryHitPoints(
          withDodge,
          dodgingActor,
          heightenedRoll.roll,
        )
      : withDodge;
  const actorAfterTemporaryHitPoints =
    withHeightenedTemporaryHitPoints.combatants.get(input.subject.actorId);
  if (!isCharacterBattleCreatureState(actorAfterTemporaryHitPoints)) {
    return invalidResult(
      input.state,
      "missingCombatant",
      "Patient Defense actor is not in this battle.",
    );
  }
  return resolved(
    stateWithMonkFocusResource(
      withHeightenedTemporaryHitPoints,
      actorAfterTemporaryHitPoints,
      spendCharacterResourceUse(focus.resource),
    ),
  );
}

type HeightenedPatientDefenseTemporaryHitPointsRollRequest =
  | { readonly tag: "none" }
  | { readonly tag: "needsRoll"; readonly hole: BattleUnitFeatureRollHole }
  | { readonly tag: "roll"; readonly roll: BattleRolledDiceFill }
  | { readonly tag: "invalid"; readonly message: string };

function heightenedPatientDefenseTemporaryHitPointsRollRequest(
  input: MonkFocusOptionBattleResolutionInput,
  focus: MonkFocusResourceFact,
): HeightenedPatientDefenseTemporaryHitPointsRollRequest {
  if (
    input.subject.option !== "patientDefense" ||
    input.subject.mode !== "focusDisengageDodge" ||
    !monkHasHeightenedFocus(focus.actor)
  ) {
    return { tag: "none" };
  }
  const roll = singleRolledDiceFill(input.fills);
  if (roll === undefined) {
    return {
      tag: "needsRoll",
      hole: heightenedPatientDefenseTemporaryHitPointsRollHole(focus),
    };
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (roll === "invalid") {
    return {
      tag: "invalid",
      message:
        "Heightened Focus Patient Defense requires exactly one Temporary Hit Points roll.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const expectedHole =
    heightenedPatientDefenseTemporaryHitPointsRollHole(focus);
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (roll.holeId !== expectedHole.holeId) {
    return {
      tag: "invalid",
      message:
        "Heightened Focus Patient Defense roll does not match the requested hole.",
    };
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (rolledDiceFillHasDamageRollFeatureChoice(roll)) {
    return {
      tag: "invalid",
      message:
        "Heightened Focus Patient Defense roll does not accept damage-roll feature choices.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const validation = validateRolledDiceForDiceExpr(
    roll.value,
    heightenedPatientDefenseTemporaryHitPointsDiceExpr(focus),
  );
  return validation === null
    ? { tag: "roll", roll }
    : { tag: "invalid", message: validation.reason };
}

/** Whether a rolled dice fill carries any damage-roll feature choice. */
function rolledDiceFillHasDamageRollFeatureChoice(
  roll: BattleRolledDiceFill,
): boolean {
  return (
    roll.weaponDamageDiceRollChoice !== undefined ||
    roll.attackDamageDieFloorChoice !== undefined ||
    roll.attackDamageAbilityModifierChoice !== undefined ||
    roll.spellDamageReroll !== undefined ||
    roll.spellDamageRollAbilityModifiers !== undefined
  );
}

function singleRolledDiceFill(
  fills: readonly BattleFill[],
): BattleRolledDiceFill | "invalid" | undefined {
  const [first, ...rest] = fills;
  if (first === undefined) return undefined;
  if (first.kind !== "rolledDice" || rest.length > 0) return "invalid";
  return first;
}

function stateWithHeightenedPatientDefenseTemporaryHitPoints(
  state: BattleState,
  actor: CharacterBattleCreatureState,
  roll: BattleRolledDiceFill,
): BattleState {
  return {
    ...state,
    combatants: new Map(state.combatants).set(
      actor.combatantId,
      applyTemporaryHitPoints(actor, rolledDiceTotal(roll.value)),
    ),
  };
}

type StepOfTheWindFocusResolutionInput = Omit<
  MonkFocusOptionBattleResolutionInput,
  "subject"
> & {
  readonly subject: Omit<
    Extract<
      MonkFocusOptionBattleResolutionInput["subject"],
      { readonly option: "stepOfTheWind" }
    >,
    "mode"
  > & { readonly mode: "focusDisengageDash" };
};

function resolveStepOfTheWindFocus(
  input: StepOfTheWindFocusResolutionInput,
  focus: MonkFocusResourceFact,
  spentResources: BattleTurnResources,
  carryRequest: HeightenedStepOfTheWindCarryRequest,
): BattleResolutionResult {
  if (!resourceHasUsesRemaining(focus.resource)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Step of the Wind requires an unspent Focus Point for Disengage.",
    );
  }
  if (
    !representedMovementSpeedKinds(input.state, focus.actor).includes(
      input.subject.speedKind,
    )
  ) {
    return invalidResult(
      input.state,
      "unsupportedActOption",
      "Step of the Wind speed kind is not represented for this combatant.",
    );
  }
  const withDash = applyDashToActor(
    input.state,
    focus.actor,
    input.subject.speedKind,
    spentResources,
  );
  const withDisengage = applyDisengage(withDash, withDash.currentTurnResources);
  const withJumpDistanceMultiplier = applyStepOfTheWindJumpDistanceMultiplier(
    withDisengage,
    focus,
  );
  const withCarriedCreature = applyHeightenedStepOfTheWindCarry(
    withJumpDistanceMultiplier,
    focus,
    carryRequest,
    input.subject.procedureRef,
  );
  return resolved(
    stateWithMonkFocusResource(
      withCarriedCreature,
      focus.actor,
      spendCharacterResourceUse(focus.resource),
    ),
  );
}

type HeightenedStepOfTheWindCarryRequest =
  | { readonly tag: "none" }
  | {
      readonly tag: "needsHole";
      readonly hole: BattleUnitFeatureDecisionHole | BattleTargetChoiceHole;
    }
  | { readonly tag: "answered"; readonly carriedCreatureId?: CombatantId }
  | { readonly tag: "invalid"; readonly message: string };

/** The question a Monk's Focus option still asks before it resolves. */
function monkFocusPendingHole(
  patientDefense: HeightenedPatientDefenseTemporaryHitPointsRollRequest,
  carry: HeightenedStepOfTheWindCarryRequest,
): BattleOrdinaryHole | undefined {
  if (patientDefense.tag === "needsRoll") return patientDefense.hole;
  return carry.tag === "needsHole" ? carry.hole : undefined;
}

/**
 * Whom the Monk carries with Heightened Focus: first whether it carries
 * anybody, then, if it does, the willing creature (classes.md, Heightened
 * Focus: "you can choose a willing creature within 5 feet").
 */
function heightenedStepOfTheWindCarryRequestForInput(
  input: MonkFocusOptionBattleResolutionInput,
  focus: MonkFocusResourceFact,
): HeightenedStepOfTheWindCarryRequest {
  if (!isHeightenedStepOfTheWind(input, focus)) return { tag: "none" };
  const [decision, target, ...rest] = input.fills;
  const decisionHole = heightenedStepOfTheWindCarryDecisionHole(focus);
  if (decision === undefined) return { tag: "needsHole", hole: decisionHole };
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    decision.kind !== "unitFeatureDecision" ||
    decision.holeId !== decisionHole.holeId ||
    rest.length > 0
  ) {
    return {
      tag: "invalid",
      message:
        "Heightened Focus Step of the Wind takes the carry decision, then at most one carried creature.",
    };
  }
  /* v8 ignore stop -- @preserve */
  if (decision.value !== "use") {
    return decision.value === "decline" && target === undefined
      ? { tag: "answered" }
      : {
          tag: "invalid",
          message:
            'Heightened Focus Step of the Wind\'s carry decision takes "use" or "decline", and "decline" carries nobody.',
        };
  }
  if (target === undefined) {
    return {
      tag: "needsHole",
      hole: heightenedStepOfTheWindCarryHole(input.state, focus),
    };
  }
  return carriedCreatureRequest(input, focus, target);
}

function isHeightenedStepOfTheWind(
  input: MonkFocusOptionBattleResolutionInput,
  focus: MonkFocusResourceFact,
): boolean {
  return (
    input.subject.option === "stepOfTheWind" &&
    input.subject.mode === "focusDisengageDash" &&
    monkHasHeightenedFocus(focus.actor) &&
    // With nobody that could be carried, the Monk takes the step alone.
    heightenedStepOfTheWindCarryHole(input.state, focus).choices.length > 0
  );
}

/** After "use", nobody turned out to be near enough: the Monk goes alone. */
function declinesAfterAll(
  carryHole: BattleTargetChoiceHole,
  fill: BattleFill,
): boolean {
  return (
    fill.kind === "unitFeatureDecision" &&
    fill.holeId === carryHole.holeId &&
    fill.value === "decline"
  );
}

/** The carried creature the table chose, if Heightened Focus can carry it. */
function carriedCreatureRequest(
  input: MonkFocusOptionBattleResolutionInput,
  focus: MonkFocusResourceFact,
  fill: BattleFill,
): HeightenedStepOfTheWindCarryRequest {
  const carryHole = heightenedStepOfTheWindCarryHole(input.state, focus);
  if (declinesAfterAll(carryHole, fill)) return { tag: "answered" };
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (fill.kind !== "targetChoice" || fill.holeId !== carryHole.holeId) {
    return {
      tag: "invalid",
      message:
        'Heightened Focus Step of the Wind takes the carried creature\'s target choice after "use".',
    };
  }
  /* v8 ignore stop -- @preserve */
  if (!carryHole.choices.includes(fill.value)) {
    return {
      tag: "invalid",
      message:
        "Heightened Focus Step of the Wind carries another creature that is Large or smaller.",
    };
  }
  const confirmed = fill.spatialFacts?.some(
    (fact) =>
      fact.kind === "heightenedStepOfTheWindCarryEligible" &&
      fact.carrierId === input.subject.actorId &&
      fact.carriedCreatureId === fill.value,
  );
  return confirmed === true
    ? { tag: "answered", carriedCreatureId: fill.value }
    : {
        tag: "invalid",
        message:
          "Heightened Focus Step of the Wind requires a table fact that the carried creature is willing and within 5 feet.",
      };
}

function applyHeightenedStepOfTheWindCarry(
  state: BattleState,
  focus: MonkFocusResourceFact,
  request: HeightenedStepOfTheWindCarryRequest,
  sourceProcedureRef: BattleProcedureExecutionRef,
): BattleState {
  if (request.tag !== "answered" || request.carriedCreatureId === undefined) {
    return state;
  }
  return {
    ...state,
    currentTurnResources: {
      ...state.currentTurnResources,
      heightenedStepOfTheWindCarriedCreatures: [
        ...state.currentTurnResources.heightenedStepOfTheWindCarriedCreatures,
        {
          carrierId: focus.actor.combatantId,
          carriedCreatureId: request.carriedCreatureId,
          sourceProcedureRef,
          movementDoesNotProvokeOpportunityAttacks: true,
          expires: "endOfCarrierTurn",
        },
      ],
    },
  };
}

function applyStepOfTheWindJumpDistanceMultiplier(
  state: BattleState,
  focus: MonkFocusResourceFact,
): BattleState {
  return {
    ...state,
    currentTurnResources: {
      ...state.currentTurnResources,
      jumpDistanceMultiplier: {
        multiplier:
          focus.execution.stepOfTheWind.jumpDistanceMultiplier.multiplier,
      },
    },
  };
}

export function spendMonkFocusFlurryOfBlowsActionResource(
  state: BattleState,
  actorId: CombatantId,
  _attack: SupportedAttackActionOption,
  focusProcedureRef: BattleProcedureExecutionRef,
): Extract<BattleResolutionResult, { readonly tag: "resolved" | "invalid" }> {
  const resourceIndex = state.currentTurnResources.actionResources.findIndex(
    (resource) =>
      isMonkFocusFlurryOfBlowsActionResource(
        resource,
        actorId,
        focusProcedureRef,
      ),
  );
  if (resourceIndex === -1) {
    return invalidResult(
      state,
      "staleSubject",
      "Flurry of Blows Unarmed Strike is no longer available.",
    );
  }
  const nextState = {
    ...state,
    currentTurnResources: clearPendingAttackRollMissToHitReplacementSelection(
      {
        ...state.currentTurnResources,
        actionResources: state.currentTurnResources.actionResources.filter(
          (_, index) => index !== resourceIndex,
        ),
      },
      actorId,
    ),
  };
  return resolved(nextState);
}

export function stateHasMonkFocusFlurryOfBlowsActionResource(
  state: BattleState,
  actorId: CombatantId,
  focusProcedureRef: BattleProcedureExecutionRef,
): boolean {
  return state.currentTurnResources.actionResources.some((resource) =>
    isMonkFocusFlurryOfBlowsActionResource(
      resource,
      actorId,
      focusProcedureRef,
    ),
  );
}

export function stateWithMonkFocusResource(
  state: BattleState,
  actor: CharacterBattleCreatureState,
  resource: CharacterBattleUseCountResourceState,
): BattleState {
  const currentActor = state.combatants.get(actor.combatantId);
  if (!isCharacterBattleCreatureState(currentActor)) return state;
  const nextActor: BattleCreatureState = {
    ...currentActor,
    origin: {
      ...currentActor.origin,
      resources: currentActor.origin.resources.map((candidate) =>
        candidate.resourcePoolRef === resource.resourcePoolRef
          ? resource
          : candidate,
      ),
    },
  };
  return {
    ...state,
    combatants: new Map(state.combatants).set(actor.combatantId, nextActor),
  };
}

function resolved(
  state: BattleState,
): Extract<BattleResolutionResult, { readonly tag: "resolved" }> {
  return {
    tag: "resolved",
    state,
    snapshot: snapshotBattle(state),
  };
}
