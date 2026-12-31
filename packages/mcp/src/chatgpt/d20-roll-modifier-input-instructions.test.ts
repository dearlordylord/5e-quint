import { unitId } from "@dnd/shared/game-facts";
import { describe, expect, it } from "vitest";
import { difficultyClass } from "@dnd/shared/types";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import type { BattleHole } from "@dnd/battle-runtime";
import {
  battleEffectExecutionRefForTest,
  battleProcedureExecutionRefForTest,
  fighterId,
  goblinId,
  goblinTurnBattle,
  testQuarterstaffAttack,
} from "../../../battle-runtime/src/battle-runtime.test-support.ts";
import { attackRollHole } from "../../../battle-runtime/src/battle-reducer/attack-roll.ts";
import { deathSavingThrowHole } from "../../../battle-runtime/src/battle-reducer/damage-apply.ts";
import {
  createDraft2020JsonSchemaValidator,
  requireJsonSchema,
} from "../../test-support/json-schema.ts";
import { battleInputGuidance } from "./battle-input-guidance.ts";

const blessTerm = {
  source: "rollModifierEffect",
  sourceCombatantId: fighterId,
  sourceProcedureRef: battleProcedureExecutionRefForTest("bless-guidance"),
  delta: { dice: 1, dieSize: 4, sign: "+" },
} as const;

function guidanceFor(hole: BattleHole) {
  const [guidance] = battleInputGuidance(hole);
  if (guidance === undefined) throw new Error("Expected input guidance");
  return guidance;
}

function fighterDeathSavingThrowHole() {
  const state = goblinTurnBattle();
  const creature = state.combatants.get(fighterId);
  if (creature === undefined) throw new Error("Expected the fighter");
  return deathSavingThrowHole(state, creature);
}

describe("roll modifier input guidance", () => {
  it("asks for an attack roll's terms inside the total", () => {
    const hole: BattleHole = {
      ...attackRollHole(undefined, testQuarterstaffAttack(), "normal"),
      d20RollModifiers: [blessTerm],
    };
    expect(guidanceFor(hole).instructions.join(" ")).toContain(
      "Roll modifier terms reach this roll: +1d4. Roll each term's dice",
    );
  });

  it("applies an escape modifier before the table reports success", () => {
    const hole: BattleHole = {
      kind: "grappleOutcome",
      mode: "escapeCheck",
      holeId: holeId("escape"),
      holeInstanceKey: holeInstanceKey("escape"),
      label: "Escape a grapple",
      actorId: fighterId,
      targetId: goblinId,
      dc: difficultyClass(12),
      d20RollModifiers: [
        {
          ...blessTerm,
          sourceProcedureRef:
            battleProcedureExecutionRefForTest("guidance-escape"),
        },
      ],
    };
    const guidance = guidanceFor(hole);
    expect(guidance.instructions.join(" ")).toContain(
      "when determining the result",
    );
    const validate = createDraft2020JsonSchemaValidator().getValidator(
      requireJsonSchema(guidance.fillSchema, "escape check fill"),
    );
    expect(
      validate({
        kind: hole.kind,
        holeId: hole.holeId,
        value: { succeeded: true },
      }).valid,
    ).toBe(true);
    expect(
      validate({
        kind: hole.kind,
        holeId: hole.holeId,
        value: { succeeded: true, withoutRoll: true },
      }).valid,
    ).toBe(false);
    expect(
      validate({ kind: hole.kind, holeId: hole.holeId, value: { total: 15 } })
        .valid,
    ).toBe(false);
  });

  it("names an Exhaustion term among the roll's terms", () => {
    const hole: BattleHole = {
      ...attackRollHole(undefined, testQuarterstaffAttack(), "normal"),
      d20RollModifiers: [
        blessTerm,
        {
          source: "exhaustion",
          delta: { kind: "fixedNumber", sign: "-", amount: 4 },
        },
      ],
    };
    expect(guidanceFor(hole).instructions.join(" ")).toContain(
      "Roll modifier terms reach this roll: +1d4, -4 (Exhaustion).",
    );
  });

  it("asks a Death Saving Throw for each term's dice beside the d20", () => {
    const hole: BattleHole = {
      ...fighterDeathSavingThrowHole(),
      d20RollModifiers: [blessTerm],
    };
    const guidance = guidanceFor(hole);
    expect(guidance.instructions.join(" ")).toContain(
      "Roll modifier terms reach this Death Saving Throw: +1d4. Keep value as the d20's face.",
    );
    expect(guidance.instructions.join(" ")).toContain("dice larger than d1");
    const validate = createDraft2020JsonSchemaValidator().getValidator(
      requireJsonSchema(guidance.fillSchema, "death save fill"),
    );
    expect(
      validate({
        kind: "deathSavingThrow",
        holeId: hole.holeId,
        value: 8,
        d20RollModifierDice: [
          {
            sourceCombatantId: blessTerm.sourceCombatantId,
            sourceProcedureRef: blessTerm.sourceProcedureRef,
            results: [3],
          },
        ],
      }).valid,
    ).toBe(true);
  });

  // A Potion of Heroism's Bless goes on after its giver has left (A123).
  it("asks for the dice of an effect that outlives its source by its effectRef", () => {
    const effectRef = battleEffectExecutionRefForTest("heroism-guidance");
    const hole: BattleHole = {
      ...fighterDeathSavingThrowHole(),
      d20RollModifiers: [
        { source: "rollModifierEffect", effectRef, delta: blessTerm.delta },
      ],
    };
    const guidance = guidanceFor(hole);
    expect(guidance.instructions.join(" ")).toContain("or its effectRef");
    const validate = createDraft2020JsonSchemaValidator().getValidator(
      requireJsonSchema(guidance.fillSchema, "death save fill"),
    );
    expect(
      validate({
        kind: "deathSavingThrow",
        holeId: hole.holeId,
        value: 8,
        d20RollModifierDice: [{ effectRef, results: [3] }],
      }).valid,
    ).toBe(true);
  });

  it("names an aura's bonus on a Death Saving Throw", () => {
    const hole: BattleHole = {
      ...fighterDeathSavingThrowHole(),
      d20RollModifiers: [
        {
          source: "emanationAura",
          sourceCombatantId: goblinId,
          sourceProcedureRef:
            battleProcedureExecutionRefForTest("aura-guidance"),
          delta: { kind: "fixedNumber", sign: "+", amount: 3 },
        },
      ],
    };
    expect(guidanceFor(hole).instructions.join(" ")).toContain(
      "Roll modifier terms reach this Death Saving Throw: +3 (aura).",
    );
  });

  it("names a worn magic item's bonus on a Death Saving Throw", () => {
    const hole: BattleHole = {
      ...fighterDeathSavingThrowHole(),
      d20RollModifiers: [
        {
          source: "wornItem",
          sourceUnitId: unitId("magic_item_ring_of_protection"),
          delta: { kind: "fixedNumber", sign: "+", amount: 1 },
        },
      ],
    };
    expect(guidanceFor(hole).instructions.join(" ")).toContain(
      "Roll modifier terms reach this Death Saving Throw: +1 (worn magic item).",
    );
  });

  it("says nothing of terms when none reach the roll", () => {
    expect(
      guidanceFor(fighterDeathSavingThrowHole()).instructions.join(" "),
    ).not.toContain("Roll modifier terms");
  });
});
