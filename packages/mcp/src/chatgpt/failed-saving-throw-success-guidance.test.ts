// SRD 5.2.1 Legendary Resistance: "If the [monster] fails a saving throw, it
// can choose to succeed instead."
import {
  battleExecutionScopeOrdinal,
  battleId,
  battleProcedureExecutionRef,
  battleStatBlockExecutionScopeRef,
  combatantId,
  FAILED_SAVING_THROW_SUCCESS_EFFECT_KIND,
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

const actorId = combatantId("synthetic-success-caster");
const targetId = combatantId("synthetic-success-target");
const instruction =
  "The creature with the rollerId in failedSavingThrowSuccesses failed this saving throw and can choose to succeed instead, which spends one of its uses. Ask whoever plays it, then give the same fill again with failedSavingThrowSuccess on that creature's outcome: kind succeed or kind decline. Keep the rest of that outcome as it was accepted, succeeded included.";
const saveHole = {
  kind: "savingThrowOutcome",
  holeId: holeId("synthetic-success-save"),
  holeInstanceKey: holeInstanceKey("synthetic-success-save-instance"),
  label: "Synthetic save",
  sourceProcedureRef: battleProcedureExecutionRef(
    battleStatBlockExecutionScopeRef(
      battleId("synthetic-success-guidance"),
      actorId,
      battleExecutionScopeOrdinal(0),
    ),
    NonNegativeInteger(0),
  ),
  outcomeTargeting: "singleTarget",
  ability: "wis",
  dc: { kind: "fixed", dc: 13 },
  areaChoices: [],
  targetRollModes: [],
  targetBonuses: [],
  targetAutomaticFailures: [],
} as const satisfies BattleSpellSavingThrowOutcomeHole;

function guidanceFor(hole: BattleSpellSavingThrowOutcomeHole) {
  const [guidance] = battleInputGuidance(hole);
  if (guidance === undefined) throw new Error("Expected save guidance.");
  return guidance;
}

describe("the choice to succeed on a failed saving throw", () => {
  it("is explained only when the hole offers it", () => {
    expect(guidanceFor(saveHole).instructions).not.toContain(instruction);
    expect(
      guidanceFor({
        ...saveHole,
        failedSavingThrowSuccesses: [
          {
            effectKind: FAILED_SAVING_THROW_SUCCESS_EFFECT_KIND,
            label: "Succeed on the failed saving throw",
            rollerId: targetId,
          },
        ],
      }).instructions,
    ).toContain(instruction);
  });

  it("fits the fill the guidance describes", () => {
    const validate = createDraft2020JsonSchemaValidator().getValidator(
      requireJsonSchema(guidanceFor(saveHole).fillSchema, "Saving throw fill"),
    );
    const accepts = (kind: string) =>
      validate({
        kind: "savingThrowOutcome",
        holeId: saveHole.holeId,
        value: {
          outcomes: [
            {
              targetId,
              succeeded: false,
              d20TestRoll: { tag: "single", naturalD20: 4 },
              failedSavingThrowSuccess: { kind },
            },
          ],
        },
      }).valid;
    expect(accepts("succeed")).toBe(true);
    expect(accepts("decline")).toBe(true);
    expect(accepts("reroll")).toBe(false);
  });
});
