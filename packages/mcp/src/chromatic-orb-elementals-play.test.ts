import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { createsCaster } from "./created-casters.test-support.ts";
import { characterIdOf } from "./created-character-table.test-support.ts";
import {
  castsAt,
  hits,
  inTurn,
  leapsTo,
  leapsToNobody,
  misses,
  noting,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  type Json,
  SURFACES,
  Table,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import {
  castsSpell,
  withLevelTwoSlot,
} from "./impossible-spell-battle.test-support.ts";

const CASTER = "elementalist";
const FIRST = "first-ogre";
const SECOND = "second-ogre";

async function startsElementals(
  table: Table,
  surface: (typeof SURFACES)[number],
  members: readonly string[],
  statBlocks: readonly [string, string] = [
    "stat_block_ogre",
    "stat_block_ogre",
  ],
) {
  await createsCaster(table, "wizard9", {
    name: CASTER,
    alsoPrefers: ["chromatic_orb", "conjure_minor_elementals"],
  });
  const characterId = characterIdOf(`draft:${CASTER}`);
  const started = await table.played("start_battle", {
    battleId: "battle:orb-elementals",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId,
        combatantId: CASTER,
        initiative: 20,
        ammunitionStocks: [],
      },
      ...[FIRST, SECOND].map((combatantId, index) => ({
        kind: "statBlock",
        statBlockId: statBlocks[index],
        combatantId,
        initiative: 10 - index,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      })),
    ],
  });
  await table.act(castsSpell("Conjure Minor Elementals"), []);
  const offered = (await table.acts()).find(({ summary }) =>
    summary.startsWith("Report which creatures the Conjure Minor Elementals"),
  );
  if (offered === undefined)
    throw new Error("Elementals must offer its Emanation report");
  if (surface === "chatgpt") {
    const discovered = await table.call("discover_battle_acts", {});
    const guidance = Schema.decodeUnknownSync(
      Schema.Struct({
        chatGptBattleOperations: Schema.Struct({
          acts: Schema.Array(
            Schema.Struct({
              summary: Schema.String,
              arguments: Schema.optionalKey(
                Schema.Record(Schema.String, Schema.Unknown),
              ),
              routing: Schema.optionalKey(
                Schema.Struct({ tools: Schema.Array(Schema.String) }),
              ),
            }),
          ),
        }),
      }),
    )(discovered.json).chatGptBattleOperations.acts;
    const report = guidance.find((act) => act.summary === offered.summary);
    expect(report?.routing?.tools).toContain("report_aura_members");
    if (report?.arguments === undefined)
      throw new Error("Emanation report needs its offered arguments");
    await table.played("report_aura_members", {
      ...report.arguments,
      memberIds: members,
    });
  } else {
    await table.played("resolve_battle_act", {
      subject: { ...offered.subject, memberIds: members },
    });
  }
  await table.endTurn();
  await table.endTurn();
  await table.endTurn();
  return started;
}

const chooses =
  (type: string): Answer =>
  (hole) =>
    hole.kind === "damageTypeChoice" ? { value: type } : undefined;
const damage =
  (
    orb: readonly number[],
    bonus?: readonly number[],
    bonusType?: string,
  ): Answer =>
  (hole) => {
    if (hole.kind !== "rolledDice") return undefined;
    expect(hole.spellTargetDamageRiders ?? []).toEqual(
      bonus === undefined
        ? []
        : [
            expect.objectContaining({
              damage: expect.objectContaining({ damageType: bonusType }),
            }),
          ],
    );
    return {
      value: [
        { results: orb },
        ...(bonus === undefined ? [] : [{ results: bonus }]),
      ],
    };
  };

