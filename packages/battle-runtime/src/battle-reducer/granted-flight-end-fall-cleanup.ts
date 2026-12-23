// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.ongoing-feature-fly-speed-grant
import * as Match from "effect/Match";
import type {
  BattleActiveEffect,
  BattleCreatureState,
  BattleFlySpeedGrantEndFallCleanupFrame,
  BattleState,
  EndedFlySpeedGrant,
  EndedFlySpeedGrantSource,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { ongoingFeatureProfileForSourceKey } from "./creature-state-queries.ts";

export type FlySpeedGrantEndFallCleanupFramesResult<T> = {
  readonly value: T;
  readonly grantedFlightEndFallCleanupFrames: readonly BattleFlySpeedGrantEndFallCleanupFrame[];
};

export function grantedFlightEndFallCleanupFramesForExpiredEffects(
  targetId: CombatantId,
  expiring: readonly BattleActiveEffect[],
): readonly BattleFlySpeedGrantEndFallCleanupFrame[] {
  return expiring.filter(isEndedFlySpeedGrant).map((effect) => ({
    kind: "grantedFlightEndFallCleanup" as const,
    targetId,
    endedGrant: { kind: "activeEffect" as const, effect },
  }));
}

/**
 * The fall cleanup frames for effects whose time ran out. A target that still
 * has a Fly Speed from another effect, such as a second Potion of Flying, stays
 * aloft, so nothing is asked.
 */
export function grantedFlightEndFallCleanupFramesForLapsedEffects(
  targetId: CombatantId,
  lapsed: readonly BattleActiveEffect[],
  remaining: readonly BattleActiveEffect[],
): readonly BattleFlySpeedGrantEndFallCleanupFrame[] {
  return remaining.some(isEndedFlySpeedGrant)
    ? []
    : grantedFlightEndFallCleanupFramesForExpiredEffects(targetId, lapsed);
}

export function battleStateWithFlySpeedGrantEndFallCleanupFrames(
  state: BattleState,
  frames: readonly BattleFlySpeedGrantEndFallCleanupFrame[],
): BattleState {
  return frames.length === 0
    ? state
    : { ...state, interruptStack: [...state.interruptStack, ...frames] };
}

/**
 * Adds fall cleanup frames below the interrupt frames already open, so an open
 * window or continuation stays the current frame and the fall is asked once
 * it closes.
 */
export function battleStateWithGrantedFlightEndFallCleanupBelowOpenFrames(
  state: BattleState,
  frames: readonly BattleFlySpeedGrantEndFallCleanupFrame[],
): BattleState {
  return frames.length === 0
    ? state
    : { ...state, interruptStack: [...frames, ...state.interruptStack] };
}

export function isEndedFlySpeedGrant(
  effect: BattleActiveEffect,
): effect is EndedFlySpeedGrant {
  return effect.kind === "specialSpeedGrant" && effect.speedKind === "fly";
}

/** Whether an ended Fly Speed grant came from an active effect. */
export function isEndedFlySpeedGrantEffectSource(
  grant: EndedFlySpeedGrantSource,
): grant is Extract<
  EndedFlySpeedGrantSource,
  { readonly kind: "activeEffect" }
> {
  return grant.kind === "activeEffect";
}

/** Whether the source of an ended Fly Speed grant is still active on `target`. */
export function flySpeedGrantSourceStillActive(
  target: BattleCreatureState,
  grant: EndedFlySpeedGrantSource,
): boolean {
  return Match.value(grant).pipe(
    Match.when({ kind: "activeEffect" }, ({ effect }) =>
      target.activeEffects.includes(effect),
    ),
    Match.when({ kind: "ongoingFeature" }, ({ sourceKey }) =>
      target.activeOngoingFeatureOccurrences.has(sourceKey),
    ),
    Match.exhaustive,
  );
}

/**
 * The fall cleanup frames for the Fly-granting ongoing features (Draconic
 * Flight) that a resolution ended, however they ended: dismissed, expired, or
 * ended early by a condition. A feature ends when it is in `prior` and is no
 * longer in `next`; a combatant that left the battle has nothing aloft. A
 * feature whose cleanup `next` already holds (a nested resolution ended it) is
 * not asked again.
 */
export function grantedFlightEndFallCleanupFramesForEndedOngoingFeatures(
  prior: BattleState,
  next: BattleState,
): readonly BattleFlySpeedGrantEndFallCleanupFrame[] {
  return [...next.combatants].flatMap(([targetId, after]) =>
    [
      ...(prior.combatants
        .get(targetId)
        ?.activeOngoingFeatureOccurrences.keys() ?? []),
    ]
      .filter(
        (sourceKey) => !after.activeOngoingFeatureOccurrences.has(sourceKey),
      )
      .filter((sourceKey) =>
        (
          ongoingFeatureProfileForSourceKey(after, sourceKey)?.speedGrants ?? []
        ).some((grant) => grant.speedKind === "fly"),
      )
      .filter(
        (sourceKey) =>
          !next.interruptStack.some(
            (frame) =>
              frame.kind === "grantedFlightEndFallCleanup" &&
              frame.targetId === targetId &&
              frame.endedGrant.kind === "ongoingFeature" &&
              frame.endedGrant.sourceKey === sourceKey,
          ),
      )
      .map((sourceKey) => ({
        kind: "grantedFlightEndFallCleanup" as const,
        targetId,
        endedGrant: { kind: "ongoingFeature" as const, sourceKey },
      })),
  );
}
