// .references/srd-5.2.1/spells.md, "Daylight" and "Darkness", played from the
// casting to the end of the battle, with characters that the tools make.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  says,
  seesTheCasting,
} from "./cancelled-battle-action.test-support.ts";
import {
  type CharacterWishes,
  accepted,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import { attacksFrom, rolls } from "./damage-reaction-answers.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  type Json,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  ifAsked,
} from "./damage-reaction-table.test-support.ts";
import { castsSpell } from "./impossible-spell-battle.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const CLERIC = "cleric";
const SORCERER = "sorcerer";
const SECOND_SORCERER = "second-sorcerer";
const LAMP = "lamp";
const CLEARING = "clearing";
const HOLLOW = "hollow";
const CELLAR = "cellar";

const COMMON = ["background_soldier", "species_human", "option_b"];

/** A Cleric 5 with Daylight. */
const cleric: CharacterWishes = {
  name: CLERIC,
  classPath: [
    "class_cleric",
    "class_cleric",
    "class_cleric",
    "class_cleric",
    "class_cleric",
  ],
  abilityScores: { str: 13, dex: 8, con: 14, int: 10, wis: 15, cha: 12 },
  options: [...COMMON, "two_and_one:wis:con", "daylight"],
};

/** A Sorcerer 5 with Darkness, Counterspell and Shield. */
const sorcererNamed = (name: string): CharacterWishes => ({
  name,
  classPath: [
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
  ],
  abilityScores: { str: 8, dex: 13, con: 14, int: 10, wis: 12, cha: 15 },
  options: [
    ...COMMON,
    "two_and_one:cha:con",
    "darkness",
    "counterspell",
    "shield",
  ],
});

type Name = typeof CLERIC | typeof SORCERER | typeof SECOND_SORCERER;

/** The tools make these characters, and they take their turns in this order. */
const plays = (
  surface: (typeof SURFACES)[number],
  order: readonly (Name | typeof OGRE)[],
  play: (table: Table) => Promise<void>,
): Promise<void> =>
  Table.openSaved(surface, async (table) => {
    const initialCombatants = [];
    for (const [index, name] of order.entries())
      initialCombatants.push({
        ...(name === OGRE
          ? {
              kind: "statBlock",
              statBlockId: "stat_block_ogre",
              admissionSource: { kind: "encounterParticipant" },
            }
          : {
              kind: "characterSession",
              characterId: await createsCharacter(
                table,
                name === CLERIC ? cleric : sorcererNamed(name),
              ),
            }),
        combatantId: name,
        initiative: 20 - index,
        ammunitionStocks: [],
      });
    await table.played("start_battle", {
      battleId: "battle:daylight",
      initiativeMode: "direct",
      companionAdmissions: [],
      initialCombatants,
    });
    await play(table);
  });

const AreaHoleSchema = Schema.Struct({
  spellCreatedDarknessOverlapChoices: Schema.optionalKey(
    Schema.Array(
      Schema.Struct({ effectRef: Schema.String, areaId: Schema.String }),
    ),
  ),
  spellCreatedLightOverlapChoices: Schema.optionalKey(
    Schema.Array(
      Schema.Struct({ effectRef: Schema.String, attachment: Schema.Unknown }),
    ),
  ),
});

/** Sheds the sunlight and names each listed area of Darkness it reaches. */
const shedsSunlight =
  (origin: Json, reaches: (areaId: string) => boolean): Answer =>
  (hole) => {
    if (hole.kind !== "spellAreaChoice") return undefined;
    const { spellCreatedDarknessOverlapChoices: standing = [] } =
      Schema.decodeUnknownSync(AreaHoleSchema)(hole);
    return {
      value: {
        kind: "sunlightArea",
        origin,
        spellCreatedDarknessOverlaps: standing
          .filter(({ areaId }) => reaches(areaId))
          .map(({ effectRef }) => ({
            kind: "spellCreatedDarknessOverlapsArea",
            effectRef,
          })),
      },
    };
  };

/** Fills a place with Darkness and names each listed light it reaches. */
const fillsWithDarkness =
  (
    reaches: (attachment: unknown) => boolean,
    asked: unknown[] = [],
    areaId = HOLLOW,
  ): Answer =>
  (hole) => {
    if (hole.kind !== "spellAreaChoice") return undefined;
    const { spellCreatedLightOverlapChoices: lights = [] } =
      Schema.decodeUnknownSync(AreaHoleSchema)(hole);
    asked.push(...lights.map(({ attachment }) => attachment));
    return {
      value: {
        kind: "magicalDarknessArea",
        areaId,
        originAnchor: { kind: "tableSelectedPoint" },
        spellCreatedLightOverlaps: lights
          .filter(({ attachment }) => reaches(attachment))
          .map(({ effectRef }) => ({
            kind: "spellCreatedLightOverlapsArea",
            effectRef,
          })),
      },
    };
  };

