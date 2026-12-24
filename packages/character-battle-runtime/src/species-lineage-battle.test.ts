// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPECIES-LINEAGES species_tiefling_fiendish_legacy
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPECIES-LINEAGES species_elf_elven_lineage
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.passive-damage-resistance
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test battle.spell-access-source-scoped-casting
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL_ACCESS.SOURCE_SCOPED_CASTING
import {
  PASSIVE_DAMAGE_RESISTANCE_SUPPORT_PROFILE,
  battleActSpellPresentation,
  battleId,
  discoverBattleActs,
  resolveBattleSubject,
  scoreModifier,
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
import { Option } from "effect";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
import {
  battleCreatureInitFromCharacterBuild,
  characterBattleSupportProjection,
  characterSpellcasting,
  settleCharacterSheetFromBattle,
} from "./index.ts";
import { requireResultSuccess as expectSuccess } from "./result.test-support.ts";
import {
  battleSessionFromSheets,
  characterResources,
  characterSheet,
  damageRollFillWithGroups,
  requireCharacterCombatant,
  requireHoleFromList,
  requireResolved,
  unitLibrary,
} from "./sdk-integration.test-support.ts";
import { battleRuntimeSessionForTest } from "@dnd/battle-runtime/test-support";

/**
 * A real-catalog character of `species` whose lineage choice is `lineageId`,
 * at `level` (default 1) in one class (default Fighter).
 */
function lineageBuild(
  species: "species_elf" | "species_gnome" | "species_tiefling",
  lineageId: string,
  level = 1,
  className: "class_fighter" | "class_wizard" = "class_fighter",
) {
  const startingClass = classUnitId(unitId(className));
  const draft = completeSupportedProgressionDraft({
    draftId: `draft:lineage-${species}-${lineageId}-${level}-${className}`,
    unitLibrary,
    speciesUnitId: unitId(species),
    progression: {
      startingClass,
      advancements: Array.from({ length: level - 1 }, () => ({
        classUnitId: startingClass,
        hitPointRule: { tag: "fixedHigherLevelGain" as const },
        constitutionModifierAtGain: 0,
      })),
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
    throw new Error(`Character creation: ${result.tag}`);
  return result.build;
}

function walkSpeedFeet(build: ReturnType<typeof lineageBuild>) {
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

function legacyTraitProfiles(build: ReturnType<typeof lineageBuild>) {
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
        legacyTraitProfiles(lineageBuild("species_tiefling", legacy)),
      ).toEqual([
        {
          kind: PASSIVE_DAMAGE_RESISTANCE_SUPPORT_PROFILE,
          resistance: { damageType: { kind: "fixed", value: damageType } },
        },
      ]);
    },
  );

  test("gives a Wood Elf a 35-foot Speed and other elves the species Speed", () => {
    expect(walkSpeedFeet(lineageBuild("species_elf", "wood_elf"))).toBe(35);
    expect(walkSpeedFeet(lineageBuild("species_elf", "high_elf"))).toBe(30);
    expect(walkSpeedFeet(lineageBuild("species_elf", "drow"))).toBe(30);
  });

  test("keeps a spent species free cast through a battle", () => {
    // The battle starts with the free cast spent, so it hands back the same
    // expenditure, which stands until a Long Rest.
    const spent = {
      tag: "spellAccessFreeCast" as const,
      sourceUnitId: unitId("species_gnome_gnomish_lineage"),
      spellId: unitId("speak_with_animals"),
      expended: resourceCount(1),
    };
    const gnome = characterSheet({
      characterIdText: "character:forest-gnome",
      combatantId: combatantId("forest-gnome"),
      build: lineageBuild("species_gnome", "forest_gnome"),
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

describe("species lineage spells in Battle", () => {
  const legacyUnitId = unitId("species_tiefling_fiendish_legacy");

  function chthonicTiefling(level: number) {
    const build = lineageBuild("species_tiefling", "chthonic", level);
    const sheet = characterSheet({
      characterIdText: `character:chthonic-tiefling-${level}`,
      combatantId: combatantId("chthonic-tiefling"),
      build,
      initiative: 20,
    });
    const session = battleSessionFromSheets({
      battleIdText: `battle:chthonic-tiefling-${level}`,
      characters: [sheet],
      monsters: [],
    });
    return { build, sheet, session };
  }

  function spellActs(
    session: ReturnType<typeof chthonicTiefling>["session"],
    spellIdText: string,
  ) {
    return discoverBattleActs(session).filter(
      (act) =>
        battleActSpellPresentation(act)?.invocation.spellId === spellIdText,
    );
  }

  test("refuses a legacy whose granted spell is missing from the catalog", () => {
    const catalog: UnitCatalog = {
      getUnit: (id) =>
        id === "chill_touch" ? Option.none() : unitLibrary.getUnit(id),
      listUnits: () => unitLibrary.listUnits(),
      requireUnit: (id) => unitLibrary.requireUnit(id),
    };
    const build = lineageBuild("species_tiefling", "chthonic");
    const missingSpell = {
      _tag: "Failure",
      failure: { message: expect.stringContaining("chill_touch") },
    };
    expect(
      characterSpellcasting({
        build,
        unitLibrary: catalog,
        resourceExpenditures: [],
      }),
    ).toMatchObject(missingSpell);
    expect(
      battleCreatureInitFromCharacterBuild({
        combatantId: combatantId("incomplete-spell-catalog"),
        characterId: characterId("character:incomplete-spell-catalog"),
        displayName: "Chthonic Tiefling",
        build,
        initiative: initiativeScore(10),
        ammunitionStocks: [],
        resourceExpenditures: [],
        unitLibrary: catalog,
      }),
    ).toMatchObject(missingSpell);
  });

  test("casts the legacy's cantrip and Otherworldly Presence's Thaumaturgy with the legacy's ability", () => {
    const { build, session } = chthonicTiefling(1);
    const ability =
      build.speciesChoiceFacts?.speciesLineage?.spellcastingAbility;
    if (ability === undefined) throw new Error("Expected a legacy ability.");
    const init = expectSuccess(
      battleCreatureInitFromCharacterBuild({
        combatantId: combatantId("chthonic-tiefling"),
        characterId: characterId("character:chthonic-tiefling"),
        displayName: "Chthonic Tiefling",
        build,
        initiative: initiativeScore(10),
        ammunitionStocks: [],
        resourceExpenditures: [],
        unitLibrary,
      }),
    );
    expect(init.creatureInit.spellcasting?.spellcastingSource).toEqual({
      tag: "spellAccessOnly",
    });
    expect(
      init.creatureInit.spellcasting?.spellAccesses.map((access) => ({
        source: access.source.tag,
        sourceUnitId: access.source.sourceUnit.id,
        abilityModifier: access.spellcastingAbilityModifier,
        cantrips:
          "cantrips" in access ? access.cantrips.map((spell) => spell.id) : [],
      })),
    ).toEqual([
      {
        source: "speciesTrait",
        sourceUnitId: legacyUnitId,
        abilityModifier: scoreModifier(build.abilityScores[ability]),
        cantrips: ["chill_touch"],
      },
      {
        source: "speciesTrait",
        sourceUnitId: unitId("species_tiefling_otherworldly_presence"),
        abilityModifier: scoreModifier(build.abilityScores[ability]),
        cantrips: ["thaumaturgy"],
      },
    ]);
    expect(
      spellActs(session, "chill_touch").map(
        (act) => battleActSpellPresentation(act)?.invocation.tag,
      ),
    ).toContain("cantrip");
    expect(spellActs(session, "thaumaturgy")).not.toEqual([]);
    expect(spellActs(session, "false_life")).toEqual([]);
  });

  test("gives each of a lineage's tier spells its own free cast", () => {
    const build = lineageBuild("species_elf", "high_elf", 5);
    const sheet = characterSheet({
      characterIdText: "character:high-elf-5",
      combatantId: combatantId("high-elf"),
      build,
      initiative: 20,
    });
    const session = battleSessionFromSheets({
      battleIdText: "battle:high-elf-5",
      characters: [sheet],
      monsters: [],
    });
    // Detect Magic (level 3) and Misty Step (level 5) each have a free cast,
    // and the battle starts with both. Misty Step is castable in battle.
    expect(
      spellActs(session, "misty_step").map(
        (act) => battleActSpellPresentation(act)?.invocation.tag,
      ),
    ).toContain("spellAccessFreeCast");
  });

  test("casts the character-level-3 spell once with its free cast, then not again without a Spell Slot", () => {
    const { sheet, session } = chthonicTiefling(3);
    const [act] = spellActs(session, "false_life");
    if (act === undefined) throw new Error("Expected a False Life act.");
    expect(battleActSpellPresentation(act)?.invocation.tag).toBe(
      "spellAccessFreeCast",
    );
    const roll = requireHoleFromList(act.initialHoles, "rolledDice");
    const resolved = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [damageRollFillWithGroups(roll, [[3, 2]])],
      }),
    );
    const tiefling = requireCharacterCombatant(
      resolved.state,
      sheet.combatantId,
    );
    expect(tiefling.tempHp).toBe(9);
    expect(characterResources(tiefling)).toContainEqual(
      expect.objectContaining({ usesRemaining: 0 }),
    );
    const after = battleRuntimeSessionForTest({
      state: resolved.state,
      context: session.context,
    });
    expect(spellActs(after, "false_life")).toEqual([]);
    const settled = expectSuccess(
      settleCharacterSheetFromBattle({
        sheet: sheet.sheet,
        battleSession: after,
        combatantId: sheet.combatantId,
        unitLibrary,
      }),
    );
    expect(settled.resourceExpenditures).toContainEqual({
      tag: "spellAccessFreeCast",
      sourceUnitId: legacyUnitId,
      spellId: unitId("false_life"),
      expended: resourceCount(1),
    });
  });
});
