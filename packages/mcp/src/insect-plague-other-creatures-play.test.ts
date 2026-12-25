// SRD 5.2.1 spells.md, "Insect Plague": "When the swarm appears, each creature
// in it makes a Constitution saving throw, taking 4d10 Piercing damage on a
// failed save". "Wind Wall": "When the wall appears, each creature in its area
// makes a Strength saving throw, taking 4d8 Bludgeoning damage on a failed
// save". "Wall of Fire": "When the wall appears, each creature in its area
// makes a Dexterity saving throw, taking 5d8 Fire damage on a failed save".
// "Black Tentacles": "Each creature in that area makes a Strength saving
// throw. On a failed save, it takes 3d6 Bludgeoning damage". "Cloudkill":
// "Each creature in the Sphere makes a Constitution saving throw, taking 5d8
// Poison damage on a failed save". "Grease": "When the grease appears, each
// creature standing in its area must succeed on a Dexterity saving throw or
// have the Prone condition." "Entangle": "Each creature (other than you) in
// the area when you cast the spell must succeed on a Strength saving throw or
// have the Restrained condition".
// The table makes a Druid 9, a Wizard 9 or a Wizard 1 with the creation tools
// and starts a battle with an Ogre. The caster casts the spell with the Ogre
// in its area, and the table reports the Ogre in it by following only what
// the tools say. Moonbeam offers no report as its Cylinder appears (#1186).
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { druidLevelEightKnownFormStatBlockIds } from "../../character-creation-runtime/src/druid-level-path-scenario.test-support.ts";
import { initialProgressionFill } from "../test-support/creation-hole-ids.ts";
import { failsSave } from "./damage-reaction-answers.test-support.ts";
import { PlayedSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  type Json,
  SURFACES,
  Table,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";

const OGRE = "ogre";

const ChoicesSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      creationInputs: Schema.Array(
        Schema.Struct({ holeId: Schema.String, fillSchema: Schema.Unknown }),
      ),
    }),
  }),
});
const OptionsSchema = Schema.Struct({
  properties: Schema.Struct({
    optionIds: Schema.Struct({
      minItems: Schema.Number,
      items: Schema.Union([
        Schema.Struct({ enum: Schema.Array(Schema.String) }),
        Schema.Struct({
          anyOf: Schema.Array(
            Schema.Struct({ enum: Schema.Array(Schema.String) }),
          ),
        }),
      ]),
    }),
  }),
});

/** Each question takes its first options, and these spells where they are. */
function picks(
  holeId: string,
  fillSchema: unknown,
  overrides: Readonly<Record<string, readonly string[]>>,
  chosen: Set<string>,
): Json {
  const override = Object.entries(overrides).find(([key]) =>
    holeId.endsWith(key),
  )?.[1];
  if (override !== undefined)
    return { kind: "choice", holeId, optionIds: override };
  const { optionIds } =
    Schema.decodeUnknownSync(OptionsSchema)(fillSchema).properties;
  const offered =
    "enum" in optionIds.items
      ? optionIds.items.enum
      : optionIds.items.anyOf.flatMap((member) => member.enum);
  // A Wizard's spellbook question at each level offers the spells it has.
  const options = holeId.includes("spellbook")
    ? offered.filter((option) => !chosen.has(option))
    : offered;
  const preferred = options.filter((option) =>
    [
      "insect_plague",
      "moonbeam",
      "wind_wall",
      "wall_of_fire",
      "grease",
      "entangle",
      "black_tentacles",
      "cloudkill",
    ].some((spell) => option.includes(spell)),
  );
  const picked = [
    ...preferred,
    ...options.filter((option) => !preferred.includes(option)),
  ].slice(0, optionIds.minItems);
  if (holeId.includes("spellbook"))
    for (const option of picked) chosen.add(option);
  return { kind: "choice", holeId, optionIds: picked };
}

/** A Druid 9 of the Circle of the Land, or a Wizard 1. */
const CASTERS = {
  druid: {
    progression: [
      "class_druid",
      ...Array<string>(8).fill("class_druid"),
    ] as const,
    picks: {},
    finalization: {
      druidCircleLand: { land: "polar" },
      druidWildShapeKnownFormStatBlockIds: druidLevelEightKnownFormStatBlockIds,
    },
  },
  wizard9: {
    progression: [
      "class_wizard",
      ...Array<string>(8).fill("class_wizard"),
    ] as const,
    picks: { equipment_purchase: ["weapon_dagger"] },
    finalization: {},
  },
  wizard: {
    progression: ["class_wizard"],
    picks: { equipment_purchase: ["weapon_dagger"] },
    finalization: {},
  },
} as const;

