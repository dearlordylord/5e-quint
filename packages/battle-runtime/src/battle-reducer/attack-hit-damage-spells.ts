// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE BATTLE.SPELL.AFTER_HIT_DAMAGE_RIDERS
//
// The spells an attacker casts as its weapon attack hits whose damage joins
// the attack's (Divine Smite, Searing Smite, Shining Smite). Each is cast
// "immediately after hitting" with a Bonus Action, so it is a use at the hit
// that joins its damage, decided when the damage's turn comes (ASSUMPTIONS.md
// A88), not a Reaction. Taking one casts it: the Reaction window on its
// casting (Counterspell's) opens there, and the hit's order goes on once it
// closes, with the spell's damage joining the attack's unless it was
// countered.
import { attackOutcomeTriggerFires } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import type { AttackOutcomeFacts } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import { canSpendBonusAction } from "@dnd/shared-algebras/action-economy-algebra";
import { Match } from "effect";
import type {
  AttackSpellDamageAddition,
  BattleAttackHostSubject,
  BattleCreatureState,
  BattleHitSpellCastStep,
  BattleInterruptedProcedure,
  BattleResolutionResult,
  BattleSpellCastReactionFact,
  BattleState,
  CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import {
  characterSpellProcedure,
  type BattleSpellProcedureExecution,
} from "../character-execution-queries.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import {
  combatantCanTakeActions,
  isCharacterBattleCreatureState,
} from "./creature-state-execution.ts";
import {
  maybeOpenPostCastReadySpellCastWindow,
  maybeOpenSpellCastInterruptWindowWithTriggeredSpellChoices,
} from "./interrupt-execution.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-action-interdiction.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import {
  spellCastInterruptFrame,
  spellCastReactionFactsHole,
} from "./spell-cast-interrupt-frame.ts";
import {
  spellCastCanTriggerSpellCastInterruption,
  spellCastInterruptionReactionCapableReactors,
} from "./spell-cast-interruption-reaction-discovery.ts";
import { isAttackHitDamageSpellInvocation } from "./spell-interrupt-procedure-kinds.ts";
import {
  afterHitDamageSpellDamage,
  resolveAfterHitDamage,
} from "./spell-procedure-profiles/after-hit-damage.ts";
import {
  afterHitDamageAndIlluminationSpellDamage,
  resolveAfterHitDamageAndIllumination,
} from "./spell-procedure-profiles/after-hit-damage-and-illumination.ts";
import {
  afterHitTimedDamageAndSaveSpellDamage,
  resolveAfterHitTimedDamageAndSave,
} from "./spell-procedure-profiles/after-hit-timed-damage-and-save.ts";
import {
  spellActTurnResourceAvailable,
  spellHasAvailableSpend,
} from "./spell-turn-resources.ts";
import { activeOngoingFeaturesPreventSpellInvocation } from "./spells-invocation-guards.ts";

/** A spell cast as a weapon attack hits whose damage joins the attack's. */
export type AttackHitDamageSpellInvocation = Extract<
  BattleSpellProcedureExecution,
  {
    readonly procedure:
      | "afterHitDamage"
      | "afterHitTimedDamageAndSave"
      | "afterHitDamageAndIllumination";
  }
>;

/** The spell invocations a character can cast now, as its execution binds them. */
export function executableSpellProceduresForActor(
  state: BattleState,
  actor: CharacterBattleCreatureState,
): readonly BattleSpellProcedureExecution[] {
  return actor.origin.execution.procedureBindings.flatMap((binding) => {
    if (binding.procedure.kind !== "spellInvocation") return [];
    const invocation = characterSpellProcedure(
      actor.origin.execution,
      binding.procedureRef,
      actor,
    );
    return invocation === undefined ||
      activeOngoingFeaturesPreventSpellInvocation(state, actor, invocation)
      ? []
      : [invocation];
  });
}

/**
 * The spells whose damage joins the attack's that the attacker can cast as
 * this weapon attack hits: its own attack on its turn, made with something
 * other than a Bonus Action (whose Bonus Action is already taken), while it
 * can take actions, has its Bonus Action and the spell's resource, and is
 * outside magic suppression, with the spell's trigger firing for this attack.
 */
