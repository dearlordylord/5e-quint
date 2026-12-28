// SRD 5.2.1 spells.md, "Magic Circle". The tools make a Wizard 9 and start a
// battle with a Satyr, a Fey. The Wizard casts for ten turns and draws the
// circle, which hampers the Satyr until it crosses, or until it is dispelled.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { createsCaster } from "./created-casters.test-support.ts";
import {
  attacksFrom,
  castsAtWilling,
  failsSave,
  misses,
  noting,
  rolls,
  succeedsOnSave,
} from "./damage-reaction-answers.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  type Json,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import type { Surface } from "./surface-connection.test-support.ts";
import { cannotCancel } from "./sanctuary-answers.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const WIZARD = "wizard";
const SATYR = "satyr";
const CIRCLE = "circle-on-the-floor";
const startsAt = (level: number) =>
  `Start casting Magic Circle at level ${level} with this turn's Magic action.`;
const CONTINUE =
  "Continue casting Magic Circle at level 3 with this turn's Magic action.";
const FINISH = "Use Magic Circle.";
const reports = (walks: "in" | "out", last: string) =>
  `Report every creature inside Magic Circle (${CIRCLE}), whatever its type. Creatures of type fey can't willingly walk ${walks}, but can be pushed. Last report: ${last}.`;
const REPORT = "Report Creatures in Magic Circle";
const CROSSING = `Resolve the saving throw ${SATYR} makes before it teleports or travels between planes across the edge of Magic Circle (${CIRCLE}).`;

const WardedAreaHoleSchema = Schema.Struct({
  kind: Schema.Literal("spellAreaChoice"),
  area: Schema.Struct({
    rangeFeet: Schema.Literal(10),
    creatureTypeChoices: Schema.Array(Schema.String),
  }),
});

/** As far away as the question says the spell reaches. */
const POINT = {
  distanceFeet: 10,
  cover: "none",
  hasSightLine: true,
  illumination: "brightLight",
};
const KEEPS_FEY_OUT = {
  kind: "creatureTypeWardedArea",
  areaId: CIRCLE,
  casterSightFacts: POINT,
  creatureTypes: ["fey"],
  direction: "keepsOut",
  insideIds: [WIZARD],
};

/** Draws the circle against Fey, around the Wizard unless told otherwise. */
const drawsTheCircle =
  (choice: Json = {}): Answer =>
  (hole) =>
    Schema.is(WardedAreaHoleSchema)(hole) &&
    hole.area.creatureTypeChoices.includes("fey")
      ? { value: { ...KEEPS_FEY_OUT, ...choice } }
      : undefined;

/** The Magic actions of ten turns, after which the spell can be finished. */
async function castsForTenTurns(table: Table): Promise<void> {
  await table.act(casts(startsAt(3)), []);
  for (let turn = 2; turn <= 10; turn += 1) {
    expect(await summaries(table)).not.toContain(FINISH);
    await roundPasses(table);
    await table.act(casts(CONTINUE), []);
  }
}

async function castsTheCircle(table: Table, choice?: Json): Promise<void> {
  await castsForTenTurns(table);
  await table.act(casts(FINISH), [drawsTheCircle(choice)]);
}

async function roundPasses(table: Table): Promise<void> {
  await table.endTurn();
  await table.endTurn();
}

const summaries = async (table: Table) =>
  (await table.acts()).map(({ summary }) => summary);

const OngoingSpellHoleSchema = Schema.Struct({
  kind: Schema.Literal("ongoingSpellTargetChoice"),
  targetSpatialFactRequest: JsonSchema,
  choices: Schema.Array(JsonSchema),
});

/** Names the one spell effect the question lists. */
const choosesTheCircle: Answer = (hole) => {
  if (!Schema.is(OngoingSpellHoleSchema)(hole)) return undefined;
  const target = hole.choices.find(({ kind }) => kind === "magicalEffect");
  return {
    value: target,
    spatialFacts: [{ ...hole.targetSpatialFactRequest, target }],
  };
};

/** The tools make the Wizard, and the battle starts with it and a Satyr. */
async function startsBattle(table: Table): Promise<void> {
  await createsCaster(table, "wizard9", {
    name: WIZARD,
    alsoPrefers: ["magic_circle", "dispel_magic", "shield", "resilient_sphere"],
  });
  const { refused, text } = await table.call("start_battle", {
    battleId: "battle:magic-circle",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId: `character:draft%3A${WIZARD}`,
        combatantId: WIZARD,
        initiative: 20,
        ammunitionStocks: [],
      },
      {
        kind: "statBlock",
        statBlockId: "stat_block_satyr",
        combatantId: SATYR,
        initiative: 10,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
  if (refused) throw new Error(text);
}

/** Says who is inside: a regular host in the act's subject, a ChatGPT host in the argument it asks for. */
async function reportsInside(
  surface: Surface,
  table: Table,
  ids: readonly string[],
) {
  const act = (await table.acts()).find(casts(REPORT));
  if (surface === "regular") {
    const subject = { ...act?.subject, insideIds: ids };
    return table.played("resolve_battle_act", { subject });
  }
  const [tool] = act?.routing?.tools ?? [];
  expect(act?.requiredArguments).toEqual(["memberIds"]);
  return table.played(tool ?? "", { ...act?.arguments, memberIds: ids });
}

const EndedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      leftToTable: Schema.optionalKey(
        Schema.Struct({ effects: Schema.Array(JsonSchema) }),
      ),
    }),
  }),
});

