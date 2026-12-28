import { describe, expect, test } from "vitest";
import {
  atNextTurnOf,
  beastId,
  fiendId,
  onlyWard,
  readyToComplete,
  reportInside,
  settled,
  wardBattle,
  wardFill,
  withState,
  withWard,
} from "./creature-type-warded-area.test-support.ts";
import {
  creatureTypeWardedAreaProtectsTarget,
  creatureTypeWardedAreasBarring,
} from "./battle-reducer/creature-type-warded-area.ts";
import { snapshotBattle } from "./battle-reducer/battle-snapshot.ts";
import { enclosingBarrierSubjectIssue } from "./battle-reducer/enclosing-barrier-acts.ts";
import { battleWithoutEnclosingBarrier } from "./battle-reducer/enclosing-barrier-end.ts";
import { withEnclosingBarrier } from "./resilient-sphere.test-support.ts";
import {
  resolveBattleSubject,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission.test-support.ts";

const DIRECTIONS = ["keepsOut", "keepsIn"] as const;

describe.each(DIRECTIONS)(
  "a %s ward and a spell-blocking Sphere",
  (direction) => {
    const insideIds = direction === "keepsOut" ? [spellTargetId] : [fiendId];
    const warded = () => withWard(wardBattle(), { direction, insideIds });

    test.each([fiendId, spellTargetId])(
      "cannot hamper or protect enclosed creature %s, and resumes after release",
      (enclosedId) => {
        const session = warded();
        const beforeWard = onlyWard(session.state);
        expect(
          creatureTypeWardedAreaProtectsTarget(
            session.state,
            fiendId,
            spellTargetId,
          ),
        ).toBe(true);
        const enclosed = withEnclosingBarrier(session.state, enclosedId);
        expect(
          creatureTypeWardedAreaProtectsTarget(
            enclosed,
            fiendId,
            spellTargetId,
          ),
        ).toBe(false);
        expect(creatureTypeWardedAreasBarring(enclosed, fiendId).length).toBe(
          enclosedId === fiendId ? 0 : 1,
        );
        expect(onlyWard(enclosed)).toEqual(beforeWard);
        const released = battleWithoutEnclosingBarrier(enclosed, enclosedId);
        expect(
          creatureTypeWardedAreaProtectsTarget(
            released,
            fiendId,
            spellTargetId,
          ),
        ).toBe(true);
        expect(creatureTypeWardedAreasBarring(released, fiendId)).toEqual([
          beforeWard,
        ]);
      },
    );

    test("accepts physical occupancy while enclosed and uses the latest report after release", () => {
      const session = warded();
      const enclosed = withState(
        session,
        withEnclosingBarrier(session.state, spellTargetId),
      );
      expect(reportInside(enclosed, [spellTargetId, spellTargetId]).tag).toBe(
        "invalid",
      );
      const reportedInside = settled(reportInside(enclosed, [spellTargetId]));
      expect(onlyWard(reportedInside.state).insideIds).toEqual([spellTargetId]);
      const reportedOutside = settled(reportInside(reportedInside, []));
      expect(onlyWard(reportedOutside.state).insideIds).toEqual([]);
      const released = battleWithoutEnclosingBarrier(
        reportedOutside.state,
        spellTargetId,
      );
      expect(onlyWard(released).insideIds).toEqual([]);
      expect(
        creatureTypeWardedAreaProtectsTarget(released, fiendId, spellTargetId),
      ).toBe(false);
    });

    test("enclosing the old ward's caster leaves two outside creatures affected", () => {
      const session = warded();
      const enclosed = withEnclosingBarrier(session.state, spellCasterId);
      expect(
        creatureTypeWardedAreaProtectsTarget(enclosed, fiendId, spellTargetId),
      ).toBe(true);
      expect(creatureTypeWardedAreasBarring(enclosed, fiendId)).toHaveLength(1);
      expect(onlyWard(enclosed)).toEqual(onlyWard(session.state));
    });

    test("classifies the report and crossing save, refusing the enclosed crossing without payment", () => {
      const session = atNextTurnOf(warded(), fiendId);
      const ward = onlyWard(session.state);
      const subject = {
        tag: "runtimeCommand",
        actorId: fiendId,
        command: "creatureTypeWardedAreaCrossingSave",
        effectRef: ward.effectRef,
      } as const;
      expect(enclosingBarrierSubjectIssue(session.state, subject)).toBeNull();
      expect(
        resolveBattleSubject({ state: session.state, subject, fills: [] }).tag,
      ).toBe("needsHoles");
      const enclosed = withEnclosingBarrier(session.state, fiendId);
      expect(enclosingBarrierSubjectIssue(enclosed, subject)).not.toBeNull();
      const before = snapshotBattle(enclosed);
      const refused = resolveBattleSubject({
        state: enclosed,
        subject,
        fills: [],
      });
      expect(refused.tag).toBe("invalid");
      expect(refused.snapshot).toEqual(before);
      expect(snapshotBattle(enclosed)).toEqual(before);
      expect(
        reportInside(withState(session, enclosed), [fiendId, beastId]).tag,
      ).toBe("resolved");
    });

    test("does not let an enclosed caster complete a new exterior Cylinder", () => {
      const ready = readyToComplete(wardBattle());
      const { subject, fill } = wardFill(ready, { direction, insideIds });
      const enclosed = withEnclosingBarrier(ready.state, spellCasterId);
      const before = snapshotBattle(enclosed);
      const refused = resolveBattleSubject({
        state: enclosed,
        subject,
        fills: [fill],
      });
      expect(refused.tag).toBe("invalid");
      expect(refused.snapshot).toEqual(before);
      expect(snapshotBattle(enclosed)).toEqual(before);
    });
  },
);
