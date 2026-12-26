import { Result } from "effect";
import { describe, expect, expectTypeOf, test } from "vitest";
import {
  classUnitIdFromUnitId,
  finalizeCharacterDraft,
  creationChoiceOptionId,
  warlockLevelGain,
  advanceCharacterBuildClassLevel,
  type CharacterBuild,
  type CharacterBuildClassLevelGain,
} from "@dnd/character-creation-runtime";
import {
  characterClassLevel,
  statBlockId,
  unitId,
  type StatBlockId,
} from "@dnd/shared/game-facts";
import {
  Hp,
  resourceCount,
  spellSlotLevel,
  type DamageType,
} from "@dnd/shared/types";
import {
  buildFor,
  listPreparedSpellGainForNextLevel,
  unitLibrary,
  wizardSpellcastingGainChoicesForBuild,
} from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  advanceCharacterSheetClassLevel,
  characterSheetId,
  convertFontOfMagicSorceryPointsToSpellSlot,
  parseCharacterSheet,
  parseCharacterSheetRetainedCompanionId,
  rebuildCharacterSheet,
  retainCharacterSheet,
  type CharacterSheet,
} from "./index.ts";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "../../character-creation-runtime/src/supported-progression-fill.test-support.ts";
import {
  retainedPlayState,
  rebuildRetainedCharacterSheet,
} from "./sheet-lifecycle.ts";
import type { StoredCharacterSheet } from "./stored-character-sheet.ts";
import {
  CLASS_CANTRIP_CHOICE_KEY,
  CLASS_PREPARED_SPELL_CHOICE_KEY,
} from "../../character-creation-runtime/src/phase1-manifest.ts";
import { parseCharacterProgressionShape } from "../../character-creation-runtime/src/character-progression-algebra.ts";
import {
  classLevelPathGain,
  createClassLevelPathBuild,
} from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { warlockLevelPathScenario } from "../../character-creation-runtime/src/warlock-level-path-scenario.test-support.ts";
import { druidWarlockCircleLandBookBuild } from "./test-support.test-support.ts";
import { success } from "./prepared-spell-rest-replacement.test-support.ts";

type Keys<T> = T extends unknown ? keyof T : never;
type PlayKeys = Exclude<
  Keys<CharacterSheet | StoredCharacterSheet>,
  "tag" | "build"
>;

function classId(name: string) {
  return success(
    classUnitIdFromUnitId({
      unitLibrary,
      classUnitId: unitId(`class_${name}`),
    }),
  );
}

function plainGain(name: string): CharacterBuildClassLevelGain {
  return {
    tag: "classLevelGain",
    classUnitId: classId(name),
    hitPointRule: { tag: "fixedHigherLevelGain" },
  };
}

function listGain(build: CharacterBuild): CharacterBuildClassLevelGain {
  return {
    tag: "classLevelGainWithListPreparedSpellcasting",
    classUnitId: build.progression.startingClass,
    hitPointRule: { tag: "fixedHigherLevelGain" },
    preparedSpellcasting: listPreparedSpellGainForNextLevel({
      build,
      classUnitId: build.progression.startingClass,
      unitLibrary,
    }),
  };
}

function woundedSheet(build: CharacterBuild): CharacterSheet {
  return success(
    rebuildCharacterSheet({
      characterId: characterSheetId("character:gain-carry"),
      build,
      unitLibrary,
      currentHp: Hp(3),
      tempHp: Hp(4),
      hitPointMaximumReduction: Hp(2),
      exhaustionLevel: 2,
      conditions: ["poisoned", "prone"],
      heroicInspiration: { tag: "available" },
      spentHitDice: [
        {
          classUnitId: build.progression.startingClass,
          spent: resourceCount(1),
        },
      ],
      companion: {
        tag: "retainedOneAtATime",
        companion: {
          companionId: success(
            parseCharacterSheetRetainedCompanionId("companion:gain"),
          ),
          protocol: { tag: "ordinaryFamiliarLikeOneAtATime" },
          manifestation: {
            tag: "disappearedAtZeroHitPoints",
            selectedForm: { tag: "normalNamedForm", formId: "cat" },
            creatureTypeOverride: "fey",
            resolvedStatBlockId: statBlockId("stat_block_cat"),
          },
        },
      },
    }),
  );
}

