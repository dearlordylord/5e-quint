// Ice Knife's attack deals its damage before its burst's saves, and each answer
// after a Reaction window replays the cast. However many Reactions open on the
// way, the attack deals its damage once and no window opens twice.
import { describe, expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionOperation,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import type { BattleReadiedSpellTrigger } from "./battle-interrupt-triggers.ts";
import {
  attackRollFill,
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

/** Hits the defender's Armor Class of 12. */
const HIT = { total: 14, naturalD20: 10 } as const;
const ATTACK_DAMAGE = 1;
const BURST_DAMAGE = [1, 1] as const;
const RAY_DAMAGE = 3;

/**
 * The attacker's turn, with Ice Knife prepared. The defender can cast Shield
 * when `shield` is set, and the watcher holds Ray of Frost for `readiedFor`.
 */
function iceKnifeBattle(reactions: {
  readonly shield?: true;
  readonly readiedFor?: BattleReadiedSpellTrigger;
}): BattleRuntimeSession {
  const session = spellBattle({
    extraTargetIds: [watcherId],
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
  const attackerTurn = pass(session.state, defenderId);
  if (reactions.readiedFor === undefined) {
    return battleRuntimeSessionForTest({ ...session, state: attackerTurn });
  }
  const readied = requireResolved(
    resolveReadySpellForTest({
      state: pass(attackerTurn, attackerId),
      actorId: watcherId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        watcherId,
        cantripSpellInvocationRef(rayOfFrostUnitId, "spellAttackDamage"),
      ),
      trigger: reactions.readiedFor,
    }),
  );
  return battleRuntimeSessionForTest({
    ...session,
    state: pass(pass(readied.state, watcherId), defenderId),
  });
}

function damageGroups(
  hole: Extract<BattleHole, { readonly kind: "rolledDice" }>,
): readonly (readonly number[])[] {
  switch (hole.label) {
    case "Spell damage (1d10-piercing)":
      return [[ATTACK_DAMAGE]];
    case "Spell burst damage (2d6-cold)":
      return [BURST_DAMAGE];
    case "Spell damage (1d8-cold)":
      return [[RAY_DAMAGE]];
    default:
      throw new Error(`Unexpected damage roll: ${hole.label}.`);
  }
}

/** The answer to a question of Ice Knife's, or of the watcher's ray. */
function answerTo(hole: BattleHole, casterId: CombatantId): BattleFill {
  switch (hole.kind) {
    case "targetChoice":
      return spellTargetFill(hole, ICE_KNIFE, casterId, defenderId);
    case "attackRoll":
      return attackRollFill(hole, HIT);
    case "savingThrowOutcome":
      return savingThrowOutcomeFill(hole, [
        { targetId: defenderId, succeeded: false },
      ]);
    case "rolledDice":
      return damageRollFillWithGroups(hole, damageGroups(hole));
    default:
      throw new Error(`Unexpected question: ${hole.kind}.`);
  }
}

type Window = Extract<BattleHole, { readonly kind: "interruptDecision" }>;

/** More questions than any cast here asks, so a repeated window ends the test. */
const QUESTION_LIMIT = 12;

/**
 * Casts Ice Knife at the defender, who fails the burst's save, answering each
 * Reaction window with `decide`.
 */
function castIceKnife(
  session: BattleRuntimeSession,
  decide: (window: Window, state: BattleState) => BattleInterruptDecision,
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
    const { frontier } = latest.resolution.envelope;
    let operation: BattleRuntimeTransactionOperation;
    if (frontier.kind === "interruptDecision") {
      windows.push(frontier.decisionHole.trigger);
      operation = {
        kind: "interruptDecision",
        fill: interruptDecisionFill(
          frontier.decisionHole,
          decide(frontier.decisionHole, latest.resolution.session.state),
        ),
      };
    } else {
      const asker = frontier.replaySubject;
      operation = {
        kind: "ordinarySubject",
        subject: asker,
        fills: [
          answerTo(
            frontier.holes[0],
            asker.tag === "runtimeCommand" ? watcherId : attackerId,
          ),
        ],
      };
    }
    latest = settleBattleRuntimeTransaction({
      session: latest.resolution.session,
      transaction: latest.transaction,
      operation,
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
  return {
    kind: "decline",
    responderId: window.trigger === "attackHit" ? defenderId : watcherId,
  };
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
      reactions: { readiedFor: "saveFailed" },
      windows: ["saveFailed"],
    },
    {
      name: "the hit and the failed save",
      reactions: { shield: true, readiedFor: "saveFailed" },
      windows: ["attackHit", "saveFailed"],
    },
    {
      name: "the casting and the hit",
      reactions: { shield: true, readiedFor: "spellCast" },
      windows: ["spellCast", "attackHit"],
    },
  ] satisfies readonly {
    readonly name: string;
    readonly reactions: Parameters<typeof iceKnifeBattle>[0];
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
        iceKnifeBattle({ readiedFor: "saveFailed" }),
        (_window, state) => releaseRay(state),
      ),
    ).toEqual({
      outcome: "settled",
      windows: ["saveFailed"],
      damage: SPELL_DAMAGE + RAY_DAMAGE,
    });
  });
});
