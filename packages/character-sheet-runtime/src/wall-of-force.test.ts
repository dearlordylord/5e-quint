// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.wall-of-force-session-invocation
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test table-caller.wall-of-force-barrier-contract
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L19E-04-L5-BARRIER-WALL wall_of_force
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L19E-04-L5-BARRIER-WALL wall_of_force
// UNIT-IDENTITY-REPLAY: L19E-04-L5-BARRIER-WALL wall_of_force doCastWallOfForce
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import { describe, expect, it, test } from "vitest";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { decodeSpellRecordSync } from "@dnd/surface/surface/schema";

import {
  Result,
  Hp,
  armorClassBuild,
  castWallOfForce,
  characterSheetId,
  characterSheetWallOfForceBarrierId,
  rebuildCharacterSheetFixture,
  requireSuccess,
  spellSlotLevel,
} from "./test-support.test-support.ts";
import {
  type CharacterSheetWallOfForcePlacement,
  type CharacterSheetWallOfForceShape,
} from "./sheet-types.ts";

type WallOfForceSelectedIdentityDriverAction = "doCastWallOfForce";

function compiledWallCatalog(
  transform: (record: unknown) => unknown = (record) => record,
) {
  const compiled = spawnSync(
    "dhall-to-json",
    [
      "--omit-empty",
      "--file",
      fileURLToPath(
        new URL("../../surface/content/wall_of_force.dhall", import.meta.url),
      ),
    ],
    { encoding: "utf8" },
  );
  if (compiled.status !== 0) throw new Error(compiled.stderr);
  const decoded = decodeSpellRecordSync(transform(JSON.parse(compiled.stdout)));
  if (decoded.provenance.kind !== "srd-5.2.1")
    throw new Error("Expected SRD record");
  const corrected = {
    ...decoded,
    provenance: { ...decoded.provenance, kind: "srd-5.2.1" as const },
  };
  const built = buildUnitCatalog({
    collections: [
      {
        ...srdUnitCollection,
        units: srdUnitCollection.units.map((unit) =>
          unit.id === corrected.id ? corrected : unit,
        ),
      },
    ],
  });
  if (built.tag !== "ok")
    throw new Error("Corrected Wall of Force catalog must build");
  return built.catalog;
}
const unitLibrary = compiledWallCatalog();

type WallOfForceSelectedIdentityProjection = {
  readonly spellId: string;
  readonly spellSlotCost: "ordinary";
  readonly slotLevel: number;
  readonly slotExpended: number;
  readonly rangeFeet: number;
  readonly durationMinutes: number;
  readonly concentrationRequired: true;
  readonly shapeKind: CharacterSheetWallOfForceShape["kind"];
  readonly panelCount: number;
  readonly physicalPassage: "blocked";
  readonly damageImmunity: "all_damage";
  readonly cannotBeDispelledBy: "dispel_magic";
  readonly destroyedBy: "disintegrate";
  readonly disintegrateHarmsInside: false;
  readonly etherealTravel: "blocked";
  readonly geometryOwner: "table";
  readonly effectBlockingOwner: "table";
};

type SelectedUnitIdentityReplaySequence = {
  readonly name: string;
  readonly actions: readonly WallOfForceSelectedIdentityDriverAction[];
  readonly expected: WallOfForceSelectedIdentityProjection;
};

type SelectedUnitIdentityReplay = {
  readonly taskId: "L19E-04-L5-BARRIER-WALL";
  readonly unitId: "wall_of_force";
  readonly actions: readonly WallOfForceSelectedIdentityDriverAction[];
  readonly sequences: readonly SelectedUnitIdentityReplaySequence[];
};

const selectedUnitIdentityReplays = [
  {
    taskId: "L19E-04-L5-BARRIER-WALL",
    unitId: "wall_of_force",
    actions: ["doCastWallOfForce"],
    sequences: [
      {
        name: "selected-wall-of-force-slot-cast-returns-barrier-contract",
        actions: ["doCastWallOfForce"],
        expected: expectedWallOfForceProjection(),
      },
    ],
  },
] as const satisfies ReadonlyArray<SelectedUnitIdentityReplay>;