async function createsCaster(
  table: Table,
  caster: keyof typeof CASTERS,
): Promise<void> {
  const { progression, picks: overrides, finalization } = CASTERS[caster];
  const draftId = `draft:${caster}`;
  const chosen = new Set<string>();
  await table.call("create_character_draft", { draftId });
  let fills: readonly Json[] = [
    initialProgressionFill(progression),
    {
      kind: "choice",
      holeId: "cc:draft:draft.background",
      optionIds: ["background_sage"],
    },
    {
      kind: "choice",
      holeId: "cc:draft:draft.species",
      optionIds: ["species_human"],
    },
    {
      kind: "abilityScores",
      holeId: "cc:draft:draft.abilityScoreGeneration",
      method: "standardArray",
      value: { str: 8, dex: 14, con: 13, int: 10, wis: 15, cha: 12 },
    },
    {
      kind: "choice",
      holeId: "cc:draft:draft.languages",
      optionIds: ["Dwarvish", "Goblin"],
    },
    {
      kind: "choice",
      holeId: "cc:draft:draft.alignment",
      optionIds: ["neutral_good"],
    },
  ];
  for (let revision = 0; fills.length > 0; revision += 1) {
    const { refused, text, json } = await table.call(
      "apply_character_creation_choices",
      { draftId, expectedRevision: revision, fills },
    );
    if (refused) throw new Error(text);
    fills = Schema.decodeUnknownSync(ChoicesSchema)(
      json,
    ).operation.result.creationInputs.map(({ holeId, fillSchema }) =>
      picks(holeId, fillSchema, overrides, chosen),
    );
  }
  const { refused, text } = await table.call("finalize_character", {
    draftId,
    ...finalization,
  });
  if (refused || !text.includes('"tag":"ready"')) throw new Error(text);
}

async function startsBattle(
  table: Table,
  caster: keyof typeof CASTERS,
): Promise<void> {
  const { refused, text } = await table.call("start_battle", {
    battleId: "battle:appearing-areas",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId: `character:draft%3A${caster}`,
        combatantId: caster,
        initiative: 20,
        ammunitionStocks: [],
      },
      {
        kind: "statBlock",
        statBlockId: "stat_block_ogre",
        combatantId: OGRE,
        initiative: 10,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
  if (refused) throw new Error(text);
}

const placed =
  (area: Json): Answer =>
  (hole) =>
    hole.kind === "spellAreaChoice" ? { value: area } : undefined;

const wall = (areaId: string) => ({
  kind: "anchoredPointOriginWallArea",
  areaId,
  originAnchor: { kind: "tableSelectedPoint" },
});

const sphere = (areaId: string) => ({
  kind: "anchoredPointOriginSphereArea",
  areaId,
  originAnchor: { kind: "tableSelectedPoint" },
});

/**
 * Each spell, who casts it, where the table puts its area, and the damage of
 * its twos.
 */
const SPELLS = [
  {
    spell: "Insect Plague",
    caster: "druid",
    area: sphere("locusts"),
    damage: 8,
  },
  { spell: "Wind Wall", caster: "druid", area: wall("wind"), damage: 8 },
  { spell: "Wall of Fire", caster: "druid", area: wall("fire"), damage: 10 },
  {
    spell: "Black Tentacles",
    caster: "wizard9",
    area: {
      kind: "unanchoredPointOriginGroundSquareArea",
      areaId: "tentacles",
      casterSightFacts: {
        distanceFeet: 30,
        cover: "none",
        hasSightLine: true,
        illumination: "brightLight",
      },
    },
    damage: 6,
  },
  { spell: "Cloudkill", caster: "wizard9", area: sphere("fog"), damage: 10 },
] as const;

const AreaDamageSchema = Schema.Struct({
  persistentAreaSaveDamage: Schema.Struct({
    damage: Schema.Struct({ expr: Schema.Struct({ dice: Schema.Number }) }),
  }),
});

/** Every die of the area's damage rolls a 2. */
const rollsAreaTwos: Answer = (hole) =>
  hole.kind === "rolledDice"
    ? {
        value: [
          {
            results: Array<number>(
              Schema.decodeUnknownSync(AreaDamageSchema)(hole)
                .persistentAreaSaveDamage.damage.expr.dice,
            ).fill(2),
          },
        ],
      }
    : undefined;

const HoleSchema = Schema.Struct({
  kind: Schema.String,
  holeId: Schema.String,
});
const ReportsSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({
          acts: Schema.Array(
            Schema.Struct({
              label: Schema.String,
              summary: Schema.String,
              subject: Schema.Record(Schema.String, Schema.Unknown),
              initialHoles: Schema.optionalKey(
                Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
              ),
              otherActorIds: Schema.optionalKey(Schema.Array(Schema.String)),
            }),
          ),
        }),
      }),
    }),
  }),
});

