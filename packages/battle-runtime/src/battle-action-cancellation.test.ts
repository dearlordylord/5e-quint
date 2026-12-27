import { movementFeet } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  battlePendingActionCancellationForSession,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  attackInitialTargetHole,
  attackRollFill,
  attackRollHoleAfterTarget,
  battleId,
  battleRuntimeContextForStateForTest,
  characterSeed,
  combatantId,
  cuttingWordsAttackOnlyUnit,
  cuttingWordsResource,
  fighterAttackSubject,
  fighterId,
  findAct,
  goblinAttacksReactionModifierCharacter,
  goblinScimitarHitReactionSetup,
  goblinId,
  endTurn,
  interruptDecisionFill,
  movementFill,
  requireResolved,
  resolveBattleSubject,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
  testMovementPath,
} from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { potionBattleFixture } from "./battle-reducer/held-potion.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleRuntimeSession,
  BattleSubject,
  CombatantId,
} from "./index.ts";
import {
  moonbeamUnitId,
  spellCasterId,
  spellTargetId,
  spikeGrowthAreaId,
  spikeGrowthUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  moonbeamAreaFill,
  moonbeamEndTurnSaveAct,
  spellAct,
  spellTargetListFill,
  spikeGrowthAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

function pending(result: BattleRuntimeTransactionResult) {
  if (result.tag !== "needsHoles")
    throw new Error(
      `Expected pending action, got ${result.tag}${result.tag === "invalid" ? ": " + result.resolution.message : ""}`,
    );
  return result;
}

function savedAndRestored({
  resolution,
  transaction,
}: ReturnType<typeof pending>) {
  const saved = retainBattleRuntimeContinuation(
    resolution.session,
    transaction,
  );
  if (Result.isFailure(saved)) throw new Error(saved.failure);
  const restored = restoreBattleRuntimeContinuation(
    structuredClone(saved.success),
  );
  if (Result.isFailure(restored)) throw new Error(restored.failure);
  return restored.success;
}

function selectAttack() {
  const session = startBattleSessionRight({
    battleId: battleId("synthetic-cancel-runtime"),
    combatants: [
      characterSeed({ initiative: 20 }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
  const subject = fighterAttackSubject(session.state);
  const selection = pending(
    settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: { kind: "ordinarySubject", subject, fills: [] },
    }),
  );
  return { session, subject, selection };
}

describe("Battle pending action cancellation safety", () => {
  test("offers cancellation only for the owning action", () => {
    const { session, selection } = selectAttack();
    const other = selectAttack();
    expect(
      battlePendingActionCancellationForSession(selection.transaction, session),
    ).toEqual({ kind: "available" });
    expect(battlePendingActionCancellationForSession(null, session)).toEqual({
      kind: "unavailable",
      reason: "noPendingTransaction",
    });
    expect(
      battlePendingActionCancellationForSession(
        structuredClone(selection.transaction),
        session,
      ),
    ).toEqual({ kind: "unavailable", reason: "foreignTransaction" });
    expect(
      battlePendingActionCancellationForSession(
        selection.transaction,
        other.session,
      ),
    ).toEqual({ kind: "unavailable", reason: "transactionSessionMismatch" });
  });

  test("offers cancellation after a chosen target and refuses it after the attack roll", () => {
    const { session, subject, selection } = selectAttack();
    const target = attackInitialTargetHole(session.state, subject);
    const answer = (
      transaction: typeof selection.transaction,
      fill: BattleFill,
    ) =>
      pending(
        settleBattleRuntimeTransaction({
          session,
          transaction,
          operation: { kind: "ordinarySubject", subject, fills: [fill] },
        }),
      );
    const aimed = answer(selection.transaction, targetFill(target, goblinId));
    expect(aimed.resolution.session).toBe(session);
    expect(
      battlePendingActionCancellationForSession(aimed.transaction, session),
    ).toEqual({ kind: "available" });
    const restored = savedAndRestored(aimed);
    expect(
      battlePendingActionCancellationForSession(
        restored.transaction,
        restored.session,
      ),
    ).toEqual({ kind: "available" });
    expect(restored.session.state).toEqual(session.state);

    const rolled = answer(
      aimed.transaction,
      attackRollFill(attackRollHoleAfterTarget(session.state, target), {
        total: 20,
        naturalD20: 15,
      }),
    );
    expect(rolled.resolution.session).toBe(session);
    expect(
      battlePendingActionCancellationForSession(rolled.transaction, session),
    ).toEqual({ kind: "unavailable", reason: "acceptedOutcome" });
  });

  test("offers cancellation for a move its player chose", () => {
    const { session } = selectAttack();
    const move = findAct(session, {
      tag: "runtimeCommand",
      command: "move",
      actorId: fighterId,
    });
    const selection = pending(
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject: move.subject,
          fills: [],
        },
      }),
    );
    expect(
      battlePendingActionCancellationForSession(selection.transaction, session),
    ).toEqual({ kind: "available" });
  });

  test("keeps turn-boundary continuations outside selection cancellation", () => {
    const session = startBattleSessionRight({
      battleId: battleId("synthetic-cancel-turn-boundary"),
      combatants: [
        characterSeed({ initiative: 20 }),
        characterSeed({
          combatantId: combatantId("synthetic-dying-fighter"),
          displayName: "Synthetic Dying Fighter",
          initiative: 10,
          currentHp: 0,
          attack: null,
        }),
      ],
    });
    const deathSave = pending(
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject: {
            tag: "runtimeCommand",
            actorId: fighterId,
            command: "endTurn",
          },
          fills: [],
        },
      }),
    );
    expect(
      battlePendingActionCancellationForSession(
        deathSave.transaction,
        deathSave.resolution.session,
      ),
    ).toEqual({ kind: "unavailable", reason: "runtimeProcedure" });
  });

  test("refuses an interrupt and the resumed committed checkpoint", () => {
    const unit = cuttingWordsAttackOnlyUnit();
    const state = goblinAttacksReactionModifierCharacter({
      unit,
      className: "bard",
      level: 3,
      unitId: unit.id,
      resources: [cuttingWordsResource({ unit })],
    });
    const setup = goblinScimitarHitReactionSetup(state);
    const session = battleRuntimeSessionForTest({
      state,
      context: battleRuntimeContextForStateForTest(state),
    });
    const outer = pending(
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject: setup.subject,
          fills: setup.prefixFills,
        },
      }),
    );
    expect(
      battlePendingActionCancellationForSession(
        outer.transaction,
        outer.resolution.session,
      ),
    ).toEqual({ kind: "unavailable", reason: "interruptDecision" });
    const frontier = outer.resolution.envelope.frontier;
    if (frontier.kind !== "interruptDecision")
      throw new Error("Expected reaction frontier");
    const declined = pending(
      settleBattleRuntimeTransaction({
        session: outer.resolution.session,
        transaction: outer.transaction,
        operation: {
          kind: "interruptDecision",
          fill: interruptDecisionFill(frontier.decisionHole, {
            kind: "decline",
            responderId: fighterId,
          }),
        },
      }),
    );
    expect(
      battlePendingActionCancellationForSession(
        declined.transaction,
        declined.resolution.session,
      ),
    ).toEqual({ kind: "unavailable", reason: "checkpointProgress" });
  });
});

