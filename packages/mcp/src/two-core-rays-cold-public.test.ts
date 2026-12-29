import assert from "node:assert/strict";
import { snapshotBattle } from "@dnd/battle-runtime";
import { Schema } from "effect";
import { expect, test } from "vitest";
import { resolveCoreReadiedSpell } from "../../battle-runtime/src/lab1349-paid-owner/candidate-ray.ts";
import { accepted } from "./character-over-tools.test-support.ts";
import { createMcpApplicationServices } from "./composition-root.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import { Table, type Json } from "./damage-reaction-table.test-support.ts";
import { decodePlaySessionContinuation } from "./play-session-continuation-codec.ts";
import { PlaySessionIdSchema } from "./play-session.ts";
import { inSavedPlayDirectory } from "./saved-play-directory.test-support.ts";
import { connectCoreRayProcess } from "./selected-ray-core-process.test-support.ts";
import {
  CORE_RAY_IMPLEMENTATION,
  rayResolver,
  recordFrom,
  value,
} from "./selected-ray-mcp.test-support.ts";
import { openSqlitePlaySessionRepository } from "./sqlite-play-session-repository.ts";
import { SURFACES, type Surface } from "./surface-connection.test-support.ts";
import {
  DRUID,
  FIGHTER,
  REBUKE_FREE_CAST,
  WIZARD_A,
  WIZARD_B,
  afterRay,
  characterSheet,
  creature,
  dice,
  envelope,
  moveThenHeal,
  openRay,
  placesSpikes,
  question,
  rayAtFighter,
  rayRoll,
  rebuke,
  reply,
  startBattle,
} from "./two-core-rays-public.test-support.ts";

const SPIKE_LOSS = 2 + 2;
const A_COLD = 3;
const B_COLD = 4;
const WIND_HEAL = 1 + 5;

const verificationServices = createMcpApplicationServices({
  battleProcedureDependencies: new Map([
    [
      CORE_RAY_IMPLEMENTATION,
      rayResolver(() => false, resolveCoreReadiedSpell),
    ],
  ]),
});

function inspectSaved(
  path: string,
  playSessionId: typeof PlaySessionIdSchema.Type,
) {
  const reader = value(
    openSqlitePlaySessionRepository(path, verificationServices),
    "open saved table for inspection",
  );
  try {
    return recordFrom(reader, playSessionId);
  } finally {
    reader.close();
  }
}

function savedBattle(record: ReturnType<typeof inspectSaved>) {
  const root = value(
    decodePlaySessionContinuation(
      verificationServices,
      record.diceReplay.seed,
      record.continuation,
    ),
    "decode saved battle",
  );
  const battle = root.sessionStore.battleSession;
  assert(battle);
  return battle.state;
}

async function hit(
  table: Table,
  surface: Surface,
  offered: Played,
  caster: string,
  cold: number,
) {
  const target = await openRay(table, surface, offered, caster);
  const attack = await reply(table, target, "targetChoice", rayAtFighter);
  const damage = await reply(table, attack, "attackRoll", (hole) =>
    rayRoll(hole, 19),
  );
  const hole = question(damage, "rolledDice");
  expect(hole.label).toBe("Spell damage (1d8-cold)");
  const { replaySubject } = envelope(damage).frontier;
  assert(replaySubject);
  const fill = { kind: "rolledDice", holeId: hole.holeId, ...dice([cold]) };
  const response = await table.answer(replaySubject, fill);
  return { response, replaySubject, fill };
}

