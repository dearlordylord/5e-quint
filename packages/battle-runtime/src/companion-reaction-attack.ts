// UNIT-PROFILE-COVERAGE: runtime-owner spell.companion-lifecycle
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.FIND_FAMILIAR_COMPANION_LIFECYCLE
import * as Result from "effect/Result";

import type {
  BattleInterruptRouteOptions,
  BattleResolutionResult,
  BattleState,
  BattleResolutionInputForSubject,
} from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import {
  boundAttackExecutionSelectionMatchesOption,
  type StatBlockAttackActionOption,
} from "./battle-action-options.ts";
import { combatantCanTakeReactions } from "./battle-reducer/creature-state-execution.ts";
import { snapshotBattle } from "./battle-reducer/battle-snapshot.ts";
import { spendReaction } from "./battle-reducer/interrupt-execution.ts";
import { invalidResult } from "./battle-reducer/result-helpers.ts";
import { resolveSelectedAttackProcedure } from "./battle-reducer/attack-main.ts";
import { spendAttackActionResource } from "./battle-reducer/attack-action-resource.ts";
import { openClassFeatureExtraAttackResource } from "./battle-reducer/attack-resolution.ts";
import {
  spendStatBlockAttackResources,
  statBlockAttackActionOptions,
  statBlockAttackProcedureSection,
} from "./battle-reducer/statblock.ts";
import { optionalProperty } from "./optional-property.ts";
import { findPresentFamiliarById } from "./spawned-companion-state.ts";
import type { CombatantId } from "./identity.ts";
import { combatantHasPactOfTheChainSpawnedCompanion } from "./companion-reaction-feature-facts.ts";
import {
  ammunitionForAttackIsReady,
  spendAmmunitionForAcceptedAttack,
} from "./battle-ammunition.ts";
export { combatantHasPactOfTheChainSpawnedCompanion } from "./companion-reaction-feature-facts.ts";

export type PactOfTheChainFamiliarAttackSubject = Extract<
  BattleSubject,
  { readonly tag: "companionAttack" }
>;

export type PactOfTheChainFamiliarReactionAttackSubjectInput =
  BattleResolutionInputForSubject<PactOfTheChainFamiliarAttackSubject> &
    BattleInterruptRouteOptions;

export function resolvePactOfTheChainFamiliarReactionAttack(
  input: PactOfTheChainFamiliarReactionAttackSubjectInput,
): BattleResolutionResult {
  if (
    !combatantHasPactOfTheChainSpawnedCompanion(
      input.state,
      input.subject.actorId,
    )
  ) {
    return invalidResult(
      input.state,
      "unsupportedActOption",
      "Pact of the Chain familiar attack requires selected Pact of the Chain spawned companion lifecycle access.",
    );
  }
  const familiar = findPresentFamiliarById(
    input.state,
    input.subject.familiarId,
  );
  if (familiar === null || familiar.ownerId !== input.subject.actorId) {
    return invalidResult(
      input.state,
      "unsupportedActOption",
      "Pact of the Chain familiar attack requires a present familiar owned by the attacker.",
    );
  }
  if (
    !combatantCanTakeReactions(
      input.state,
      input.state.combatants.get(input.subject.familiarId),
    )
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Pact of the Chain familiar attack requires the familiar's Reaction.",
    );
  }

  const attack = pactFamiliarAttackActionOptionForInput(input);
  if (attack === null) {
    return invalidResult(
      input.state,
      "unsupportedActOption",
      "Pact of the Chain familiar attack requires a supported familiar action attack.",
    );
  }

  return resolveSelectedAttackProcedure(
    input,
    attack,
    (state, _attackerId, selectedAttack, timing) =>
      spendPactOfTheChainFamiliarReactionAttack({
        state,
        ownerId: input.subject.actorId,
        familiarId: input.subject.familiarId,
        attack: selectedAttack,
        timing,
      }),
  );
}

function pactFamiliarAttackActionOptionForInput(
  input: PactOfTheChainFamiliarReactionAttackSubjectInput,
): StatBlockAttackActionOption | null {
  const actor = input.state.combatants.get(input.subject.familiarId);
  if (actor?.origin.kind !== "statBlock") {
    return null;
  }
  return (
    statBlockAttackActionOptions(actor.origin.execution).find(
      (attack): attack is StatBlockAttackActionOption =>
        ammunitionForAttackIsReady(input.state, actor, attack) &&
        statBlockAttackProcedureSection(
          input.state,
          input.subject.familiarId,
          attack.procedureRef,
        ) === "actions" &&
        attack.procedureRef === input.subject.procedureRef &&
        boundAttackExecutionSelectionMatchesOption(
          {
            procedureRef: input.subject.procedureRef,
            statBlockDamageSelection: input.subject.statBlockDamageSelection,
            ...optionalProperty(
              "statBlockAttackType",
              input.subject.statBlockAttackType,
            ),
          },
          attack,
        ),
    ) ?? null
  );
}

function spendPactOfTheChainFamiliarReactionAttack(input: {
  readonly state: BattleState;
  readonly ownerId: CombatantId;
  readonly familiarId: CombatantId;
  readonly attack: StatBlockAttackActionOption;
  readonly timing: {
    readonly kind: "acceptedAttack" | "attackPreventedBeforeRoll";
  };
}): Extract<BattleResolutionResult, { readonly tag: "resolved" | "invalid" }> {
  const familiar = input.state.combatants.get(input.familiarId);
  if (!combatantCanTakeReactions(input.state, familiar)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Pact of the Chain familiar attack requires the familiar's Reaction.",
    );
  }
  const spentOwnerAttack = spendAttackActionResource(
    input.state.currentTurnResources,
  );
  if (Result.isFailure(spentOwnerAttack)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Pact of the Chain familiar attack requires one available owner Attack-action attack.",
    );
  }

  const stateWithSpentOwnerAttack = {
    ...input.state,
    currentTurnResources: spentOwnerAttack.success.state,
  };
  const stateWithOwnerExtraAttackOpened = {
    ...stateWithSpentOwnerAttack,
    currentTurnResources: openClassFeatureExtraAttackResource({
      state: stateWithSpentOwnerAttack,
      actorId: input.ownerId,
      spentResource: spentOwnerAttack.success.spentResource,
    }),
  };
  const stateWithReactionSpent = spendReaction(
    stateWithOwnerExtraAttackOpened,
    input.familiarId,
  );
  const stateWithAttackResourcesSpent = spendStatBlockAttackResources({
    state: stateWithReactionSpent,
    actorId: input.familiarId,
    attack: input.attack,
  });
  const nextState =
    input.timing.kind === "acceptedAttack"
      ? spendAmmunitionForAcceptedAttack({
          state: stateWithAttackResourcesSpent,
          actorId: input.familiarId,
          attack: input.attack,
        })
      : stateWithAttackResourcesSpent;
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}
