// SRD 5.2.1 Unarmed Strike: the target "must succeed on a Strength or
// Dexterity saving throw (it chooses which)". Paralyzed: "You automatically
// fail Strength and Dexterity saving throws."
import { combatantId, type BattleHole } from "@dnd/battle-runtime";
import { difficultyClass } from "@dnd/shared/types";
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

type ShoveOutcomeHole = Extract<BattleHole, { readonly kind: "shoveOutcome" }>;

const actorId = combatantId("synthetic-shove-actor");
const targetId = combatantId("synthetic-shove-target");
const choose =
  "The target chooses a Strength or a Dexterity saving throw. Roll the save it chooses with that choice's roll mode and bonuses from targetSavingThrowChoices; a choice whose targetAutomaticFailures lists the target fails without rolling.";
const reportRoll =
  "For every rolled Saving Throw, include d20TestRoll with the actual natural d20 result and succeeded after the target's modifiers. withoutRoll: true is only for a rules-supported outcome that required no roll; it is not a replacement for missing roll data.";
const failedShove =
  "When the target fails, add failedEffect with what the shoving creature chooses: kind prone, or kind pushAway with the push's disposition. Omit it when the target succeeds.";
const failBoth =
  "The target automatically fails both the Strength and the Dexterity saving throw, because of the conditions in targetSavingThrowChoices. Give succeeded false and withoutRoll true, with no d20TestRoll.";

function choices(
  paralyzed: boolean,
): ShoveOutcomeHole["targetSavingThrowChoices"] {
  const targetAutomaticFailures = paralyzed
    ? [{ targetId, conditions: ["paralyzed"] as const }]
    : [];
  return [
    {
      ability: "str",
      targetRollModes: [],
      targetBonuses: [],
      targetAutomaticFailures,
    },
    {
      ability: "dex",
      targetRollModes: [],
      targetBonuses: [],
      targetAutomaticFailures,
    },
  ];
}

function shoveHole(paralyzed: boolean): ShoveOutcomeHole {
  return {
    kind: "shoveOutcome",
    holeId: holeId("synthetic-shove"),
    holeInstanceKey: holeInstanceKey("synthetic-shove-instance"),
    label: "Synthetic shove",
    actorId,
    targetId,
    dc: difficultyClass(12),
    targetSavingThrowChoices: choices(paralyzed),
  };
}

function grappleHole(paralyzed: boolean) {
  return {
    ...shoveHole(paralyzed),
    kind: "grappleOutcome",
    mode: "grappleSave",
  } as const;
}

function instructions(hole: BattleHole) {
  const [guidance] = battleInputGuidance(hole);
  if (guidance === undefined) throw new Error("Expected save guidance.");
  return guidance.instructions;
}

describe("Strength-or-Dexterity save guidance", () => {
  it("tells the table the Shove target chooses its save", () => {
    expect(instructions(shoveHole(false))).toContain(choose);
    expect(instructions(shoveHole(false))).toContain(reportRoll);
    expect(instructions(shoveHole(false))).toContain(failedShove);
    expect(instructions(shoveHole(false))).not.toContain(failBoth);
  });

  it("asks for the Grapple save's roll in its fill", () => {
    const hole = grappleHole(false);
    expect(instructions(hole)).toContain(reportRoll);
    expect(instructions(hole)).not.toContain(failedShove);
    const [guidance] = battleInputGuidance(hole);
    if (guidance === undefined) throw new Error("Expected save guidance.");
    const validate = createDraft2020JsonSchemaValidator().getValidator(
      requireJsonSchema(guidance.fillSchema, "Grapple save fill"),
    );
    const accepts = (value: object) =>
      validate({ kind: hole.kind, holeId: hole.holeId, value }).valid;
    expect(
      accepts({
        succeeded: false,
        d20TestRoll: { tag: "single", naturalD20: 4 },
      }),
    ).toBe(true);
    expect(accepts({ succeeded: false, withoutRoll: true })).toBe(true);
    expect(accepts({ succeeded: false })).toBe(false);
  });

  it("tells the table a target failing both saves fails the Grapple", () => {
    expect(instructions(grappleHole(true))).toContain(failBoth);
    expect(instructions(grappleHole(true))).not.toContain(choose);
  });
});
