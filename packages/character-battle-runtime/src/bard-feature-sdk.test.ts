// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.resource-exchange
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection FEATURE-571 bard_magical_discoveries
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection FEATURE-558 bard_font_of_inspiration
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection FEATURE-567 bard_bonus_proficiencies
// KERNEL-COVERAGE: parity-witness CREATION.FEATURE.PROFICIENCY_CHOICE
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-creation.class-feature-proficiency-choice
// KERNEL-COVERAGE: parity-witness CREATION.SPELL_ACCESS.CHOSEN_PREPARED_PAIR
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-creation.chosen-prepared-spell-access
// KERNEL-COVERAGE: parity-witness SHEET.FEATURE_RESOURCES.USE_COUNT_RECOVERY
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.use-count-resource-recovery
// RAW: .references/srd-5.2.1/classes.md:908-912,1729-1731,1737-1742.
import { describe, expect, test } from "vitest";
import { Option, Result } from "effect";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { resourceCount, spellSlotLevel } from "@dnd/shared/types";
import {
  advanceCharacterBuildClassLevel,
  decodeStoredCharacterBuild,
  retainCharacterBuild,
  restoreCharacterBuild,
  classUnitIdFromUnitId,
  creationChoiceOptionId,
  characterBuildFeatureUnitIds,
  type CharacterBuild,
  type CharacterBuildChoiceGain,
} from "@dnd/character-creation-runtime";
import {
  bardCreationAtLevel,
  bardGainSpellcastingLevel,
} from "../../character-creation-runtime/src/bard-feature-sdk.test-support.ts";
import {
  characterSheetSpellSlotSourceState,
  replaceCharacterSheetSpellSlotSourceState,
  exchangeCharacterSheetResource,
  characterSheetResources,
  characterSheetSpellSlots,
  characterSheetClassFeaturePreparedSpellAccessesForBuild,
  startShortRest,
  finishShortRest,
  completeShortRest,
  startLongRest,
  finishLongRest,
  completeLongRest,
  CHARACTER_SHEET_SHORT_REST_TICKS,
  CHARACTER_SHEET_LONG_REST_BASE_TICKS,
} from "@dnd/character-sheet-runtime";
import {
  battleFrontierInterruptDecisionForState,
  combatantId,
  resolveBattleInterrupt,
  resolveBattleSubject,
} from "@dnd/battle-runtime";
import {
  attackRollFill,
  attackSubject,
  attackTargetFill,
  characterResources,
  characterSheet,
  battleSessionFromSheets,
  damageRollFillWithGroups,
  monsterBattleInput,
  requireCharacterCombatant,
  requireHole,
  requireHoleFromList,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";
import { eligibleChosenPreparedSpellIds } from "../../character-creation-runtime/src/chosen-prepared-spell-access.ts";
import { characterBuildClassSpellBattleSupport } from "./character-build-class-spell-battle-support.ts";

function success<A, E>(result: Result.Result<A, E>): A {
  if (Result.isFailure(result)) throw new Error(JSON.stringify(result.failure));
  return result.success;
}
const bard = success(
  classUnitIdFromUnitId({ unitLibrary, classUnitId: unitId("class_bard") }),
);
const creation = (level: number) => bardCreationAtLevel(level, unitLibrary);
const gain = (
  build: CharacterBuild,
  nextLevel: number,
  gainedChoices: readonly CharacterBuildChoiceGain[] = [],
) =>
  bardGainSpellcastingLevel({ build, nextLevel, gainedChoices, unitLibrary });
function fixture(build: CharacterBuild, expended = 0) {
  return characterSheet({
    characterIdText: "character:lore-sdk",
    combatantId: combatantId("bard:lore-sdk"),
    build,
    initiative: 20,
    resourceExpenditures:
      expended === 0
        ? []
        : [
            {
              tag: "useCountResource",
              unitId: unitId("bard_bardic_inspiration"),
              expended: resourceCount(expended),
            },
          ],
  });
}
function expenditure(sheet: ReturnType<typeof fixture>["sheet"]) {
  return success(characterSheetResources(sheet, unitLibrary)).find(
    (resource) =>
      resource.tag === "useCountResource" &&
      resource.unitId === unitId("bard_bardic_inspiration"),
  )?.expended;
}
function loreLevelThreeChoices(): readonly CharacterBuildChoiceGain[] {
  const three = creation(3);
  const skills = three.draft.selections.choices.find(
    (choice) =>
      choice.kind === "unitChoice" &&
      choice.source.unitId === unitId("bard_bonus_proficiencies"),
  );
  if (skills === undefined || skills.kind !== "unitChoice")
    throw new Error("Expected canonical skill selection");
  return [
    {
      kind: "unitChoice",
      featureUnitId: bard,
      choiceKey: "class_subclass_choice",
      optionIds: [creationChoiceOptionId("subclass_bard_college_of_lore")],
    },
    {
      kind: "unitChoice",
      featureUnitId: unitId("bard_bonus_proficiencies"),
      choiceKey: "class_feature_proficiency_choice",
      optionIds: skills.options.map((option) => option.optionId),
    },
  ];
}
describe("Bard real-catalog SDK creation and class-level gain", () => {
  test("Lore6 selected Fireball and Sacred Flame have ordinary battle support", () => {
    const build = success(
      gain(creation(5).build, 6, [
        {
          kind: "preparedSpellAccess",
          featureUnitId: unitId("bard_magical_discoveries"),
          spellIds: [unitId("fireball"), unitId("sacred_flame")],
        },
      ]),
    );
    const support = characterBuildClassSpellBattleSupport({
      build,
      unitLibrary,
    });
    for (const spellId of [unitId("fireball"), unitId("sacred_flame")]) {
      expect(
        support.find((entry) => entry.spellId === spellId)?.admission.tag,
      ).toBe("admitted");
    }
  });
  test("plain class level gain cannot bypass newly required Spellcasting selections", () => {
    const five = creation(5).build;
    const result = advanceCharacterBuildClassLevel({
      build: five,
      unitLibrary,
      levelGain: {
        tag: "classLevelGain",
        classUnitId: bard,
        hitPointRule: { tag: "fixedHigherLevelGain" },
        gainedChoices: [
          {
            kind: "preparedSpellAccess",
            featureUnitId: unitId("bard_magical_discoveries"),
            spellIds: [unitId("fire_bolt"), unitId("aid")],
          },
        ],
      },
    });
    expect(Result.isFailure(result)).toBe(true);
    expect(
      success(
        gain(five, 6, [
          {
            kind: "preparedSpellAccess",
            featureUnitId: unitId("bard_magical_discoveries"),
            spellIds: [unitId("fire_bolt"), unitId("aid")],
          },
        ]),
      ).spellcasting?.sources[0]?.preparedSpells,
    ).toHaveLength(10);
  });
  test("Bard2 gains Lore3 and exactly three legal skills, retained by storage and sheet", () => {
    const two = creation(2).build;
    const choices = loreLevelThreeChoices();
    const advanced = success(gain(two, 3, choices));
    expect(
      advanced.proficiencyChoices.filter((choice) => choice.kind === "skill"),
    ).toHaveLength(6);
    const retained = success(
      retainCharacterBuild({ build: advanced, unitLibrary }),
    );
    expect(
      success(
        restoreCharacterBuild({
          retained: success(
            decodeStoredCharacterBuild(JSON.parse(JSON.stringify(retained))),
          ),
          unitLibrary,
        }),
      ).proficiencyChoices,
    ).toEqual(advanced.proficiencyChoices);
    expect(fixture(advanced).sheet.build.proficiencyChoices).toEqual(
      advanced.proficiencyChoices,
    );
    expect(
      gain(two, 3, [
        choices[0]!,
        {
          ...choices[1]!,
          kind: "unitChoice",
          featureUnitId: unitId("bard_bonus_proficiencies"),
          choiceKey: "class_feature_proficiency_choice",
          optionIds: [
            creationChoiceOptionId("history"),
            creationChoiceOptionId("history"),
            creationChoiceOptionId("medicine"),
          ],
        },
      ])._tag,
    ).toBe("Failure");
    expect(
      gain(two, 3, [
        choices[0]!,
        {
          kind: "unitChoice",
          featureUnitId: unitId("bard_bonus_proficiencies"),
          choiceKey: "class_feature_proficiency_choice",
          optionIds: [
            creationChoiceOptionId("history"),
            creationChoiceOptionId("medicine"),
            creationChoiceOptionId("invalid_skill"),
          ],
        },
      ])._tag,
    ).toBe("Failure");
  });
  test("Bard2 gains Lore3 Cutting Words and spends its shared Bardic Inspiration use", () => {
    const two = creation(2).build;
    const cuttingWords = unitId("bard_cutting_words");
    const bardicInspiration = unitId("bard_bardic_inspiration");
    expect(characterBuildFeatureUnitIds(two, unitLibrary)).not.toContain(
      cuttingWords,
    );
    const three = success(gain(two, 3, loreLevelThreeChoices()));
    expect(characterBuildFeatureUnitIds(three, unitLibrary)).toContain(
      cuttingWords,
    );
    const resources = success(
      characterSheetResources(fixture(three).sheet, unitLibrary),
    );
    expect(resources).not.toContainEqual(
      expect.objectContaining({ unitId: cuttingWords }),
    );
    const inspiration = resources.find(
      (resource) =>
        resource.tag === "useCountResource" &&
        resource.unitId === bardicInspiration,
    );
    if (inspiration === undefined || inspiration.tag !== "useCountResource")
      throw new Error("Expected the earned Bardic Inspiration pool.");

    function openHit(expended: number) {
      const bard = fixture(three, expended);
      const attackerId = combatantId("goblin:earned-cutting-words");
      const session = battleSessionFromSheets({
        battleIdText: "battle:earned-cutting-words",
        characters: [bard],
        monsters: [
          monsterBattleInput(
            attackerId,
            25,
            srdStatBlock(statBlockId("stat_block_goblin_warrior")),
          ),
        ],
      });
      const { state } = session;
      const subject = attackSubject(session, attackerId, "Scimitar");
      const target = requireHole(
        resolveBattleSubject({ state, subject, fills: [] }),
        "targetChoice",
      );
      const targeted = [
        attackTargetFill(target, attackerId, bard.combatantId, subject),
      ];
      const roll = requireHole(
        resolveBattleSubject({ state, subject, fills: targeted }),
        "attackRoll",
      );
      const result = resolveBattleSubject({
        state,
        subject,
        fills: [
          ...targeted,
          attackRollFill(roll, { total: 20, naturalD20: 20 }),
        ],
      });
      return { result, bardId: bard.combatantId };
    }

    const { result: pending, bardId } = openHit(Number(inspiration.count) - 1);
    if (
      pending.tag !== "needsHoles" ||
      pending.frontier.kind !== "interruptDecision"
    )
      throw new Error(
        "Expected earned Cutting Words during the attack-hit Reaction.",
      );
    const reaction = battleFrontierInterruptDecisionForState(pending.state);
    const choice = reaction?.choices.find(
      (candidate) =>
        candidate.kind === "reactionModifier" &&
        candidate.responderId === bardId &&
        candidate.modifier.kind === "attackRollReduction",
    );
    if (
      choice?.kind !== "reactionModifier" ||
      choice.modifier.reduction.kind !== "rolled" ||
      !("spends" in choice.modifier.reduction)
    )
      throw new Error("Expected Cutting Words to announce its resource spend.");
    const poolRef = choice.modifier.reduction.spends.resourcePoolRef;
    const usesInBattle = (state: typeof pending.state) =>
      characterResources(requireCharacterCombatant(state, bardId)).find(
        (resource) => resource.resourcePoolRef === poolRef,
      )?.usesRemaining;
    expect(usesInBattle(pending.state)).toBe(resourceCount(1));
    const reduction = requireHoleFromList(choice.initialHoles, "rolledDice");
    const afterReaction = resolveBattleInterrupt({
      state: pending.state,
      fill: {
        kind: "interruptDecision",
        holeId: pending.frontier.decisionHole.holeId,
        value: {
          kind: "resolve",
          responderId: bardId,
          choice: {
            kind: "reactionRollOrDamageReduction",
            procedureRef: choice.modifier.procedureRef,
            modifierKind: "attackRollReduction",
            fills: [damageRollFillWithGroups(reduction, [[1]])],
          },
        },
      },
    });
    if (afterReaction.tag === "invalid") throw new Error(afterReaction.message);
    expect(usesInBattle(afterReaction.state)).toBe(resourceCount(0));
    expect(
      requireHole(openHit(Number(inspiration.count)).result, "rolledDice").kind,
    ).toBe("rolledDice");
  });
  test("Bard4 gains Font5 and source-linked rest and no-action exchange use the existing pool", () => {
    const build = success(gain(creation(4).build, 5));
    expect(characterBuildFeatureUnitIds(build, unitLibrary)).toContain(
      unitId("bard_font_of_inspiration"),
    );
    const sheet = fixture(build, 1).sheet;
    const exchanged = success(
      exchangeCharacterSheetResource({
        sheet,
        unitLibrary,
        featureUnitId: unitId("bard_font_of_inspiration"),
        spend: { tag: "spellSlot", spellLevel: spellSlotLevel(1) },
      }),
    );
    for (const currentSheet of [sheet, exchanged]) {
      const resources = success(
        characterSheetResources(currentSheet, unitLibrary),
      );
      expect(
        resources.filter(
          (resource) =>
            resource.tag === "useCountResource" &&
            resource.unitId === unitId("bard_bardic_inspiration"),
        ),
      ).toHaveLength(1);
      expect(resources).not.toContainEqual(
        expect.objectContaining({ unitId: unitId("bard_font_of_inspiration") }),
      );
    }
    expect(expenditure(exchanged)).toBe(0);
    expect(
      characterSheetSpellSlots(exchanged)?.find((slot) => slot.spellLevel === 1)
        ?.expended,
    ).toBe(1);
    const slotState = characterSheetSpellSlotSourceState(sheet);
    if (slotState === undefined)
      throw new Error("Expected Bard ordinary slots");
    const depleted = success(
      replaceCharacterSheetSpellSlotSourceState({
        sheet,
        unitLibrary,
        spellSlotState: {
          ...slotState,
          ordinarySpellSlotExpenditures: [
            { spellLevel: spellSlotLevel(1), expended: resourceCount(4) },
          ],
        },
      }),
    );
    expect(
      exchangeCharacterSheetResource({
        sheet: depleted,
        unitLibrary,
        featureUnitId: unitId("bard_font_of_inspiration"),
        spend: { tag: "spellSlot", spellLevel: spellSlotLevel(1) },
      })._tag,
    ).toBe("Failure");
    expect(expenditure(depleted)).toBe(1);
    const started = success(startShortRest({ sheet }));
    const completion = success(
      finishShortRest({
        rest: started,
        restedTicks: CHARACTER_SHEET_SHORT_REST_TICKS,
      }),
    );
    expect(
      expenditure(success(completeShortRest({ completion, unitLibrary }))),
    ).toBe(0);
    const longRest = success(
      startLongRest({ sheet, timing: { tag: "noPriorLongRest" } }),
    );
    const longCompletion = success(
      finishLongRest({
        rest: longRest,
        restedTicks: CHARACTER_SHEET_LONG_REST_BASE_TICKS,
      }),
    );
    expect(
      expenditure(
        success(completeLongRest({ completion: longCompletion, unitLibrary })),
      ),
    ).toBe(0);
    expect(
      exchangeCharacterSheetResource({
        sheet: exchanged,
        unitLibrary,
        featureUnitId: unitId("bard_font_of_inspiration"),
        spend: { tag: "spellSlot", spellLevel: spellSlotLevel(1) },
      })._tag,
    ).toBe("Failure");
    expect(
      exchangeCharacterSheetResource({
        sheet,
        unitLibrary,
        featureUnitId: unitId("bard_bardic_inspiration"),
        spend: { tag: "spellSlot", spellLevel: spellSlotLevel(1) },
      })._tag,
    ).toBe("Failure");
  });
  test("Lore5 gains two always-prepared spells at6, replaces one at7 and retains canonical access into battle", () => {
    const choice: CharacterBuildChoiceGain = {
      kind: "preparedSpellAccess",
      featureUnitId: unitId("bard_magical_discoveries"),
      spellIds: [unitId("fire_bolt"), unitId("revivify")],
    };
    const five = creation(5).build;
    const six = success(gain(five, 6, [choice]));
    const seven = success(
      gain(six, 7, [
        { ...choice, spellIds: [unitId("fire_bolt"), unitId("aid")] },
      ]),
    );
    const sheet = fixture(seven);
    expect(
      characterSheetClassFeaturePreparedSpellAccessesForBuild({
        build: seven,
        unitLibrary,
      }),
    ).toContainEqual({
      sourceUnitId: unitId("bard_magical_discoveries"),
      spellIds: [unitId("fire_bolt"), unitId("aid")],
    });
    const retained = success(
      retainCharacterBuild({ build: seven, unitLibrary }),
    );
    expect(
      success(
        restoreCharacterBuild({
          retained: success(
            decodeStoredCharacterBuild(JSON.parse(JSON.stringify(retained))),
          ),
          unitLibrary,
        }),
      ).features,
    ).toEqual(seven.features);
    for (const invalidChoice of [
      { ...choice, featureUnitId: unitId("bard_bardic_inspiration") },
      {
        ...choice,
        spellIds: [unitId("fire_bolt"), unitId("mass_cure_wounds")],
      },
    ]) {
      const tampered = success(
        decodeStoredCharacterBuild({
          ...retained,
          development: {
            ...retained.development,
            levelGains: retained.development.levelGains.map((entry, index) =>
              index === 0
                ? {
                    ...entry,
                    gain: { ...entry.gain, gainedChoices: [invalidChoice] },
                  }
                : entry,
            ),
          },
        }),
      );
      expect(
        restoreCharacterBuild({ retained: tampered, unitLibrary }),
      ).toMatchObject({
        _tag: "Failure",
        failure: { tag: "invalidLevelGain", characterLevel: 6 },
      });
    }
    const session = battleSessionFromSheets({
      battleIdText: "battle:lore-spell-access",
      characters: [sheet],
      monsters: [],
    });
    expect(session.context.characters.has(sheet.combatantId)).toBe(true);
    expect(
      gain(six, 7, [
        { ...choice, spellIds: [unitId("cure_wounds"), unitId("aid")] },
      ])._tag,
    ).toBe("Failure");
    expect(
      gain(five, 6, [
        { ...choice, spellIds: [unitId("fire_bolt"), unitId("fire_bolt")] },
      ])._tag,
    ).toBe("Failure");
    expect(
      gain(five, 6, [
        { ...choice, spellIds: [unitId("eldritch_blast"), unitId("aid")] },
      ])._tag,
    ).toBe("Failure");
    expect(
      gain(five, 6, [
        {
          ...choice,
          spellIds: [unitId("fire_bolt"), unitId("mass_cure_wounds")],
        },
      ])._tag,
    ).toBe("Failure");
    expect(gain(five, 6)).toMatchObject({
      failure: { code: "invalidPreparedSpellAccessGain" },
    });
    const source = unitLibrary.getUnit(unitId("bard_magical_discoveries"));
    if (Option.isNone(source) || source.value.kind !== "class_feature")
      throw new Error("Expected source");
    expect(
      eligibleChosenPreparedSpellIds({
        feature: source.value,
        classLevel: 6,
        unitLibrary,
      }),
    ).not.toContain(unitId("mass_cure_wounds"));
  });
});
