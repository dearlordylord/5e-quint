// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE BATTLE.SPELL.AFTER_HIT_DAMAGE_RIDERS
//
// The spells an attacker casts as its weapon attack hits that act on the
// creature hit (Ensnaring Strike). Each is cast "immediately after hitting a
// creature" with a Bonus Action, so it is a use at the hit, ordered with the
// hit's other things (ASSUMPTIONS.md A88), not a Reaction. Its casting is a
// step within the use: the Reaction window on the casting (Counterspell's)
// opens before the spell takes effect, then the target makes its save and the
// spell takes effect, then a window for what the casting triggers once it is
// done (a Readied spell's) opens, and a failed save is a Reaction trigger once
// the use is done (A90). The replay after each window resumes the use at the
// step the window closed at; a countered spell does nothing more.
import { Match } from "effect";
import type {
  BattleAttackOutcomePoint,
  BattleFill,
  BattleHitSpellCastResumePoint,
  BattleHitSpellCastStep,
  BattleSpellCastReactionFact,
  BattleState,
  TriggeredUseFills,
} from "../battle-state-execution.ts";
import {
  characterSpellProcedure,
  type BattleSpellProcedureExecution,
} from "../character-execution-queries.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import { afterHitSaveGatedConditionSavingThrowOutcomeHole } from "./after-hit-save-gated-condition-hole.ts";
import { attackHitBonusActionSpellUses } from "./attack-hit-bonus-action-spell-caster.ts";
import { isCharacterBattleCreatureState } from "./creature-state-execution.ts";
import { savingThrowOutcomesThatStand } from "./d20-test-rolls-that-stand.ts";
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
import { castAfterHitSaveGatedCondition } from "./spell-procedure-profiles/attack-hit-effect-spell-casts.ts";
import {
  afterFailedSave,
  offeredTriggeredUse,
  triggeredUseEntry,
  triggeredUseFollowUp,
  triggeredUseFollowUpFill,
  withCombatantAtPoint,
  type TriggeredUseBodyEntry,
  type TriggeredUseBodyResult,
  type TriggeredUseFollowUp,
} from "./triggered-use-stage.ts";

/** A spell cast as a weapon attack hits that acts on the creature hit. */
export type AttackHitEffectSpellInvocation = Extract<
  BattleSpellProcedureExecution,
  { readonly procedure: "afterHitSaveGatedCondition" }
>;

function isAttackHitEffectSpellInvocation(
  invocation: BattleSpellProcedureExecution,
): invocation is AttackHitEffectSpellInvocation {
  return invocation.procedure === "afterHitSaveGatedCondition";
}

/** How a hit's order names the use that casts a spell on the creature hit. */
export const ATTACK_HIT_EFFECT_SPELL_USE_LABEL =
  "Cast a spell on the creature this hit struck";

const ATTACK_HIT_EFFECT_SPELL_SAVE_STEP = "save";

/**
 * The spells that act on the creature hit that the attacker can cast as this
 * weapon attack hits ({@link attackHitBonusActionSpellUses}).
 */
export function attackHitEffectSpellUses(
  input: Parameters<typeof attackHitBonusActionSpellUses>[0],
): readonly BattleProcedureExecutionRef[] {
  return attackHitBonusActionSpellUses(input, isAttackHitEffectSpellInvocation);
}

/** The input of the uses at a hit that cast a spell on the creature hit. */
export type AttackHitEffectSpellUseInput = {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  /** The spells the hit offered, as its roll settled it. */
  readonly useRefs: readonly BattleProcedureExecutionRef[];
  readonly fills: TriggeredUseFills;
  /** The table's facts for the Reaction window on a casting, once asked. */
  readonly reactionFacts: readonly BattleSpellCastReactionFact[] | undefined;
  /** Where the hit's order resumes in a spell's casting, if it does. */
  readonly spellCastResume: BattleHitSpellCastResumePoint | null;
};