const onTheLamp = { kind: "object", objectId: LAMP, wornOrCarried: false };

const LitStateSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          lightEmitters: Schema.Array(
            Schema.Struct({
              attachment: Schema.Unknown,
              emission: Schema.Unknown,
            }),
          ),
          obscurementZones: Schema.Array(
            Schema.Struct({ area: Schema.Struct({ areaId: Schema.String }) }),
          ),
        }),
      }),
    }),
  }),
});

/** What the tools show of the light and the Darkness on the battlefield. */
async function lightAndDarkness(table: Table) {
  const { json } = await table.call("read_battle_state", {});
  const { lightEmitters, obscurementZones } =
    Schema.decodeUnknownSync(LitStateSchema)(json).operation.result.envelope
      .checkpoint;
  return {
    sunlight: lightEmitters.map(({ attachment }) => attachment),
    darkness: obscurementZones.map(({ area }) => area.areaId),
  };
}

const FillSchema = Schema.Struct({ value: JsonSchema });

/** The same answer with a changed value. */
const changed =
  (answer: Answer, change: (value: Json) => Json): Answer =>
  (hole) => {
    const fill = answer(hole);
    return fill === undefined
      ? undefined
      : {
          value: change(Schema.decodeUnknownSync(FillSchema)(fill).value),
        };
  };

const overlapsOf = (value: Json, what: "Darkness" | "Light") =>
  Schema.decodeUnknownSync(Schema.NonEmptyArray(JsonSchema))(
    value[`spellCreated${what}Overlaps`],
  );

const namesTwice = (value: Json, what: "Darkness" | "Light"): Json => {
  const overlaps = overlapsOf(value, what);
  return {
    ...value,
    [`spellCreated${what}Overlaps`]: [...overlaps, ...overlaps],
  };
};

/** Names an effect of the same creature that isn't on the battlefield. */
const namesUnknown = (value: Json, what: "Darkness" | "Light"): Json => ({
  ...value,
  [`spellCreated${what}Overlaps`]: overlapsOf(value, what).map((overlap) => ({
    ...overlap,
    effectRef: String(overlap.effectRef).replace(
      /"ordinal":\d+\}$/u,
      '"ordinal":999}',
    ),
  })),
});

const CancellationSchema = Schema.Struct({
  tool: Schema.Literal("cancel_battle_action"),
  arguments: JsonSchema,
});
const CancellableSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      actionCancellation: Schema.optionalKey(CancellationSchema),
    }),
  }),
  chatGptBattleOperations: Schema.optionalKey(
    Schema.Struct({ cancellation: Schema.optionalKey(CancellationSchema) }),
  ),
});

/** Nobody sees the cast, which leaves the question about the area. */
const nobodySees: Answer = ({ kind }) =>
  kind === "targetSpatialFacts" ? { spatialFacts: [] } : undefined;

/** Each answer is refused with the question still open; then nothing was cast. */
async function refusesThenCancels(
  table: Table,
  spell: string,
  wrong: readonly Answer[],
) {
  const before = await lightAndDarkness(table);
  await expect(table.act(castsSpell(spell), [nobodySees])).rejects.toThrow(
    "Nobody answers",
  );
  for (const answer of wrong) {
    const open = await table.played("read_battle_state", {});
    expect(
      open.operation.result.envelope.frontier.holes?.map(({ kind }) => kind),
    ).toContain("spellAreaChoice");
    await expect(table.settle(open, [answer])).rejects.toThrow(
      /invalid|provide_battle_input|fill_battle_hole/u,
    );
  }
  const { operation, chatGptBattleOperations } = Schema.decodeUnknownSync(
    CancellableSchema,
  )((await table.call("read_battle_state", {})).json);
  const cancellation =
    chatGptBattleOperations?.cancellation ??
    operation.result.actionCancellation;
  if (cancellation === undefined) throw new Error("It can't be cancelled.");
  const { refused, text } = await table.call(
    cancellation.tool,
    cancellation.arguments,
  );
  expect(refused, text).toBe(false);
  expect(await lightAndDarkness(table)).toEqual(before);
  expect((await table.acts()).some(castsSpell(spell))).toBe(true);
}

