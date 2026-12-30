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
import { statBlockId, unitId, type UnitId } from "@dnd/shared/game-facts";
import { classSpellListForClassName } from "@dnd/surface/surface/unit-catalog";
import { expect, test } from "vitest";
import {
  battleSessionFromSheets,
  characterSheet,
  levelFiveDruidWildShapeKnownFormStatBlockIds,
  monsterBattleInput,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const casterId = combatantId("caster:class-list-spells");

/** Fewer than any of these casters prepares, so every spell of a batch fits. */
const SPELLS_PER_CASTER = 8;

// What Evocation Savant adds to a Wizard's spellbook, which the Wizard's own
// choices then leave out.
const savantSpellIds: readonly string[] = [
  "magic_missile",
  "thunderwave",
  "continual_flame",
  "shatter",
];

const levelOneToThreeSpellIds = unitLibrary
  .listUnits()
  .flatMap((unit) =>
    unit.kind === "spell" &&
    unit.mechanics.level <= 3 &&
    spellBattleSupport(unit.mechanics).tag === "admitted" &&
    !savantSpellIds.includes(unit.id)
      ? [unit.id]
      : [],
  );

/** The caster's prepared spells in battle, and the ones its first turn offers. */
function battleSpellIds(input: {
  readonly className: string;
  readonly level: number;
  readonly chosen: readonly UnitId[];
}): {
  readonly prepared: readonly UnitId[];
  readonly offered: ReadonlySet<string>;
} {
  const id = `class-list-spells-${input.className}-${input.level}`;
  const draft = completeSupportedProgressionDraft({
    draftId: `draft:${id}`,
    unitLibrary,
    // Each class's own ability increases then stay under 20.
    standardArrayAssignment: {
      str: 8,
      dex: 12,
      con: 14,
      int: 13,
      wis: 10,
      cha: 15,
    },
    progression: testProgression(
      unitLibrary,
      unitId(`class_${input.className}`),
      input.level,
    ),
    fixtureOptionIds: (source) => {
      if (source.unitId === "wizard_evocation_savant")
        return savantSpellIds.map(creationChoiceOptionId);
      return source.choiceKey === "class_prepared_spell_choices" ||
        source.choiceKey === "wizard_spellbook_choices" ||
        source.choiceKey === "wizard_prepared_spell_choices"
        ? [...input.chosen, ...levelOneToThreeSpellIds].map(
            creationChoiceOptionId,
          )
        : undefined;
    },
  });
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready") throw new Error(JSON.stringify(finalized));
  const session = battleSessionFromSheets({
    battleIdText: `battle:${id}`,
    characters: [
      characterSheet({
        characterIdText: `character:${id}`,
        combatantId: casterId,
        build: finalized.build,
        initiative: 20,
        ...(input.className === "druid"
          ? {
              druidCircleLand: { land: "arid" as const },
              druidWildShapeKnownFormStatBlockIds:
                levelFiveDruidWildShapeKnownFormStatBlockIds,
            }
          : {}),
      }),
    ],
    monsters: [
      // A Beast, so that Dominate Beast has a target.
      monsterBattleInput(
        combatantId("wolf:class-list-spells"),
        10,
        srdStatBlock(statBlockId("stat_block_wolf")),
      ),
    ],
  });
  const spellcasting =
    session.context.characters.get(casterId)?.spellcastingPresentationSource;
  if (spellcasting === undefined) throw new Error("Expected spellcasting.");
  return {
    prepared: spellcasting.preparedSpells.map(({ spell }) => spell.id),
    offered: new Set(
      discoverBattleActs(session).flatMap((act) => {
        const spellId = battleActSpellPresentation(act)?.invocation.spellId;
        return spellId === undefined ? [] : [spellId];
      }),
    ),
  };
}

// Each at the first level that has a slot of that spell level, with the spells
// of that level of its list that have a battle procedure.
test.each([
  {
    className: "bard",
    level: 7,
    spellLevel: 4,
    offeredSpellIds: [
      "charm_monster",
      "compulsion",
      "confusion",
      "dimension_door",
      "freedom_of_movement",
      "greater_invisibility",
      "phantasmal_killer",
      "polymorph",
    ],
  },
  {
    className: "druid",
    level: 7,
    spellLevel: 4,
    offeredSpellIds: [
      "blight",
      "charm_monster",
      "confusion",
      "conjure_minor_elementals",
      "conjure_woodland_beings",
      "dominate_beast",
      "fire_shield",
      "freedom_of_movement",
      "giant_insect",
      "ice_storm",
      "polymorph",
      "stoneskin",
      "wall_of_fire",
    ],
  },
  {
    className: "ranger",
    level: 13,
    spellLevel: 4,
    offeredSpellIds: [
      "conjure_woodland_beings",
      "dominate_beast",
      "freedom_of_movement",
      "stoneskin",
    ],
  },
  {
    className: "sorcerer",
    level: 7,
    spellLevel: 4,
    offeredSpellIds: [
      "banishment",
      "blight",
      "charm_monster",
      "confusion",
      "dimension_door",
      "dominate_beast",
      "fire_shield",
      "greater_invisibility",
      "ice_storm",
      "polymorph",
      "stoneskin",
      "vitriolic_sphere",
      "wall_of_fire",
    ],
  },
  {
    className: "warlock",
    level: 7,
    spellLevel: 4,
    offeredSpellIds: [
      "banishment",
      "blight",
      "charm_monster",
      "dimension_door",
    ],
  },
  {
    className: "wizard",
    level: 7,
    spellLevel: 4,
    offeredSpellIds: [
      "banishment",
      "black_tentacles",
      "blight",
      "charm_monster",
      "confusion",
      "conjure_minor_elementals",
      "dimension_door",
      "faithful_hound",
      "fire_shield",
      "greater_invisibility",
      "ice_storm",
      "phantasmal_killer",
      "polymorph",
      "resilient_sphere",
      "stoneskin",
      "vitriolic_sphere",
      "wall_of_fire",
    ],
  },
  {
    className: "bard",
    level: 9,
    spellLevel: 5,
    offeredSpellIds: ["hold_monster", "mass_cure_wounds"],
  },
  {
    className: "wizard",
    level: 9,
    spellLevel: 5,
    offeredSpellIds: ["cloudkill", "cone_of_cold", "hold_monster"],
  },
] as const)(
  "a $className $level enters battle with any level $spellLevel spell of its list, and is offered each one that has a battle procedure",
  ({ className, level, spellLevel, offeredSpellIds }) => {
    const listSpellIds = (
      classSpellListForClassName({ unitLibrary, className })?.leveled ?? []
    ).flatMap((entry) =>
      entry.spellLevel === spellLevel ? [entry.spellId] : [],
    );
    const offeredListSpellIds = new Set<string>();

    for (
      let start = 0;
      start < listSpellIds.length;
      start += SPELLS_PER_CASTER
    ) {
      const chosen = listSpellIds.slice(start, start + SPELLS_PER_CASTER);
      const { prepared, offered } = battleSpellIds({
        className,
        level,
        chosen,
      });

      expect(new Set(prepared.filter((id) => chosen.includes(id)))).toEqual(
        new Set(chosen),
      );
      for (const id of chosen) if (offered.has(id)) offeredListSpellIds.add(id);
    }
    expect(offeredListSpellIds).toEqual(new Set<string>(offeredSpellIds));
  },
);
