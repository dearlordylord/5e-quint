// Ice Knife's attack deals its damage before its burst's saves, and each answer
// after a Reaction window replays the cast. However many Reactions open on the
// way, the attack deals its damage once and no window opens twice.
import { describe, expect, test } from "vitest";
import * as Result from "effect/Result";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  ANSWER_AHEAD_OF_QUESTION_MESSAGE,
  settleBattleRuntimeTransaction,
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  battlePendingTransactionEnvelopeForSession,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import type { BattleReadiedSpellTrigger } from "./battle-interrupt-triggers.ts";
import {
  attackRollFill,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  endTurn,
  interruptDecisionFill,
  requireCharacterSpellProcedureRefForTest,
  requireResolved,
  resolveReadySpellForTest,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  cantripSpellInvocationRef,
  combatantId,
  type BattleFill,
  type BattleHole,
  type BattleInterruptDecision,
  type BattleRuntimeSession,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import {
  rayOfFrostUnitId,
  spellCasterId as defenderId,
  spellTargetId as attackerId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const ICE_KNIFE = "ice_knife";
/** A bystander who can hold a Readied Ray of Frost. */
const watcherId = combatantId("ice-knife-reactions-watcher");
/** Another, who acts after the watcher. */
const secondWatcherId = combatantId("ice-knife-reactions-second-watcher");

/** Hits the defender's Armor Class of 12. */
const HIT = { total: 14, naturalD20: 10 } as const;
const ATTACK_DAMAGE = 1;
const BURST_DAMAGE = [1, 1] as const;
const RAY_DAMAGE = 3;

type Reactions = {
  /** The defender can cast Shield. */
  readonly shield?: true;
  /** What the watcher's Readied Ray of Frost waits for. */
  readonly watcherReadiedFor?: BattleReadiedSpellTrigger;
  /** What the second watcher's Readied Ray of Frost waits for. */
  readonly secondWatcherReadiedFor?: BattleReadiedSpellTrigger;
  /** What the defender's Readied Ray of Frost waits for. */
  readonly defenderReadiedFor?: BattleReadiedSpellTrigger;
};

/** The attacker's turn, with Ice Knife prepared. */
function iceKnifeBattle(
  reactions: Reactions,
  defenderHp?: number,
  attackerHp?: number,
): BattleRuntimeSession {
  const session = spellBattle({
    ...(defenderHp === undefined ? {} : { casterHp: defenderHp }),
    ...(attackerHp === undefined ? {} : { targetHp: attackerHp }),
    cantrips: [spellRecord(rayOfFrostUnitId)],
    extraTargetIds: [watcherId, secondWatcherId],
    extraTargetSpellcasting: wizardSpellcasting({
      cantrips: [spellRecord(rayOfFrostUnitId)],
      preparedSpells: [],
    }),
    preparedSpells: reactions.shield ? [spellRecord("shield")] : [],
    spellSlots: [{ spellLevel: 1, count: 1 }],
    targetSpellcasting: wizardSpellcasting({
      cantrips: [],
      preparedSpells: [spellRecord(ICE_KNIFE)],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    }),
  });
  const pass = (state: BattleState, actorId: CombatantId) =>
    requireResolved(endTurn({ state, actorId })).state;
  const passReadying = (
    state: BattleState,
    actorId: CombatantId,
    trigger: BattleReadiedSpellTrigger | undefined,
  ) =>
    pass(
      trigger === undefined
        ? state
        : requireResolved(
            resolveReadySpellForTest({
              state,
              actorId,
              procedureRef: requireCharacterSpellProcedureRefForTest(
                session,
                actorId,
                cantripSpellInvocationRef(
                  rayOfFrostUnitId,
                  "spellAttackDamage",
                ),
              ),
              trigger,
            }),
          ).state,
      actorId,
    );
  const watcherTurn = pass(pass(session.state, defenderId), attackerId);
  const secondWatcherTurn = passReadying(
    watcherTurn,
    watcherId,
    reactions.watcherReadiedFor,
  );
  const defenderTurn = passReadying(
    secondWatcherTurn,
    secondWatcherId,
    reactions.secondWatcherReadiedFor,
  );
  return battleRuntimeSessionForTest({
    ...session,
    state: passReadying(defenderTurn, defenderId, reactions.defenderReadiedFor),
  });
}

const DAMAGE_ROLLS: Readonly<
  Record<string, readonly (readonly number[])[] | undefined>
> = {
  "Spell damage (1d10-piercing)": [[ATTACK_DAMAGE]],
  "Spell burst damage (2d6-cold)": [BURST_DAMAGE],
  "Spell damage (1d8-cold)": [[RAY_DAMAGE]],
};

/** The answer to a question of Ice Knife's, or of the watcher's ray. */
function answerTo(
  hole: BattleHole,
  casterId: CombatantId,
  targetId: CombatantId,
): BattleFill {
  if (hole.kind === "targetChoice") {
    return spellTargetFill(hole, ICE_KNIFE, casterId, targetId);
  }
  if (hole.kind === "attackRoll") return attackRollFill(hole, HIT);
  if (hole.kind === "savingThrowOutcome") {
    return savingThrowOutcomeFill(hole, [{ targetId, succeeded: false }]);
  }
  if (hole.kind === "concentrationSavingThrow") {
    return concentrationSavingThrowFill(hole, true);
  }
  const rolls =
    hole.kind === "rolledDice" ? DAMAGE_ROLLS[hole.label] : undefined;
  if (rolls === undefined) {
    throw new Error(`Unexpected question: ${hole.label}.`);
  }
  return damageRollFillWithGroups(hole, rolls);
}

type Window = Extract<BattleHole, { readonly kind: "interruptDecision" }>;

/** More questions than any cast here asks, so a repeated window ends the test. */
const QUESTION_LIMIT = 24;

/**
 * Casts Ice Knife at the defender, who fails the burst's save, answering each
 * Reaction window with `decide`. A released ray goes for `rayTargetId`.
 */
function castIceKnife(
  session: BattleRuntimeSession,
  decide: (window: Window, state: BattleState) => BattleInterruptDecision,
  rayTargetId: CombatantId = defenderId,
  options: {
    readonly roundTrip?: boolean;
    readonly initialFills?: readonly BattleFill[];
    /** Sent together at the first question after a Reaction window. */
    readonly answersAfterWindow?: readonly BattleFill[];
    readonly observeAnswer?: (fill: BattleFill) => void;
    readonly concentration?: (
      hole: Extract<BattleHole, { kind: "concentrationSavingThrow" }>,
    ) => boolean;
    readonly observeFinalState?: (state: BattleState) => void;
    readonly tamper?: (
      saved: Parameters<typeof restoreBattleRuntimeContinuation>[0],
    ) => void;
  } = {},
) {
  const { subject } = spellAct({ session, spellId: ICE_KNIFE });
  const windows: Window["trigger"][] = [];
  const answersOnceClosed = (open: BattleHole) => {
    const { answersAfterWindow = [] } = options;
    const next = answersAfterWindow.findIndex(
      ({ holeId }) => holeId === open.holeId,
    );
    return windows.length === 0 || next === -1
      ? undefined
      : answersAfterWindow.slice(next);
  };
  let latest: BattleRuntimeTransactionResult = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: {
      kind: "ordinarySubject",
      subject,
      fills: options.initialFills ?? [],
    },
  });
  for (
    let asked = 0;
    latest.tag === "needsHoles" && asked < QUESTION_LIMIT;
    asked++
  ) {
    if (options.roundTrip) latest = roundTripPending(latest, options.tamper);
    const { envelope, session: current } = latest.resolution;
    const { frontier } = envelope;
    if (frontier.kind === "interruptDecision") {
      windows.push(frontier.decisionHole.trigger);
    }
    latest = settleBattleRuntimeTransaction({
      session: current,
      transaction: latest.transaction,
      operation:
        frontier.kind === "interruptDecision"
          ? {
              kind: "interruptDecision",
              fill: interruptDecisionFill(
                frontier.decisionHole,
                decide(frontier.decisionHole, current.state),
              ),
            }
          : {
              kind: "ordinarySubject",
              subject: frontier.replaySubject,
              fills: answersOnceClosed(frontier.holes[0]) ?? [
                recordAnswer(
                  frontier.holes[0].kind === "concentrationSavingThrow" &&
                    options.concentration !== undefined
                    ? concentrationSavingThrowFill(
                        frontier.holes[0],
                        options.concentration(frontier.holes[0]),
                      )
                    : frontier.replaySubject.tag === "runtimeCommand"
                      ? answerTo(frontier.holes[0], watcherId, rayTargetId)
                      : answerTo(frontier.holes[0], attackerId, defenderId),
                  options.observeAnswer,
                ),
              ],
            },
    });
  }
  if (latest.tag === "invalid")
    throw new Error(
      JSON.stringify({
        reason: latest.resolution.reason,
        message: latest.resolution.message,
      }),
    );
  options.observeFinalState?.(latest.resolution.session.state);
  return {
    outcome: latest.tag,
    windows,
    damage:
      hitPoints(session.state) - hitPoints(latest.resolution.session.state),
  };
}

