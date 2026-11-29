// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.ongoing-feature-fly-speed-grant
import type {
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import {
  battleStateWithFlySpeedGrantEndFallCleanupFrames,
  battleStateWithGrantedFlightEndFallCleanupBelowOpenFrames,
  grantedFlightEndFallCleanupFramesForEndedOngoingFeatures,
} from "./granted-flight-end-fall-cleanup.ts";
import { needsHolesResultCommitsState } from "./needs-holes-result.ts";

/**
 * Asks, for each Fly-granting ongoing feature the resolution ended, whether its
 * creature falls. This covers every result whose state the session commits: a
 * resolved result, and a `needsHoles` result that is a checkpoint. A nested
 * resolution has already asked for the features it ended, so those are not
 * asked again. On a resolved result the frames go on top, as a Fly spell's
 * end does, so the fall is asked next. A checkpoint's frontier comes from its
 * current frame, so there the frames go below the open frames and the fall is
 * asked once they close.
 */
export function withEndedOngoingFeatureFlightFallCleanup(
  prior: BattleState,
  result: BattleResolutionResult,
): BattleResolutionResult {
  const committed =
    result.tag === "resolved" ||
    (result.tag === "needsHoles" &&
      needsHolesResultCommitsState(prior, result));
  if (!committed) return result;
  const frames = grantedFlightEndFallCleanupFramesForEndedOngoingFeatures(
    prior,
    result.state,
  );
  if (frames.length === 0) return result;
  const state =
    result.tag === "resolved"
      ? battleStateWithFlySpeedGrantEndFallCleanupFrames(result.state, frames)
      : battleStateWithGrantedFlightEndFallCleanupBelowOpenFrames(
          result.state,
          frames,
        );
  return { ...result, state, snapshot: snapshotBattle(state) };
}