// SRD spells.md:977-981. Orb type persists; only its own d8s enable leaps.
// SRD spells.md:1269-1271. Elementals grants 2d8 inside 15 feet, chosen per attack.
describe.each(SURFACES)(
  "Chromatic Orb and Elementals played on %s",
  (surface) => {
    it(
      "keeps Thunder while choosing Acid then Cold on separate qualifying hits",
      { timeout: 300_000 },
      async () => {
        await Table.open(surface, async (table) => {
          await startsElementals(table, surface, [FIRST, SECOND]);
          const questions: Json[] = [];
          const result = await table.act(withLevelTwoSlot("Chromatic Orb"), [
            noting(questions),
            inTurn(chooses("thunder"), chooses("acid"), chooses("cold")),
            inTurn(
              castsAt(FIRST, undefined, { distanceFeet: 10 }),
              leapsTo(SECOND, 10),
            ),
            hits,
            inTurn(
              damage([2, 2, 7, 8], [1, 6], "acid"),
              damage([3, 3, 4, 6], [5, 8], "cold"),
            ),
            leapsToNobody,
          ]);
          expect(hitPointsOf(result, FIRST)).toBe(68 - 26);
          expect(hitPointsOf(result, SECOND)).toBe(68 - 29);
          expect(
            questions.filter(({ kind }) => kind === "rolledDice"),
          ).toHaveLength(2);
          expect(
            questions.filter(({ kind }) => kind === "damageTypeChoice"),
          ).toHaveLength(3);
          await table.goesOn();
        });
      },
    );

    it.each([
      [5, 5],
      [4, 5],
    ])(
      "does not leap from bonus d8s %j when the orb has no matches",
      { timeout: 300_000 },
      async (...bonus) => {
        await Table.open(surface, async (table) => {
          await startsElementals(table, surface, [FIRST, SECOND]);
          const result = await table.act(withLevelTwoSlot("Chromatic Orb"), [
            inTurn(chooses("thunder"), chooses("acid")),
            castsAt(FIRST, undefined, { distanceFeet: 10 }),
            hits,
            damage([1, 2, 3, 4], bonus, "acid"),
          ]);
          expect(hitPointsOf(result, FIRST)).toBe(
            68 - 10 - bonus.reduce((sum, die) => sum + die, 0),
          );
          expect(hitPointsOf(result, SECOND)).toBe(68);
          expect(result.operation.result.result?.tag).toBe("resolved");
          await table.goesOn();
        });
      },
    );

    it.each(["outside", "miss", "ended"] as const)(
      "asks for no bonus on an %s target",
      { timeout: 300_000 },
      async (reason) => {
        await Table.open(surface, async (table) => {
          await startsElementals(
            table,
            surface,
            reason === "outside" ? [SECOND] : [FIRST, SECOND],
          );
          if (reason === "ended")
            await table.act(({ label }) => label === "End Concentration", []);
          const questions: Json[] = [];
          const result = await table.act(withLevelTwoSlot("Chromatic Orb"), [
            noting(questions),
            chooses("thunder"),
            castsAt(FIRST, undefined, {
              distanceFeet: reason === "outside" ? 20 : 10,
            }),
            reason === "miss" ? misses : hits,
            ...(reason !== "miss" ? [damage([1, 2, 3, 4])] : []),
          ]);
          expect(hitPointsOf(result, FIRST)).toBe(reason !== "miss" ? 58 : 68);
          expect(
            questions.filter(({ kind }) => kind === "damageTypeChoice"),
          ).toHaveLength(1);
          await table.goesOn();
        });
      },
    );
    it(
      "keeps Thunder separate from Fire immunity on successive hits",
      { timeout: 300_000 },
      async () => {
        await Table.open(surface, async (table) => {
          const started = await startsElementals(
            table,
            surface,
            [FIRST, SECOND],
            ["stat_block_efreeti", "stat_block_efreeti"],
          );
          const result = await table.act(withLevelTwoSlot("Chromatic Orb"), [
            inTurn(chooses("thunder"), chooses("fire"), chooses("fire")),
            inTurn(
              castsAt(FIRST, undefined, { distanceFeet: 10 }),
              leapsTo(SECOND, 10),
            ),
            hits,
            inTurn(
              damage([2, 2, 7, 8], [1, 6], "fire"),
              damage([3, 3, 4, 6], [5, 8], "fire"),
            ),
            leapsToNobody,
          ]);
          expect(hitPointsOf(result, FIRST)).toBe(
            Number(hitPointsOf(started, FIRST)) - 19,
          );
          expect(hitPointsOf(result, SECOND)).toBe(
            Number(hitPointsOf(started, SECOND)) - 16,
          );
          await table.goesOn();
        });
      },
    );

    it(
      "adds Elementals only when the leap enters its Emanation",
      { timeout: 300_000 },
      async () => {
        await Table.open(surface, async (table) => {
          await startsElementals(table, surface, [SECOND]);
          const result = await table.act(withLevelTwoSlot("Chromatic Orb"), [
            inTurn(chooses("thunder"), chooses("cold")),
            inTurn(
              castsAt(FIRST, undefined, { distanceFeet: 20 }),
              leapsTo(SECOND, 10),
            ),
            hits,
            inTurn(damage([2, 2, 7, 8]), damage([1, 2, 3, 4], [5, 8], "cold")),
          ]);
          expect(hitPointsOf(result, FIRST)).toBe(49);
          expect(hitPointsOf(result, SECOND)).toBe(45);
          await table.goesOn();
        });
      },
    );

    it.each(["correct", "cancel"] as const)(
      "rejects invalid Elementals answers and resumes after %s",
      { timeout: 300_000 },
      async (route) => {
        await Table.open(surface, async (table) => {
          await startsElementals(table, surface, [FIRST, SECOND]);
          await expect(
            table.act(withLevelTwoSlot("Chromatic Orb"), [
              inTurn(chooses("thunder")),
              castsAt(FIRST, undefined, { distanceFeet: 10 }),
            ]),
          ).rejects.toThrow("Nobody answers");
          const beforeRoll = await table.played("read_battle_state", {});
          const beforeRollRaw = await table.call("read_battle_state", {});
          const cancelArgs = Schema.decodeUnknownSync(
            Schema.Struct({
              operation: Schema.Struct({
                result: Schema.Struct({
                  actionCancellation: Schema.Struct({
                    kind: Schema.Literal("available"),
                    arguments: Schema.Record(Schema.String, Schema.Unknown),
                  }),
                }),
              }),
            }),
          )(beforeRollRaw.json).operation.result.actionCancellation.arguments;
          await expect(table.settle(beforeRoll, [hits])).rejects.toThrow(
            "Nobody answers",
          );
          const pending = await table.played("read_battle_state", {});
          const hole = pending.operation.result.envelope.frontier.holes?.find(
            ({ kind }) => kind === "damageTypeChoice",
          );
          expect(hole).toBeDefined();
          if (hole === undefined)
            throw new Error("Expected Elementals damage type question");
          for (const value of ["thunder", "poison", "force"]) {
            const wrong = await table.tries({
              kind: hole.kind,
              holeId: hole.holeId,
              value,
            });
            expect(wrong.json).toMatchObject({
              operation: {
                result: { result: { tag: "invalid", reason: "invalidFill" } },
              },
            });
            const still = await table.played("read_battle_state", {});
            expect(
              still.operation.result.envelope.frontier.holes,
            ).toContainEqual(hole);
            expect(hitPointsOf(still, FIRST)).toBe(68);
          }
          expect((await table.call("end_battle", {})).refused).toBe(true);
          await expect(table.endTurn()).rejects.toThrow();
          if (route === "cancel") {
            const cancelled = await table.call(
              "cancel_battle_action",
              cancelArgs,
            );
            expect(cancelled.refused).toBe(true);
            expect(cancelled.text).toContain('"reason":"acceptedOutcome"');
          }
          const corrected = await table.answer(
            pending.operation.result.envelope.frontier.replaySubject,
            {
              kind: hole.kind,
              holeId: hole.holeId,
              value: "acid",
            },
          );
          const result = await table.settle(corrected, [
            damage([1, 2, 3, 4], [5, 5], "acid"),
          ]);
          expect(hitPointsOf(result, FIRST)).toBe(48);
          await table.goesOn();
        });
      },
    );
  },
);