/** The regular reports of the area's appearance, and whom each is open for. */
async function appearances(table: Table, spell: string) {
  const { json } = await table.call("discover_battle_acts", {});
  return Schema.decodeUnknownSync(ReportsSchema)(
    json,
  ).operation.result.envelope.frontier.acts.filter(({ label }) =>
    label.startsWith(`${spell} Appears on`),
  );
}

/**
 * The table reports that the Ogre was in the area when it appeared, as the
 * tools say: by the Ogre's own act, or by an act whose otherActorIds names it.
 */
async function reportsOgre(
  table: Table,
  surface: (typeof SURFACES)[number],
  spell: string,
  answers: readonly Answer[],
) {
  const label = `${spell} Appears on ${OGRE}`;
  if (surface === "chatgpt")
    return table.act((act) => act.label === label, answers);
  const reports = await appearances(table, spell);
  const own = reports.find((act) => act.label === label);
  const report =
    own ?? reports.find(({ otherActorIds }) => otherActorIds?.includes(OGRE));
  if (report === undefined) throw new Error(`Nothing reports ${OGRE}.`);
  const [hole] = report.initialHoles ?? [];
  if (hole === undefined) throw new Error(`${report.label} asks nothing.`);
  if (own === undefined)
    expect(report.summary).toContain(
      "To report one of otherActorIds instead, send its id as the subject's actorId and as targetId in a saving throw's outcome",
    );
  const { kind, holeId } = Schema.decodeUnknownSync(HoleSchema)(hole);
  const answer = answers
    .map((answered) => answered(hole))
    .find((value) => value !== undefined);
  return table.settle(
    await table.answer(
      { ...report.subject, actorId: OGRE },
      { kind, holeId, ...answer },
    ),
    answers.filter((answered) => answered(hole) === undefined),
  );
}

const ConditionsSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              conditions: Schema.Array(Schema.String),
            }),
          ),
        }),
      }),
    }),
  }),
});

async function conditionsOf(table: Table, id: string) {
  const { json } = await table.call("read_battle_state", {});
  return Schema.decodeUnknownSync(ConditionsSchema)(
    json,
  ).operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId }) => combatantId === id,
  )?.conditions;
}

describe.each(SURFACES)(
  "an area that appears on another creature, on the %s surface",
  (surface) => {
    it.each(SPELLS)(
      "$spell damages the Ogre in it as it appears",
      async ({ spell, caster, area, damage }) => {
        await Table.open(surface, async (table) => {
          table.failOnUnaskedAnswers();
          await createsCaster(table, caster);
          await startsBattle(table, caster);
          await table.act(({ label }) => label === spell, [placed(area)]);

          const reported = await reportsOgre(table, surface, spell, [
            failsSave(OGRE),
            rollsAreaTwos,
          ]);
          expect(hitPointsOf(reported, OGRE)).toBe(68 - damage);
          // The Ogre's report is taken, and the Druid's is still open.
          if (surface === "regular")
            expect(
              (await appearances(table, spell)).flatMap(
                ({ label, otherActorIds = [] }) => [label, ...otherActorIds],
              ),
            ).toEqual([`${spell} Appears on ${caster}`]);

          await table.goesOn();
        });
      },
    );

    it.each([
      ["Grease", "wizard", "grease", "prone"],
      ["Entangle", "druid", "vines", "restrained"],
    ] as const)(
      "%s asks for the Ogre in its area in the casting's own save",
      async (spell, caster, areaId, condition) => {
        await Table.open(surface, async (table) => {
          table.failOnUnaskedAnswers();
          await createsCaster(table, caster);
          await startsBattle(table, caster);
          const area = { originAnchorId: caster, affectedTargetIds: [OGRE] };
          await table.act(
            ({ label }) => label === spell,
            [
              failsSave(
                OGRE,
                spell === "Grease"
                  ? { kind: "persistentAreaSaveConditionArea", ...area, areaId }
                  : area,
              ),
            ],
          );

          expect(await conditionsOf(table, OGRE)).toContain(condition);
          await table.goesOn();
        });
      },
    );
  },
);

