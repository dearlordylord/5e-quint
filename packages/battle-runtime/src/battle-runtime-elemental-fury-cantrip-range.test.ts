// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.class-cantrip-damage-modifier
import { movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import {
  battleResolutionHolesForTest,
  supportedSpellActs,
} from "./battle-runtime.test-support.ts";
import { chosenElementalFury } from "./elemental-fury.test-support.ts";
import { unitLibrary } from "./unit-profile-admission-catalog.test-support.ts";
import { classSpellListForSpellcastingClassRecord } from "@dnd/surface/surface/unit-catalog";
import {
  sacredFlameUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { resolveBattleSubject } from "./unit-profile-admission.test-support.ts";

const POISON_SPRAY_UNIT_ID = "poison_spray";
const SPARE_THE_DYING_UNIT_ID = "spare_the_dying";

type ElementalFuryCaster = {
  readonly druidLevel: number;
  readonly optionId?: Parameters<typeof chosenElementalFury>[0];
  /** A level in Cleric, casting through Cleric spellcasting if `castsAs` says so. */
  readonly clericLevel?: number;
  readonly castsAs?: "druid" | "cleric";
  readonly cantripId: string;
};

/** A battle whose caster is a Druid who chose an Elemental Fury option. */
function elementalFuryCasterBattle(caster: ElementalFuryCaster) {
  const druid = { className: "druid", level: caster.druidLevel } as const;
  const casterClassLevels =
    caster.clericLevel === undefined
      ? ([druid] as const)
      : ([druid, { className: "cleric", level: caster.clericLevel }] as const);
  const fury = chosenElementalFury(
    caster.optionId ?? "potent_spellcasting",
    casterClassLevels,
  );
  return spellBattle({
    cantrips: [spellRecord(caster.cantripId)],
    casterClassLevels,
    casterSpellcastingSourceClassName: caster.castsAs ?? "druid",
    casterD20Statistics: testCharacterD20Statistics({ wis: 16 }),
    casterUnitRefs: [fury.unitRef],
    casterUnitFeatures: [fury.feature],
  });
}

/** The range a target of the cantrip must be within. */
function cantripTargetRangeFeet(
  caster: ElementalFuryCaster,
): number | undefined {
  const act = spellAct({
    session: elementalFuryCasterBattle(caster),
    spellId: caster.cantripId,
  });
  return requireHole(act.initialHoles, "targetChoice")
    .spellTargetSpatialFactRequest?.rangeFeet;
}

/** The admitted invocations of the caster's cantrip, with their range kind. */
function admittedSpellActs(caster: ElementalFuryCaster) {
  const { state } = elementalFuryCasterBattle(caster);
  const actor = state.combatants.get(spellCasterId);
  if (actor === undefined) throw new Error("Expected the caster.");
  return supportedSpellActs(state, actor);
}

/** The procedures the caster's cantrip is admitted through. */
function admittedProcedures(caster: ElementalFuryCaster): readonly string[] {
  return admittedSpellActs(caster).map(({ procedure }) => procedure);
}

/** The kind of range the caster's cantrip is admitted with. */
function cantripRangeKind(caster: ElementalFuryCaster): string | undefined {
  const [invocation] = admittedSpellActs(caster);
  return invocation?.spellRuleFacts.range.kind;
}

/** Spare the Dying's range for the caster, from their admitted invocation. */
function spareTheDyingRangeFeet(druidLevel: number): number | undefined {
  const { state } = elementalFuryCasterBattle({
    druidLevel,
    cantripId: SPARE_THE_DYING_UNIT_ID,
  });
  const caster = state.combatants.get(spellCasterId);
  if (caster === undefined) throw new Error("Expected the caster.");
  const invocation = supportedSpellActs(state, caster).find(
    (candidate) => candidate.procedure === "makeStable",
  );
  return invocation?.procedure === "makeStable"
    ? invocation.rangeFeet
    : undefined;
}

/** Poison Spray aimed at a target 200 feet away: its next holes, or "invalid". */
function poisonSprayAt200Feet(druidLevel: number): string {
  const session = elementalFuryCasterBattle({
    druidLevel,
    cantripId: POISON_SPRAY_UNIT_ID,
  });
  const act = spellAct({ session, spellId: POISON_SPRAY_UNIT_ID });
  const fill = spellTargetFill(
    requireHole(act.initialHoles, "targetChoice"),
    POISON_SPRAY_UNIT_ID,
    spellCasterId,
    spellTargetId,
  );
  const result = resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [
      {
        ...fill,
        spatialFacts: (fill.spatialFacts ?? []).map((fact) =>
          fact.kind === "spellTarget"
            ? { ...fact, distanceFeet: movementFeet(200) }
            : fact,
        ),
      },
    ],
  });
  return result.tag === "needsHoles"
    ? battleResolutionHolesForTest(result)
        .map((hole) => hole.kind)
        .join(",")
    : result.tag;
}

