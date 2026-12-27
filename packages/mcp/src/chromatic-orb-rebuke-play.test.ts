// SRD playing-the-game.md:693-695, spells.md:975-981,1268-1274,3129-3137,
// rules-glossary.md:453-457; project ruling A190. Each hit's damage Reaction
// finishes before the orb leaps, and the next attack uses the changed battle.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { createsCharacter } from "./character-over-tools.test-support.ts";
import { createsCaster } from "./created-casters.test-support.ts";
import { characterIdOf } from "./created-character-table.test-support.ts";
import {
  castsAt,
  failsSave,
  hits,
  inTurn,
  keepsConcentration,
  leapsTo,
  losesConcentration,
  noting,
  reportsAsAsked,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  type Json,
  SURFACES,
  Table,
  hitPointsOf,
  offeredCommands,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import {
  castsSpell,
  withLevelTwoSlot,
} from "./impossible-spell-battle.test-support.ts";

const CASTER = "elementalist";
const FIRST = "rebuking-warlock";
const SECOND = "second-ogre";
const REBUKE = "castTriggeredReactionSpell";

async function startsElementals(
  table: Table,
  surface: (typeof SURFACES)[number],
) {
  await createsCaster(table, "wizard9", {
    name: CASTER,
    alsoPrefers: ["counterspell", "chromatic_orb", "conjure_minor_elementals"],
  });
  const warlockId = await createsCharacter(table, {
    name: FIRST,
    classPath: ["class_warlock", "class_warlock"],
    abilityScores: { str: 8, dex: 14, con: 13, int: 10, wis: 12, cha: 15 },
    options: ["background_soldier", "species_human", "hellish_rebuke"],
  });
  await table.played("start_battle", {
    battleId: "battle:orb-rebuke",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      ...[
        [CASTER, characterIdOf(`draft:${CASTER}`)],
        [FIRST, warlockId],
      ].map(([combatantId, characterId], index) => ({
        kind: "characterSession",
        characterId,
        combatantId,
        initiative: 20 - index,
        ammunitionStocks: [],
      })),
      {
        kind: "statBlock",
        statBlockId: "stat_block_ogre",
        combatantId: SECOND,
        initiative: 10,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
  await table.act(castsSpell("Conjure Minor Elementals"), []);
  const offered = (await table.acts()).find(({ summary }) =>
    summary.startsWith("Report which creatures the Conjure Minor Elementals"),
  );
  if (offered === undefined) throw new Error("No Elementals Emanation report");
  if (surface === "chatgpt") {
    const discovered = await table.call("discover_battle_acts", {});
    const acts = Schema.decodeUnknownSync(
      Schema.Struct({
        chatGptBattleOperations: Schema.Struct({
          acts: Schema.Array(
            Schema.Struct({
              summary: Schema.String,
              arguments: Schema.optionalKey(
                Schema.Record(Schema.String, Schema.Unknown),
              ),
            }),
          ),
        }),
      }),
    )(discovered.json).chatGptBattleOperations.acts;
    const report = acts.find(({ summary }) => summary === offered.summary);
    if (report?.arguments === undefined) throw new Error("No report arguments");
    await table.played("report_aura_members", {
      ...report.arguments,
      memberIds: [FIRST, SECOND],
    });
  } else {
    await table.played("resolve_battle_act", {
      subject: { ...offered.subject, memberIds: [FIRST, SECOND] },
    });
  }
  await table.endTurn();
  await table.endTurn();
  await table.endTurn();
  return table.played("read_battle_state", {});
}

const chooses =
  (value: string): Answer =>
  (hole) =>
    hole.kind === "damageTypeChoice" ? { value } : undefined;

const damage =
  (
    orb: readonly number[],
    bonus?: readonly number[],
    bonusType?: string,
  ): Answer =>
  (hole) => {
    if (hole.kind !== "rolledDice") return undefined;
    expect(hole.label).toContain("4d8-thunder");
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
      value: [{ results: orb }, ...(bonus ? [{ results: bonus }] : [])],
    };
  };

async function pausesAt(table: Table, pending: Promise<Played>, kind: string) {
  await expect(pending).rejects.toThrow("Nobody answers");
  const next = await table.played("read_battle_state", {});
  expect(next.operation.result.envelope.frontier.holes).toContainEqual(
    expect.objectContaining({ kind }),
  );
  return next;
}

async function reachesLeap(table: Table, reaction: Promise<Played>) {
  const next = await pausesAt(table, reaction, "targetChoice");
  expect(next.operation.result.envelope.frontier.holes).toContainEqual(
    expect.objectContaining({
      kind: "targetChoice",
      spellLeapTargetSpatialFactRequest: expect.anything(),
    }),
  );
  return next;
}

async function rebukesAcrossReopen(table: Table, offered: Played) {
  const saving = await pausesAt(
    table,
    table.react(offered, REBUKE, [failsSave(CASTER), rollsSpellDamage(3, 3)]),
    "concentrationSavingThrow",
  );
  await table.reopen();
  const reopened = await table.played("read_battle_state", {});
  expect(reopened.operation.result.envelope).toEqual(
    saving.operation.result.envelope,
  );
  return reachesLeap(table, table.settle(reopened, [losesConcentration]));
}

async function expectConcentrationAndSlot(
  table: Table,
  concentrating: boolean,
  declined: boolean,
  phase: "reaction" | "finished" = "reaction",
) {
  const combatants = Schema.decodeUnknownSync(
    Schema.Struct({
      operation: Schema.Struct({
        result: Schema.Struct({
          envelope: Schema.Struct({
            checkpoint: Schema.Struct({
              combatants: Schema.Array(
                Schema.Struct({
                  combatantId: Schema.String,
                  concentrating: Schema.Boolean,
                  origin: Schema.Record(Schema.String, Schema.Unknown),
                }),
              ),
            }),
          }),
        }),
      }),
    }),
  )((await table.call("read_battle_state", {})).json).operation.result.envelope
    .checkpoint.combatants;
  const caster = combatants.find(({ combatantId }) => combatantId === CASTER);
  const warlock = combatants.find(({ combatantId }) => combatantId === FIRST);
  expect(caster?.concentrating).toBe(concentrating);
  expect(warlock?.origin).toMatchObject({
    spellcasting: {
      spellSlots: [
        {
          slotPool: "pactMagic",
          spellLevel: 1,
          count: 2,
          expended: declined ? 0 : 1,
        },
      ],
    },
  });
  if (phase === "finished") {
    expect(caster?.origin).toMatchObject({
      spellcasting: {
        spellSlots: expect.arrayContaining([
          { slotPool: "spellcasting", spellLevel: 2, count: 3, expended: 1 },
        ]),
      },
    });
  }
}

async function expectReturnedSheets(
  table: Table,
  result: Played,
  declined: boolean,
) {
  for (const id of [CASTER, FIRST]) {
    const { refused, json } = await table.call("inspect_character_session", {
      characterId: characterIdOf(`draft:${id}`),
    });
    expect(refused).toBe(false);
    expect(json).toMatchObject({
      operation: {
        result: {
          detail: {
            sheetProjection: {
              currentHp: hitPointsOf(result, id),
              ...(id === CASTER
                ? {
                    classSpellBattleSupport: expect.arrayContaining([
                      expect.objectContaining({
                        spellId: "counterspell",
                        tag: "admitted",
                      }),
                    ]),
                    spellSlots: expect.arrayContaining([
                      { spellLevel: 2, count: 3, expended: 1 },
                      { spellLevel: 3, count: 3, expended: 0 },
                    ]),
                  }
                : {
                    pactSlots: {
                      slotLevel: 1,
                      count: 2,
                      expended: declined ? 0 : 1,
                    },
                  }),
            },
          },
        },
      },
    });
  }
}

describe.each(SURFACES)(
  "Chromatic Orb reacts before leaping on %s",
  (surface) => {
    it.each(["lost", "maintained", "declined", "reopened"] as const)(
      "finishes the first damage Reaction before the leap (%s)",
      { timeout: 300_000 },
      async (outcome) => {
        const open = outcome === "reopened" ? Table.openSaved : Table.open;
        const loses = outcome === "lost" || outcome === "reopened";
        await open(surface, async (table) => {
          const before = await startsElementals(table, surface);
          const questions: Json[] = [];
          let offered = await table.act(withLevelTwoSlot("Chromatic Orb"), [
            noting(questions),
            inTurn(chooses("thunder"), chooses("acid")),
            inTurn(castsAt(FIRST, reportsAsAsked, { distanceFeet: 10 })),
            hits,
            damage([2, 2, 3, 3], [1, 1], "acid"),
          ]);
          expect(offeredCommands(offered)).toContain(REBUKE);
          // The Orb already uses the Wizard's slot expenditure for this turn.
          // Declining to supply sight facts could hide an illegal Counterspell offer.
          const rebuke =
            offered.operation.result.envelope.frontier.choices?.find(
              ({ choice }) => choice?.subject?.command === REBUKE,
            )?.choice;
          expect(
            rebuke?.initialHoles?.some(
              (hole) => "spellCastReactionRequests" in hole,
            ),
          ).toBe(false);
          expect(
            offered.operation.result.envelope.frontier.decisionHole
              ?.eligibleResponders,
          ).toContain(FIRST);
          expect(
            questions.some(
              ({ spellLeapTargetSpatialFactRequest }) =>
                spellLeapTargetSpatialFactRequest !== undefined,
            ),
          ).toBe(false);
          expect(hitPointsOf(offered, FIRST)).toBe(
            Number(hitPointsOf(before, FIRST)) - 12,
          );
          expect(hitPointsOf(offered, SECOND)).toBe(68);
          expect(reactionIsAvailable(offered, FIRST)).toBe(true);
          await expectConcentrationAndSlot(table, true, true);
          if (outcome === "reopened") {
            await table.reopen();
            const reopened = await table.played("read_battle_state", {});
            expect(reopened.operation.result.envelope).toEqual(
              offered.operation.result.envelope,
            );
            offered = reopened;
          }
          const next = await (outcome === "reopened"
            ? rebukesAcrossReopen(table, offered)
            : reachesLeap(
                table,
                outcome === "declined"
                  ? table.passesOnce(offered, [])
                  : table.react(offered, REBUKE, [
                      failsSave(CASTER),
                      rollsSpellDamage(3, 3),
                      loses ? losesConcentration : keepsConcentration,
                    ]),
              ));
          expect(hitPointsOf(next, CASTER)).toBe(
            Number(hitPointsOf(before, CASTER)) -
              (outcome === "declined" ? 0 : 6),
          );
          expect(reactionIsAvailable(next, FIRST)).toBe(outcome === "declined");
          await expectConcentrationAndSlot(
            table,
            !loses,
            outcome === "declined",
          );
          const laterQuestions: Json[] = [];
          const result = await table.settle(next, [
            noting(laterQuestions),
            leapsTo(SECOND, 10),
            hits,
            ...(loses ? [] : [chooses("cold")]),
            damage([1, 2, 3, 4], loses ? undefined : [2, 2], "cold"),
          ]);
          expect(hitPointsOf(result, FIRST)).toBe(
            Number(hitPointsOf(before, FIRST)) - 12,
          );
          expect(hitPointsOf(result, SECOND)).toBe(68 - (loses ? 10 : 14));
          expect(hitPointsOf(result, CASTER)).toBe(hitPointsOf(next, CASTER));
          expect(
            laterQuestions.filter(({ kind }) => kind === "damageTypeChoice"),
          ).toHaveLength(loses ? 0 : 1);
          expect(result.operation.result.result?.tag).toBe("resolved");
          expect(offeredCommands(result)).not.toContain(REBUKE);
          await expectConcentrationAndSlot(
            table,
            !loses,
            outcome === "declined",
            "finished",
          );
          await table.goesOn();
          await expectReturnedSheets(table, result, outcome === "declined");
        });
      },
    );
  },
);