const AvailableCancellationSchema = Schema.Struct({
  kind: Schema.Literal("available"),
  tool: Schema.String,
  arguments: Schema.Record(Schema.String, Schema.Unknown),
});
const CancellationSchema = Schema.Struct({
  chatGptBattleOperations: Schema.Struct({ cancellation: Schema.Unknown }),
});
const OpenedSchema = Schema.Struct({
  chatGptBattleOperations: Schema.Struct({
    cancellation: AvailableCancellationSchema,
  }),
});
const RefusedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      result: Schema.Struct({
        tag: Schema.Literal("invalid"),
        message: Schema.String,
      }),
      actionCancellation: AvailableCancellationSchema,
    }),
  }),
});

/** The Druid's report of Insect Plague, cast on the Druid and the Ogre. */
async function swarmReport(table: Table) {
  await createsCaster(table, "druid");
  await startsBattle(table, "druid");
  const [{ area }] = SPELLS;
  await table.act(({ label }) => label === "Insect Plague", [placed(area)]);
  const [report] = await appearances(table, "Insect Plague");
  const [hole] = report?.initialHoles ?? [];
  if (report === undefined || hole === undefined)
    throw new Error("Expected the Druid's report.");
  const { kind, holeId } = Schema.decodeUnknownSync(HoleSchema)(hole);
  const failedSave = (creature: string) => ({
    kind,
    holeId,
    value: {
      outcomes: [{ targetId: creature, succeeded: false, withoutRoll: true }],
    },
  });
  const druidHp = hitPointsOf(
    await table.played("read_battle_state", {}),
    "druid",
  );
  return { subject: report.subject, failedSave, druidHp };
}

// The summary says to change both ids. A report that changes only one of them
// is refused. The report it opened has no answer yet, so the table can cancel
// it, and the Druid outside the swarm isn't hurt.
it.each([
  ["the outcome", "druid", OGRE],
  ["the subject", OGRE, "druid"],
] as const)(
  "refuses a regular report for the Ogre that changes only %s, and then takes the right one",
  async (changed, actorId, targetId) => {
    await Table.open("regular", async (table) => {
      const { subject, failedSave, druidHp } = await swarmReport(table);

      const wrong = await table.call("fill_battle_hole", {
        subject: { ...subject, actorId },
        fill: failedSave(targetId),
      });
      const { result, actionCancellation } = Schema.decodeUnknownSync(
        RefusedSchema,
      )(wrong.json).operation.result;
      expect(result.message).toBe(
        "stationary persistent area Saving Throw outcome must match the triggering target.",
      );
      // A report opened for the Druid must be withdrawn; one opened for the
      // Ogre can take the right answer as it is.
      if (changed === "the outcome") {
        const cancelled = await table.call(
          actionCancellation.tool,
          actionCancellation.arguments,
        );
        expect(cancelled.refused).toBe(false);
      }

      const stung = await table.settle(
        await table.answer({ ...subject, actorId: OGRE }, failedSave(OGRE)),
        [rollsAreaTwos],
      );
      expect(hitPointsOf(stung, OGRE)).toBe(68 - 8);
      expect(hitPointsOf(stung, "druid")).toBe(druidHp);

      // The Ogre's report is taken, so it can't be sent again.
      const again = await table.call("fill_battle_hole", {
        subject: { ...subject, actorId: OGRE },
        fill: failedSave(OGRE),
      });
      expect(again.refused).toBe(true);
      await table.goesOn();
    });
  },
);

it("refuses a regular report for a creature the list doesn't name, and the turn goes on", async () => {
  await Table.open("regular", async (table) => {
    const { subject, failedSave, druidHp } = await swarmReport(table);

    const stranger = await table.call("fill_battle_hole", {
      subject: { ...subject, actorId: "goblin" },
      fill: failedSave("goblin"),
    });
    expect(stranger.refused).toBe(true);

    // A report withdrawn and never answered keeps nobody from ending the turn.
    const wrong = await table.call("fill_battle_hole", {
      subject,
      fill: failedSave(OGRE),
    });
    const { actionCancellation } = Schema.decodeUnknownSync(RefusedSchema)(
      wrong.json,
    ).operation.result;
    expect(
      (await table.call(actionCancellation.tool, actionCancellation.arguments))
        .refused,
    ).toBe(false);
    expect(
      hitPointsOf(await table.played("read_battle_state", {}), "druid"),
    ).toBe(druidHp);
    await table.goesOn();
  });
});

