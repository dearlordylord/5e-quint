import { movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  combatantId,
  fighterId,
  goblinId,
  movementFill,
} from "../../../battle-runtime/src/battle-runtime.test-support.ts";
import { MOVEMENT_HOLE_ID } from "../../../battle-runtime/src/battle-reducer/battle-runtime-protocol.ts";
import { movementHoleWithBudget } from "../../../battle-runtime/src/battle-reducer/movement-holes.ts";
import {
  createDraft2020JsonSchemaValidator,
  requireJsonSchema,
} from "../../test-support/json-schema.ts";
import {
  COMPELLED_ROUTE_INSTRUCTION,
  NOT_TAKEN_INSTRUCTION,
} from "../battle-table-fact-instructions.ts";
import { battleInputGuidance } from "./battle-input-guidance.ts";

type BattleHole = Parameters<typeof battleInputGuidance>[0];

const ownMove = movementHoleWithBudget(goblinId, movementFeet(30), {
  opportunityAttackReactors: [],
  factRequests: [],
});
const flight = {
  ...ownMove,
  compelledRoute: { sourceId: fighterId, fact: "compelledFlee" },
  acceptsNotTaken: true,
} as const satisfies BattleHole;
const NOT_TAKEN = { kind: "notTaken", holeId: MOVEMENT_HOLE_ID };

function guidanceFor(hole: BattleHole) {
  const [guidance] = battleInputGuidance(hole);
  if (guidance === undefined) throw new Error("Expected input guidance.");
  const validate = createDraft2020JsonSchemaValidator().getValidator(
    requireJsonSchema(guidance.fillSchema, "movement fill"),
  );
  return {
    instructions: guidance.instructions,
    accepts: (fill: unknown) => validate(fill).valid,
  };
}

describe("guidance for a move or an attack that may not be taken", () => {
  test("a compelled move names its field and takes notTaken", () => {
    const { instructions, accepts } = guidanceFor(flight);
    expect(instructions).toEqual(
      expect.arrayContaining([
        COMPELLED_ROUTE_INSTRUCTION,
        NOT_TAKEN_INSTRUCTION,
      ]),
    );
    const route = movementFill(flight, {
      distanceFeet: movementFeet(10),
      provokedOpportunityAttacks: [],
    });
    const away = {
      kind: "compelledFleeFastestAvailableRouteAwayFromSource",
      canGoNoFarther: true,
    };
    expect(
      accepts({ ...route, value: { ...route.value, compelledFlee: away } }),
    ).toBe(true);
    expect(accepts(NOT_TAKEN)).toBe(true);
    expect(accepts({ ...NOT_TAKEN, holeId: "another-question" })).toBe(false);
  });

  test("a creature's own move has to be a route", () => {
    const { instructions, accepts } = guidanceFor(ownMove);
    expect(accepts(NOT_TAKEN)).toBe(false);
    expect(instructions).not.toContain(COMPELLED_ROUTE_INSTRUCTION);
    expect(instructions).not.toContain(NOT_TAKEN_INSTRUCTION);
  });

  test("an optional spell attack takes a creature or notTaken", () => {
    const target = {
      kind: "targetChoice",
      holeId: MOVEMENT_HOLE_ID,
      holeInstanceKey: ownMove.holeInstanceKey,
      label: "Spell target",
      choices: [goblinId, combatantId("bystander")],
    } as const satisfies BattleHole;
    expect(
      guidanceFor({ ...target, acceptsNotTaken: true }).accepts(NOT_TAKEN),
    ).toBe(true);
    expect(guidanceFor(target).accepts(NOT_TAKEN)).toBe(false);
  });
});
