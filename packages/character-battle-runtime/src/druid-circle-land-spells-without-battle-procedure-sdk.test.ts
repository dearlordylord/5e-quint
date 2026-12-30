import {
  battleActSpellPresentation,
  combatantId,
  discoverBattleActs,
} from "@dnd/battle-runtime";
import { spellBattleSupport } from "@dnd/battle-runtime/consumer-protocol";
import {
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { expect, test } from "vitest";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { druidLevelPathScenario } from "../../character-creation-runtime/src/druid-level-path-scenario.test-support.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  levelFiveDruidWildShapeKnownFormStatBlockIds,
  monsterBattleInput,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const druidId = combatantId("druid:circle-land-spells");

function druidBuild(level: 5 | 7 | 9) {
  if (level === 9)
    return createClassLevelPathBuild(druidLevelPathScenario, unitLibrary, 9);
  const draft = completeSupportedProgressionDraft({
    draftId: `draft:circle-land-spells-${level}`,
    unitLibrary,
    progression: testProgression(unitLibrary, unitId("class_druid"), level),
    fixtureOptionIds: (source) =>
      source.choiceKey === "class_subclass_choice"
        ? [creationChoiceOptionId("subclass_druid_circle_of_the_land")]
        : undefined,
  });
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready") throw new Error(JSON.stringify(finalized));
  return finalized.build;
}

/** The forms a Druid of this level knows: classes.md, "Beast Shapes". */
const knownForms = (level: 5 | 7 | 9) =>
  level === 9
    ? [
        ...levelFiveDruidWildShapeKnownFormStatBlockIds,
        statBlockId("stat_block_frog"),
        statBlockId("stat_block_weasel"),
      ]
    : levelFiveDruidWildShapeKnownFormStatBlockIds;

/** The Druid's prepared spells in battle, and the ones its first turn offers. */
function landDruidBattleSpellIds(
  land: "arid" | "temperate" | "tropical",
  level: 5 | 7 | 9,
): {
  readonly prepared: readonly string[];
  readonly offered: ReadonlySet<string>;
} {
  const session = battleSessionFromSheets({
    battleIdText: `battle:circle-land-spells-${land}-${level}`,
    characters: [
      characterSheet({
        characterIdText: `character:circle-land-spells-${land}-${level}`,
        combatantId: druidId,
        build: druidBuild(level),
        initiative: 20,
        druidCircleLand: { land },
        druidWildShapeKnownFormStatBlockIds: knownForms(level),
      }),
    ],
    monsters: [
      monsterBattleInput(
        combatantId("ogre:circle-land-spells"),
        10,
        srdStatBlock(statBlockId("stat_block_ogre")),
      ),
    ],
  });
  const spellcasting =
    session.context.characters.get(druidId)?.spellcastingPresentationSource;
  if (spellcasting === undefined)
    throw new Error("Expected Druid spellcasting.");
  const offered = new Set(
    discoverBattleActs(session).flatMap((act) => {
      const spellId = battleActSpellPresentation(act)?.invocation.spellId;
      return spellId === undefined ? [] : [spellId];
    }),
  );
  return {
    prepared: spellcasting.preparedSpells.map(({ spell }) => spell.id),
    offered,
  };
}

// A circle spell with no installed Unit would keep the Druid out of battle.
// One installed without a battle procedure doesn't: the Druid enters, can cast
// its other circle spells, and isn't offered that one.
test.each([
  {
    land: "tropical",
    level: 5,
    castable: "stinking_cloud",
    withoutProcedure: [],
  },
  {
    land: "tropical",
    level: 7,
    castable: "polymorph",
    withoutProcedure: [],
  },
  {
    land: "arid",
    level: 9,
    castable: "blight",
    withoutProcedure: ["wall_of_stone"],
  },
] as const)(
  "a $land Circle of the Land Druid $level enters battle, is offered $castable and has no act for $withoutProcedure",
  ({ land, level, castable, withoutProcedure }) => {
    const { prepared, offered } = landDruidBattleSpellIds(land, level);

    expect(offered).toContain(castable);
    for (const spellId of withoutProcedure) {
      expect(prepared).toContain(spellId);
      expect(offered).not.toContain(spellId);
      const spell = unitLibrary.requireUnit(unitId(spellId));
      if (spell.kind !== "spell") throw new Error(`Expected ${spellId} spell.`);
      expect(spellBattleSupport(spell.mechanics)).toEqual({
        tag: "notBattleOwned",
        reason: { kind: "noMatchingBattleProcedure" },
      });
    }
  },
);

test("a temperate Circle of the Land Druid 7 can cast Freedom of Movement in battle", () => {
  expect(landDruidBattleSpellIds("temperate", 7).offered).toContain(
    "freedom_of_movement",
  );
});
