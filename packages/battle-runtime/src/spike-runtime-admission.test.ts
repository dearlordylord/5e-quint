import { movementFeet } from "@dnd/shared/types";
import { Result } from "effect";
import { expect, test } from "vitest";
import { discoverBattleActs } from "./battle-act-composition.ts";
import { currentInterruptCheckpoint } from "./battle-reducer/battle-snapshot.ts";
import { supportedSpellActs } from "./battle-reducer/supported-spell-acts.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  battlePendingTransactionEnvelopeForSession,
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  battleId,
  characterSeed,
  startBattleSessionRight,
  testCharacterD20Statistics,
  testMovementPath,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import type { BattleFill, BattleSubject } from "./battle-state-execution.ts";
import { combatantId } from "./identity.ts";
import { snapshotBattle } from "./index.ts";
import { spikeGrowthUnitId } from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  spellAct,
  spikeGrowthAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const druidId = combatantId("spike-runtime-druid");
const moverId = combatantId("spike-runtime-mover");
const rebukeId = "hellish_rebuke";

type Settled = Extract<BattleRuntimeTransactionResult, { tag: "settled" }>;

function requireSettled(result: BattleRuntimeTransactionResult): Settled {
  if (result.tag !== "settled") {
    throw new Error(`Expected a settled act, got ${result.tag}.`);
  }
  return result;
}

function action(subject: BattleSubject, ...fills: BattleFill[]) {
  return { kind: "ordinarySubject" as const, subject, fills };
}

function requireCommand(
  session: BattleRuntimeSession,
  command: "endTurn" | "move",
) {
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" && subject.command === command,
  );
  if (act === undefined) throw new Error(`Expected offered ${command}.`);
  return act;
}

function startWithSpikeGrowth(mover: ReturnType<typeof characterSeed>) {
  const initial = startBattleSessionRight({
    battleId: battleId("spike-runtime-admission"),
    combatants: [
      characterSeed({
        combatantId: druidId,
        displayName: "Druid",
        initiative: 20,
        attack: null,
        classLevels: [{ className: "druid", level: 3 }],
        d20Statistics: testCharacterD20Statistics({ wis: 16 }),
        spellcasting: wizardSpellcasting({
          className: "druid",
          cantrips: [],
          preparedSpells: [spellRecord(spikeGrowthUnitId)],
          spellSlots: [
            { spellLevel: 1, count: 4 },
            { spellLevel: 2, count: 2 },
          ],
        }),
      }),
      mover,
    ],
  });
  const cast = spellAct({
    session: initial,
    spellId: spikeGrowthUnitId,
    slotLevel: 2,
  });
  const grown = requireSettled(
    settleBattleRuntimeTransaction({
      session: initial,
      transaction: null,
      operation: action(
        cast.subject,
        spikeGrowthAreaFill(requireHole(cast.initialHoles, "spellAreaChoice")),
      ),
    }),
  );
  const end = requireCommand(grown.session, "endTurn");
  const moverTurn = requireSettled(
    settleBattleRuntimeTransaction({
      session: grown.session,
      transaction: null,
      operation: action(end.subject),
    }),
  ).session;
  expect(snapshotBattle(moverTurn.state).currentActorId).toBe(moverId);
  const druid = requireCombatant(moverTurn.state, druidId);
  const hazard = druid.activeEffects.find(
    (effect) =>
      effect.kind === "areaMovementDistanceDamage" &&
      effect.sourceProcedureRef === cast.subject.procedureRef,
  );
  if (
    hazard?.kind !== "areaMovementDistanceDamage" ||
    druid.origin.kind !== "character"
  ) {
    throw new Error("Expected the live area sourced by the Druid's cast.");
  }
  expect(druid.concentration).not.toBeNull();
  expect(druid.origin.spellcasting?.spellSlots).toContainEqual(
    expect.objectContaining({ spellLevel: 2, expended: 1 }),
  );
  return { session: moverTurn, hazard };
}

function wizardMover(tempHp = 0) {
  return characterSeed({
    combatantId: moverId,
    displayName: "Mover",
    initiative: 10,
    attack: null,
    classLevels: [{ className: "wizard", level: 3 }],
    d20Statistics: testCharacterD20Statistics({ con: 14 }),
    currentHp: 22,
    maxHp: 22,
    tempHp,
  });
}

