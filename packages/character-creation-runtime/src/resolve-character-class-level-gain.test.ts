import { Result, Schema } from "effect";
import { expect, test } from "vitest";
import {
  CharacterBuildClassLevelGainSchema,
  resolveCharacterClassLevelGain,
} from "./index.ts";
import { unitLibrary } from "./repeated-feat-grants.test-support.ts";

const fixed = { tag: "fixedHigherLevelGain" } as const;
const preparedSpellcasting = { gainedPreparedSpells: ["hunters_mark"] };
const fightingStyleReplacement = { selectedFeatUnitId: "feat_archery" };

const classGains = [
  {
    tag: "classLevelGainWithListPreparedSpellcasting",
    classUnitId: "class_ranger",
    preparedSpellcasting,
  },
  {
    tag: "fighterLevelGainWithFightingStyleReplacement",
    classUnitId: "class_fighter",
    replacement: fightingStyleReplacement,
  },
  {
    tag: "classLevelGainWithFightingStyleCantripReplacement",
    classUnitId: "class_ranger",
    replacement: {
      replaceCantripId: "starry_wisp",
      selectedCantripId: "druidcraft",
    },
    preparedSpellcasting,
  },
  {
    tag: "fighterLevelGainWithWeaponMasterySelectionAndFightingStyleReplacement",
    classUnitId: "class_fighter",
    weaponMastery: {
      featureUnitId: "fighter_weapon_mastery",
      selectedWeaponUnitIds: ["weapon_longsword", "weapon_flail"],
    },
    fightingStyleReplacement,
  },
  {
    tag: "sorcererLevelGain",
    classUnitId: "class_sorcerer",
    preparedSpellcasting,
    metamagic: { gainedOptions: [] },
  },
  {
    tag: "warlockLevelGain",
    classUnitId: "class_warlock",
    pactMagic: { gainedCantrips: [], gainedPreparedSpells: [] },
    eldritchInvocations: { gainedInvocations: [] },
  },
];

test.each(classGains)(
  "admits a stored $tag through the class and feature constructors",
  (candidate) => {
    const gain = { ...candidate, hitPointRule: fixed };
    const parsed = Schema.decodeUnknownResult(
      CharacterBuildClassLevelGainSchema,
    )(gain);
    if (Result.isFailure(parsed))
      throw new Error(JSON.stringify(parsed.failure));
    expect(
      resolveCharacterClassLevelGain({ gain: parsed.success, unitLibrary }),
    ).toEqual(Result.succeed(gain));
  },
);

test("a catalog record that is not a class cannot supply a stored level gain", () => {
  const gain = Schema.decodeUnknownSync(CharacterBuildClassLevelGainSchema)({
    tag: "classLevelGain",
    classUnitId: "weapon_longsword",
    hitPointRule: fixed,
  });
  expect(resolveCharacterClassLevelGain({ gain, unitLibrary })).toMatchObject({
    _tag: "Failure",
    failure: { unitId: "weapon_longsword" },
  });
});

test("stored Spell Access preserves the selected outside-list Bard spells and their feature source", () => {
  const candidate = {
    tag: "classLevelGain",
    classUnitId: "class_bard",
    hitPointRule: fixed,
    gainedChoices: [
      {
        kind: "preparedSpellAccess",
        featureUnitId: "bard_magical_discoveries",
        spellIds: ["aid", "bless"],
      },
    ],
  };
  const gain = Schema.decodeUnknownSync(CharacterBuildClassLevelGainSchema)(
    candidate,
  );
  expect(resolveCharacterClassLevelGain({ gain, unitLibrary })).toEqual(
    Result.succeed(candidate),
  );
});
