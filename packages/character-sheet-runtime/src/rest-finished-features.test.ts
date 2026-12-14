// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.rest-triggered-heroic-inspiration
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
import {
  buildUnitCatalog,
  defineSrdUnitCollection,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { Array as Arr, Option } from "effect";
import { describe, expect, it } from "vitest";

import { restFinishedTriggerFires } from "./rest-finished-features.ts";
import {
  CHARACTER_SHEET_HEROIC_INSPIRATION_AVAILABLE,
  CHARACTER_SHEET_NO_HEROIC_INSPIRATION,
  CHARACTER_SHEET_SHORT_REST_TICKS,
  Hp,
  armorClassBuild,
  characterSheetId,
  completeLongRest,
  completeShortRest,
  interruptLongRest,
  rebuildCharacterSheetFixture,
  requireSuccess,
} from "./test-support.test-support.ts";

// The rest that fires a rest-triggered feature comes from its record, so the
// same feature fires at whichever rest its trigger names. The SRD records name
// one rest each (Tireless a Short Rest, Resourceful a Long Rest); these tests
// swap the rest in otherwise unchanged records.

type SrdUnit = (typeof srdUnitCollection.units)[number];

function catalogWith(swap: (unit: SrdUnit) => SrdUnit) {
  const installed = buildUnitCatalog({
    collections: [
      defineSrdUnitCollection({ units: srdUnitCollection.units.map(swap) }),
    ],
  });
  if (installed.tag !== "ok") throw new Error(JSON.stringify(installed));
  return installed.catalog;
}

const shortRestResourcefulLibrary = catalogWith((unit) =>
  unit.kind === "species_trait" &&
  unit.mechanics.family === "rest_triggered_heroic_inspiration"
    ? {
        ...unit,
        mechanics: {
          ...unit.mechanics,
          trigger: { kind: "finish_rest", rest: "short" },
        },
      }
    : unit,
);

const longRestTirelessLibrary = catalogWith((unit) =>
  unit.kind === "class_feature" && unit.mechanics.family === "composite"
    ? {
        ...unit,
        mechanics: {
          ...unit.mechanics,
          parts: Arr.map(unit.mechanics.parts, (part) =>
            part.family === "rest_triggered_exhaustion_reduction"
              ? {
                  ...part,
                  trigger: { kind: "finish_rest", rest: "long" } as const,
                }
              : part,
          ),
        },
      }
    : unit,
);

const withoutResourceful: UnitCatalog = {
  getUnit: (id) =>
    id === "species_human_resourceful"
      ? Option.none()
      : shortRestResourcefulLibrary.getUnit(id),
  requireUnit: (id) => shortRestResourcefulLibrary.requireUnit(id),
  listUnits: () =>
    shortRestResourcefulLibrary
      .listUnits()
      .filter((unit) => unit.id !== "species_human_resourceful"),
};

function humanSheet(unitLibrary: typeof shortRestResourcefulLibrary) {
  return requireSuccess(
    rebuildCharacterSheetFixture({
      characterId: characterSheetId("character:rest-finished-human"),
      build: {
        ...armorClassBuild({ startingClass: "class_fighter" }),
        species: authoredUnitId("species_human"),
        speciesSize: "medium",
      },
      currentHp: Hp(6),
      tempHp: Hp(0),
      unitLibrary,
      heroicInspiration: CHARACTER_SHEET_NO_HEROIC_INSPIRATION,
    }),
  );
}

function rangerSheet(unitLibrary: typeof longRestTirelessLibrary) {
  return requireSuccess(
    rebuildCharacterSheetFixture({
      characterId: characterSheetId("character:rest-finished-ranger"),
      build: armorClassBuild({
        startingClass: "class_ranger",
        advancements: Array.from({ length: 9 }, () => "class_ranger"),
      }),
      currentHp: Hp(58),
      tempHp: Hp(0),
      exhaustionLevel: 3,
      unitLibrary,
    }),
  );
}

describe("Character Sheet runtime / rest-finished features", () => {
  it("fires a Rest Finished Trigger only at the rest it names", () => {
    expect(
      restFinishedTriggerFires({ kind: "finish_rest", rest: "short" }, "short"),
    ).toBe(true);
    expect(
      restFinishedTriggerFires({ kind: "finish_rest", rest: "short" }, "long"),
    ).toBe(false);
    expect(
      restFinishedTriggerFires({ kind: "finish_rest", rest: "long" }, "long"),
    ).toBe(true);
    expect(
      restFinishedTriggerFires({ kind: "finish_rest", rest: "long" }, "short"),
    ).toBe(false);
  });

  it("gives Heroic Inspiration at a Short Rest when the trait's trigger names a Short Rest", () => {
    const unitLibrary = shortRestResourcefulLibrary;
    const sheet = humanSheet(unitLibrary);

    expect(
      requireSuccess(completeShortRest({ sheet, unitLibrary }))
        .heroicInspiration,
    ).toEqual(CHARACTER_SHEET_HEROIC_INSPIRATION_AVAILABLE);
    expect(
      requireSuccess(completeLongRest({ sheet, unitLibrary }))
        .heroicInspiration,
    ).toEqual(CHARACTER_SHEET_NO_HEROIC_INSPIRATION);
  });

  it("gives Heroic Inspiration through the Short Rest benefits of an interrupted Long Rest", () => {
    const unitLibrary = shortRestResourcefulLibrary;
    const interrupted = requireSuccess(
      interruptLongRest({
        sheet: humanSheet(unitLibrary),
        unitLibrary,
        restedTicks: CHARACTER_SHEET_SHORT_REST_TICKS,
        interruption: "rollInitiative",
      }),
    );

    expect(interrupted.tag).toBe("longRestInterruptedWithShortRestBenefits");
    expect(interrupted.rest.sheet.heroicInspiration).toEqual(
      CHARACTER_SHEET_HEROIC_INSPIRATION_AVAILABLE,
    );
  });

  it("reports a missing species trait Unit at a Short Rest", () => {
    expect(
      completeShortRest({
        sheet: humanSheet(shortRestResourcefulLibrary),
        unitLibrary: withoutResourceful,
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: { message: "Unknown Unit id: species_human_resourceful" },
    });
  });

  it("lowers Exhaustion at a Long Rest, on top of the Long Rest's own, when the feature's trigger names a Long Rest", () => {
    const unitLibrary = longRestTirelessLibrary;
    const sheet = rangerSheet(unitLibrary);

    expect(
      requireSuccess(completeShortRest({ sheet, unitLibrary })).exhaustionLevel,
    ).toBe(3);
    expect(
      requireSuccess(completeLongRest({ sheet, unitLibrary })).exhaustionLevel,
    ).toBe(1);
  });
});