function recordAnswer(
  fill: BattleFill,
  observe?: (fill: BattleFill) => void,
): BattleFill {
  observe?.(fill);
  return fill;
}

function hitPoints(state: BattleState): number {
  const defender = state.combatants.get(defenderId);
  if (defender === undefined) throw new Error("Expected the defender.");
  return Number(defender.hp);
}

function roundTripPending(
  result: Extract<BattleRuntimeTransactionResult, { tag: "needsHoles" }>,
  tamper?: (
    saved: Parameters<typeof restoreBattleRuntimeContinuation>[0],
  ) => void,
): Extract<BattleRuntimeTransactionResult, { tag: "needsHoles" }> {
  const retained = retainBattleRuntimeContinuation(
    result.resolution.session,
    result.transaction,
  );
  if (Result.isFailure(retained)) throw new Error(retained.failure);
  tamper?.(retained.success);
  const restored = restoreBattleRuntimeContinuation(
    JSON.parse(
      JSON.stringify(retained.success, (_key, value) =>
        value instanceof Map
          ? { testMapEntries: [...value] }
          : value instanceof Set
            ? { testSetValues: [...value] }
            : value,
      ),
      (_key, value) =>
        value?.testMapEntries !== undefined
          ? new Map(value.testMapEntries)
          : value?.testSetValues !== undefined
            ? new Set(value.testSetValues)
            : value,
    ),
  );
  if (Result.isFailure(restored)) throw new Error(restored.failure);
  if (restored.success.transaction === null)
    throw new Error("Expected pending cast after JSON restore.");
  const envelope = battlePendingTransactionEnvelopeForSession(
    restored.success.transaction,
    restored.success.session,
  );
  if (envelope.tag !== "valid")
    throw new Error("Expected the restored cast's frontier.");
  if (envelope.envelope.frontier.kind === "acts")
    throw new Error("Expected the pending cast to keep its question.");
  return {
    ...result,
    transaction: restored.success.transaction,
    resolution: {
      ...result.resolution,
      session: restored.success.session,
      envelope: { ...envelope.envelope, frontier: envelope.envelope.frontier },
    },
  };
}

