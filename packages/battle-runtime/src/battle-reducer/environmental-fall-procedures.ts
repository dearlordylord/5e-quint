import { fallingCreatureReactionRequestsField } from "./falling-creature-reaction-requests.ts";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import type { BattleSubject } from "../battle-subjects.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  damageAmount as toDamageAmount,
  type DamageAmount,
} from "@dnd/shared/types";
import type {
  BattleActDiscoveryCandidate,
  BattleCreatureState,
  BattleFill,
  BattleHoleId,
  BattleFlySpeedGrantEndFallCleanupFrame,
  BattleGrantedFlightEndDispositionHole,
  FlyEndCanStopFallReason,
  FlySpeedGrantEndFallWitness,
  BattleFallingCreatureMitigationTriggerFact,
  BattleFallingCreatureMitigationLandingResult,
  BattleFallDamageLandingHole,
  BattleFallDamageLandingFrame,
  BattleResolutionResult,
  BattleSnapshot,
  BattleState,
  EndedFlySpeedGrantSource,
} from "../battle-state-execution.ts";
import { flySpeedGrantSourceStillActive } from "./granted-flight-end-fall-cleanup.ts";
import type { CombatantId } from "../identity.ts";
import { appliedDamage } from "./applied-damage.ts";
import { battleWithCreature } from "./battle-with-creature.ts";
import {
  damageRollAdjustmentRefusal,
  applySpellDamageReductionFromRolls,
  damageAmountByTypeEntriesToMap,
  damageTakenByTarget,
  type DamageTaken,
} from "./damage-helpers.ts";
import {
  fillsAnswerDistinctHoles,
  fillsOfKind,
} from "./damage-lifecycle-answers.ts";
import { withoutCurrentFrame } from "./without-current-frame.ts";
import { conditionApplicationPreventedByConditionImmunity } from "./spell-condition-effects-helpers.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import { battleCreatureStateWithKnockOutPreservedConditions } from "./creature-hit-point-state.ts";
import { maybeOpenInterruptWindow } from "./interrupt-execution.ts";
import {
  battleReducerRouteForCreatureFallsInterruptWindow,
  battleReducerRouteForFallingCreatureMitigationLanding,
} from "./interrupt-route-projection.ts";
import { currentInterruptFrame, snapshotBattle } from "./battle-snapshot.ts";
import {
  activeFallingCreatureMitigationDescentRateCapFeetPerRound,
  fallingCreatureMitigationLandingCleanupForCombatant,
} from "./spells-active-effects.ts";

export function openCreatureFallsInterruptWindow(input: {
  readonly state: BattleState;
  readonly fallingCreatureId: CombatantId;
  readonly reactionSpellTargetFacts: readonly BattleFallingCreatureMitigationTriggerFact[];
}): BattleResolutionResult {
  return openCreatureFallsInterruptWindowForSubject(input, {
    tag: "runtimeCommand",
    actorId: currentActorId(input.state),
    command: "creatureFalls",
    fallingCreatureId: input.fallingCreatureId,
  });
}

function openCreatureFallsInterruptWindowForSubject(
  input: Parameters<typeof openCreatureFallsInterruptWindow>[0],
  subject: Extract<
    BattleSubject,
    { readonly command: "creatureFalls" | "resolveGrantedFlightEnd" }
  >,
): BattleResolutionResult {
  const reactionWindow = maybeOpenInterruptWindow(
    input.state,
    {
      trigger: "creatureFalls",
      fallingCreatureId: input.fallingCreatureId,
      reactionSpellTargetFacts: input.reactionSpellTargetFacts,
      fallDamageReductionAmount: toDamageAmount(0),
      continuation: { kind: "resolved", subject },
    },
    undefined,
  );
  const result = reactionWindow ?? unansweredFall(input);
  const routeEvents = battleReducerRouteForCreatureFallsInterruptWindow(result);
  return routeEvents === undefined ? result : { ...result, routeEvents };
}

/** A fall that nobody has a Reaction to goes straight on to its landing. */
function unansweredFall(
  input: Parameters<typeof openCreatureFallsInterruptWindow>[0],
): BattleResolutionResult {
  const state = battleStateAwaitingFallLanding(
    input.state,
    input.fallingCreatureId,
    toDamageAmount(0),
  );
  return { tag: "resolved", state, snapshot: snapshotBattle(state) };
}

/**
 * The battle once the Reactions to a fall are over: the creature's landing is
 * asked next. A fall that a spell slows is not, because it can take rounds: the
 * table resolves that landing when the creature gets there.
 */
