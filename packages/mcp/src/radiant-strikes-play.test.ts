// RAW: .references/srd-5.2.1/classes.md:5714, Radiant Strikes: "When you hit a
// target with an attack roll using a Melee weapon or an Unarmed Strike, the
// target takes an extra 1d8 Radiant damage."
// The tools make a Paladin 11, a Paladin 10 and a Wizard 5 with Shield. Each
// Paladin hits the Wizard with a Javelin in hand; only the Paladin 11 adds the d8.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  createAndFinalizeElfWizardFive,
  createAndFinalizeOrcPaladin,
  retainAcceptancePlaySessionAccess,
} from "../test-support/mcp-acceptance-scenarios.ts";
import {
  attacksFrom,
  declines,
  rolls,
} from "./damage-reaction-answers.test-support.ts";
import {
  JsonSchema,
  type Played,
} from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  SURFACES,
  Table,
  hitPointsOf,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const PALADIN_ELEVEN = "paladin-eleven";
const PALADIN_TEN = "paladin-ten";
const WIZARD = "wizard";
const drafts = {
  [PALADIN_ELEVEN]: "draft:radiant-strikes-paladin-eleven",
  [PALADIN_TEN]: "draft:radiant-strikes-paladin-ten",
  [WIZARD]: "draft:radiant-strikes-wizard",
} as const;
const characterIdOf = (draft: string) =>
  `character:${encodeURIComponent(draft)}`;

/** Makes the characters through the tools and starts the battle. */
async function startBattle(table: Table): Promise<number> {
  const { client, playSessionId } = table.connection;
  retainAcceptancePlaySessionAccess(client, { playSessionId });
  for (const [draft, level] of [
    [drafts[PALADIN_ELEVEN], 11],
    [drafts[PALADIN_TEN], 10],
  ] as const)
    expect(
      await createAndFinalizeOrcPaladin(client, draft, level),
    ).toMatchObject({ finalization: { tag: "ready" } });
  expect(
    await createAndFinalizeElfWizardFive(client, drafts[WIZARD]),
  ).toMatchObject({ finalization: { tag: "ready" } });
  // The Paladin 10 goes before the Wizard's turn gives Shield back.
  const combatants = [
    { combatantId: PALADIN_ELEVEN, initiative: 20 },
    { combatantId: PALADIN_TEN, initiative: 18 },
    { combatantId: WIZARD, initiative: 15 },
  ] as const;
  const started = await table.played("start_battle", {
    battleId: "battle:radiant-strikes",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: combatants.map(({ combatantId, initiative }) => ({
      kind: "characterSession",
      ammunitionStocks: [],
      characterId: characterIdOf(drafts[combatantId]),
      combatantId,
      initiative,
    })),
  });
  const full = hitPointsOf(started, WIZARD);
  if (typeof full !== "number") throw new Error("No Hit Points.");
  return full;
}

type Act = Awaited<ReturnType<Table["acts"]>>[number];

// The first of these acts swings the Javelin in hand; the others first change
// to another weapon and say the same.
const javelinAttack = ({ label, summary }: Act) =>
  label === "Attack" && summary === "Take the Attack action with Javelin.";

const DamageQuestionSchema = Schema.Struct({
  holeId: Schema.String,
  damageDice: Schema.Struct({
    groups: Schema.Array(
      Schema.Struct({ dice: Schema.Number, dieSize: Schema.Number }),
    ),
  }),
  attackDamageRiders: Schema.optionalKey(Schema.Array(JsonSchema)),
});
type DamageQuestion = typeof DamageQuestionSchema.Type;

/** The Javelin's 25 hits the Wizard, and its damage roll asks a question. */
async function hitAsks(table: Table): Promise<DamageQuestion> {
  const answers: readonly Answer[] = [
    attacksFrom(WIZARD, 5),
    rolls(25),
    declines,
  ];
  await expect(table.act(javelinAttack, answers)).rejects.toThrow(
    "Nobody answers",
  );
  const open: Played = await table.played("read_battle_state", {});
  const hole = open.operation.result.envelope.frontier.holes?.find(
    ({ kind }) => kind === "rolledDice",
  );
  return Schema.decodeUnknownSync(DamageQuestionSchema)(hole);
}

const answerTo = (
  damage: DamageQuestion,
  results: readonly (readonly number[])[],
) => ({
  kind: "rolledDice",
  holeId: damage.holeId,
  value: results.map((group) => ({ results: group })),
});

/** The Wizard's Hit Points after these dice. */
async function deals(
  table: Table,
  damage: DamageQuestion,
  results: readonly (readonly number[])[],
): Promise<number> {
  const dealt = hitPointsOf(
    await table.settle(
      await table.answer(undefined, answerTo(damage, results)),
      [],
    ),
    WIZARD,
  );
  if (typeof dealt !== "number") throw new Error("No Hit Points.");
  return dealt;
}

describe.each(SURFACES)("Radiant Strikes on the %s surface", (surface) => {
  it(
    "adds 1d8 Radiant to a Paladin 11's Javelin hit after Shield turns the first, and not to a Paladin 10's",
    { timeout: 300_000 },
    async () => {
      await Table.open(surface, async (table) => {
        const full = await startBattle(table);

        // The Paladin 11's 14 hits the Wizard; with Shield it misses.
        const hit = await table.act(javelinAttack, [
          attacksFrom(WIZARD, 5),
          rolls(14),
        ]);
        expect(offeredCommands(hit)).toContain("castTriggeredReactionSpell");
        const shielded = await table.react(
          hit,
          "castTriggeredReactionSpell",
          [],
        );
        expect(hitPointsOf(shielded, WIZARD)).toBe(full);

        // Extra Attack: the 25 hits, and its damage roll asks for the d8 too.
        const radiant = await hitAsks(table);
        expect(radiant.attackDamageRiders).toEqual([
          expect.objectContaining({
            attackerId: PALADIN_ELEVEN,
            optional: false,
            damage: { dice: 1, dieSize: 8, damageType: "radiant" },
          }),
        ]);
        expect(radiant.damageDice.groups).toEqual([
          { dice: 1, dieSize: 6 },
          { dice: 1, dieSize: 8 },
        ]);
        // The Javelin's die alone, a d8 showing 9, and two d8s for the
        // Radiant damage are each refused.
        for (const [wrong, refusal] of [
          [[[2]], "filled damage groups do not match current attack damage"],
          [[[2], [9]], "filled die roll 9 is outside d8"],
          [[[2], [3, 4]], "filled dice count does not match current phase"],
        ] as const) {
          const { json } = await table.tries(answerTo(radiant, wrong));
          expect(JSON.stringify(json)).toContain(refusal);
        }
        const afterRadiant = await deals(table, radiant, [[1], [1]]);
        await table.endTurn();

        // The Paladin 10's hit asks for the Javelin's die alone.
        const plain = await hitAsks(table);
        expect(plain.attackDamageRiders).toBeUndefined();
        expect(plain.damageDice.groups).toEqual([{ dice: 1, dieSize: 6 }]);
        const afterPlain = await deals(table, plain, [[1]]);
        // The same Strength, so the Radiant 1 is the only difference.
        expect(full - afterRadiant - (afterRadiant - afterPlain)).toBe(1);
        table.shows({
          unitId: "paladin_radiant_strikes",
          place: "battle",
          withRecord: radiant.damageDice,
          withoutRecord: plain.damageDice,
        });
        await table.goesOn();
      });
    },
  );
});

playsGoOnRecord(import.meta.filename);
