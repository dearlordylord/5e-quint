// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.OUTCOME_TRIGGER
import { canSpendBonusAction } from "@dnd/shared-algebras/action-economy-algebra";
import { attackOutcomeTriggerFires } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import type { AttackOutcomeFacts } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import type {
  BattleAttackHostSubject,
  BattleInterruptedProcedure,
  BattleSpellCastReactionFact,
  BattleSpellCastReactionFactsHole,
  BattleState,
  CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import {
  characterSpellProcedure,
  type BattleSpellProcedureExecution,
} from "../character-execution-queries.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import { executableSpellProceduresForActor } from "./executable-spell-procedures.ts";
import {
  maybeOpenPostCastReadySpellCastWindow,
  maybeOpenSpellCastInterruptWindowWithTriggeredSpellChoices,
} from "./interrupt-execution.ts";
import {
  attackHitSpellCastReactionFactsHole,
  spellCastInterruptFrame,
} from "./spell-cast-interrupt-frame.ts";
import {
  spellCastCanTriggerSpellCastInterruption,
  spellCastInterruptionReactionCapableReactors,
} from "./spell-cast-interruption-reaction-discovery.ts";
import type { AttackHitBonusActionSpellProcedure } from "./spell-interrupt-procedure-kinds.ts";
import {
  spellActTurnResourceAvailable,
  spellHasAvailableSpend,
} from "./spell-turn-resources.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import {
  combatantCanTakeActions,
  isCharacterBattleCreatureState,
} from "./creature-state-execution.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-action-interdiction.ts";

/**
 * The attacker, when it can cast a Bonus Action spell as its weapon attack
 * hits (a smite): its own attack on its turn, made with something other than
 * a Bonus Action (whose Bonus Action is already taken), while it can take
 * actions, has its Bonus Action, and is outside magic suppression. Null when
 * it can't.
 */
export function attackHitBonusActionSpellCaster(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly attackMadeWithBonusAction: boolean;
}): CharacterBattleCreatureState | null {
  const { state, attackerId } = input;
  const attacker = state.combatants.get(attackerId);
  return !input.attackMadeWithBonusAction &&
    currentActorId(state) === attackerId &&
    isCharacterBattleCreatureState(attacker) &&
    combatantCanTakeActions(state, attacker) &&
    canSpendBonusAction(state.currentTurnResources) &&
    !combatantInsideActiveMagicSuppressionEmanation(state, attackerId)
    ? attacker
    : null;
}

/** Why a second spell cast with the attacker's one Bonus Action at a hit is refused. */
export const ONE_ATTACK_HIT_BONUS_ACTION_SPELL_MESSAGE =
  "A hit can take only one spell cast with the attacker's one Bonus Action.";

/** A spell cast with a Bonus Action as a weapon attack hits. */
export type AttackHitBonusActionSpellInvocation = Extract<
  BattleSpellProcedureExecution,
  { readonly procedure: AttackHitBonusActionSpellProcedure }
>;

/**
 * The spells of one kind (`isOfKind`) that the attacker can cast with its
 * Bonus Action as this weapon attack hits, each a use at the hit: while
 * {@link attackHitBonusActionSpellCaster} admits the attacker, it has the
 * spell's resource, and the spell's trigger fires for this attack.
 */
export function attackHitBonusActionSpellUses(
  input: {
    readonly state: BattleState;
    readonly subject: BattleAttackHostSubject;
    readonly attackerId: CombatantId;
    readonly attackOutcomeFacts: AttackOutcomeFacts;
  },
  isOfKind: (
    invocation: BattleSpellProcedureExecution,
  ) => invocation is AttackHitBonusActionSpellInvocation,
): readonly BattleProcedureExecutionRef[] {
  const { state, attackerId } = input;
  const attacker = attackHitBonusActionSpellCaster({
    state,
    attackerId,
    attackMadeWithBonusAction: input.subject.tag === "bonusAction",
  });
  if (attacker === null) return [];
  return executableSpellProceduresForActor(state, attacker).flatMap(
    (invocation) =>
      isOfKind(invocation) &&
      attackOutcomeTriggerFires(
        invocation.trigger,
        "attackHit",
        input.attackOutcomeFacts,
      ) &&
      attackHitBonusActionSpellSpendAvailable(state, attacker, invocation)
        ? [invocation.sourceProcedureRef]
        : [],
  );
}

/**
 * Whether the attacker still has what casting a spell at the hit spends: the
 * spell's slot or use, and the turn's Bonus Action (no other spell having
 * spent it, or a Spell Slot, this turn).
 */
export function attackHitBonusActionSpellSpendAvailable(
  state: BattleState,
  attacker: CharacterBattleCreatureState,
  invocation: AttackHitBonusActionSpellInvocation,
): boolean {
  return (
    spellHasAvailableSpend(state, attacker, invocation) &&
    spellActTurnResourceAvailable(
      state.currentTurnResources,
      attacker.combatantId,
      invocation,
    )
  );
}

/** Why a spell at the hit is refused when its own Spell Slot or use is gone. */
export const ATTACK_HIT_SPELL_SPEND_GONE_MESSAGE =
  "The spell's Spell Slot or use is no longer available.";

/**
 * Why a spell at the hit is refused when a spell already expended a Spell
 * Slot this turn, a creature expending only one Spell Slot to cast a spell on
 * a turn.
 */
export const ATTACK_HIT_SPELL_SLOT_TURN_MESSAGE =
  "The attacker already expended a Spell Slot to cast a spell this turn.";

