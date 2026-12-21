import { Result } from "effect";
import { expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  settleBattleRuntimeTransaction,
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
} from "./battle-runtime-transaction.ts";
import { spellAct } from "./unit-profile-admission-spell-fill.test-support.ts";
import { damageRollFillWithGroups } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  answerHole,
  riderBattle,
  withElementals,
  FIRE_BOLT_ID,
  offeredModifiers,
  withModifiers,
  castingsUsed,
  hpOf,
  fireBoltHit,
  turnOf,
  elementalsRefOf,
} from "./spell-attack-rider-modifier.test-support.ts";
import { spellCasterId } from "./unit-profile-admission-catalog.test-support.ts";
test("restoring pending rider damage spends its original casting once", () => {
  const initial = riderBattle();
  const state = withElementals(initial);
  const session = battleRuntimeSessionForTest({ ...initial, state });
  const { subject } = spellAct({ session, spellId: FIRE_BOLT_ID });
  let pending = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: { kind: "ordinarySubject", subject, fills: [] },
  });
  for (let step = 0; step < 8; step += 1) {
    if (
      pending.resolution.tag !== "needsHoles" ||
      pending.transaction === null ||
      pending.resolution.envelope.frontier.kind !== "holes"
    )
      throw new Error("Expected pending spell input");
    const hole = pending.resolution.envelope.frontier.holes[0];
    if (hole === undefined) throw new Error("Expected hole");
    if (hole.kind === "rolledDice") {
      const options = offeredModifiers(hole);
      expect(options).toHaveLength(2);
      const choice = withModifiers(
        damageRollFillWithGroups(hole, [
          [5, 5],
          [3, 3],
        ]),
        options,
      );
      const archive = Result.getOrThrow(
        retainBattleRuntimeContinuation(
          pending.resolution.session,
          pending.transaction,
        ),
      );
      const restored = Result.getOrThrow(
        restoreBattleRuntimeContinuation(structuredClone(archive)),
      );
      expect(restored.transaction).not.toBeNull();
      const result = settleBattleRuntimeTransaction({
        session: restored.session,
        transaction: restored.transaction,
        operation: { kind: "ordinarySubject", subject, fills: [choice] },
      });
      if (result.resolution.tag !== "resolved")
        throw new Error(JSON.stringify(result));
      expect(hpOf(result.resolution.session.state)).toBe(58);
      expect(castingsUsed(result.resolution.session.state)).toEqual([
        elementalsRefOf(state),
        subject.procedureRef,
      ]);
      const later = fireBoltHit(
        result.resolution.session,
        turnOf(result.resolution.session.state, spellCasterId),
      );
      expect(
        offeredModifiers(later.damage).map(
          (option) => option.riderSourceProcedureRef,
        ),
      ).toEqual([undefined]);
      return;
    }
    pending = settleBattleRuntimeTransaction({
      session: pending.resolution.session,
      transaction: pending.transaction,
      operation: {
        kind: "ordinarySubject",
        subject,
        fills: [answerHole(hole, "fire")],
      },
    });
  }
  throw new Error("Expected rider damage");
});
