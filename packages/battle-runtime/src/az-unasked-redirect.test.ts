import { expect, test } from "vitest";
import { proficiencyBonus } from "@dnd/shared/types";
import {
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import type {
  BattleHole,
  BattleState,
  BattleFill,
} from "./battle-state-execution.ts";
import { resolveBattleSubject } from "./battle-session-execution.ts";
import {
  attackRollFill,
  requireCombatant,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { testCharacterD20Statistics } from "./battle-runtime.test-support.ts";
import { ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DECISION_HOLE_ID } from "./battle-reducer/domain-constants.ts";
function question<K extends BattleHole["kind"]>(
  result: BattleRuntimeTransactionResult,
  kind: K,
) {
  if (
    result.tag !== "needsHoles" ||
    result.resolution.envelope.frontier.kind !== "holes"
  )
    throw new Error(`Expected ${kind}`);
  const hole = result.resolution.envelope.frontier.holes.find(
    (h): h is Extract<BattleHole, { kind: K }> => h.kind === kind,
  );
  if (!hole) throw new Error(`Missing ${kind}`);
  return hole;
}
function facts(state: BattleState) {
  return {
    action: state.currentTurnResources.actionTakenThisTurn,
    casterReaction: requireCombatant(state, spellCasterId).reactionAvailable,
    targetReaction: requireCombatant(state, spellTargetId).reactionAvailable,
    targetHp: Number(requireCombatant(state, spellTargetId).hp),
  };
}
for (const route of ["transaction", "raw"] as const) {
  test(`unasked redirect on an ordinary Fire Bolt miss (${route})`, () => {
    const initial = spellBattle({
      cantrips: [spellRecord("fire_bolt")],
      preparedSpells: [],
      spellSlots: [],
      casterClassLevels: [{ className: "wizard", level: 1 }],
      casterProficiencyBonus: proficiencyBonus(2),
      casterD20Statistics: testCharacterD20Statistics({ int: 16 }),
      targetHp: 60,
      targetMaxHp: 60,
    });
    const { subject } = spellAct({ session: initial, spellId: "fire_bolt" });
    const start = settleBattleRuntimeTransaction({
      session: initial,
      transaction: null,
      operation: { kind: "ordinarySubject", subject, fills: [] },
    });
    if (start.tag !== "needsHoles") throw new Error(start.tag);
    const target = spellTargetFill(
      question(start, "targetChoice"),
      "fire_bolt",
      spellCasterId,
      spellTargetId,
    );
    const pending = settleBattleRuntimeTransaction({
      session: start.resolution.session,
      transaction: start.transaction,
      operation: { kind: "ordinarySubject", subject, fills: [target] },
    });
    if (pending.tag !== "needsHoles") throw new Error(pending.tag);
    const roll = question(pending, "attackRoll");
    const miss = attackRollFill(roll, {
      naturalD20: 1,
      total: 1 + Number(roll.attackBonus),
      rollMode: "normal",
    });
    const stray: BattleFill = {
      kind: "unitFeatureDecision",
      holeId: ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DECISION_HOLE_ID,
      value: "decline",
    };
    if (route === "raw") {
      const bad = resolveBattleSubject({
        state: pending.resolution.session.state,
        subject,
        fills: [target, miss, stray],
      });
      const badState =
        "state" in bad ? bad.state : pending.resolution.session.state;
      const corrected = resolveBattleSubject({
        state: badState,
        subject,
        fills: [target, miss],
      });
      console.info(
        "AZ_REDIRECT",
        JSON.stringify({
          route,
          before: facts(pending.resolution.session.state),
          bad: { tag: bad.tag, ...facts(badState) },
          corrected: {
            tag: corrected.tag,
            ...facts("state" in corrected ? corrected.state : badState),
          },
        }),
      );
      expect(bad.tag).toBe("invalid");
      expect(facts(badState)).toEqual(facts(pending.resolution.session.state));
      expect(corrected.tag).toBe("resolved");
      return;
    }
    const bad = settleBattleRuntimeTransaction({
      session: pending.resolution.session,
      transaction: pending.transaction,
      operation: { kind: "ordinarySubject", subject, fills: [miss, stray] },
    });
    const badSession =
      bad.tag === "settled" ? bad.session : bad.resolution.session;
    const corrected = settleBattleRuntimeTransaction({
      session: badSession,
      transaction: bad.tag === "invalid" ? bad.transaction : null,
      operation: { kind: "ordinarySubject", subject, fills: [miss] },
    });
    console.info(
      "AZ_REDIRECT",
      JSON.stringify({
        route,
        before: facts(pending.resolution.session.state),
        bad: {
          tag: bad.tag,
          owner:
            bad.tag === "invalid"
              ? bad.transaction !== null
              : bad.tag === "needsHoles",
          ...facts(badSession.state),
        },
        corrected: {
          tag: corrected.tag,
          ...facts(corrected.resolution.session.state),
        },
      }),
    );
    expect(bad.tag).toBe("invalid");
    expect(facts(badSession.state)).toEqual(
      facts(pending.resolution.session.state),
    );
    expect(corrected.tag).toBe("settled");
  });
}
