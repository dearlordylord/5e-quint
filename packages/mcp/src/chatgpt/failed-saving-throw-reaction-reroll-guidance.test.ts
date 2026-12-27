// SRD 5.2.1 Countercharm: "If you or a creature within 30 feet of you fails a
// saving throw ..., you can take a Reaction to cause the save to be rerolled".
import {
  battleExecutionScopeOrdinal,
  battleId,
  battleProcedureExecutionRef,
  battleStatBlockExecutionScopeRef,
  combatantId,
  FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND,
  type BattleSpellSavingThrowOutcomeHole,
} from "@dnd/battle-runtime";
import { movementFeet, NonNegativeInteger } from "@dnd/shared/types";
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

const actorId = combatantId("synthetic-reroll-caster");
const targetId = combatantId("synthetic-reroll-target");
const reactorId = combatantId("synthetic-reroll-reactor");
const instruction =
  "Ask whoever plays the reactor, then give the same fill again with d20TestRerolls on that roller's outcome, which keeps its first roll and succeeded as they were accepted.";
const saveHole = {
  kind: "savingThrowOutcome",
  holeId: holeId("synthetic-reroll-save"),
  holeInstanceKey: holeInstanceKey("synthetic-reroll-save-instance"),
  label: "Synthetic save",
  sourceProcedureRef: battleProcedureExecutionRef(
    battleStatBlockExecutionScopeRef(
      battleId("synthetic-reroll-guidance"),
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

describe("the Reaction that has a failed saving throw rerolled", () => {
  it("is explained only when the hole offers it", () => {
    expect(guidanceFor(saveHole).instructions.join(" ")).not.toContain(
      instruction,
    );
    expect(
      guidanceFor({
        ...saveHole,
        failedSavingThrowReactionRerolls: [
          {
            effectKind: FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND,
            label: "Failed saving throw Reaction reroll",
            reactorId,
            rollerId: targetId,
            procedureRef: saveHole.sourceProcedureRef,
            rangeFeet: movementFeet(30),
            reactorWithinRangeFact: "required",
            newRollMode: "advantage",
          },
        ],
      }).instructions.join(" "),
    ).toContain(instruction);
  });

  it("fits the fill the guidance describes", () => {
    const validate = createDraft2020JsonSchemaValidator().getValidator(
      requireJsonSchema(guidanceFor(saveHole).fillSchema, "Saving throw fill"),
    );
    const accepts = (decision: object) =>
      validate({
        kind: "savingThrowOutcome",
        holeId: saveHole.holeId,
        value: {
          outcomes: [
            {
              targetId,
              succeeded: false,
              d20TestRoll: { tag: "single", naturalD20: 4 },
              d20TestRerolls: [
                {
                  effectKind: FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND,
                  ...decision,
                },
              ],
            },
          ],
        },
      }).valid;
    const reroll = {
      kind: "reroll",
      reactorId,
      replacement: {
        succeeded: true,
        d20TestRoll: {
          tag: "multiple",
          first: 17,
          second: 9,
          rollMode: "advantage",
        },
      },
    };
    expect(accepts(reroll)).toBe(true);
    expect(accepts({ ...reroll, reactorWithinRange: true })).toBe(true);
    expect(accepts({ ...reroll, reactorWithinRange: false })).toBe(false);
    expect(accepts({ kind: "decline" })).toBe(true);
  });
});
