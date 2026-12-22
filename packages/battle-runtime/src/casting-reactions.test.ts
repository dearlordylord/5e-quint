// The Reactions to a spell's casting come first, and each answer after a
// Reaction window replays the cast. A replay from a later window (the hit's or
// the failed save's) must not ask for the Reactions to the casting again: the
// two windows would then open in turn without end.
import { describe, expect, test } from "vitest";
import { SPELL_CAST_REACTION_FACTS_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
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
  spellCasterId as casterId,
  spellTargetId as defenderId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  counterspellSeesCasterFact,
  spellBattle,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

type Cantrip = "fire_bolt" | "sacred_flame";

/** Bystanders who can each hold a Readied Ray of Frost. */
const castingWatcherId = combatantId("casting-reactions-casting-watcher");
const saveWatcherId = combatantId("casting-reactions-save-watcher");

/** Every damage die shows this. */
const DIE = 2;

/**
 * The caster's turn, with the cantrip known. The defender can cast Shield and
 * Counterspell; each bystander in `readied` holds Ray of Frost for its trigger.
 */
function castingBattle(
  cantrip: Cantrip,
  readied: ReadonlyMap<CombatantId, BattleReadiedSpellTrigger>,
): BattleRuntimeSession {
  const session = spellBattle({
    cantrips: [spellRecord(cantrip)],
    targetSpellcasting: wizardSpellcasting({
      cantrips: [],
      preparedSpells: [spellRecord("shield"), spellRecord("counterspell")],
      spellSlots: [
        { spellLevel: 1, count: 1 },
        { spellLevel: 3, count: 1 },
      ],
    }),
    extraTargetIds: [saveWatcherId, castingWatcherId],
    extraTargetSpellcasting: wizardSpellcasting({
      cantrips: [spellRecord(rayOfFrostUnitId)],
      preparedSpells: [],
    }),
  });
  const pass = (state: BattleState, actorId: CombatantId) =>
    requireResolved(endTurn({ state, actorId })).state;
  // The ray Readied for a casting comes last: Readying another spell is one.
  const state = [saveWatcherId, castingWatcherId].reduce(
    (turn, watcherId) => {
      const trigger = readied.get(watcherId);
      if (trigger === undefined) return pass(turn, watcherId);
      const ready = resolveReadySpellForTest({
        state: turn,
        actorId: watcherId,
        procedureRef: requireCharacterSpellProcedureRefForTest(
          session,
          watcherId,
          cantripSpellInvocationRef(rayOfFrostUnitId, "spellAttackDamage"),
        ),
        trigger,
      });
      return pass(requireResolved(ready).state, watcherId);
    },
    pass(pass(session.state, casterId), defenderId),
  );
  return battleRuntimeSessionForTest({ ...session, state });
}

/** The answer to a question of the cantrip's, or of a bystander's ray. */
function answerTo(hole: BattleHole, attackerId: CombatantId): BattleFill {
  switch (hole.kind) {
    case "targetChoice":
      return spellTargetFill(hole, "", attackerId, defenderId);
    case "attackRoll":
      return attackRollFill(hole, { total: 16, naturalD20: 10 });
    case "savingThrowOutcome":
      return savingThrowOutcomeFill(hole, [
        { targetId: defenderId, succeeded: false },
      ]);
    case "rolledDice":
      return damageRollFillWithGroups(hole, [[DIE]]);
    default:
      throw new Error(`Unexpected question: ${hole.kind}.`);
  }
}

type Window = Extract<BattleHole, { readonly kind: "interruptDecision" }>;

/** More questions than any cast here asks, so a repeated window ends the test. */
const QUESTION_LIMIT = 12;

/**
 * Casts the cantrip at the defender, whom it hits or who fails its save,
 * answering each Reaction window with `decide`.
 */
function castCantrip(input: {
  readonly cantrip: Cantrip;
  readonly readied?: ReadonlyMap<CombatantId, BattleReadiedSpellTrigger>;
  /** Whether the defender sees the casting, so can cast Counterspell at it. */
  readonly defenderSeesCasting?: true;
  readonly decide?: (
    window: Window,
    state: BattleState,
  ) => BattleInterruptDecision;
}) {
  const session = castingBattle(input.cantrip, input.readied ?? new Map());
  const decide = input.decide ?? decline;
  const { subject } = spellAct({ session, spellId: input.cantrip });
  const windows: Window["trigger"][] = [];
  let latest: BattleRuntimeTransactionResult = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: {
      kind: "ordinarySubject",
      subject,
      fills: input.defenderSeesCasting
        ? [
            {
              kind: "targetSpatialFacts",
              holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID,
              spatialFacts: [counterspellSeesCasterFact(session)],
            },
          ]
        : [],
    },
  });
  for (
    let asked = 0;
    latest.tag === "needsHoles" && asked < QUESTION_LIMIT;
    asked++
  ) {
    const { frontier } = latest.resolution.envelope;
    let operation: BattleRuntimeTransactionOperation;
    if (frontier.kind === "interruptDecision") {
      const window = frontier.decisionHole;
      windows.push(window.trigger);
      operation = {
        kind: "interruptDecision",
        fill: interruptDecisionFill(
          window,
          decide(window, latest.resolution.session.state),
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
            asker.tag === "runtimeCommand" ? castingWatcherId : casterId,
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
  const hitPoints = (state: BattleState) =>
    Number(requireCombatant(state, defenderId).hp);
  return {
    outcome: latest.tag,
    windows,
    damage:
      hitPoints(session.state) - hitPoints(latest.resolution.session.state),
  };
}

function decline(window: Window): BattleInterruptDecision {
  const [responderId] = window.eligibleResponders;
  if (responderId === undefined) throw new Error("Expected a responder.");
  return { kind: "decline", responderId };
}

function releaseRayAtCasting(
  window: Window,
  state: BattleState,
): BattleInterruptDecision {
  if (window.trigger !== "spellCast") return decline(window);
  const readied = state.readiedSpells.get(castingWatcherId);
  if (readied === undefined) throw new Error("Expected the Readied ray.");
  return {
    kind: "resolve",
    responderId: castingWatcherId,
    choice: {
      kind: "releaseReadiedSpell",
      procedureRef: readied.procedureRef,
      fills: [],
    },
  };
}

describe("Reactions to a casting and to what the spell does", () => {
  test.each([
    { cantrip: "fire_bolt", later: "attackHit" },
    { cantrip: "sacred_flame", later: "saveFailed" },
  ] satisfies readonly {
    readonly cantrip: Cantrip;
    readonly later: Window["trigger"];
  }[])(
    "each open once when all are declined: $cantrip",
    ({ cantrip, later }) => {
      expect(
        castCantrip({
          cantrip,
          readied: new Map([
            [saveWatcherId, "saveFailed"],
            [castingWatcherId, "spellCast"],
          ]),
        }),
      ).toEqual({
        outcome: "settled",
        windows: ["spellCast", later],
        damage: DIE,
      });
    },
  );

  test("each open once when one creature declines Counterspell, then Shield", () => {
    expect(
      castCantrip({ cantrip: "fire_bolt", defenderSeesCasting: true }),
    ).toEqual({
      outcome: "settled",
      windows: ["spellCast", "attackHit"],
      damage: DIE,
    });
  });

  test("each open once when a spell released at the casting hits first", () => {
    expect(
      castCantrip({
        cantrip: "fire_bolt",
        readied: new Map([[castingWatcherId, "spellCast"]]),
        decide: releaseRayAtCasting,
      }),
    ).toEqual({
      outcome: "settled",
      windows: ["spellCast", "attackHit"],
      damage: DIE + DIE,
    });
  });
});
