// SRD 5.2.1 "Cover": Half Cover gives +2 and Three-Quarters Cover +5 to a
// target's Dexterity saving throws. Sacred Flame: "The target gains no
// benefit from Half Cover or Three-Quarters Cover for this save." Paralyzed:
// "You automatically fail Strength and Dexterity saving throws."
import {
  battleExecutionScopeOrdinal,
  battleId,
  battleProcedureExecutionRef,
  battleStatBlockExecutionScopeRef,
  combatantId,
  type BattleHole,
  type BattleSpellSavingThrowOutcomeHole,
} from "@dnd/battle-runtime";
import { NonNegativeInteger } from "@dnd/shared/types";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { describe, expect, it } from "vitest";
import {
  createDraft2020JsonSchemaValidator,
  requireJsonSchema,
} from "../../test-support/json-schema.ts";
import { battleInputGuidance } from "./battle-input-guidance.ts";

const actorId = combatantId("synthetic-cover-caster");
const targetId = "synthetic-cover-target";
const saveHole = {
  kind: "savingThrowOutcome",
  holeId: holeId("synthetic-cover-save"),
  holeInstanceKey: holeInstanceKey("synthetic-cover-save-instance"),
  label: "Synthetic cover save",
  sourceProcedureRef: battleProcedureExecutionRef(
    battleStatBlockExecutionScopeRef(
      battleId("synthetic-cover-guidance"),
      actorId,
      battleExecutionScopeOrdinal(0),
    ),
    NonNegativeInteger(0),
  ),
  outcomeTargeting: "singleTarget",
  ability: "dex",
  dc: { kind: "fixed", dc: 13 },
  areaChoices: [],
  targetRollModes: [],
  targetBonuses: [],
  targetAutomaticFailures: [],
} as const satisfies BattleSpellSavingThrowOutcomeHole;

function guidanceFor(hole: BattleHole) {
  const [guidance] = battleInputGuidance(hole);
  if (guidance === undefined) throw new Error("Expected save guidance.");
  return guidance;
}

function validateCover(hole: BattleSpellSavingThrowOutcomeHole) {
  const validate = createDraft2020JsonSchemaValidator().getValidator(
    requireJsonSchema(guidanceFor(hole).fillSchema, "Saving throw fill"),
  );
  return (cover: unknown) =>
    validate({
      kind: "savingThrowOutcome",
      holeId: hole.holeId,
      value: {
        outcomes: [
          {
            targetId,
            succeeded: true,
            d20TestRoll: { tag: "single", naturalD20: 12 },
            cover,
          },
        ],
      },
    });
}