/** The uses at a hit that cast a spell on the creature hit, one per spell offered. */
export function attackHitEffectSpellUseEntries(
  input: AttackHitEffectSpellUseInput,
  point: BattleAttackOutcomePoint,
): readonly TriggeredUseBodyEntry[] {
  return input.useRefs.flatMap((useRef) => {
    const invocation = attackHitEffectSpellInvocation(
      input.state,
      input.attackerId,
      useRef,
    );
    /* v8 ignore next -- @preserve -- The hit offered the use from the attacker's own spell invocations, which the hit's steps never take away. */
    if (invocation === null) return [];
    const casting: HitEffectSpellCasting = {
      casterId: input.attackerId,
      targetId: input.targetId,
      useRef,
      invocation,
      fills: input.fills,
      reactionFacts: input.reactionFacts,
      saveStep: triggeredUseFollowUp(
        point,
        useRef,
        ATTACK_HIT_EFFECT_SPELL_SAVE_STEP,
        "savingThrowOutcome",
      ),
    };
    const resume = input.spellCastResume;
    const step = resume?.useRef === useRef ? resume.step : null;
    return [
      triggeredUseEntry(
        offeredTriggeredUse({
          useRef,
          actorId: input.attackerId,
          actsOn: [input.targetId],
          label: ATTACK_HIT_EFFECT_SPELL_USE_LABEL,
        }),
        () => ({
          followUps: [casting.saveStep],
          run: hitEffectSpellCastingAt(casting, step),
        }),
      ),
    ];
  });
}

/** The spell a use at the hit casts on the creature hit, if `useRef` is one. */
export function attackHitEffectSpellInvocation(
  state: BattleState,
  casterId: CombatantId,
  useRef: BattleProcedureExecutionRef,
): AttackHitEffectSpellInvocation | null {
  const caster = state.combatants.get(casterId);
  /* v8 ignore next -- @preserve -- The hit offered the use to its attacker, a character in the battle. */
  if (!isCharacterBattleCreatureState(caster)) return null;
  const invocation = characterSpellProcedure(
    caster.origin.execution,
    useRef,
    caster,
  );
  return invocation !== undefined &&
    isAttackHitEffectSpellInvocation(invocation)
    ? invocation
    : null;
}

/** One use's casting of its spell on the creature hit. */
type HitEffectSpellCasting = {
  readonly casterId: CombatantId;
  readonly targetId: CombatantId;
  readonly useRef: BattleProcedureExecutionRef;
  readonly invocation: AttackHitEffectSpellInvocation;
  readonly fills: TriggeredUseFills;
  readonly reactionFacts: readonly BattleSpellCastReactionFact[] | undefined;
  readonly saveStep: TriggeredUseFollowUp<"savingThrowOutcome">;
};

/**
 * The use's body from where the hit's order stands in its casting (`step`, or
 * null before the casting begins).
 */
function hitEffectSpellCastingAt(
  casting: HitEffectSpellCasting,
  step: BattleHitSpellCastStep | null,
): (state: BattleState) => TriggeredUseBodyResult {
  return Match.value(step ?? "beforeCasting").pipe(
    Match.withReturnType<(state: BattleState) => TriggeredUseBodyResult>(),
    Match.when("beforeCasting", () => (state) => beginCasting(casting, state)),
    Match.when(
      "castWindowClosed",
      () => (state) => castOnTarget(casting, state),
    ),
    Match.when("cast", () => (state) => afterCasting(casting, state)),
    // A countered spell has no effect.
    Match.when("countered", () => (state) => nothingMore(state)),
    Match.exhaustive,
  );
}

function nothingMore(
  state: BattleState,
): Extract<TriggeredUseBodyResult, { readonly tag: "ok" }> {
  return { tag: "ok", state, shovePushes: [], movedCreatureIds: [] };
}

/**
 * The casting begins: first the table's facts for the Reaction window on it,
 * when someone could react to it, then that window, before the spell takes
 * effect.
 */
