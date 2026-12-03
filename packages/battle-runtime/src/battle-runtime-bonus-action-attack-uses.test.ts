// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.stunning-strike
import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import { classLevel } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import { battleObjectId } from "./identity.ts";
import {
  attackRollFill,
  battleId,
  battleResolutionHolesForTest,
  characterBattleFeatureInitForTest,
  characterBonusAttackSubjectForTest,
  characterSeed,
  fighterAttackSubject,
  fighterId,
  goblinId,
  grapplerUnitRefs,
  monksFocusResource,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  startBattleRight,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  targetFill,
  testDaggerAttack,
  testShortswordAttack,
  testUnarmedStrikeDieAttack,
  triggeredUseDecisionFill,
  unitLibrary,
  type BattleState,
  type BattleSubject,
  withHitOrder,
} from "./battle-runtime.test-support.ts";
import { battleStunningStrikeSupportForUnit } from "./unit-feature-support.ts";

const HIT = { total: 18, naturalD20: 15 } as const;
const MISS = { total: 1, naturalD20: 1 } as const;

function stunningStrikeUnitRef() {
  const unit = unitLibrary.requireUnit("monk_stunning_strike");
  const support = battleStunningStrikeSupportForUnit(unit);
  if (support === null || support === "unsupported") {
    throw new Error("Expected Stunning Strike support profile.");
  }
  return { unit, supportProfiles: [support] };
}

/** The hit's holes, in order, up to the triggered use decision. */
function hitDecision(state: BattleState, subject: BattleSubject) {
  const target = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetChoice",
  );
  const roll = requireHole(
    resolveBattleSubject({
      state,
      subject,
      fills: [targetFill(target, goblinId)],
    }),
    "attackRoll",
  );
  const hitFills = withHitOrder({
    state: state,
    subject: subject,
    fills: [targetFill(target, goblinId), attackRollFill(roll, HIT)],
  }).fills;
  const decision = requireHole(
    resolveBattleSubject(withHitOrder({ state, subject, fills: hitFills })),
    "triggeredUseDecision",
  );
  return { hitFills, decision };
}

