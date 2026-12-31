// SRD 5.2.1 spells.md:3861, Mind Spike: "Duration: Concentration, up to 1
// hour"; Phantasmal Killer too lasts with Concentration. rules-glossary.md:1208,
// Ready: "holding on to the spell's magic requires Concentration". Once
// released, the spell's own Concentration takes over, as on the caster's turn.
import { describe, expect, test } from "vitest";
import {
  interruptDecisionFill,
  requireResolved,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import type { BattleFill } from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { breakBattleConcentration } from "./battle-reducer/damage-apply.ts";
import { battleTable } from "./battle-table.test-support.ts";
import { damageSourceFactsAsAsked } from "./damage-source-facts.test-support.ts";
import {
  hellishRebukeUnitId,
  mindSpikeDurationTicks,
  mindSpikeUnitId,
  phantasmalKillerUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  endTurn,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

type ReadiedSpell = {
  readonly spellId: string;
  readonly level: 2 | 4;
  readonly dice: readonly number[];
};

const MIND_SPIKE: ReadiedSpell = {
  spellId: mindSpikeUnitId,
  level: 2,
  dice: [4, 4, 4],
};
const PHANTASMAL_KILLER: ReadiedSpell = {
  spellId: phantasmalKillerUnitId,
  level: 4,
  dice: [3, 3, 3, 3],
};

/** The spell readied by the caster, released on the target's turn. */
function releasedSpell(
  succeeded: boolean,
  { spellId, level, dice }: ReadiedSpell = MIND_SPIKE,
  { targetRebukes = false } = {},
) {
  const session = spellBattle({
    preparedSpells: [spellRecord(spellId)],
    spellSlots: [{ spellLevel: level, count: 1 }],
    targetHp: 30,
    targetMaxHp: 30,
    ...(targetRebukes
      ? {
          targetSpellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord(hellishRebukeUnitId)],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }
      : {}),
  });
  const { subject } = spellAct({ session, spellId, slotLevel: level });
  const held = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: { ...subject, mode: { tag: "ready", trigger: "attackHit" } },
      fills: [],
    }),
  ).state;
  const state = requireResolved(
    endTurn({ state: held, actorId: spellCasterId }),
  ).state;
  const release: BattleSubject = {
    tag: "runtimeCommand",
    actorId: spellTargetId,
    command: "releaseReadiedSpell",
    readiedSpellCasterId: spellCasterId,
    procedureRef: subject.procedureRef,
  };
  const resolve = (...fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject: release, fills: [...fills] });
  const targetChoice = requireResultHole(resolve(), "targetChoice");
  const chosen = spellTargetFill(
    targetChoice,
    spellId,
    spellCasterId,
    spellTargetId,
  );
  const target: BattleFill = targetRebukes
    ? {
        ...chosen,
        spatialFacts: [
          ...(chosen.spatialFacts ?? []),
          ...damageSourceFactsAsAsked(targetChoice, {
            nearSourceId: spellCasterId,
            reactorIds: [spellTargetId],
            reactorSeesSource: true,
          }),
        ],
      }
    : chosen;
  const save = savingThrowOutcomeFill(
    requireResultHole(resolve(target), "savingThrowOutcome"),
    [{ targetId: spellTargetId, succeeded, withoutRoll: true as const }],
  );
  const damage = damageRollFillWithGroups(
    requireResultHole(resolve(target, save), "rolledDice"),
    [dice],
  );
  return {
    held,
    procedureRef: subject.procedureRef,
    resolve: (...fills: readonly BattleFill[]) =>
      resolve(target, save, damage, ...fills),
    /** Plays the release one transaction at a time, as a host does. */
    played: () => {
      const table = battleTable(
        battleRuntimeSessionForTest({ ...session, state }),
      );
      return { table, frontier: table.answer(release, target, save, damage) };
    },
  };
}