// A ChatGPT host opens a report with its ready call. One opened for a creature
// that wasn't in the swarm can be cancelled, and the right one taken.
it("lets a ChatGPT host cancel the report it opened for the wrong creature", async () => {
  await Table.open("chatgpt", async (table) => {
    await createsCaster(table, "druid");
    await startsBattle(table, "druid");
    const [{ area }] = SPELLS;
    await table.act(({ label }) => label === "Insect Plague", [placed(area)]);
    const druidHp = hitPointsOf(
      await table.played("read_battle_state", {}),
      "druid",
    );
    const [ready] =
      (await table.acts()).find(
        ({ label }) => label === "Insect Plague Appears on druid",
      )?.readyCalls ?? [];
    if (ready === undefined) throw new Error("Expected the Druid's report.");
    const opened = await table.call(ready.tool, ready.arguments);
    const { cancellation } = Schema.decodeUnknownSync(OpenedSchema)(
      opened.json,
    ).chatGptBattleOperations;
    const cancelled = await table.call(
      cancellation.tool,
      cancellation.arguments,
    );
    expect(cancelled.refused).toBe(false);

    // Once the Ogre's save is answered, its report can't be withdrawn.
    const [ogre] =
      (await table.acts()).find(
        ({ label }) => label === `Insect Plague Appears on ${OGRE}`,
      )?.readyCalls ?? [];
    if (ogre === undefined) throw new Error("Expected the Ogre's report.");
    const [save] =
      (await table.played(ogre.tool, ogre.arguments)).operation.result.envelope
        .frontier.holes ?? [];
    if (save === undefined) throw new Error("Expected the Ogre's save.");
    const saved = await table.call("provide_battle_input", {
      fill: { kind: save.kind, holeId: save.holeId, ...failsSave(OGRE)(save) },
    });
    expect(
      Schema.decodeUnknownSync(CancellationSchema)(saved.json)
        .chatGptBattleOperations.cancellation,
    ).toEqual({ kind: "unavailable", reason: "acceptedOutcome" });
    const stung = await table.settle(
      Schema.decodeUnknownSync(PlayedSchema)(saved.json),
      [rollsAreaTwos],
    );
    expect(hitPointsOf(stung, OGRE)).toBe(68 - 8);
    expect(hitPointsOf(stung, "druid")).toBe(druidHp);
    await table.goesOn();
  });
});

// "Moonbeam": "A creature also makes this save when [...] it enters the spell's
// area or ends its turn there". "Grease": "A creature that enters the area or
// ends its turn there must also succeed on that save or fall Prone".
describe.each(SURFACES)("on the %s surface", (surface) => {
  it.each([
    {
      spell: "Moonbeam",
      caster: "druid",
      cast: placed({
        kind: "anchoredPointOriginCylinderArea",
        areaId: "beam",
        originAnchor: { kind: "tableSelectedPoint" },
      }),
    },
    {
      spell: "Grease",
      caster: "wizard",
      cast: failsSave(OGRE, {
        kind: "persistentAreaSaveConditionArea",
        originAnchorId: "wizard",
        affectedTargetIds: [OGRE],
        areaId: "grease",
      }),
    },
  ] as const)(
    "withdraws a report of $spell for a creature that isn't in it",
    async ({ spell, caster, cast }) => {
      await Table.open(surface, async (table) => {
        await createsCaster(table, caster);
        await startsBattle(table, caster);
        await table.act(({ label }) => label === spell, [cast]);
        const state = async () =>
          (await table.played("read_battle_state", {})).operation.result
            .envelope;
        const before = await state();

        const report = (await table.acts()).find(
          ({ label }) => label === `${spell} Saving Throw`,
        );
        if (report === undefined) throw new Error("Expected the report.");
        const [ready] = report.readyCalls ?? [];
        const [hole] = report.initialHoles ?? [];
        // A regular host opens the report by a refused answer: it names the Ogre.
        const { json } =
          ready === undefined
            ? await table.call("fill_battle_hole", {
                subject: report.subject,
                fill: {
                  ...Schema.decodeUnknownSync(HoleSchema)(hole),
                  value: {
                    outcomes: [
                      { targetId: OGRE, succeeded: false, withoutRoll: true },
                    ],
                  },
                },
              })
            : await table.call(ready.tool, ready.arguments);
        const { tool, arguments: selection } =
          ready === undefined
            ? Schema.decodeUnknownSync(RefusedSchema)(json).operation.result
                .actionCancellation
            : Schema.decodeUnknownSync(OpenedSchema)(json)
                .chatGptBattleOperations.cancellation;
        expect((await table.call(tool, selection)).refused).toBe(false);

        expect(await state()).toEqual(before);
        await table.goesOn();
      });
    },
  );
});