export function battleStateAwaitingFallLanding(
  state: BattleState,
  targetId: CombatantId,
  reductionAmount: DamageAmount,
): BattleState {
  const target = state.combatants.get(targetId);
  return target === undefined ||
    activeFallingCreatureMitigationDescentRateCapFeetPerRound(target) !== null
    ? state
    : {
        ...state,
        interruptStack: [
          ...state.interruptStack,
          { kind: "fallDamageLanding", targetId, reductionAmount },
        ],
      };
}

export type {
  FlyEndCanStopFallReason,
  FlySpeedGrantEndFallWitness,
} from "../battle-state-execution.ts";

export type FlySpeedGrantEndFallWitnessResult =
  | {
      readonly tag: "notAloft";
      readonly state: BattleState;
      readonly snapshot: BattleSnapshot;
      readonly targetId: CombatantId;
      readonly endedGrant: EndedFlySpeedGrantSource;
    }
  | {
      readonly tag: "canStopFall";
      readonly state: BattleState;
      readonly snapshot: BattleSnapshot;
      readonly targetId: CombatantId;
      readonly endedGrant: EndedFlySpeedGrantSource;
      readonly reason: FlyEndCanStopFallReason;
    }
  | {
      readonly tag: "falls";
      readonly state: BattleState;
      readonly snapshot: BattleSnapshot;
      readonly targetId: CombatantId;
      readonly endedGrant: EndedFlySpeedGrantSource;
      readonly reaction: BattleResolutionResult;
    }
  | {
      readonly tag: "invalid";
      readonly state: BattleState;
      readonly snapshot: BattleSnapshot;
      readonly reason:
        | "missingCombatant"
        | "cleanupFrameMissing"
        | "effectStillActive";
      readonly message: string;
    };

type ResolveGrantedFlightEndSubject = Extract<
  BattleSubject,
  { readonly command: "resolveGrantedFlightEnd" }
>;

export function grantedFlightEndDispositionHole(
  state: BattleState,
  frame: BattleFlySpeedGrantEndFallCleanupFrame,
): BattleGrantedFlightEndDispositionHole {
  const sourceKey =
    frame.endedGrant.kind === "ongoingFeature"
      ? frame.endedGrant.sourceKey
      : frame.endedGrant.effect.effectRef;
  const protocolId = `battle:granted-flight-end-disposition:${frame.targetId}:${sourceKey}`;
  return {
    kind: "grantedFlightEndDisposition",
    label: "What happens when the granted flight ends?",
    targetId: frame.targetId,
    holeId: holeId(protocolId),
    holeInstanceKey: holeInstanceKey(protocolId),
    ...fallingCreatureReactionRequestsField(state, frame.targetId),
  };
}

export function resolveGrantedFlightEndSubject(input: {
  readonly state: BattleState;
  readonly subject: ResolveGrantedFlightEndSubject;
  readonly frame: BattleFlySpeedGrantEndFallCleanupFrame;
  readonly fills: readonly BattleFill[];
}): BattleResolutionResult {
  const { state, subject, frame, fills } = input;
  if (!isCurrentFallResolutionSubject(state, subject, frame)) {
    return invalidResult(
      state,
      "staleSubject",
      "Resolve the current granted flight end.",
    );
  }
  const hole = grantedFlightEndDispositionHole(state, frame);
  const [fill] = fills;
  if (fill === undefined) return needsHolesResult(state, subject, [hole]);
  if (
    fills.length !== 1 ||
    fill.kind !== hole.kind ||
    fill.holeId !== hole.holeId
  ) {
    return invalidResult(
      state,
      "invalidFill",
      "Supply the current granted flight end disposition.",
    );
  }
  const result = resolveGrantedFlightEndFallForSubject(
    { state, targetId: subject.targetId, witness: fill.value },
    subject,
  );
  if (result.tag === "invalid")
    return invalidResult(state, "invalidFill", result.message);
  return result.tag === "falls"
    ? result.reaction
    : { tag: "resolved", state: result.state, snapshot: result.snapshot };
}

export function resolveFlySpeedGrantEndFallCleanup(input: {
  readonly state: BattleState;
  readonly targetId: CombatantId;
  readonly witness: FlySpeedGrantEndFallWitness;
}): FlySpeedGrantEndFallWitnessResult {
  return resolveGrantedFlightEndFallForSubject(input, {
    tag: "runtimeCommand",
    actorId: currentActorId(input.state),
    command: "creatureFalls",
    fallingCreatureId: input.targetId,
  });
}