/** Ends the battle, and gives the effects that the table goes on tracking. */
async function endsBattle(table: Table) {
  const { refused, text, json } = await table.call("end_battle", {});
  if (refused) throw new Error(`end_battle: ${text}`);
  return Schema.decodeUnknownSync(EndedSchema)(json).operation.result
    .leftToTable?.effects;
}

/** The Satyr attacks the Wizard, and what its attack roll is made with. */
async function satyrAttacks(table: Table, outcome: Answer) {
  const questions: Json[] = [];
  const played = await table.act(casts("Hooves"), [
    noting(questions),
    attacksFrom(WIZARD, 5),
    outcome,
  ]);
  const roll = questions.find(({ kind }) => kind === "attackRoll");
  if (roll === undefined) throw new Error("No attack roll was asked for.");
  // The question names the mode only when it asks for two dice.
  return { played, rollMode: roll.rollMode ?? "normal" };
}

/** Wrong answers, and what the tools say to each. */
type WrongAnswers = readonly [
  readonly [Answer, string],
  ...(readonly (readonly [Answer, string])[]),
];

/** Each answer is refused, and the act's question stays open for the next one. */
async function refusesEach(table: Table, act: string, wrongs: WrongAnswers) {
  // The regular tools open the question only with a first answer.
  const [[first, message]] = wrongs;
  await expect(table.act(casts(act), [first])).rejects.toThrow(message);
  const open = await table.played("read_battle_state", {});
  for (const [wrong, refusal] of wrongs) {
    await expect(table.settle(open, [wrong])).rejects.toThrow(refusal);
  }
  return open;
}

const WRONG_CIRCLES: WrongAnswers = [
  [
    drawsTheCircle({ casterSightFacts: { ...POINT, distanceFeet: 15 } }),
    "must be within 10 feet of the caster",
  ],
  [
    drawsTheCircle({ casterSightFacts: { ...POINT, cover: "total" } }),
    "can't be behind Total Cover",
  ],
  [
    drawsTheCircle({ casterSightFacts: { ...POINT, hasSightLine: false } }),
    "The caster must see the point",
  ],
  [drawsTheCircle({ areaId: "" }), "INVALID_ARGUMENTS"],
  [drawsTheCircle({ creatureTypes: [] }), "INVALID_ARGUMENTS"],
  [
    drawsTheCircle({ creatureTypes: ["beast"] }),
    "creature types the spell offers",
  ],
  [
    drawsTheCircle({ creatureTypes: ["fey", "fey"] }),
    "each creature type once",
  ],
  [drawsTheCircle({ direction: "sideways" }), "INVALID_ARGUMENTS"],
  [drawsTheCircle({ insideIds: ["nobody"] }), "must be in the battle"],
  [
    drawsTheCircle({ insideIds: [WIZARD, WIZARD] }),
    "inside a warded area once",
  ],
  [drawsTheCircle({ kind: "selfEmanationArea" }), "INVALID_ARGUMENTS"],
];

const savesOf =
  (outcomes: readonly Json[]): Answer =>
  (hole) =>
    hole.kind === "savingThrowOutcome" ? { value: { outcomes } } : undefined;
const succeeds = (targetId: string) => ({
  targetId,
  succeeded: true,
  withoutRoll: true,
});
const ONLY_ITS_OUTCOME =
  "A crossing save takes one saving throw outcome, of the crossing creature.";
const WRONG_SAVES: WrongAnswers = [
  [savesOf([succeeds(WIZARD)]), ONLY_ITS_OUTCOME],
  [savesOf([succeeds(SATYR), succeeds(WIZARD)]), ONLY_ITS_OUTCOME],
  [savesOf([]), ONLY_ITS_OUTCOME],
];