function openStep(
  session: BattleRuntimeSession,
  hazard: ReturnType<typeof startWithSpikeGrowth>["hazard"],
) {
  const move = requireCommand(session, "move");
  expect(move.subject).toMatchObject({ actorId: moverId, command: "move" });
  // Each step is a new 5-foot route entirely inside the live area. The table
  // places them from 0 to 5 and 5 to 10 feet east of the origin, respectively.
  const result = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: action(move.subject, {
      kind: "movement",
      holeId: requireHole(move.initialHoles, "movement").holeId,
      value: {
        speedKind: "walk",
        path: testMovementPath({
          distanceFeet: 5,
          difficultTerrain: "areaDifficultTerrain",
        }),
        provokedOpportunityAttacks: [],
        areaDifficultTerrain: {
          kind: "areaDifficultTerrain",
          sources: [
            {
              kind: "areaMovementDistanceDamage",
              effectRef: hazard.effectRef,
              areaId: hazard.areaId,
              sourceCombatantId: hazard.sourceCombatantId,
              sourceProcedureRef: hazard.sourceProcedureRef,
              damageDistanceFeet: movementFeet(5),
            },
          ],
        },
      },
    }),
  });
  if (
    result.tag !== "needsHoles" ||
    result.resolution.envelope.frontier.kind !== "holes"
  ) {
    throw new Error(
      `Expected the movement damage question, got ${result.tag}.`,
    );
  }
  const { holes } = result.resolution.envelope.frontier;
  const roll = requireHole(holes, "rolledDice");
  expect(roll).toMatchObject({
    critical: false,
    areaMovementDistanceDamage: {
      targetId: moverId,
      effectRef: hazard.effectRef,
      areaId: hazard.areaId,
      sourceCombatantId: druidId,
      sourceProcedureRef: hazard.sourceProcedureRef,
      distanceFeet: 5,
      damage: { expr: { dice: 2, dieSize: 4 }, damageType: "piercing" },
    },
  });
  return {
    subject: move.subject,
    session: result.resolution.session,
    transaction: result.transaction,
    envelope: result.resolution.envelope,
    roll,
  };
}

function expectStep(
  settled: Settled,
  expected: {
    readonly hp: number;
    readonly tempHp: number;
    readonly movementSpentFeet: number;
  },
) {
  expect(requireCombatant(settled.session.state, moverId)).toMatchObject(
    expected,
  );
  expect(settled.resolution.movements).toEqual([
    expect.objectContaining({ moverId, movementCostFeet: 10 }),
  ]);
}

test("native Spike Growth preserves an admitted Move through restore and permits a second Move", () => {
  const { session, hazard } = startWithSpikeGrowth(wizardMover());
  const first = openStep(session, hazard);
  expect(requireCombatant(first.session.state, moverId)).toMatchObject({
    hp: 22,
    movementSpentFeet: 0,
  });
  const retained = Result.getOrThrow(
    retainBattleRuntimeContinuation(first.session, first.transaction),
  );
  const restored = Result.getOrThrow(
    restoreBattleRuntimeContinuation(structuredClone(retained)),
  );
  expect(restored.transaction).not.toBeNull();
  const refused = settleBattleRuntimeTransaction({
    ...restored,
    operation: action(
      first.subject,
      damageRollFillWithGroups(first.roll, [[2]]),
    ),
  });
  if (refused.tag !== "invalid" || refused.transaction === null) {
    throw new Error(
      `Expected the wrong dice count to leave a pending Move, got ${refused.tag}.`,
    );
  }
  expect(
    requireCombatant(refused.resolution.session.state, moverId),
  ).toMatchObject({
    hp: 22,
    movementSpentFeet: 0,
  });
  expect(
    battlePendingTransactionEnvelopeForSession(
      refused.transaction,
      refused.resolution.session,
    ),
  ).toEqual({ tag: "valid", envelope: first.envelope });
  const answer = action(
    first.subject,
    damageRollFillWithGroups(first.roll, [[2, 2]]),
  );
  const firstSettled = requireSettled(
    settleBattleRuntimeTransaction({
      session: refused.resolution.session,
      transaction: refused.transaction,
      operation: answer,
    }),
  );
  expectStep(firstSettled, { hp: 18, tempHp: 0, movementSpentFeet: 10 });

  const stale = settleBattleRuntimeTransaction({
    session: firstSettled.session,
    transaction: refused.transaction,
    operation: answer,
  });
  expect(stale).toMatchObject({
    tag: "defect",
    issue: { tag: "transactionSessionMismatch" },
  });
  expect(
    requireCombatant(stale.resolution.session.state, moverId),
  ).toMatchObject({
    hp: 18,
    movementSpentFeet: 10,
  });
  expect(stale.resolution).not.toHaveProperty("movements");

  const second = openStep(firstSettled.session, hazard);
  expect(second.roll.holeId).toBe(first.roll.holeId);
  expect(second.transaction).not.toBe(refused.transaction);
  const secondSettled = requireSettled(
    settleBattleRuntimeTransaction({
      session: second.session,
      transaction: second.transaction,
      operation: action(
        second.subject,
        damageRollFillWithGroups(second.roll, [[2, 2]]),
      ),
    }),
  );
  expectStep(secondSettled, { hp: 14, tempHp: 0, movementSpentFeet: 20 });
});