function resolveGrantedFlightEndFallForSubject(
  input: Parameters<typeof resolveFlySpeedGrantEndFallCleanup>[0],
  subject: Parameters<typeof openCreatureFallsInterruptWindowForSubject>[1],
): FlySpeedGrantEndFallWitnessResult {
  const target = input.state.combatants.get(input.targetId);
  if (target === undefined) {
    return {
      tag: "invalid",
      state: input.state,
      snapshot: snapshotBattle(input.state),
      reason: "missingCombatant",
      message: "Granted-flight end-fall witness target is not in this battle.",
    };
  }
  const cleanupFrame = currentInterruptFrame(input.state);
  if (
    cleanupFrame?.kind !== "grantedFlightEndFallCleanup" ||
    cleanupFrame.targetId !== input.targetId
  ) {
    return {
      tag: "invalid",
      state: input.state,
      snapshot: snapshotBattle(input.state),
      reason: "cleanupFrameMissing",
      message:
        "Granted-flight end-fall witness requires its cleanup frame to be current.",
    };
  }
  /* v8 ignore start -- @preserve -- Malformed internal state: cleanup frames are emitted only after the ended Fly Speed grant has been removed, so a frame retaining that exact effect contradicts the cleanup transition. */
  if (flySpeedGrantSourceStillActive(target, cleanupFrame.endedGrant)) {
    return {
      tag: "invalid",
      state: input.state,
      snapshot: snapshotBattle(input.state),
      reason: "effectStillActive",
      message:
        "Granted-flight end-fall witness can only resolve after cleanup removed the ended grant.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const cleanedState = withoutCurrentFrame(input.state);
  if (input.witness.kind !== "cannotStopFall") {
    return resolveStoppedGrantEndFall(
      cleanedState,
      cleanupFrame,
      input.witness,
    );
  }
  const reaction = openCreatureFallsInterruptWindowForSubject(
    {
      state: cleanedState,
      fallingCreatureId: input.targetId,
      reactionSpellTargetFacts: input.witness.reactionSpellTargetFacts,
    },
    subject,
  );
  return {
    tag: "falls",
    state: reaction.tag === "invalid" ? cleanedState : reaction.state,
    snapshot: reaction.snapshot,
    targetId: input.targetId,
    endedGrant: cleanupFrame.endedGrant,
    reaction,
  };
}

function resolveStoppedGrantEndFall(
  cleanedState: BattleState,
  cleanupFrame: BattleFlySpeedGrantEndFallCleanupFrame,
  witness: Exclude<FlySpeedGrantEndFallWitness, { kind: "cannotStopFall" }>,
): FlySpeedGrantEndFallWitnessResult {
  if (witness.kind === "notAloft") {
    return {
      tag: "notAloft",
      state: cleanedState,
      snapshot: snapshotBattle(cleanedState),
      targetId: cleanupFrame.targetId,
      endedGrant: cleanupFrame.endedGrant,
    };
  }
  return {
    tag: "canStopFall",
    state: cleanedState,
    snapshot: snapshotBattle(cleanedState),
    targetId: cleanupFrame.targetId,
    endedGrant: cleanupFrame.endedGrant,
    reason: witness.reason,
  };
}

export function resolveFallingCreatureMitigationLanding(input: {
  readonly state: BattleState;
  readonly targetId: CombatantId;
}): BattleFallingCreatureMitigationLandingResult {
  const target = input.state.combatants.get(input.targetId);
  if (target === undefined) {
    return {
      tag: "invalid",
      state: input.state,
      snapshot: snapshotBattle(input.state),
      reason: "missingCombatant",
      message:
        "Falling-creature mitigation landing target is not in this battle.",
    };
  }
  return resolveFallingCreatureMitigationLandingForTarget(input.state, target);
}

function resolveFallingCreatureMitigationLandingForTarget(
  state: BattleState,
  target: BattleCreatureState,
): Exclude<
  BattleFallingCreatureMitigationLandingResult,
  { readonly tag: "invalid" }
> {
  const cleanup = fallingCreatureMitigationLandingCleanupForCombatant(target);
  if (cleanup.tag === "unmitigated") {
    return {
      tag: "unmitigated",
      state,
      snapshot: snapshotBattle(state),
      targetId: target.combatantId,
      fallDamagePrevented: false,
      fallingPronePrevented: false,
    };
  }
  const nextState = {
    ...state,
    combatants: new Map(state.combatants).set(
      target.combatantId,
      cleanup.combatant,
    ),
  };
  const result = {
    tag: "mitigated",
    state: nextState,
    snapshot: snapshotBattle(nextState),
    targetId: target.combatantId,
    fallDamagePrevented: true,
    fallingPronePrevented: true,
  } as const satisfies BattleFallingCreatureMitigationLandingResult;
  const routeEvents =
    battleReducerRouteForFallingCreatureMitigationLanding(result);
  return routeEvents === undefined ? result : { ...result, routeEvents };
}

export function fallDamageLandingHole(
  targetId: CombatantId,
): BattleFallDamageLandingHole {
  const protocolId = `battle:fall-damage-landing:${targetId}`;
  return {
    kind: "fallDamageLanding",
    label: "What was the fall damage before mitigation?",
    targetId,
    holeId: holeId(protocolId),
    holeInstanceKey: holeInstanceKey(protocolId),
  };
}

export function spellMitigatedFallLandingActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return [...state.combatants.values()]
    .filter(
      (target) =>
        activeFallingCreatureMitigationDescentRateCapFeetPerRound(target) !==
        null,
    )
    .map(({ combatantId: targetId }) => ({
      subject: {
        tag: "runtimeCommand",
        command: "resolveFallDamageLanding",
        actorId,
        targetId,
      },
      initialHoles: [],
    }));
}

/** RAW: .references/srd-5.2.1/rules-glossary.md:800, "to a maximum of 20d6". */
const GREATEST_FALL_DAMAGE = 20 * 6;

export function resolveFallDamageLandingSubject(input: {
  readonly state: BattleState;
  readonly subject: Extract<
    BattleSubject,
    { readonly command: "resolveFallDamageLanding" }
  >;
  readonly frame: BattleFallDamageLandingFrame | null;
  readonly fills: readonly BattleFill[];
}): BattleResolutionResult {
  const { state, subject, frame, fills } = input;
  if (!isCurrentFallResolutionSubject(state, subject, frame)) {
    return invalidResult(
      state,
      "staleSubject",
      "Resolve the current fall landing.",
    );
  }
  if (frame === null) {
    return resolveMitigatedFallLanding(state, subject.targetId, fills);
  }
  const hole = fallDamageLandingHole(frame.targetId);
  const [fill] = fillsOfKind(fills, hole.kind).filter(
    ({ holeId: answered }) => answered === hole.holeId,
  );
  if (fill === undefined)
    return fills.length === 0
      ? needsHolesResult(state, subject, [hole])
      : invalidResult(state, "invalidFill", "Supply the current fall damage.");
  if (Number(fill.value.amount) > GREATEST_FALL_DAMAGE)
    return invalidResult(
      state,
      "invalidFill",
      `A fall deals at most 20d6 damage, which is ${GREATEST_FALL_DAMAGE}.`,
    );
  return resolveFallDamage({ state, subject, frame, fills, landing: fill });
}

type FallDamageInput = {
  /** The battle with the landing's frame still current. */
  readonly state: BattleState;
  readonly subject: Extract<
    BattleSubject,
    { readonly command: "resolveFallDamageLanding" }
  >;
  readonly frame: BattleFallDamageLandingFrame;
  readonly fills: readonly BattleFill[];
  readonly landing: Extract<BattleFill, { readonly kind: "fallDamageLanding" }>;
};

type FallDamageTaken = DamageTaken & {
  readonly target: BattleCreatureState;
  /** The hole of the roll that reduced the damage, if one did. */
  readonly holeIds: readonly BattleHoleId[];
};

/**
 * The damage of a fall, which no creature deals.
 * RAW: .references/srd-5.2.1/rules-glossary.md, "Falling [Hazard]": "A creature
 * that falls takes 1d6 Bludgeoning damage at the end of the fall for every 10
 * feet it fell, to a maximum of 20d6. When the creature lands, it has the Prone
 * condition unless it avoids taking any damage from the fall."
 */
function resolveFallDamage(input: FallDamageInput): BattleResolutionResult {
  const { state, subject, fills, landing } = input;
  const target = state.combatants.get(subject.targetId);
  /* v8 ignore start -- @preserve -- the frame is only left for a creature in the battle, and goes when that creature does. */
  if (target === undefined)
    return invalidResult(
      state,
      "missingCombatant",
      "The creature that landed is not in this battle.",
    );
  /* v8 ignore stop -- @preserve */
  const taken = fallDamageTaken(input, target);
  if (taken.tag !== "ok") return taken.result;
  const applied = appliedDamage({
    state,
    damagedState: withoutCurrentFrame(state),
    subject,
    fills,
    target: taken.target,
    damageAmount: taken.damageAmount,
    damageTypes: taken.damageTypes,
    damageRollHoleId: landing.holeId,
  });
  if (applied.tag !== "ok") return applied.result;
  if (
    !fillsAnswerDistinctHoles(fills, [
      landing.holeId,
      ...taken.holeIds,
      ...applied.holeIds,
    ])
  )
    return unexpectedLandingFill(state);
  return landedResult(applied.state, target, taken.damageAmount);
}

/** The damage after Slow Fall, a die that reduces it, and what the creature resists. */
function fallDamageTaken(
  { state, subject, frame, fills, landing }: FallDamageInput,
  target: BattleCreatureState,
):
  | ({ readonly tag: "ok" } & FallDamageTaken)
  | { readonly tag: "result"; readonly result: BattleResolutionResult } {
  const damage = damageAmountByTypeEntriesToMap([
    {
      damageType: "bludgeoning",
      amount: Math.max(
        0,
        Number(landing.value.amount) - Number(frame.reductionAmount),
      ),
    },
  ]);
  const { roll: reductionRoll, result: reduced } =
    applySpellDamageReductionFromRolls(
      target,
      damage,
      fillsOfKind(fills, "rolledDice"),
    );
  if (reduced.tag === "needsHoles")
    return {
      tag: "result",
      result: needsHolesResult(state, subject, reduced.holes),
    };
  if (reduced.tag === "invalid")
    return {
      tag: "result",
      result: invalidResult(
        state,
        "invalidFill",
        damageRollAdjustmentRefusal(
          reduced,
          "Fills must answer the questions of the damage of the fall.",
        ),
      ),
    };
  return {
    tag: "ok",
    target: reduced.target,
    ...damageTakenByTarget(state, reduced.target, reduced.damageByType),
    holeIds: reductionRoll === undefined ? [] : [reductionRoll.holeId],
  };
}

/** The battle once the creature has landed, Prone if the fall hurt it. */
function landedResult(
  state: BattleState,
  fallen: BattleCreatureState,
  damageAmount: number,
): BattleResolutionResult {
  const targetId = fallen.combatantId;
  const fallingPronePrevented =
    damageAmount === 0 ||
    conditionApplicationPreventedByConditionImmunity(state, fallen, "prone");
  // A creature that disappears at 0 Hit Points, such as a familiar, is gone.
  const landed = state.combatants.get(targetId);
  const nextState =
    fallingPronePrevented || landed === undefined
      ? state
      : battleWithCreature(state, battleCreatureAfterFallingProne(landed));
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
    fallLanding: {
      targetId,
      effectiveFallDamage: toDamageAmount(damageAmount),
      fallingPronePrevented,
    },
  };
}

