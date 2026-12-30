// A Cleric whose Blessed Strikes is Potent Spellcasting, for the tests in which
// a cantrip gives Temporary Hit Points.
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import { syntheticClassFeatureForTest } from "./battle-runtime.test-support.ts";
import {
  sacredFlameUnitId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

/** The caster of a spell battle, as such a Cleric with one cantrip. */
export function potentSpellcastingCleric(
  clericLevel: number,
  {
    cantripId = sacredFlameUnitId,
    wisdom = 16,
  }: { readonly cantripId?: string; readonly wisdom?: number } = {},
) {
  const classLevels = [{ className: "cleric", level: clericLevel }] as const;
  const blessedStrikes = unitLibrary.requireUnit("cleric_blessed_strikes");
  if (blessedStrikes.kind !== "class_feature") {
    throw new Error("Expected Blessed Strikes to be a class feature.");
  }
  const potent = syntheticClassFeatureForTest(blessedStrikes, classLevels, {
    kind: "classFeatureOption",
    optionId: "potent_spellcasting",
  });
  return {
    cantrips: [spellRecord(cantripId)],
    casterClassLevels: classLevels,
    casterSpellcastingSourceClassName: "cleric",
    casterD20Statistics: testCharacterD20Statistics({ wis: wisdom }),
    casterUnitRefs: [potent.unitRef],
    casterUnitFeatures: [potent.feature],
  } satisfies Partial<Parameters<typeof spellBattle>[0]>;
}
