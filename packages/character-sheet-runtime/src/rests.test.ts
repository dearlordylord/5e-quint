import type { CharacterSheetInput } from "./sheet-types.ts";
import { buildFor } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { retainCharacterSheet } from "./stored-character-sheet.ts";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.short-rest-spell-slot-recovery
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.weapon-mastery-reselection
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.pact-slot-recovery
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.rest-triggered-heroic-inspiration
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SRDINV91B wizard_arcane_recovery
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection AT-L1-04 fighter_weapon_mastery barbarian_weapon_mastery paladin_weapon_mastery ranger_weapon_mastery rogue_weapon_mastery
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-AUTHOR-WARLOCK-MAGICAL-CUNNING warlock_magical_cunning
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import { ELAPSED_TIME_TICKS_PER_HOUR } from "@dnd/shared-algebras/elapsed-time-algebra";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
import { Array as Arr, Option } from "effect";
import { describe, expect, test } from "vitest";
import {
  CHARACTER_SHEET_HEROIC_INSPIRATION_AVAILABLE,
  CHARACTER_SHEET_LONG_REST_BASE_TICKS,
  CHARACTER_SHEET_LONG_REST_WAIT_TICKS,
  CHARACTER_SHEET_NO_HEROIC_INSPIRATION,
  CHARACTER_SHEET_SHORT_REST_TICKS,
  DieRollResult,
  Hp,
  abilityScoreAssignment,
  authoredNonEmptyUnitIds,
  armorClassBuild,
  build,
  characterSheetCurrentHp,
  characterSheetHitDice,
  characterSheetHitPointMaximum,
  characterSheetId,
  characterSheetLongRestCalendarGate,
  characterSheetPactSlots,
  characterSheetSpellSlots,
  completeLongRest,
  completeLongRestSpellSlotRecoveryResetWithRoute,
  completeLongRestWeaponMasteryReselectionWithRoute,
  completeMagicalCunningRite,
  completeShortRest,
  completeShortRestSpellSlotRecoveryWithRoute,
  rebuildCharacterSheetFixture,
  elapsedTimeTicks,
  expectSuccess,
  finishLongRest,
  finishShortRest,
  interruptLongRest,
  interruptShortRest,
  parseCharacterSheet,
  requireSuccess,
  resourceCount,
  selectedClassChoiceUnitIds,
  spellSlotLevel,
  startLongRest,
  startShortRest,
  unitLibrary,
  warlockMagicalCunningBuild,
  weaponMasteryBuild,
  weaponMasteryLongRestReselectionTestName,
  wizardBuild,
  wizardWarlockBuild,
} from "./test-support.test-support.ts";
import type { CharacterSheetWeaponMasteryReselection } from "./test-support.test-support.ts";

type FixtureBuild = CharacterSheetInput<undefined>["build"];

const magicalCunningPactSlotRecoveryTestName =
  "Magical Cunning completed 1-minute rite recovers half rounded up expended Pact Slots once per Long Rest and resets on Long Rest";
const magicalCunningRoundUpTestName =
  "Magical Cunning rounds a three-slot Pact Magic maximum up";
const magicalCunningFeatureOwnershipTestName =
  "Magical Cunning requires Warlock level 2 feature ownership";

function unitLibraryWithoutResourcefulHumanTrait() {
  return {
    getUnit: (id: Parameters<typeof unitLibrary.getUnit>[0]) =>
      id === "species_human_resourceful"
        ? Option.none()
        : unitLibrary.getUnit(id),
    requireUnit: (id: Parameters<typeof unitLibrary.requireUnit>[0]) => {
      if (id === "species_human_resourceful") {
        throw new Error("Resourceful fixture Unit is intentionally missing.");
      }
      return unitLibrary.requireUnit(id);
    },
    listUnits: () =>
      unitLibrary
        .listUnits()
        .filter((unit) => unit.id !== "species_human_resourceful"),
  };
}

