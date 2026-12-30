// A stray answer that comes after a Reaction was chosen, together with a right
// one or alone, would be kept, and every right answer after it refused.
import { DieRollResult } from "@dnd/shared/types";
import { expect, test } from "vitest";
import { STRAY_REACTION_ANSWER_MESSAGE } from "./battle-runtime-stray-reaction-answer.ts";
import {
  attackRollFill,
  attackTargetFill,
  battleId,
  characterSeed,
  damageRollFillWithGroups,
  goblinAttackSubject,
  goblinId,
  interruptDecisionFill,
  startBattleSessionRight,
  statBlockCreatureInit,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { begun, openedPlay, turnEnded } from "./battle-play.test-support.ts";
import { battleTable } from "./battle-table.test-support.ts";
import {
  BattleHoleIdSchema,
  discoverBattleActs,
  type BattleFill,
} from "./index.ts";
import {
  spellTargetFill,
  withResistanceEffect,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const HIT = { total: 25, naturalD20: 15 };

/** The Goblin's hit on a Wizard, who releases a readied Fire Bolt at it. */
function releasedFireBolt() {
  const session = startBattleSessionRight({
    battleId: battleId("stray-answer-after-release"),
    combatants: [
      characterSeed({
        combatantId: wizardId,
        displayName: "Wizard",
        initiative: 30,
        attack: null,
        currentHp: 60,
        maxHp: 60,
        spellcasting: wizardSpellcasting({
          cantrips: [spellRecord("fire_bolt")],
          preparedSpells: [],
        }),
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
  const ready = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "actionSpell" &&
      subject.mode.tag === "ready" &&
      subject.mode.trigger === "attackHit",
  );
  if (ready?.subject.tag !== "actionSpell")
    throw new Error("Expected to Ready Fire Bolt.");
  const { procedureRef } = ready.subject;
  const goblinsTurn = turnEnded(begun(openedPlay(session), ready)).session;
  const warded = battleRuntimeSessionForTest({
    ...goblinsTurn,
    state: withResistanceEffect(goblinsTurn.state, goblinId, "fire", false),
  });
  const table = battleTable(warded);
  const strike = goblinAttackSubject(warded.state, "Scimitar");
  const target = table.hole(table.answer(strike), "targetChoice");
  const roll = table.hole(
    table.answer(strike, attackTargetFill(target, goblinId, wizardId)),
    "attackRoll",
  );
  const window = table.answer(strike, attackRollFill(roll, HIT));
  if (window.kind !== "interruptDecision")
    throw new Error("Expected the release to be offered.");
  const released = table.decide(
    interruptDecisionFill(window.decisionHole, {
      kind: "resolve",
      responderId: wizardId,
      choice: { kind: "releaseReadiedSpell", procedureRef, fills: [] },
    }),
  );
  if (released.kind !== "holes") throw new Error("Expected the target.");
  return { table, subject: released.replaySubject, released };
}

test("a stray roll after a right answer of a released Fire Bolt is refused, and the Bolt goes on", () => {
  const { table, subject, released } = releasedFireBolt();
  const refusal = (...fills: readonly BattleFill[]) => {
    const result = table.tryAnswer(subject, ...fills);
    return result.tag === "invalid" ? result.resolution.message : result.tag;
  };
  const target = spellTargetFill(
    table.hole(released, "targetChoice"),
    "fire_bolt",
    wizardId,
    goblinId,
  );
  const stray: BattleFill = {
    kind: "rolledDice",
    holeId: BattleHoleIdSchema.make("battle:spell-damage-reduction-roll:stray"),
    value: [{ results: [DieRollResult(1)] }],
  };
  expect(refusal(stray)).toBe(STRAY_REACTION_ANSWER_MESSAGE);
  expect(refusal(target, stray)).toBe(STRAY_REACTION_ANSWER_MESSAGE);

  const hit = attackRollFill(
    table.hole(table.answer(subject, target), "attackRoll"),
    HIT,
  );
  expect(refusal(hit, stray)).toBe(STRAY_REACTION_ANSWER_MESSAGE);
  const damage = damageRollFillWithGroups(
    table.hole(table.answer(subject, hit), "rolledDice"),
    [[4]],
  );
  expect(table.hole(table.answer(subject, damage), "rolledDice")).toMatchObject(
    { label: "Resistance damage reduction (1d4)" },
  );
});
