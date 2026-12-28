import { fallingCreatureReactionRequestsField } from "./falling-creature-reaction-requests.ts";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import type { BattleSubject } from "../battle-subjects.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { damageAmount as toDamageAmount } from "@dnd/shared/types";
import type {
  BattleActDiscoveryCandidate,
  BattleCreatureState,
  BattleFill,
  BattleFlySpeedGrantEndFallCleanupFrame,
  BattleGrantedFlightEndDispositionHole,
  FlyEndCanStopFallReason,
  FlySpeedGrantEndFallWitness,
  BattleFallingCreatureMitigationTriggerFact,
  BattleFallingCreatureMitigationLandingResult,
  BattleFallDamageLandingResult,
  BattleFallDamageLandingHole,
  BattleFallDamageLandingMitigationFrame,
  BattleRawFallDamage,
  BattleResolutionResult,
  BattleSnapshot,
  BattleState,
  EndedFlySpeedGrantSource,
} from "../battle-state-execution.ts";
import { flySpeedGrantSourceStillActive } from "./granted-flight-end-fall-cleanup.ts";
import type { CombatantId } from "../identity.ts";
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
      landingMitigations: [],
      continuation: { kind: "resolved", subject },
    },
    undefined,
  );
  const result = reactionWindow ?? {
    tag: "resolved" as const,
    state: input.state,
    snapshot: snapshotBattle(input.state),
  };
  const routeEvents = battleReducerRouteForCreatureFallsInterruptWindow(result);
  return routeEvents === undefined ? result : { ...result, routeEvents };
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
  const cleanedState = battleStateWithoutInterruptStackFrame(
    input.state,
    input.state.interruptStack.length - 1,
  );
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
  frame: BattleFallDamageLandingMitigationFrame,
): BattleFallDamageLandingHole {
  const protocolId = `battle:fall-damage-landing:${frame.targetId}`;
  return {
    kind: "fallDamageLanding",
    label: "What was the fall damage before mitigation?",
    targetId: frame.targetId,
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

export function resolveFallDamageLandingSubject(input: {
  readonly state: BattleState;
  readonly subject: Extract<
    BattleSubject,
    { readonly command: "resolveFallDamageLanding" }
  >;
  readonly frame: BattleFallDamageLandingMitigationFrame | null;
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
  const hole = fallDamageLandingHole(frame);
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
      "Supply the current fall damage.",
    );
  }
  const landing = resolveFallDamageLanding({
    state,
    targetId: subject.targetId,
    fallDamage: fill.value,
  });
  if (landing.tag === "invalid")
    return invalidResult(state, "invalidFill", landing.message);
  return {
    tag: "resolved",
    state: landing.state,
    snapshot: landing.snapshot,
    fallLanding: {
      targetId: landing.targetId,
      effectiveFallDamage: landing.effectiveFallDamage,
      fallingPronePrevented: landing.fallingPronePrevented,
    },
  };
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

export function resolveFallDamageLanding(input: {
  readonly state: BattleState;
  readonly targetId: CombatantId;
  readonly fallDamage: BattleRawFallDamage;
}): BattleFallDamageLandingResult {
  const target = input.state.combatants.get(input.targetId);
  if (target === undefined) {
    return {
      tag: "invalid",
      state: input.state,
      snapshot: snapshotBattle(input.state),
      reason: "missingCombatant",
      message: "Fall damage landing target is not in this battle.",
    };
  }
  const mitigationLanding = resolveFallingCreatureMitigationLandingForTarget(
    input.state,
    target,
  );
  const mitigationFrameIndex = fallDamageLandingMitigationFrameIndex(
    mitigationLanding.state,
    input.targetId,
  );
  const mitigationFrame =
    mitigationFrameIndex === null
      ? null
      : mitigationLanding.state.interruptStack[mitigationFrameIndex];
  const fallDamageReductionAmount =
    mitigationFrame?.kind === "fallDamageLandingMitigation"
      ? Number(mitigationFrame.reductionAmount)
      : 0;
  const effectiveFallDamageNumber = mitigationLanding.fallDamagePrevented
    ? 0
    : Math.max(0, Number(input.fallDamage.amount) - fallDamageReductionAmount);
  const withoutMitigationFrame =
    mitigationFrameIndex === null
      ? mitigationLanding.state
      : battleStateWithoutInterruptStackFrame(
          mitigationLanding.state,
          mitigationFrameIndex,
        );
  const landedTarget = withoutMitigationFrame.combatants.get(input.targetId);
  const afterFallingProne =
    landedTarget === undefined || effectiveFallDamageNumber === 0
      ? withoutMitigationFrame
      : {
          ...withoutMitigationFrame,
          combatants: new Map(withoutMitigationFrame.combatants).set(
            input.targetId,
            battleCreatureAfterFallingProne(landedTarget),
          ),
        };
  const effectiveFallDamage = toDamageAmount(effectiveFallDamageNumber);
  return {
    tag: "landed",
    state: afterFallingProne,
    snapshot: snapshotBattle(afterFallingProne),
    targetId: input.targetId,
    incomingFallDamage: input.fallDamage.amount,
    effectiveFallDamage,
    fallDamagePrevented: effectiveFallDamage === 0,
    fallingPronePrevented: effectiveFallDamage === 0,
    fallDamageReductionAmount: toDamageAmount(fallDamageReductionAmount),
    fallingCreatureMitigated: mitigationLanding.tag === "mitigated",
  };
}

function fallDamageLandingMitigationFrameIndex(
  state: BattleState,
  targetId: CombatantId,
): number | null {
  for (let index = state.interruptStack.length - 1; index >= 0; index -= 1) {
    const frame = state.interruptStack[index];
    if (
      frame?.kind === "fallDamageLandingMitigation" &&
      frame.targetId === targetId
    ) {
      return index;
    }
  }
  return null;
}

function battleStateWithoutInterruptStackFrame(
  state: BattleState,
  frameIndex: number,
): BattleState {
  return {
    ...state,
    interruptStack: [
      ...state.interruptStack.slice(0, frameIndex),
      ...state.interruptStack.slice(frameIndex + 1),
    ],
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
