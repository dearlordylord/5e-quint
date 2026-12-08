import { describe, expect, expectTypeOf, test } from "vitest";
import { Result } from "effect";
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";

import type { CharacterBattleClassLevels } from "./character-class-level.ts";
import {
  type CharacterBattleSpeciesTraitSpellGrantSelection,
  type CharacterBattleSpellListFact,
  type CharacterBattleMetamagicInit,
  characterBattleMetamagicState,
  characterBattleResourceForUnit,
  admitCharacterBattleResourceForUnit,
  characterBattleResourceMaxPoints,
  characterBattleResourceMaxUses,
  characterBattleResourceSupportedForUnit,
  characterResourceState,
  admitCharacterBattleResourceInit,
  type CharacterBattleResourceAdmissionInput,
  characterSpellcastingState,
  effectiveCharacterBattleCantrips,
  effectiveCharacterBattlePreparedSpells,
  parseCharacterBattleInvocationSpellAccesses,
  parseCharacterBattleClassLevels,
  projectCharacterBattleResourceFeature,
} from "./character-battle-resources.ts";
import { admitResourceFeature } from "./procedure-admission/resource-feature-admission.ts";
import {
  characterBattleResourceIsPointPool,
  characterBattleResourceIsUnlimited,
  characterBattleResourceIsUseCount,
} from "./character-battle-resource-execution.ts";
import {
  abilityModifier,
  NonNegativeInteger,
  proficiencyBonus,
  resourceCount,
} from "@dnd/shared/types";
import type {
  ClassName,
  SpellRecord,
  UnitRecord,
} from "@dnd/surface/surface/types";
import { classSpellListForSpellcastingClassRecord } from "@dnd/surface/surface/unit-catalog";
import { spellSpawnedCreaturePath } from "@dnd/surface/surface/spell-mechanics-path";
import {
  battleCharacterExecutionScopeRef,
  battleExecutionScopeOrdinal,
  battleId,
  battleResourcePoolExecutionRef,
  combatantId,
} from "./identity.ts";
import {
  bardBardicInspirationUnitId,
  bardCuttingWordsUnitId,
  fighterIndomitableUnitId,
  monkMonksFocusUnitId,
  orcAdrenalineRushUnitId,
  paladinChannelDivinityUnitId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  bardicInspirationUnit,
  characterSeed,
  decodeUnitRecordSync,
  spawnedCompanionInput,
  spellRecord,
  startBattle,
  statBlockCreatureInit,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { DISTANT_METAMAGIC_EFFECT_KIND } from "./battle-reducer/metamagic.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";

function classLevelsFor(
  className: ClassName,
  level: number,
): CharacterBattleClassLevels {
  const result = parseCharacterBattleClassLevels([{ className, level }]);
  if (Result.isFailure(result)) {
    throw new Error(result.failure.messages.join("; "));
  }
  return result.success;
}

function resourcePoolRefFor(resourceId: string) {
  return battleResourcePoolExecutionRef(
    battleCharacterExecutionScopeRef(
      battleId("character-battle-resources-test"),
      combatantId(resourceId),
      battleExecutionScopeOrdinal(0),
    ),
    NonNegativeInteger(0),
  );
}

function expectBattleStartIssue(
  result: ReturnType<typeof startBattle>,
  message: string,
) {
  expect(Result.isFailure(result)).toBe(true);
  if (Result.isFailure(result)) {
    expect(battleInitializationIssueMessage(result.failure)).toBe(message);
  }
}

function expectBattleStartIssueContaining(
  result: ReturnType<typeof startBattle>,
  message: string,
) {
  expect(Result.isFailure(result)).toBe(true);
  if (Result.isFailure(result)) {
    expect(battleInitializationIssueMessage(result.failure)).toContain(message);
  }
}

describe("character battle resource projections", () => {
  test.each([
    {
      unitId: paladinChannelDivinityUnitId,
      className: "paladin",
      level: 3,
      expected: 2,
    },
    {
      unitId: orcAdrenalineRushUnitId,
      className: "wizard",
      level: 5,
      expected: 3,
    },
    {
      unitId: monkMonksFocusUnitId,
      className: "monk",
      level: 5,
      expected: 5,
    },
    {
      unitId: fighterIndomitableUnitId,
      className: "fighter",
      level: 17,
      expected: 3,
    },
  ] as const)(
    "$unitId projects its supported resource cap",
    ({ unitId, className, level, expected }) => {
      const unit = unitLibrary.requireUnit(unitId);

      expect(
        characterBattleResourceMaxUses({
          unit,
          classLevels: classLevelsFor(className, level),
        }),
      ).toBe(expected);
    },
  );

  test("rejects a projected resource feature paired with another source Unit", () => {
    const monkFocus = unitLibrary.requireUnit(monkMonksFocusUnitId);
    const indomitable = unitLibrary.requireUnit(fighterIndomitableUnitId);
    const admission = admitResourceFeature(monkFocus);
    if (admission.tag !== "admitted") {
      throw new Error("Expected admitted Monk Focus resource feature.");
    }

    expect(
      projectCharacterBattleResourceFeature({ unit: indomitable }, admission),
    ).toEqual({
      tag: "sourceMismatch",
      message:
        "Character battle resource feature source does not match its resource Unit: monk_monks_focus != fighter_indomitable.",
    });
  });

  test("ability-modifier caps honor a minimum and an omitted minimum", () => {
    const bardicInspiration = unitLibrary.requireUnit(
      bardBardicInspirationUnitId,
    );
    const cuttingWords = unitLibrary.requireUnit(bardCuttingWordsUnitId);
    if (
      cuttingWords.kind !== "class_feature" ||
      cuttingWords.mechanics.family !== "reaction_roll_or_damage_reduction"
    ) {
      throw new Error("Expected a reaction reduction fixture template.");
    }
    const resourceWithoutMinimum = decodeUnitRecordSync({
      ...cuttingWords,
      id: authoredUnitId("synthetic_reaction_reduction_use_count"),
      name: "Synthetic Reaction Reduction Use Count",
      mechanics: {
        family: cuttingWords.mechanics.family,
        modifiers: cuttingWords.mechanics.modifiers,
        resetCadence: { kind: "long_rest" },
        resource: {
          kind: "use_count",
          cap: { kind: "ability_modifier", ability: "cha" },
        },
      },
    });

    expect(
      characterBattleResourceMaxUses({
        unit: bardicInspiration,
        classLevels: classLevelsFor("bard", 1),
        capAbilityModifier: abilityModifier(-2),
      }),
    ).toBe(1);
    expect(
      characterBattleResourceMaxUses({
        unit: resourceWithoutMinimum,
        classLevels: classLevelsFor("bard", 5),
        capAbilityModifier: abilityModifier(4),
      }),
    ).toBe(4);
  });

  test("unlimited and point-pool resources keep their distinct state shapes", () => {
    const unlimitedUnit = unitLibrary.requireUnit("barbarian_retaliation");
    const pointPoolUnit = unitLibrary.requireUnit("sorcerer_font_of_magic");
    const levels = classLevelsFor("barbarian", 10);
    const sorcererLevels = classLevelsFor("sorcerer", 5);

    expect(
      characterBattleResourceMaxUses({
        unit: unlimitedUnit,
        classLevels: levels,
      }),
    ).toBeUndefined();
    expect(
      characterBattleResourceMaxPoints({
        unit: unlimitedUnit,
        classLevels: levels,
      }),
    ).toBeUndefined();
    const unlimited = characterResourceState(
      Result.getOrThrow(
        admitCharacterBattleResourceInit({ unit: unlimitedUnit }, levels),
      ),
      resourcePoolRefFor("unlimited"),
    );
    expect(characterBattleResourceIsUnlimited(unlimited)).toBe(true);
    expect(characterBattleResourceIsUseCount(unlimited)).toBe(true);

    expect(
      characterBattleResourceMaxPoints({
        unit: pointPoolUnit,
        classLevels: sorcererLevels,
      }),
    ).toBe(5);
    expect(
      characterBattleResourceMaxUses({
        unit: pointPoolUnit,
        classLevels: sorcererLevels,
      }),
    ).toBeUndefined();
    const points = characterResourceState(
      Result.getOrThrow(
        admitCharacterBattleResourceInit(
          { unit: pointPoolUnit },
          sorcererLevels,
        ),
      ),
      resourcePoolRefFor("point-pool"),
    );
    const explicitlySpent = characterResourceState(
      Result.getOrThrow(
        admitCharacterBattleResourceInit(
          { unit: pointPoolUnit, pointsRemaining: 2 },
          sorcererLevels,
        ),
      ),
      resourcePoolRefFor("point-pool-explicit"),
    );
    expect(characterBattleResourceIsPointPool(points)).toBe(true);
    expect(characterBattleResourceIsPointPool(explicitlySpent)).toBe(true);
    if (
      !characterBattleResourceIsPointPool(points) ||
      !characterBattleResourceIsPointPool(explicitlySpent)
    ) {
      throw new Error("Expected point-pool resource states.");
    }
    expect(points.pointsRemaining).toBe(resourceCount(5));
    expect(explicitlySpent.pointsRemaining).toBe(resourceCount(2));
  });

  test("constructs resource state only from admitted input and its class levels", () => {
    expectTypeOf<CharacterBattleResourceAdmissionInput>().not.toMatchTypeOf<
      Parameters<typeof characterResourceState>[0]
    >();
    expectTypeOf<{
      readonly input: CharacterBattleResourceAdmissionInput;
      readonly classLevels: CharacterBattleClassLevels;
    }>().not.toMatchTypeOf<Parameters<typeof characterResourceState>[0]>();

    const unit = unitLibrary.requireUnit("sorcerer_font_of_magic");
    const classLevels = classLevelsFor("sorcerer", 5);
    const admitted = Result.getOrThrow(
      admitCharacterBattleResourceInit({ unit }, classLevels),
    );
    const replacedInput = { ...admitted, input: { unit, pointsRemaining: 6 } };
    const replacedClassLevels = {
      ...admitted,
      classLevels: classLevelsFor("sorcerer", 1),
    };
    expectTypeOf(replacedInput).not.toMatchTypeOf<
      Parameters<typeof characterResourceState>[0]
    >();
    expectTypeOf(replacedClassLevels).not.toMatchTypeOf<
      Parameters<typeof characterResourceState>[0]
    >();
    const mutableInput = { unit, pointsRemaining: 2 };
    const admittedMutableInput = Result.getOrThrow(
      admitCharacterBattleResourceInit(mutableInput, classLevels),
    );
    mutableInput.pointsRemaining = -1;
    const retained = characterResourceState(
      admittedMutableInput,
      resourcePoolRefFor("admitted-before-mutation"),
    );
    expect(
      characterBattleResourceIsPointPool(retained) && retained.pointsRemaining,
    ).toBe(resourceCount(2));
    for (const pointsRemaining of [-1, 1.5, 6]) {
      expect(
        Result.isFailure(
          admitCharacterBattleResourceInit(
            { unit, pointsRemaining },
            classLevels,
          ),
        ),
      ).toBe(true);
    }
    expect(
      admitCharacterBattleResourceInit(
        { unit: bardicInspirationUnit() },
        classLevelsFor("bard", 1),
      ),
    ).toEqual(
      Result.fail(
        "Ability-modifier resource cap requires the projected ability modifier.",
      ),
    );
    expect(
      admitCharacterBattleResourceInit({ unit, usesRemaining: 1 }, classLevels),
    ).toEqual(
      Result.fail(
        "Point-pool character battle resources must not carry use-count state.",
      ),
    );
  });

  test("requires a resource class level only when deriving its capacity", () => {
    const classLevels = classLevelsFor("wizard", 1);
    const pointPool = unitLibrary.requireUnit("sorcerer_font_of_magic");
    for (const input of [
      { unit: pointPool },
      { unit: pointPool, pointsRemaining: 2 },
    ]) {
      expect(admitCharacterBattleResourceInit(input, classLevels)).toEqual(
        Result.fail(
          "Character class feature resource requires a sorcerer class level.",
        ),
      );
    }
    const limited = unitLibrary.requireUnit(fighterIndomitableUnitId);
    expect(
      admitCharacterBattleResourceInit({ unit: limited }, classLevels),
    ).toEqual(
      Result.fail(
        "Character class feature resource requires a fighter class level.",
      ),
    );
    const spell = spellRecord("acid_splash");
    for (const input of [
      { unit: limited, usesRemaining: 1 },
      { unit: unitLibrary.requireUnit("barbarian_retaliation") },
      {
        unit: spell,
        spellAccessFreeCast: { spellId: spell.id, count: 1 },
        usesRemaining: 1,
      },
    ]) {
      expect(
        Result.isSuccess(admitCharacterBattleResourceInit(input, classLevels)),
      ).toBe(true);
    }
  });

  test("rejects invalid explicit use counts without changing integer capacity policy", () => {
    const unit = unitLibrary.requireUnit(fighterIndomitableUnitId);
    const classLevels = classLevelsFor("fighter", 9);
    for (const usesRemaining of [
      -1,
      1.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
    ]) {
      expect(
        admitCharacterBattleResourceInit({ unit, usesRemaining }, classLevels),
      ).toEqual(
        Result.fail(
          "Use-count character battle resource remaining uses must be a nonnegative integer.",
        ),
      );
    }
    for (const usesRemaining of [0, 1, 100]) {
      expect(
        Result.isSuccess(
          admitCharacterBattleResourceInit(
            { unit, usesRemaining },
            classLevels,
          ),
        ),
      ).toBe(true);
    }
  });

  test("projects metamagic state from its owned point-pool resource", () => {
    const unit = unitLibrary.requireUnit("sorcerer_font_of_magic");
    const classLevels = classLevelsFor("sorcerer", 5);
    const resourcePoolRef = resourcePoolRefFor("sorcery-points");
    const metamagic: CharacterBattleMetamagicInit = {
      sorceryPointResourceUnitId: unit.id,
      spellUseLimit: "one_per_spell_unless_option_allows_stacking",
      knownOptions: [
        {
          effectKind: DISTANT_METAMAGIC_EFFECT_KIND,
          stackingMode: "one_per_spell",
          sorceryPointCost: resourceCount(1),
        },
      ],
    };

    const resource = characterResourceState(
      Result.getOrThrow(
        admitCharacterBattleResourceInit({ unit }, classLevels),
      ),
      resourcePoolRef,
    );
    expect(
      characterBattleMetamagicState(
        metamagic,
        [resource],
        [
          {
            resourcePoolRef,
            unit,
            purpose: { tag: "unitResource" },
          },
        ],
      ),
    ).toEqual({
      sorceryPointResourcePoolRef: resourcePoolRef,
      spellUseLimit: "one_per_spell_unless_option_allows_stacking",
      knownOptions: metamagic.knownOptions,
    });
  });

  test("resource admission projects supported mechanics only once", () => {
    const unit = unitLibrary.requireUnit(authoredUnitId("fighter_second_wind"));
    if (unit.kind !== "class_feature" || unit.className !== "fighter") {
      throw new Error("Expected a Fighter class feature resource fixture.");
    }
    let reads = 0;
    const observed = {
      ...unit,
      get mechanics() {
        reads += 1;
        return unit.mechanics;
      },
    };
    const expected = characterBattleResourceForUnit(observed);
    const singleProjectionReads = reads;
    reads = 0;

    expect(admitCharacterBattleResourceForUnit(observed)).toEqual({
      tag: "battleResource",
      executionFacts: expected,
    });
    expect(singleProjectionReads).toBeGreaterThan(0);
    expect(reads).toBe(singleProjectionReads);
  });

  test("resource admission reports unsupported Units without throwing", () => {
    expect(
      admitCharacterBattleResourceForUnit(spellRecord("acid_splash")),
    ).toEqual({
      tag: "notBattleOwned",
    });
  });

  test("does not admit a spell as a character battle resource", () => {
    const spell = spellRecord("acid_splash");
    expect(
      admitCharacterBattleResourceInit(
        { unit: spell },
        classLevelsFor("wizard", 1),
      ),
    ).toEqual(
      Result.fail(
        "Character battle resources must be supported resource Units.",
      ),
    );
    expect(characterBattleResourceSupportedForUnit(spell)).toBe(false);
    expect(() => characterBattleResourceForUnit(spell)).toThrow(
      "Character battle resources must be supported resource Units.",
    );
  });

  test("requires the projected ability modifier for an ability-scaled resource cap", () => {
    expect(() =>
      characterBattleResourceMaxUses({
        unit: bardicInspirationUnit(),
        classLevels: classLevelsFor("bard", 1),
      }),
    ).toThrow(
      "Ability-modifier resource cap requires the projected ability modifier.",
    );
  });

  test("does not project class-bound Book of Shadows spells for a Spell-Access-only caster", () => {
    const bookOfShadowsSpellAccesses = [
      {
        tag: "bookOfShadows" as const,
        bookPresence: { tag: "onPerson" as const },
        cantrips: [
          spellRecord("poison_spray"),
          spellRecord("chill_touch"),
          spellRecord("starry_wisp"),
        ] as const,
        ritualSpells: [
          spellRecord("detect_magic"),
          spellRecord("detect_poison_and_disease"),
        ] as const,
        spellcastingFocus: "book_of_shadows" as const,
      },
    ];
    const spellcastingSource = { tag: "spellAccessOnly" as const };

    expect(
      effectiveCharacterBattleCantrips({
        cantrips: [],
        bookOfShadowsSpellAccesses,
        spellcastingSource,
      }),
    ).toEqual([]);
    expect(
      effectiveCharacterBattlePreparedSpells({
        preparedSpells: [],
        bookOfShadowsSpellAccesses,
        spellcastingSource,
      }),
    ).toEqual([]);
  });

  test("deduplicates admitted cantrips by their spell identity", () => {
    const admitted = {
      spell: spellRecord("acid_splash"),
      castingSource: {
        tag: "classSpellcasting" as const,
        className: "wizard" as const,
        abilityModifier: abilityModifier(3),
      },
      spellAccessFreeCastResourcePoolRefs: [],
    };

    expect(
      effectiveCharacterBattleCantrips({
        cantrips: [admitted, admitted],
        bookOfShadowsSpellAccesses: [],
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "wizard",
          abilityModifier: abilityModifier(3),
        },
      }),
    ).toEqual([admitted]);
  });

  test("rejects unsupported Surface resource cap shapes", () => {
    const pointPool = unitLibrary.requireUnit("sorcerer_font_of_magic");
    if (
      pointPool.kind !== "class_feature" ||
      pointPool.mechanics.family !== "resource_pool"
    ) {
      throw new Error("Expected Sorcerer Font of Magic point-pool fixture.");
    }
    const abilityModifierPointPool = {
      ...pointPool,
      mechanics: {
        ...pointPool.mechanics,
        resource: {
          kind: "point_pool" as const,
          poolId: pointPool.mechanics.resource.poolId,
          cap: { kind: "ability_modifier" as const, ability: "cha" as const },
        },
      },
    };
    expect(
      characterBattleResourceSupportedForUnit(abilityModifierPointPool),
    ).toBe(false);

    const chargePool = {
      kind: "charge_pool" as const,
      cap: { kind: "fixed" as const, uses: 1 },
    };
    const activation = unitLibrary.requireUnit(orcAdrenalineRushUnitId);
    if (
      activation.kind !== "species_trait" ||
      activation.mechanics.family !== "activation"
    ) {
      throw new Error("Expected Orc Adrenaline Rush activation fixture.");
    }
    expect(
      characterBattleResourceSupportedForUnit(
        decodeUnitRecordSync({
          ...activation,
          mechanics: { ...activation.mechanics, resource: chargePool },
        }),
      ),
    ).toBe(false);

    const resourceContainer = unitLibrary.requireUnit("monk_monks_focus");
    if (
      resourceContainer.kind !== "class_feature" ||
      resourceContainer.mechanics.family !== "resource_container"
    ) {
      throw new Error("Expected Monk Focus resource-container fixture.");
    }
    expect(
      characterBattleResourceSupportedForUnit({
        ...resourceContainer,
        mechanics: {
          ...resourceContainer.mechanics,
          resource: chargePool,
        },
      }),
    ).toBe(false);

    expect(
      characterBattleResourceSupportedForUnit(
        unitLibrary.requireUnit("paladin_lay_on_hands"),
      ),
    ).toBe(false);
    expect(
      characterBattleResourceSupportedForUnit(
        unitLibrary.requireUnit("ranger_tireless"),
      ),
    ).toBe(false);
  });

  test("keeps metamagic state absent until its owned resource is admitted", () => {
    const metamagic: CharacterBattleMetamagicInit = {
      sorceryPointResourceUnitId: unitLibrary.requireUnit(
        "sorcerer_font_of_magic",
      ).id,
      spellUseLimit: "one_per_spell_unless_option_allows_stacking",
      knownOptions: [],
    };

    expect(characterBattleMetamagicState(metamagic, [], [])).toBeUndefined();
  });

  test("projects valid spell-slot expenditure state", () => {
    const base = {
      ...wizardSpellcasting(),
      bookOfShadowsSpellAccesses: [],
      invocationSpellAccesses: [],
    };
    const levels = classLevelsFor("wizard", 1);

    expect(
      characterSpellcastingState(
        base,
        levels,
        [],
        [],
        battleCharacterExecutionScopeRef(
          battleId("spellcasting-state"),
          combatantId("wizard"),
          battleExecutionScopeOrdinal(0),
        ),
      ),
    ).toMatchObject({
      spellcastingSource: {
        tag: "classSpellcasting",
        className: "wizard",
        abilityModifier: 3,
      },
      bookOfShadowsSpellAccesses: [],
      spellSlots: [{ spellLevel: 1, count: 2, expended: 0 }],
    });
  });

  test("validates malformed spellcasting through battle admission", () => {
    const start = (
      spellcasting: ReturnType<typeof wizardSpellcasting>,
      id: string,
      classLevels?: Parameters<typeof characterSeed>[0]["classLevels"],
    ) =>
      startBattle({
        battleId: battleId(`character-battle-resource-guard-${id}`),
        combatants: [
          characterSeed({
            initiative: 20,
            attack: null,
            ...(classLevels === undefined ? {} : { classLevels }),
            spellcasting,
          }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      });

    const missingExpenditures = start(
      {
        ...wizardSpellcasting(),
        spellSlotExpenditures: [],
      },
      "missing-expenditures",
    );
    expect(Result.isFailure(missingExpenditures)).toBe(true);
    if (Result.isFailure(missingExpenditures)) {
      expect(
        battleInitializationIssueMessage(missingExpenditures.failure),
      ).toBe("Spell Slot expenditure state must match slot capacity.");
    }

    const duplicateExpenditures = start(
      {
        ...wizardSpellcasting({
          spellSlots: [
            { spellLevel: 1, count: 2 },
            { spellLevel: 2, count: 1 },
          ],
        }),
        spellSlotExpenditures: [
          { spellLevel: 1, expended: 0 },
          { spellLevel: 1, expended: 0 },
        ],
      },
      "duplicate-expenditures",
    );
    expect(Result.isFailure(duplicateExpenditures)).toBe(true);
    if (Result.isFailure(duplicateExpenditures)) {
      expect(
        battleInitializationIssueMessage(duplicateExpenditures.failure),
      ).toBe("Spell Slot expenditure state must match slot capacity.");
    }

    const untracedFeatureSpell = start(
      {
        ...wizardSpellcasting(),
        featurePreparedSpells: [
          {
            sourceUnitId: unitLibrary.requireUnit(bardBardicInspirationUnitId)
              .id,
            spell: spellRecord("magic_missile"),
          },
        ],
      },
      "untraced-feature-spell",
    );
    expect(Result.isFailure(untracedFeatureSpell)).toBe(true);
    if (Result.isFailure(untracedFeatureSpell)) {
      expect(
        battleInitializationIssueMessage(untracedFeatureSpell.failure),
      ).toBe("Feature-prepared spells must trace to a character Unit grant.");
    }

    expectBattleStartIssue(
      start(
        {
          ...wizardSpellcasting({
            invocationSpellAccesses: [
              {
                tag: "pactOfTheChainSpawnedCompanion",
                spell: spellRecord("fire_bolt"),
              },
            ],
          }),
        },
        "unsupported-invocation",
      ),
      "Pact of the Chain Spell Access must grant Find Familiar.",
    );
    expectBattleStartIssue(
      start(
        {
          ...wizardSpellcasting(),
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "fighter",
            abilityModifier: 3,
          },
          spellbookRitualSpellAccesses: [
            {
              tag: "spellbookRitual",
              spell: spellRecord("detect_magic"),
              featureUnitId: unitLibrary.requireUnit(
                bardBardicInspirationUnitId,
              ).id,
            },
          ],
        },
        "ritual-wrong-class",
      ),
      "Spellbook Ritual Spell Access requires Wizard spellcasting.",
    );
    expectBattleStartIssue(
      start(
        {
          ...wizardSpellcasting(),
          spellbookRitualSpellAccesses: [
            {
              tag: "spellbookRitual",
              spell: spellRecord("detect_magic"),
              featureUnitId: unitLibrary.requireUnit(
                bardBardicInspirationUnitId,
              ).id,
            },
          ],
        },
        "ritual-missing-owner",
      ),
      "Spellbook Ritual Spell Access must trace to an owner feature.",
    );
    expectBattleStartIssue(
      start(
        {
          ...wizardSpellcasting(),
        },
        "source-class-mismatch",
        [{ className: "fighter", level: 1 }],
      ),
      "Battle spellcasting source class must match a character class level.",
    );
  });

  test("admits direct Magic Initiate access for a noncaster only with canonical evidence", () => {
    const startDirectAccess = (
      access: ReturnType<typeof directMagicInitiateSpellAccess>,
      characterUnitRefs: Parameters<
        typeof characterSeed
      >[0]["characterUnitRefs"] = [],
    ) =>
      startBattle({
        battleId: battleId("character-battle-resource-direct-magic-initiate"),
        combatants: [
          characterSeed({
            initiative: 20,
            attack: null,
            classLevels: [{ className: "fighter", level: 1 }],
            resources: access.resources,
            characterUnitRefs,
            spellcasting: access.spellcasting,
          }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      });

    const validAccess = directMagicInitiateSpellAccess();
    const [baseSpellAccess] = validAccess.spellcasting.spellAccesses;
    if (baseSpellAccess === undefined) {
      throw new Error("Expected Magic Initiate spell access fixture.");
    }
    const valid = startDirectAccess(validAccess);
    expect(Result.isSuccess(valid)).toBe(true);

    expectBattleStartIssue(
      startDirectAccess(
        directMagicInitiateSpellAccess({
          classCantrips: [spellRecord("fire_bolt")],
        }),
      ),
      "Spell-Access-only casting must not contain class Spell Access.",
    );

    expectBattleStartIssue(
      startDirectAccess({
        ...validAccess,
        spellcasting: {
          ...validAccess.spellcasting,
          spellAccesses: [baseSpellAccess, baseSpellAccess],
        },
      }),
      "Spell Access source-and-spell keys must be unique.",
    );

    const nonzeroLearnedCantrip = {
      ...spellRecord("ray_of_frost"),
      mechanics: {
        ...spellRecord("ray_of_frost").mechanics,
        level: 1 as const,
      },
    };
    expectBattleStartIssue(
      startDirectAccess(
        directMagicInitiateSpellAccess({
          cantrips: [nonzeroLearnedCantrip, spellRecord("acid_splash")],
        }),
      ),
      "Spell Access preparation must match the Spell Definition level.",
    );

    const alwaysPreparedLevelMismatch = startDirectAccess(
      directMagicInitiateSpellAccess({
        levelOneSpell: spellRecord("ray_of_frost"),
      }),
    );
    expectBattleStartIssueContaining(
      alwaysPreparedLevelMismatch,
      "Magic Initiate Spell Access must contain exactly one level-1 spell.",
    );

    const unownedSourceUnit = {
      ...baseSpellAccess.source.sourceUnit,
      id: authoredUnitId("synthetic_unowned_magic_initiate"),
    };
    const unownedSourceResult = startDirectAccess({
      ...validAccess,
      spellcasting: {
        ...validAccess.spellcasting,
        spellAccesses: [
          {
            ...baseSpellAccess,
            source: {
              ...baseSpellAccess.source,
              sourceUnit: unownedSourceUnit,
            },
          },
        ],
      },
    });
    expectBattleStartIssueContaining(
      unownedSourceResult,
      "Feat Spell Access must reference a character source Unit.",
    );

    const duplicateCantrips = startDirectAccess(
      directMagicInitiateSpellAccess({
        cantrips: [spellRecord("ray_of_frost"), spellRecord("ray_of_frost")],
      }),
    );
    expectBattleStartIssueContaining(
      duplicateCantrips,
      "Magic Initiate Spell Access must contain exactly two distinct cantrips.",
    );

    const missingResourceResult = startDirectAccess(
      { ...validAccess, resources: [] },
      [{ unit: baseSpellAccess.source.sourceUnit, supportProfiles: [] }],
    );
    expectBattleStartIssueContaining(
      missingResourceResult,
      "Magic Initiate Spell Access must have exactly one one-use free-cast resource for its level-1 spell.",
    );

    const fabricatedCantrip = {
      ...spellRecord("ray_of_frost"),
      id: authoredUnitId("synthetic_fabricated_cantrip"),
    };
    const fabricated = startDirectAccess(
      directMagicInitiateSpellAccess({
        cantrips: [fabricatedCantrip, spellRecord("acid_splash")],
      }),
    );
    expectBattleStartIssue(
      fabricated,
      "Magic Initiate Spell Access must reference a spell on its canonical spell list.",
    );

    const wrongList = startDirectAccess(
      directMagicInitiateSpellAccess({
        spellList: clericSpellListSource(),
      }),
    );
    expect(Result.isFailure(wrongList)).toBe(true);
    if (Result.isFailure(wrongList)) {
      expect(battleInitializationIssueMessage(wrongList.failure)).toContain(
        "Magic Initiate Spell Access list source must match its parsed source mechanics.",
      );
    }

    const mismatchedResource = startDirectAccess(
      directMagicInitiateSpellAccess({
        resourceSpellId: spellRecord("magic_missile").id,
      }),
    );
    expect(Result.isFailure(mismatchedResource)).toBe(true);
    if (Result.isFailure(mismatchedResource)) {
      expect(
        battleInitializationIssueMessage(mismatchedResource.failure),
      ).toContain(
        "Magic Initiate Spell Access must have exactly one one-use free-cast resource for its level-1 spell.",
      );
    }

    const cantripFreeCast = startDirectAccess(
      directMagicInitiateSpellAccess({
        resourceSpellId: spellRecord("ray_of_frost").id,
      }),
    );
    expectBattleStartIssueContaining(
      cantripFreeCast,
      "Magic Initiate cantrip Spell Access must not have a free-cast resource.",
    );

    const malformedSourceUnit = unitLibrary.requireUnit("feat_grappler");
    if (malformedSourceUnit.kind !== "feat") {
      throw new Error("Expected malformed feat source fixture.");
    }
    expectBattleStartIssue(
      startDirectAccess(
        directMagicInitiateSpellAccess({ sourceUnit: malformedSourceUnit }),
      ),
      "Feat Spell Access source must carry supported Magic Initiate mechanics.",
    );

    expectBattleStartIssue(
      startDirectAccess(
        directMagicInitiateSpellAccess({
          spellList: {
            className: "wizard",
            cantrips: [],
            leveled: [],
          },
        }),
      ),
      "Magic Initiate Spell Access must reference a spell on its canonical spell list.",
    );
  });

  test("admits species trait Spell Access only with its trait's spells and free casts", () => {
    const startSpeciesAccess = (
      access: ReturnType<typeof directSpeciesTraitSpellAccess>,
      options: {
        readonly owned?: boolean;
        readonly characterLevel?: number;
      } = {},
    ) =>
      startBattle({
        battleId: battleId("character-battle-resource-species-trait-access"),
        combatants: [
          characterSeed({
            initiative: 20,
            attack: null,
            classLevels: [
              { className: "fighter", level: options.characterLevel ?? 3 },
            ],
            resources: access.resources,
            characterUnitRefs:
              options.owned === false
                ? []
                : [{ unit: access.sourceUnit, supportProfiles: [] }],
            spellcasting: access.spellcasting,
          }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      });
    const spellsIssue =
      "Species trait Spell Access must contain exactly the spells its trait grants at the character's level.";
    const freeCastIssue =
      "Species trait Spell Access must have exactly one free-cast resource, of its granted count, for each prepared spell and none for its cantrips.";
    // The Chthonic legacy at character level 5: both tier spells, each with
    // its own free cast.
    const levelFiveChthonic = {
      alwaysPreparedSpells: [
        spellRecord("false_life"),
        spellRecord("ray_of_enfeeblement"),
      ],
      freeCastSpellIds: ["false_life", "ray_of_enfeeblement"],
    };

    expect(
      Result.isSuccess(startSpeciesAccess(directSpeciesTraitSpellAccess())),
    ).toBe(true);
    expect(
      Result.isSuccess(
        startSpeciesAccess(directSpeciesTraitSpellAccess(levelFiveChthonic), {
          characterLevel: 5,
        }),
      ),
    ).toBe(true);
    expectBattleStartIssueContaining(
      startSpeciesAccess(directSpeciesTraitSpellAccess(levelFiveChthonic)),
      spellsIssue,
    );
    expectBattleStartIssueContaining(
      startSpeciesAccess(directSpeciesTraitSpellAccess(), {
        characterLevel: 1,
      }),
      spellsIssue,
    );
    expectBattleStartIssueContaining(
      startSpeciesAccess(
        directSpeciesTraitSpellAccess({
          freeCastSpellIds: ["false_life", "false_life"],
        }),
      ),
      "Duplicate character battle resource unit: species_tiefling_fiendish_legacy",
    );
    expectBattleStartIssueContaining(
      startSpeciesAccess(
        directSpeciesTraitSpellAccess({
          alwaysPreparedSpells: [],
          freeCastSpellIds: [],
        }),
        { owned: false },
      ),
      "Species trait Spell Access must reference a character source Unit.",
    );
    expectBattleStartIssueContaining(
      startSpeciesAccess(
        directSpeciesTraitSpellAccess({
          grantSelection: { tag: "lineageAbilitySpells" },
        }),
      ),
      "Species trait Spell Access grant selection must match its trait's spell grants.",
    );
    // Another legacy's cantrip, a spell the trait doesn't grant, and none.
    for (const cantrips of [
      [spellRecord("fire_bolt")],
      [spellRecord("ray_of_frost")],
      [],
    ]) {
      expectBattleStartIssueContaining(
        startSpeciesAccess(directSpeciesTraitSpellAccess({ cantrips })),
        spellsIssue,
      );
    }
    expectBattleStartIssueContaining(
      startSpeciesAccess(directSpeciesTraitSpellAccess({ freeCastCount: 10 })),
      freeCastIssue,
    );
    expectBattleStartIssueContaining(
      startSpeciesAccess(
        directSpeciesTraitSpellAccess({ freeCastSpellIds: [] }),
      ),
      freeCastIssue,
    );
    expectBattleStartIssueContaining(
      startSpeciesAccess(
        directSpeciesTraitSpellAccess({
          freeCastSpellIds: ["false_life", "chill_touch"],
        }),
      ),
      freeCastIssue,
    );
  });

  test("admits the Forest Gnome's Speak with Animals free casts at the Proficiency Bonus", () => {
    const lineage = unitLibrary.requireUnit("species_gnome_gnomish_lineage");
    if (lineage.kind !== "species_trait") {
      throw new Error("Expected the Gnomish Lineage species trait.");
    }
    const startForestGnome = (count: number) =>
      startBattle({
        battleId: battleId("character-battle-resource-forest-gnome"),
        combatants: [
          characterSeed({
            initiative: 20,
            attack: null,
            classLevels: [{ className: "fighter", level: 1 }],
            resources: [
              {
                unit: lineage,
                spellAccessFreeCast: {
                  spellId: authoredUnitId("speak_with_animals"),
                  count,
                },
                usesRemaining: count,
              },
            ],
            characterUnitRefs: [{ unit: lineage, supportProfiles: [] }],
            spellcasting: {
              ...directSpeciesTraitSpellAccess().spellcasting,
              spellAccesses: [
                {
                  source: {
                    tag: "speciesTrait",
                    sourceUnit: lineage,
                    grantSelection: {
                      tag: "lineageOption",
                      lineageOptionId: "forest_gnome",
                    },
                  },
                  spellcastingAbilityModifier: 2,
                  cantrips: [spellRecord("minor_illusion")],
                  alwaysPreparedSpells: [spellRecord("speak_with_animals")],
                },
              ],
            },
          }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      });

    // A level 1 character's Proficiency Bonus is 2.
    expect(Result.isSuccess(startForestGnome(2))).toBe(true);
    expectBattleStartIssueContaining(
      startForestGnome(1),
      "Species trait Spell Access must have exactly one free-cast resource, of its granted count, for each prepared spell and none for its cantrips.",
    );
  });

  test("rejects two spell grant selections for the same Elven Lineage", () => {
    const lineage = unitLibrary.requireUnit("species_elf_elven_lineage");
    if (lineage.kind !== "species_trait") {
      throw new Error("Expected the Elven Lineage species trait.");
    }
    const access = (
      lineageOptionId: "drow" | "wood_elf",
      cantrip: SpellRecord,
    ) => ({
      source: {
        tag: "speciesTrait" as const,
        sourceUnit: lineage,
        grantSelection: { tag: "lineageOption" as const, lineageOptionId },
      },
      spellcastingAbilityModifier: 2,
      cantrips: [cantrip],
      alwaysPreparedSpells: [],
    });
    const drow = access("drow", spellRecord("dancing_lights"));
    const woodElf = access("wood_elf", spellRecord("druidcraft"));
    const startElf = (spellAccesses: readonly ReturnType<typeof access>[]) =>
      startBattle({
        battleId: battleId("character-battle-resource-elven-lineage-probe"),
        combatants: [
          characterSeed({
            initiative: 20,
            attack: null,
            classLevels: [{ className: "fighter", level: 1 }],
            resources: [],
            characterUnitRefs: [{ unit: lineage, supportProfiles: [] }],
            spellcasting: {
              ...directSpeciesTraitSpellAccess().spellcasting,
              spellAccesses,
            },
          }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      });

    expect(Result.isSuccess(startElf([drow]))).toBe(true);
    expect(Result.isSuccess(startElf([woodElf]))).toBe(true);
    expectBattleStartIssueContaining(
      startElf([drow, woodElf]),
      "A species trait may grant only one Spell Access selection.",
    );
    expectBattleStartIssueContaining(
      startElf([drow, drow]),
      "Spell Access source-and-spell keys must be unique.",
    );
  });

  test("parses supported invocation access and reports unsupported spell forms", () => {
    expect(
      parseCharacterBattleInvocationSpellAccesses([
        {
          tag: "pactOfTheChainSpawnedCompanion",
          spell: spellRecord("fire_bolt"),
        },
      ]),
    ).toEqual({
      tag: "issues",
      issues: [
        {
          tag: "spawnedCompanionSpellNotRepresented",
          accessIndex: 0,
          message: "Pact of the Chain Spell Access must grant Find Familiar.",
        },
      ],
    });

    const malformedSpawnedCompanion = decodeUnitRecordSync({
      ...spawnedCompanionInput,
      mechanics: {
        ...spawnedCompanionInput.mechanics,
        mode: {
          label: "creature type",
          options: [
            {
              displayName: "Celestial",
              id: "celestial",
              overrides: {},
            },
          ],
        },
      },
    });
    if (malformedSpawnedCompanion.kind !== "spell") {
      throw new Error("Expected malformed Find Familiar spell fixture.");
    }
    expect(
      parseCharacterBattleInvocationSpellAccesses([
        {
          tag: "pactOfTheChainSpawnedCompanion",
          spell: malformedSpawnedCompanion,
        },
      ]),
    ).toEqual({
      tag: "issues",
      issues: [
        {
          tag: "spawnedCompanionMechanicsUnsupported",
          accessIndex: 0,
          issue: {
            tag: "spellProcedureAdmissionIssue",
            procedure: "spawnedCompanionLifecycle",
            failedFact: "creature",
            mechanicsPath: spellSpawnedCreaturePath(),
            message:
              "Spawned companion lifecycle requires the complete familiar-form catalog projection.",
          },
        },
      ],
    });
  });
});

function directMagicInitiateSpellAccess(
  input: {
    readonly sourceUnit?: Extract<UnitRecord, { readonly kind: "feat" }>;
    readonly cantrips?: readonly [SpellRecord, SpellRecord];
    readonly levelOneSpell?: SpellRecord;
    readonly spellList?: CharacterBattleSpellListFact;
    readonly resourceSpellId?: SpellRecord["id"];
    readonly classCantrips?: readonly SpellRecord[];
  } = {},
) {
  const defaultSource = unitLibrary.requireUnit("feat_magic_initiate_wizard");
  if (
    defaultSource.kind !== "feat" ||
    defaultSource.mechanics.family !== "magic_initiate"
  ) {
    throw new Error("Expected Magic Initiate source fixture.");
  }
  const source = input.sourceUnit ?? defaultSource;
  const cantrips = input.cantrips ?? [
    spellRecord("ray_of_frost"),
    spellRecord("acid_splash"),
  ];
  const levelOneSpell = input.levelOneSpell ?? spellRecord("burning_hands");
  const resource = {
    unit: source,
    spellAccessFreeCast: {
      spellId: input.resourceSpellId ?? levelOneSpell.id,
      count: 1,
    },
    usesRemaining: 1,
  } as const;
  return {
    resources: [resource],
    spellcasting: {
      spellcastingSource: { tag: "spellAccessOnly" as const },
      proficiencyBonus: proficiencyBonus(2),
      canCastSpells: true,
      cantrips: input.classCantrips ?? [],
      preparedSpells: [],
      featurePreparedSpells: [],
      spellAccesses: [
        {
          source: {
            tag: "feat" as const,
            sourceUnit: source,
            spellList: input.spellList ?? wizardSpellListSource(),
          },
          spellcastingAbilityModifier: 3,
          cantrips,
          levelOneSpell,
        },
      ],
      spellbookRitualSpellAccesses: [],
      invocationSpellAccesses: [],
      spellSlots: [],
    },
  };
}

/** A Chthonic Tiefling legacy at character level 3: its cantrip and its character-level-3 spell. */
function directSpeciesTraitSpellAccess(
  input: {
    readonly cantrips?: readonly SpellRecord[];
    readonly alwaysPreparedSpells?: readonly SpellRecord[];
    readonly freeCastSpellIds?: readonly string[];
    readonly freeCastCount?: number;
    readonly grantSelection?: CharacterBattleSpeciesTraitSpellGrantSelection;
  } = {},
) {
  const sourceUnit = unitLibrary.requireUnit(
    "species_tiefling_fiendish_legacy",
  );
  if (sourceUnit.kind !== "species_trait") {
    throw new Error("Expected Fiendish Legacy species trait fixture.");
  }
  return {
    sourceUnit,
    resources: (input.freeCastSpellIds ?? ["false_life"]).map((spellId) => ({
      unit: sourceUnit,
      spellAccessFreeCast: {
        spellId: authoredUnitId(spellId),
        count: input.freeCastCount ?? 1,
      },
      usesRemaining: input.freeCastCount ?? 1,
    })),
    spellcasting: {
      spellcastingSource: { tag: "spellAccessOnly" as const },
      proficiencyBonus: proficiencyBonus(2),
      canCastSpells: true,
      cantrips: [],
      preparedSpells: [],
      featurePreparedSpells: [],
      spellAccesses: [
        {
          source: {
            tag: "speciesTrait" as const,
            sourceUnit,
            grantSelection: input.grantSelection ?? {
              tag: "lineageOption" as const,
              lineageOptionId: "chthonic" as const,
            },
          },
          spellcastingAbilityModifier: 2,
          cantrips: input.cantrips ?? [spellRecord("chill_touch")],
          alwaysPreparedSpells: input.alwaysPreparedSpells ?? [
            spellRecord("false_life"),
          ],
        },
      ],
      spellbookRitualSpellAccesses: [],
      invocationSpellAccesses: [],
      spellSlots: [],
    },
  };
}

function wizardSpellListSource(): CharacterBattleSpellListFact {
  const wizard = unitLibrary.requireUnit("class_wizard");
  if (
    wizard.kind !== "class" ||
    wizard.className !== "wizard" ||
    wizard.spellcasting?.kind !== "wizard_spellcasting_creation"
  ) {
    throw new Error("Expected Wizard spell-list source.");
  }
  return {
    className: wizard.className,
    ...classSpellListForSpellcastingClassRecord(wizard),
  };
}

function clericSpellListSource(): CharacterBattleSpellListFact {
  const cleric = unitLibrary.requireUnit("class_cleric");
  if (
    cleric.kind !== "class" ||
    cleric.className !== "cleric" ||
    cleric.spellcasting === undefined
  ) {
    throw new Error("Expected Cleric spell-list source.");
  }
  return {
    className: cleric.className,
    ...classSpellListForSpellcastingClassRecord(cleric),
  };
}