function beginCasting(
  casting: HitEffectSpellCasting,
  state: BattleState,
): TriggeredUseBodyResult {
  const castingCanBeInterrupted = spellCastCanTriggerSpellCastInterruption({
    casterId: casting.casterId,
    invocation: casting.invocation,
    reactors: spellCastInterruptionReactionCapableReactors(state),
  });
  if (castingCanBeInterrupted && casting.reactionFacts === undefined) {
    return {
      tag: "needsHoles",
      holes: [
        attackHitSpellCastReactionFactsHole({
          casterId: casting.casterId,
          invocation: casting.invocation,
        }),
      ],
    };
  }
  return {
    ...nothingMore(state),
    tag: "reactionTriggered",
    reactionTrigger: {
      trigger: "spellCastStep",
      windowClosesAt: "castWindowClosed",
      openWindow: (window) =>
        maybeOpenSpellCastInterruptWindowWithTriggeredSpellChoices(
          window.state,
          spellCastInterruptFrame({
            casterId: casting.casterId,
            invocation: casting.invocation,
            targetIds: [casting.targetId],
            reactionSpellTargetFacts: casting.reactionFacts ?? [],
            castingResource: { kind: "bonusAction" },
            continuation: window.continuation,
          }),
          // Each casting's window is its own, even on the replay after an
          // earlier step's window.
          undefined,
        ),
      next: (next) => castOnTarget(casting, next),
    },
  };
}

/**
 * The spell takes effect: the target makes its save, the spell's resources
 * are spent and a failed save applies its condition. Then a window for what
 * the casting triggers once it is done.
 */
function castOnTarget(
  casting: HitEffectSpellCasting,
  state: BattleState,
): TriggeredUseBodyResult {
  const savingThrow = triggeredUseFollowUpFill(casting.fills, casting.saveStep);
  return withCombatantAtPoint(
    state,
    casting.targetId,
    (target): TriggeredUseBodyResult => {
      if (savingThrow === undefined) {
        return {
          tag: "needsHoles",
          holes: [
            {
              ...afterHitSaveGatedConditionSavingThrowOutcomeHole(
                state,
                casting.casterId,
                target,
                casting.invocation,
              ),
              holeId: casting.saveStep.holeId,
              holeInstanceKey: casting.saveStep.holeInstanceKey,
            },
          ],
        };
      }
      const succeeded = targetSavingThrowSucceeded(
        savingThrow,
        casting.targetId,
      );
      if (succeeded === null) return invalidSavingThrow();
      const cast = castAfterHitSaveGatedCondition({
        input: {
          state,
          casterId: casting.casterId,
          target,
          savingThrowSucceeded: succeeded,
        },
        invocation: casting.invocation,
      });
      if (cast.tag === "invalid") {
        return { tag: "invalid", message: cast.message };
      }
      return {
        ...nothingMore(cast.state),
        tag: "reactionTriggered",
        reactionTrigger: {
          trigger: "spellCastStep",
          windowClosesAt: "cast",
          openWindow: (window) =>
            maybeOpenPostCastReadySpellCastWindow({
              state: window.state,
              subject: window.subject,
              casterId: casting.casterId,
              sourceProcedureRef: casting.useRef,
              spellProcedure: casting.invocation.procedure,
              targetIds: [casting.targetId],
              continuation: window.continuation,
            }),
          next: (next) => afterCasting(casting, next),
        },
      };
    },
  );
}

/**
 * The casting is done: a failed save is a Reaction trigger once the use has
 * run in full (ASSUMPTIONS.md A90).
 */
function afterCasting(
  casting: HitEffectSpellCasting,
  state: BattleState,
): TriggeredUseBodyResult {
  const savingThrow = triggeredUseFollowUpFill(casting.fills, casting.saveStep);
  const succeeded =
    savingThrow === undefined
      ? null
      : targetSavingThrowSucceeded(savingThrow, casting.targetId);
  /* v8 ignore next -- @preserve -- The spell was cast on this save, which the replay's fills keep. */
  if (succeeded === null) return invalidSavingThrow();
  const done = nothingMore(state);
  return succeeded ? done : afterFailedSave(done, casting.targetId);
}

/** Whether the creature hit made its save, or null when the fill is not its one save. */
function targetSavingThrowSucceeded(
  savingThrow: Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>,
  targetId: CombatantId,
): boolean | null {
  if ("area" in savingThrow.value) return null;
  const [outcome, ...others] = savingThrowOutcomesThatStand(
    savingThrow.value,
  ).outcomes;
  return outcome?.targetId === targetId && others.length === 0
    ? outcome.succeeded
    : null;
}

function invalidSavingThrow(): TriggeredUseBodyResult {
  return {
    tag: "invalid",
    message:
      "The Saving Throw of a spell cast on the creature a hit struck must be that creature's one save.",
  };
}
