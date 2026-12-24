// What a roll does to the battle happens once, whoever could have reacted.
import { expect, test } from "vitest";
import {
  attackerId,
  played,
  targetId,
} from "./action-after-reaction.test-support.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import {
  battleId,
  characterSeed,
  combatantId,
  fighterAttackSubject,
  startBattleSessionRight,
  testLongswordAttack,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

test("two allies' Help on one enemy: an attack uses one of them, with a Reaction declined or nobody to react", () => {
  const helpers = [combatantId("helper-one"), combatantId("helper-two")];
  const tough = { currentHp: 200, maxHp: 200 };
  const session = startBattleSessionRight({
    battleId: battleId("two-helps"),
    combatants: [
      characterSeed({ ...tough, attack: testLongswordAttack(), initiative: 20 }),
      characterSeed({
        ...tough,
        attack: null,
        combatantId: targetId,
        displayName: "Target",
        initiative: 10,
        spellcasting: wizardSpellcasting({
          className: "wizard",
          cantrips: [],
          preparedSpells: [spellRecord("shield")],
          spellSlots: [{ spellLevel: 1, count: 1 }],
        }),
      }),
      ...helpers.map((id, index) =>
        characterSeed({
          ...tough,
          attack: null,
          combatantId: id,
          displayName: `Helper ${index}`,
          initiative: 5 - index,
        }),
      ),
    ],
  });
  const helped = {
    ...session.state,
    helpAttacks: helpers.map((helperId) => ({
      helperId,
      allyId: attackerId,
      targetEnemyId: targetId,
      expiresAt: { kind: "startOfTurn" as const, combatantId: helperId },
    })),
  };
  const target = helped.combatants.get(targetId);
  if (target === undefined) throw new Error("Expected the target.");
  const left = (reactionAvailable: boolean) =>
    played({
      session: battleRuntimeSessionWithState(session, {
        ...helped,
        combatants: new Map(helped.combatants).set(targetId, {
          ...target,
          reactionAvailable,
        }),
      }),
      subject: (state) => fighterAttackSubject(state, "Longsword"),
      answers: { total: 15 },
      reactions: "declined",
    }).end.helpAttacks.length;
  expect({ nobody: left(false), declined: left(true) }).toEqual({
    nobody: 1,
    declined: 1,
  });
});