// SRD 5.2.1 classes.md, Level 5: Stunning Strike: "Once per turn when you hit
// a creature with a Monk weapon or an Unarmed Strike, you can expend 1 Focus
// Point to attempt a stunning strike." A Bonus Action attack is such a hit.
describe("Bonus Action attacks run the attack's Outcome Points", () => {
  test("a Martial Arts Bonus Unarmed Strike offers Stunning Strike at its hit", () => {
    const martialArts = unitLibrary.requireUnit("monk_martial_arts");
    const state = startBattleRight({
      battleId: battleId("bonus-unarmed-strike-stunning-strike"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "monk", level: 5 }],
          attack: null,
          unarmedStrike: testUnarmedStrikeDieAttack(),
          selectedLoadout: {},
          resources: [monksFocusResource({ usesRemaining: 2 })],
          unitFeatures: [
            characterBattleFeatureInitForTest(martialArts, [
              { className: "monk", level: classLevel(5) },
            ]),
          ],
          characterUnitRefs: [
            supportedBattleUnitRef(martialArts),
            stunningStrikeUnitRef(),
          ],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const subject = characterBonusAttackSubjectForTest(
      state,
      fighterId,
      "martialArtsUnarmedStrike",
    );
    const { hitFills, decision } = hitDecision(state, subject);
    expect(decision).toMatchObject({
      label: "Stunning Strike",
      actorId: fighterId,
      point: { outcome: "attackHit" },
    });
    const use = triggeredUseDecisionFill(decision, "use");
    const save = requireHole(
      resolveBattleSubject({ state, subject, fills: [...hitFills, use] }),
      "savingThrowOutcome",
    );
    const failed = savingThrowOutcomeFill(save, [
      { targetId: goblinId, succeeded: false, withoutRoll: true as const },
    ]);
    const damage = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [...hitFills, use, failed],
      }),
      "rolledDice",
    );
    expect(damage).toMatchObject({ kind: "rolledDice" });
  });

  // SRD 5.2.1 feats.md, Grappler: "Punch and Grab. When you hit a creature
  // with an Unarmed Strike as part of the Attack action on your turn, you can
  // use both the Damage and the Grapple option." A Bonus Action attack is not
  // part of the Attack action.
  test("a Martial Arts Bonus Unarmed Strike does not offer Punch and Grab", () => {
    const martialArts = unitLibrary.requireUnit("monk_martial_arts");
    const state = startBattleRight({
      battleId: battleId("bonus-unarmed-strike-no-punch-and-grab"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "monk", level: 5 }],
          attack: null,
          unarmedStrike: testUnarmedStrikeDieAttack(),
          selectedLoadout: {},
          unitFeatures: [
            characterBattleFeatureInitForTest(martialArts, [
              { className: "monk", level: classLevel(5) },
            ]),
          ],
          characterUnitRefs: [
            supportedBattleUnitRef(martialArts),
            ...grapplerUnitRefs(),
          ],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const subject = characterBonusAttackSubjectForTest(
      state,
      fighterId,
      "martialArtsUnarmedStrike",
    );
    const target = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    );
    const roll = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [targetFill(target, goblinId)],
      }),
      "attackRoll",
    );
    const afterHit = resolveBattleSubject({
      state,
      subject,
      fills: [targetFill(target, goblinId), attackRollFill(roll, HIT)],
    });
    if (afterHit.tag !== "needsHoles") {
      throw new Error(`Expected needsHoles, got ${afterHit.tag}.`);
    }
    expect(
      battleResolutionHolesForTest(afterHit).map((hole) => hole.kind),
    ).toEqual(["rolledDice"]);
  });

  test("a Light Property Bonus Action Attack with a Monk weapon offers Stunning Strike at its hit", () => {
    const state = startBattleRight({
      battleId: battleId("light-bonus-attack-stunning-strike"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "monk", level: 5 }],
          attack: testShortswordAttack(),
          offHandAttack: testDaggerAttack(),
          selectedLoadout: {
            weapon: {
              itemId: battleObjectId("main:weapon_shortsword"),
              unitId: parseSharedUnitId("weapon_shortsword"),
              grip: "one_handed",
            },
            offHandWeapon: {
              itemId: battleObjectId("off:weapon_dagger"),
              unitId: parseSharedUnitId("weapon_dagger"),
            },
          },
          resources: [monksFocusResource({ usesRemaining: 2 })],
          characterUnitRefs: [stunningStrikeUnitRef()],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const attackSubject = fighterAttackSubject(state, "Shortsword");
    const attackTarget = requireHole(
      resolveBattleSubject({ state, subject: attackSubject, fills: [] }),
      "targetChoice",
    );
    const attackRoll = requireHole(
      resolveBattleSubject({
        state,
        subject: attackSubject,
        fills: [targetFill(attackTarget, goblinId)],
      }),
      "attackRoll",
    );
    const afterAttackAction = requireResolved(
      resolveBattleSubject({
        state,
        subject: attackSubject,
        fills: [
          targetFill(attackTarget, goblinId),
          attackRollFill(attackRoll, MISS),
        ],
      }),
    ).state;
    const subject = characterBonusAttackSubjectForTest(
      afterAttackAction,
      fighterId,
      "offHandAttack",
    );
    const { hitFills, decision } = hitDecision(afterAttackAction, subject);
    expect(decision).toMatchObject({
      label: "Stunning Strike",
      actorId: fighterId,
      point: { outcome: "attackHit" },
    });
    const declined = requireHole(
      resolveBattleSubject({
        state: afterAttackAction,
        subject,
        fills: [...hitFills, triggeredUseDecisionFill(decision, "decline")],
      }),
      "rolledDice",
    );
    expect(declined).toMatchObject({ kind: "rolledDice" });
  });
});
