import { characterClassLevel, unitId } from "@dnd/shared/game-facts";
import { DieRollResult } from "@dnd/shared/types";
import { Array, Option, Result } from "effect";
import { expect, test } from "vitest";
import {
  advanceCharacterBuildClassLevel,
  CHARACTER_CREATION_SUPPORT_PROFILE,
  applyAttackRollDefenseSelection,
  applyWeaponMasterySelection,
  weaponMasteryLevelGain,
  characterBuildHitPoints,
  creationChoiceOptionId,
  decodeStoredCharacterBuild,
  finalizeCharacterDraft,
  longRestPreparationSource,
  replaceCharacterBuildPreparedSpell,
  restoreCharacterBuild,
  retainCharacterBuild,
  type CharacterBuild,
  type CharacterBuildClassLevelGain,
  type StoredCharacterBuild,
} from "./index.ts";
import { advanceWithRequiredClassChoices } from "./class-level-gain-required-choices.test-support.ts";
import { characterBuildFeaturesWithWeaponMasterySelections } from "./mutable-class-choices.ts";
import {
  BACKGROUND_EQUIPMENT_CHOICE_KEY,
  CLASS_EQUIPMENT_CHOICE_KEY,
  CLASS_PREPARED_SPELL_CHOICE_KEY,
  CLASS_SUBCLASS_CHOICE_KEY,
  EQUIPMENT_PURCHASE_CHOICE_KEY,
} from "./phase1-manifest.ts";
import {
  completeSupportedProgressionDraft,
  testProgression,
  testUnitChoiceSourceKey,
} from "./supported-progression-fill.test-support.ts";
import {
  buildFor,
  unitLibrary,
  wizardSpellcastingGainChoicesForBuild,
} from "./repeated-feat-grants.test-support.ts";

function success<A, E>(result: Result.Result<A, E>): A {
  if (Result.isFailure(result)) throw new Error(JSON.stringify(result.failure));
  return result.success;
}

function retain(build: CharacterBuild): StoredCharacterBuild {
  return success(retainCharacterBuild({ build, unitLibrary }));
}

function restore(retained: StoredCharacterBuild) {
  return restoreCharacterBuild({ retained, unitLibrary });
}

test("creation and successive gains retain decisions and derive the same mixed Hit Point history", () => {
  const starting = buildFor("fighter", 1);
  const fixed = {
    tag: "classLevelGain",
    classUnitId: starting.progression.startingClass,
    hitPointRule: { tag: "fixedHigherLevelGain" },
  } as const satisfies CharacterBuildClassLevelGain;
  const rolled = {
    ...fixed,
    gainedChoices: [
      {
        kind: "unitChoice",
        featureUnitId: fixed.classUnitId,
        choiceKey: CLASS_SUBCLASS_CHOICE_KEY,
        optionIds: [creationChoiceOptionId("subclass_fighter_champion")],
      },
    ],
    hitPointRule: {
      tag: "rolledHigherLevelGain",
      hitDieResult: DieRollResult(4),
    },
  } as const satisfies CharacterBuildClassLevelGain;
  const second = success(
    advanceCharacterBuildClassLevel({
      build: starting,
      unitLibrary,
      levelGain: fixed,
    }),
  );
  const saved = retain(second);
  expect(
    restore({
      ...saved,
      development: {
        ...saved.development,
        levelGains: [{ gain: fixed, preparedSpellIdsBeforeGain: [] }],
      },
    }),
  ).toMatchObject({
    _tag: "Failure",
    failure: { tag: "invalidLevelGainPreparation", characterLevel: 2 },
  });
  const restored = success(
    restore(
      success(decodeStoredCharacterBuild(JSON.parse(JSON.stringify(saved)))),
    ),
  );
  expect(restored).toEqual(second);
  expect(restored.development.levelGains).toEqual([{ gain: fixed }]);
  expect(restored.development.creation).toEqual(starting.development.creation);
  expect(saved).not.toHaveProperty("progression");
  expect(saved).not.toHaveProperty("abilityScores");
  const third = success(
    advanceCharacterBuildClassLevel({
      build: restored,
      unitLibrary,
      levelGain: rolled,
    }),
  );
  const secondRestoration = success(restore(retain(third)));
  expect(secondRestoration.development.levelGains).toEqual([
    { gain: fixed },
    { gain: rolled },
  ]);
  expect(characterBuildHitPoints(secondRestoration, unitLibrary)).toEqual(
    characterBuildHitPoints(third, unitLibrary),
  );
});

test("complete creation rejects missing required choices and options outside their source", () => {
  const retained = retain(buildFor("fighter", 1));
  const { creation } = retained.development;
  const skills = creation.choices.find(
    ({ source }) =>
      source.tag === "unitChoice" &&
      source.choiceKey === "class_skill_proficiency_choice",
  );
  if (skills === undefined || skills.source.tag !== "unitChoice")
    throw new Error("Fighter fixture needs the class skill selection.");
  const restoreWithChoices = (choices: typeof creation.choices) =>
    restore({
      ...retained,
      development: {
        ...retained.development,
        creation: { ...creation, choices },
      },
    });
  expect(
    restoreWithChoices(creation.choices.filter((choice) => choice !== skills)),
  ).toMatchObject({
    _tag: "Failure",
    failure: { tag: "missingCreationChoices", sources: [skills.source] },
  });
  const invalid = {
    source: skills.source,
    optionIds: [
      creationChoiceOptionId("synthetic_invalid_skill"),
      ...skills.optionIds.slice(1),
    ],
  } as const;
  expect(
    restoreWithChoices(
      creation.choices.map((choice) => (choice === skills ? invalid : choice)),
    ),
  ).toMatchObject({
    _tag: "Failure",
    failure: { tag: "invalidCreationChoices", choices: [invalid] },
  });
});