type HoleOf<Kind extends BattleHole["kind"]> = Extract<
  BattleHole,
  { readonly kind: Kind }
>;

/** Takes the act, gives the answers one by one, and asks to cancel each time. */
function cancellationsOf(
  session: BattleRuntimeSession,
  subject: BattleSubject,
  answers: readonly ((holes: readonly BattleHole[]) => BattleFill)[],
) {
  const settle = (
    from: BattleRuntimeSession,
    transaction: Parameters<
      typeof settleBattleRuntimeTransaction
    >[0]["transaction"],
    fills: readonly BattleFill[],
  ) =>
    pending(
      settleBattleRuntimeTransaction({
        session: from,
        transaction,
        operation: { kind: "ordinarySubject", subject, fills },
      }),
    );
  const cancellation = ({ transaction, resolution }: typeof open) =>
    battlePendingActionCancellationForSession(transaction, resolution.session);
  let open = settle(session, null, []);
  const cancellations = [cancellation(open)];
  for (const answer of answers) {
    const { frontier } = open.resolution.envelope;
    if (frontier.kind !== "holes") throw new Error("Expected a question.");
    open = settle(open.resolution.session, open.transaction, [
      answer(frontier.holes),
    ]);
    cancellations.push(cancellation(open));
  }
  return cancellations;
}

function questionOf<Kind extends BattleHole["kind"]>(
  holes: readonly BattleHole[],
  kind: Kind,
): HoleOf<Kind> {
  const hole = holes.find(
    (candidate): candidate is HoleOf<Kind> => candidate.kind === kind,
  );
  if (hole === undefined) throw new Error(`Expected a ${kind} question.`);
  return hole;
}

const AVAILABLE = { kind: "available" };
const OUTCOME_STANDS = { kind: "unavailable", reason: "acceptedOutcome" };

/** The target's turn, in the area of a spell the caster concentrates on. */
function targetsTurnInArea(
  spellId: string,
  areaFill: (hole: HoleOf<"spellAreaChoice">) => BattleFill,
): BattleRuntimeSession {
  const session = spellBattle({
    preparedSpells: [spellRecord(spellId)],
    spellSlots: [{ spellLevel: 2, count: 1 }],
    casterClassLevels: [{ className: "druid", level: 9 }],
    targetHp: 100,
    targetMaxHp: 100,
  });
  const act = spellAct({ session, spellId, slotLevel: 2 });
  const { state } = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [areaFill(questionOf(act.initialHoles, "spellAreaChoice"))],
    }),
  );
  return battleRuntimeSessionForTest({
    ...session,
    state: requireResolved(endTurn({ state, actorId: spellCasterId })).state,
  });
}

