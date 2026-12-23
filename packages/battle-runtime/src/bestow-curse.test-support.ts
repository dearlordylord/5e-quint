import {
  combatantId,
  type BattleFill,
  type BattleProcedureExecutionRef,
  type BattleResolutionResult,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import { SpellCombiningKeySchema } from "./procedure-execution/spell-combining-key.ts";
import type { SpellCurse } from "./active-effect/types.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  abilityCheckRollModeContributions,
  abilityCheckRollModeFromContributions,
} from "./battle-reducer/ability-check-roll-mode-collector.ts";
import {
  AGAINST_NONMAGICAL_EFFECT,
  savingThrowContributions,
  savingThrowRollModeFromContributions,
} from "./battle-reducer/saving-throw-modifier-collector.ts";
import {
  battleStateWithAllocatedEffectForTest,
  requireResolved,
} from "./battle-runtime.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  requireHole,
  requireResultHole,
  weaponAttackRollHole,
  zeroAbilityWeaponAttack,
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
import type { Ability } from "@dnd/surface/surface/types";

export const bestowCurseUnitId = "bestow_curse";

export const wisdomCurse: SpellCurse = {
  kind: "abilityDisadvantage",
  ability: "wis",
};
export const attackCurse: SpellCurse = {
  kind: "attacksAgainstCasterDisadvantage",
};
export const dodgeCurse: SpellCurse = {
  kind: "turnStartDodge",
  save: {
    ability: "wis",
    dc: { kind: "caster_spell_save_dc" },
    failureForces: "dodge",
  },
};

export const damageCurse: SpellCurse = {
  kind: "extraDamageFromCaster",
  damage: { expr: { dice: 1, dieSize: 8 }, damageType: "necrotic" },
};

export const curseBystanderId = combatantId(
  "unit-profile-bestow-curse-bystander",
);

/** A battle between the caster and an armed target to curse. */
export function curseBattle(
  input: Partial<Parameters<typeof spellBattle>[0]> = {},
): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [spellRecord(bestowCurseUnitId)],
    spellSlots: ([3, 4, 5, 6, 7, 8, 9] as const).map((spellLevel) => ({
      spellLevel,
      count: 1,
    })),
    casterHp: 40,
    casterMaxHp: 40,
    targetHp: 40,
    targetMaxHp: 40,
    targetAttack: zeroAbilityWeaponAttack("weapon_longsword"),
    ...input,
  });
}

/** One casting, asked a step at a time. */
export function curseCasting(session: BattleRuntimeSession, slotLevel = 3) {
  const act = spellAct({ session, spellId: bestowCurseUnitId, slotLevel });
  const target = spellTargetFill(
    requireHole(act.initialHoles, "targetChoice"),
    bestowCurseUnitId,
    spellCasterId,
    spellTargetId,
  );
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [target, ...fills],
    });
  const saveHole = requireResultHole(resolve([]), "savingThrowOutcome");
  const save = (succeeded: boolean) =>
    savingThrowOutcomeFill(saveHole, [
      { targetId: spellTargetId, succeeded, withoutRoll: true },
    ]);
  const choiceHole = () =>
    requireResultHole(resolve([save(false)]), "spellCurseChoice");
  const choice = (
    value: SpellCurse,
  ): Extract<BattleFill, { readonly kind: "spellCurseChoice" }> => ({
    kind: "spellCurseChoice",
    holeId: choiceHole().holeId,
    value,
  });
  return { act, target, resolve, saveHole, save, choiceHole, choice };
}

/** Casts Bestow Curse on the target, which fails its save. */
export function curse(
  session: BattleRuntimeSession,
  value: SpellCurse,
  slotLevel = 3,
): BattleRuntimeSession {
  const casting = curseCasting(session, slotLevel);
  const { state } = requireResolved(
    casting.resolve([casting.save(false), casting.choice(value)]),
  );
  return battleRuntimeSessionForTest({ ...session, state });
}

/** The state with a caster's damage curse on a creature, not cast in battle. */
export function withDamageCurse(
  state: BattleState,
  curseOn: {
    readonly casterId: CombatantId;
    readonly targetId: CombatantId;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
  },
): BattleState {
  return battleStateWithAllocatedEffectForTest({
    state,
    ownerId: curseOn.targetId,
    effect: {
      kind: "spellCurse",
      sourceCombatantId: curseOn.casterId,
      sourceProcedureRef: curseOn.sourceProcedureRef,
      spellCombiningKey: SpellCombiningKeySchema.make(bestowCurseUnitId),
      curse: damageCurse,
      expiresAt: { kind: "untilDispelled" },
    },
  });
}

/** The same battle with the caster's turn resources back. */
export function withFreshTurn(
  session: BattleRuntimeSession,
): BattleRuntimeSession {
  return battleRuntimeSessionForTest({
    ...session,
    state: {
      ...session.state,
      currentTurnResources: curseBattle().state.currentTurnResources,
    },
  });
}

export function targetCurses(state: BattleState) {
  return requireCombatant(state, spellTargetId).activeEffects.filter(
    (effect) => effect.kind === "spellCurse",
  );
}

export function targetSaveRollMode(state: BattleState, ability: Ability) {
  return savingThrowRollModeFromContributions(
    savingThrowContributions(state, requireCombatant(state, spellTargetId), {
      ability,
      against: AGAINST_NONMAGICAL_EFFECT,
    }),
  );
}

export function targetCheckRollMode(state: BattleState, ability: Ability) {
  return abilityCheckRollModeFromContributions(
    abilityCheckRollModeContributions(state, spellTargetId, { ability }),
  );
}

/** The roll mode of the target's Longsword attack on its own turn. */
export function cursedTargetAttackRollMode(
  session: BattleRuntimeSession,
  turn: BattleState,
  targetId: CombatantId,
) {
  return weaponAttackRollHole({
    session: battleRuntimeSessionForTest({ ...session, state: turn }),
    attackName: "Longsword",
    actorId: spellTargetId,
    targetId,
  }).rollMode;
}

/** Ends the caster's turn, which starts the target's. */
export function startTargetTurn(
  state: BattleState,
  fills: readonly BattleFill[] = [],
): BattleResolutionResult {
  return endTurn({ state, actorId: spellCasterId, fills });
}

/** Starts the target's turn, with this result on its save against the curse. */
export function startCursedTurn(
  state: BattleState,
  succeeded: boolean,
): BattleState {
  const save = requireResultHole(startTargetTurn(state), "savingThrowOutcome");
  return requireResolved(
    startTargetTurn(state, [
      savingThrowOutcomeFill(save, [
        { targetId: spellTargetId, succeeded, withoutRoll: true },
      ]),
    ]),
  ).state;
}
