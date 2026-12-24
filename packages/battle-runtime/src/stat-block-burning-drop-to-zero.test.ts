// The fire's damage is no creature's (ASSUMPTIONS A144), so what it asks about
// a drop to 0 Hit Points names no attacker, whether or not the monster that
// started it is still in the battle.
// RAW: .references/srd-5.2.1/character-origins.md, "Relentless Endurance":
// "When you are reduced to 0 Hit Points but not killed outright, you can drop
// to 1 Hit Point instead."
import { describe, expect, test } from "vitest";

import {
  attackDamageDispositionFill,
  battleId,
  characterSeed,
  damageRollFillWithGroups,
  endTurn,
  fighterId,
  goblinId,
  removeBattleCombatantsRight,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  startBattleRight,
  unitFeatureDecisionFill,
} from "./battle-runtime.test-support.ts";
import {
  combatantId,
  type BattleFill,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import {
  battleAfterAttack,
  monster,
  rolledAttack,
} from "./stat-block-attack-rider.test-support.ts";
import { ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE } from "./unit-profile-admission.test-support.ts";
import {
  orcRelentlessEnduranceUnitId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";

const magminId = combatantId("magmin");

/** The monster, the Orc it attacks, and a Magmin, on the monster's turn. */
const battle = (
  slug: "fire_elemental" | "animated_rug_of_smothering",
  currentHp: number,
): BattleState => {
  const unit = unitLibrary.requireUnit(orcRelentlessEnduranceUnitId);
  return startBattleRight({
    battleId: battleId("burning-drop-to-zero"),
    combatants: [
      monster(slug, goblinId, 20),
      characterSeed({
        initiative: 10,
        currentHp,
        maxHp: 100,
        resources: [{ unit }],
        characterUnitRefs: [
          {
            unit,
            supportProfiles: [ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE],
          },
        ],
      }),
      monster("magmin", magminId, 5),
    ],
  });
};

const damageAtTurnStart = (
  state: BattleState,
  actorId: CombatantId,
  dice: readonly number[],
) =>
  damageRollFillWithGroups(
    requireHole(endTurn({ state, actorId }), "rolledDice"),
    [dice],
  );

const afterTurnOf = (
  state: BattleState,
  actorId: CombatantId,
  fills: readonly BattleFill[] = [],
): BattleState => requireResolved(endTurn({ state, actorId, fills })).state;

/** What the Orc is asked as its turn starts, after the turn before it. */
const asksOrc = (
  state: BattleState,
  actorId: CombatantId,
  dice: readonly number[],
) => {
  const fills = [damageAtTurnStart(state, actorId, dice)];
  const disposition = requireHole(
    endTurn({ state, actorId, fills }),
    "attackDamageDisposition",
  );
  const hpAfter = disposition.choices.map((choice) => {
    const after = requireResolved(
      endTurn({
        state,
        actorId,
        fills: [...fills, attackDamageDispositionFill(disposition, choice)],
      }),
    ).state;
    return [choice.kind, Number(requireCombatant(after, fighterId).hp)];
  });
  return { disposition, hpAfter };
};

const CHOICES = [
  ["ordinaryDamage", 0],
  ["zeroHitPointReplacement", 1],
];

describe("battle runtime: a fire that drops a creature to 0 Hit Points", () => {
  test("names nobody, in the battle or gone from it", () => {
    // Burn deals 10 damage, and the fire 4 as each of the Orc's turns starts.
    const hit = battleAfterAttack({
      state: battle("fire_elemental", 17),
      attackName: "Burn",
    });
    const orcsTurn = afterTurnOf(hit, goblinId, [
      damageAtTurnStart(hit, goblinId, [4]),
    ]);
    const magminsTurn = afterTurnOf(orcsTurn, fighterId);
    const alone = removeBattleCombatantsRight({
      state: magminsTurn,
      combatantIds: [goblinId],
    });

    for (const { disposition, hpAfter } of [
      asksOrc(alone, magminId, [4]),
      asksOrc(afterTurnOf(magminsTurn, magminId), goblinId, [4]),
    ]) {
      expect(disposition.targetId).toBe(fighterId);
      expect(disposition).not.toHaveProperty("attackerId");
      expect(hpAfter).toEqual(CHOICES);
    }
  });

  test("what a rug that smothers the creature does to it names the rug", () => {
    const state = battle("animated_rug_of_smothering", 5);
    const { subject, fills, result } = rolledAttack({
      state,
      attackName: "Smother",
      notation: "static",
    });
    const smothered = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...fills,
          unitFeatureDecisionFill(
            requireHole(result, "unitFeatureDecision"),
            "use",
          ),
        ],
      }),
    ).state;
    const { disposition, hpAfter } = asksOrc(smothered, goblinId, [1, 1]);

    expect(disposition.attackerId).toBe(goblinId);
    expect(hpAfter).toEqual(CHOICES);
  });
});
