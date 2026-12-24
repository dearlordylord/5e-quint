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
} from "../battle-state-execution.ts";
import type { BattleSpellProcedureExecution } from "../character-execution-queries.ts";
import { currentTurnAnchor } from "./spell-casting-turn.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import {
  attackHitBonusActionSpellCastingRefusal,
  attackHitBonusActionSpellInvocation,
  attackHitBonusActionSpellUses,
  attackHitSpellCastReactionFactsAsked,
  openAttackHitPostCastWindow,
  openAttackHitSpellCastWindow,
  type AttackHitSpellCasting,
} from "./attack-hit-bonus-action-spell-caster.ts";
import type { ActionJournalRun } from "./action-journal.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import {
  isAttackHitDamageSpellInvocation,
  type AttackHitDamageSpellProcedure,
} from "./spell-interrupt-procedure-kinds.ts";
import {
  afterHitDamageAndIlluminationSpellDamage,
  afterHitDamageSpellDamage,
  afterHitTimedDamageAndSaveSpellDamage,
  resolveAfterHitDamage,
  resolveAfterHitDamageAndIllumination,
  resolveAfterHitTimedDamageAndSave,
} from "./spell-procedure-profiles/attack-hit-damage-spell-casts.ts";

/** A spell cast as a weapon attack hits whose damage joins the attack's. */
export type AttackHitDamageSpellInvocation = Extract<
  BattleSpellProcedureExecution,
  { readonly procedure: AttackHitDamageSpellProcedure }
>;

/**
 * The spells whose damage joins the attack's that the attacker can cast as
 * this weapon attack hits ({@link attackHitBonusActionSpellUses}).
 */
export function attackHitDamageSpellUses(
  input: Parameters<typeof attackHitBonusActionSpellUses>[0],
): readonly BattleProcedureExecutionRef[] {
  return attackHitBonusActionSpellUses(input, isAttackHitDamageSpellInvocation);
}

/** The spell a use at the hit that joins its damage casts, if `useRef` is one. */
export function attackHitDamageSpellInvocation(
  state: BattleState,
  casterId: CombatantId,
  useRef: BattleProcedureExecutionRef,
): AttackHitDamageSpellInvocation | null {
  return attackHitBonusActionSpellInvocation(
    state,
    casterId,
    useRef,
    isAttackHitDamageSpellInvocation,
  );
}

/**
 * The damage a spell cast at the hit adds to the attack's, a damage roll of
 * the casting on the current turn.
 */
