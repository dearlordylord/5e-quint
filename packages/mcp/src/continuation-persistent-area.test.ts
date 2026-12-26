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
  spellCasterId,
} from "../../battle-runtime/src/unit-profile-admission.test-support.ts";
import {
  discoverBattleActs,
  settleBattleRuntimeTransaction,
  restoreBattleRuntimeContinuation,
} from "@dnd/battle-runtime";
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

test.each([
  ["web", 2, "pointOriginCubeArea"],
  ["sleet_storm", 3, "anchoredPointOriginCylinderArea"],
  ["stinking_cloud", 3, "anchoredPointOriginSphereArea"],
] as const)(
  "saved %s retains the area creation turn before and after turn advance",
  (spellId, spellLevel, kind) => {
    const opening = spellBattle({
      preparedSpells: [spellRecord(spellId)],
      spellSlots: [{ spellLevel, count: 1 }],
    });
    const { subject, initialHoles } = spellAct({ session: opening, spellId });
    const cast = resolveBattleSubject({
      state: opening.state,
      subject,
      fills: [
        {
          kind: "spellAreaChoice",
          holeId: requireHole(initialHoles, "spellAreaChoice").holeId,
          value: {
            kind,
            areaId: battleAreaId("saved-turn-area"),
            originAnchor: { kind: "tableSelectedPoint" },
          },
        },
      ],
    });
    assert(cast.tag === "resolved");
    const standing = battleRuntimeSessionForTest({
      ...opening,
      state: cast.state,
    });
    const next = settleBattleRuntimeTransaction({
      session: standing,
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject: {
          tag: "runtimeCommand",
          command: "endTurn",
          actorId: spellCasterId,
        },
        fills: [],
      },
    });
    assert(next.tag === "settled");
    for (const [session, starts] of [
      [standing, 0],
      [next.session, 1],
    ] as const) {
      const saved = requireSuccess(
        reopenedWithEffects(session, (effect) => effect),
      );
      assert(saved.battle.tag === "activeBattle");
      const restored = requireSuccess(
        restoreBattleRuntimeContinuation(saved.battle.battle),
      ).session;
      expect(
        discoverBattleActs(restored).filter(
          ({ subject }) =>
            subject.tag === "runtimeCommand" &&
            (subject.command === "persistentAreaSaveConditionEscapeSave"
              ? subject.trigger === "startsTurnInArea"
              : subject.command === "persistentAreaSaveCompositeSave" &&
                subject.areaMembershipTrigger.kind === "turnStartInArea"),
        ),
      ).toHaveLength(starts);
      expect(
        reopenedWithEffects(session, (effect) => {
          if (
            effect.kind !== "persistentAreaSaveConditionEscape" &&
            effect.kind !== "persistentAreaSaveComposite"
          )
            return effect;
          const { castOn: _castOn, ...missingAnchor } = effect;
          return missingAnchor;
        }),
      ).toMatchObject({
        _tag: "Failure",
        failure: expect.stringContaining("castOn"),
      });
    }
  },
);
