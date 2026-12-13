import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  attackExecutionSelectionForSubjectForTest,
  attackInitialTargetHole,
  attackRollFill,
  attackRollHoleAfterTarget,
  attackTargetFill,
  battleId,
  characterSeed,
  fighterAttackSubject,
  fighterId,
  goblinId,
  requireHole,
  resolveBattleSubject,
  startBattleRight,
  statBlockCreatureInit,
  syntheticClassFeatureForTest,
  testLongswordAttack,
} from "./battle-runtime.test-support.ts";
import {
  ATTACK_DAMAGE_RIDER_SUPPORT_PROFILE,
  battleUnitForSelectedFeatureOption,
  battleUnitRefWithSupportProfiles,
  parseSupportedUnitFeatureProfile,
} from "./unit-feature-support.ts";

type ClassFeatureRecord = Extract<
  UnitRecord,
  { readonly kind: "class_feature" }
>;

const CLASS_LEVELS = [{ className: "cleric", level: 7 }] as const;

/**
 * A synthetic record shaped like Blessed Strikes: one option is an on-hit
 * rider the battle runs, the other passive grants the character build folds
 * in.
 */
function chosenFeatureRecord(): ClassFeatureRecord {
  const record = decodeUnitRecordSync({
    id: "synthetic_chosen_feature",
    kind: "class_feature",
    name: "Synthetic Chosen Feature",
    className: "cleric",
    acquiredAtLevel: 7,
    provenance: {
      kind: "synthetic-test",
      section: "battle chosen feature option fixture",
    },
    mechanics: {
      family: "class_feature_acquisition_choice",
      choiceKey: "synthetic_chosen_feature",
      timing: "class_feature_acquisition",
      options: [
        {
          id: "synthetic_strike",
          displayName: "Synthetic Strike",
          mechanics: {
            family: "on_hit_trigger",
            trigger: {
              kind: "attack_outcome",
              on: "attack_hit",
              filter: {
                anyOf: [
                  {
                    attackSource: "weapon",
                    target: "creature",
                    turn: "your_turn",
                  },
                ],
              },
            },
            optional: true,
            usageLimit: { kind: "once_per_turn" },
            effect: {
              kind: "add_attack_damage_dice",
              damageType: {
                kind: "choose_one_from",
                options: ["necrotic", "radiant"],
              },
              dice: {
                kind: "class_level_table",
                dieSize: 8,
                dice: [{ atLevel: 7, count: 1 }],
              },
            },
          },
        },
        {
          id: "synthetic_study",
          displayName: "Synthetic Study",
          mechanics: { family: "passive", grants: [] },
        },
      ],
    },
  });
  if (record.kind !== "class_feature") {
    throw new Error("Expected a synthetic class feature record.");
  }
  return record;
}

function issueMessage(
  selectedOption: Parameters<typeof battleUnitForSelectedFeatureOption>[1],
  unit: UnitRecord = chosenFeatureRecord(),
): string | null {
  const result = battleUnitRefWithSupportProfiles({
    unitRef: {
      unitId: unit.id,
      ...(selectedOption === undefined ? {} : { selectedOption }),
    },
    unit,
    classLevels: CLASS_LEVELS,
  });
  return Result.isFailure(result) ? result.failure.message : null;
}

describe("battle runtime: class feature option chosen when the feature was gained", () => {
  test("runs a chosen on-hit option as the feature's rider", () => {
    const strike = syntheticClassFeatureForTest(
      chosenFeatureRecord(),
      CLASS_LEVELS,
      { kind: "classFeatureOption", optionId: "synthetic_strike" },
    );
    expect(strike.unitRef.unit).toMatchObject({
      mechanics: { family: "on_hit_trigger" },
    });
    expect(strike.unitRef.supportProfiles).toContain(
      ATTACK_DAMAGE_RIDER_SUPPORT_PROFILE,
    );

    const state = startBattleRight({
      battleId: battleId("battle-chosen-feature-option"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: CLASS_LEVELS,
          unitFeatures: [strike.feature],
          characterUnitRefs: [strike.unitRef],
          attack: testLongswordAttack(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const subject = fighterAttackSubject(state);
    const target = attackInitialTargetHole(state, subject);
    const rollHole = attackRollHoleAfterTarget(
      state,
      target,
      subject,
      goblinId,
    );
    const decision = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          attackTargetFill(
            target,
            fighterId,
            goblinId,
            attackExecutionSelectionForSubjectForTest(subject),
          ),
          attackRollFill(rollHole, { total: 15, naturalD20: 10 }),
        ],
      }),
      "triggeredUseDecision",
    );
    expect(decision).toMatchObject({
      actorId: fighterId,
      choices: ["necrotic", "radiant", "decline"],
    });
  });

  test("leaves a chosen passive option to the character build", () => {
    const record = chosenFeatureRecord();
    const unit = battleUnitForSelectedFeatureOption(record, {
      kind: "classFeatureOption",
      optionId: "synthetic_study",
    });
    expect(unit).toEqual(Result.succeed(record));
    expect(parseSupportedUnitFeatureProfile(record, [])).toBeNull();
    // The build retains no passive option, so the unit stands without one.
    expect(issueMessage(undefined)).toBeNull();
    expect(
      issueMessage({ kind: "classFeatureOption", optionId: "synthetic_study" }),
    ).toBeNull();
  });

  test("rejects an unknown or misplaced chosen option", () => {
    expect(
      issueMessage({ kind: "classFeatureOption", optionId: "synthetic_other" }),
    ).toBe(
      "Battle Unit synthetic_chosen_feature has no option synthetic_other.",
    );
    const strike = battleUnitForSelectedFeatureOption(chosenFeatureRecord(), {
      kind: "classFeatureOption",
      optionId: "synthetic_strike",
    });
    if (Result.isFailure(strike)) throw new Error(strike.failure.message);
    expect(
      issueMessage(
        { kind: "classFeatureOption", optionId: "synthetic_strike" },
        strike.success,
      ),
    ).toBe(
      "Battle Unit synthetic_chosen_feature has a chosen feature option but no acquisition choice.",
    );
  });
});