// .references/srd-5.2.1/spells.md (Daylight): "If any of this spell's area
// overlaps with an area of Darkness created by a spell of level 3 or lower,
// that other spell is dispelled."
describe.each(SURFACES)("Daylight on the %s surface", (surface) => {
  it("sheds sunlight from a point, and leaves its hour to the table", async () => {
    await plays(surface, [CLERIC, SORCERER], async (table) => {
      const cast = await table.act(castsSpell("Daylight"), [
        shedsSunlight({ kind: "point", areaId: CLEARING }, () => false),
      ]);
      expect(cast.operation.result.result?.tag).toBe("resolved");
      expect(await lightAndDarkness(table)).toEqual({
        sunlight: [{ kind: "area", areaId: CLEARING }],
        darkness: [],
      });
      await table.endTurn();
      // "For the duration", an hour that the table goes on counting.
      expect(await accepted(table, "end_battle", {})).toMatchObject({
        leftToTable: {
          effects: [
            {
              name: "Daylight",
              on: { combatantId: CLERIC },
              timeLeft: "1 hour",
            },
          ],
        },
      });
    });
  });

  it("asks which standing Darkness it reaches, and dispels it", async () => {
    await plays(surface, [SORCERER, CLERIC], async (table) => {
      await table.act(castsSpell("Darkness"), [fillsWithDarkness(() => false)]);
      expect((await lightAndDarkness(table)).darkness).toEqual([HOLLOW]);
      await table.endTurn();
      await table.act(castsSpell("Daylight"), [
        shedsSunlight(onTheLamp, (areaId) => areaId === HOLLOW),
      ]);
      expect(await lightAndDarkness(table)).toEqual({
        sunlight: [{ kind: "object", objectId: LAMP }],
        darkness: [],
      });
      await table.goesOn();
    });
  });

  it("is listed when Darkness is cast, and dispels one that appears in it", async () => {
    await plays(surface, [CLERIC, SORCERER], async (table) => {
      await table.act(castsSpell("Daylight"), [
        shedsSunlight(onTheLamp, () => false),
      ]);
      await table.endTurn();
      const asked: unknown[] = [];
      await table.act(castsSpell("Darkness"), [
        fillsWithDarkness(() => true, asked),
      ]);
      expect(asked).toEqual([{ kind: "object", objectId: LAMP }]);
      expect(await lightAndDarkness(table)).toEqual({
        sunlight: [{ kind: "object", objectId: LAMP }],
        darkness: [],
      });
      await table.goesOn();
    });
  });

  it("dispels Darkness that the lit object is carried into later", async () => {
    await plays(surface, [CLERIC, SORCERER], async (table) => {
      await table.act(castsSpell("Daylight"), [
        shedsSunlight(onTheLamp, () => false),
      ]);
      await table.endTurn();
      await table.act(castsSpell("Darkness"), [fillsWithDarkness(() => false)]);
      expect((await lightAndDarkness(table)).darkness).toEqual([HOLLOW]);
      await table.act(({ label }) => label === "Disperse Darkness", []);
      expect((await lightAndDarkness(table)).darkness).toEqual([]);
      await table.goesOn();
    });
  });

  it("tells the Darkness of two casters apart when the sunlight reaches one", async () => {
    const order = [SORCERER, SECOND_SORCERER, CLERIC] as const;
    await plays(surface, order, async (table) => {
      await table.act(castsSpell("Darkness"), [fillsWithDarkness(() => false)]);
      await table.endTurn();
      await table.act(castsSpell("Darkness"), [
        fillsWithDarkness(() => false, [], CELLAR),
      ]);
      await table.endTurn();
      await table.act(castsSpell("Daylight"), [
        shedsSunlight(onTheLamp, () => false),
      ]);
      const acts = (await table.acts()).map(
        ({ label, summary }) => `${label}: ${summary}`,
      );
      expect(acts).toHaveLength(new Set(acts).size);
      await table.act(
        ({ label, summary }) =>
          label === "Disperse Darkness" &&
          summary ===
            `Report that a spell's sunlight now reaches the area of Darkness (${CELLAR}), which dispels it.`,
        [],
      );
      expect((await lightAndDarkness(table)).darkness).toEqual([HOLLOW]);
      await table.goesOn();
    });
  });

  it("goes on shining while others attack, cast Shield and take their turns", async () => {
    await plays(surface, [CLERIC, OGRE, SORCERER], async (table) => {
      await table.act(castsSpell("Daylight"), [
        shedsSunlight(onTheLamp, () => false),
      ]);
      const before = await table.played("read_battle_state", {});
      await table.endTurn();
      // The Ogre's 14 hits the Sorcerer, and not once it casts Shield.
      const struck = await table.act(casts("Greatclub"), [
        attacksFrom(SORCERER, 5),
        rolls(14),
      ]);
      const shielded = await table.react(
        struck,
        "castTriggeredReactionSpell",
        [],
      );
      expect(hitPointsOf(shielded, SORCERER)).toBe(
        hitPointsOf(before, SORCERER),
      );
      await table.endTurn();
      await table.act(castsSpell("Darkness"), [fillsWithDarkness(() => true)]);
      expect(await lightAndDarkness(table)).toEqual({
        sunlight: [{ kind: "object", objectId: LAMP }],
        darkness: [],
      });
      await table.goesOn();
    });
  });

  it("refuses each wrong answer, and the cast can then be cancelled", async () => {
    await plays(surface, [SORCERER, CLERIC], async (table) => {
      await table.act(castsSpell("Darkness"), [fillsWithDarkness(() => false)]);
      await table.endTurn();
      const reached = shedsSunlight(onTheLamp, () => true);
      await refusesThenCancels(table, "Daylight", [
        shedsSunlight({ ...onTheLamp, wornOrCarried: true }, () => false),
        changed(reached, (value) => ({
          ...value,
          kind: "magicalDarknessArea",
        })),
        changed(
          reached,
          ({ spellCreatedDarknessOverlaps: _, ...value }) => value,
        ),
        changed(reached, (value) => namesTwice(value, "Darkness")),
        changed(reached, (value) => namesUnknown(value, "Darkness")),
      ]);
      expect((await lightAndDarkness(table)).darkness).toEqual([HOLLOW]);
      await table.goesOn();
    });
  });

  it("refuses each wrong answer about the light Darkness reaches", async () => {
    const order = [CLERIC, SORCERER, SECOND_SORCERER] as const;
    await plays(surface, order, async (table) => {
      await table.act(castsSpell("Daylight"), [
        shedsSunlight(onTheLamp, () => false),
      ]);
      await table.endTurn();
      const reached = fillsWithDarkness(() => true);
      await refusesThenCancels(table, "Darkness", [
        changed(reached, (value) => ({ ...value, kind: "sunlightArea" })),
        changed(reached, (value) => namesUnknown(value, "Light")),
      ]);
      await table.goesOn();
    });
  });
});