/**
 * Why the attacker can no longer cast a spell at the hit, or `null` while
 * {@link attackHitBonusActionSpellSpendAvailable} holds: the spell's own slot
 * or use gone, the one Bonus Action spent, or a Spell Slot already expended
 * this turn, checked in that order.
 */
function attackHitBonusActionSpellSpendRefusal(
  state: BattleState,
  attacker: CharacterBattleCreatureState,
  invocation: AttackHitBonusActionSpellInvocation,
): string | null {
  if (!spellHasAvailableSpend(state, attacker, invocation)) {
    return ATTACK_HIT_SPELL_SPEND_GONE_MESSAGE;
  }
  if (!canSpendBonusAction(state.currentTurnResources)) {
    return ONE_ATTACK_HIT_BONUS_ACTION_SPELL_MESSAGE;
  }
  return attackHitBonusActionSpellSpendAvailable(state, attacker, invocation)
    ? null
    : ATTACK_HIT_SPELL_SLOT_TURN_MESSAGE;
}

/**
 * A hit keeps its spell offers across Reaction windows, but starting the
 * offered casting still requires the caster's live eligibility and resources.
 * Do not apply this again after the casting's own window has opened.
 */
export function attackHitBonusActionSpellCastingRefusal(input: {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly invocation: AttackHitBonusActionSpellInvocation;
}): string | null {
  const caster = input.state.combatants.get(input.casterId);
  if (!isCharacterBattleCreatureState(caster)) {
    return ATTACK_HIT_SPELL_SPEND_GONE_MESSAGE;
  }
  const spendRefusal = attackHitBonusActionSpellSpendRefusal(
    input.state,
    caster,
    input.invocation,
  );
  if (spendRefusal !== null) return spendRefusal;
  return attackHitBonusActionSpellCaster({
    state: input.state,
    attackerId: input.casterId,
    // Only a hit not made with a Bonus Action could have offered this spell.
    attackMadeWithBonusAction: false,
  }) === null
    ? "The attacker can no longer cast a Bonus Action spell at this hit."
    : null;
}

/** The spell of one kind (`isOfKind`) a use at the hit casts, if `useRef` is one. */
export function attackHitBonusActionSpellInvocation<
  Invocation extends AttackHitBonusActionSpellInvocation,
>(
  state: BattleState,
  casterId: CombatantId,
  useRef: BattleProcedureExecutionRef,
  isOfKind: (
    invocation: BattleSpellProcedureExecution,
  ) => invocation is Invocation,
): Invocation | null {
  const caster = state.combatants.get(casterId);
  if (!isCharacterBattleCreatureState(caster)) return null;
  const invocation = characterSpellProcedure(
    caster.origin.execution,
    useRef,
    caster,
  );
  return invocation !== undefined && isOfKind(invocation) ? invocation : null;
}

/** One casting of a spell at the hit, on the creature hit. */
export type AttackHitSpellCasting = {
  readonly casterId: CombatantId;
  readonly targetId: CombatantId;
  readonly invocation: AttackHitBonusActionSpellInvocation;
  /** The table's facts for the Reaction window on the casting, once asked. */
  readonly reactionFacts: readonly BattleSpellCastReactionFact[] | undefined;
};

/**
 * The hole the casting asks first, for the table's facts for the Reaction
 * window on it, when someone could react to it and the facts are not given
 * yet; null when the window can open.
 */
export function attackHitSpellCastReactionFactsAsked(
  state: BattleState,
  casting: AttackHitSpellCasting,
): BattleSpellCastReactionFactsHole | null {
  const castingCanBeInterrupted = spellCastCanTriggerSpellCastInterruption({
    casterId: casting.casterId,
    invocation: casting.invocation,
    reactors: spellCastInterruptionReactionCapableReactors(state),
  });
  return castingCanBeInterrupted && casting.reactionFacts === undefined
    ? attackHitSpellCastReactionFactsHole({
        casterId: casting.casterId,
        invocation: casting.invocation,
      })
    : null;
}

/**
 * The Reaction window on the casting (Counterspell's), before the spell takes
 * effect, whose close goes on with `continuation`; null when none opens.
 */
export function openAttackHitSpellCastWindow(
  state: BattleState,
  casting: AttackHitSpellCasting,
  continuation: BattleInterruptedProcedure,
): ReturnType<
  typeof maybeOpenSpellCastInterruptWindowWithTriggeredSpellChoices
> {
  return maybeOpenSpellCastInterruptWindowWithTriggeredSpellChoices(
    state,
    spellCastInterruptFrame({
      casterId: casting.casterId,
      invocation: casting.invocation,
      targetIds: [casting.targetId],
      reactionSpellTargetFacts: casting.reactionFacts ?? [],
      castingResource: { kind: "bonusAction" },
      continuation,
    }),
    // Each casting's window is its own, even on the replay after an earlier
    // step's window.
    undefined,
  );
}

/**
 * The window for what the casting triggers once it is done (a Readied
 * spell's), whose close goes on with `continuation`; null when none opens.
 */
export function openAttackHitPostCastWindow(
  state: BattleState,
  subject: BattleSubject,
  casting: AttackHitSpellCasting,
  continuation: BattleInterruptedProcedure,
): ReturnType<typeof maybeOpenPostCastReadySpellCastWindow> {
  return maybeOpenPostCastReadySpellCastWindow({
    state,
    subject,
    casterId: casting.casterId,
    sourceProcedureRef: casting.invocation.sourceProcedureRef,
    spellProcedure: casting.invocation.procedure,
    targetIds: [casting.targetId],
    continuation,
  });
}
