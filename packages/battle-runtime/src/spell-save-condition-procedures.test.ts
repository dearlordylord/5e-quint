import { CONDITIONS, type Condition } from "@dnd/shared/types";
import { elapsedTimeTicksFromMinutes } from "@dnd/shared-algebras/elapsed-time-algebra";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import type {
  BattleSelectedSpellInvocation,
  BattleState,
} from "./battle-state-execution.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
  resolveBattleSubject,
} from "./battle-runtime.test-support.ts";
import { bindSelectedSpellInvocation } from "./character-execution-admission.ts";
import {
  NO_SAVE_METAMAGIC_SELECTIONS,
  spellSavingThrowOutcomeHole,
} from "./battle-reducer/spells-damage-fills.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  spellAct,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

type SaveInvocation = Parameters<typeof spellSavingThrowOutcomeHole>[2];
type Fixture = {
  readonly spell: string;
  readonly level: 1 | 2 | 3 | 4 | 5;
  readonly avoids: readonly Condition[];
};

// The expected conditions come from each spell's failed-save text, not from
// its procedure's implementation. Restrictions without a named condition do
// not count. Sleep's second save is a separate question; Command's choice is
// exercised through its resolver rather than assumed here.
const CASES = {
  attackBurstSaveDamage: { spell: "ice_knife", level: 1, avoids: [] },
  abilityD20TestRollModeSaveGate: {
    spell: "ray_of_enfeeblement",
    level: 2,
    avoids: [],
  },
  afterHitSaveGatedCondition: {
    spell: "ensnaring_strike",
    level: 1,
    avoids: ["restrained"],
  },
  rollModifier: { spell: "bane", level: 1, avoids: [] },
  creatureSizeIncrease: { spell: "enlarge_reduce", level: 2, avoids: [] },
  creatureSizeDecrease: { spell: "enlarge_reduce", level: 2, avoids: [] },
  controlledVerticalSuspension: { spell: "levitate", level: 2, avoids: [] },
  saveGatedDamage: { spell: "contagion", level: 5, avoids: ["poisoned"] },
  saveGatedCondition: { spell: "hold_person", level: 2, avoids: ["paralyzed"] },
  saveGatedConditionImmunity: { spell: "calm_emotions", level: 2, avoids: [] },
  saveGatedAttackRollAdvantage: { spell: "faerie_fire", level: 1, avoids: [] },
  spellCastInterruptionReaction: {
    spell: "counterspell",
    level: 3,
    avoids: [],
  },
  stagedSaveCondition: { spell: "sleep", level: 1, avoids: ["incapacitated"] },
  saveGatedConditionWithRepeat: {
    spell: "hideous_laughter",
    level: 1,
    avoids: ["prone", "incapacitated"],
  },
  saveGatedAreaControl: {
    spell: "hypnotic_pattern",
    level: 3,
    avoids: ["charmed", "incapacitated"],
  },
  saveGatedTurnConstraintBundle: { spell: "slow", level: 3, avoids: [] },
  saveGatedRolledTurnBehavior: { spell: "confusion", level: 4, avoids: [] },
  compelledNextTurnBehavior: { spell: "command", level: 1, avoids: [] },
  saveGatedCurse: { spell: "bestow_curse", level: 3, avoids: [] },
  persistentAreaSaveCondition: { spell: "grease", level: 1, avoids: ["prone"] },
  directionalPersistentArea: { spell: "gust_of_wind", level: 2, avoids: [] },
} as const satisfies Record<SaveInvocation["procedure"], Fixture>;

function isSharedSaveInvocation(
  invocation: BattleSelectedSpellInvocation,
): invocation is SaveInvocation {
  return Object.hasOwn(CASES, invocation.procedure);
}

function withConditionSaveAdvantage(state: BattleState, condition: Condition) {
  // This synthetic save-advantage effect lasts one minute in the fixture.
  const duration = elapsedTimeTicksFromMinutes(1);
  if (Result.isFailure(duration)) throw new Error("Expected one valid minute.");
  return battleStateWithAllocatedEffectForTest({
    state,
    ownerId: spellTargetId,
    effect: {
      kind: "conditionSavingThrowRollMode",
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        `synthetic-condition-save-advantage-${condition}`,
      ),
      sourceCombatantId: spellCasterId,
      condition,
      mode: "advantage",
      expiresAt: {
        kind: "concentration",
        combatantId: spellCasterId,
        durationTicks: duration.success,
      },
    },
  });
}

describe("every admitted initial spell-save procedure", () => {
  test.each(Object.entries(CASES))(
    "%s asks for Advantage only against its actual failed-save conditions",
    (procedure, { spell, level, avoids }) => {
      const session = spellBattle({
        preparedSpells: [spellRecord(spell)],
        spellSlots: [{ spellLevel: level, count: 1 }],
      });
      const caster = session.state.combatants.get(spellCasterId);
      if (caster?.origin.kind !== "character")
        throw new Error("Expected the admitted spell caster.");
      const binding = caster.origin.execution.procedureBindings.find(
        ({ procedure: bound }) =>
          bound.kind === "spellInvocation" &&
          bound.execution.procedure === procedure,
      );
      if (binding?.procedure.kind !== "spellInvocation")
        throw new Error(`Expected canonical ${spell}/${procedure} admission.`);
      const { execution } = binding.procedure;
      if (!("spellRuleFacts" in execution))
        throw new Error("Expected the admitted spell's casting facts.");
      const invocation = bindSelectedSpellInvocation(
        execution,
        binding.procedureRef,
      );
      if (!isSharedSaveInvocation(invocation))
        throw new Error("Expected a shared save procedure.");
      const expected: readonly Condition[] = avoids;
      for (const condition of CONDITIONS) {
        const state = withConditionSaveAdvantage(session.state, condition);
        const hole = spellSavingThrowOutcomeHole(
          state,
          spellCasterId,
          invocation,
          { metamagicSelections: NO_SAVE_METAMAGIC_SELECTIONS },
        );
        const projected =
          hole.targetRollModes.find(
            ({ targetId }) => targetId === spellTargetId,
          )?.rollMode ?? "normal";
        expect(projected, `${spell} avoiding ${condition}`).toBe(
          expected.includes(condition) ? "advantage" : "normal",
        );
      }
    },
  );

  // SRD spells.md:1068: only Grovel gives Prone, on the target's next turn.
  test.each(["approach", "drop", "flee", "grovel", "halt"] as const)(
    "Command %s follows the selected option's condition",
    (option) => {
      const base = spellBattle({
        preparedSpells: [spellRecord("command")],
        spellSlots: [{ spellLevel: 1, count: 1 }],
      });
      const session = battleRuntimeSessionForTest({
        ...base,
        state: withConditionSaveAdvantage(base.state, "prone"),
      });
      const act = spellAct({ session, spellId: "command", slotLevel: 1 });
      const target = requireHole(act.initialHoles, "spellTargetList");
      const choice = requireHole(
        act.initialHoles,
        "compelledBehaviorOptionChoice",
      );
      const result = resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          spellTargetListFill(target, spellCasterId, "command", [
            spellTargetId,
          ]),
          {
            kind: "compelledBehaviorOptionChoice",
            holeId: choice.holeId,
            value: option,
          },
        ],
      });
      const hole = requireResultHole(result, "savingThrowOutcome");
      expect(
        hole.targetRollModes.find(({ targetId }) => targetId === spellTargetId)
          ?.rollMode ?? "normal",
      ).toBe(option === "grovel" ? "advantage" : "normal");
    },
  );
});
