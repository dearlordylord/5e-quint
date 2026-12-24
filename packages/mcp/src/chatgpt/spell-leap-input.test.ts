import {
  battleId,
  type BattleFill,
  type BattleHole,
  spellSlotInvocationRef,
} from "@dnd/battle-runtime";
import { movementFeet } from "@dnd/shared/types";
import { expect, test } from "vitest";
import {
  attackRollFill,
  battleResolutionHolesForTest,
  damageRollFillWithGroups,
  findHole,
  requireHole,
  requireNeedsHoles,
  resolveBattleSubject,
  skeletonId,
  spellRecord,
  targetFill,
  wizardId,
} from "../../../battle-runtime/src/battle-runtime.test-support.ts";
import { releaseReadiedSpellAfterHit } from "../../../battle-runtime/src/readied-object-spell.test-support.ts";
import {
  createDraft2020JsonSchemaValidator,
  requireJsonSchema,
} from "../../test-support/json-schema.ts";
import { SPELL_LEAP_INSTRUCTION } from "../battle-table-fact-instructions.ts";
import { battleInputGuidance } from "./battle-input-guidance.ts";

/** Both questions of a Chromatic Orb that leaps from the Skeleton. */
function leapQuestions() {
  const { releaseStart, releaseSubject: subject } = releaseReadiedSpellAfterHit(
    {
      battleIdValue: battleId("spell-leap-input"),
      spells: { cantrips: [], preparedSpells: [spellRecord("chromatic_orb")] },
      invocation: spellSlotInvocationRef(
        "chromatic_orb",
        1,
        "chainedSpellAttackDamage",
      ),
    },
  );
  const { state } = releaseStart;
  const fills: BattleFill[] = [];
  const asked = () => resolveBattleSubject({ state, subject, fills });
  fills.push({
    kind: "damageTypeChoice",
    holeId: requireHole(asked(), "damageTypeChoice").holeId,
    value: "fire",
  });
  fills.push(targetFill(requireHole(asked(), "targetChoice"), skeletonId));
  fills.push(
    attackRollFill(requireHole(asked(), "attackRoll"), {
      total: 25,
      naturalD20: 15,
    }),
  );
  fills.push(
    damageRollFillWithGroups(requireHole(asked(), "rolledDice"), [[1, 1, 2]]),
  );
  return battleResolutionHolesForTest(requireNeedsHoles(asked()));
}

function guidanceFor(hole: BattleHole) {
  const [guidance] = battleInputGuidance(hole);
  if (guidance === undefined) throw new Error("Expected input guidance.");
  return {
    instructions: guidance.instructions,
    refusal: (fill: unknown) =>
      createDraft2020JsonSchemaValidator().getValidator(
        requireJsonSchema(guidance.fillSchema, "leap"),
      )(fill).errorMessage,
  };
}

test("a leap's target can be out of the spell's own range", () => {
  const hole = findHole(leapQuestions(), "targetChoice");
  const { instructions, refusal } = guidanceFor(hole);
  expect(instructions).toContain(SPELL_LEAP_INSTRUCTION);
  const fill = targetFill(hole, wizardId);
  const { spellLeapTargetSpatialFactRequest: leap } = hole;
  const { spellTargetSpatialFactRequest: request } = hole;
  if (leap === undefined || request === undefined)
    throw new Error("Expected a leap.");
  const facts = (fill.spatialFacts ?? []).filter(
    ({ kind }) =>
      kind === "spellTarget" || kind === "rangedAttackEnemyProximity",
  );
  const near = {
    kind: "spellLeapTargetWithinRange",
    targetId: wizardId,
    sourceProcedureRef: request.sourceProcedureRef,
    ...leap,
  };
  const far = facts.map((fact) =>
    fact.kind === "spellTarget"
      ? { ...fact, distanceFeet: movementFeet(110) }
      : fact,
  );
  expect(refusal({ ...fill, spatialFacts: [...far, near] })).toBeUndefined();
  expect(refusal({ ...fill, spatialFacts: far })).toBeDefined();
});

test("the question beside it takes the word that nobody is near", () => {
  const hole = findHole(leapQuestions(), "targetSpatialFacts");
  if (!("noLeapTargetRequest" in hole))
    throw new Error("Expected the question for nobody.");
  const { kind, holeId, noLeapTargetRequest } = hole;
  const { instructions, refusal } = guidanceFor(hole);
  expect(instructions).toContain(SPELL_LEAP_INSTRUCTION);
  expect(
    refusal({ kind, holeId, spatialFacts: [noLeapTargetRequest] }),
  ).toBeUndefined();
  expect(refusal({ kind, holeId, spatialFacts: [] })).toBeDefined();
});
