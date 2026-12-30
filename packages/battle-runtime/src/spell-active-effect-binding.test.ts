import { Option, Result } from "effect";
import { expect, test } from "vitest";
import type { BattleActiveEffectSource } from "./active-effect/source.ts";
import { spellProcedureBoundToOccurrenceSource } from "./battle-reducer/spell-active-effect-binding.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
} from "./battle-runtime-transaction.ts";
import { battleProcedureExecutionRefForTest } from "./battle-runtime.test-support.ts";
import { battleTable } from "./battle-table.test-support.ts";
import { combatantId } from "./identity.ts";
import type { BattleRuntimeSession } from "./index.ts";
import {
  castStatBlockConcentrationSpell,
  statBlockConcentrationBattle,
  statBlockConcentrationCasterId,
} from "./stat-block-spell-concentration.test-support.ts";
import {
  faerieFireUnitId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  requireHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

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

/** The caster's Faerie Fire outlines the target. */
function outlinedBattle(): BattleRuntimeSession {
  const session = spellBattle({
    preparedSpells: [spellRecord(faerieFireUnitId)],
    spellSlots: [{ spellLevel: 1, count: 1 }],
  });
  const act = spellAct({ session, spellId: faerieFireUnitId });
  const cast = battleTable(session).tryAnswer(
    act.subject,
    savingThrowOutcomeFill(
      requireHole(act.initialHoles, "savingThrowOutcome"),
      [{ targetId: spellTargetId, succeeded: false, withoutRoll: true }],
    ),
  );
  if (cast.tag !== "settled")
    throw new Error(`Expected Faerie Fire to resolve, received ${cast.tag}.`);
  return cast.session;
}

/** Opens the saved battle, with another source for the outline. */
function reopened(
  { state, ...session }: BattleRuntimeSession,
  source: Partial<BattleActiveEffectSource>,
) {
  const target = requireCombatant(state, spellTargetId);
  const saved = retainBattleRuntimeContinuation(
    battleRuntimeSessionForTest({
      ...session,
      state: {
        ...state,
        combatants: new Map(state.combatants).set(spellTargetId, {
          ...target,
          activeEffects: target.activeEffects.map((effect) => ({
            ...effect,
            ...source,
          })),
        }),
      },
    }),
    null,
  );
  return Result.flatMap(saved, (continuation) =>
    restoreBattleRuntimeContinuation(structuredClone(continuation)),
  );
}

test("a saved battle opens with the casting of its lasting effect", () => {
  expect(Result.getFailure(reopened(outlinedBattle(), {}))).toEqual(
    Option.none(),
  );
});

test.each([
  {
    name: "an unknown casting",
    source: {
      sourceProcedureRef: battleProcedureExecutionRefForTest("missing"),
    },
  },
  {
    name: "a creature that cast nothing",
    source: { sourceCombatantId: spellTargetId },
  },
  {
    name: "a creature that isn't there",
    source: { sourceCombatantId: combatantId("missing-caster") },
  },
])("a saved battle whose lasting effect names $name is refused", (forged) => {
  expect(reopened(outlinedBattle(), forged.source)).toEqual(
    Result.fail("Saved lasting spell has no retained casting."),
  );
});
