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
  WIZARD_A,
  WIZARD_B,
  FIGHTER,
  REBUKE_FREE_CAST,
  characterSheet,
  envelope,
  question,
  reply,
  creature,
  placesSpikes,
  dice,
  moveThenHeal,
  startBattle,
  openRay,
  rayAtFighter,
  rayRoll,
  afterRay,
  rebuke,
} from "./two-core-rays-public.test-support.ts";

async function refuseUnaskedDamage(
  table: Table,
  surface: Surface,
  roll: Played,
  fill: Json,
) {
  const refusal =
    surface === "chatgpt"
      ? await table.call("provide_battle_input", { fill })
      : await table.call("fill_battle_hole", {
          subject: envelope(roll).frontier.replaySubject,
          fill,
        });
  expect(refusal.refused, refusal.text).toBe(true);
  expect(refusal.text).toContain("BATTLE_QUESTION_OVER");
}

test.each(SURFACES)(
  "two selected Core Rays on %s restore at the second Wizard's roll",
  { timeout: 90_000 },
  async (surface) => {
    await inSavedPlayDirectory((path) => playTwoRays(surface, path));
  },
);

async function playTwoRays(surface: Surface, path: string) {
  let reopened = false;
  const selectedCasters: string[] = [];
  const restoredResolvers = new Set<string>();
  const services = createMcpApplicationServices({
    selectOfferedInterruptProcedure(subject) {
      if (
        subject.tag !== "runtimeCommand" ||
        subject.command !== "releaseReadiedSpell"
      )
        return undefined;
      expect(reopened, "Replay must keep both offered selections").toBe(false);
      selectedCasters.push(subject.readiedSpellCasterId);
      return CORE_RAY_IMPLEMENTATION;
    },
    battleProcedureDependencies: new Map([
      [
        CORE_RAY_IMPLEMENTATION,
        rayResolver(
          () => false,
          (input, routeOptions) => {
            if (reopened)
              restoredResolvers.add(input.subject.readiedSpellCasterId);
            return resolveCoreReadiedSpell(input, routeOptions);
          },
        ),
      ],
    ]),
  });
  await Table.open(
    surface,
    async (table) => {
      const { characterId, maxHp } = await startBattle(table);
      const playSessionId = Schema.decodeUnknownSync(PlaySessionIdSchema)(
        table.connection.playSessionId,
      );
      function savedRecord() {
        const reader = value(
          openSqlitePlaySessionRepository(path, services),
          "open saved table",
        );
        try {
          return recordFrom(reader, playSessionId);
        } finally {
          reader.close();
        }
      }
      function savedBattle(record = savedRecord()) {
        const battle = value(
          decodePlaySessionContinuation(
            services,
            record.diceReplay.seed,
            record.continuation,
          ),
          "decode saved battle",
        ).sessionStore.battleSession;
        assert(battle);
        return battle.state;
      }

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
      const ready = savedBattle();
      for (const caster of [WIZARD_A, WIZARD_B]) {
        expect(ready.readiedSpells.has(caster)).toBe(true);
        expect(ready.combatants.get(caster)?.concentration).not.toBeNull();
      }
      const spike = await table.act(
        ({ label }) => label === "Second Wind",
        moveThenHeal,
      );
      expect(envelope(spike).checkpoint.currentActorId).toBe(FIGHTER);
      expect(creature(spike, FIGHTER).hp).toBe(maxHp - 4);
      expect(envelope(spike).frontier.decisionHole?.eligibleResponders).toEqual(
        expect.arrayContaining([WIZARD_A, WIZARD_B]),
      );

      // A responds to the thorns. B waits for the separate damage from A.
      const targetA = await openRay(table, surface, spike, WIZARD_A);
      const attackA = await reply(table, targetA, "targetChoice", rayAtFighter);
      const coldA = await reply(table, attackA, "attackRoll", (hole) =>
        rayRoll(hole, 19),
      );
      const coldQuestion = question(coldA, "rolledDice");
      expect(coldQuestion.label).toBe("Spell damage (1d8-cold)");
      const coldFill = {
        kind: "rolledDice",
        holeId: coldQuestion.holeId,
        ...dice([3]),
      };
      const responseA = await table.answer(
        envelope(coldA).frontier.replaySubject,
        coldFill,
      );
      afterRay(responseA, maxHp - 7);
      expect(
        envelope(responseA).frontier.decisionHole?.eligibleResponders,
      ).toEqual(expect.arrayContaining([WIZARD_B, FIGHTER]));
      const rebukeA = rebuke(responseA);

      const targetB = await openRay(table, surface, responseA, WIZARD_B);
      const attackB = await reply(table, targetB, "targetChoice", rayAtFighter);
      const attackQuestion = question(attackB, "attackRoll");
      expect(envelope(attackB).frontier.replaySubject).toMatchObject({
        command: "releaseReadiedSpell",
        readiedSpellCasterId: WIZARD_B,
      });
      afterRay(attackB, maxHp - 7);
      expect(selectedCasters).toEqual([WIZARD_A, WIZARD_B]);
      const saved = savedRecord();
      const nested = savedBattle(saved);
      const selectedReleases = nested.interruptStack.flatMap((entry) => {
        if (entry.kind !== "interruptCheckpoint") return [];
        const active = entry.frame.activeInterrupt;
        const subject = active?.subject;
        return subject?.tag === "runtimeCommand" &&
          subject.command === "releaseReadiedSpell"
          ? [
              {
                caster: subject.readiedSpellCasterId,
                route: active?.procedureRouteId,
              },
            ]
          : [];
      });
      expect(selectedReleases.map(({ caster }) => caster)).toEqual([
        WIZARD_A,
        WIZARD_B,
      ]);
      expect(selectedReleases.map(({ route }) => route)).toEqual([
        expect.any(String),
        expect.any(String),
      ]);
      expect(selectedReleases[0]?.route).not.toBe(selectedReleases[1]?.route);
      const rayDamage = {
        sourceId: WIZARD_A,
        targetId: FIGHTER,
        amount: 3,
        hpLoss: 3,
      };
      expect(nested.interruptStack.at(-1)).toMatchObject({
        kind: "interruptCheckpoint",
        frame: { trigger: "afterDamage", damageResult: rayDamage },
      });

      reopened = true;
      await table.reopen();
      expect(savedRecord()).toEqual(saved);
      const restored = await table.played("read_battle_state", {});
      expect(envelope(restored)).toEqual(envelope(attackB));
      expect(restoredResolvers).toEqual(new Set([WIZARD_A, WIZARD_B]));
      await refuseUnaskedDamage(table, surface, restored, coldFill);
      const retained = savedRecord();
      expect(retained.continuation).toEqual(saved.continuation);
      expect(retained.operations).toEqual(saved.operations);
      const retry = await table.played("read_battle_state", {});
      expect(envelope(retry)).toEqual(envelope(restored));
      expect(question(retry, "attackRoll")).toEqual(attackQuestion);

      // B's accepted natural 1 must return A's original damage offer publicly.
      const miss = await reply(table, retry, "attackRoll", (hole) =>
        rayRoll(hole, 1),
      );
      afterRay(miss, maxHp - 7);
      expect(envelope(miss).frontier.decisionHole).toMatchObject({
        // The second Wizard's Ray answered the first asking of this window.
        holeId: expect.stringMatching(/^battle:interrupt:decision@/u),
        trigger: "afterDamage",
        eligibleResponders: [FIGHTER],
      });
      expect(rebuke(miss)).toEqual(rebukeA);
      expect(savedBattle().interruptStack.at(-1)).toMatchObject({
        frame: { damageResult: rayDamage },
      });
      for (const caster of [WIZARD_A, WIZARD_B])
        expect(creature(miss, caster).reactionAvailable).toBe(false);

      const healed = await table.declinesFor(miss, FIGHTER);
      expect(healed.operation.result.result?.tag).toBe("resolved");
      afterRay(healed, maxHp - 1);
      const finished = savedBattle();
      expect(finished.interruptStack).toEqual([]);
      expect(snapshotBattle(finished).turn.bonusActionQuotaAvailable).toBe(
        false,
      );
      expect(finished.combatants.get(DRUID)?.concentration).not.toBeNull();
      for (const caster of [WIZARD_A, WIZARD_B]) {
        expect(finished.readiedSpells.has(caster)).toBe(false);
        expect(finished.combatants.get(caster)?.concentration).toBeNull();
      }
      await table.endTurn();
      const next = await table.played("read_battle_state", {});
      expect(envelope(next).checkpoint.currentActorId).toBe(DRUID);
      expect(creature(next, FIGHTER).hp).toBe(maxHp - 1);
      await accepted(table, "end_battle", {});
      const sheet = await characterSheet(table, characterId);
      expect(sheet.currentHp).toBe(maxHp - 1);
      expect(sheet.resources).toContainEqual(REBUKE_FREE_CAST);
      expect(sheet.resources).toContainEqual({
        tag: "useCountResource",
        unitId: "fighter_second_wind",
        count: 3,
        expended: 1,
      });
    },
    path,
    services,
  );
}
