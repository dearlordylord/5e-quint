import {
  computeTotalLevel,
  type CharacterBuild,
  type UnitCatalog,
} from "@dnd/character-creation-runtime";
import { SURFACE_SKILLS } from "@dnd/shared/game-facts";
import { characterLevel, Hp } from "@dnd/shared/types";
import { expect } from "vitest";

import {
  advanceClassLevelPathBuild,
  createClassLevelPathBuild,
  type ClassLevelPathScenario,
  type ComparedClassLevel,
} from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import {
  CHARACTER_SHEET_NO_OTHER_PROFICIENCY_BONUS,
  characterSheetAbilityCheckProficiencyBonus,
  characterSheetId,
  characterSheetResources,
  createFreshCharacterSheet,
  requireSuccess,
} from "./test-support.test-support.ts";
import { characterSheetProficiencyBonusForCharacterLevel } from "./index.ts";
import type {
  CharacterSheetInput,
  CharacterSheetResourceState,
} from "./sheet-types.ts";

export type ClassLevelSheetInput = Pick<
  CharacterSheetInput,
  | "druidCircleLand"
  | "druidWildShapeKnownFormStatBlockIds"
  | "fiendishResilience"
>;

export type ClassLevelSheetValues = {
  readonly proficiencyBonus: number;
  readonly skillProficiencyBonuses: Readonly<Record<string, number>>;
  readonly resourceMaximums: Readonly<Record<string, number>>;
};

const resourceKey = (resource: CharacterSheetResourceState): string =>
  resource.tag === "spellAccessFreeCast"
    ? `${resource.sourceUnitId}:${resource.spellId}`
    : resource.tag === "resourceRecovery"
      ? `${resource.unitId}:recovery`
      : resource.unitId;

/**
 * SRD 5.2.1 Orc, the species every scenario's draft takes: Adrenaline Rush has
 * Proficiency Bonus uses, +4 at levels 9 and 10.
 */
const ORC_RESOURCE_MAXIMUMS = {
  orc_adrenaline_rush: 4,
  orc_relentless_endurance: 1,
};

export function classLevelSheetValues(
  build: CharacterBuild,
  unitLibrary: UnitCatalog,
  sheetInput: ClassLevelSheetInput = {},
): ClassLevelSheetValues {
  const sheet = requireSuccess(
    createFreshCharacterSheet({
      characterId: characterSheetId("character:class-level-path"),
      build,
      unitLibrary,
      tempHp: Hp(0),
      hitPointMaximumReduction: Hp(0),
      conditions: [],
      ...sheetInput,
    }),
  );
  return {
    proficiencyBonus: characterSheetProficiencyBonusForCharacterLevel(
      characterLevel(computeTotalLevel(sheet.build.progression)),
    ),
    skillProficiencyBonuses: Object.fromEntries(
      SURFACE_SKILLS.map((skill) => [
        skill,
        requireSuccess(
          characterSheetAbilityCheckProficiencyBonus({
            build: sheet.build,
            unitLibrary,
            skill,
            otherProficiencyBonus: CHARACTER_SHEET_NO_OTHER_PROFICIENCY_BONUS,
          }),
        ).bonus,
      ]),
    ),
    resourceMaximums: Object.fromEntries(
      requireSuccess(characterSheetResources(sheet, unitLibrary)).map(
        (resource) => [resourceKey(resource), resource.count],
      ),
    ),
  };
}

export type ClassLevelResourceMaximums = Readonly<
  Partial<Record<ComparedClassLevel, Readonly<Record<string, number>>>>
>;

export function expectClassLevelSheetsAgree(
  scenario: ClassLevelPathScenario,
  unitLibrary: UnitCatalog,
  expected: {
    readonly comparedThrough?: ComparedClassLevel;
    readonly resourceMaximums?: ClassLevelResourceMaximums;
    readonly sheetInputs?: Readonly<
      Partial<Record<ComparedClassLevel, ClassLevelSheetInput>>
    >;
  } = {},
): void {
  const {
    comparedThrough = scenario.table[11] === undefined ? 10 : 11,
    resourceMaximums = {},
    sheetInputs = {},
  } = expected;
  let advanced = createClassLevelPathBuild(scenario, unitLibrary, 8);
  for (const level of ([9, 10, 11] as const).filter(
    (l) => l <= comparedThrough,
  )) {
    advanced = requireSuccess(
      advanceClassLevelPathBuild(scenario, unitLibrary, advanced, level),
    );
    const direct = classLevelSheetValues(
      createClassLevelPathBuild(scenario, unitLibrary, level),
      unitLibrary,
      sheetInputs[level],
    );
    expect(
      classLevelSheetValues(advanced, unitLibrary, sheetInputs[level]),
      `${scenario.draftIdStem} ${level} advanced sheet`,
    ).toEqual(direct);
    const levelMaximums = resourceMaximums[level];
    if (levelMaximums !== undefined)
      expect(
        direct.resourceMaximums,
        `${scenario.draftIdStem} ${level} resource maximums`,
      ).toEqual({ ...levelMaximums, ...ORC_RESOURCE_MAXIMUMS });
  }
}