export function attackHitDamageSpellUses(input: {
  readonly state: BattleState;
  readonly subject: BattleAttackHostSubject;
  readonly attackerId: CombatantId;
  readonly attackOutcomeFacts: AttackOutcomeFacts;
}): readonly BattleProcedureExecutionRef[] {
  const { state, attackerId } = input;
  const attacker = state.combatants.get(attackerId);
  if (
    input.subject.tag === "bonusAction" ||
    currentActorId(state) !== attackerId ||
    !isCharacterBattleCreatureState(attacker) ||
    !combatantCanTakeActions(attacker) ||
    !canSpendBonusAction(state.currentTurnResources) ||
    combatantInsideActiveMagicSuppressionEmanation(state, attackerId)
  ) {
    return [];
  }
  return executableSpellProceduresForActor(state, attacker).flatMap(
    (invocation) =>
      isAttackHitDamageSpellInvocation(invocation) &&
      attackOutcomeTriggerFires(
        invocation.trigger,
        "attackHit",
        input.attackOutcomeFacts,
      ) &&
      spellHasAvailableSpend(attacker, invocation) &&
      spellActTurnResourceAvailable(
        state.currentTurnResources,
        attackerId,
        invocation,
      )
        ? [invocation.sourceProcedureRef]
        : [],
  );
}

/** The spell a use at the hit that joins its damage casts, if `useRef` is one. */
export function attackHitDamageSpellInvocation(
  state: BattleState,
  casterId: CombatantId,
  useRef: BattleProcedureExecutionRef,
): AttackHitDamageSpellInvocation | null {
  const caster = state.combatants.get(casterId);
  if (!isCharacterBattleCreatureState(caster)) return null;
  const invocation = characterSpellProcedure(
    caster.origin.execution,
    useRef,
    caster,
  );
  return invocation !== undefined &&
    isAttackHitDamageSpellInvocation(invocation)
    ? invocation
    : null;
}

/** The damage a spell cast at the hit adds to the attack's. */
export function attackHitDamageSpellDamage(
  invocation: AttackHitDamageSpellInvocation,
  casterId: CombatantId,
  target: BattleCreatureState,
): AttackSpellDamageAddition {
  return Match.value(invocation).pipe(
    Match.when({ procedure: "afterHitDamage" }, (divine) =>
      afterHitDamageSpellDamage(divine, casterId, target),
    ),
    Match.when({ procedure: "afterHitTimedDamageAndSave" }, (searing) =>
      afterHitTimedDamageAndSaveSpellDamage(searing, casterId),
    ),
    Match.when({ procedure: "afterHitDamageAndIllumination" }, (shining) =>
      afterHitDamageAndIlluminationSpellDamage(shining, casterId),
    ),
    Match.exhaustive,
  );
}

/** The spell cast: its resources spent and its effect on the target applied. */
function castAttackHitDamageSpell(input: {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly target: BattleCreatureState;
  readonly invocation: AttackHitDamageSpellInvocation;
}): BattleResolutionResult {
  const cast = {
    state: input.state,
    casterId: input.casterId,
    target: input.target,
  };
  return Match.value(input.invocation).pipe(
    Match.when({ procedure: "afterHitDamage" }, (invocation) =>
      resolveAfterHitDamage({
        input: cast,
        actorId: input.casterId,
        invocation,
        fillSet: null,
      }),
    ),
    Match.when({ procedure: "afterHitTimedDamageAndSave" }, (invocation) =>
      resolveAfterHitTimedDamageAndSave({
        input: cast,
        actorId: input.casterId,
        invocation,
        fillSet: null,
      }),
    ),
    Match.when({ procedure: "afterHitDamageAndIllumination" }, (invocation) =>
      resolveAfterHitDamageAndIllumination({
        input: cast,
        actorId: input.casterId,
        invocation,
        fillSet: null,
      }),
    ),
    Match.exhaustive,
  );
}