export function attackHitDamageSpellDamage(
  state: BattleState,
  invocation: AttackHitDamageSpellInvocation,
  casterId: CombatantId,
  target: BattleCreatureState,
): AttackSpellDamageAddition {
  const casting = { casterId, castOn: currentTurnAnchor(state) };
  return Match.value(invocation).pipe(
    Match.when({ procedure: "afterHitDamage" }, (divine) =>
      afterHitDamageSpellDamage(divine, casting, target),
    ),
    Match.when({ procedure: "afterHitTimedDamageAndSave" }, (searing) =>
      afterHitTimedDamageAndSaveSpellDamage(searing, casting),
    ),
    Match.when({ procedure: "afterHitDamageAndIllumination" }, (shining) =>
      afterHitDamageAndIlluminationSpellDamage(shining, casting),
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
        invocation,
      }),
    ),
    Match.when({ procedure: "afterHitTimedDamageAndSave" }, (invocation) =>
      resolveAfterHitTimedDamageAndSave({
        input: cast,
        invocation,
      }),
    ),
    Match.when({ procedure: "afterHitDamageAndIllumination" }, (invocation) =>
      resolveAfterHitDamageAndIllumination({
        input: cast,
        invocation,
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
      /** A Reaction window was open while it was cast, as a call inside it. */
      readonly passedWindow?: boolean;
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
  return Match.value(input.step ?? "beforeCasting").pipe(
    Match.withReturnType<AttackHitDamageSpellCast>(),
    Match.when("countered", () => ({
      tag: "cast",
      state: input.state,
      damage: null,
    })),
    Match.when("cast", () => ({
      tag: "cast",
      state: input.state,
      damage: attackHitDamageSpellDamage(
        input.state,
        input.invocation,
        input.casterId,
        input.target,
      ),
    })),
    Match.when("beforeCasting", () => {
      const refusal = attackHitBonusActionSpellCastingRefusal(input);
      if (refusal !== null) {
        return {
          tag: "result",
          result: invalidResult(input.state, "invalidFill", refusal),
        };
      }
      const castWindow = attackHitDamageSpellCastWindow(input);
      return castWindow === null
        ? castAttackHitDamageSpellAtHit(input)
        : { tag: "result", result: castWindow };
    }),
    Match.when("castWindowClosed", () => castAttackHitDamageSpellAtHit(input)),
    Match.exhaustive,
  );
}

/**
 * The same casting inside a journaled attack: its Reaction windows are calls
 * on the way, so it needs no step to go on from.
 */
export function journaledAttackHitDamageSpellCast(
  input: Pick<
    Parameters<typeof attackHitDamageSpellCastAt>[0],
    | "state"
    | "subject"
    | "casterId"
    | "target"
    | "invocation"
    | "reactionFacts"
    | "stateForWindow"
  > & { readonly journalRun: ActionJournalRun },
): AttackHitDamageSpellCast {
  const refusal = attackHitBonusActionSpellCastingRefusal(input);
  if (refusal !== null) {
    return {
      tag: "result",
      result: invalidResult(input.state, "invalidFill", refusal),
    };
  }
  const { journalRun } = input;
  const casting = attackHitDamageSpellCasting(input);
  const factsHole = attackHitSpellCastReactionFactsAsked(input.state, casting);
  if (factsHole !== null) {
    return {
      tag: "result",
      result: needsHolesResult(input.state, input.subject, [factsHole]),
    };
  }
  const openedAtCasting = openAttackHitSpellCastWindow(
    input.stateForWindow(input.state),
    casting,
    journalRun.windowContinuation(),
  );
  const castWindow = journalRun.passWindow(openedAtCasting, input.state);
  if (castWindow.tag === "stopped")
    return { tag: "result", result: castWindow.result };
  if (castWindow.decided.spellCastCountered === true)
    return {
      tag: "cast",
      state: castWindow.state,
      damage: null,
      passedWindow: true,
    };
  const cast = castAttackHitDamageSpell({
    ...input,
    state: castWindow.state,
    target:
      castWindow.state.combatants.get(input.target.combatantId) ?? input.target,
  });
  if (cast.tag !== "resolved") return { tag: "result", result: cast };
  const openedAfterCasting = openAttackHitPostCastWindow(
    input.stateForWindow(cast.state),
    input.subject,
    casting,
    journalRun.windowContinuation(),
  );
  const afterCastWindow = journalRun.passWindow(openedAfterCasting, cast.state);
  if (afterCastWindow.tag === "stopped")
    return { tag: "result", result: afterCastWindow.result };
  const { state } = afterCastWindow;
  return {
    tag: "cast",
    state,
    passedWindow: openedAtCasting !== null || openedAfterCasting !== null,
    damage: attackHitDamageSpellDamage(
      state,
      input.invocation,
      input.casterId,
      state.combatants.get(input.target.combatantId) ?? input.target,
    ),
  };
}

/**
 * The spell cast once no window on its casting holds it, its damage then
 * joining the attack's, after a window for what the casting triggers once it
 * is done (a Readied spell's), if one opens.
 */
function castAttackHitDamageSpellAtHit(
  input: Parameters<typeof attackHitDamageSpellCastAt>[0],
): AttackHitDamageSpellCast {
  const cast = castAttackHitDamageSpell(input);
  if (cast.tag !== "resolved") return { tag: "result", result: cast };
  const afterCastWindow = openAttackHitPostCastWindow(
    input.stateForWindow(cast.state),
    input.subject,
    attackHitDamageSpellCasting(input),
    input.continuationAt("cast"),
  );
  return afterCastWindow === null
    ? {
        tag: "cast",
        state: cast.state,
        damage: attackHitDamageSpellDamage(
          cast.state,
          input.invocation,
          input.casterId,
          input.target,
        ),
      }
    : { tag: "result", result: afterCastWindow };
}

/**
 * The Reaction window on the casting, before the spell takes effect: first
 * the table's facts for it, when someone could react to the casting.
 */
function attackHitDamageSpellCastWindow(
  input: Parameters<typeof attackHitDamageSpellCastAt>[0],
): BattleResolutionResult | null {
  const casting = attackHitDamageSpellCasting(input);
  const factsHole = attackHitSpellCastReactionFactsAsked(input.state, casting);
  if (factsHole !== null) {
    return needsHolesResult(input.state, input.subject, [factsHole]);
  }
  return openAttackHitSpellCastWindow(
    input.stateForWindow(input.state),
    casting,
    input.continuationAt("castWindowClosed"),
  );
}

function attackHitDamageSpellCasting(
  input: Pick<
    Parameters<typeof attackHitDamageSpellCastAt>[0],
    "casterId" | "target" | "invocation" | "reactionFacts"
  >,
): AttackHitSpellCasting {
  return {
    casterId: input.casterId,
    targetId: input.target.combatantId,
    invocation: input.invocation,
    reactionFacts: input.reactionFacts,
  };
}