describe("Character Sheet runtime / rests", () => {
  test("rest start gates keep calendar wait separate from rest benefits", () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:rest-start"),
        build,
        tempHp: Hp(0),
        unitLibrary,
      }),
    );
    const zeroHp = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:rest-start-zero"),
        build,
        currentHp: Hp(0),
        tempHp: Hp(0),
        unitLibrary,
      }),
    );

    expect(requireSuccess(startShortRest({ sheet }))).toMatchObject({
      tag: "shortRestStarted",
      requiredRestTicks: CHARACTER_SHEET_SHORT_REST_TICKS,
    });
    const shortRest = requireSuccess(startShortRest({ sheet }));
    expect(
      finishShortRest({
        rest: shortRest,
        restedTicks: elapsedTimeTicks(
          Number(CHARACTER_SHEET_SHORT_REST_TICKS) - 1,
        ),
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message: "Short Rest requires 1 hour before benefits can be received.",
      },
    });
    expect(startShortRest({ sheet: zeroHp })).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Short Rest requires the Character Sheet to have at least 1 HP.",
      },
    });
    expect(
      startLongRest({ sheet: zeroHp, timing: { tag: "noPriorLongRest" } }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Long Rest requires the Character Sheet to have at least 1 HP.",
      },
    });

    const oneTickBeforeWait = elapsedTimeTicks(
      Number(CHARACTER_SHEET_LONG_REST_WAIT_TICKS) - 1,
    );
    expect(
      characterSheetLongRestCalendarGate({
        tag: "elapsedSinceLastLongRest",
        elapsedTicks: oneTickBeforeWait,
      }),
    ).toEqual({
      tag: "mustWait",
      requiredWaitTicks: CHARACTER_SHEET_LONG_REST_WAIT_TICKS,
      remainingTicks: elapsedTimeTicks(1),
    });
    expect(
      startLongRest({
        sheet,
        timing: {
          tag: "elapsedSinceLastLongRest",
          elapsedTicks: oneTickBeforeWait,
        },
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Long Rest requires waiting 16 hours after finishing the previous Long Rest.",
      },
    });
    expect(
      requireSuccess(
        startLongRest({
          sheet,
          timing: {
            tag: "elapsedSinceLastLongRest",
            elapsedTicks: CHARACTER_SHEET_LONG_REST_WAIT_TICKS,
          },
        }),
      ),
    ).toMatchObject({
      tag: "longRestStarted",
      requiredRestTicks: CHARACTER_SHEET_LONG_REST_BASE_TICKS,
      nextLongRestStartWaitTicks: CHARACTER_SHEET_LONG_REST_WAIT_TICKS,
    });
    const longRest = requireSuccess(
      startLongRest({
        sheet,
        timing: {
          tag: "elapsedSinceLastLongRest",
          elapsedTicks: CHARACTER_SHEET_LONG_REST_WAIT_TICKS,
        },
      }),
    );
    expect(
      finishLongRest({
        rest: longRest,
        restedTicks: elapsedTimeTicks(
          Number(CHARACTER_SHEET_LONG_REST_BASE_TICKS) - 1,
        ),
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Long Rest requires the full required duration before benefits can be received.",
      },
    });
  });

  test("Long Rest restores HP, Hit Point Dice, maximum reduction, Spell Slots, Pact Slots, and Arcane Recovery use", () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:long-rest"),
        build: wizardWarlockBuild(),
        currentHp: Hp(1),
        tempHp: Hp(3),
        hitPointMaximumReduction: Hp(4),
        unitLibrary,
        spentHitDice: [
          {
            classUnitId: authoredUnitId("class_wizard"),
            spent: resourceCount(1),
          },
        ],
        spellSlotExpenditures: [
          { spellLevel: spellSlotLevel(1), expended: resourceCount(2) },
        ],
        pactSlots: { expended: resourceCount(1) },
        restFeatureUses: [
          {
            tag: "resourceRecovery",
            featureUnitId: authoredUnitId("wizard_arcane_recovery"),
            usedSinceLongRest: true,
          },
        ],
      }),
    );

    const rested = requireSuccess(completeLongRest({ sheet, unitLibrary }));

    expect(rested.hitPoints).toEqual({
      tag: "positive",
      currentHp: characterSheetHitPointMaximum(rested),
      tempHp: 0,
    });
    expect(rested.hitPointMaximumReduction).toBe(0);
    expect(requireSuccess(characterSheetHitDice(rested, unitLibrary))).toEqual([
      { classUnitId: "class_wizard", dieSize: 6, total: 1, spent: 0 },
    ]);
    expect(characterSheetSpellSlots(rested)).toEqual([
      { spellLevel: 1, count: 2, expended: 0 },
    ]);
    expect(characterSheetPactSlots(rested)).toEqual({
      slotLevel: 1,
      count: 1,
      expended: 0,
    });
    expect(rested.restFeatureUses).toEqual([]);
  });

  test("an Elf can finish a Long Rest after four hours of meditation", () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:meditating-elf"),
        build: {
          ...build,
          species: authoredUnitId("species_elf"),
          speciesSize: "medium",
        },
        currentHp: Hp(4),
        tempHp: Hp(0),
        unitLibrary,
      }),
    );
    const rest = requireSuccess(
      startLongRest({
        sheet,
        timing: { tag: "noPriorLongRest" },
        method: { kind: "trancelikeMeditation", unitLibrary },
      }),
    );
    const fourHours = elapsedTimeTicks(4 * ELAPSED_TIME_TICKS_PER_HOUR);
    expect(rest.requiredRestTicks).toBe(fourHours);
    expect(
      finishLongRest({
        rest,
        restedTicks: elapsedTimeTicks(Number(fourHours) - 1),
      })._tag,
    ).toBe("Failure");
    expect(finishLongRest({ rest, restedTicks: fourHours })._tag).toBe(
      "Success",
    );
  });

  test("meditation distinguishes an ineligible character from an unreadable retained trait", () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:meditating-human"),
        build: {
          ...build,
          species: authoredUnitId("species_human"),
          speciesSize: "medium",
        },
        tempHp: Hp(0),
        unitLibrary,
      }),
    );
    expect(
      startLongRest({
        sheet,
        timing: { tag: "noPriorLongRest" },
        method: { kind: "trancelikeMeditation", unitLibrary },
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Trancelike meditation requires an earned species trait for that Long Rest method.",
      },
    });
    expect(
      startLongRest({
        sheet,
        timing: { tag: "noPriorLongRest" },
        method: {
          kind: "trancelikeMeditation",
          unitLibrary: unitLibraryWithoutResourcefulHumanTrait(),
        },
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: { message: "Unknown Unit id: species_human_resourceful" },
    });
  });

  test("Long Rest grants Heroic Inspiration from retained rest-triggered feature facts", () => {
    const humanBuild: FixtureBuild = {
      ...armorClassBuild({ startingClass: "class_fighter" }),
      species: authoredUnitId("species_human"),
      speciesSize: "medium",
    };

    for (const initialHeroicInspiration of [
      CHARACTER_SHEET_NO_HEROIC_INSPIRATION,
      CHARACTER_SHEET_HEROIC_INSPIRATION_AVAILABLE,
    ] as const) {
      const sheet = requireSuccess(
        rebuildCharacterSheetFixture({
          characterId: characterSheetId(
            `character:resourceful:${initialHeroicInspiration.tag}`,
          ),
          build: humanBuild,
          currentHp: Hp(6),
          tempHp: Hp(0),
          unitLibrary,
          heroicInspiration: initialHeroicInspiration,
        }),
      );

      const rested = requireSuccess(completeLongRest({ sheet, unitLibrary }));

      expect(rested.heroicInspiration).toEqual(
        CHARACTER_SHEET_HEROIC_INSPIRATION_AVAILABLE,
      );
    }
  });

  test("Long Rest preserves Heroic Inspiration state without retained rest-triggered feature facts", () => {
    for (const initialHeroicInspiration of [
      CHARACTER_SHEET_NO_HEROIC_INSPIRATION,
      CHARACTER_SHEET_HEROIC_INSPIRATION_AVAILABLE,
    ] as const) {
      const sheet = requireSuccess(
        rebuildCharacterSheetFixture({
          characterId: characterSheetId(
            `character:no-resourceful:${initialHeroicInspiration.tag}`,
          ),
          build,
          currentHp: Hp(6),
          tempHp: Hp(0),
          unitLibrary,
          heroicInspiration: initialHeroicInspiration,
        }),
      );

      const rested = requireSuccess(completeLongRest({ sheet, unitLibrary }));

      expect(rested.heroicInspiration).toEqual(initialHeroicInspiration);
    }
  });

  test("Long Rest reports unknown retained Heroic Inspiration Unit refs", () => {
    const humanBuild: FixtureBuild = {
      ...armorClassBuild({ startingClass: "class_fighter" }),
      species: authoredUnitId("species_human"),
      speciesSize: "medium",
    };
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:resourceful-missing-unit"),
        build: humanBuild,
        currentHp: Hp(6),
        tempHp: Hp(0),
        unitLibrary,
      }),
    );
    const missingResourcefulUnitLibrary =
      unitLibraryWithoutResourcefulHumanTrait();

    expect(
      completeLongRest({ sheet, unitLibrary: missingResourcefulUnitLibrary }),
    ).toMatchObject({
      _tag: "Failure",
      failure: { message: "Unknown Unit id: species_human_resourceful" },
    });
  });

  test("Weapon Mastery Long Rest route wrapper leaves unrelated Long Rest failures unrouted", () => {
    const humanWeaponMasteryBuild: FixtureBuild = {
      ...weaponMasteryBuild({
        startingClass: "class_fighter",
        featureUnitId: "fighter_weapon_mastery",
        selectedWeaponUnitIds: [
          "weapon_longsword",
          "weapon_dagger",
          "weapon_spear",
        ],
      }),
      species: authoredUnitId("species_human"),
      speciesSize: "medium",
    };
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId(
          "character:resourceful-missing-unit-weapon-mastery-route",
        ),
        build: humanWeaponMasteryBuild,
        currentHp: Hp(6),
        tempHp: Hp(0),
        unitLibrary,
      }),
    );
    const missingResourcefulUnitLibrary =
      unitLibraryWithoutResourcefulHumanTrait();

    const result = completeLongRestWeaponMasteryReselectionWithRoute({
      sheet,
      unitLibrary: missingResourcefulUnitLibrary,
      weaponMasteryReselections: [
        {
          featureUnitId: authoredUnitId("fighter_weapon_mastery"),
          selectedWeaponUnitIds: [
            authoredUnitId("weapon_longsword"),
            authoredUnitId("weapon_dagger"),
            authoredUnitId("weapon_shortsword"),
          ],
        },
      ],
    });

    expect(result).toMatchObject({
      tag: "rejected",
      route: "none",
      issue: { message: "Unknown Unit id: species_human_resourceful" },
      qRoute: [],
    });
  });

  test(weaponMasteryLongRestReselectionTestName, () => {
    const cases = [
      {
        classUnitId: "class_fighter",
        featureUnitId: "fighter_weapon_mastery",
        before: ["weapon_longsword", "weapon_dagger", "weapon_spear"],
        after: ["weapon_longsword", "weapon_dagger", "weapon_shortsword"],
      },
      {
        classUnitId: "class_barbarian",
        featureUnitId: "barbarian_weapon_mastery",
        before: ["weapon_longsword", "weapon_dagger"],
        after: ["weapon_longsword", "weapon_shortsword"],
      },
      {
        classUnitId: "class_paladin",
        featureUnitId: "paladin_weapon_mastery",
        before: ["weapon_longsword", "weapon_dagger"],
        after: ["weapon_spear", "weapon_flail"],
      },
      {
        classUnitId: "class_ranger",
        featureUnitId: "ranger_weapon_mastery",
        before: ["weapon_longsword", "weapon_dagger"],
        after: ["weapon_spear", "weapon_flail"],
      },
      {
        classUnitId: "class_rogue",
        featureUnitId: "rogue_weapon_mastery",
        before: ["weapon_dagger", "weapon_shortbow"],
        after: ["weapon_spear", "weapon_shortsword"],
      },
    ] as const;

    for (const testCase of cases) {
      const sheet = requireSuccess(
        rebuildCharacterSheetFixture({
          characterId: characterSheetId(
            `character:${testCase.featureUnitId}:long-rest`,
          ),
          build: weaponMasteryBuild({
            startingClass: testCase.classUnitId,
            featureUnitId: testCase.featureUnitId,
            selectedWeaponUnitIds: testCase.before,
          }),
          currentHp: Hp(6),
          tempHp: Hp(2),
          unitLibrary,
        }),
      );
      const reselection = {
        featureUnitId: authoredUnitId(testCase.featureUnitId),
        selectedWeaponUnitIds: authoredNonEmptyUnitIds(testCase.after),
      } satisfies CharacterSheetWeaponMasteryReselection;

      const routed = completeLongRestWeaponMasteryReselectionWithRoute({
        sheet,
        unitLibrary,
        weaponMasteryReselections: [reselection],
      });
      expect(routed).toMatchObject({
        tag: "accepted",
        route: "weaponMastery",
        qRoute: [
          {
            kind: "retainCharacterSheetSelectedReferences",
            subject: "selectedReferenceProjection",
            owner: "selectedReference",
          },
          {
            kind: "completeCharacterSheetRest",
            subject: "selectedReferenceProjection",
            fill: "projectionSelection",
            holes: [],
            owner: "selectedReference",
          },
        ],
      });
      if (routed.tag !== "accepted") {
        throw new Error("Valid Weapon Mastery reselection must be accepted.");
      }
      const rested = routed.sheet;

      expect(
        selectedClassChoiceUnitIds(rested.build, testCase.featureUnitId),
      ).toEqual(testCase.after);
      expect(rested.hitPoints).toEqual({
        tag: "positive",
        currentHp: characterSheetHitPointMaximum(rested),
        tempHp: 0,
      });
    }
  });

  test("rejects Weapon Mastery Long Rest reselection above the Surface change count", () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:fighter-mastery-reject"),
        build: weaponMasteryBuild({
          startingClass: "class_fighter",
          featureUnitId: "fighter_weapon_mastery",
          selectedWeaponUnitIds: [
            "weapon_longsword",
            "weapon_dagger",
            "weapon_spear",
          ],
        }),
        tempHp: Hp(0),
        unitLibrary,
      }),
    );

    const result = completeLongRestWeaponMasteryReselectionWithRoute({
      sheet,
      unitLibrary,
      weaponMasteryReselections: [
        {
          featureUnitId: authoredUnitId("fighter_weapon_mastery"),
          selectedWeaponUnitIds: [
            authoredUnitId("weapon_longsword"),
            authoredUnitId("weapon_shortsword"),
            authoredUnitId("weapon_flail"),
          ],
        },
      ],
    });

    expect(result).toMatchObject({
      tag: "rejected",
      route: "weaponMastery",
      issue: {
        message:
          "Weapon Mastery Long Rest reselection changes too many weapon choices.",
      },
      qRoute: [
        {
          kind: "resolveCharacterSheetSubject",
          subject: "selectedReferenceProjection",
          fill: "projectionSelection",
          holes: ["projectionChoice"],
          owner: "selectedReference",
        },
      ],
    });
  });

  test("uses the class-level Weapon Mastery count for Long Rest reselection", () => {
    const masteryBuild = weaponMasteryBuild({
      startingClass: "class_fighter",
      advancements: ["class_fighter", "class_fighter", "class_fighter"],
      featureUnitId: "fighter_weapon_mastery",
      selectedWeaponUnitIds: [
        "weapon_longsword",
        "weapon_dagger",
        "weapon_spear",
        "weapon_shortbow",
      ],
    });
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:fighter-level-4-mastery"),
        build: {
          ...masteryBuild,
          features: [
            ...masteryBuild.features,
            {
              kind: "selectedClassChoice",
              selectedFromUnitId: authoredUnitId("class_fighter"),
              unitId: authoredUnitId("subclass_fighter_champion"),
            },
          ],
        },
        currentHp: Hp(8),
        tempHp: Hp(0),
        unitLibrary,
      }),
    );

    const rested = requireSuccess(
      completeLongRest({
        sheet,
        unitLibrary,
        weaponMasteryReselections: [
          {
            featureUnitId: authoredUnitId("fighter_weapon_mastery"),
            selectedWeaponUnitIds: [
              authoredUnitId("weapon_longsword"),
              authoredUnitId("weapon_dagger"),
              authoredUnitId("weapon_spear"),
              authoredUnitId("weapon_flail"),
            ],
          },
        ],
      }),
    );

    expect(
      selectedClassChoiceUnitIds(rested.build, "fighter_weapon_mastery"),
    ).toEqual([
      "weapon_longsword",
      "weapon_dagger",
      "weapon_spear",
      "weapon_flail",
    ]);
    expect(selectedClassChoiceUnitIds(rested.build, "class_fighter")).toEqual([
      "subclass_fighter_champion",
    ]);
  });

  test("Short Rest restores Pact Slots without touching ordinary Spell Slots", () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:short-rest-pact"),
        build: wizardWarlockBuild(),
        tempHp: Hp(0),
        unitLibrary,
        spellSlotExpenditures: [
          { spellLevel: spellSlotLevel(1), expended: resourceCount(1) },
        ],
        pactSlots: { expended: resourceCount(1) },
      }),
    );

    const rested = requireSuccess(completeShortRest({ sheet, unitLibrary }));

    expect(characterSheetSpellSlots(rested)).toEqual([
      { spellLevel: 1, count: 2, expended: 1 },
    ]);
    expect(characterSheetPactSlots(rested)).toEqual({
      slotLevel: 1,
      count: 1,
      expended: 0,
    });
  });

  test("Short Rest spends Hit Dice to restore HP without touching Spell Slots", () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:short-rest-hit-dice"),
        build: wizardBuild({ wizardAdvancements: 1 }),
        currentHp: Hp(7),
        tempHp: Hp(2),
        unitLibrary,
        spellSlotExpenditures: [
          { spellLevel: spellSlotLevel(1), expended: resourceCount(1) },
        ],
        spentHitDice: [
          {
            classUnitId: authoredUnitId("class_wizard"),
            spent: resourceCount(1),
          },
        ],
      }),
    );

    const rested = requireSuccess(
      completeShortRest({
        sheet,
        unitLibrary,
        spendHitDice: [
          {
            classUnitId: authoredUnitId("class_wizard"),
            roll: DieRollResult(4),
          },
        ],
      }),
    );

    expect(rested.hitPoints).toEqual({
      tag: "positive",
      currentHp: characterSheetHitPointMaximum(rested),
      tempHp: 2,
    });
    expect(requireSuccess(characterSheetHitDice(rested, unitLibrary))).toEqual([
      { classUnitId: "class_wizard", dieSize: 6, total: 2, spent: 2 },
    ]);
    expect(characterSheetSpellSlots(rested)).toEqual([
      { spellLevel: 1, count: 3, expended: 1 },
    ]);
  });

  test("rest interruptions apply only the RAW rest benefits they grant", () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:rest-interruption"),
        build: wizardBuild({ wizardAdvancements: 1 }),
        currentHp: Hp(7),
        tempHp: Hp(0),
        unitLibrary,
        spellSlotExpenditures: [
          { spellLevel: spellSlotLevel(1), expended: resourceCount(1) },
        ],
      }),
    );

    expect(interruptShortRest({ sheet, interruption: "takeDamage" })).toEqual({
      tag: "shortRestInterruptedNoBenefit",
      sheet,
      interruption: "takeDamage",
    });

    const earlyLongRestInterruption = requireSuccess(
      interruptLongRest({
        sheet,
        unitLibrary,
        restedTicks: elapsedTimeTicks(
          Number(CHARACTER_SHEET_SHORT_REST_TICKS) - 1,
        ),
        interruption: "castNonCantripSpell",
        interruptionsIncludingThisOne: resourceCount(1),
      }),
    );
    expect(earlyLongRestInterruption).toMatchObject({
      tag: "longRestInterruptedNoBenefit",
      interruption: "castNonCantripSpell",
      requiredLongRestTicks: elapsedTimeTicks(
        Number(CHARACTER_SHEET_LONG_REST_BASE_TICKS) +
          Number(CHARACTER_SHEET_SHORT_REST_TICKS),
      ),
    });
    expect(earlyLongRestInterruption.rest).toMatchObject({
      tag: "longRestStarted",
      sheet,
      requiredRestTicks: earlyLongRestInterruption.requiredLongRestTicks,
    });
    expect(
      interruptLongRest({
        sheet,
        unitLibrary,
        restedTicks: elapsedTimeTicks(
          Number(CHARACTER_SHEET_SHORT_REST_TICKS) - 1,
        ),
        interruption: "takeDamage",
        interruptionsIncludingThisOne: resourceCount(1),
        spendHitDice: [
          {
            classUnitId: authoredUnitId("class_wizard"),
            roll: DieRollResult(4),
          },
        ],
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Interrupted Long Rest before 1 hour cannot receive Short Rest benefit inputs.",
      },
    });
    expect(
      interruptLongRest({
        sheet,
        unitLibrary,
        restedTicks: CHARACTER_SHEET_SHORT_REST_TICKS,
        interruption: {
          tag: "physicalExertion",
          durationTicks: elapsedTimeTicks(
            Number(CHARACTER_SHEET_SHORT_REST_TICKS) - 1,
          ),
        },
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Long Rest physical exertion interruption requires at least 1 hour.",
      },
    });
    for (const restedTicks of [
      CHARACTER_SHEET_LONG_REST_BASE_TICKS,
      elapsedTimeTicks(Number(CHARACTER_SHEET_LONG_REST_BASE_TICKS) + 1),
    ]) {
      expect(
        interruptLongRest({
          sheet,
          unitLibrary,
          restedTicks,
          interruption: "takeDamage",
          interruptionsIncludingThisOne: resourceCount(1),
        }),
      ).toMatchObject({
        _tag: "Failure",
        failure: {
          message:
            "Long Rest interruption requires rested time before the required Long Rest duration.",
        },
      });
    }

    const lateLongRestInterruption = requireSuccess(
      interruptLongRest({
        sheet,
        unitLibrary,
        restedTicks: CHARACTER_SHEET_SHORT_REST_TICKS,
        interruption: {
          tag: "physicalExertion",
          durationTicks: CHARACTER_SHEET_SHORT_REST_TICKS,
        },
        interruptionsIncludingThisOne: resourceCount(1),
        spendHitDice: [
          {
            classUnitId: authoredUnitId("class_wizard"),
            roll: DieRollResult(4),
          },
        ],
      }),
    );

    expect(lateLongRestInterruption.tag).toBe(
      "longRestInterruptedWithShortRestBenefits",
    );
    expect(lateLongRestInterruption.interruption).toEqual({
      tag: "physicalExertion",
      durationTicks: CHARACTER_SHEET_SHORT_REST_TICKS,
    });
    expect(lateLongRestInterruption.requiredLongRestTicks).toBe(
      Number(CHARACTER_SHEET_LONG_REST_BASE_TICKS) +
        Number(CHARACTER_SHEET_SHORT_REST_TICKS),
    );
    expect(lateLongRestInterruption.rest).toMatchObject({
      tag: "longRestStarted",
      requiredRestTicks: lateLongRestInterruption.requiredLongRestTicks,
    });
    expect(characterSheetCurrentHp(lateLongRestInterruption.rest.sheet)).toBe(
      12,
    );
    expect(
      requireSuccess(
        characterSheetHitDice(lateLongRestInterruption.rest.sheet, unitLibrary),
      ),
    ).toEqual([
      { classUnitId: "class_wizard", dieSize: 6, total: 2, spent: 1 },
    ]);
    expect(
      characterSheetSpellSlots(lateLongRestInterruption.rest.sheet),
    ).toEqual([{ spellLevel: 1, count: 3, expended: 1 }]);
  });

  test("Short Rest applies minimum healing to each spent Hit Die", () => {
    const baseWizardBuild = wizardBuild({ wizardAdvancements: 1 });
    const lowConWizardBuild: FixtureBuild = {
      ...baseWizardBuild,
      progression: {
        ...baseWizardBuild.progression,
        advancements: baseWizardBuild.progression.advancements.map(
          (advancement) => ({ ...advancement, constitutionModifierAtGain: -1 }),
        ),
      },
      abilityScores: expectSuccess(
        abilityScoreAssignment({
          str: 13,
          dex: 14,
          con: 8,
          int: 16,
          wis: 12,
          cha: 10,
        }),
      ),
    };
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:short-rest-minimum-hit-dice"),
        build: lowConWizardBuild,
        currentHp: Hp(7),
        tempHp: Hp(0),
        unitLibrary,
      }),
    );

    const rested = requireSuccess(
      completeShortRest({
        sheet,
        unitLibrary,
        spendHitDice: [
          {
            classUnitId: authoredUnitId("class_wizard"),
            roll: DieRollResult(1),
          },
          {
            classUnitId: authoredUnitId("class_wizard"),
            roll: DieRollResult(1),
          },
        ],
      }),
    );

    expect(rested.hitPoints).toEqual({
      tag: "positive",
      currentHp: characterSheetHitPointMaximum(rested),
      tempHp: 0,
    });
    expect(requireSuccess(characterSheetHitDice(rested, unitLibrary))).toEqual([
      { classUnitId: "class_wizard", dieSize: 6, total: 2, spent: 2 },
    ]);
  });

  test("Short Rest rejects spending more Hit Dice than remain", () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:short-rest-spent-hit-dice"),
        build: wizardBuild({ wizardAdvancements: 0 }),
        currentHp: Hp(4),
        tempHp: Hp(0),
        unitLibrary,
        spentHitDice: [
          {
            classUnitId: authoredUnitId("class_wizard"),
            spent: resourceCount(1),
          },
        ],
      }),
    );

    expect(
      completeShortRest({
        sheet,
        unitLibrary,
        spendHitDice: [
          {
            classUnitId: authoredUnitId("class_wizard"),
            roll: DieRollResult(4),
          },
        ],
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message: "Short Rest cannot spend more Hit Dice than remain.",
      },
    });
  });

  test("rejects Arcane Recovery atomically when the same Short Rest requests an unavailable preparation change", () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId(
          "character:arcane-recovery-with-invalid-preparation",
        ),
        build: wizardBuild({ wizardAdvancements: 3 }),
        tempHp: Hp(0),
        unitLibrary,
        spellSlotExpenditures: [
          { spellLevel: spellSlotLevel(2), expended: resourceCount(1) },
        ],
      }),
    );

    expect(
      completeShortRestSpellSlotRecoveryWithRoute({
        sheet,
        unitLibrary,
        spellSlotRecoveries: [
          {
            featureUnitId: authoredUnitId("wizard_arcane_recovery"),
            refundSpellSlots: [
              { spellLevel: spellSlotLevel(2), count: resourceCount(1) },
            ],
          },
        ],
        preparedSpellReplacement: {
          spellcastingSourceUnitId: authoredUnitId("class_wizard"),
          removedSpellUnitId: authoredUnitId("magic_missile"),
          addedSpellUnitId: authoredUnitId("shield"),
        },
      }),
    ).toEqual({
      tag: "rejected",
      route: "none",
      issue: {
        tag: "characterSheetIssue",
        message:
          "Prepared Spell replacement requires one owned Short Rest replacement feature.",
      },
      qRoute: [],
    });
    expect(sheet.restFeatureUses).toEqual([]);
    expect(characterSheetSpellSlots(sheet)).toContainEqual({
      spellLevel: 2,
      count: 3,
      expended: 1,
    });
  });

  test("Arcane Recovery refunds expended ordinary Spell Slots once per Long Rest", () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:arcane-recovery"),
        build: wizardBuild({ wizardAdvancements: 3 }),
        tempHp: Hp(0),
        unitLibrary,
        spellSlotExpenditures: [
          { spellLevel: spellSlotLevel(1), expended: resourceCount(2) },
          { spellLevel: spellSlotLevel(2), expended: resourceCount(1) },
        ],
      }),
    );

    const routed = completeShortRestSpellSlotRecoveryWithRoute({
      sheet,
      unitLibrary,
      spellSlotRecoveries: [
        {
          featureUnitId: authoredUnitId("wizard_arcane_recovery"),
          refundSpellSlots: [
            { spellLevel: spellSlotLevel(2), count: resourceCount(1) },
          ],
        },
      ],
    });
    expect(routed).toMatchObject({
      tag: "accepted",
      route: "spellSlotRecovery",
      qRoute: [
        {
          kind: "completeCharacterSheetRest",
          subject: "spellResource",
          fill: "recoverySelection",
          holes: [],
          owner: "spellSlot",
        },
      ],
    });
    if (routed.tag !== "accepted") {
      throw new Error("Valid Arcane Recovery must be accepted.");
    }
    const rested = routed.sheet;

    expect(characterSheetSpellSlots(rested)).toEqual([
      { spellLevel: 1, count: 4, expended: 2 },
      { spellLevel: 2, count: 3, expended: 0 },
    ]);
    expect(rested.restFeatureUses).toEqual([
      {
        tag: "resourceRecovery",
        featureUnitId: authoredUnitId("wizard_arcane_recovery"),
        usedSinceLongRest: true,
      },
    ]);
    expect(
      completeShortRest({
        sheet: rested,
        unitLibrary,
        spellSlotRecoveries: [
          {
            featureUnitId: authoredUnitId("wizard_arcane_recovery"),
            refundSpellSlots: [
              { spellLevel: spellSlotLevel(1), count: resourceCount(1) },
            ],
          },
        ],
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "This Spell Slot recovery feature cannot be used again until a Long Rest.",
      },
    });
  });

  test("Arcane Recovery route wrapper reports Feature Resource owner for use lockout rejection", () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId(
          "character:arcane-recovery-route-lockout",
        ),
        build: wizardBuild({ wizardAdvancements: 3 }),
        tempHp: Hp(0),
        unitLibrary,
        spellSlotExpenditures: [
          { spellLevel: spellSlotLevel(1), expended: resourceCount(1) },
        ],
        restFeatureUses: [
          {
            tag: "resourceRecovery",
            featureUnitId: authoredUnitId("wizard_arcane_recovery"),
            usedSinceLongRest: true,
          },
        ],
      }),
    );

    const routed = completeShortRestSpellSlotRecoveryWithRoute({
      sheet,
      unitLibrary,
      spellSlotRecoveries: [
        {
          featureUnitId: authoredUnitId("wizard_arcane_recovery"),
          refundSpellSlots: [
            { spellLevel: spellSlotLevel(1), count: resourceCount(1) },
          ],
        },
      ],
    });

    expect(routed).toMatchObject({
      tag: "rejected",
      route: "spellSlotRecovery",
      issue: {
        message:
          "This Spell Slot recovery feature cannot be used again until a Long Rest.",
      },
      qRoute: [
        {
          kind: "resolveCharacterSheetSubject",
          subject: "featureResource",
          fill: "recoverySelection",
          holes: ["recoveryChoice"],
          owner: "featureResource",
        },
      ],
    });
  });

  test("Long Rest Arcane Recovery route wrapper omits qRoute when no Arcane Recovery reset occurred", () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:arcane-recovery-route-none"),
        build: armorClassBuild({ startingClass: "class_fighter" }),
        tempHp: Hp(0),
        unitLibrary,
      }),
    );

    const routed = completeLongRestSpellSlotRecoveryResetWithRoute({
      sheet,
      unitLibrary,
    });

    expect(routed).toMatchObject({
      tag: "accepted",
      route: "none",
      qRoute: [],
    });
  });

  test("Long Rest Arcane Recovery route reports both reset and rejected completion outcomes", () => {
    const wizard = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId(
          "character:synthetic-arcane-recovery-reset-route",
        ),
        build: wizardBuild({ wizardAdvancements: 1 }),
        tempHp: Hp(0),
        unitLibrary,
        restFeatureUses: [
          {
            tag: "resourceRecovery",
            featureUnitId: authoredUnitId("wizard_arcane_recovery"),
            usedSinceLongRest: true,
          },
        ],
      }),
    );
    expect(
      completeLongRestSpellSlotRecoveryResetWithRoute({
        sheet: wizard,
        unitLibrary,
      }),
    ).toMatchObject({
      tag: "accepted",
      route: "spellSlotRecovery",
      qRoute: [
        {
          kind: "completeCharacterSheetRest",
          subject: "spellResource",
          fill: "recoverySelection",
          holes: [],
          owner: "spellSlot",
        },
      ],
    });

    expect(
      completeLongRestSpellSlotRecoveryResetWithRoute({
        sheet: wizard,
        unitLibrary,
        druidCircleLandChoice: "arid",
      }),
    ).toMatchObject({
      tag: "rejected",
      route: "none",
      qRoute: [],
    });
  });

  test("spends and restores each earned Spell Slot recovery feature independently", () => {
    const arcaneRecovery = authoredUnitId("wizard_arcane_recovery");
    const secondRecovery = authoredUnitId("synthetic_second_recovery");
    const wizardId = authoredUnitId("class_wizard");
    const wizard = unitLibrary.requireUnit(wizardId);
    const recovery = unitLibrary.requireUnit(arcaneRecovery);
    if (wizard.kind !== "class" || recovery.kind !== "class_feature") {
      throw new Error(
        "Recovery test requires the Wizard and Arcane Recovery Units.",
      );
    }
    const secondFeature = {
      ...recovery,
      id: secondRecovery,
      name: "Synthetic Second Recovery",
      acquiredAtLevel: 4,
      provenance: {
        kind: "synthetic-test",
        section: "independent Spell Slot recovery fixture",
      },
    } as const;
    const wizardWithSecondFeature = {
      ...wizard,
      featureGrants: [
        ...wizard.featureGrants,
        { level: 4, unitId: secondRecovery },
      ],
    };
    const fixtureUnits = [wizardWithSecondFeature, secondFeature];
    const recoveryUnitLibrary: UnitCatalog = {
      getUnit: (id) => {
        const fixture = fixtureUnits.find((unit) => unit.id === id);
        return fixture === undefined
          ? unitLibrary.getUnit(id)
          : Option.some(fixture);
      },
      listUnits: () => [
        ...unitLibrary
          .listUnits()
          .map((unit) =>
            unit.id === wizardId ? wizardWithSecondFeature : unit,
          ),
        secondFeature,
      ],
      requireUnit: (id) =>
        fixtureUnits.find((unit) => unit.id === id) ??
        unitLibrary.requireUnit(id),
    };
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId(
          "character:independent-spell-slot-recovery",
        ),
        build: buildFor("wizard", 4),
        unitLibrary: recoveryUnitLibrary,
        tempHp: Hp(0),
        spellSlotExpenditures: [
          { spellLevel: spellSlotLevel(1), expended: resourceCount(3) },
        ],
      }),
    );

    const recover = (
      currentSheet: typeof sheet,
      ...features: [typeof arcaneRecovery, ...Array<typeof arcaneRecovery>]
    ) =>
      completeShortRest({
        sheet: currentSheet,
        unitLibrary: recoveryUnitLibrary,
        spellSlotRecoveries: Arr.map(features, (featureUnitId) => ({
          featureUnitId,
          refundSpellSlots: [
            { spellLevel: spellSlotLevel(1), count: resourceCount(1) },
          ],
        })),
      });
    expect(
      recover(sheet, authoredUnitId("synthetic_unearned_recovery")),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message: "Short Rest Spell Slot recovery requires an earned feature.",
      },
    });
    expect(recover(sheet, authoredUnitId("wizard_ritual_adept"))).toMatchObject(
      {
        _tag: "Failure",
        failure: {
          message:
            "The selected feature does not recover Spell Slots on a Short Rest.",
        },
      },
    );
    expect(recover(sheet, arcaneRecovery, arcaneRecovery)).toMatchObject({
      _tag: "Failure",
    });
    expect(sheet.restFeatureUses).toEqual([]);
    const afterSecond = requireSuccess(
      recover(sheet, arcaneRecovery, secondRecovery),
    );
    expect(recover(afterSecond, secondRecovery)).toMatchObject({
      _tag: "Failure",
    });
    expect(afterSecond.restFeatureUses).toEqual([
      {
        tag: "resourceRecovery",
        featureUnitId: arcaneRecovery,
        usedSinceLongRest: true,
      },
      {
        tag: "resourceRecovery",
        featureUnitId: secondRecovery,
        usedSinceLongRest: true,
      },
    ]);
    const reopened = requireSuccess(
      parseCharacterSheet(
        requireSuccess(
          retainCharacterSheet({
            sheet: afterSecond,
            unitLibrary: recoveryUnitLibrary,
          }),
        ),
        recoveryUnitLibrary,
      ),
    );
    expect(reopened.restFeatureUses).toEqual(afterSecond.restFeatureUses);
    expect(recover(reopened, arcaneRecovery)).toMatchObject({
      _tag: "Failure",
    });
    expect(characterSheetSpellSlots(afterSecond)).toContainEqual({
      spellLevel: 1,
      count: 4,
      expended: 1,
    });
    expect(
      requireSuccess(
        completeLongRest({
          sheet: afterSecond,
          unitLibrary: recoveryUnitLibrary,
        }),
      ).restFeatureUses,
    ).toEqual([]);
  });

  test("Arcane Recovery rejects refunds above its level budget", () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:arcane-recovery-budget"),
        build: wizardBuild({ wizardAdvancements: 1 }),
        tempHp: Hp(0),
        unitLibrary,
        spellSlotExpenditures: [
          { spellLevel: spellSlotLevel(1), expended: resourceCount(2) },
        ],
      }),
    );

    expect(
      completeShortRest({
        sheet,
        unitLibrary,
        spellSlotRecoveries: [
          {
            featureUnitId: authoredUnitId("wizard_arcane_recovery"),
            refundSpellSlots: [
              { spellLevel: spellSlotLevel(1), count: resourceCount(2) },
            ],
          },
        ],
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Spell Slot recovery refund exceeds the feature's combined slot level cap.",
      },
    });
  });

  test("Arcane Recovery attributes a Pact-level-only refund rejection to Pact Slots", () => {
    const baseBuild = wizardWarlockBuild();
    if (baseBuild.spellcasting === undefined) {
      throw new Error("Synthetic Wizard/Warlock build requires spellcasting.");
    }
    const warlockSource = warlockMagicalCunningBuild({
      warlockAdvancements: 1,
      pactSlotCount: 1,
      pactSlotLevel: 2,
    }).spellcasting?.sources[0];
    if (warlockSource === undefined) {
      throw new Error(
        "Synthetic Warlock build requires a spellcasting source.",
      );
    }
    const pactLevelTwoBuild: FixtureBuild = {
      ...baseBuild,
      progression: armorClassBuild({
        startingClass: "class_wizard",
        advancements: ["class_wizard", "class_wizard", "class_warlock"],
      }).progression,
      spellcasting: {
        ...baseBuild.spellcasting,
        sources: [...baseBuild.spellcasting.sources, warlockSource],
        slotPools: {
          ...baseBuild.spellcasting.slotPools,
          pactMagic: {
            kind: "pactMagic" as const,
            slotLevel: spellSlotLevel(2),
            count: resourceCount(1),
          },
        },
      },
    };
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId(
          "character:synthetic-arcane-recovery-pact-boundary",
        ),
        build: pactLevelTwoBuild,
        tempHp: Hp(0),
        unitLibrary,
        pactSlots: { expended: resourceCount(1) },
      }),
    );

    expect(
      completeShortRestSpellSlotRecoveryWithRoute({
        sheet,
        unitLibrary,
        spellSlotRecoveries: [
          {
            featureUnitId: authoredUnitId("wizard_arcane_recovery"),
            refundSpellSlots: [
              { spellLevel: spellSlotLevel(2), count: resourceCount(1) },
            ],
          },
        ],
      }),
    ).toMatchObject({
      tag: "rejected",
      route: "spellSlotRecovery",
      issue: {
        message: "Recovery refund must match existing Spell Slot levels.",
      },
      qRoute: [{ owner: "pactSlot" }],
    });
  });

  test("rejects Arcane Recovery use state for sheets without the feature", () => {
    const sheet = rebuildCharacterSheetFixture({
      characterId: characterSheetId("character:arcane-recovery-non-owner"),
      build: armorClassBuild({ startingClass: "class_fighter" }),
      tempHp: Hp(0),
      unitLibrary,
      restFeatureUses: [
        {
          tag: "resourceRecovery",
          featureUnitId: authoredUnitId("wizard_arcane_recovery"),
          usedSinceLongRest: true,
        },
      ],
    });

    expect(sheet).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Resource recovery use state requires an earned recovery limited until a Long Rest.",
      },
    });
  });

  test(magicalCunningPactSlotRecoveryTestName, () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:magical-cunning"),
        build: buildFor("warlock", 2),
        tempHp: Hp(0),
        unitLibrary,
        pactSlots: { expended: resourceCount(2) },
      }),
    );

    const recovered = requireSuccess(
      completeMagicalCunningRite({ sheet, unitLibrary }),
    );

    expect(characterSheetPactSlots(recovered)).toEqual({
      slotLevel: 1,
      count: 2,
      expended: 1,
    });
    expect(recovered.restFeatureUses).toEqual([
      {
        tag: "resourceRecovery",
        featureUnitId: authoredUnitId("warlock_magical_cunning"),
        usedSinceLongRest: true,
      },
    ]);
    expect(
      requireSuccess(
        parseCharacterSheet(
          requireSuccess(
            retainCharacterSheet({ sheet: recovered, unitLibrary }),
          ),
          unitLibrary,
        ),
      ).restFeatureUses,
    ).toEqual(recovered.restFeatureUses);
    expect(
      completeMagicalCunningRite({ sheet: recovered, unitLibrary }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message: "Magical Cunning cannot be used again until a Long Rest.",
      },
    });

    const rested = requireSuccess(
      completeLongRest({ sheet: recovered, unitLibrary }),
    );

    expect(characterSheetPactSlots(rested)).toEqual({
      slotLevel: 1,
      count: 2,
      expended: 0,
    });
    expect(rested.restFeatureUses).toEqual([]);
  });

  test(magicalCunningRoundUpTestName, () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:magical-cunning-round-up"),
        build: warlockMagicalCunningBuild({
          warlockAdvancements: 10,
          pactSlotCount: 3,
          pactSlotLevel: 5,
        }),
        tempHp: Hp(0),
        unitLibrary,
        pactSlots: { expended: resourceCount(3) },
      }),
    );

    const recovered = requireSuccess(
      completeMagicalCunningRite({ sheet, unitLibrary }),
    );

    expect(characterSheetPactSlots(recovered)).toEqual({
      slotLevel: 5,
      count: 3,
      expended: 1,
    });
  });

  test.each([
    { level: 19, expendedAfterRite: 2 },
    { level: 20, expendedAfterRite: 0 },
  ])(
    "uses the owning Warlock level $level for Eldritch Master recovery",
    ({ level, expendedAfterRite }) => {
      const sheet = requireSuccess(
        rebuildCharacterSheetFixture({
          characterId: characterSheetId("character:eldritch-master"),
          build: warlockMagicalCunningBuild({
            warlockAdvancements: level - 1,
            pactSlotCount: 4,
            pactSlotLevel: 5,
          }),
          tempHp: Hp(0),
          unitLibrary,
          pactSlots: { expended: resourceCount(4) },
        }),
      );
      const recovered = requireSuccess(
        completeMagicalCunningRite({ sheet, unitLibrary }),
      );

      expect(characterSheetPactSlots(recovered)?.expended).toBe(
        expendedAfterRite,
      );
      expect(
        completeMagicalCunningRite({ sheet: recovered, unitLibrary }),
      ).toMatchObject({
        _tag: "Failure",
        failure: {
          message: "Magical Cunning cannot be used again until a Long Rest.",
        },
      });
    },
  );

  test("Magical Cunning omits Pact Slot expenditure after recovering the only slot", () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId(
          "character:synthetic-magical-cunning-full-recovery",
        ),
        build: warlockMagicalCunningBuild({
          warlockAdvancements: 1,
          pactSlotCount: 1,
          pactSlotLevel: 1,
        }),
        tempHp: Hp(0),
        unitLibrary,
        pactSlots: { expended: resourceCount(1) },
      }),
    );

    expect(
      requireSuccess(completeMagicalCunningRite({ sheet, unitLibrary }))
        .pactSlotExpenditure,
    ).toBeUndefined();
  });

  test(magicalCunningFeatureOwnershipTestName, () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:magical-cunning-level-one"),
        build: warlockMagicalCunningBuild({
          warlockAdvancements: 0,
          pactSlotCount: 1,
          pactSlotLevel: 1,
        }),
        tempHp: Hp(0),
        unitLibrary,
        pactSlots: { expended: resourceCount(1) },
      }),
    );

    expect(completeMagicalCunningRite({ sheet, unitLibrary })).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Magical Cunning requires the Warlock Magical Cunning feature.",
      },
    });
  });
});