/** What a casting at the hit left for the attack's damage. */
export type AttackHitDamageSpellCast =
  | {
      readonly tag: "cast";
      readonly state: BattleState;
      /** The spell's damage, which joins the attack's; null when countered. */
      readonly damage: AttackSpellDamageAddition | null;
    }
  | {
      readonly tag: "result";
      readonly result: BattleResolutionResult;
    };

/**
 * The casting of the spell a use at the hit took, from where the hit's order
 * stands in it (`step`, or null before the casting begins): the Reaction
 * window on the casting (Counterspell's) opens first, on the table's facts
 * for it (asked when someone could react to the casting), then the spell is cast
 * and a window for what the casting triggers once it is done (a Readied
 * spell's) opens. Each window's replay is the attack at the step after it,
 * which `continuationAt` gives; a countered spell leaves the attack to go on
 * without it.
 */
export function attackHitDamageSpellCastAt(input: {
  readonly state: BattleState;
  readonly subject: BattleAttackHostSubject;
  readonly casterId: CombatantId;
  readonly target: BattleCreatureState;
  readonly invocation: AttackHitDamageSpellInvocation;
  readonly step: BattleHitSpellCastStep | null;
  /** The table's facts for the Reaction window on the casting, once asked. */
  readonly reactionFacts: readonly BattleSpellCastReactionFact[] | undefined;
  readonly continuationAt: (
    step: BattleHitSpellCastStep,
  ) => BattleInterruptedProcedure;
  /** The battle a window opens on, as the attack leaves it while it waits. */
  readonly stateForWindow: (state: BattleState) => BattleState;
}): AttackHitDamageSpellCast {
  if (input.step === "countered") {
    return { tag: "cast", state: input.state, damage: null };
  }
  const damage = attackHitDamageSpellDamage(
    input.invocation,
    input.casterId,
    input.target,
  );
  if (input.step === "cast") {
    return { tag: "cast", state: input.state, damage };
  }
  if (input.step === null) {
    const castWindow = attackHitDamageSpellCastWindow(input);
    if (castWindow !== null) return { tag: "result", result: castWindow };
  }
  const cast = castAttackHitDamageSpell(input);
  if (cast.tag !== "resolved") return { tag: "result", result: cast };
  const afterCastWindow = maybeOpenPostCastReadySpellCastWindow({
    state: input.stateForWindow(cast.state),
    subject: input.subject,
    casterId: input.casterId,
    sourceProcedureRef: input.invocation.sourceProcedureRef,
    spellProcedure: input.invocation.procedure,
    targetIds: [input.target.combatantId],
    continuation: input.continuationAt("cast"),
  });
  return afterCastWindow === null
    ? { tag: "cast", state: cast.state, damage }
    : { tag: "result", result: afterCastWindow };
}

/**
 * The Reaction window on the casting, before the spell takes effect: first
 * the table's facts for it, when someone could react to the casting.
 */
function attackHitDamageSpellCastWindow(
  input: Parameters<typeof attackHitDamageSpellCastAt>[0],
): BattleResolutionResult | null {
  const castingCanBeInterrupted = spellCastCanTriggerSpellCastInterruption({
    casterId: input.casterId,
    invocation: input.invocation,
    reactors: spellCastInterruptionReactionCapableReactors(input.state),
  });
  if (castingCanBeInterrupted && input.reactionFacts === undefined) {
    return needsHolesResult(input.state, input.subject, [
      spellCastReactionFactsHole({
        casterId: input.casterId,
        invocation: input.invocation,
      }),
    ]);
  }
  return maybeOpenSpellCastInterruptWindowWithTriggeredSpellChoices(
    input.stateForWindow(input.state),
    {
      ...spellCastInterruptFrame({
        casterId: input.casterId,
        invocation: input.invocation,
        targetIds: [input.target.combatantId],
        reactionSpellTargetFacts: input.reactionFacts ?? [],
        castingResource: { kind: "bonusAction" },
        continuation: input.continuationAt("castWindowClosed"),
      }),
      counteredContinuation: input.continuationAt("countered"),
    },
    // Each casting's window is its own, even on the replay after an earlier
    // step's window.
    undefined,
  );
}
