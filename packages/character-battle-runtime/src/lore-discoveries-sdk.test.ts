// RAW: .references/srd-5.2.1/classes.md:1737-1742.
import { Result } from "effect";
import { expect, test } from "vitest";
import { unitId } from "@dnd/shared/game-facts";
import { abilityScore } from "@dnd/shared/types";
import {
  classUnitId,
  type CharacterBuildProjection,
} from "@dnd/character-creation-runtime";
import {
  bardCreationAtLevel,
  bardGainSpellcastingLevel,
} from "../../character-creation-runtime/src/bard-feature-sdk.test-support.ts";
import {
  battleActSpellPresentation,
  combatantId,
  discoverBattleActs,
  spellSaveDcForCaster,
} from "@dnd/battle-runtime";
import { characterSpellcasting } from "./battle-character-build-projection.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const build = Result.getOrThrow(
  bardGainSpellcastingLevel({
    build: bardCreationAtLevel(5, unitLibrary).build,
    nextLevel: 6,
    gainedChoices: [
      {
        kind: "preparedSpellAccess",
        featureUnitId: unitId("bard_magical_discoveries"),
        spellIds: [unitId("fireball"), unitId("sacred_flame")],
      },
    ],
    unitLibrary,
  }),
);
const selection = build.features.find(
  (feature) => feature.kind === "selectedPreparedSpellAccess",
);
if (selection?.kind !== "selectedPreparedSpellAccess")
  throw new Error("Expected canonical chosen pair");
const others = build.features.filter(
  (feature) => feature.kind !== "selectedPreparedSpellAccess",
);
const projected = (candidate: CharacterBuildProjection) =>
  characterSpellcasting({
    build: candidate,
    unitLibrary,
    resourceExpenditures: [],
  });

test("the battle projection rejects malformed saved grants before the correlation helper can omit them", () => {
  const { spellcasting: droppedSpellcasting, ...withoutSpellcasting } = build;
  if (droppedSpellcasting === undefined)
    throw new Error("Expected Bard spellcasting");
  const invalid: readonly CharacterBuildProjection[] = [
    { ...build, features: others },
    { ...build, features: [...build.features, selection] },
    {
      ...build,
      features: [
        ...others,
        { ...selection, selectedFromUnitId: unitId("fighter_second_wind") },
      ],
    },
    {
      ...build,
      features: [
        ...others,
        { ...selection, spellIds: [unitId("fireball"), unitId("fireball")] },
      ],
    },
    {
      ...build,
      features: [
        ...others,
        {
          ...selection,
          spellIds: [unitId("fireball"), unitId("eldritch_blast")],
        },
      ],
    },
    {
      ...build,
      features: [
        ...others,
        {
          ...selection,
          spellIds: [unitId("fireball"), unitId("cone_of_cold")],
        },
      ],
    },
    withoutSpellcasting,
    {
      ...build,
      spellcasting: {
        ...droppedSpellcasting,
        sources: [
          {
            ...droppedSpellcasting.sources[0],
            sourceUnitId: classUnitId(unitId("class_wizard")),
          },
          ...droppedSpellcasting.sources.slice(1),
        ],
      },
    },
  ];
  for (const candidate of invalid)
    expect(Result.isFailure(projected(candidate))).toBe(true);
});

test("the selected cantrip uses Bard Charisma and no slot, beside the selected leveled spell", () => {
  const controlled = {
    ...build,
    abilityScores: {
      ...build.abilityScores,
      cha: abilityScore(18),
      int: abilityScore(8),
      wis: abilityScore(12),
    },
  };
  const hero = characterSheet({
    characterIdText: "character:lore-spell-controls",
    combatantId: combatantId("bard"),
    initiative: 20,
    build: controlled,
  });
  const session = battleSessionFromSheets({
    battleIdText: "battle:lore-spell-controls",
    characters: [hero],
    monsters: [],
  });
  const expectedDc = 15;
  const casts = discoverBattleActs(session).flatMap((act) => {
    const presentation = battleActSpellPresentation(act);
    return presentation === undefined ? [] : [presentation];
  });
  for (const spellId of ["fireball", "sacred_flame"]) {
    const offered = casts.filter(
      ({ invocation }) => invocation.spellId === spellId,
    );
    expect(offered.length).toBeGreaterThan(0);
    for (const { invocation, procedureRef } of offered) {
      if (invocation.tag !== "cantrip" && invocation.tag !== "spellSlot")
        throw new Error("Expected class casting");
      expect(invocation.source).toMatchObject({
        tag: "classSpellcasting",
      });
      expect(
        spellSaveDcForCaster(session.state, hero.combatantId, procedureRef),
      ).toBe(expectedDc);
      expect(invocation.tag).toBe(
        spellId === "sacred_flame" ? "cantrip" : "spellSlot",
      );
    }
  }
  expect(
    casts.some(({ invocation }) => invocation.spellId === "lightning_bolt"),
  ).toBe(false);
});
