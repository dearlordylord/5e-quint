import { combatantId } from "@dnd/battle-runtime";
import type { CharacterBuild } from "@dnd/character-creation-runtime";
import { DAMAGE_TYPES, type DamageType } from "@dnd/shared/types";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";

import { damageAmountAfterTargetAdjustments } from "../../battle-runtime/src/battle-reducer/damage-helpers.ts";
import {
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "../../character-creation-runtime/src/index.ts";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "../../character-creation-runtime/src/supported-progression-fill.test-support.ts";
import { characterFeatureDamageResistances } from "./index.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  monsterBattleInput,
  requireCharacterCombatant,
  requireSuccess,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const heroId = combatantId("combatant:resistant");

function created(input: {
  readonly species?: string;
  readonly className: "class_fighter" | "class_sorcerer";
  readonly level: number;
  readonly choice?: string;
}): CharacterBuild {
  const { species, className, level, choice } = input;
  const finalized = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: `draft:resistant-${species ?? className}`,
      unitLibrary,
      ...(species === undefined ? {} : { speciesUnitId: unitId(species) }),
      progression: testProgression(unitLibrary, unitId(className), level),
      fixtureOptionIds: ({ choiceKey }) =>
        choice !== undefined &&
        ["elemental_affinity", "fiendish_legacy"].includes(choiceKey)
          ? [creationChoiceOptionId(choice)]
          : undefined,
    }),
    unitLibrary,
  });
  if (finalized.tag !== "ready") throw new Error(JSON.stringify(finalized));
  return finalized.build;
}

/** The damage types of which the character takes half in a battle. */
function halvedInBattle(build: CharacterBuild): readonly DamageType[] {
  const { state } = battleSessionFromSheets({
    battleIdText: "battle:resistant",
    characters: [
      characterSheet({
        characterIdText: "character:resistant",
        combatantId: heroId,
        build,
        initiative: 20,
      }),
    ],
    monsters: [
      monsterBattleInput(
        combatantId("ogre"),
        10,
        srdStatBlock(statBlockId("stat_block_ogre")),
      ),
    ],
  });
  const hero = requireCharacterCombatant(state, heroId);
  return DAMAGE_TYPES.filter(
    (type) => damageAmountAfterTargetAdjustments(state, hero, 10, type) === 5,
  );
}

describe("the damage types a character's traits and features make it resist", () => {
  test.each([
    // SRD 5.2.1 character-origins.md:172, Dwarven Resilience.
    [
      "a Dwarf",
      { species: "species_dwarf", className: "class_fighter", level: 1 },
      ["poison"],
    ],
    // character-origins.md:355-367, Fiendish Legacy.
    [
      "a Chthonic Tiefling",
      {
        species: "species_tiefling",
        className: "class_fighter",
        level: 1,
        choice: "chthonic",
      },
      ["necrotic"],
    ],
    // classes.md:8676, Elemental Affinity.
    [
      "a Draconic Sorcerer 6 of Lightning",
      { className: "class_sorcerer", level: 6, choice: "lightning" },
      ["lightning"],
    ],
    [
      "an Orc",
      { species: "species_orc", className: "class_fighter", level: 1 },
      [],
    ],
  ] as const)("%s", (_name, character, expected) => {
    const build = created(character);
    expect(
      requireSuccess(characterFeatureDamageResistances({ build, unitLibrary })),
    ).toEqual(expected);
    expect(halvedInBattle(build)).toEqual(expected);
  });

  test("a Dragonborn's follow its ancestry", () => {
    const build = created({
      species: "species_dragonborn",
      className: "class_fighter",
      level: 1,
    });
    const resisted = requireSuccess(
      characterFeatureDamageResistances({ build, unitLibrary }),
    );
    expect(resisted).toHaveLength(1);
    expect(halvedInBattle(build)).toEqual(resisted);
  });
});