function playFacts(sheet: CharacterSheet) {
  const { build: _build, ...facts } = sheet;
  return facts;
}

function assertCarries(
  sheet: CharacterSheet,
  levelGain: CharacterBuildClassLevelGain,
) {
  const snapshot = structuredClone(sheet);
  const advanced = success(
    advanceCharacterSheetClassLevel({ sheet, levelGain, unitLibrary }),
  );
  // This oracle enumerates no production projection: even a field omitted by both
  // restore and gain must remain equal to the independent, populated live snapshot.
  expect(playFacts(advanced)).toStrictEqual(playFacts(snapshot));
  expect(sheet).toStrictEqual(snapshot);
  const saved = success(retainCharacterSheet({ sheet: advanced, unitLibrary }));
  expect(success(parseCharacterSheet(saved, unitLibrary))).toStrictEqual(
    advanced,
  );
  return advanced;
}

function tomeBuild(level: number) {
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:level-gain-tome",
    unitLibrary,
    progression: testProgression(unitLibrary, unitId("class_warlock"), level),
    fixtureOptionIds: ({ choiceKey }) =>
      choiceKey === "eldritch_invocations"
        ? [
            "pact_of_the_tome",
            "armor_of_shadows",
            "eldritch_mind",
            "devils_sight",
            "fiendish_vigor",
          ].map(creationChoiceOptionId)
        : choiceKey === CLASS_PREPARED_SPELL_CHOICE_KEY
          ? [
              "charm_person",
              "hex",
              "hideous_laughter",
              "hold_person",
              "invisibility",
              "misty_step",
              "fly",
              "vampiric_touch",
              "blight",
            ].map(creationChoiceOptionId)
          : choiceKey === CLASS_CANTRIP_CHOICE_KEY
            ? ["eldritch_blast", "chill_touch", "poison_spray"].map(
                creationChoiceOptionId,
              )
            : undefined,
  });
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready") throw new Error(JSON.stringify(finalized));
  return finalized.build;
}