describe("Character Sheet runtime / Wall of Force", () => {
  test.each(["missing creation", "invented push", "missing ethereal block"])(
    "rejects %s without spending a slot",
    (corruption) => {
      const corrupted = compiledWallCatalog((input) => {
        const record = input as {
          mechanics: {
            initialPhase: { effects: unknown[] };
            operations: { effect: { kind: string } }[];
          };
        };
        if (corruption === "missing creation")
          record.mechanics.initialPhase.effects = [{ kind: "none" }];
        if (corruption === "invented push")
          record.mechanics.initialPhase.effects.push({
            kind: "force_move",
            movementKind: "push",
            distanceFeet: 5,
          });
        if (corruption === "missing ethereal block")
          record.mechanics.operations = record.mechanics.operations.filter(
            ({ effect }) => effect.kind !== "block_ethereal_travel",
          );
        return record;
      });
      const sheet = wallOfForceWizardSheet({
        preparedSpells: ["wall_of_force"],
        slots: 1,
      });
      const result = castWallOfForce({
        sheet,
        unitLibrary: corrupted,
        placement: wallOfForcePlacement,
        shape: wallOfForceFlatPanels,
      });
      expect(Result.isFailure(result)).toBe(true);
      expect(sheet.spellSlotExpenditures).toEqual([]);
    },
  );
  test("admits the actual corrected Dhall record, spends its slot, and states no push distance", () => {
    const correctedCatalog = compiledWallCatalog();
    const sheet = wallOfForceWizardSheet({
      preparedSpells: ["wall_of_force"],
      slots: 1,
    });
    const result = castWallOfForce({
      sheet,
      unitLibrary: correctedCatalog,
      placement: wallOfForcePlacement,
      shape: wallOfForceFlatPanels,
    });
    expect(
      Result.isSuccess(result),
      Result.isFailure(result) ? result.failure.message : "",
    ).toBe(true);
    const success = requireSuccess(result);
    expect(success.sheet.spellSlotExpenditures).toEqual([
      { spellLevel: 5, expended: 1 },
    ]);
    expect(success.invocation.barrier.initialCreaturePush).toEqual({
      trigger: "wall_cuts_through_creature_space",
      sideChoiceOwner: "caster_and_table",
    });
  });
  it("replays selected Unit identities deterministically", () => {
    for (const replay of selectedUnitIdentityReplays) {
      const replayedActions =
        new Set<WallOfForceSelectedIdentityDriverAction>();

      for (const sequence of replay.sequences) {
        let projection: WallOfForceSelectedIdentityProjection | undefined;

        for (const actionName of sequence.actions) {
          replayedActions.add(actionName);
          projection = wallOfForceSelectedIdentityActions[actionName]();
        }

        expect(projection, `${replay.unitId}:${sequence.name}`).toEqual(
          sequence.expected,
        );
      }

      expect(replayedActions).toEqual(new Set(replay.actions));
    }
  });

  test("Wall of Force spends a level-5 prepared spell slot and returns a table-facing barrier contract", () => {
    const result = requireSuccess(
      castWallOfForce({
        sheet: wallOfForceWizardSheet({
          preparedSpells: ["wall_of_force"],
          slots: 1,
        }),
        unitLibrary,
        placement: wallOfForcePlacement,
        shape: wallOfForceFlatPanels,
      }),
    );

    expect(result.invocation).toEqual({
      tag: "wallOfForce",
      spellId: "wall_of_force",
      spellLevel: 5,
      spellSlotCost: { kind: "ordinary", spellLevel: spellSlotLevel(5) },
      preparationRequirement: "prepared",
      requiredSpellAccess: "class_prepared",
      castingTime: { kind: "action" },
      rangeFeet: 120,
      duration: { kind: "timeSpan", unit: "minute", amount: 10 },
      concentrationRequired: true,
      placement: wallOfForcePlacement,
      shape: wallOfForceFlatPanels,
      barrier: {
        invisible: true,
        physicalPassage: "blocked",
        effectBlockingOwner: "table",
        containmentAndSideChoiceOwner: "table",
        geometryOwner: "table",
        initialCreaturePush: {
          trigger: "wall_cuts_through_creature_space",
          sideChoiceOwner: "caster_and_table",
        },
        damageImmunity: "all_damage",
        cannotBeDispelledBy: "dispel_magic",
        destroyedBy: "disintegrate",
        disintegrateHarmsInside: false,
        etherealTravel: "blocked",
      },
    });
    expect(result.sheet.spellSlotExpenditures).toEqual([
      { spellLevel: 5, expended: 1 },
    ]);
  });

  test("Wall of Force accepts the globe-or-dome shape facts", () => {
    const result = requireSuccess(
      castWallOfForce({
        sheet: wallOfForceWizardSheet({
          preparedSpells: ["wall_of_force"],
          slots: 1,
        }),
        unitLibrary,
        placement: wallOfForcePlacement,
        shape: wallOfForceGlobeOrDome,
      }),
    );

    expect(result.invocation.shape).toEqual(wallOfForceGlobeOrDome);
    expect(result.invocation.barrier.geometryOwner).toBe("table");
    expect(result.invocation.barrier.effectBlockingOwner).toBe("table");
  });

  test("Wall of Force rejects oversized globe-or-dome radius before spending a spell slot", () => {
    const sheet = wallOfForceWizardSheet({
      preparedSpells: ["wall_of_force"],
      slots: 1,
    });
    const result = castWallOfForce({
      sheet,
      unitLibrary,
      placement: wallOfForcePlacement,
      shape: { ...wallOfForceGlobeOrDome, radiusFeet: 11 },
    });

    expect(Result.isFailure(result)).toBe(true);
    if (Result.isFailure(result)) {
      expect(result.failure.message).toBe(
        "Wall of Force globe or dome radius must be at most 10 feet.",
      );
    }
    expect(sheet.spellSlotExpenditures).toEqual([]);
  });

  test("Wall of Force requires prepared class Spell Access", () => {
    const result = castWallOfForce({
      sheet: wallOfForceWizardSheet({ preparedSpells: [], slots: 1 }),
      unitLibrary,
      placement: wallOfForcePlacement,
      shape: wallOfForceFlatPanels,
    });

    expect(Result.isFailure(result)).toBe(true);
    if (Result.isFailure(result)) {
      expect(result.failure.message).toBe(
        "Wall of Force requires prepared class Spell Access.",
      );
    }
  });
});

