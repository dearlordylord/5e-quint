// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.OUTCOME_TRIGGER
import { attackOutcomeTriggerFires } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import type {
  BattleResolutionInputForSubject,
  BattleResolutionResult,
} from "../battle-state-execution.ts";
import type { BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import { sameBattleSubject, type BattleSubject } from "../battle-subjects.ts";
import { characterSpellProcedure } from "../character-execution-queries.ts";
import { currentInterruptCheckpoint } from "./battle-snapshot.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import {
  combatantCanTakeActions,
  isCharacterBattleCreatureState,
} from "./creature-state-execution.ts";
import { invalidResult } from "./result-helpers.ts";
import { isAttackHitBonusActionSpellInvocation } from "./spell-interrupt-procedure-kinds.ts";
import {
  spellProcedureExecutionFor,
  type SpellProcedureExecutionRegistry,
} from "./spell-procedure-profiles/execution-registry.ts";
import { spellHasAvailableSpend } from "./spell-turn-resources.ts";
import { activeOngoingFeaturesPreventSpellInvocation } from "./spells-invocation-guards.ts";

type AttackHitBonusActionSpellCommandSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "castAttackHitBonusActionSpell";
  }
>;

type AttackHitBonusActionSpellCommandInput =
  BattleResolutionInputForSubject<AttackHitBonusActionSpellCommandSubject> & {
    readonly handledInterruptTrigger?: BattleInterruptTrigger;
  };

export function resolveCastAttackHitBonusActionSpellCommand(
  input: AttackHitBonusActionSpellCommandInput,
  executionRegistry: SpellProcedureExecutionRegistry,
): BattleResolutionResult {
  const frame = currentInterruptCheckpoint(input.state);
  const activeInterrupt = frame?.activeInterrupt;
  const actor = input.state.combatants.get(input.subject.casterId);
  const target =
    frame?.trigger === "attackHit"
      ? input.state.combatants.get(frame.targetId)
      : undefined;
  const invocation =
    actor?.origin.kind === "character"
      ? characterSpellProcedure(
          actor.origin.execution,
          input.subject.procedureRef,
          actor,
        )
      : undefined;
  if (
    frame?.trigger !== "attackHit" ||
    frame.continuation.kind !== "replay" ||
    activeInterrupt === undefined ||
    activeInterrupt.responderId !== input.subject.casterId ||
    !sameBattleSubject(activeInterrupt.subject, input.subject)
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Attack-hit Bonus Action spell casting requires an active matching attack-hit window.",
    );
  }
  if (
    !isCharacterBattleCreatureState(actor) ||
    invocation === undefined ||
    !isAttackHitBonusActionSpellInvocation(invocation)
  ) {
    return invalidResult(
      input.state,
      "unsupportedActOption",
      "Attack-hit Bonus Action spell command requires a supported prepared after-hit spell.",
    );
  }
  if (!combatantCanTakeActions(actor)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Attack-hit Bonus Action spell caster can no longer take actions.",
    );
  }
  if (target === undefined) {
    return invalidResult(
      input.state,
      "missingCombatant",
      "Attack-hit Bonus Action spell target is not in this battle.",
    );
  }
  if (
    frame.attackerId !== input.subject.casterId ||
    currentActorId(input.state) !== input.subject.casterId ||
    frame.continuation.subject.tag === "bonusAction" ||
    !attackOutcomeTriggerFires(
      invocation.trigger,
      "attackHit",
      frame.attackOutcomeFacts,
    )
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Attack-hit Bonus Action spell is not available for this hit.",
    );
  }
  if (
    activeOngoingFeaturesPreventSpellInvocation(input.state, actor, invocation)
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Attack-hit Bonus Action spell is unavailable while an active ongoing feature prevents spellcasting.",
    );
  }
  if (!spellHasAvailableSpend(actor, invocation)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Attack-hit Bonus Action spell no longer has its required runtime spell resource.",
    );
  }
  if (invocation.procedure !== "afterHitSaveGatedCondition") {
    // A smite whose damage joins the attack's is a use at the hit's damage,
    // never this window's command.
    return invalidResult(
      input.state,
      "unsupportedActOption",
      "A spell whose damage joins the attack's is cast as a use at the hit's damage.",
    );
  }
  return spellProcedureExecutionFor(
    executionRegistry,
    invocation.procedure,
  ).resolve({
    input: { ...input, target },
    actorId: input.subject.casterId,
    invocation,
    fillSet: input.fills,
  });
}