function unexpectedLandingFill(state: BattleState): BattleResolutionResult {
  return invalidResult(
    state,
    "invalidFill",
    "Fills must answer the questions of the damage of the fall.",
  );
}

function isCurrentFallResolutionSubject(
  state: BattleState,
  subject: { readonly actorId: CombatantId; readonly targetId: CombatantId },
  frame: { readonly targetId: CombatantId } | null,
): boolean {
  return (
    subject.actorId === currentActorId(state) &&
    (frame === null || subject.targetId === frame.targetId)
  );
}

function resolveMitigatedFallLanding(
  state: BattleState,
  targetId: CombatantId,
  fills: readonly BattleFill[],
): BattleResolutionResult {
  if (fills.length !== 0) {
    return invalidResult(
      state,
      "invalidFill",
      "This fall is already mitigated by a spell.",
    );
  }
  const landing = resolveFallingCreatureMitigationLanding({
    state,
    targetId,
  });
  if (landing.tag !== "mitigated") {
    return invalidResult(
      state,
      "staleSubject",
      "There is no current fall landing to resolve.",
    );
  }
  return {
    tag: "resolved",
    state: landing.state,
    snapshot: landing.snapshot,
    fallLanding: {
      targetId: landing.targetId,
      effectiveFallDamage: toDamageAmount(0),
      fallingPronePrevented: true,
    },
    ...(landing.routeEvents === undefined
      ? {}
      : { routeEvents: landing.routeEvents }),
  };
}

function battleCreatureAfterFallingProne(
  combatant: BattleCreatureState,
): BattleCreatureState {
  return battleCreatureStateWithKnockOutPreservedConditions(
    combatant,
    applyCondition(combatant.standaloneConditions, "prone"),
  );
}