const wallOfForceSelectedIdentityActions = {
  doCastWallOfForce: () => {
    const result = requireSuccess(
      castWallOfForce({
        sheet: wallOfForceWizardSheet({
          preparedSpells: ["wall_of_force"],
          slots: 1,
        }),
        unitLibrary,
        placement: wallOfForcePlacement,
        shape: wallOfForceFlatPanels,
      }),
    );
    const shape = result.invocation.shape;
    return {
      spellId: result.invocation.spellId,
      spellSlotCost: result.invocation.spellSlotCost.kind,
      slotLevel: result.invocation.spellSlotCost.spellLevel,
      slotExpended:
        (result.sheet.spellSlotExpenditures ?? []).find(
          (slot) => slot.spellLevel === spellSlotLevel(5),
        )?.expended ?? 0,
      rangeFeet: result.invocation.rangeFeet,
      durationMinutes: result.invocation.duration.amount,
      concentrationRequired: result.invocation.concentrationRequired,
      shapeKind: shape.kind,
      panelCount: shape.kind === "flatPanels" ? shape.panelCount : 0,
      physicalPassage: result.invocation.barrier.physicalPassage,
      damageImmunity: result.invocation.barrier.damageImmunity,
      cannotBeDispelledBy: result.invocation.barrier.cannotBeDispelledBy,
      destroyedBy: result.invocation.barrier.destroyedBy,
      disintegrateHarmsInside:
        result.invocation.barrier.disintegrateHarmsInside,
      etherealTravel: result.invocation.barrier.etherealTravel,
      geometryOwner: result.invocation.barrier.geometryOwner,
      effectBlockingOwner: result.invocation.barrier.effectBlockingOwner,
    };
  },
} as const satisfies Record<
  WallOfForceSelectedIdentityDriverAction,
  () => WallOfForceSelectedIdentityProjection
>;

const wallOfForcePlacement = {
  barrierId: requireSuccess(
    characterSheetWallOfForceBarrierId("barrier:wall-of-force"),
  ),
  pointWithinRange: true,
  orientation: "table_witnessed",
  support: "free_floating_or_solid_surface",
} as const satisfies CharacterSheetWallOfForcePlacement;

const wallOfForceFlatPanels = {
  kind: "flatPanels",
  panelCount: 10,
  panelWidthFeet: 10,
  panelHeightFeet: 10,
  panelContiguity: "table_witnessed",
  thicknessInches: 0.25,
} as const satisfies CharacterSheetWallOfForceShape;

const wallOfForceGlobeOrDome = {
  kind: "globeOrDome",
  radiusFeet: 10,
  thicknessInches: 0.25,
} as const satisfies CharacterSheetWallOfForceShape;

function expectedWallOfForceProjection(): WallOfForceSelectedIdentityProjection {
  return {
    spellId: "wall_of_force",
    spellSlotCost: "ordinary",
    slotLevel: 5,
    slotExpended: 1,
    rangeFeet: 120,
    durationMinutes: 10,
    concentrationRequired: true,
    shapeKind: "flatPanels",
    panelCount: 10,
    physicalPassage: "blocked",
    damageImmunity: "all_damage",
    cannotBeDispelledBy: "dispel_magic",
    destroyedBy: "disintegrate",
    disintegrateHarmsInside: false,
    etherealTravel: "blocked",
    geometryOwner: "table",
    effectBlockingOwner: "table",
  };
}

function wallOfForceWizardSheet(input: {
  readonly preparedSpells: readonly string[];
  readonly slots: number;
}) {
  return requireSuccess(
    rebuildCharacterSheetFixture({
      characterId: characterSheetId("character:wall-of-force-wizard-9"),
      build: {
        ...armorClassBuild({
          startingClass: "class_wizard",
          advancements: Array.from({ length: 8 }, () => "class_wizard"),
        }),
        spellcasting: {
          sources: [
            {
              sourceUnitId: authoredUnitId("class_wizard"),
              spellcastingAbility: "int",
              cantrips: [
                authoredUnitId("fire_bolt"),
                authoredUnitId("light"),
                authoredUnitId("mage_hand"),
              ],
              spellbook: [authoredUnitId("wall_of_force")],
              preparedSpells: input.preparedSpells.map(authoredUnitId),
              spellcastingFocuses: ["arcane_focus"],
            },
          ],
          slotPools: {
            spellcasting: {
              kind: "spellcasting",
              slots: [{ spellLevel: 5, count: input.slots }],
            },
          },
        },
      },
      currentHp: Hp(44),
      tempHp: Hp(0),
      unitLibrary,
    }),
  );
}
