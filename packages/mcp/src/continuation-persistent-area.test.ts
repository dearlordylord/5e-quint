import assert from "node:assert/strict";
import { describe, expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "../../battle-runtime/src/battle-runtime-session.test-support.ts";
import { POINT_IN_PLAIN_VIEW } from "../../battle-runtime/src/call-lightning.test-support.ts";
import { battleAreaId } from "../../battle-runtime/src/identity.ts";
import {
  requireHole,
  resolveBattleSubject,
  spellAct,
  spellBattle,
  spellRecord,
} from "../../battle-runtime/src/unit-profile-admission.test-support.ts";
import {
  reopenedWithEffects,
  requireSuccess,
} from "./continuation-saved-effect.test-support.ts";

describe("a saved Guardian of Faith", () => {
  const opening = spellBattle({
    preparedSpells: [spellRecord("guardian_of_faith")],
    spellSlots: [{ spellLevel: 4, count: 1 }],
  });
  const { subject, initialHoles } = spellAct({
    session: opening,
    spellId: "guardian_of_faith",
    slotLevel: 4,
  });
  const cast = resolveBattleSubject({
    state: opening.state,
    subject,
    fills: [
      {
        kind: "spellAreaChoice",
        holeId: requireHole(initialHoles, "spellAreaChoice").holeId,
        value: {
          kind: "unoccupiedSpaceOriginEmanationArea",
          areaId: battleAreaId("saved-guardian"),
          casterSightFacts: POINT_IN_PLAIN_VIEW,
        },
      },
    ],
  });
  assert(cast.tag === "resolved");
  const session = battleRuntimeSessionForTest({
    ...opening,
    state: cast.state,
  });

  const reopened = (damageDealt: number) =>
    reopenedWithEffects(session, (effect) =>
      "damageDealt" in effect ? { ...effect, damageDealt } : effect,
    );

  test.each([0, 20, 59])("reopens with %d damage dealt", (damageDealt) => {
    expect(requireSuccess(reopened(damageDealt)).battle.tag).toBe(
      "activeBattle",
    );
  });

  test.each([-40, 0.5])("is refused with %d damage dealt", (damageDealt) => {
    expect(reopened(damageDealt)).toMatchObject({
      _tag: "Failure",
      failure: expect.stringContaining("damageDealt"),
    });
  });
});
