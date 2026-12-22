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
import {
  battleSessionFromSheets,
  characterSheet,
  levelFiveDruidWildShapeKnownFormStatBlockIds,
  monsterBattleInput,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const druidId = combatantId("druid:circle-land-spells");

/** The Druid's prepared spells in battle, and the ones its first turn offers. */
function landDruidBattleSpellIds(
  land: "temperate" | "tropical",
  level: 5 | 7,
): {
  readonly prepared: readonly string[];
  readonly offered: ReadonlySet<string>;
} {
  const draft = completeSupportedProgressionDraft({
    draftId: `draft:circle-land-spells-${land}-${level}`,
    unitLibrary,
    progression: testProgression(unitLibrary, unitId("class_druid"), level),
    fixtureOptionIds: (source) =>
      source.choiceKey === "class_subclass_choice"
        ? [creationChoiceOptionId("subclass_druid_circle_of_the_land")]
        : undefined,
  });
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready") throw new Error(JSON.stringify(finalized));
  const session = battleSessionFromSheets({
    battleIdText: `battle:circle-land-spells-${land}-${level}`,
    characters: [
      characterSheet({
        characterIdText: `character:circle-land-spells-${land}-${level}`,
        combatantId: druidId,
        build: finalized.build,
        initiative: 20,
        druidCircleLand: { land },
        druidWildShapeKnownFormStatBlockIds:
          levelFiveDruidWildShapeKnownFormStatBlockIds,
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

// These circle spells had no installed Unit, so the Druid couldn't enter
// battle. They are installed without a battle procedure: the Druid enters,
// can cast its other circle spells, and isn't offered these. Freedom of
// Movement has a battle procedure since, so the temperate Druid can cast it.
test.each([
  {
    land: "tropical",
    level: 5,
    castable: ["web"],
    withoutProcedure: ["stinking_cloud"],
  },
  {
    land: "temperate",
    level: 7,
    castable: ["lightning_bolt", "freedom_of_movement"],
    withoutProcedure: [],
  },
  {
    land: "tropical",
    level: 7,
    castable: ["web"],
    withoutProcedure: ["stinking_cloud", "polymorph"],
  },
] as const)(
  "a $land Circle of the Land Druid $level enters battle offered $castable, not $withoutProcedure",
  ({ land, level, castable, withoutProcedure }) => {
    const { prepared, offered } = landDruidBattleSpellIds(land, level);

    for (const spellId of castable) expect(offered).toContain(spellId);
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