describe("a released readied spell that lasts with Concentration", () => {
  test("Mind Spike is held with Concentration before its release", () => {
    const { held, procedureRef } = releasedSpell(false);
    expect(requireCombatant(held, spellCasterId).concentration).toEqual({
      sourceProcedureRef: procedureRef,
      effectKind: "readiedSpell",
    });
  });

  test("Mind Spike's failed save makes its caster concentrate on it for up to 1 hour", () => {
    const { procedureRef, resolve } = releasedSpell(false);
    const released = requireResolved(resolve()).state;
    const caster = requireCombatant(released, spellCasterId);
    expect(Number(requireCombatant(released, spellTargetId).hp)).toBe(18);
    expect(released.readiedSpells.has(spellCasterId)).toBe(false);
    expect(caster.concentration).toEqual({
      sourceProcedureRef: procedureRef,
      effectKind: "spellEffect",
    });
    expect(caster.activeEffects).toEqual([
      expect.objectContaining({
        kind: "spellConcentrationDuration",
        sourceCombatantId: spellCasterId,
        sourceProcedureRef: procedureRef,
        expiresAt: {
          kind: "concentration",
          combatantId: spellCasterId,
          durationTicks: mindSpikeDurationTicks,
        },
      }),
    ]);
  });

  test("Mind Spike's successful save, as on the caster's turn, leaves no Concentration", () => {
    const { resolve } = releasedSpell(true);
    const released = requireResolved(resolve()).state;
    const caster = requireCombatant(released, spellCasterId);
    expect(Number(requireCombatant(released, spellTargetId).hp)).toBe(24);
    expect(caster.concentration).toBeNull();
    expect(caster.activeEffects).toEqual([]);
  });

  test("Phantasmal Killer's failed save makes its caster concentrate on it", () => {
    const { procedureRef, resolve } = releasedSpell(false, PHANTASMAL_KILLER);
    const released = requireResolved(resolve()).state;
    expect(Number(requireCombatant(released, spellTargetId).hp)).toBe(18);
    expect(requireCombatant(released, spellCasterId).concentration).toEqual({
      sourceProcedureRef: procedureRef,
      effectKind: "spellEffect",
    });
    expect(requireCombatant(released, spellTargetId).activeEffects).toEqual([
      expect.objectContaining({
        sourceCombatantId: spellCasterId,
        sourceProcedureRef: procedureRef,
        expiresAt: expect.objectContaining({
          kind: "concentration",
          combatantId: spellCasterId,
        }),
      }),
    ]);
  });

  test("Phantasmal Killer's successful save leaves no Concentration", () => {
    const { resolve } = releasedSpell(true, PHANTASMAL_KILLER);
    const released = requireResolved(resolve()).state;
    expect(Number(requireCombatant(released, spellTargetId).hp)).toBe(24);
    expect(requireCombatant(released, spellCasterId).concentration).toBeNull();
    expect(requireCombatant(released, spellTargetId).activeEffects).toEqual([]);
  });

  test("Mind Spike's Concentration lasts through the target's Hellish Rebuke window after its damage", () => {
    const { played, procedureRef } = releasedSpell(false, MIND_SPIKE, {
      targetRebukes: true,
    });
    const { table, frontier } = played();
    if (frontier.kind !== "interruptDecision") {
      throw new Error(`Expected the Rebuke window: ${frontier.kind}`);
    }
    expect(frontier.trigger).toBe("afterDamage");
    const concentration = {
      sourceProcedureRef: procedureRef,
      effectKind: "spellEffect",
    };
    expect(table.state().readiedSpells.has(spellCasterId)).toBe(false);
    expect(
      requireCombatant(table.state(), spellCasterId).concentration,
    ).toEqual(concentration);
    table.finishDecision(
      interruptDecisionFill(frontier.decisionHole, {
        kind: "decline",
        responderId: spellTargetId,
      }),
    );
    expect(
      requireCombatant(table.state(), spellCasterId).concentration,
    ).toEqual(concentration);
  });

  test.each([
    { spell: MIND_SPIKE, owner: spellCasterId },
    { spell: PHANTASMAL_KILLER, owner: spellTargetId },
  ])(
    "$spell.spellId ends with the Concentration that its release started",
    ({ spell, owner }) => {
      const { resolve } = releasedSpell(false, spell);
      const released = requireResolved(resolve()).state;
      expect(requireCombatant(released, owner).activeEffects).toHaveLength(1);
      const broken = breakBattleConcentration(released, spellCasterId);
      expect(requireCombatant(broken, spellCasterId).concentration).toBeNull();
      expect(requireCombatant(broken, owner).activeEffects).toEqual([]);
    },
  );
});