describe("Improved Elemental Fury: Potent Spellcasting range", () => {
  test("a Druid 15 who chose Potent Spellcasting casts Poison Spray at 330 feet", () => {
    expect(
      cantripTargetRangeFeet({
        druidLevel: 15,
        cantripId: POISON_SPRAY_UNIT_ID,
      }),
    ).toBe(330);
  });

  test.each([
    { druidLevel: 14, optionId: "potent_spellcasting" as const },
    { druidLevel: 15, optionId: "primal_strike" as const },
  ])(
    "a Druid $druidLevel who chose $optionId casts Poison Spray at 30 feet",
    ({ druidLevel, optionId }) => {
      expect(
        cantripTargetRangeFeet({
          druidLevel,
          optionId,
          cantripId: POISON_SPRAY_UNIT_ID,
        }),
      ).toBe(30);
    },
  );

  test("counts Druid levels, not character levels", () => {
    expect(
      cantripTargetRangeFeet({
        druidLevel: 7,
        clericLevel: 8,
        cantripId: POISON_SPRAY_UNIT_ID,
      }),
    ).toBe(30);
  });

  test("increases a range that grows with level at its current tier", () => {
    // Spare the Dying: 15 feet, 30 from level 5 and 60 from level 11.
    expect(spareTheDyingRangeFeet(15)).toBe(360);
    expect(spareTheDyingRangeFeet(14)).toBe(60);
  });

  test("Self and Touch cantrips keep their range", () => {
    // Produce Flame's range is Self, though its flame can be hurled 60 feet.
    expect(
      cantripRangeKind({ druidLevel: 15, cantripId: "produce_flame" }),
    ).toBe("self");
    expect(cantripRangeKind({ druidLevel: 15, cantripId: "guidance" })).toBe(
      "touch",
    );
  });

  test("increases the range of a multiclass caster casting as a Druid", () => {
    expect(
      cantripTargetRangeFeet({
        druidLevel: 15,
        clericLevel: 1,
        castsAs: "druid",
        cantripId: POISON_SPRAY_UNIT_ID,
      }),
    ).toBe(330);
  });

  test("every Druid cantrip is admitted with the increased range", () => {
    const druid = unitLibrary.requireUnit("class_druid");
    if (druid.kind !== "class" || druid.spellcasting === undefined) {
      throw new Error("Expected the Druid class record.");
    }
    for (const cantripId of classSpellListForSpellcastingClassRecord(druid)
      .cantrips) {
      expect(
        admittedProcedures({ druidLevel: 15, cantripId }),
        cantripId,
      ).toEqual(admittedProcedures({ druidLevel: 14, cantripId }));
    }
  });

  test("a cantrip cast through another class's spellcasting keeps its range", () => {
    expect(
      cantripTargetRangeFeet({
        druidLevel: 15,
        clericLevel: 1,
        castsAs: "cleric",
        cantripId: sacredFlameUnitId,
      }),
    ).toBe(60);
  });

  test("the increased range admits a target 200 feet away only from Druid level 15", () => {
    expect(poisonSprayAt200Feet(15)).toBe("attackRoll");
    expect(poisonSprayAt200Feet(14)).toBe("invalid");
  });
});
