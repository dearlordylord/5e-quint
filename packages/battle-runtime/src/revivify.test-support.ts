import type {
  BattleFill,
  BattleHole,
  BattleRuntimeSession,
  BattleState,
  CombatantId,
} from "./index.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { battleStateWithRecordedDeaths } from "./battle-reducer/creature-death.ts";
import { zeroHpLifecycleIsTerminal } from "./battle-reducer/creature-state-leaves.ts";
import type {
  BattleCreatureState,
  BattleSpiritDecision,
} from "./battle-state-execution.ts";
import {
  applyIsolatedHpDamageForTest,
  battleProcedureExecutionRefForSpellHoleForTest,
  requireResolved,
} from "./battle-runtime.test-support.ts";
import { spellCasterId } from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  requireHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  maybeSpellAct,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  combatantId,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

export const revivifyUnitId = "revivify";
export const revivifyAllyId = combatantId("unit-profile-revivify-ally");

/** The caster first, then the target, then the ally. */
export function revivifyBattle(
  input: Partial<Parameters<typeof spellBattle>[0]> = {},
): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [spellRecord(revivifyUnitId)],
    spellSlots: [
      { spellLevel: 3, count: 2 },
      { spellLevel: 4, count: 1 },
    ],
    extraTargetIds: [revivifyAllyId],
    ...input,
  });
}

export function withState(
  session: BattleRuntimeSession,
  state: BattleState,
): BattleRuntimeSession {
  return battleRuntimeSessionForTest({ ...session, state });
}

export function withCreature(
  session: BattleRuntimeSession,
  creatureId: CombatantId,
  change: (creature: BattleCreatureState) => BattleCreatureState,
): BattleRuntimeSession {
  const { state } = session;
  return withState(session, {
    ...state,
    combatants: new Map(state.combatants).set(
      creatureId,
      change(requireCombatant(state, creatureId)),
    ),
  });
}

/** The creature killed outright by damage on the current turn. */
export function withKilledCreature(
  session: BattleRuntimeSession,
  creatureId: CombatantId,
): BattleRuntimeSession {
  const creature = requireCombatant(session.state, creatureId);
  const dead = applyIsolatedHpDamageForTest(
    creature,
    Number(creature.hp) + Number(creature.maxHp),
    { deathFailuresAtZeroHp: 1 },
  );
  if (!zeroHpLifecycleIsTerminal(dead))
    throw new Error("Expected the damage to kill the creature.");
  return withState(
    session,
    battleStateWithRecordedDeaths(
      withCreature(session, creatureId, () => dead).state,
    ),
  );
}

/** Whom the spell can target: nobody when it isn't offered at all. */
export function revivableCreatures(
  session: BattleRuntimeSession,
): readonly CombatantId[] {
  const act = maybeSpellAct({ session, spellId: revivifyUnitId });
  return act === undefined
    ? []
    : requireHole(act.initialHoles, "targetChoice").choices;
}

export function revivifyTargetFill(
  hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
  targetId: CombatantId,
  decision: BattleSpiritDecision,
  casterId: CombatantId = spellCasterId,
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  const fill = spellTargetFill(hole, revivifyUnitId, casterId, targetId);
  return {
    ...fill,
    spatialFacts: [
      ...(fill.spatialFacts ?? []),
      {
        kind: "spellTargetSpiritDecision",
        casterId,
        targetId,
        sourceProcedureRef:
          battleProcedureExecutionRefForSpellHoleForTest(hole),
        decision,
      },
    ],
  };
}

export function castRevivify(
  session: BattleRuntimeSession,
  targetId: CombatantId,
  {
    decision = "returns",
    slotLevel = 3,
  }: {
    readonly decision?: BattleSpiritDecision;
    readonly slotLevel?: number;
  } = {},
): BattleRuntimeSession {
  const act = spellAct({ session, spellId: revivifyUnitId, slotLevel });
  const hole = requireHole(act.initialHoles, "targetChoice");
  const { state } = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [revivifyTargetFill(hole, targetId, decision)],
    }),
  );
  return withState(session, state);
}