describe("Saving throw cover guidance", () => {
  it("asks the table for each rolled target's cover on a Dexterity save", () => {
    const instructions = guidanceFor(saveHole).instructions;
    expect(
      instructions.some((instruction) =>
        instruction.startsWith("Cover adds to this Dexterity saving throw."),
      ),
    ).toBe(true);
    const validate = validateCover(saveHole);
    expect(validate("half").valid).toBe(true);
    expect(validate("threeQuarters").valid).toBe(true);
    expect(validate("total").valid).toBe(false);
  });

  it("tells the table to omit cover where it adds nothing to the save", () => {
    for (const hole of [
      { ...saveHole, ability: "con" },
      { ...saveHole, saveCover: { kind: "denied" } },
    ] as const satisfies readonly BattleSpellSavingThrowOutcomeHole[]) {
      expect(guidanceFor(hole).instructions).toContain(
        "Cover adds nothing to this saving throw. Omit cover on the outcomes.",
      );
    }
  });

  it("tells the table to submit an automatic success, or a failure its player chooses, without rolling", () => {
    const instruction =
      "Each target in targetAutomaticSuccesses succeeds on this saving throw without rolling: give its outcome succeeded true and withoutRoll true, with no d20TestRoll. A creature that the caster's Careful Spell or Sculpt Spells protects in this act must succeed. Whoever plays any other such target can choose to fail: for that failure, give succeeded false and withoutRoll true, with no d20TestRoll.";
    expect(
      guidanceFor({
        ...saveHole,
        targetAutomaticSuccesses: [combatantId(targetId)],
      }).instructions,
    ).toContain(instruction);
  });

  it("tells the table how the save a ward asks for is rolled", () => {
    const wardHole = {
      kind: "targetingSaveInterdictionOutcome",
      holeId: holeId("synthetic-ward-save"),
      holeInstanceKey: holeInstanceKey("synthetic-ward-save-instance"),
      label: "Synthetic ward save",
      sourceProcedureRef: saveHole.sourceProcedureRef,
      triggeringProcedureRef: saveHole.sourceProcedureRef,
      sourceCombatantId: actorId,
      wardedCombatantId: actorId,
      triggeringCombatantId: combatantId(targetId),
      triggeringTargetEventId: holeId("synthetic-ward-target"),
      ability: "wis",
      dc: { kind: "fixed", dc: 13 },
      choices: [],
      replacementTargetKind: "nonAttack",
    } as const satisfies BattleHole;
    const advantage =
      "The creature in triggeringCombatantId makes this saving throw with the advantage roll mode.";
    const automaticSuccess =
      "The creature in triggeringCombatantId succeeds on this saving throw without rolling: give its outcome succeeded true and withoutRoll true, with no d20TestRoll. Whoever plays it can choose to fail: for that failure, give succeeded false and withoutRoll true, with no d20TestRoll, and its failedOutcome.";
    const ordinary = guidanceFor(wardHole).instructions;
    expect(ordinary).not.toContain(advantage);
    expect(ordinary).not.toContain(automaticSuccess);
    expect(
      guidanceFor({ ...wardHole, rollMode: "advantage" }).instructions,
    ).toContain(advantage);
    expect(
      guidanceFor({ ...wardHole, automaticSuccess: true }).instructions,
    ).toContain(automaticSuccess);
  });

  it("keeps staged automatic-success targets in the area, and those the spell itself exempts without an outcome", () => {
    const { instructions } = guidanceFor({
      ...saveHole,
      outcomeTargeting: "area",
      areaInput: { kind: "stagedConditionAreaMembership" },
      targetAutomaticSuccesses: [combatantId(targetId)],
    });
    expect(instructions).toContain(
      "Each selected creature listed in targetAutomaticSuccesses succeeds without rolling. Keep it in affectedTargetIds. If it does not sleep or has Immunity to the Exhaustion condition, omit it from outcomes. Otherwise give its outcome succeeded true and withoutRoll true, with no d20TestRoll. A creature that the caster's Careful Spell or Sculpt Spells protects in this act must succeed. Whoever plays any other such creature can choose to fail: for that failure, give succeeded false and withoutRoll true, with no d20TestRoll.",
    );
  });

  it("tells the table how to answer for an elf an attack's hit doesn't affect", () => {
    const instruction =
      "This effect doesn't affect an elf. If the table rules the target is an elf, make no saving throw and submit an empty outcomes list.";
    const { sourceProcedureRef, outcomeTargeting, areaChoices, ...facts } =
      saveHole;
    void outcomeTargeting;
    void areaChoices;
    const hitSave = {
      ...facts,
      ability: "con",
      targetIds: [combatantId(targetId)],
    } as const;
    const source = { sourceProcedureRef, sourceCombatantId: actorId };
    const { fillSchema, instructions } = guidanceFor({
      ...hitSave,
      statBlockAttackHitSave: { ...source, elvesAreUnaffected: true },
    });

    expect(instructions).toContain(instruction);
    expect(
      createDraft2020JsonSchemaValidator().getValidator(
        requireJsonSchema(fillSchema, "Saving throw fill"),
      )({
        kind: "savingThrowOutcome",
        holeId: saveHole.holeId,
        value: { outcomes: [] },
      }).valid,
    ).toBe(true);
    expect(
      guidanceFor({ ...hitSave, statBlockAttackHitSave: source }).instructions,
    ).not.toContain(instruction);
  });

  it("asks whether a failed roll failed by 5 or more where it matters", () => {
    const instruction = expect.stringContaining("set failedByFiveOrMore");
    const { sourceProcedureRef, outcomeTargeting, areaChoices, ...facts } =
      saveHole;
    void outcomeTargeting;
    void areaChoices;
    const hitSave = {
      ...facts,
      ability: "con",
      targetIds: [combatantId(targetId)],
    } as const;
    const source = { sourceProcedureRef, sourceCombatantId: actorId };

    expect(
      guidanceFor({
        ...hitSave,
        statBlockAttackHitSave: { ...source, failureByFiveOrMoreIsWorse: true },
      }).instructions,
    ).toContainEqual(instruction);
    expect(
      guidanceFor({ ...hitSave, statBlockAttackHitSave: source }).instructions,
    ).not.toContainEqual(instruction);
  });

  it("tells the table a target that fails without rolling has no roll", () => {
    const instruction =
      "Each target in targetAutomaticFailures fails this saving throw without rolling, because of the conditions or the creature type listed with it. Give its outcome succeeded false and withoutRoll true, with no d20TestRoll.";
    expect(guidanceFor(saveHole).instructions).not.toContain(instruction);
    expect(
      guidanceFor({
        ...saveHole,
        targetAutomaticFailures: [
          { targetId: combatantId(targetId), conditions: ["paralyzed"] },
        ],
      }).instructions,
    ).toContain(instruction);
  });
});