async function openBothRebukes(table: Table, surface: Surface) {
  const { characterId, maxHp } = await startBattle(table);
  await table.act(({ label }) => label === "Spike Growth", [placesSpikes]);
  await table.endTurn();
  for (const caster of [WIZARD_A, WIZARD_B]) {
    const held = await table.act(
      ({ summary }) => summary === "Ready Ray of Frost for damage.",
      [],
    );
    expect(envelope(held).checkpoint.currentActorId).toBe(caster);
    await table.endTurn();
  }
  const spike = await table.act(
    ({ label }) => label === "Second Wind",
    moveThenHeal,
  );
  expect(creature(spike, FIGHTER).hp).toBe(maxHp - SPIKE_LOSS);
  const a = await hit(table, surface, spike, WIZARD_A, A_COLD);
  afterRay(a.response, maxHp - SPIKE_LOSS - A_COLD);
  rebuke(a.response);

  const b = await hit(table, surface, a.response, WIZARD_B, B_COLD);
  const hp = maxHp - SPIKE_LOSS - A_COLD - B_COLD;
  afterRay(b.response, hp);
  rebuke(b.response);
  expect(envelope(b.response).frontier.decisionHole).toMatchObject({
    trigger: "afterDamage",
    eligibleResponders: [FIGHTER],
  });
  return {
    playSessionId: Schema.decodeUnknownSync(PlaySessionIdSchema)(
      table.connection.playSessionId,
    ),
    characterId,
    hp,
    a,
    b,
  };
}

function expectTwoWaits(record: ReturnType<typeof inspectSaved>) {
  const state = savedBattle(record);
  const replies = state.interruptStack.flatMap((entry) => {
    if (
      entry.kind !== "interruptCheckpoint" ||
      entry.frame.trigger !== "afterDamage" ||
      entry.frame.continuation.kind !== "resolved"
    )
      return [];
    return [entry.frame.damageResult];
  });
  expect(replies).toEqual([
    expect.objectContaining({
      sourceId: WIZARD_A,
      targetId: FIGHTER,
      amount: A_COLD,
      hpLoss: A_COLD,
    }),
    expect.objectContaining({
      sourceId: WIZARD_B,
      targetId: FIGHTER,
      amount: B_COLD,
      hpLoss: B_COLD,
    }),
  ]);
  const routes = state.interruptStack.flatMap((entry) =>
    entry.kind === "interruptCheckpoint" &&
    entry.frame.activeInterrupt?.procedureRouteId
      ? [entry.frame.activeInterrupt.procedureRouteId]
      : [],
  );
  expect(routes).toHaveLength(2);
  expect(new Set(routes).size).toBe(2);
  for (const caster of [WIZARD_A, WIZARD_B]) {
    expect(state.readiedSpells.has(caster)).toBe(false);
    expect(state.combatants.get(caster)).toMatchObject({
      reactionAvailable: false,
      concentration: null,
    });
  }
  expect(state.combatants.get(DRUID)?.concentration).not.toBeNull();
}

function decline(
  table: Table,
  surface: Surface,
  offered: Played,
  priorSubject: Json,
) {
  const { decisionHole, replaySubject } = envelope(offered).frontier;
  assert(decisionHole, "Expected the public Rebuke decision");
  expect(decisionHole.eligibleResponders).toEqual([FIGHTER]);
  const fill = {
    kind: "interruptDecision",
    holeId: decisionHole.holeId,
    value: { kind: "decline", responderId: FIGHTER },
  };
  return surface === "chatgpt"
    ? table.played("decline_reaction", { fill })
    : table.answer(replaySubject ?? priorSubject, fill);
}

test.each(SURFACES)(
  "two selected Core Rays on %s reopen the second Rebuke in a new process",
  { timeout: 200_000 },
  async (surface) => {
    await inSavedPlayDirectory((path) => playColdTwoRays(surface, path));
  },
);

