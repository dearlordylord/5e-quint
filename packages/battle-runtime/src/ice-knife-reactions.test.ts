// Ice Knife's attack deals its damage before its burst's saves, and each answer
// after a Reaction window replays the cast. However many Reactions open on the
// way, the attack deals its damage once and no window opens twice.
import { describe, expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  settleBattleRuntimeTransaction,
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
): BattleRuntimeSession {
  const session = spellBattle({
    ...(defenderHp === undefined ? {} : { casterHp: defenderHp }),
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
    return savingThrowOutcomeFill(hole, [
      { targetId: defenderId, succeeded: false },
    ]);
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
const QUESTION_LIMIT = 12;

/**
 * Casts Ice Knife at the defender, who fails the burst's save, answering each
 * Reaction window with `decide`. A released ray goes for `rayTargetId`.
 */
function castIceKnife(
  session: BattleRuntimeSession,
  decide: (window: Window, state: BattleState) => BattleInterruptDecision,
  rayTargetId: CombatantId = defenderId,
) {
  const { subject } = spellAct({ session, spellId: ICE_KNIFE });
  const windows: Window["trigger"][] = [];
  let latest: BattleRuntimeTransactionResult = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: { kind: "ordinarySubject", subject, fills: [] },
  });
  for (
    let asked = 0;
    latest.tag === "needsHoles" && asked < QUESTION_LIMIT;
    asked++
  ) {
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
              fills: [
                frontier.replaySubject.tag === "runtimeCommand"
                  ? answerTo(frontier.holes[0], watcherId, rayTargetId)
                  : answerTo(frontier.holes[0], attackerId, defenderId),
              ],
            },
    });
  }
  return {
    outcome: latest.tag,
    windows,
    damage:
      hitPoints(session.state) - hitPoints(latest.resolution.session.state),
  };
}

function hitPoints(state: BattleState): number {
  const defender = state.combatants.get(defenderId);
  if (defender === undefined) throw new Error("Expected the defender.");
  return Number(defender.hp);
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