describe.each(SURFACES)(
  "Magic Circle on the %s surface",
  { timeout: 120_000 },
  (surface) => {
    it("is begun at the level of each slot, and the acts tell them apart", async () => {
      await Table.open(surface, async (table) => {
        await startsBattle(table);
        const starts = (await table.acts()).filter(casts("Magic Circle"));
        expect(starts.map(({ summary }) => summary)).toEqual(
          [3, 4, 5].map(startsAt),
        );
      });
    });

    it("hampers a creature outside it, through Shield, and after that creature crosses", async () => {
      await Table.open(surface, async (table) => {
        await startsBattle(table);
        await castsTheCircle(table, { insideIds: [] });
        expect(await summaries(table)).toContain(reports("in", "none"));
        await reportsInside(surface, table, [WIZARD]);
        expect(await summaries(table)).toContain(reports("in", WIZARD));

        await table.endTurn();
        // The 14 hits the Wizard; with Shield it misses.
        const { played: hit, rollMode } = await satyrAttacks(table, rolls(14));
        expect(rollMode).toBe("disadvantage");
        expect(offeredCommands(hit)).toContain("castTriggeredReactionSpell");
        const shielded = await table.react(
          hit,
          "castTriggeredReactionSpell",
          [],
        );
        expect(hitPointsOf(shielded, WIZARD)).toBe(hitPointsOf(hit, WIZARD));

        await table.act(casts(CROSSING), [failsSave(SATYR)]);
        expect(await summaries(table)).toContain(CROSSING);
        await table.act(casts(CROSSING), [succeedsOnSave(SATYR)]);
        expect(await summaries(table)).not.toContain(CROSSING);
        expect(await summaries(table)).toContain(
          reports("in", `${WIZARD}, ${SATYR}`),
        );

        await table.endTurn();
        await table.act(casts("Use Resilient Sphere."), [
          castsAtWilling(WIZARD),
        ]);
        // Sphere spent the Magic action; observe its roll on a fresh turn.
        await roundPasses(table);
        expect((await table.acts()).some(casts("Roll Enclosing Barrier"))).toBe(
          true,
        );
        // Membership is a physical report, even while the Circle's caster is enclosed.
        await reportsInside(surface, table, [WIZARD, SATYR]);
        expect(await summaries(table)).toContain(
          reports("in", `${WIZARD}, ${SATYR}`),
        );
        await table.act(casts("End Concentration"), []);
        expect((await table.acts()).some(casts("Roll Enclosing Barrier"))).toBe(
          false,
        );
        await table.endTurn();
        expect((await satyrAttacks(table, misses)).rollMode).toBe(
          "disadvantage",
        );
        await table.endTurn();
        await table.act(casts("Use Dispel Magic."), [choosesTheCircle]);
        expect((await summaries(table)).join()).not.toContain(CIRCLE);
        await table.endTurn();
        expect((await satyrAttacks(table, misses)).rollMode).toBe("normal");
        expect(await endsBattle(table)).toBeUndefined();
      });
    });

    it("cast in reverse, holds a creature that can try to leave on another's turn", async () => {
      await Table.open(surface, async (table) => {
        await startsBattle(table);
        await castsTheCircle(table, {
          direction: "keepsIn",
          insideIds: [SATYR],
        });
        await table.endTurn();
        expect((await satyrAttacks(table, misses)).rollMode).toBe(
          "disadvantage",
        );
        await table.endTurn();
        await table.act(casts(CROSSING), [succeedsOnSave(SATYR)]);
        expect(await summaries(table)).toContain(reports("out", "none"));

        await table.endTurn();
        expect((await satyrAttacks(table, misses)).rollMode).toBe("normal");
        await table.endTurn();
        // The circle lasts an hour, so the table takes over the rest of it.
        expect(await endsBattle(table)).toMatchObject([
          {
            name: "Magic Circle",
            on: { combatantId: WIZARD },
            from: { combatantId: WIZARD },
            timeLeft: expect.stringMatching(/^59 minutes/),
          },
        ]);
      });
    });

    it("refuses each wrong circle, and the cast can be cancelled", async () => {
      await Table.open(surface, async (table) => {
        await startsBattle(table);
        await castsForTenTurns(table);
        await refusesEach(table, FINISH, WRONG_CIRCLES);
        const { refused, text } = await table.call("cancel_battle_action", {
          expectedSelectionId: "battle-action-selection:1",
        });
        expect(refused, text).toBe(false);
        expect(await summaries(table)).toContain(FINISH);
        // The turn ends without the circle, and with it the casting.
        await table.goesOn();
      });
    });

    it("refuses each wrong report and crossing save, and the battle goes on", async () => {
      await Table.open(surface, async (table) => {
        await startsBattle(table);
        await castsTheCircle(table);
        for (const [ids, message] of [
          [["nobody"], "must be in the battle"],
          [[SATYR, SATYR], "inside a warded area once"],
        ] as const) {
          const reported = await reportsInside(surface, table, ids);
          expect(reported.operation.result.result).toMatchObject({
            tag: "invalid",
            message: expect.stringContaining(message),
          });
        }
        expect(await summaries(table)).toContain(reports("in", WIZARD));

        const open = await refusesEach(table, CROSSING, WRONG_SAVES);
        // The creature has chosen to cross, so its save can't be taken back.
        await cannotCancel(table);
        await table.settle(open, [failsSave(SATYR)]);
        await table.goesOn();
      });
    });
  },
);

playsGoOnRecord(import.meta.filename);