async function playColdTwoRays(surface: Surface, path: string) {
  const producer = await connectCoreRayProcess(surface, path, "admit");
  let producerKilled = false;
  try {
    const { playSessionId, characterId, hp, a, b } = await Table.throughClient(
      surface,
      producer.client,
      (table) => openBothRebukes(table, surface),
    );
    const retained = inspectSaved(path, playSessionId);
    expectTwoWaits(retained);
    await producer.kill();
    producerKilled = true;

    const consumer = await connectCoreRayProcess(surface, path, "restore");
    try {
      expect(consumer.pid).not.toBe(producer.pid);
      expect(inspectSaved(path, playSessionId)).toEqual(retained);
      await Table.throughClient(
        surface,
        consumer.client,
        async (table) => {
          const restored = await table.played("read_battle_state", {});
          expect(envelope(restored)).toEqual(envelope(b.response));
          const refused =
            surface === "chatgpt"
              ? await table.call("provide_battle_input", { fill: b.fill })
              : await table.call("fill_battle_hole", {
                  subject: b.replaySubject,
                  fill: b.fill,
                });
          expect(refused.refused, refused.text).toBe(true);
          expect(refused.text).toContain(
            surface === "chatgpt"
              ? "Select the current Reaction through its named operation tool."
              : "The pending interrupt decision requires an interrupt-decision fill.",
          );
          const afterRefusal = inspectSaved(path, playSessionId);
          expect(afterRefusal.continuation).toEqual(retained.continuation);
          expect(afterRefusal.operations).toEqual(retained.operations);
          const retry = await table.played("read_battle_state", {});
          expect(envelope(retry)).toEqual(envelope(restored));

          const returnedA = await decline(
            table,
            surface,
            retry,
            b.replaySubject,
          );
          afterRay(returnedA, hp);
          expect(envelope(returnedA).frontier.decisionHole).toMatchObject({
            holeId: envelope(a.response).frontier.decisionHole?.holeId,
            trigger: "afterDamage",
            eligibleResponders: [FIGHTER],
          });
          expect(rebuke(returnedA)).toEqual(rebuke(a.response));
          expect(
            savedBattle(inspectSaved(path, playSessionId)).interruptStack.at(
              -1,
            ),
          ).toMatchObject({
            frame: {
              damageResult: {
                sourceId: WIZARD_A,
                targetId: FIGHTER,
                amount: A_COLD,
                hpLoss: A_COLD,
              },
            },
          });

          const healed = await decline(
            table,
            surface,
            returnedA,
            a.replaySubject,
          );
          expect(healed.operation.result.result?.tag).toBe("resolved");
          afterRay(healed, hp + WIND_HEAL);
          const finished = savedBattle(inspectSaved(path, playSessionId));
          expect(finished.interruptStack).toEqual([]);
          expect(snapshotBattle(finished).turn.bonusActionQuotaAvailable).toBe(
            false,
          );
          expect(finished.combatants.get(DRUID)?.concentration).not.toBeNull();
          for (const caster of [WIZARD_A, WIZARD_B]) {
            expect(finished.readiedSpells.has(caster)).toBe(false);
            expect(finished.combatants.get(caster)).toMatchObject({
              reactionAvailable: false,
              concentration: null,
            });
          }
          await table.endTurn();
          const next = await table.played("read_battle_state", {});
          expect(envelope(next).checkpoint.currentActorId).toBe(DRUID);
          expect(creature(next, FIGHTER)).toMatchObject({
            hp: hp + WIND_HEAL,
            movement: { speedFeet: 20, spentFeet: 0 },
          });
          await accepted(table, "end_battle", {});
          const sheet = await characterSheet(table, characterId);
          expect(sheet.currentHp).toBe(hp + WIND_HEAL);
          expect(sheet.resources).toContainEqual(REBUKE_FREE_CAST);
          expect(sheet.resources).toContainEqual({
            tag: "useCountResource",
            unitId: "fighter_second_wind",
            count: 3,
            expended: 1,
          });
        },
        playSessionId,
      );
      console.info({
        surface,
        producerPid: producer.pid,
        producerSignal: "SIGKILL",
        consumerPid: consumer.pid,
        retainedRevision: retained.revision,
        fighterHpBefore: hp,
        fighterHpAfter: hp + WIND_HEAL,
      });
    } finally {
      await consumer.close();
    }
  } finally {
    if (!producerKilled) await producer.close();
  }
}
