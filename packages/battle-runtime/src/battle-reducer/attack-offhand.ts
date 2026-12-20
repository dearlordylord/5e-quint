// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.WEAPON_MASTERY_NICK
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.weapon-mastery-nick
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
// Bonus Action attacks: the Light property attack and the Martial Arts Bonus
// Unarmed Strike, admitted here and resolved by the attack procedure.
import * as Result from "effect/Result";
import { spendActivationResource } from "@dnd/shared-algebras/action-economy-algebra";

import {
  boundAttackExecutionSelectionMatchesOption,
  type BoundSupportedAttackActionOption,
  type CharacterAttackExecutionSelection,
  type SupportedAttackActionOption,
} from "../battle-action-options.ts";
import { spendAmmunitionForAcceptedAttack } from "../battle-ammunition.ts";
import type {
  AttackActionOffHandAttackBattleResolutionInput,
  BattleResolutionResult,
  BattleState,
  BattleTurnResources,
  MartialArtsBonusUnarmedStrikeBattleResolutionInput,
  OffHandAttackBattleResolutionInput,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import {
  martialArtsBonusUnarmedStrikeActionOptionForActor,
  offHandAttackActionOptionsForActor,
  offHandAttackNickProcedureRef,
  offHandAttackPrerequisiteMet,
} from "./attack-damage-apply.ts";
import { resolveSelectedAttackProcedure } from "./attack-main.ts";
import { clearPendingAttackRollMissToHitReplacementSelection } from "./statblock-attacks.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { normalizeBattleGrapples } from "./creature-state-leaves.ts";
import { invalidResult } from "./result-helpers.ts";

export function resolveOffHandAttack(
  input: OffHandAttackBattleResolutionInput,
): BattleResolutionResult {
  return resolveBonusActionAttack(input, {
    unavailableMessage:
      "Light Property Bonus Action Attack requires a prior Attack action attack with a different Light weapon.",
    attackForInput: (state, actorId, selection) =>
      offHandAttackActionOptionsForActor(state, actorId).find((attack) =>
        boundAttackExecutionSelectionMatchesOption(selection, attack),
      ),
    prerequisiteMet: (state, actorId, attack) =>
      attack.kind === "weapon" &&
      offHandAttackPrerequisiteMet(state, actorId, attack),
    spendsOffHandExtraAttack: true,
  });
}

/**
 * Nick (SRD 5.2.1 equipment.md): the Light property's extra attack made as
 * part of the Attack action instead of as a Bonus Action. It keeps the Bonus
 * Action, and it is the turn's one Light extra attack, so neither route offers
 * another after it.
 */
export function resolveAttackActionOffHandAttack(
  input: AttackActionOffHandAttackBattleResolutionInput,
): BattleResolutionResult {
  const actorId = input.subject.actorId;
  const attack = offHandAttackActionOptionsForActor(input.state, actorId).find(
    (option) =>
      boundAttackExecutionSelectionMatchesOption(input.subject, option),
  );
  if (
    attack === undefined ||
    attack.kind !== "weapon" ||
    !offHandAttackPrerequisiteMet(input.state, actorId, attack) ||
    offHandAttackNickProcedureRef(input.state, actorId, attack) === undefined
  ) {
    return invalidResult(
      input.state,
      "unsupportedActOption",
      "Nick's extra attack is not available: it needs an off-hand weapon whose mastery is Nick, an earlier Attack action attack with a different weapon, and no off-hand extra attack yet this turn.",
    );
  }
  return resolveSelectedAttackProcedure(input, attack, spendNickExtraAttack);
}

/**
 * Nick's extra attack costs no Bonus Action: it spends the turn's one Light
 * extra attack, and its ammunition once the attack is made.
 */
function spendNickExtraAttack(
  state: BattleState,
  actorId: CombatantId,
  attack: BoundSupportedAttackActionOption,
  timing: AttackSpendTiming,
): Extract<BattleResolutionResult, { readonly tag: "resolved" | "invalid" }> {
  return attackSpendSettled(
    state,
    actorId,
    attack,
    timing,
    offHandExtraAttackSpent(state.currentTurnResources),
  );
}

type AttackSpendTiming = {
  readonly kind: "acceptedAttack" | "attackPreventedBeforeRoll";
};

/**
 * An extra attack's spend once its turn resources are paid: like every
 * attack's spend, it ends the attack's pending miss-to-hit replacement
 * selection, and it spends the ammunition once the attack is made.
 */
function attackSpendSettled(
  state: BattleState,
  actorId: CombatantId,
  attack: BoundSupportedAttackActionOption,
  timing: AttackSpendTiming,
  resources: BattleTurnResources,
): Extract<BattleResolutionResult, { readonly tag: "resolved" }> {
  const spentState = {
    ...state,
    currentTurnResources: clearPendingAttackRollMissToHitReplacementSelection(
      resources,
      actorId,
    ),
  };
  const nextState =
    timing.kind === "acceptedAttack"
      ? spendAmmunitionForAcceptedAttack({ state: spentState, actorId, attack })
      : spentState;
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

/** The turn resources once the turn's one Light extra attack is made. */
function offHandExtraAttackSpent(
  resources: BattleTurnResources,
): BattleTurnResources {
  const prior = resources.lightWeaponAttackMade;
  return prior === undefined
    ? resources
    : {
        ...resources,
        lightWeaponAttackMade: { ...prior, extraAttackMade: true },
      };
}

export function resolveMartialArtsBonusUnarmedStrike(
  input: MartialArtsBonusUnarmedStrikeBattleResolutionInput,
): BattleResolutionResult {
  return resolveBonusActionAttack(input, {
    unavailableMessage:
      "Martial Arts Bonus Unarmed Strike requires Martial Arts support and an unarmored, unshielded Monk loadout.",
    attackForInput: (state, actorId, selection) => {
      const attack = martialArtsBonusUnarmedStrikeActionOptionForActor(
        state,
        actorId,
      );
      return attack !== undefined &&
        boundAttackExecutionSelectionMatchesOption(selection, attack)
        ? attack
        : undefined;
    },
    prerequisiteMet: () => true,
    spendsOffHandExtraAttack: false,
  });
}

type BonusActionAttackBattleResolutionInput =
  | OffHandAttackBattleResolutionInput
  | MartialArtsBonusUnarmedStrikeBattleResolutionInput;

type BonusActionAttackConfig = {
  readonly unavailableMessage: string;
  readonly attackForInput: (
    state: BattleState,
    actorId: CombatantId,
    selection: CharacterAttackExecutionSelection,
  ) => BoundSupportedAttackActionOption | undefined;
  readonly prerequisiteMet: (
    state: BattleState,
    actorId: CombatantId,
    attack: SupportedAttackActionOption,
  ) => boolean;
  /**
   * Whether the attack is the Light property's extra attack, the turn's one,
   * which the Martial Arts Bonus Unarmed Strike is not.
   */
  readonly spendsOffHandExtraAttack: boolean;
};

/**
 * A Bonus Action attack is an attack like any other once its Bonus Action is
 * admitted: it runs the attack procedure, with its Outcome Points and their
 * triggered uses, and spends the Bonus Action in place of the Attack action.
 */
function resolveBonusActionAttack(
  input: BonusActionAttackBattleResolutionInput,
  config: BonusActionAttackConfig,
): BattleResolutionResult {
  const attack = config.attackForInput(
    input.state,
    input.subject.actorId,
    input.subject,
  );
  if (
    attack === undefined ||
    !config.prerequisiteMet(input.state, input.subject.actorId, attack)
  ) {
    return invalidResult(
      input.state,
      "unsupportedActOption",
      config.unavailableMessage,
    );
  }
  /* v8 ignore start -- @preserve -- The admitted dispatcher rejects a stale Bonus Action subject before routing here; only a direct resolver call can reach this duplicate guard. */
  if (!bonusActionCanBeSpent(input.state)) {
    return staleBonusActionResult(input.state);
  }
  /* v8 ignore stop -- @preserve */
  return resolveSelectedAttackProcedure(
    input,
    attack,
    (state, actorId, selected, timing) =>
      spendBonusActionAttack(
        state,
        actorId,
        selected,
        timing,
        config.spendsOffHandExtraAttack,
      ),
  );
}

/**
 * The Bonus Action attack's cost: the Bonus Action, and for the Light
 * property's extra attack the turn's one Light extra attack.
 */
function spendBonusActionAttack(
  state: BattleState,
  actorId: CombatantId,
  attack: BoundSupportedAttackActionOption,
  timing: AttackSpendTiming,
  spendsOffHandExtraAttack: boolean,
): Extract<BattleResolutionResult, { readonly tag: "resolved" | "invalid" }> {
  const spent = spendOffHandBonusAction(state);
  if (spent.tag === "invalid") return spent;
  const resources = spent.state.currentTurnResources;
  return attackSpendSettled(
    spent.state,
    actorId,
    attack,
    timing,
    spendsOffHandExtraAttack ? offHandExtraAttackSpent(resources) : resources,
  );
}

export function spendOffHandBonusAction(
  state: BattleState,
): Extract<BattleResolutionResult, { readonly tag: "resolved" | "invalid" }> {
  const spent = spendActivationResource(state.currentTurnResources, {
    kind: "bonusAction",
  });
  /* v8 ignore start -- @preserve -- Internal callers synchronously preflight the same turn resource, so failure requires bypassing the admitted resolver protocol. */
  if (Result.isFailure(spent)) {
    return staleBonusActionResult(state);
  }
  /* v8 ignore stop -- @preserve */
  const nextState = normalizeBattleGrapples({
    ...state,
    currentTurnResources: spent.success,
  });
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

function bonusActionCanBeSpent(state: BattleState): boolean {
  return Result.isSuccess(
    spendActivationResource(state.currentTurnResources, {
      kind: "bonusAction",
    }),
  );
}

/* v8 ignore start -- @preserve -- This result constructor is owned by the two defensive branches above, both unreachable through the admitted dispatcher workflow. */
function staleBonusActionResult(
  state: BattleState,
): Extract<BattleResolutionResult, { readonly tag: "invalid" }> {
  return invalidResult(
    state,
    "staleSubject",
    "Bonus Action is no longer available for the current actor.",
  );
}
/* v8 ignore stop -- @preserve */
