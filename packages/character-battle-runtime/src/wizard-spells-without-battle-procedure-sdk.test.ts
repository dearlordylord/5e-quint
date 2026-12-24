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
  monsterBattleInput,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const wizardId = combatantId("wizard:spells-without-procedure");

const spellIdsWithoutProcedure = [
  "contact_other_plane",
  "dominate_person",
  "geas",
  "telepathic_bond",
] as const;

/** One the Wizard can cast, prepared beside them. */
const castableSpellId = "fear";

// What Evocation Savant adds to the spellbook, which the Wizard's own choices
// then leave out.
const savantSpellIds: readonly string[] = [
  "magic_missile",
  "thunderwave",
  "continual_flame",
  "shatter",
];

/** Fills the rest of the spellbook and of the prepared spells. */
const levelOneToThreeSpellIds = unitLibrary
  .listUnits()
  .flatMap((unit) =>
    unit.kind === "spell" &&
    unit.mechanics.level <= 3 &&
    spellBattleSupport(unit.mechanics).tag === "admitted" &&
    !savantSpellIds.includes(unit.id) &&
    unit.id !== castableSpellId
      ? [unit.id]
      : [],
  );

test("a Wizard 9 enters battle with prepared level 5 spells that have no battle procedure, and isn't offered them", () => {
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:spells-without-procedure",
    unitLibrary,
    // The Wizard's ability increases then stay under 20.
    standardArrayAssignment: {
      str: 8,
      dex: 12,
      con: 14,
      int: 13,
      wis: 10,
      cha: 15,
    },
    progression: testProgression(unitLibrary, unitId("class_wizard"), 9),
    fixtureOptionIds: (source) => {
      if (source.unitId === "wizard_evocation_savant")
        return savantSpellIds.map(creationChoiceOptionId);
      return source.choiceKey === "wizard_spellbook_choices" ||
        source.choiceKey === "wizard_prepared_spell_choices"
        ? [
            ...spellIdsWithoutProcedure,
            castableSpellId,
            ...levelOneToThreeSpellIds,
          ].map(creationChoiceOptionId)
        : undefined;
    },
  });
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready") throw new Error(JSON.stringify(finalized));
  const session = battleSessionFromSheets({
    battleIdText: "battle:spells-without-procedure",
    characters: [
      characterSheet({
        characterIdText: "character:spells-without-procedure",
        combatantId: wizardId,
        build: finalized.build,
        initiative: 20,
      }),
    ],
    monsters: [
      monsterBattleInput(
        combatantId("ogre:spells-without-procedure"),
        10,
        srdStatBlock(statBlockId("stat_block_ogre")),
      ),
    ],
  });
  const prepared = session.context.characters
    .get(wizardId)
    ?.spellcastingPresentationSource?.preparedSpells.map(
      ({ spell }) => spell.id,
    );
  const offered = discoverBattleActs(session).map(
    (act) => battleActSpellPresentation(act)?.invocation.spellId,
  );

  expect(prepared).toEqual(
    expect.arrayContaining([...spellIdsWithoutProcedure]),
  );
  expect(offered).toContain(castableSpellId);
  for (const spellId of spellIdsWithoutProcedure) {
    expect(offered).not.toContain(spellId);
  }
});
