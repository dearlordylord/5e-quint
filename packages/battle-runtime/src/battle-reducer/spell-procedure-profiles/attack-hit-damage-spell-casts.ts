// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-after-hit-damage spell.invocation-after-hit-timed-damage-save spell.invocation-after-hit-damage-illumination
//
// The castings of the spells whose damage joins a weapon attack's (Divine
// Smite, Searing Smite, Shining Smite) at the hit that took them: their
// spends, their effects on the target and the damage they add. This is the
// execution half of their profiles, kept apart from the profiles' admission
// of authored Surface mechanics so the attack that casts them reaches only
// execution code.
import { currentTurnAnchor } from "../spell-casting-turn.ts";
import { spendActivationResource } from "@dnd/shared-algebras/action-economy-algebra";
import { Match, Result } from "effect";
import type {
  AttackSpellDamageAddition,
  BattleCreatureState,
  BattleExecutableSpellInvocation,
  BattleResolutionResult,
  BattleState,
} from "../../battle-state-execution.ts";
import type { CombatantId } from "../../identity.ts";
import type { SpellAccessInvocationResource } from "../../procedure-execution/spell-invocation-vocabulary.ts";
import type { BattleTurnAnchor } from "../../active-effect/types.ts";
import { replaceTargetActiveEffect } from "../active-effect-replacement.ts";
import { castAfterHitSlotSpell } from "../after-hit-spell-resolution.ts";
import { battleCreatureType } from "../domain-helpers.ts";
import { invalidResult, resolvedResult } from "../result-helpers.ts";
import {
  spendSpellAccessResource,
  spendSpellCastResources,
  type SpellCastResourceSpendResult,
} from "../spells-resolve-resources.ts";

type AfterHitDamageExecution = Extract<
  BattleExecutableSpellInvocation,
  { readonly procedure: "afterHitDamage" }
>;
type AfterHitTimedDamageAndSaveExecution = Extract<
  BattleExecutableSpellInvocation,
  { readonly procedure: "afterHitTimedDamageAndSave" }
>;
type AfterHitDamageAndIlluminationExecution = Extract<
  BattleExecutableSpellInvocation,
  { readonly procedure: "afterHitDamageAndIllumination" }
>;

/** The casting at the hit: the battle, its caster and the creature hit. */
type AttackHitDamageSpellCastInput<Invocation> = {
  readonly input: {
    readonly state: BattleState;
    readonly casterId: CombatantId;
    readonly target: BattleCreatureState;
  };
  readonly invocation: Invocation;
};

/**
 * Divine Smite cast at the hit whose order took it, once the Reaction window
 * on its casting closed without countering it: its Bonus Action and spell slot
 * (or free cast) are spent. The damage it adds to the attack is
 * {@link afterHitDamageSpellDamage}, which the hit's damage roll takes.
 */
export function resolveAfterHitDamage(
  input: AttackHitDamageSpellCastInput<AfterHitDamageExecution>,
): BattleResolutionResult {
  const { state, casterId } = input.input;
  const resourced = Match.value(input.invocation.resource).pipe(
    Match.whenOr(
      { tag: "spellAccessFreeCast" },
      { tag: "heldItemCharges" },
      (resource) =>
        spendAfterHitDamageAccessResource(
          state,
          casterId,
          resource,
          input.invocation,
        ),
    ),
    Match.when({ tag: "spellSlot" }, () =>
      spendAfterHitSpellCastResources(state, casterId, input.invocation),
    ),
    Match.when({ tag: "statBlockAtWill" }, () =>
      spendAfterHitSpellCastResources(state, casterId, input.invocation),
    ),
    Match.when({ tag: "statBlockLimited" }, () =>
      spendAfterHitSpellCastResources(state, casterId, input.invocation),
    ),
    Match.exhaustive,
  );
  return resourced.tag === "invalid"
    ? resourced
    : resolvedResult(resourced.state);
}

function spendAfterHitSpellCastResources(
  state: BattleState,
  casterId: CombatantId,
  invocation: AfterHitDamageExecution,
): SpellCastResourceSpendResult {
  return spendSpellCastResources({
    state,
    actorId: casterId,
    invocation,
    errorState: state,
  });
}

/** Who cast a spell at the hit, on which turn. */
export type AttackHitDamageSpellCasting = {
  readonly casterId: CombatantId;
  readonly castOn: BattleTurnAnchor;
};

/**
 * The damage Divine Smite adds to the attack whose hit cast it ("The target
 * takes an extra 2d8 Radiant damage from the attack. The damage increases by
 * 1d8 if the target is a Fiend or an Undead").
 */
export function afterHitDamageSpellDamage(
  invocation: AfterHitDamageExecution,
  casting: AttackHitDamageSpellCasting,
  target: BattleCreatureState,
): AttackSpellDamageAddition {
  const targetCreatureType = battleCreatureType(target);
  const conditionalBonusApplies =
    targetCreatureType !== null &&
    invocation.conditionalBonusDamage.targetCreatureTypes.includes(
      targetCreatureType,
    );
  return {
    kind: "attackSpellDamageAddition",
    sourceProcedure: "afterHitDamage",
    sourceProcedureRef: invocation.sourceProcedureRef,
    sourceCombatantId: casting.casterId,
    castOn: casting.castOn,
    damage: {
      expr: {
        ...invocation.damage.expr,
        dice:
          invocation.damage.expr.dice +
          (conditionalBonusApplies
            ? invocation.conditionalBonusDamage.expr.dice
            : 0),
      },
      damageType: invocation.damage.damageType,
    },
  };
}