describe("what the table has seen happen can't be cancelled", () => {
  // .references/srd-5.2.1/spells.md, "Spike Growth": "it takes 2d4 Piercing
  // damage for every 5 feet it travels."
  test("a creature's move into spikes", () => {
    const session = targetsTurnInArea(spikeGrowthUnitId, spikeGrowthAreaFill);
    const spikes = requireCombatant(
      session.state,
      spellCasterId,
    ).activeEffects.find(
      (effect) => effect.kind === "areaMovementDistanceDamage",
    );
    if (spikes === undefined) throw new Error("Expected the spikes.");
    const move = {
      tag: "runtimeCommand",
      actorId: spellTargetId,
      command: "move",
    } as const;
    expect(
      cancellationsOf(session, move, [
        (holes) =>
          movementFill(questionOf(holes, "movement"), {
            path: testMovementPath({
              distanceFeet: 5,
              activity: "ordinary",
              difficultTerrain: "areaDifficultTerrain",
            }),
            provokedOpportunityAttacks: [],
            areaDifficultTerrain: {
              kind: "areaDifficultTerrain",
              sources: [
                {
                  kind: "areaMovementDistanceDamage",
                  effectRef: spikes.effectRef,
                  sourceCombatantId: spellCasterId,
                  sourceProcedureRef: spikes.sourceProcedureRef,
                  areaId: spikeGrowthAreaId,
                  damageDistanceFeet: movementFeet(5),
                },
              ],
            },
          }),
      ]),
    ).toEqual([AVAILABLE, OUTCOME_STANDS]);
  });

  test("a potion that was swallowed", () => {
    const { session, subject } = potionBattleFixture();
    expect(
      cancellationsOf(session, subject, [
        (holes) => ({
          kind: "consumableRecipient",
          holeId: questionOf(holes, "consumableRecipient").holeId,
          value: { recipient: { kind: "drink" }, swallowed: true },
        }),
      ]),
    ).toEqual([AVAILABLE, OUTCOME_STANDS]);
  });
});

describe("a report of a creature in a standing area can be withdrawn until it is answered", () => {
  // .references/srd-5.2.1/spells.md, "Moonbeam": "A creature also makes this
  // save when [...] it enters the spell's area or ends its turn there."
  test("the save of a creature that ends its turn in Moonbeam", () => {
    const session = targetsTurnInArea(moonbeamUnitId, moonbeamAreaFill);
    const { subject } = moonbeamEndTurnSaveAct(session);
    expect(
      cancellationsOf(session, subject, [
        (holes) => ({
          kind: "savingThrowOutcome",
          holeId: questionOf(holes, "savingThrowOutcome").holeId,
          value: {
            outcomes: [
              { targetId: spellTargetId, succeeded: false, withoutRoll: true },
            ],
          },
        }),
      ]),
    ).toEqual([AVAILABLE, OUTCOME_STANDS]);
  });
});

const TOLD = { kind: "unavailable", reason: "revealedDefense" };

/** Names the only other creature of the battle. */
const naming =
  (targetId: CombatantId, facts?: Parameters<typeof targetFill>[2]) =>
  (holes: readonly BattleHole[]) =>
    targetFill(questionOf(holes, "targetChoice"), targetId, facts);

const goblinSession = (
  conditions: Parameters<typeof characterSeed>[0]["conditions"] = [],
) =>
  startBattleSessionRight({
    battleId: battleId("synthetic-cancel-defense"),
    combatants: [
      characterSeed({ initiative: 20, conditions }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });

describe("an act can't be cancelled once a question tells of the target", () => {
  test.each([
    [
      { tag: "action", actorId: fighterId, action: "grapple" },
      {
        kind: "grappleTargetWithinReach",
        grapplerId: fighterId,
        targetId: goblinId,
      },
    ],
    [
      { tag: "action", actorId: fighterId, action: "shove" },
      {
        kind: "shoveTargetWithinReach",
        shoverId: fighterId,
        targetId: goblinId,
      },
    ],
  ] as const)("$0.action asks for the target's own save", (subject, reach) => {
    expect(
      cancellationsOf(goblinSession(), subject, [naming(goblinId, [reach])]),
    ).toEqual([AVAILABLE, TOLD]);
  });

  test("an attack roll with Disadvantage shows against whom", () => {
    const session = goblinSession(["poisoned"]);
    const subject = fighterAttackSubject(session.state);
    const target = attackInitialTargetHole(session.state, subject);
    expect(
      cancellationsOf(session, subject, [() => targetFill(target, goblinId)]),
    ).toEqual([AVAILABLE, TOLD]);
  });

  test("a spell's save tells its DC and the target's roll mode", () => {
    const session = spellBattle({
      preparedSpells: [spellRecord("hold_person")],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      casterClassLevels: [{ className: "wizard", level: 3 }],
    });
    const act = spellAct({ session, spellId: "hold_person", slotLevel: 2 });
    expect(
      cancellationsOf(session, act.subject, [
        (holes) =>
          spellTargetListFill(
            questionOf(holes, "spellTargetList"),
            spellCasterId,
            "hold_person",
            [spellTargetId],
          ),
      ]),
    ).toEqual([AVAILABLE, TOLD]);
  });
});