// ChatGPT asks who sees a cast only for Reaction spells, so only the regular
// surface offers Counterspell against another spell.
describe("Daylight that a Sorcerer answers with Counterspell", () => {
  /** Daylight over standing Darkness, up to the Cleric's save. */
  const countered = async (
    succeeded: boolean,
    after: (table: Table) => Promise<void>,
  ) => {
    await plays("regular", [SORCERER, CLERIC], async (table) => {
      await table.act(castsSpell("Darkness"), [fillsWithDarkness(() => false)]);
      await table.endTurn();
      await expect(
        table.act(castsSpell("Daylight"), [seesTheCasting]),
      ).rejects.toThrow("Nobody answers");
      const offered = await table.settle(
        await table.played("read_battle_state", {}),
        [shedsSunlight(onTheLamp, () => true)],
      );
      await table.react(offered, "castTriggeredReactionSpell", [
        ifAsked(nobodySees),
        says("savingThrowOutcome", {
          outcomes: [
            {
              targetId: CLERIC,
              succeeded,
              d20TestRoll: { tag: "single", naturalD20: succeeded ? 18 : 2 },
            },
          ],
        }),
      ]);
      await after(table);
    });
  };

  it("sheds its light and dispels the Darkness if the save succeeds", async () => {
    await countered(true, async (table) => {
      expect(await lightAndDarkness(table)).toEqual({
        sunlight: [{ kind: "object", objectId: LAMP }],
        darkness: [],
      });
      await table.goesOn();
    });
  });

  it("does neither if the save fails", async () => {
    await countered(false, async (table) => {
      expect(await lightAndDarkness(table)).toEqual({
        sunlight: [],
        darkness: [HOLLOW],
      });
      await table.goesOn();
    });
  });
});

playsGoOnRecord(import.meta.filename);