function spendAfterHitDamageAccessResource(
  state: BattleState,
  casterId: CombatantId,
  resource: SpellAccessInvocationResource,
  invocation: AfterHitDamageExecution,
): SpellCastResourceSpendResult {
  const spentBonusAction = spendActivationResource(state.currentTurnResources, {
    kind: "bonusAction",
  });
  if (Result.isFailure(spentBonusAction)) {
    return invalidResult(
      state,
      "staleSubject",
      "Bonus Action spell is no longer available for the current actor.",
    );
  }
  return spendSpellAccessResource(
    {
      ...state,
      currentTurnResources: spentBonusAction.success,
    },
    casterId,
    resource,
    invocation,
    state,
  );
}

function applyAfterHitTimedDamageAndSaveSpellEffect(
  state: BattleState,
  targetId: CombatantId,
  invocation: AfterHitTimedDamageAndSaveExecution,
): BattleState {
  return replaceTargetActiveEffect(
    state,
    targetId,
    (effect) =>
      effect.kind === "spellTurnStartDamageAndSave" &&
      effect.sourceProcedureRef === invocation.sourceProcedureRef &&
      effect.sourceCombatantId === invocation.activeEffect.sourceCombatantId,
    {
      ...invocation.activeEffect,
      sourceProcedureRef: invocation.sourceProcedureRef,
      castOn: currentTurnAnchor(state),
    },
  );
}

/**
 * Searing Smite cast at the hit whose order took it, once the Reaction window
 * on its casting closed without countering it: its Bonus Action and spell slot
 * are spent and its effect on the target applies. The damage it adds to the
 * attack is {@link afterHitTimedDamageAndSaveSpellDamage}.
 */
export function resolveAfterHitTimedDamageAndSave(
  input: AttackHitDamageSpellCastInput<AfterHitTimedDamageAndSaveExecution>,
): BattleResolutionResult {
  return castAfterHitSlotSpell({
    state: input.input.state,
    casterId: input.input.casterId,
    invocation: input.invocation,
    applyEffect: (state) =>
      applyAfterHitTimedDamageAndSaveSpellEffect(
        state,
        input.input.target.combatantId,
        input.invocation,
      ),
  });
}

/** The damage Searing Smite adds to the attack whose hit cast it ("As you hit the target, it takes an extra 1d6 Fire damage from the attack"). */
export function afterHitTimedDamageAndSaveSpellDamage(
  invocation: AfterHitTimedDamageAndSaveExecution,
  casting: AttackHitDamageSpellCasting,
): AttackSpellDamageAddition {
  return {
    kind: "attackSpellDamageAddition",
    sourceProcedure: "afterHitTimedDamageAndSave",
    sourceProcedureRef: invocation.sourceProcedureRef,
    sourceCombatantId: casting.casterId,
    castOn: casting.castOn,
    damage: {
      expr: invocation.immediateDamage.expr,
      damageType: invocation.immediateDamage.damageType,
    },
  };
}

function applyAfterHitDamageAndIlluminationSpellEffect(
  state: BattleState,
  targetId: CombatantId,
  invocation: AfterHitDamageAndIlluminationExecution,
): BattleState {
  return replaceTargetActiveEffect(
    state,
    targetId,
    (effect) =>
      effect.kind === "afterHitDamageAndIllumination" &&
      effect.sourceProcedureRef === invocation.sourceProcedureRef &&
      effect.sourceCombatantId === invocation.activeEffect.sourceCombatantId,
    {
      ...invocation.activeEffect,
      sourceProcedureRef: invocation.sourceProcedureRef,
    },
  );
}

/**
 * Shining Smite cast at the hit whose order took it, once the Reaction window
 * on its casting closed without countering it: its Bonus Action and spell slot
 * are spent and its effect on the target applies. The damage it adds to the
 * attack is {@link afterHitDamageAndIlluminationSpellDamage}.
 */
export function resolveAfterHitDamageAndIllumination(
  input: AttackHitDamageSpellCastInput<AfterHitDamageAndIlluminationExecution>,
): BattleResolutionResult {
  return castAfterHitSlotSpell({
    state: input.input.state,
    casterId: input.input.casterId,
    invocation: input.invocation,
    applyEffect: (state) =>
      applyAfterHitDamageAndIlluminationSpellEffect(
        state,
        input.input.target.combatantId,
        input.invocation,
      ),
  });
}

/** The damage Shining Smite adds to the attack whose hit cast it ("The target hit by the strike takes an extra 2d6 Radiant damage from the attack"). */
export function afterHitDamageAndIlluminationSpellDamage(
  invocation: AfterHitDamageAndIlluminationExecution,
  casting: AttackHitDamageSpellCasting,
): AttackSpellDamageAddition {
  return {
    kind: "attackSpellDamageAddition",
    sourceProcedure: "afterHitDamageAndIllumination",
    sourceProcedureRef: invocation.sourceProcedureRef,
    sourceCombatantId: casting.casterId,
    castOn: casting.castOn,
    damage: {
      expr: invocation.damage.expr,
      damageType: invocation.damage.damageType,
    },
  };
}