test.each([
  { tempHp: 2, remainingTempHp: 0, remainingHp: 20 },
  { tempHp: 6, remainingTempHp: 2, remainingHp: 22 },
])(
  "native Spike Growth spends Temporary Hit Points first ($tempHp)",
  ({ tempHp, remainingTempHp, remainingHp }) => {
    const { session, hazard } = startWithSpikeGrowth(wizardMover(tempHp));
    const step = openStep(session, hazard);
    const next = requireSettled(
      settleBattleRuntimeTransaction({
        session: step.session,
        transaction: step.transaction,
        operation: action(
          step.subject,
          damageRollFillWithGroups(step.roll, [[2, 2]]),
        ),
      }),
    );
    expectStep(next, {
      hp: remainingHp,
      tempHp: remainingTempHp,
      movementSpentFeet: 10,
    });
  },
);

test("Spike Growth makes its non-hit damage available to the next damage response", () => {
  const mover = characterSeed({
    combatantId: moverId,
    displayName: "Warlock",
    initiative: 10,
    attack: null,
    classLevels: [{ className: "warlock", level: 2 }],
    d20Statistics: testCharacterD20Statistics({ cha: 16, con: 18 }),
    currentHp: 22,
    maxHp: 22,
    spellcasting: wizardSpellcasting({
      className: "warlock",
      cantrips: [],
      preparedSpells: [spellRecord(rebukeId)],
      spellSlots: [{ slotPool: "pactMagic", spellLevel: 1, count: 2 }],
    }),
  });
  const { session, hazard } = startWithSpikeGrowth(mover);
  const warlock = requireCombatant(session.state, moverId);
  if (warlock.origin.kind !== "character")
    throw new Error("Expected the Warlock.");
  expect(warlock.reactionAvailable).toBe(true);
  expect(warlock.origin.spellcasting?.spellSlots).toContainEqual(
    expect.objectContaining({
      slotPool: "pactMagic",
      spellLevel: 1,
      count: 2,
      expended: 0,
    }),
  );
  expect(supportedSpellActs(session.state, warlock)).toContainEqual(
    expect.objectContaining({
      procedure: "saveGatedDamage",
      castingTime: expect.objectContaining({ kind: "reaction" }),
      rangeFeet: 60,
    }),
  );
  const step = openStep(session, hazard);
  // The table sees the Druid in open sight 20 feet away after the step. Offer
  // that geometry only if Runtime asks for it.
  const damaged = settleBattleRuntimeTransaction({
    session: step.session,
    transaction: step.transaction,
    operation: action(
      step.subject,
      damageRollFillWithGroups(step.roll, [[2, 2]]),
    ),
  });
  const state = damaged.resolution.session.state;
  const observed = requireCombatant(state, moverId);
  const checkpoint = currentInterruptCheckpoint(state);
  expect({
    tag: damaged.tag,
    hp: observed.hp,
    movementSpentFeet: observed.movementSpentFeet,
    reactionAvailable: observed.reactionAvailable,
    checkpoint: checkpoint?.trigger ?? null,
    frontier: damaged.resolution.envelope.frontier.kind,
  }).toMatchObject({
    tag: "needsHoles",
    hp: 18,
    movementSpentFeet: 10,
    reactionAvailable: true,
    checkpoint: "afterDamage",
  });
  expect(checkpoint).toMatchObject({
    damageResult: {
      sourceId: druidId,
      targetId: moverId,
      amount: 4,
      hpLoss: 4,
    },
  });
  expect(checkpoint).not.toHaveProperty("damageResult.hit");
});
