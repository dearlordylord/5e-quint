import assert from "node:assert/strict";
import { combatantId } from "@dnd/battle-runtime";
import {
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import {
  rebuildCharacterSheet,
  type CharacterSheet,
} from "@dnd/character-sheet-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { Hp } from "@dnd/shared/types";
import {
  characterSheet,
  levelFiveWizardBuild,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { scoreModifier } from "../../battle-runtime/src/battle-reducer/domain-helpers.ts";
import { CLASS_PREPARED_SPELL_CHOICE_KEY } from "../../character-creation-runtime/src/phase1-manifest.ts";
import { fixedProgressionForClassPath } from "../../character-creation-runtime/src/support-gates.ts";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testUnitChoiceSourceKey,
} from "../../character-creation-runtime/src/supported-progression-fill.test-support.ts";
import type { McpPlaySessionRoot } from "./composition-root.ts";
import { value } from "./selected-ray-mcp.test-support.ts";

export const WIZARD = combatantId("trip-wizard");
export const ROGUE = combatantId("trip-rogue");
export const WARLOCK = combatantId("trip-warlock");

function makeRebukeBuild(
  unitLibrary: McpPlaySessionRoot["unitLibrary"],
  forRogue: boolean,
) {
  const rogueClass = classUnitId(unitId("class_rogue"));
  const warlockClass = classUnitId(unitId("class_warlock"));
  const progression = fixedProgressionForClassPath(
    forRogue
      ? [
          rogueClass,
          rogueClass,
          rogueClass,
          rogueClass,
          rogueClass,
          warlockClass,
        ]
      : [warlockClass, warlockClass],
  );
  const draft = completeSupportedProgressionDraft({
    draftId: forRogue ? "draft:trip-rogue" : "draft:trip-warlock",
    unitLibrary,
    progression,
    fixtureOptionIds: manifestFixtureOptionIds,
    standardArrayAssignment: forRogue
      ? { str: 8, dex: 15, con: 13, int: 12, wis: 10, cha: 14 }
      : { str: 8, dex: 12, con: 15, int: 10, wis: 13, cha: 14 },
    preferredOptionIdsBySource: {
      [testUnitChoiceSourceKey(
        unitId("class_warlock"),
        CLASS_PREPARED_SPELL_CHOICE_KEY,
      )]: ["hellish_rebuke", "hex", "bane"].map(creationChoiceOptionId),
    },
  });
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  assert(finalized.tag === "ready", JSON.stringify(finalized));
  return finalized.build;
}

/** Installs prepared sheets before the public Start Battle call. */
export function installTripRayCharacters(
  root: McpPlaySessionRoot,
  warlockTempHp: number,
) {
  const unitLibrary = root.unitLibrary;
  const wizard = characterSheet({
    characterIdText: "character:trip-wizard",
    combatantId: WIZARD,
    initiative: 30,
    unitLibrary,
    build: levelFiveWizardBuild({ preparedSpells: [unitId("magic_missile")] }),
  });
  const rogue = characterSheet({
    characterIdText: "character:trip-rogue",
    combatantId: ROGUE,
    initiative: 20,
    unitLibrary,
    build: makeRebukeBuild(unitLibrary, true),
  });
  const warlock = characterSheet({
    characterIdText: "character:trip-warlock",
    combatantId: WARLOCK,
    initiative: 10,
    unitLibrary,
    build: makeRebukeBuild(unitLibrary, false),
  });
  const warlockSheet =
    warlockTempHp === 0
      ? warlock.sheet
      : value(
          rebuildCharacterSheet({
            characterId: warlock.sheet.characterId,
            build: warlock.sheet.build,
            hitPointMaximumReduction: Hp(0),
            tempHp: Hp(warlockTempHp),
            conditions: [],
            companion: { tag: "none" },
            unitLibrary,
          }),
          "prepare the Warlock with Temporary Hit Points",
        );
  const seats = [wizard, rogue, { ...warlock, sheet: warlockSheet }];
  const hasCreationHistory = (
    sheet: (typeof seats)[number]["sheet"],
  ): sheet is CharacterSheet => sheet.build.development !== undefined;
  const initialCombatants = seats.map(({ sheet, combatantId, initiative }) => {
    assert(
      hasCreationHistory(sheet),
      "Expected a serializable character sheet",
    );
    root.sessionStore.characters.set(sheet);
    return {
      kind: "characterSession",
      characterId: sheet.characterId,
      combatantId,
      initiative,
      ammunitionStocks: [],
    };
  });
  return {
    start: {
      battleId: "battle:trip-ray-rebuke-public",
      initiativeMode: "direct",
      companionAdmissions: [],
      initialCombatants,
    },
    rogueDex: scoreModifier(rogue.sheet.build.abilityScores.dex),
  };
}
