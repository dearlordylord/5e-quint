import { describe, expect, test } from "vitest";
import { classLevel } from "@dnd/shared/types";
import {
  attackDamageDispositionFill,
  attackRollFill,
  battleId,
  battleResolutionHolesForTest,
  characterBattleFeatureInitForTest,
  combatantId,
  damageRollFill,
  damageRollFillWithGroups,
  discoverBattleActs,
  findHole,
  resolveBattleSubject,
  startBattleSessionRight,
  targetFill,
  testCharacterD20Statistics,
  unitLibrary,
  ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE,
  type BattleFill,
} from "./battle-runtime.test-support.ts";
import {
  characterCreature,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { battleEnemyZeroHitPointTemporaryHitPointsSupportForUnit } from "./unit-feature-support.ts";

const attackerId = combatantId("blessing-attacker");
const targetId = combatantId("endurance-target");
const blessing = unitLibrary.requireUnit("warlock_dark_ones_blessing");
const endurance = unitLibrary.requireUnit("orc_relentless_endurance");
const blessingProfile =
  battleEnemyZeroHitPointTemporaryHitPointsSupportForUnit(blessing);
if (blessingProfile === null || blessingProfile === "unsupported") {
  throw new Error("Expected Dark One's Blessing support.");
}

describe("Dark One's Blessing and Relentless Endurance damage occurrence", () => {
  test.each([
    {
      name: "gains the award after accepted replacement",
      hp: 3,
      maxHp: 12,
      tempHp: 2,
      damage: 8,
      disposition: "zeroHitPointReplacement",
      priorAward: 0,
      nextHp: 1,
      award: 6,
      occurs: true,
    },
    {
      name: "keeps higher Temporary HP after accepted replacement",
      hp: 3,
      maxHp: 12,
      tempHp: 2,
      damage: 8,
      disposition: "zeroHitPointReplacement",
      priorAward: 8,
      nextHp: 1,
      award: 8,
      occurs: true,
    },
    {
      name: "can replace higher Temporary HP with the lower new award",
      hp: 3,
      maxHp: 12,
      tempHp: 2,
      damage: 8,
      disposition: "zeroHitPointReplacement",
      priorAward: 8,
      nextHp: 1,
      award: 6,
      occurs: true,
    },
    {
      name: "awards for overkill that cannot be replaced",
      hp: 3,
      maxHp: 3,
      tempHp: 2,
      damage: 8,
      disposition: "ordinaryDamage",
      priorAward: 0,
      nextHp: 0,
      award: 6,
      occurs: true,
    },
    {
      name: "does not award for damage absorbed by Temporary HP",
      hp: 3,
      maxHp: 12,
      tempHp: 2,
      damage: 1,
      disposition: "ordinaryDamage",
      priorAward: 0,
      nextHp: 3,
      award: 0,
      occurs: false,
    },
    {
      name: "does not award for nonlethal HP damage",
      hp: 3,
      maxHp: 12,
      tempHp: 0,
      damage: 1,
      disposition: "ordinaryDamage",
      priorAward: 0,
      nextHp: 2,
      award: 0,
      occurs: false,
    },
    {
      name: "does not award for a knock out",
      hp: 3,
      maxHp: 12,
      tempHp: 2,
      damage: 8,
      disposition: "knockOut",
      priorAward: 0,
      nextHp: 1,
      award: 0,
      occurs: false,
    },
    {
      name: "does not award again for damage at zero",
      hp: 0,
      maxHp: 12,
      tempHp: 0,
      damage: 1,
      disposition: "ordinaryDamage",
      priorAward: 0,
      nextHp: 0,
      award: 0,
      occurs: false,
    },
  ] as const)("$name", (scenario) => {
    const session = startBattleSessionRight({
      battleId: battleId("blessing-endurance-occurrence"),
      combatants: [
        characterCreature({
          combatantId: attackerId,
          displayName: "Warlock",
          initiative: 20,
          attack: zeroAbilityWeaponAttack("weapon_longsword"),
          classLevels: [{ className: "warlock", level: classLevel(3) }],
          d20Statistics: testCharacterD20Statistics({ cha: 16 }),
          tempHp: scenario.priorAward,
          characterUnitRefs: [
            { unit: blessing, supportProfiles: [blessingProfile] },
          ],
          unitFeatures: [
            characterBattleFeatureInitForTest(blessing, [
              { className: "warlock", level: classLevel(3) },
            ]),
          ],
        }),
        characterCreature({
          combatantId: targetId,
          displayName: "Orc",
          initiative: 10,
          currentHp: scenario.hp,
          maxHp: scenario.maxHp,
          tempHp: scenario.tempHp,
          resources: [{ unit: endurance }],
          characterUnitRefs: [
            {
              unit: endurance,
              supportProfiles: [ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE],
            },
          ],
        }),
      ],
    });
    const subject = discoverBattleActs(session).find(
      (act) => act.subject.tag === "action" && act.subject.action === "attack",
    )?.subject;
    if (subject?.tag !== "action" || subject.action !== "attack") {
      throw new Error("Expected Warlock attack.");
    }
    const fills: BattleFill[] = [];
    const resolve = () =>
      resolveBattleSubject({ state: session.state, subject, fills });
    const initial = resolve();
    const target = findHole(
      initial.tag === "needsHoles" ? battleResolutionHolesForTest(initial) : [],
      "targetChoice",
    );
    fills.push(targetFill(target, targetId));
    const awaitingRoll = resolve();
    const roll = findHole(
      awaitingRoll.tag === "needsHoles"
        ? battleResolutionHolesForTest(awaitingRoll)
        : [],
      "attackRoll",
    );
    fills.push(
      attackRollFill(roll, {
        total: 20,
        naturalD20: 15,
        rollMode: scenario.hp === 0 ? "advantage" : "normal",
      }),
    );
    const awaitingDamage = resolve();
    const damage = findHole(
      awaitingDamage.tag === "needsHoles"
        ? battleResolutionHolesForTest(awaitingDamage)
        : [],
      "rolledDice",
    );
    fills.push(
      scenario.hp === 0
        ? damageRollFillWithGroups(damage, [[scenario.damage, scenario.damage]])
        : damageRollFill(damage, scenario.damage),
    );
    const awaitingDisposition = resolve();
    const disposition =
      awaitingDisposition.tag === "needsHoles"
        ? battleResolutionHolesForTest(awaitingDisposition).find(
            (hole) => hole.kind === "attackDamageDisposition",
          )
        : undefined;
    if (disposition?.kind === "attackDamageDisposition") {
      const replacement = disposition.choices.find(
        (choice) => choice.kind === "zeroHitPointReplacement",
      );
      if (scenario.disposition === "zeroHitPointReplacement") {
        expect(replacement).toBeDefined();
        if (replacement === undefined)
          throw new Error("Expected Relentless Endurance choice.");
        fills.push(attackDamageDispositionFill(disposition, replacement));
      } else {
        if (scenario.maxHp === 3) expect(replacement).toBeUndefined();
        fills.push(
          attackDamageDispositionFill(disposition, {
            kind: scenario.disposition,
          }),
        );
      }
    }
    const awaitingRelationship = resolve();
    const relationship =
      awaitingRelationship.tag === "needsHoles"
        ? battleResolutionHolesForTest(awaitingRelationship).find(
            (hole) => hole.kind === "damageRelationshipDecisions",
          )
        : undefined;
    expect(relationship !== undefined).toBe(scenario.occurs);
    if (relationship?.kind === "damageRelationshipDecisions") {
      expect(relationship.questions).toMatchObject([
        {
          kind: "enemyZeroHitPointTemporaryHitPoints",
          beneficiaryId: attackerId,
          targetId,
        },
      ]);
      fills.push({
        kind: "damageRelationshipDecisions",
        holeId: relationship.holeId,
        answers: [
          { questionId: relationship.questions[0].questionId, answer: true },
        ],
      });
    }
    if (scenario.priorAward > 0 && scenario.occurs) {
      const awaitingReceipt = resolve();
      expect(awaitingReceipt.tag).toBe("needsHoles");
      const receipt = findHole(
        awaitingReceipt.tag === "needsHoles"
          ? battleResolutionHolesForTest(awaitingReceipt)
          : [],
        "temporaryHitPointChoice",
      );
      expect(receipt).toMatchObject({
        recipientId: attackerId,
        existingTemporaryHitPoints: 8,
        grantedTemporaryHitPoints: 6,
      });
      expect(session.state.combatants.get(targetId)?.hp).toBe(scenario.hp);
      expect(session.state.combatants.get(attackerId)?.tempHp).toBe(8);
      const receiptFill: BattleFill = {
        kind: "temporaryHitPointChoice",
        holeId: receipt.holeId,
        value: scenario.award === 6 ? "replaceWithGranted" : "keepExisting",
      };
      expect(
        resolveBattleSubject({
          state: session.state,
          subject,
          fills: [...fills, receiptFill, receiptFill],
        }),
      ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
      const deniedRelationship = fills.map(
        (fill): BattleFill =>
          fill.kind === "damageRelationshipDecisions"
            ? {
                ...fill,
                answers: [
                  { ...fill.answers[0], answer: false },
                  ...fill.answers
                    .slice(1)
                    .map((answer) => ({ ...answer, answer: false })),
                ],
              }
            : fill,
      );
      expect(
        resolveBattleSubject({
          state: session.state,
          subject,
          fills: [...deniedRelationship, receiptFill],
        }),
      ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
      fills.push(receiptFill);
    }
    const result = resolve();
    expect(
      result.tag,
      result.tag === "invalid" ? result.message : undefined,
    ).toBe("resolved");
    if (result.tag !== "resolved")
      throw new Error("Expected completed attack damage.");
    expect(result.state.currentTurnResources.actionResources).toHaveLength(0);
    expect(resolve()).toEqual(result);
    expect(result.state.combatants.get(targetId)?.hp).toBe(scenario.nextHp);
    expect(result.state.combatants.get(attackerId)?.tempHp).toBe(
      scenario.award,
    );
    if (scenario.hp === 0) {
      expect(
        result.state.combatants.get(targetId)?.zeroHpLifecycle,
      ).toMatchObject({
        policy: "usesDeathSavingThrows",
        deathSaves: { tag: "dying", deathSaves: { failures: 2 } },
      });
    }
    if (scenario.maxHp === 3) {
      expect(
        result.state.combatants.get(targetId)?.zeroHpLifecycle,
      ).toMatchObject({
        policy: "usesDeathSavingThrows",
        deathSaves: { tag: "dead" },
      });
    }
    if (scenario.disposition === "zeroHitPointReplacement") {
      expect(result.state.combatants.get(targetId)?.tempHp).toBe(0);
      const target = result.state.combatants.get(targetId);
      if (target?.origin.kind !== "character")
        throw new Error("Expected Orc character.");
      expect(target.origin.resources).toContainEqual(
        expect.objectContaining({ usesRemaining: 0 }),
      );
    }
  });
});