function decline(window: Window): BattleInterruptDecision {
  const responderId = window.eligibleResponders[0];
  if (responderId === undefined) throw new Error("Expected a responder.");
  return { kind: "decline", responderId };
}

function releaseRay(state: BattleState): BattleInterruptDecision {
  const readied = state.readiedSpells.get(watcherId);
  if (readied === undefined) throw new Error("Expected the Readied ray.");
  return {
    kind: "resolve",
    responderId: watcherId,
    choice: {
      kind: "releaseReadiedSpell",
      procedureRef: readied.procedureRef,
      fills: [],
    },
  };
}

const SPELL_DAMAGE = ATTACK_DAMAGE + BURST_DAMAGE[0] + BURST_DAMAGE[1];

describe("Reactions to Ice Knife", () => {
  // Once the window on the casting has closed, nothing comes between the answers.
  test("batched burst answers keep separate hit and burst concentration receipts, but not from before a window", () => {
    const answers: BattleFill[] = [];
    const sequential = castIceKnife(
      iceKnifeBattle({ defenderReadiedFor: "spellCast" }),
      decline,
      defenderId,
      { observeAnswer: (fill) => answers.push(fill) },
    );
    expect(
      answers.filter((fill) => fill.kind === "concentrationSavingThrow"),
    ).toHaveLength(2);
    expect(() =>
      castIceKnife(
        iceKnifeBattle({ defenderReadiedFor: "spellCast" }),
        decline,
        defenderId,
        { initialFills: answers },
      ),
    ).toThrow(ANSWER_AHEAD_OF_QUESTION_MESSAGE);
    const batched = castIceKnife(
      iceKnifeBattle({ defenderReadiedFor: "spellCast" }),
      decline,
      defenderId,
      { answersAfterWindow: answers, roundTrip: true },
    );
    expect(batched).toEqual(sequential);
    expect(batched.damage).toBe(SPELL_DAMAGE);
  });

  test.each([
    { name: "no Reactions", reactions: {}, windows: [] },
    {
      name: "the hit",
      reactions: { shield: true },
      windows: ["attackHit"],
    },
    {
      name: "the failed save",
      reactions: { watcherReadiedFor: "saveFailed" },
      windows: ["saveFailed"],
    },
    {
      name: "the hit and the failed save",
      reactions: { shield: true, watcherReadiedFor: "saveFailed" },
      windows: ["attackHit", "saveFailed"],
    },
    {
      name: "the casting and the hit",
      reactions: { shield: true, watcherReadiedFor: "spellCast" },
      windows: ["spellCast", "attackHit"],
    },
    {
      name: "the casting and the failed save",
      reactions: {
        watcherReadiedFor: "saveFailed",
        defenderReadiedFor: "spellCast",
      },
      windows: ["spellCast", "saveFailed"],
    },
  ] satisfies readonly {
    readonly name: string;
    readonly reactions: Reactions;
    readonly windows: readonly Window["trigger"][];
  }[])(
    "deals its damage once after declined Reactions: $name",
    ({ reactions, windows }) => {
      expect(castIceKnife(iceKnifeBattle(reactions), decline)).toEqual({
        outcome: "settled",
        windows,
        damage: SPELL_DAMAGE,
      });
    },
  );

  test("deals its damage once around a Reaction taken at the failed save", () => {
    expect(
      castIceKnife(
        iceKnifeBattle({ watcherReadiedFor: "saveFailed" }),
        (_window, state) => releaseRay(state),
      ),
    ).toEqual({
      outcome: "settled",
      windows: ["saveFailed"],
      damage: SPELL_DAMAGE + RAY_DAMAGE,
    });
  });

  test("a failed-save Reaction sees the attack damage already settled", () => {
    const reactionHitPoints: number[] = [];
    const result = castIceKnife(
      iceKnifeBattle({ watcherReadiedFor: "saveFailed" }),
      (_window, state) => {
        reactionHitPoints.push(hitPoints(state));
        return releaseRay(state);
      },
    );
    expect(reactionHitPoints).toEqual([11]);
    expect(result).toEqual({
      outcome: "settled",
      windows: ["saveFailed"],
      damage: SPELL_DAMAGE + RAY_DAMAGE,
    });
  });

  test("retains settled attack damage through JSON restore before a failed-save Reaction", () => {
    const seen: number[] = [];
    expect(
      castIceKnife(
        iceKnifeBattle({ watcherReadiedFor: "saveFailed" }),
        (_window, state) => {
          seen.push(hitPoints(state));
          return releaseRay(state);
        },
        defenderId,
        { roundTrip: true },
      ),
    ).toEqual({
      outcome: "settled",
      windows: ["saveFailed"],
      damage: SPELL_DAMAGE + RAY_DAMAGE,
    });
    expect(seen).toEqual([11]);
  });

  test("settles attack Concentration before the burst's failed save", () => {
    const seen: number[] = [];
    const result = castIceKnife(
      iceKnifeBattle({
        defenderReadiedFor: "spellCast",
        watcherReadiedFor: "saveFailed",
      }),
      (window, state) => {
        if (window.trigger === "spellCast") return decline(window);
        expect(state.combatants.get(defenderId)?.concentration).toBeNull();
        expect(state.readiedSpells.has(defenderId)).toBe(false);
        return decline(window);
      },
      defenderId,
      {
        roundTrip: true,
        concentration: (hole) => {
          seen.push(Number(hole.damageAmount));
          return false;
        },
      },
    );
    expect(result).toEqual({
      outcome: "settled",
      windows: ["spellCast", "saveFailed"],
      damage: SPELL_DAMAGE,
    });
    expect(seen).toEqual([ATTACK_DAMAGE]);
  });

  test("a surviving Concentration makes separate saves for the hit and the burst", () => {
    const holes: string[] = [];
    const damages: number[] = [];
    const result = castIceKnife(
      iceKnifeBattle({ defenderReadiedFor: "spellCast" }),
      decline,
      defenderId,
      {
        roundTrip: true,
        concentration: (hole) => {
          holes.push(String(hole.holeId));
          damages.push(Number(hole.damageAmount));
          return true;
        },
      },
    );
    expect(result).toEqual({
      outcome: "settled",
      windows: ["spellCast"],
      damage: SPELL_DAMAGE,
    });
    expect(damages).toEqual([ATTACK_DAMAGE, BURST_DAMAGE[0] + BURST_DAMAGE[1]]);
    expect(new Set(holes).size).toBe(2);
  });

  test("the attack's after-damage Reaction settles before the burst's failed-save Reaction", () => {
    const seen: number[] = [];
    const result = castIceKnife(
      iceKnifeBattle({
        watcherReadiedFor: "afterDamage",
        secondWatcherReadiedFor: "saveFailed",
      }),
      (window, state) => {
        seen.push(hitPoints(state));
        return window.trigger === "afterDamage"
          ? releaseRay(state)
          : decline(window);
      },
      defenderId,
      {
        roundTrip: true,
        observeFinalState: (state) => {
          const actor = state.combatants.get(attackerId);
          expect(actor?.origin.kind).toBe("character");
          if (actor?.origin.kind !== "character")
            throw new Error("Expected spellcaster.");
          expect(actor.origin.spellcasting?.spellSlots).toMatchObject([
            { expended: 1 },
          ]);
          expect(state.currentTurnResources.actionTakenThisTurn).toBe(true);
          expect(state.combatants.get(watcherId)?.reactionAvailable).toBe(
            false,
          );
        },
      },
    );
    expect(result).toEqual({
      outcome: "settled",
      windows: ["afterDamage", "saveFailed"],
      damage: SPELL_DAMAGE + RAY_DAMAGE,
    });
    expect(seen).toEqual([11, 8]);
  });

  test("the burst finishes after an after-damage Reaction drops its caster", () => {
    const result = castIceKnife(
      iceKnifeBattle(
        { watcherReadiedFor: "afterDamage" },
        undefined,
        RAY_DAMAGE,
      ),
      (_window, state) => releaseRay(state),
      attackerId,
      {
        roundTrip: true,
        observeFinalState: (state) => {
          expect(Number(state.combatants.get(attackerId)?.hp)).toBe(0);
          expect(state.currentTurnResources.actionTakenThisTurn).toBe(true);
          const actor = state.combatants.get(attackerId);
          if (actor?.origin.kind !== "character")
            throw new Error("Expected original caster.");
          expect(actor.origin.spellcasting?.spellSlots).toMatchObject([
            { expended: 1 },
          ]);
        },
      },
    );
    expect(result).toEqual({
      outcome: "settled",
      windows: ["afterDamage"],
      damage: SPELL_DAMAGE,
    });
  });

  test.each([
    [
      "empty attack prefix",
      (progress: object) => Object.assign(progress, { fills: [] }),
      /accepted answers/,
    ],
    [
      "missing attack roll",
      (progress: object) => {
        const evidence = progress as { fills: readonly BattleFill[] };
        Object.assign(progress, {
          fills: evidence.fills.filter((fill) => fill.kind !== "attackRoll"),
        });
      },
      /accepted target and attack roll/,
    ],
    [
      "missing hit damage roll",
      (progress: object) => {
        const evidence = progress as {
          fills: readonly BattleFill[];
          attackOutcome: { kind: "hit"; damageRoll: BattleFill };
        };
        Object.assign(progress, {
          fills: evidence.fills.filter(
            (fill) => fill.holeId !== evidence.attackOutcome.damageRoll.holeId,
          ),
        });
      },
      /accepted attack damage roll/,
    ],
    [
      "wrong target",
      (progress: object) => Object.assign(progress, { targetId: watcherId }),
      /accepted target/,
    ],
    [
      "wrong source",
      (progress: object) =>
        Object.assign(progress, { sourceProcedureRef: "forged-procedure" }),
      /spell subject|spell source/,
    ],
    [
      "wrong resource",
      (progress: object) =>
        Object.assign(progress, {
          resource: { tag: "spellSlot", slotLevel: 2 },
        }),
      /spell source and resource/,
    ],
  ] as const)(
    "refuses restored settled attack evidence with %s",
    (_name, tamper, message) => {
      expect(() =>
        castIceKnife(
          iceKnifeBattle({ watcherReadiedFor: "saveFailed" }),
          decline,
          defenderId,
          {
            roundTrip: true,
            tamper: (saved) => {
              for (const session of saved.sessions) {
                const phase = session.state.subjectResolutionPhase;
                if (
                  phase.kind === "subjectContinuation" &&
                  phase.acceptedAttackBurstAttack !== undefined
                )
                  tamper(phase.acceptedAttackBurstAttack);
              }
            },
          },
        ),
      ).toThrow(message);
    },
  );

  describe("when the attack knocks the defender out", () => {
    test("the failed save offers the defender no Reaction", () => {
      expect(
        castIceKnife(
          iceKnifeBattle({ defenderReadiedFor: "saveFailed" }, ATTACK_DAMAGE),
          decline,
        ),
      ).toEqual({ outcome: "settled", windows: [], damage: ATTACK_DAMAGE });
    });

    test("nor after another creature's Reaction to it", () => {
      const offered: (readonly CombatantId[])[] = [];
      const { outcome, damage } = castIceKnife(
        iceKnifeBattle(
          {
            watcherReadiedFor: "saveFailed",
            secondWatcherReadiedFor: "saveFailed",
            defenderReadiedFor: "saveFailed",
          },
          ATTACK_DAMAGE,
        ),
        (window, state) => {
          offered.push(window.eligibleResponders);
          return offered.length === 1 ? releaseRay(state) : decline(window);
        },
        attackerId,
      );
      expect({ outcome, damage }).toEqual({
        outcome: "settled",
        damage: ATTACK_DAMAGE,
      });
      expect(offered).toEqual([
        [watcherId, secondWatcherId],
        [secondWatcherId],
      ]);
    });
  });
});
