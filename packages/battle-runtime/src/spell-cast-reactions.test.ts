// A battle transaction submits a cast's earlier answers again with each new one.
// After a Reaction window, the resumed cast counts each of them once, whatever
// kind of question it answers.
import { Match } from "effect";
import { expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
  endTurn,
  requireResolved,
  spellTargetAllocationFill,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleRuntimeSession,
  BattleState,
} from "./index.ts";
import {
  castThroughReactions,
  nobodyReacts,
} from "./spell-cast-reactions.test-support.ts";
import {
  spellCasterId as defenderId,
  spellTargetId as attackerId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  damageTypeChoiceFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

/** The attacker's turn. The defender can cast Shield. */
function shieldBattle(): BattleRuntimeSession {
  const session = spellBattle({
    preparedSpells: [spellRecord("shield")],
    targetSpellcasting: wizardSpellcasting({
      cantrips: [spellRecord("sorcerous_burst")],
      preparedSpells: [spellRecord("magic_missile")],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    }),
  });
  return battleRuntimeSessionForTest({
    ...session,
    state: requireResolved(
      endTurn({ state: session.state, actorId: defenderId }),
    ).state,
  });
}

/** Answers for a spell cast at the defender, whose attack roll, if any, hits. */
function answerFor(spellId: string, damageDice: readonly number[]) {
  return (asked: BattleHole): BattleFill =>
    Match.value(asked).pipe(
      Match.discriminators("kind")({
        damageTypeChoice: (hole) => damageTypeChoiceFill(hole, "cold"),
        targetChoice: (hole) =>
          spellTargetFill(hole, spellId, attackerId, defenderId),
        spellTargetAllocation: (hole) =>
          spellTargetAllocationFill(
            hole,
            [{ targetId: defenderId, count: hole.allocationCount }],
            attackerId,
          ),
        attackRoll: (hole) =>
          attackRollFill(hole, { total: 14, naturalD20: 10 }),
        rolledDice: (hole) => damageRollFillWithGroups(hole, [damageDice]),
      }),
      Match.orElse((hole) => {
        throw new Error(`Unexpected question: ${hole.kind}.`);
      }),
    );
}

function defenderHitPoints(state: BattleState): number {
  return Number(state.combatants.get(defenderId)?.hp);
}

test.each([
  {
    name: "Sorcerous Burst keeps its damage type",
    spellId: "sorcerous_burst",
    damageDice: [4],
    damage: 4,
  },
  {
    name: "Magic Missile keeps its darts' targets",
    spellId: "magic_missile",
    damageDice: [1, 1, 1],
    // Each dart adds 1.
    damage: 6,
  },
])("$name after a declined Shield", ({ spellId, damageDice, damage }) => {
  const session = shieldBattle();
  const { state, ...cast } = castThroughReactions({
    session,
    subject: spellAct({ session, spellId }).subject,
    answer: answerFor(spellId, damageDice),
    decide: nobodyReacts,
  });

  expect(cast).toEqual({ outcome: "settled", windows: [defenderId] });
  expect(defenderHitPoints(session.state) - defenderHitPoints(state)).toBe(
    damage,
  );
});
