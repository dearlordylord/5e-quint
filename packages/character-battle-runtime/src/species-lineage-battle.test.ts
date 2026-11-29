// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPECIES-LINEAGES species_tiefling_fiendish_legacy
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPECIES-LINEAGES species_elf_elven_lineage
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.passive-damage-resistance
import {
  PASSIVE_DAMAGE_RESISTANCE_SUPPORT_PROFILE,
  battleId,
  characterId,
  combatantId,
  initiativeScore,
  snapshotBattle,
  startBattle,
} from "@dnd/battle-runtime";
import {
  ELVEN_LINEAGE_CHOICE_KEY,
  FIENDISH_LEGACY_CHOICE_KEY,
  GNOMISH_LINEAGE_CHOICE_KEY,
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import { completeSupportedProgressionDraft } from "@dnd/character-creation-runtime/test-support";
import { unitId } from "@dnd/shared/game-facts";
import { resourceCount } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  battleCreatureInitFromCharacterBuild,
  characterBattleSupportProjection,
  settleCharacterSheetFromBattle,
} from "./index.ts";
import { requireResultSuccess as expectSuccess } from "./result.test-support.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

/** A real-catalog Fighter 1 of `species` whose lineage choice is `lineageId`. */
function fighterBuild(
  species: "species_elf" | "species_gnome" | "species_tiefling",
  lineageId: string,
) {
  const draft = completeSupportedProgressionDraft({
    draftId: `draft:lineage-${species}-${lineageId}`,
    unitLibrary,
    speciesUnitId: unitId(species),
    progression: {
      startingClass: classUnitId(unitId("class_fighter")),
      advancements: [],
    },
    fixtureOptionIds: (source) =>
      source.choiceKey === ELVEN_LINEAGE_CHOICE_KEY ||
      source.choiceKey === FIENDISH_LEGACY_CHOICE_KEY ||
      source.choiceKey === GNOMISH_LINEAGE_CHOICE_KEY
        ? [creationChoiceOptionId(lineageId)]
        : undefined,
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready")
    throw new Error(`Fighter creation: ${result.tag}`);
  return result.build;
}

function walkSpeedFeet(build: ReturnType<typeof fighterBuild>) {
  const init = expectSuccess(
    battleCreatureInitFromCharacterBuild({
      combatantId: combatantId("lineage-walker"),
      characterId: characterId("character:lineage-walker"),
      displayName: "Lineage Walker",
      build,
      initiative: initiativeScore(10),
      ammunitionStocks: [],
      resourceExpenditures: [],
      unitLibrary,
    }),
  );
  const battle = expectSuccess(
    startBattle({
      battleId: battleId("battle:lineage-walk-speed"),
      combatants: [init],
    }),
  );
  return snapshotBattle(battle.state).combatants[0]?.movement.speedFeet;
}

function legacyTraitProfiles(build: ReturnType<typeof fighterBuild>) {
  const { unitRefs } = expectSuccess(
    characterBattleSupportProjection(build, unitLibrary, undefined, [
      { className: "fighter", level: 1 },
    ]),
  );
  return unitRefs.find(
    (ref) => ref.unit.id === "species_tiefling_fiendish_legacy",
  )?.supportProfiles;
}

describe("species lineage Battle passives", () => {
  test.each([
    ["abyssal", "poison"],
    ["chthonic", "necrotic"],
    ["infernal", "fire"],
  ] as const)(
    "gives a %s Tiefling the legacy's %s Resistance",
    (legacy, damageType) => {
      expect(
        legacyTraitProfiles(fighterBuild("species_tiefling", legacy)),
      ).toEqual([
        {
          kind: PASSIVE_DAMAGE_RESISTANCE_SUPPORT_PROFILE,
          resistance: { damageType: { kind: "fixed", value: damageType } },
        },
      ]);
    },
  );

  test("gives a Wood Elf a 35-foot Speed and other elves the species Speed", () => {
    expect(walkSpeedFeet(fighterBuild("species_elf", "wood_elf"))).toBe(35);
    expect(walkSpeedFeet(fighterBuild("species_elf", "high_elf"))).toBe(30);
    expect(walkSpeedFeet(fighterBuild("species_elf", "drow"))).toBe(30);
  });

  test("keeps a spent species free cast through a battle", () => {
    // Battle doesn't own species-trait free casts, so the sheet's
    // expenditure stands until a Long Rest.
    const spent = {
      tag: "spellAccessFreeCast" as const,
      sourceUnitId: unitId("species_gnome_gnomish_lineage"),
      spellId: unitId("speak_with_animals"),
      expended: resourceCount(1),
    };
    const gnome = characterSheet({
      characterIdText: "character:forest-gnome",
      combatantId: combatantId("forest-gnome"),
      build: fighterBuild("species_gnome", "forest_gnome"),
      initiative: 10,
      resourceExpenditures: [spent],
    });
    const settled = expectSuccess(
      settleCharacterSheetFromBattle({
        sheet: gnome.sheet,
        battleSession: battleSessionFromSheets({
          battleIdText: "battle:forest-gnome-free-cast",
          characters: [gnome],
          monsters: [],
        }),
        combatantId: gnome.combatantId,
        unitLibrary,
      }),
    );
    expect(settled.resourceExpenditures).toContainEqual(spent);
  });
});
