// A battle with a real-catalog Barbarian whose Rage gives "Advantage on Strength
// checks and Strength saving throws" (SRD 5.2.1 classes.md, "Rage").
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  battleId,
  characterSeed,
  endTurn,
  fighterId,
  goblinId,
  grappleOutcomeFill,
  requireCharacterUnitProcedureRefForTest,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  spellRecord,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
  unitLibrary,
  wizardId,
  wizardSpellcasting,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
} from "./battle-runtime.test-support.ts";
import type { CombatantId } from "./identity.ts";

export const barbarianId = fighterId;

/** A Barbarian (20), a caster (15) and a Goblin (10). */
export function rageBattle(
  spellId: "entangle" | "gust_of_wind" = "entangle",
  conditions: readonly "poisoned"[] = [],
): BattleRuntimeSession {
  return startBattleSessionRight({
    battleId: battleId(`battle-rage-strength-advantage-${spellId}`),
    combatants: [
      characterSeed({
        combatantId: barbarianId,
        displayName: "Barbarian",
        initiative: 20,
        classLevels: [{ className: "barbarian", level: 1 }],
        resources: [{ unit: unitLibrary.requireUnit("barbarian_rage") }],
        conditions,
      }),
      characterSeed({
        combatantId: wizardId,
        displayName: "Caster",
        initiative: 15,
        attack: null,
        spellcasting: wizardSpellcasting({
          cantrips: [],
          preparedSpells: [spellRecord(spellId)],
          spellSlots: [
            { spellLevel: 1, count: 2 },
            { spellLevel: 2, count: 1 },
          ],
        }),
      }),
      statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
    ],
  });
}

/** The session's context with another state of its battle. */
export function at(
  session: BattleRuntimeSession,
  state: BattleState,
): BattleRuntimeSession {
  return battleRuntimeSessionForTest({ context: session.context, state });
}

export function endTurns(
  session: BattleRuntimeSession,
  ...actorIds: readonly CombatantId[]
): BattleRuntimeSession {
  return actorIds.reduce(
    (current, actorId) =>
      at(
        current,
        requireResolved(endTurn({ state: current.state, actorId })).state,
      ),
    session,
  );
}

/** The Barbarian after its Bonus Action to enter Rage. */
export function raging(session: BattleRuntimeSession): BattleRuntimeSession {
  return at(
    session,
    requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: {
          tag: "unitFeature",
          actorId: barbarianId,
          procedureRef: requireCharacterUnitProcedureRefForTest(
            session,
            barbarianId,
            "barbarian_rage",
          ),
        },
        fills: [],
      }),
    ).state,
  );
}

export const grapple: BattleSubject = {
  tag: "action",
  actorId: goblinId,
  action: "grapple",
};

/** The Goblin's Grapple of the Barbarian, up to the save. */
export function grappleSave(session: BattleRuntimeSession) {
  const target = targetFill(
    requireHole(
      resolveBattleSubject({
        state: session.state,
        subject: grapple,
        fills: [],
      }),
      "targetChoice",
    ),
    barbarianId,
    [
      {
        kind: "grappleTargetWithinReach",
        grapplerId: goblinId,
        targetId: barbarianId,
      },
    ],
  );
  const hole = requireHole(
    resolveBattleSubject({
      state: session.state,
      subject: grapple,
      fills: [target],
    }),
    "grappleOutcome",
  );
  if (hole.mode !== "grappleSave") throw new Error("Expected the save.");
  return { target, hole };
}

/** The Barbarian's turn after the Goblin's Grapple took hold. */
export function grappled(session: BattleRuntimeSession): BattleRuntimeSession {
  const { target, hole } = grappleSave(session);
  return endTurns(
    at(
      session,
      requireResolved(
        resolveBattleSubject({
          state: session.state,
          subject: grapple,
          fills: [target, grappleOutcomeFill(hole, false)],
        }),
      ).state,
    ),
    goblinId,
  );
}
