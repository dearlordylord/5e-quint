import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import conjureMinorElementalsInput from "../../surface/content/conjure_minor_elementals.json";
import { decodeSpellRecordForTest } from "../../battle-runtime/src/unit-profile-admission-spell-record.test-support.ts";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
import { Option } from "effect";
import { expect, test } from "vitest";
import {
  finalizeCharacterDraft,
  creationChoiceOptionId,
} from "@dnd/character-creation-runtime";
import { unitId } from "@dnd/shared/game-facts";
import {
  testProgression,
  completeSupportedProgressionDraft,
} from "../../character-creation-runtime/src/supported-progression-fill.test-support.ts";
import { unitLibrary as canonicalLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  characterSheet,
  battleSessionFromSheets,
} from "./sdk-integration.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "../../battle-runtime/src/unit-profile-admission-catalog.test-support.ts";
import { buildFor } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  withElementals,
  fireBoltHit,
  offeredModifiers,
  withModifiers,
  hpOf,
  castingsUsed,
  elementalsRefOf,
} from "../../battle-runtime/src/spell-attack-rider-modifier.test-support.ts";
import { damageRollFillWithGroups } from "../../battle-runtime/src/unit-profile-admission-creature-fixture.test-support.ts";

const sorcerer = canonicalLibrary.requireUnit("class_sorcerer");
if (
  sorcerer.kind !== "class" ||
  sorcerer.spellcasting?.kind !==
    "list_prepared_spellcasting_progression_creation"
)
  throw new Error("Expected prepared Sorcerer casting");
// A test-only authored spell-list extension: this proves SDK transport, not
// standard SRD acquisition of Conjure Minor Elementals by a Sorcerer.
const extended = decodeUnitRecordSync({
  ...sorcerer,
  name: "Synthetic Spell-Access Sorcerer",
  provenance: {
    kind: "synthetic-test",
    section: "Synthetic spell-list extension",
  },
  spellcasting: {
    ...sorcerer.spellcasting,
    preparedAccess: {
      ...sorcerer.spellcasting.preparedAccess,
      spells: [
        ...sorcerer.spellcasting.preparedAccess.spells,
        { spellId: "conjure_minor_elementals", spellLevel: 4 },
      ],
    },
  },
});
const elementals = decodeSpellRecordForTest(conjureMinorElementalsInput);
const unitLibrary: UnitCatalog = {
  getUnit: (id) =>
    id === extended.id
      ? Option.some(extended)
      : id === elementals.id
        ? Option.some(elementals)
        : canonicalLibrary.getUnit(id),
  requireUnit: (id) =>
    id === extended.id
      ? extended
      : id === elementals.id
        ? elementals
        : canonicalLibrary.requireUnit(id),
  listUnits: () =>
    canonicalLibrary
      .listUnits()
      .map((unit) =>
        unit.id === extended.id
          ? extended
          : unit.id === elementals.id
            ? elementals
            : unit,
      ),
};
test("a created Sorcerer with synthetic authored spell access carries separate spell rider modifiers through the SDK", () => {
  const progression = testProgression(unitLibrary, unitId("class_sorcerer"), 8);
  const draft = completeSupportedProgressionDraft({
    draftId: "rider-sdk",
    unitLibrary,
    progression,
    standardArrayAssignment: {
      str: 8,
      dex: 12,
      con: 14,
      int: 13,
      wis: 10,
      cha: 15,
    },
    fixtureOptionIds: (source) => {
      if (source.choiceKey === "elemental_affinity")
        return [creationChoiceOptionId("fire")];
      if (
        source.choiceKey === "class_prepared_spell_choices" ||
        source.choiceKey === "class_cantrip_choices"
      )
        return [
          "conjure_minor_elementals",
          "fire_bolt",
          ...unitLibrary
            .listUnits()
            .filter((unit) => unit.kind === "spell")
            .map((unit) => unit.id),
        ].map(creationChoiceOptionId);
      return undefined;
    },
  });
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready") throw new Error(JSON.stringify(finalized));
  expect(
    finalized.build.spellcasting,
    JSON.stringify(finalized.build.spellcasting),
  ).toMatchObject({
    sources: expect.arrayContaining([
      expect.objectContaining({
        preparedSpells: expect.arrayContaining([
          unitId("conjure_minor_elementals"),
        ]),
      }),
    ]),
  });
  const caster = characterSheet({
    characterIdText: "rider-sdk-caster",
    combatantId: spellCasterId,
    build: finalized.build,
    initiative: 20,
    unitLibrary,
  });
  const target = characterSheet({
    characterIdText: "rider-sdk-target",
    combatantId: spellTargetId,
    build: buildFor("fighter", 8),
    initiative: 10,
    unitLibrary,
  });
  const session = battleSessionFromSheets({
    battleIdText: "rider-sdk",
    characters: [caster, target],
    monsters: [],
  });
  const state = withElementals(session);
  const hit = fireBoltHit(session, state);
  const options = offeredModifiers(hit.damage);
  expect(options.map((option) => option.groupIndex)).toEqual([0, 1]);
  expect(options.map((option) => option.riderSourceProcedureRef)).toEqual([
    undefined,
    elementalsRefOf(state),
  ]);
  const result = hit.resolve(
    withModifiers(
      damageRollFillWithGroups(hit.damage, [
        [5, 5],
        [3, 3],
      ]),
      options,
    ),
  );
  if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
  expect(options.map((option) => option.ability)).toEqual(["cha", "cha"]);
  expect(castingsUsed(result.state)).toEqual([
    elementalsRefOf(state),
    hit.procedureRef,
  ]);
  expect(hpOf(result.state)).toBe(
    hpOf(state) -
      16 -
      options.reduce((sum, option) => sum + option.abilityModifier, 0),
  );
});
