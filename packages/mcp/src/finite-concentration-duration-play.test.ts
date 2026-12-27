// SRD 5.2.1 spells.md: Bless lasts at most 1 minute, Shield of Faith
// at most 10 minutes. Both require Concentration; Shield of Faith adds 2 AC.
// Two combatants finish those durations after 20 and 200 End Turn acts.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { createsCharacter } from "./character-over-tools.test-support.ts";
import { attacks } from "./attack-facts-answers.test-support.ts";
import {
  castsAt,
  declines,
  noting,
  rolls,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { castsAtOnly } from "./spell-target-answers.test-support.ts";
import {
  SURFACES,
  Table,
  casts,
  ifAsked,
  type Json,
} from "./damage-reaction-table.test-support.ts";

const CLERIC = "cleric";
const OGRE = "ogre";
const CheckpointSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              armorClass: Schema.Number,
              concentrating: Schema.Boolean,
              hp: Schema.Number,
              activeEffectOccurrences: Schema.Array(
                Schema.Struct({ activeEffectKind: Schema.String }),
              ),
            }),
          ),
        }),
      }),
    }),
  }),
});

async function checkpoint(table: Table) {
  const result = await table.call("discover_battle_acts", {});
  if (result.refused) throw new Error(result.text);
  return Schema.decodeUnknownSync(CheckpointSchema)(result.json).operation
    .result.envelope.checkpoint.combatants;
}

async function startsBattle(table: Table) {
  const characterId = await createsCharacter(table, {
    name: CLERIC,
    classPath: ["class_cleric"],
    abilityScores: { str: 14, dex: 12, con: 13, int: 8, wis: 15, cha: 10 },
    options: [
      "background_acolyte",
      "species_human",
      "two_and_one:wis:con",
      "bless",
      "shield_of_faith",
      "cure_wounds",
      "guiding_bolt",
    ],
  });
  await table.played("start_battle", {
    battleId: "battle:finite-concentration",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        ammunitionStocks: [],
        characterId,
        combatantId: CLERIC,
        initiative: 20,
      },
      {
        kind: "statBlock",
        ammunitionStocks: [],
        statBlockId: "stat_block_ogre",
        combatantId: OGRE,
        initiative: 10,
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
}

const swings = ({ summary }: { readonly summary: string }) =>
  summary.startsWith("Take the Attack action with");
const clericIn = (combatants: Awaited<ReturnType<typeof checkpoint>>) => {
  const cleric = combatants.find(({ combatantId }) => combatantId === CLERIC);
  if (cleric === undefined)
    throw new Error("Cleric missing from battle checkpoint.");
  return cleric;
};

async function ends(table: Table, count: number) {
  for (let turn = 0; turn < count; turn++) await table.endTurn();
}

const modifierTerms = (questions: readonly Json[]) =>
  questions.flatMap(({ d20RollModifiers }) =>
    Array.isArray(d20RollModifiers) ? d20RollModifiers : [],
  );

// Both connections speak to the actual MCP servers. Characters are created
// through their tools, and each game reaches end_battle.
describe.each(SURFACES)(
  "finite Concentration through the %s tools",
  (surface) => {
    it(
      "Bless changes a hit until round 11 and releases Concentration",
      { timeout: 300_000 },
      async () => {
        await Table.open(surface, async (table) => {
          await startsBattle(table);
          await table.act(casts("Bless"), [castsAtOnly(CLERIC)]);
          await ends(table, 18);
          expect(clericIn(await checkpoint(table)).concentrating).toBe(true);
          const activeQuestions: Json[] = [];
          const beforeHp = (await checkpoint(table)).find(
            (c) => c.combatantId === OGRE,
          )?.hp;
          await table.act(swings, [
            noting(activeQuestions),
            attacks(OGRE, {}),
            rolls(11),
            ifAsked(declines),
            rollsTwos,
          ]);
          expect(modifierTerms(activeQuestions)).toContainEqual(
            expect.objectContaining({
              source: "rollModifierEffect",
              sourceCombatantId: CLERIC,
              delta: { dice: 1, dieSize: 4, sign: "+" },
            }),
          );
          expect(
            (await checkpoint(table)).find((c) => c.combatantId === OGRE)?.hp,
          ).toBeLessThan(beforeHp ?? 0);
          await table.endTurn();
          const at19 = clericIn(await checkpoint(table));
          expect(at19.concentrating).toBe(true);
          expect(at19.activeEffectOccurrences).toContainEqual({
            activeEffectKind: "d20RollModifier",
          });
          await table.endTurn();
          const at20 = clericIn(await checkpoint(table));
          expect(at20.concentrating).toBe(false);
          expect(at20.activeEffectOccurrences).not.toContainEqual({
            activeEffectKind: "d20RollModifier",
          });
          expect(
            (await table.acts()).some((act) =>
              /End Concentration/.test(act.label),
            ),
          ).toBe(false);
          const expiredQuestions: Json[] = [];
          const afterHp = (await checkpoint(table)).find(
            (c) => c.combatantId === OGRE,
          )?.hp;
          await table.act(swings, [
            noting(expiredQuestions),
            attacks(OGRE, {}),
            rolls(9),
          ]);
          expect(modifierTerms(expiredQuestions)).toEqual([]);
          expect(
            (await checkpoint(table)).find((c) => c.combatantId === OGRE)?.hp,
          ).toBe(afterHp);
          await table.act(casts("Shield of Faith"), [castsAt(CLERIC)]);
          expect(clericIn(await checkpoint(table)).concentrating).toBe(true);
          const ended = await table.call("end_battle", {});
          expect(ended.refused, ended.text).toBe(false);
        });
      },
    );

    it(
      "Shield of Faith keeps +2 AC through end 199 and loses it at 200",
      { timeout: 300_000 },
      async () => {
        await Table.open(surface, async (table) => {
          await startsBattle(table);
          const base = clericIn(await checkpoint(table));
          await table.act(casts("Shield of Faith"), [castsAt(CLERIC)]);
          await ends(table, 199);
          const active = clericIn(await checkpoint(table));
          expect(active).toMatchObject({
            concentrating: true,
            armorClass: base.armorClass + 2,
          });
          await table.act(swings, [
            attacks(CLERIC, {}),
            rolls(base.armorClass),
          ]);
          expect(clericIn(await checkpoint(table)).hp).toBe(base.hp);
          await table.endTurn();
          expect(clericIn(await checkpoint(table))).toMatchObject({
            concentrating: false,
            armorClass: base.armorClass,
          });
          expect(
            (await table.acts()).some((act) =>
              /End Concentration/.test(act.label),
            ),
          ).toBe(false);
          await table.endTurn();
          await table.act(swings, [
            attacks(CLERIC, {}),
            rolls(base.armorClass),
            rollsTwos,
            ifAsked(declines),
          ]);
          expect(clericIn(await checkpoint(table)).hp).toBeLessThan(base.hp);
          const ended = await table.call("end_battle", {});
          expect(ended.refused, ended.text).toBe(false);
        });
      },
    );
  },
);