test("one selected weapon satisfies the initial loadout with two owned alternatives", () => {
  const fighter = unitId("class_fighter");
  const draft = completeSupportedProgressionDraft({
    draftId: "fixture:fighter-owned-alternative-loadout",
    unitLibrary,
    progression: testProgression(unitLibrary, fighter, 1),
    preferredOptionIdsBySource: {
      [testUnitChoiceSourceKey(fighter, CLASS_EQUIPMENT_CHOICE_KEY)]: [
        creationChoiceOptionId("option_c"),
      ],
      [testUnitChoiceSourceKey(
        unitId("background_soldier"),
        BACKGROUND_EQUIPMENT_CHOICE_KEY,
      )]: [creationChoiceOptionId("option_b")],
      [testUnitChoiceSourceKey(fighter, EQUIPMENT_PURCHASE_CHOICE_KEY)]: [
        creationChoiceOptionId("weapon_longsword"),
        creationChoiceOptionId("weapon_flail"),
      ],
    },
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready") throw new Error(JSON.stringify(result));
  const retained = retain(result.build);
  expect(retained.development.creation.equipment.selectedUnitIds).toEqual([
    "weapon_longsword",
    "weapon_flail",
  ]);
  expect(
    retained.development.creation.choices.filter(
      ({ source }) => source.tag === "loadout" && source.slot === "weapon",
    ),
  ).toHaveLength(1);
  expect(success(restore(retained))).toEqual(result.build);
  expect(
    restore({
      ...retained,
      equipment: { ...retained.equipment, owned: [] },
    }),
  ).toMatchObject({
    _tag: "Failure",
    failure: {
      tag: "invalidRetainedEquipment",
      causes: expect.arrayContaining([
        {
          tag: "equipmentItemNotOwned",
          itemId: result.build.equipment.loadout.weapon?.itemId,
          nextAction: "useOwnedCatalogItemReference",
        },
      ]),
    },
  });
});

test("retains an untrained starting shield but rejects changed untrained equipment", () => {
  const wizard = unitId("class_wizard");
  const draft = completeSupportedProgressionDraft({
    draftId: "fixture:wizard-starting-shield",
    unitLibrary,
    progression: testProgression(unitLibrary, wizard, 1),
    preferredOptionIdsBySource: {
      [testUnitChoiceSourceKey(wizard, CLASS_EQUIPMENT_CHOICE_KEY)]: [
        creationChoiceOptionId("option_b"),
      ],
      [testUnitChoiceSourceKey(
        unitId("background_soldier"),
        BACKGROUND_EQUIPMENT_CHOICE_KEY,
      )]: [creationChoiceOptionId("option_b")],
      [testUnitChoiceSourceKey(wizard, EQUIPMENT_PURCHASE_CHOICE_KEY)]: [
        creationChoiceOptionId("equipment_shield"),
      ],
    },
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready") throw new Error(JSON.stringify(result));
  const retained = retain(result.build);
  const shield = retained.equipment.loadout.shield;
  expect(shield).toBe("shield:equipment_shield");
  expect(success(restore(retained))).toEqual(result.build);
  expect(
    restore({
      ...retained,
      equipment: {
        ...retained.equipment,
        owned: retained.equipment.owned.filter(
          (item) => !("itemId" in item && item.itemId === shield),
        ),
      },
    }),
  ).toEqual(
    Result.fail({
      tag: "invalidRetainedEquipment",
      causes: [
        {
          tag: "equipmentItemNotOwned",
          itemId: shield,
          nextAction: "useOwnedCatalogItemReference",
        },
      ],
    }),
  );

  const armor = "armor:armor_chain_mail";
  const forged = success(
    decodeStoredCharacterBuild({
      ...retained,
      equipment: {
        owned: [
          ...retained.equipment.owned,
          { kind: "catalogItem", itemId: armor, quantity: 1 },
        ],
        loadout: { ...retained.equipment.loadout, armor },
      },
    }),
  );
  expect(restore(forged)).toEqual(
    Result.fail({
      tag: "invalidRetainedEquipment",
      causes: [
        { tag: "armorTrainingRequired", itemId: armor, category: "heavy" },
      ],
    }),
  );
});

test("replays a Wizard gain against the preparation established by play", () => {
  const starting = buildFor("wizard", 5);
  const source = starting.spellcasting?.sources[0];
  if (source === undefined)
    throw new Error("Wizard fixture needs Spellcasting.");
  const removed = source.preparedSpells[0];
  const added = source.spellbook.find(
    (spell) => !source.preparedSpells.includes(spell),
  );
  if (removed === undefined || added === undefined)
    throw new Error("Wizard fixture needs an eligible replacement.");
  const played = success(
    replaceCharacterBuildPreparedSpell({
      build: starting,
      unitLibrary,
      sourceUnitId: source.sourceUnitId,
      removedSpellUnitId: removed,
      addedSpellUnitId: added,
    }),
  );
  const levelGain = {
    tag: "classLevelGain",
    classUnitId: starting.progression.startingClass,
    hitPointRule: { tag: "fixedHigherLevelGain" },
    gainedChoices: Array.map(
      wizardSpellcastingGainChoicesForBuild(played),
      (choice) =>
        choice.kind === "unitChoice" &&
        choice.choiceKey === "wizard_prepared_spell_choices"
          ? { ...choice, optionIds: [creationChoiceOptionId(removed)] }
          : choice,
    ),
  } as const satisfies CharacterBuildClassLevelGain;
  expect(
    advanceCharacterBuildClassLevel({
      build: starting,
      unitLibrary,
      levelGain,
    }),
  ).toMatchObject({
    _tag: "Failure",
    failure: { code: "invalidWizardSpellcastingGains" },
  });
  const advanced = success(
    advanceCharacterBuildClassLevel({
      build: played,
      unitLibrary,
      levelGain,
    }),
  );
  const prepared = advanced.spellcasting?.sources[0];
  const nextSpell = prepared?.spellbook.find(
    (spell) => !prepared.preparedSpells.includes(spell),
  );
  if (nextSpell === undefined)
    throw new Error(
      "Advanced Wizard fixture needs another eligible replacement.",
    );
  const playedAgain = success(
    replaceCharacterBuildPreparedSpell({
      build: advanced,
      unitLibrary,
      sourceUnitId: source.sourceUnitId,
      removedSpellUnitId: added,
      addedSpellUnitId: nextSpell,
    }),
  );
  const retained = retain(playedAgain);
  const recordedGain = retained.development.levelGains[0];
  expect(recordedGain?.preparedSpellIdsBeforeGain).toEqual(
    played.spellcasting?.sources[0]?.preparedSpells,
  );
  expect(retained.preparedSpells[0]?.preparedSpellIds).toEqual(
    playedAgain.spellcasting?.sources[0]?.preparedSpells,
  );
  expect(success(restore(retained))).toEqual(playedAgain);
  expect(
    restore({
      ...retained,
      development: {
        ...retained.development,
        levelGains: [{ gain: levelGain }],
      },
    }),
  ).toMatchObject({
    _tag: "Failure",
    failure: { tag: "invalidLevelGainPreparation", characterLevel: 6 },
  });
  if (recordedGain === undefined)
    throw new Error("Wizard fixture needs a recorded gain.");
  expect(
    restore({
      ...retained,
      development: {
        ...retained.development,
        levelGains: [
          {
            ...recordedGain,
            preparedSpellIdsBeforeGain: [
              unitId("synthetic_invalid_spell"),
              ...(recordedGain.preparedSpellIdsBeforeGain?.slice(1) ?? []),
            ],
          },
        ],
      },
    }),
  ).toMatchObject({
    _tag: "Failure",
    failure: { tag: "invalidLevelGainPreparation", characterLevel: 6 },
  });
});

test("rest-reselected Weapon Mastery survives restore and replays the next mastery gain", () => {
  const initial = buildFor("fighter", 3);
  const mastery = retain(initial).mutableFeatureSelections.find(
    (choice) => choice.kind === "weaponMastery",
  );
  if (mastery === undefined)
    throw new Error("Fighter fixture requires Weapon Mastery.");
  const { featureUnitId, selectedWeaponUnitIds } = mastery;
  const unselected = [
    "weapon_longsword",
    "weapon_spear",
    "weapon_flail",
    "weapon_greataxe",
    "weapon_quarterstaff",
  ]
    .map(unitId)
    .filter((id) => !selectedWeaponUnitIds.includes(id));
  const [replacement, addition] = unselected;
  if (replacement === undefined || addition === undefined)
    throw new Error(
      "Fighter fixture requires two unselected eligible weapons.",
    );
  const reselected = [...selectedWeaponUnitIds.slice(1), replacement];
  const build = {
    ...initial,
    features: success(
      applyWeaponMasterySelection({
        build: initial,
        unitLibrary,
        featureUnitId,
        selectedWeaponUnitIds: reselected,
        timing: "longRest",
      }),
    ),
  };
  expect(success(restore(retain(build)))).toEqual(build);
  const gained = success(
    advanceCharacterBuildClassLevel({
      build,
      unitLibrary,
      levelGain: {
        ...success(
          weaponMasteryLevelGain({
            unitLibrary,
            classUnitId: build.progression.startingClass,
            hitPointRule: { tag: "fixedHigherLevelGain" },
            featureUnitId,
            selectedWeaponUnitIds: [...reselected, addition],
          }),
        ),
        gainedChoices: [
          {
            kind: "feat",
            featureUnitId: unitId("fighter_ability_score_improvement_l4"),
            grantLevel: characterClassLevel(4),
            selectedFeatUnitId: unitId("feat_ability_score_improvement"),
            abilityScoreIncreaseOptionId: creationChoiceOptionId(
              "ability_score:con:+2:max20",
            ),
          },
        ],
      },
    }),
  );
  const saved = retain(gained);
  expect(success(restore(saved))).toEqual(gained);
  const { gain } = saved.development.levelGains[0] ?? {};
  if (gain === undefined)
    throw new Error("Fighter fixture requires a retained gain.");
  expect(
    restore({
      ...saved,
      development: { ...saved.development, levelGains: [{ gain }] },
    }),
  ).toMatchObject({
    _tag: "Failure",
    failure: { tag: "invalidLevelGainMastery" },
  });
  const invalidWeapon = unitId("synthetic_missing_weapon");
  expect(
    restore({
      ...saved,
      development: {
        ...saved.development,
        levelGains: [
          {
            gain,
            masteredWeaponIdsBeforeGain: [
              invalidWeapon,
              ...reselected.slice(1),
            ],
          },
        ],
      },
    }),
  ).toEqual(
    Result.fail({
      tag: "invalidLevelGainMastery",
      characterLevel: 4,
      cause: {
        featureUnitId,
        message: "Weapon Mastery must choose eligible proficient weapons.",
      },
    }),
  );
  expect(
    restore({
      ...saved,
      mutableFeatureSelections: saved.mutableFeatureSelections.map((choice) =>
        choice.kind === "weaponMastery"
          ? {
              ...choice,
              selectedWeaponUnitIds: [
                invalidWeapon,
                ...choice.selectedWeaponUnitIds.slice(1),
              ],
            }
          : choice,
      ),
    }),
  ).toEqual(
    Result.fail({
      tag: "invalidRetainedFeatureSelection",
      cause: {
        featureUnitId,
        message: "Weapon Mastery must choose eligible proficient weapons.",
      },
    }),
  );
  expect(restore({ ...saved, mutableFeatureSelections: [] })).toMatchObject({
    _tag: "Failure",
    failure: { tag: "invalidRetainedFeatureSelection" },
  });
});

test("restore rejects an invalid gain at its actual level and a mastery checkpoint on an ordinary gain", () => {
  const retained = retain(buildFor("fighter", 1));
  const gain = {
    tag: "classLevelGain",
    classUnitId: unitId("class_fighter"),
    hitPointRule: { tag: "fixedHigherLevelGain" },
  } as const;
  const restoreWithGains = (
    levelGains: StoredCharacterBuild["development"]["levelGains"],
  ) =>
    restore({
      ...retained,
      development: { ...retained.development, levelGains },
    });

  expect(
    restoreWithGains([
      { gain: { ...gain, classUnitId: unitId("weapon_longsword") } },
    ]),
  ).toMatchObject({
    _tag: "Failure",
    failure: {
      tag: "invalidLevelGain",
      characterLevel: 2,
      cause: { unitId: "weapon_longsword" },
    },
  });
  expect(restoreWithGains([{ gain }, { gain }])).toMatchObject({
    _tag: "Failure",
    failure: { tag: "invalidLevelGain", characterLevel: 3 },
  });
  expect(restoreWithGains([{ gain, masteredWeaponIdsBeforeGain: [] }])).toEqual(
    Result.fail({
      tag: "unexpectedLevelGainMasteryCheckpoint",
      characterLevel: 2,
    }),
  );
});

test("a retained Spellbook preparation must be complete, distinct, and drawn from its earned spells", () => {
  const retained = retain(buildFor("wizard", 5));
  const [source] = retained.preparedSpells;
  const firstSpell = source?.preparedSpellIds[0];
  if (source === undefined || firstSpell === undefined)
    throw new Error("Wizard fixture requires retained preparation.");
  const invalid = [
    {
      preparedSpells: [],
      message:
        "Expected the retained preparation for an owned Short Rest replacement source.",
    },
    {
      preparedSpells: [source, source],
      message: "Retained preparation must identify distinct sources.",
    },
    {
      preparedSpells: [{ ...source, preparedSpellIds: [] }],
      message:
        "Retained preparation must preserve the source's earned number of prepared spells.",
    },
    {
      preparedSpells: [
        {
          ...source,
          preparedSpellIds: source.preparedSpellIds.map(() => firstSpell),
        },
      ],
      message: "Retained preparation must contain distinct spells.",
    },
  ];
  for (const { preparedSpells, message } of invalid) {
    expect(restore({ ...retained, preparedSpells })).toEqual(
      Result.fail({
        tag: "invalidRetainedPreparation",
        cause: { sourceUnitId: source.sourceUnitId, message },
      }),
    );
  }
});

test("a live Spellbook replacement cannot remove an unprepared spell or add the same spell again", () => {
  const build = buildFor("wizard", 5);
  const source = build.spellcasting?.sources[0];
  const prepared = source?.preparedSpells[0];
  const unprepared = source?.spellbook.find(
    (id) => !source.preparedSpells.includes(id),
  );
  if (
    source === undefined ||
    prepared === undefined ||
    unprepared === undefined
  )
    throw new Error(
      "Wizard fixture requires prepared and unprepared Spellbook spells.",
    );
  const replace = (
    removedSpellUnitId: typeof prepared,
    addedSpellUnitId: typeof prepared,
  ) =>
    replaceCharacterBuildPreparedSpell({
      build,
      unitLibrary,
      sourceUnitId: source.sourceUnitId,
      removedSpellUnitId,
      addedSpellUnitId,
    });
  expect(replace(unprepared, prepared)).toEqual(
    Result.fail({
      sourceUnitId: source.sourceUnitId,
      message:
        "Prepared Spell replacement must remove one prepared level 1+ class spell.",
    }),
  );
  expect(replace(prepared, prepared)).toEqual(
    Result.fail({
      sourceUnitId: source.sourceUnitId,
      message:
        "Prepared Spell replacement must add another eligible level 1+ spell from the owned Spellbook.",
    }),
  );
});

test("a Weapon Mastery change validates the full roster and the Long Rest change limit", () => {
  const build = buildFor("fighter", 1);
  const roster = retain(build).mutableFeatureSelections.find(
    (choice) => choice.kind === "weaponMastery",
  );
  if (roster === undefined)
    throw new Error("Fighter fixture requires Weapon Mastery.");
  const { featureUnitId, selectedWeaponUnitIds } = roster;
  const replace = (
    selected: typeof selectedWeaponUnitIds,
    timing: "restore" | "longRest",
  ) =>
    applyWeaponMasterySelection({
      build,
      unitLibrary,
      featureUnitId,
      selectedWeaponUnitIds: selected,
      timing,
    });
  const [first, second, ...remaining] = selectedWeaponUnitIds;
  if (first === undefined || second === undefined)
    throw new Error("Fighter fixture requires two mastered weapons.");
  const [newFirst, newSecond] = [
    "weapon_longsword",
    "weapon_flail",
    "weapon_spear",
    "weapon_greataxe",
    "weapon_quarterstaff",
  ]
    .map(unitId)
    .filter((id) => !selectedWeaponUnitIds.includes(id));
  if (newFirst === undefined || newSecond === undefined)
    throw new Error("Fighter fixture requires two eligible replacements.");
  const invalidRosters = [
    {
      selected: [first, first, ...remaining],
      message:
        "Weapon Mastery requires the feature choice count without duplicates.",
    },
    {
      selected: [unitId("synthetic_missing_weapon"), second, ...remaining],
      message: "Weapon Mastery must choose eligible proficient weapons.",
    },
    {
      selected: [newFirst, newSecond, ...remaining],
      message:
        "Weapon Mastery Long Rest reselection changes too many weapon choices.",
    },
  ];
  for (const { selected, message } of invalidRosters) {
    expect(replace(selected, "longRest")).toEqual(
      Result.fail({ featureUnitId, message }),
    );
  }
  expect(
    Result.isSuccess(replace([newFirst, newSecond, ...remaining], "restore")),
  ).toBe(true);
});

test("restore preserves the Ranger's changed Attack Roll Defense and rejects duplicate retained choices", () => {
  const build = buildFor("ranger", 7);
  const featureUnitId = unitId("ranger_defensive_tactics");
  const selectedOption = {
    kind: "attackRollDefense",
    selection: "repeatAttackerAfterHitDisadvantage",
  } as const;
  const played = {
    ...build,
    features: success(
      applyAttackRollDefenseSelection({
        features: build.features,
        unitLibrary,
        featureUnitId,
        selectedOption,
      }),
    ),
  };
  const retained = retain(played);
  const selection = {
    kind: "attackRollDefense",
    featureUnitId,
    selection: selectedOption.selection,
  } as const;
  expect(retained.mutableFeatureSelections).toContainEqual(selection);
  expect(success(restore(retained))).toEqual(played);
  expect(
    restore({
      ...retained,
      mutableFeatureSelections: [
        ...retained.mutableFeatureSelections,
        selection,
      ],
    }),
  ).toEqual(
    Result.fail({
      tag: "invalidRetainedFeatureSelection",
      cause: {
        featureUnitId,
        message: "Unexpected or duplicate mutable feature selection source.",
      },
    }),
  );
});

test("restoring with the caller's support profile checks the original class path", () => {
  const retained = retain(buildFor("fighter", 1));
  expect(
    restoreCharacterBuild({
      retained,
      unitLibrary,
      supportProfile: {
        ...CHARACTER_CREATION_SUPPORT_PROFILE,
        progressionCapabilities: {
          singleClassLevelFrontiers: [],
          firstMulticlassLevelGains: [],
        },
      },
    }),
  ).toMatchObject({
    _tag: "Failure",
    failure: { tag: "invalidCreation" },
  });
});

function buildWithPreparedChoices(
  sourceUnitId: ReturnType<typeof unitId>,
  level: number,
  spellIds: readonly ReturnType<typeof unitId>[],
): CharacterBuild {
  const draft = completeSupportedProgressionDraft({
    draftId: `rest-preparation-${sourceUnitId}-${spellIds.join("-")}`,
    unitLibrary,
    progression: testProgression(unitLibrary, sourceUnitId, level),
    fixtureOptionIds: ({ choiceKey }) =>
      choiceKey === "class_prepared_spell_choices"
        ? spellIds.map(creationChoiceOptionId)
        : undefined,
  });
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready") throw new Error(JSON.stringify(finalized));
  return finalized.build;
}

test("Ranger replay applies preparation between gains and accepts reselecting an earlier gained spell", () => {
  const mark = unitId("hunters_mark");
  const starting = buildWithPreparedChoices(unitId("class_ranger"), 2, [
    unitId("cure_wounds"),
    unitId("ensnaring_strike"),
    unitId("goodberry"),
  ]);
  const sourceUnitId = starting.progression.startingClass;
  const sourceFor = (build: CharacterBuild) =>
    success(longRestPreparationSource({ build, sourceUnitId, unitLibrary }));
  const startingSource = sourceFor(starting);
  const startingIds = startingSource.source.preparedSpells;
  const [earlierGain, replacement] = [...startingSource.eligible].filter(
    (spellId) => !startingIds.includes(spellId) && spellId !== mark,
  );
  if (earlierGain === undefined || replacement === undefined)
    throw new Error("Ranger fixture needs two unprepared class spells.");

  const gain = (build: CharacterBuild, spellId: typeof earlierGain) =>
    advanceWithRequiredClassChoices({
      build,
      unitLibrary,
      levelGain: {
        tag: "classLevelGainWithListPreparedSpellcasting",
        classUnitId: sourceUnitId,
        hitPointRule: { tag: "fixedHigherLevelGain" },
        preparedSpellcasting: { gainedPreparedSpells: [spellId] },
      },
    });

  const three = success(gain(starting, earlierGain));
  const earnedIds = [...startingIds, earlierGain];
  const noSwap = retain(three);
  expect(noSwap.preparedSpells).toEqual([]);
  expect(noSwap.development.levelGains[0]).not.toHaveProperty(
    "preparedSpellIdsBeforeGain",
  );
  expect(sourceFor(success(restore(noSwap))).source.preparedSpells).toEqual(
    earnedIds,
  );

  const accepted = noSwap.development.levelGains[0];
  const replacedSpell = startingIds[0];
  if (
    accepted?.gain.tag !== "classLevelGainWithListPreparedSpellcasting" ||
    replacedSpell === undefined
  ) {
    throw new Error("Expected the Ranger's accepted spell gain.");
  }
  const oldGain = {
    ...accepted.gain,
    classUnitId: sourceUnitId,
    preparedSpellcasting: {
      ...accepted.gain.preparedSpellcasting,
      preparedSpellReplacement: {
        replaceSpellId: replacedSpell,
        selectedSpellId: replacement,
      },
    },
  };
  const historical = {
    ...noSwap,
    development: {
      ...noSwap.development,
      levelGains: [{ gain: oldGain }],
    },
  };
  const restoredHistorical = success(restore(historical));
  expect(sourceFor(restoredHistorical).source.preparedSpells).toEqual([
    replacement,
    ...startingIds.slice(1),
    earlierGain,
  ]);
  expect(retain(restoredHistorical)).toEqual(historical);
  expect(
    advanceWithRequiredClassChoices({
      build: starting,
      unitLibrary,
      levelGain: {
        tag: oldGain.tag,
        classUnitId: sourceUnitId,
        hitPointRule: oldGain.hitPointRule,
        preparedSpellcasting: oldGain.preparedSpellcasting,
      },
    }),
  ).toMatchObject({
    _tag: "Failure",
    failure: { code: "listPreparedSpellReplacementRequiresLongRest" },
  });

  const playedIds = [...startingIds, replacement];
  const played = success(
    restore({
      ...noSwap,
      preparedSpells: [{ sourceUnitId, preparedSpellIds: playedIds }],
    }),
  );
  expect(retain(played).preparedSpells).toEqual([
    { sourceUnitId, preparedSpellIds: playedIds },
  ]);
  expect(gain(three, earlierGain)).toMatchObject({
    _tag: "Failure",
    failure: { code: "duplicateListPreparedSpellSelection" },
  });

  const four = success(gain(played, earlierGain));
  const retained = retain(four);
  expect(retained.preparedSpells).toEqual([]);
  expect(
    retained.development.levelGains.map(
      (entry) => entry.preparedSpellIdsBeforeGain,
    ),
  ).toEqual([undefined, playedIds]);
  expect(sourceFor(success(restore(retained))).source.preparedSpells).toEqual([
    ...playedIds,
    earlierGain,
  ]);

  const [first, second] = retained.development.levelGains;
  if (first === undefined || second === undefined)
    throw new Error("Ranger fixture needs two accepted gains.");
  expect(
    restore({
      ...retained,
      development: {
        ...retained.development,
        levelGains: [
          first,
          { ...second, preparedSpellIdsBeforeGain: earnedIds },
        ],
      },
    }),
  ).toMatchObject({
    _tag: "Failure",
    failure: {
      tag: "invalidLevelGainPreparation",
      cause: { sourceUnitId, message: expect.stringContaining("must differ") },
    },
  });
  expect(
    restore({
      ...retained,
      development: {
        ...retained.development,
        levelGains: [
          first,
          { ...second, preparedSpellIdsBeforeGain: [...startingIds, mark] },
        ],
      },
    }),
  ).toMatchObject({
    _tag: "Failure",
    failure: {
      tag: "invalidLevelGainPreparation",
      cause: {
        sourceUnitId,
        message: expect.stringContaining(
          "hunters_mark, which is already prepared",
        ),
      },
    },
  });
  const { preparedSpellIdsBeforeGain: _, ...withoutCheckpoint } = second;
  expect(
    restore({
      ...retained,
      development: {
        ...retained.development,
        levelGains: [first, withoutCheckpoint],
      },
    }),
  ).toMatchObject({
    _tag: "Failure",
    failure: {
      tag: "invalidLevelGain",
      cause: { code: "duplicateListPreparedSpellSelection" },
    },
  });
});

test("retained Ranger preparation validates count, order, distinctness and class-local eligibility", () => {
  const build = buildFor("ranger", 1);
  const sourceUnitId = build.progression.startingClass;
  const { source, eligible, replacementCount } = success(
    longRestPreparationSource({
      build,
      unitLibrary,
      sourceUnitId,
    }),
  );
  expect(replacementCount).toBe(1);
  const [first, second] = source.preparedSpells;
  if (first === undefined || second === undefined)
    throw new Error("Ranger fixture needs two selected spells.");
  const retained = retain(build);
  const withSpells = (preparedSpellIds: readonly (typeof first)[]) => ({
    ...retained,
    preparedSpells: [{ sourceUnitId, preparedSpellIds }],
  });
  for (const [spells, reason] of [
    [[first, second], "must differ"],
    [[first], "earned number"],
    [[first, first], "distinct spells"],
    [[first, unitId("spike_growth")], "owning class level"],
    [[first, unitId("bless")], "owning class level"],
  ] as const) {
    expect(restore(withSpells(spells))).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "invalidRetainedPreparation",
        cause: { sourceUnitId, message: expect.stringContaining(reason) },
      },
    });
  }
  expect(
    retain(success(restore(withSpells([second, first])))).preparedSpells,
  ).toEqual(withSpells([second, first]).preparedSpells);
  const cumulative = [...eligible]
    .filter(
      (spellId) =>
        !source.preparedSpells.includes(spellId) &&
        spellId !== unitId("hunters_mark"),
    )
    .slice(0, 2);
  expect(cumulative).toHaveLength(2);
  const changed = withSpells(cumulative);
  expect(retain(success(restore(changed))).preparedSpells).toEqual(
    changed.preparedSpells,
  );
});

test("Ranger canonical restoration rejects counting a first-level automatic spell during creation or a Long Rest", () => {
  const sourceUnitId = unitId("class_ranger");
  const mark = unitId("hunters_mark");
  const cure = unitId("cure_wounds");
  const ensnaringStrike = unitId("ensnaring_strike");
  const retained = retain(
    buildWithPreparedChoices(sourceUnitId, 1, [cure, ensnaringStrike]),
  );
  expect(retain(success(restore(retained)))).toEqual(retained);
  expect(
    restore({
      ...retained,
      preparedSpells: [
        { sourceUnitId, preparedSpellIds: [mark, ensnaringStrike] },
      ],
    }),
  ).toMatchObject({
    _tag: "Failure",
    failure: {
      tag: "invalidRetainedPreparation",
      cause: { sourceUnitId, message: expect.stringContaining("hunters_mark") },
    },
  });
  const choices = retained.development.creation.choices.map((choice) =>
    choice.source.tag === "unitChoice" &&
    choice.source.choiceKey === CLASS_PREPARED_SPELL_CHOICE_KEY
      ? {
          source: choice.source,
          optionIds: [
            creationChoiceOptionId(mark),
            creationChoiceOptionId(ensnaringStrike),
          ] as const,
        }
      : choice,
  );
  expect(
    restore({
      ...retained,
      development: {
        ...retained.development,
        creation: { ...retained.development.creation, choices },
      },
    }),
  ).toMatchObject({
    _tag: "Failure",
    failure: { tag: "invalidCreationChoices" },
  });
});

test("Paladin retained preparation preserves Divine Smite selected before its automatic grant", () => {
  const smite = unitId("divine_smite");
  const bless = unitId("bless");
  const command = unitId("command");
  const cure = unitId("cure_wounds");
  const starting = buildWithPreparedChoices(unitId("class_paladin"), 1, [
    smite,
    bless,
  ]);
  const sourceUnitId = starting.progression.startingClass;
  const sourceFor = (build: CharacterBuild) =>
    success(longRestPreparationSource({ build, sourceUnitId, unitLibrary }));
  expect(sourceFor(starting).source.preparedSpells).toEqual([smite, bless]);
  expect(sourceFor(starting).alwaysPrepared.has(smite)).toBe(false);

  const advanced = success(
    advanceCharacterBuildClassLevel({
      build: starting,
      unitLibrary,
      levelGain: {
        tag: "classLevelGainWithListPreparedSpellcasting",
        classUnitId: sourceUnitId,
        hitPointRule: { tag: "fixedHigherLevelGain" },
        preparedSpellcasting: { gainedPreparedSpells: [command] },
      },
    }),
  );
  expect(sourceFor(advanced).source.preparedSpells).toEqual([
    smite,
    bless,
    command,
  ]);
  expect(sourceFor(advanced).alwaysPrepared.has(smite)).toBe(true);

  const preparedSpellIds = [smite, cure, command];
  const changed = {
    ...retain(advanced),
    preparedSpells: [{ sourceUnitId, preparedSpellIds }],
  };
  const restored = success(restore(changed));
  expect(sourceFor(restored).source.preparedSpells).toEqual(preparedSpellIds);
  expect(sourceFor(restored).alwaysPrepared.has(smite)).toBe(true);
  expect(retain(restored)).toEqual(changed);
});

test("a live prep change requires the saved source to exist in the current catalog", () => {
  const build = buildFor("wizard", 5);
  const sourceUnitId = unitId("class_wizard");
  const catalog = {
    ...unitLibrary,
    getUnit: (id: Parameters<typeof unitLibrary.getUnit>[0]) =>
      id === sourceUnitId ? Option.none() : unitLibrary.getUnit(id),
  };
  expect(
    replaceCharacterBuildPreparedSpell({
      build,
      unitLibrary: catalog,
      sourceUnitId,
      removedSpellUnitId: unitId("magic_missile"),
      addedSpellUnitId: unitId("shield"),
    }),
  ).toEqual(
    Result.fail({
      sourceUnitId,
      message:
        "Prepared Spell replacement requires an owned Spellcasting source.",
    }),
  );
});

test("an Attack Roll Defense replacement needs one owned selection and its catalog mechanics", () => {
  const build = buildFor("ranger", 7);
  const featureUnitId = unitId("ranger_defensive_tactics");
  const selectedOption = {
    kind: "attackRollDefense",
    selection: "repeatAttackerAfterHitDisadvantage",
  } as const;
  expect(
    applyAttackRollDefenseSelection({
      features: [],
      unitLibrary,
      featureUnitId,
      selectedOption,
    }),
  ).toEqual(
    Result.fail({
      featureUnitId,
      message:
        "Attack Roll Defense replacement requires exactly one owned selected option.",
    }),
  );
  expect(
    applyAttackRollDefenseSelection({
      features: build.features,
      unitLibrary: {
        ...unitLibrary,
        getUnit: (id) =>
          id === featureUnitId ? Option.none() : unitLibrary.getUnit(id),
      },
      featureUnitId,
      selectedOption,
    }),
  ).toEqual(
    Result.fail({
      featureUnitId,
      message:
        "Attack Roll Defense replacement requires admitted rest-replaceable choice mechanics.",
    }),
  );
});

test("Weapon Mastery reselection requires owned mastery and an intact current roster", () => {
  const fighter = buildFor("fighter", 1);
  const cleric = buildFor("cleric", 1);
  const featureUnitId = unitId("fighter_weapon_mastery");
  const apply = (build: CharacterBuild, source = featureUnitId) =>
    applyWeaponMasterySelection({
      build,
      unitLibrary,
      featureUnitId: source,
      selectedWeaponUnitIds: [],
      timing: "longRest",
    });
  const invalidSource = unitId("fighter_fighting_style");
  expect(apply(fighter, invalidSource)).toEqual(
    Result.fail({
      featureUnitId: invalidSource,
      message: "Weapon Mastery requires a rest-reselectable feature source.",
    }),
  );
  expect(apply(cleric)).toEqual(
    Result.fail({
      featureUnitId,
      message: "Weapon Mastery requires an owned feature class and level.",
    }),
  );
  expect(apply({ ...fighter, features: [] })).toEqual(
    Result.fail({
      featureUnitId,
      message:
        "Existing Weapon Mastery selections must match the feature choice count.",
    }),
  );
});

test("a Wizard cannot change Spellbook preparation on a Short Rest before earning the feature", () => {
  const build = buildFor("wizard", 4);
  const sourceUnitId = unitId("class_wizard");
  expect(
    replaceCharacterBuildPreparedSpell({
      build,
      unitLibrary,
      sourceUnitId,
      removedSpellUnitId: unitId("magic_missile"),
      addedSpellUnitId: unitId("shield"),
    }),
  ).toEqual(
    Result.fail({
      sourceUnitId,
      message:
        "Prepared Spell replacement requires one owned Short Rest replacement feature.",
    }),
  );
});

test("first Weapon Mastery selections append to an existing feature list", () => {
  const build = buildFor("wizard", 1);
  const featureUnitId = unitId("fighter_weapon_mastery");
  const weaponUnitId = unitId("weapon_longsword");
  expect(
    characterBuildFeaturesWithWeaponMasterySelections(
      build.features,
      featureUnitId,
      [weaponUnitId],
    ),
  ).toEqual([
    ...build.features,
    {
      kind: "selectedClassChoice",
      selectedFromUnitId: featureUnitId,
      unitId: weaponUnitId,
    },
  ]);
});

test("Short Rest preparation rejects a missing Spellcasting row for the current class level", () => {
  const build = buildFor("wizard", 5);
  const sourceUnitId = unitId("class_wizard");
  const wizard = unitLibrary.requireUnit(sourceUnitId);
  if (wizard.kind !== "class" || wizard.className !== "wizard") {
    throw new Error("Expected the Wizard Spellcasting fixture.");
  }
  const spellcasting = {
    ...wizard.spellcasting,
    spellcastingProgression: [wizard.spellcasting.spellcastingProgression[0]],
  } satisfies typeof wizard.spellcasting;
  const catalog = {
    ...unitLibrary,
    getUnit: (id: Parameters<typeof unitLibrary.getUnit>[0]) =>
      id === sourceUnitId
        ? Option.some({ ...wizard, spellcasting })
        : unitLibrary.getUnit(id),
  };
  expect(
    replaceCharacterBuildPreparedSpell({
      build,
      unitLibrary: catalog,
      sourceUnitId,
      removedSpellUnitId: unitId("magic_missile"),
      addedSpellUnitId: unitId("shield"),
    }),
  ).toEqual(
    Result.fail({
      sourceUnitId,
      message:
        "Prepared Spell replacement requires an admitted Spellcasting table row.",
    }),
  );
});

test("Cleric Long Rest preparation includes earned Life Domain spell tiers", () => {
  const sourceUnitId = unitId("class_cleric");
  const alwaysPreparedAt = (level: number) =>
    success(
      longRestPreparationSource({
        build: buildFor("cleric", level),
        unitLibrary,
        sourceUnitId,
      }),
    ).alwaysPrepared;
  const tierThree = [
    unitId("aid"),
    unitId("bless"),
    unitId("cure_wounds"),
    unitId("lesser_restoration"),
  ];
  expect(alwaysPreparedAt(3)).toEqual(new Set(tierThree));
  expect(alwaysPreparedAt(5)).toEqual(
    new Set([...tierThree, unitId("mass_healing_word"), unitId("revivify")]),
  );
});

test("rest preparation applies only to the timing of its Spellcasting source", () => {
  const wizard = buildFor("wizard", 5);
  const wizardUnitId = unitId("class_wizard");
  expect(
    longRestPreparationSource({
      build: wizard,
      unitLibrary,
      sourceUnitId: wizardUnitId,
    }),
  ).toEqual(
    Result.fail({
      sourceUnitId: wizardUnitId,
      message:
        "Prepared Spell replacement requires a Long Rest Spellcasting source.",
    }),
  );

  const cleric = buildFor("cleric", 3);
  const clericUnitId = unitId("class_cleric");
  expect(
    replaceCharacterBuildPreparedSpell({
      build: cleric,
      unitLibrary,
      sourceUnitId: clericUnitId,
      removedSpellUnitId: unitId("bless"),
      addedSpellUnitId: unitId("healing_word"),
    }),
  ).toEqual(
    Result.fail({
      sourceUnitId: clericUnitId,
      message: "Prepared Spell replacement requires Spellbook Spellcasting.",
    }),
  );
});

test("a prepared-spell source must still identify a class in the catalog", () => {
  const build = buildFor("wizard", 5);
  const sourceUnitId = unitId("class_wizard");
  const catalog = {
    ...unitLibrary,
    getUnit: (id: Parameters<typeof unitLibrary.getUnit>[0]) =>
      unitLibrary.getUnit(id === sourceUnitId ? unitId("shield") : id),
  };
  expect(
    replaceCharacterBuildPreparedSpell({
      build,
      unitLibrary: catalog,
      sourceUnitId,
      removedSpellUnitId: unitId("magic_missile"),
      addedSpellUnitId: unitId("shield"),
    }),
  ).toEqual(
    Result.fail({
      sourceUnitId,
      message: "Prepared Spell replacement requires Spellbook Spellcasting.",
    }),
  );
});

test("retained preparation requires an owned mutable source in both directions", () => {
  const build = buildFor("ranger", 1);
  const sourceUnitId = build.progression.startingClass;
  const { spellcasting: _, ...withoutSpellcasting } = build;

  expect(
    retainCharacterBuild({ build: withoutSpellcasting, unitLibrary }),
  ).toEqual(
    Result.fail({
      tag: "invalidRetainedPreparation",
      cause: {
        sourceUnitId,
        message: "The build is missing an owned mutable preparation source.",
      },
    }),
  );

  const unownedSource = unitId("class_cleric");
  expect(
    restore({
      ...retain(build),
      preparedSpells: [{ sourceUnitId: unownedSource, preparedSpellIds: [] }],
    }),
  ).toEqual(
    Result.fail({
      tag: "invalidRetainedPreparation",
      cause: {
        sourceUnitId: unownedSource,
        message:
          "Prepared Spell replacement requires an owned Spellcasting source.",
      },
    }),
  );
});