describe("gaining a class level on a live Character Sheet", () => {
  test("the inferred carry keys cover every field of every live and stored variant", () => {
    expectTypeOf<
      keyof ReturnType<typeof retainedPlayState>
    >().toEqualTypeOf<PlayKeys>();
  });

  test("a wounded Fighter keeps every live fact while gaining a level", () => {
    const sheet = woundedSheet(buildFor("fighter", 1));
    const spent: CharacterSheet = {
      ...sheet,
      resourceExpenditures: [
        {
          tag: "useCountResource",
          unitId: unitId("fighter_second_wind"),
          expended: resourceCount(1),
        },
      ],
    };
    const advanced = assertCarries(spent, plainGain("fighter"));
    expect(advanced.build.progression).not.toEqual(sheet.build.progression);
  });

  test.each([
    {
      tag: "zero",
      tempHp: Hp(4),
      lifecycle: {
        tag: "unstable",
        deathSaves: {
          successes: 1,
          failures: 2,
        },
      },
    },
    { tag: "knockedOut", tempHp: Hp(4) },
  ] as const)(
    "level gain keeps $tag HP without healing or clearing its lifecycle",
    (hitPoints) => {
      const saved = success(
        retainCharacterSheet({
          sheet: woundedSheet(buildFor("fighter", 1)),
          unitLibrary,
        }),
      );
      const sheet = success(
        parseCharacterSheet(
          { ...saved, sheet: { ...saved.sheet, hitPoints } },
          unitLibrary,
        ),
      );
      assertCarries(sheet, plainGain("fighter"));
    },
  );

  test("a Wizard retains ordinary slot spending and Arcane Recovery use", () => {
    const before = woundedSheet(buildFor("wizard", 5));
    if (before.spellSlotExpenditures === undefined)
      throw new Error("Expected Wizard slot state");
    const sheet: CharacterSheet = {
      ...before,
      spellSlotExpenditures: [
        { spellLevel: spellSlotLevel(1), expended: resourceCount(2) },
      ],
      createdSpellSlots: [],
      restFeatureUses: [
        {
          tag: "resourceRecovery",
          featureUnitId: unitId("wizard_arcane_recovery"),
          usedSinceLongRest: true,
        },
      ],
    };
    assertCarries(sheet, {
      ...plainGain("wizard"),
      gainedChoices: wizardSpellcastingGainChoicesForBuild(sheet.build),
    });
  });

  test("a Sorcerer retains created slots with their point expenditures and recipient rest lockout", () => {
    const created = success(
      convertFontOfMagicSorceryPointsToSpellSlot({
        sheet: woundedSheet(buildFor("sorcerer", 6)),
        unitLibrary,
        spellLevel: spellSlotLevel(2),
      }),
    );
    if (created.spellSlotExpenditures === undefined)
      throw new Error("Expected Sorcerer slot state");
    const sheet: CharacterSheet = {
      ...created,
      restFeatureUses: [
        {
          tag: "spellRecipientRestLockout",
          spellId: unitId("prayer_of_healing"),
          usedSinceLongRest: true,
        },
      ],
    };
    const advanced = assertCarries(sheet, listGain(sheet.build));
    expect(advanced.createdSpellSlots).toEqual([
      { spellLevel: 2, count: 1, expended: 0 },
    ]);
    expect(advanced.resourceExpenditures.length).toBeGreaterThan(0);
  });

  test("a Druid keeps known forms and its chosen land when neither is acquired", () => {
    const build = buildFor("druid", 5);
    const sheet = success(
      rebuildCharacterSheet({
        characterId: characterSheetId("character:druid-gain"),
        build,
        unitLibrary,
        currentHp: Hp(7),
        tempHp: Hp(2),
        hitPointMaximumReduction: Hp(0),
        conditions: [],
        companion: { tag: "none" },
        druidCircleLand: { land: "polar" },
        druidWildShapeKnownFormStatBlockIds: [
          "rat",
          "cat",
          "frog",
          "weasel",
          "wolf",
          "ape",
        ].map((id) => statBlockId(`stat_block_${id}`)),
      }),
    );
    assertCarries(sheet, listGain(build));
  });

  test("a Warlock retains Pact spending, companion, and all wounded play facts", () => {
    const base = woundedSheet(tomeBuild(5));
    if (base.spellSlotExpenditures === undefined)
      throw new Error("Expected Warlock slot state");
    const sheet: CharacterSheet = {
      ...base,
      pactSlotExpenditure: { expended: resourceCount(1) },
    };
    const nextSource = tomeBuild(6).spellcasting?.sources.find(
      (source) => source.sourceUnitId === classId("warlock"),
    );
    const oldSource = sheet.build.spellcasting?.sources.find(
      (source) => source.sourceUnitId === classId("warlock"),
    );
    if (nextSource === undefined || oldSource === undefined)
      throw new Error("Expected Pact Magic sources");
    const gain = success(
      warlockLevelGain({
        unitLibrary,
        classUnitId: classId("warlock"),
        hitPointRule: { tag: "fixedHigherLevelGain" },
        gainedInvocations: [],
        pactMagic: {
          gainedCantrips: [],
          gainedPreparedSpells: nextSource.preparedSpells.filter(
            (spell) => !oldSource.preparedSpells.includes(spell),
          ),
        },
      }),
    );
    assertCarries(sheet, gain);
  });

  test("the shared projection preserves an absent Book in a supplied supported build; strict restore requires its presence fact", () => {
    // Canonical creation currently records Tome ownership without constructing
    // Book spell access. This exercises the existing book projection fixture,
    // not a claim that canonical level gain acquires that unsupported access.
    const base = woundedSheet(tomeBuild(5));
    if (base.build.spellcasting === undefined)
      throw new Error("Expected Pact Magic");
    const book = druidWarlockCircleLandBookBuild().spellcasting?.sources.find(
      (source) => source.bookOfShadows !== undefined,
    )?.bookOfShadows;
    if (book === undefined)
      throw new Error("Expected existing Book fixture access");
    const priorAccess = new Set(
      base.build.spellcasting.sources.flatMap((source) => [
        ...source.cantrips,
        ...source.preparedSpells,
      ]),
    );
    expect(
      [...book.cantrips, ...book.ritualSpells].filter((id) =>
        priorAccess.has(id),
      ),
    ).toEqual([]);
    const build: CharacterBuild = {
      ...base.build,
      spellcasting: {
        ...base.build.spellcasting,
        sources: [
          { ...base.build.spellcasting.sources[0], bookOfShadows: book },
          ...base.build.spellcasting.sources
            .slice(1)
            .map((source) => ({ ...source, bookOfShadows: book })),
        ],
      },
    };
    const sheet = success(
      rebuildCharacterSheet({
        characterId: base.characterId,
        build,
        unitLibrary,
        currentHp: Hp(3),
        tempHp: Hp(4),
        hitPointMaximumReduction: Hp(2),
        conditions: ["poisoned"],
        companion: base.companion,
        bookOfShadowsPresence: { tag: "notOnPerson" },
      }),
    );
    const snapshot = structuredClone(sheet);
    const projected = success(
      rebuildRetainedCharacterSheet({
        kind: "gain",
        retained: sheet,
        build,
        choices: {},
        unitLibrary,
      }),
    );
    expect(playFacts(projected)).toStrictEqual(playFacts(snapshot));
    const acquired = success(
      rebuildRetainedCharacterSheet({
        kind: "gain",
        retained: base,
        build,
        choices: {},
        unitLibrary,
      }),
    );
    expect(acquired.bookOfShadowsPresence).toEqual({ tag: "onPerson" });
    const { bookOfShadowsPresence: _priorBook, ...priorFacts } =
      playFacts(base);
    const { bookOfShadowsPresence: _newBook, ...acquiredFacts } =
      playFacts(acquired);
    expect(acquiredFacts).toStrictEqual(priorFacts);
    const canonicalSave = success(
      retainCharacterSheet({ sheet: base, unitLibrary }),
    );
    if (canonicalSave.sheet.spellSlotExpenditures === undefined)
      throw new Error("Expected stored Pact Magic slot state");
    const retained: StoredCharacterSheet = {
      ...canonicalSave.sheet,
      bookOfShadowsPresence: { tag: "notOnPerson" as const },
    };
    expect(
      success(
        rebuildRetainedCharacterSheet({
          kind: "restore",
          retained,
          build,
          unitLibrary,
        }),
      ).bookOfShadowsPresence,
    ).toEqual({ tag: "notOnPerson" });
    expect(
      rebuildRetainedCharacterSheet({
        kind: "restore",
        retained: canonicalSave.sheet,
        build,
        unitLibrary,
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Character Sheet Book of Shadows presence must match the selected build.",
      },
    });
  });

  test("the shared gain projection initializes a first caster's slot arrays while strict restore rejects their absence", () => {
    const sheet = woundedSheet(buildFor("fighter", 1));
    const draft = completeSupportedProgressionDraft({
      draftId: "draft:first-caster-projection",
      unitLibrary,
      progression: success(
        parseCharacterProgressionShape({
          startingClass: classId("fighter"),
          advancements: [
            {
              classUnitId: classId("wizard"),
              hitPointRule: { tag: "fixedHigherLevelGain" },
            },
          ],
        }),
      ),
    });
    const finalized = finalizeCharacterDraft({ draft, unitLibrary });
    if (finalized.tag !== "ready") throw new Error(JSON.stringify(finalized));
    const build = finalized.build;
    const gained = success(
      rebuildRetainedCharacterSheet({
        kind: "gain",
        retained: sheet,
        build,
        choices: {},
        unitLibrary,
      }),
    );
    expect(gained.spellSlotExpenditures).toEqual([]);
    expect(gained.createdSpellSlots).toEqual([]);
    const {
      build: _oldBuild,
      spellSlotExpenditures: _ordinary,
      createdSpellSlots: _created,
      pactSlotExpenditure: _pact,
      bookOfShadowsPresence: _book,
      ...oldState
    } = sheet;
    const {
      build: _nextBuild,
      spellSlotExpenditures: _nextOrdinary,
      createdSpellSlots: _nextCreated,
      pactSlotExpenditure: _nextPact,
      bookOfShadowsPresence: _nextBook,
      ...newState
    } = gained;
    expect(newState).toStrictEqual(oldState);
    const saved = success(retainCharacterSheet({ sheet, unitLibrary }));
    expect(
      rebuildRetainedCharacterSheet({
        kind: "restore",
        retained: saved.sheet,
        build,
        unitLibrary,
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Spellcasting Character Sheet requires ordinary and created Spell Slot state.",
      },
    });
  });

  test.each([
    [
      { druidCircleLandChoice: "polar" },
      "Choose Circle of the Land at the level gain only when the feature is gained; later changes require a Long Rest.",
    ],
    [
      { fiendishResilienceDamageType: "cold" },
      "Choose Fiendish Resilience at the level gain only when the feature is gained; later changes require a Short or Long Rest.",
    ],
    [
      { druidWildShapeKnownFormStatBlockIds: [] },
      "Choose Wild Shape known forms at the level gain only when the known-form count increases.",
    ],
  ] as const)(
    "level gain rejects an unsolicited acquisition choice %j without changing the sheet",
    (choices, message) => {
      const sheet = woundedSheet(buildFor("fighter", 1));
      const snapshot = structuredClone(sheet);
      expect(
        advanceCharacterSheetClassLevel({
          sheet,
          levelGain: plainGain("fighter"),
          unitLibrary,
          ...choices,
        }),
      ).toMatchObject({ failure: { message } });
      expect(sheet).toStrictEqual(snapshot);
    },
  );

  test("a Fiend Warlock who gains level 10 must choose the first Fiendish Resilience type, never Force", () => {
    const before = woundedSheet(
      createClassLevelPathBuild(warlockLevelPathScenario, unitLibrary, 9),
    );
    if (before.spellSlotExpenditures === undefined)
      throw new Error("Expected Pact Magic slot state");
    const sheet: CharacterSheet = {
      ...before,
      pactSlotExpenditure: { expended: resourceCount(2) },
    };
    const levelGain = success(
      classLevelPathGain(warlockLevelPathScenario, unitLibrary, 10),
    );
    const gains = (fiendishResilienceDamageType?: DamageType) =>
      advanceCharacterSheetClassLevel({
        sheet,
        levelGain,
        unitLibrary,
        ...(fiendishResilienceDamageType === undefined
          ? {}
          : { fiendishResilienceDamageType }),
      });
    expect(gains()).toMatchObject({
      failure: {
        message:
          "Choose fiendishResilienceDamageType at the level gain when Fiendish Resilience is gained: acid, bludgeoning, cold, fire, lightning, necrotic, piercing, poison, psychic, radiant, slashing, thunder.",
      },
    });
    expect(gains("force")).toMatchObject({
      failure: {
        message:
          "Fiendish Resilience damage type must be a non-Force damage type.",
      },
    });
    const ten = success(gains("cold"));
    expect(playFacts(ten)).toStrictEqual({
      ...playFacts(sheet),
      fiendishResilience: { damageType: "cold" },
    });
    // The next gain carries the type by the same list as this restore.
    const saved = success(retainCharacterSheet({ sheet: ten, unitLibrary }));
    expect(success(parseCharacterSheet(saved, unitLibrary))).toStrictEqual(ten);
  });

  test("a Druid who gains Wild Shape names every known form, and more forms never replace a known one", () => {
    const forms = (...names: readonly string[]) =>
      names.map((name) => statBlockId(`stat_block_${name}`));
    const known = forms("rat", "cat", "frog", "weasel");
    const one = woundedSheet(buildFor("druid", 1));
    const gainsTwo = (chosen?: readonly StatBlockId[]) =>
      advanceCharacterSheetClassLevel({
        sheet: one,
        levelGain: listGain(one.build),
        unitLibrary,
        ...(chosen === undefined
          ? {}
          : { druidWildShapeKnownFormStatBlockIds: chosen }),
      });
    const fourForms =
      "Choose druidWildShapeKnownFormStatBlockIds at the level gain: all 4 distinct beast forms that the Druid knows from this level on. Each has Challenge Rating at most 0.25; Fly Speed is forbidden.";
    const refusal = (result: ReturnType<typeof gainsTwo>) =>
      Result.isFailure(result) ? result.failure.message : undefined;
    expect(refusal(gainsTwo())).toContain(fourForms);
    expect(refusal(gainsTwo(known.slice(1)))).toContain(
      `Wild Shape known forms must match the Druid's known-form count. ${fourForms}`,
    );
    expect(
      refusal(gainsTwo([...known.slice(1), ...forms("brown_bear")])),
    ).toContain(
      `stat_block_brown_bear: Wild Shape known forms cannot exceed the Druid's maximum Challenge Rating. ${fourForms}`,
    );
    expect(playFacts(success(gainsTwo(known)))).toStrictEqual({
      ...playFacts(one),
      druidWildShapeKnownForms: { statBlockIds: known },
    });

    const three = success(
      rebuildCharacterSheet({
        characterId: characterSheetId("character:druid-forms"),
        build: buildFor("druid", 3),
        unitLibrary,
        currentHp: Hp(3),
        tempHp: Hp(0),
        hitPointMaximumReduction: Hp(0),
        conditions: [],
        companion: { tag: "none" },
        druidCircleLand: { land: "polar" },
        druidWildShapeKnownFormStatBlockIds: known,
      }),
    );
    const gainsFour = (
      chosen: readonly StatBlockId[],
      land: { readonly druidCircleLandChoice?: "arid" } = {},
    ) =>
      advanceCharacterSheetClassLevel({
        ...land,
        sheet: three,
        levelGain: {
          ...listGain(three.build),
          gainedChoices: [
            {
              kind: "feat",
              featureUnitId: unitId("druid_ability_score_improvement_l4"),
              grantLevel: characterClassLevel(4),
              selectedFeatUnitId: unitId("feat_ability_score_improvement"),
              abilityScoreIncreaseOptionId: creationChoiceOptionId(
                "ability_score:wis:+2:max20",
              ),
            },
          ],
        },
        unitLibrary,
        druidWildShapeKnownFormStatBlockIds: chosen,
      });
    expect(
      refusal(gainsFour([...known.slice(1), ...forms("wolf", "ape", "crab")])),
    ).toContain("A level gain replaces no known form.");
    expect(
      refusal(
        gainsFour([...known, ...forms("wolf", "ape")], {
          druidCircleLandChoice: "arid",
        }),
      ),
    ).toBe(
      "Choose Circle of the Land at the level gain only when the feature is gained; later changes require a Long Rest.",
    );
    expect(
      success(gainsFour([...known, ...forms("wolf", "ape")]))
        .druidWildShapeKnownForms,
    ).toEqual({ statBlockIds: [...known, ...forms("wolf", "ape")] });
  });

  test("a Druid who becomes a Circle of the Land Druid must choose the first land", () => {
    const two = success(
      rebuildCharacterSheet({
        characterId: characterSheetId("character:druid-land"),
        build: buildFor("druid", 2),
        unitLibrary,
        currentHp: Hp(3),
        tempHp: Hp(0),
        hitPointMaximumReduction: Hp(0),
        conditions: [],
        companion: { tag: "none" },
        druidWildShapeKnownFormStatBlockIds: [
          "rat",
          "cat",
          "frog",
          "weasel",
        ].map((name) => statBlockId(`stat_block_${name}`)),
      }),
    );
    const input = {
      sheet: two,
      levelGain: {
        ...listGain(two.build),
        gainedChoices: [
          {
            kind: "unitChoice",
            featureUnitId: unitId("class_druid"),
            choiceKey: "class_subclass_choice",
            optionIds: [
              creationChoiceOptionId("subclass_druid_circle_of_the_land"),
            ],
          },
        ],
      } as const,
      unitLibrary,
    };
    expect(advanceCharacterSheetClassLevel(input)).toMatchObject({
      failure: {
        message:
          "Choose druidCircleLandChoice at the level gain when Circle of the Land is gained: arid, polar, temperate, tropical.",
      },
    });
    expect(
      success(
        advanceCharacterSheetClassLevel({
          ...input,
          druidCircleLandChoice: "polar",
        }),
      ).druidCircleLand,
    ).toEqual({ land: "polar" });
  });

  test("a rejected build gain exposes the same advancement code and cause to SDK callers", () => {
    const sheet = woundedSheet(buildFor("fighter", 2));
    const levelGain = plainGain("fighter");
    const build = advanceCharacterBuildClassLevel({
      build: sheet.build,
      levelGain,
      unitLibrary,
    });
    expect(build).toMatchObject({
      _tag: "Failure",
      failure: { code: "invalidClassLevelChoices" },
    });
    expect(
      advanceCharacterSheetClassLevel({ sheet, levelGain, unitLibrary }),
    ).toStrictEqual(build);
  });

  test("restore still rejects missing caster arrays", () => {
    const sheet = woundedSheet(buildFor("wizard", 5));
    const saved = success(retainCharacterSheet({ sheet, unitLibrary }));
    for (const field of [
      "spellSlotExpenditures",
      "createdSpellSlots",
    ] as const) {
      const missing = structuredClone(saved);
      delete missing.sheet[field];
      expect(parseCharacterSheet(missing, unitLibrary)).toMatchObject({
        _tag: "Failure",
      });
    }
  });
});
