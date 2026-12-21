// Shared helpers for the Call Lightning tests: the bolts' area save fills,
// the turns between bolts and the caster's granted bolt action.
import { requireResolved } from "./battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleState,
} from "./battle-state-execution.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import type { CombatantId } from "./index.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  discoverBattleActCandidates,
  endTurn,
} from "./unit-profile-admission.test-support.ts";

export type CallLightningSaveOutcome = {
  readonly targetId: CombatantId;
  readonly succeeded: boolean;
  readonly withoutRoll: true;
};

export const CALL_LIGHTNING_TARGET_FAILS: readonly CallLightningSaveOutcome[] =
  [{ targetId: spellTargetId, succeeded: false, withoutRoll: true }];

/** A bolt's Dexterity saves, for the creatures within 5 feet of its point. */
export function callLightningSaveFill(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  outcomes: readonly CallLightningSaveOutcome[],
): BattleFill {
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    value: {
      area: {
        originAnchorId: spellCasterId,
        affectedTargetIds: outcomes.map((outcome) => outcome.targetId),
      },
      outcomes,
    },
  };
}

function endedTurn(state: BattleState): BattleState {
  return requireResolved(endTurn({ state, actorId: currentActorId(state) }))
    .state;
}

/** Ends turns until the caster is next to act again. */
export function callLightningCasterTurnAfter(state: BattleState): BattleState {
  let next = endedTurn(state);
  while (currentActorId(next) !== spellCasterId) next = endedTurn(next);
  return next;
}

/** The caster's granted Magic action that calls another bolt, if offered. */
export function callLightningBoltAct(state: BattleState) {
  return discoverBattleActCandidates(state).find(
    (candidate) =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === "grantedAreaSaveDamageAction" &&
      candidate.subject.actorId === spellCasterId,
  );
}
