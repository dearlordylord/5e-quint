// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CREATURE_SUMMONING
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-creature-summoning
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay SPELLS-L2-FIND-STEED find_steed
// UNIT-IDENTITY-REPLAY: SPELLS-L2-FIND-STEED find_steed doSummonSteed doReplaceSteed doDropSteed doKillCaster doSummonPastRangeRejected
import { movementFeet } from "@dnd/shared/types";

import { mbtSpecPath } from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  castSteed,
  order,
  secondSteedId,
  steedBattle,
  steedId,
  turnEnded,
  withSteed,
} from "./find-steed.test-support.ts";
import type { BattleRuntimeSession, CombatantId } from "./index.ts";
import { withKilledCreature } from "./revivify.test-support.ts";
import { defineSelectedIdentityReplayAndQntReplay } from "./selected-identity-witness.test-support.ts";
import { spellCasterId } from "./unit-profile-admission-catalog.test-support.ts";

type FindSteedLastResult =
  | "init"
  | "steedSummoned"
  | "steedReplaced"
  | "steedDropped"
  | "casterKilled"
  | "pastRangeRejected";
type FindSteedProjection = {
  readonly creatures: number;
  /** Where the steed stands in the Initiative order, or -1 without one. */
  readonly steedTurn: number;
  readonly lastResult: FindSteedLastResult;
  readonly lastInvalidReason: string;
};

defineSelectedIdentityReplayAndQntReplay({
  describeLabel: "Find Steed selected identity replay",
  taskId: "SPELLS-L2-FIND-STEED",
  specFile: mbtSpecPath(
    import.meta.dirname,
    "battle-runtime-find-steed.mbt.qnt",
  ),
  quintStateField: "qState",
  quintStateFieldPrefix: "q",
  witnessProtocolField: "protocol",
  quintFieldNames: { lastResult: "qScenarioOutcome" },
  quintVariantFieldTags: {
    lastResult: {
      Init: "init",
      SteedSummoned: "steedSummoned",
      SteedReplaced: "steedReplaced",
      SteedDropped: "steedDropped",
      CasterKilled: "casterKilled",
      PastRangeRejected: "pastRangeRejected",
    },
  },
  witnessInvalidScenarioReasons: { pastRangeRejected: "invalidFill" },
  projectionSchema: {
    creatures: "int",
    steedTurn: "int",
    lastResult: "variant",
    lastInvalidReason: "str",
  },
  initialProjection: {
    creatures: 2,
    steedTurn: -1,
    lastResult: "init",
    lastInvalidReason: "",
  },
  units: [
    {
      unitId: "find_steed",
      procedures: [
        {
          actionName: "doSummonSteed",
          discover: () => projected(withSteed(), "steedSummoned"),
        },
        {
          actionName: "doReplaceSteed",
          discover: () =>
            projected(
              withSteed(turnEnded(turnEnded(turnEnded(withSteed()))), {
                combatantId: secondSteedId,
              }),
              "steedReplaced",
              secondSteedId,
            ),
        },
        {
          actionName: "doDropSteed",
          discover: () => projected(afterDeathOf(steedId), "steedDropped"),
        },
        {
          actionName: "doKillCaster",
          // The dead caster stays in the battle.
          discover: () =>
            projected(afterDeathOf(spellCasterId), "casterKilled"),
        },
        {
          actionName: "doSummonPastRangeRejected",
          discover: castPastRange,
        },
      ],
    },
  ],
});

/** A creature dies on the turn after the steed's, which then ends. */
function afterDeathOf(creatureId: CombatantId): BattleRuntimeSession {
  const targetsTurn = turnEnded(turnEnded(withSteed()));
  return turnEnded(withKilledCreature(targetsTurn, creatureId));
}

function castPastRange(): FindSteedProjection {
  const session = steedBattle();
  const cast = castSteed(session, { distanceFeet: movementFeet(35) });
  if (cast.tag !== "invalid")
    throw new Error("Expected the space past the range to be refused.");
  return {
    ...projected(session, "pastRangeRejected"),
    lastInvalidReason: cast.resolution.reason,
  };
}

function projected(
  session: BattleRuntimeSession,
  lastResult: FindSteedLastResult,
  id: CombatantId = steedId,
): FindSteedProjection {
  const turnOrder = order(session);
  return {
    creatures: turnOrder.length,
    steedTurn: turnOrder.indexOf(id),
    lastResult,
    lastInvalidReason: "",
  };
}
