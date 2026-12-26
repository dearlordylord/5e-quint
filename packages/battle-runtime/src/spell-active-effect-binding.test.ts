import { expect, test } from "vitest";
import { spellProcedureBoundToOccurrenceSource } from "./battle-reducer/spell-active-effect-binding.ts";
import {
  castStatBlockConcentrationSpell,
  statBlockConcentrationBattle,
  statBlockConcentrationCasterId,
} from "./stat-block-spell-concentration.test-support.ts";
import { battleProcedureExecutionRefForTest } from "./battle-runtime.test-support.ts";
import { combatantId } from "./identity.ts";

function retainedCasting() {
  const battle = castStatBlockConcentrationSpell(
    statBlockConcentrationBattle(),
  );
  const concentration = battle.state.combatants.get(
    statBlockConcentrationCasterId,
  )?.concentration;
  if (concentration === undefined || concentration === null)
    throw new Error("Expected retained Concentration casting.");
  return {
    state: battle.state,
    source: {
      sourceCombatantId: statBlockConcentrationCasterId,
      sourceProcedureRef: concentration.sourceProcedureRef,
    },
  };
}

test("a monster's lasting effect retains its casting after payment", () => {
  const { state, source } = retainedCasting();
  expect(spellProcedureBoundToOccurrenceSource(state, source)).toEqual(
    expect.objectContaining({ procedure: "perceptionGatedAttackRollDefense" }),
  );
});

test("a missing casting is an explicit error instead of a lost effect", () => {
  const { state, source } = retainedCasting();
  expect(() =>
    spellProcedureBoundToOccurrenceSource(state, {
      ...source,
      sourceProcedureRef: battleProcedureExecutionRefForTest("missing-casting"),
    }),
  ).toThrow("Missing retained spell casting");
  expect(() =>
    spellProcedureBoundToOccurrenceSource(state, {
      ...source,
      sourceCombatantId: combatantId("missing-caster"),
    }),
  ).toThrow("Missing retained spell casting");
});
