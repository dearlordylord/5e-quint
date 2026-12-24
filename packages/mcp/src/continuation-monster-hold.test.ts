import { describe, expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "../../battle-runtime/src/battle-runtime-session.test-support.ts";
import {
  battleId,
  characterSeed,
  goblinId,
  startBattleSessionRight,
} from "../../battle-runtime/src/battle-runtime.test-support.ts";
import {
  battleAfterAttack,
  HIT_WITH_ADVANTAGE,
  monster,
} from "../../battle-runtime/src/stat-block-attack-rider.test-support.ts";
import {
  reopenedWithEffects,
  requireSuccess,
} from "./continuation-saved-effect.test-support.ts";

describe("a saved creature that a Darkmantle covers", () => {
  const session = startBattleSessionRight({
    battleId: battleId("saved-covered-creature"),
    combatants: [
      monster("darkmantle", goblinId, 20),
      characterSeed({ initiative: 10, currentHp: 50, maxHp: 50 }),
    ],
  });
  const covered = battleRuntimeSessionForTest({
    ...session,
    state: battleAfterAttack({
      state: session.state,
      attackName: "Crush",
      roll: HIT_WITH_ADVANTAGE,
    }),
  });

  const reopened = (exhaustionLevelsGained: number) => {
    let edited = 0;
    const result = reopenedWithEffects(covered, (effect) => {
      if (effect.kind !== "attachedMonster" || effect.covering === undefined)
        return effect;
      edited += 1;
      return {
        ...effect,
        covering: { ...effect.covering, exhaustionLevelsGained },
      };
    });
    expect(edited).toBe(1);
    return result;
  };

  test.each([0, 1, 5])("reopens with %d levels gained", (gained) => {
    expect(requireSuccess(reopened(gained)).battle.tag).toBe("activeBattle");
  });

  test.each([-1, 0.5])("is refused with %d levels gained", (gained) => {
    expect(reopened(gained)).toMatchObject({
      _tag: "Failure",
      failure: expect.stringContaining("exhaustionLevelsGained"),
    });
  });
});
