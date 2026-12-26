import { finiteConcentrationForTest } from "./finite-concentration.test-support.ts";
import type { BattleFill, BattleState, CombatantId } from "./index.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { deathSavingThrowHole } from "./battle-reducer/damage-apply.ts";
import {
  AGAINST_NONMAGICAL_EFFECT,
  savingThrowContributions,
  savingThrowRollModeFromContributions,
} from "./battle-reducer/saving-throw-modifier-collector.ts";
import {
  battleEffectExecutionRefForTest,
  battleProcedureExecutionRefForTest,
  requireResolved,
} from "./battle-runtime.test-support.ts";
import { spellCasterId } from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  spellAct,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  combatantId,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

export const beaconOfHopeUnitId = "beacon_of_hope";
export const beaconAllyId = combatantId("unit-profile-beacon-of-hope-ally");
const massHealingWordUnitId = "mass_healing_word";

export function beaconBattle(
  input: Partial<Parameters<typeof spellBattle>[0]> = {},
): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [
      spellRecord(beaconOfHopeUnitId),
      spellRecord(massHealingWordUnitId),
    ],
    spellSlots: [
      { spellLevel: 3, count: 3 },
      { spellLevel: 4, count: 1 },
    ],
    casterHp: 1,
    casterMaxHp: 40,
    targetHp: 1,
    targetMaxHp: 40,
    extraTargetIds: [beaconAllyId],
    extraTargetHp: 1,
    extraTargetMaxHp: 40,
    ...input,
  });
}

export function saveRollMode(
  state: BattleState,
  id: CombatantId,
  ability: "wis" | "con" | "cha",
) {
  return savingThrowRollModeFromContributions(
    savingThrowContributions(state, requireCombatant(state, id), {
      ability,
      against: AGAINST_NONMAGICAL_EFFECT,
    }),
  );
}

export function deathSaveRollMode(state: BattleState, id: CombatantId) {
  return deathSavingThrowHole(state, requireCombatant(state, id)).rollMode;
}

/** Casts Mass Healing Word, 2d4 + 3. */
export function healWithMassHealingWord(
  { state, ...session }: BattleRuntimeSession,
  targetIds: readonly CombatantId[],
  rolls: readonly [number, number],
): BattleState {
  const act = bonusSpellAct({
    session: battleRuntimeSessionForTest({ ...session, state }),
    spellId: massHealingWordUnitId,
  });
  const targets = spellTargetListFill(
    requireHole(act.initialHoles, "spellTargetList"),
    spellCasterId,
    massHealingWordUnitId,
    targetIds,
  );
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject: act.subject, fills });
  const roll = requireResultHole(resolve([targets]), "rolledDice");
  return requireResolved(
    resolve([targets, damageRollFillWithGroups(roll, [rolls])]),
  ).state;
}

/** The same battle on the caster's next turn, with the Slots spent so far. */
export function withFreshTurn(
  session: BattleRuntimeSession,
): BattleRuntimeSession {
  return battleRuntimeSessionForTest({
    ...session,
    state: {
      ...session.state,
      currentTurnResources: beaconBattle().state.currentTurnResources,
    },
  });
}

export function castBeaconOfHope(
  session: BattleRuntimeSession,
  targetIds: readonly CombatantId[],
  slotLevel = 3,
): BattleRuntimeSession {
  const act = spellAct({
    session,
    spellId: beaconOfHopeUnitId,
    slotLevel,
  });
  const targets = requireHole(act.initialHoles, "spellTargetList");
  const { state } = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        spellTargetListFill(
          targets,
          spellCasterId,
          beaconOfHopeUnitId,
          targetIds,
        ),
      ],
    }),
  );
  return battleRuntimeSessionForTest({ ...session, state });
}

/** Maximizes a creature's healing in a battle where nobody can cast the spell. */
export function withMaximizedHealing(
  state: BattleState,
  creatureId: CombatantId,
): BattleState {
  const creature = requireCombatant(state, creatureId);
  return {
    ...state,
    combatants: new Map(state.combatants).set(creatureId, {
      ...creature,
      activeEffects: [
        ...creature.activeEffects,
        {
          kind: "hitPointRegainMaximized",
          effectRef: battleEffectExecutionRefForTest("maximized-healing"),
          sourceProcedureRef: battleProcedureExecutionRefForTest(
            "maximized-healing-source",
          ),
          sourceCombatantId: creatureId,
          expiresAt: finiteConcentrationForTest(creatureId, {
            unit: "minute",
            amount: 1,
          }),
        },
      ],
    }),
  };
}
