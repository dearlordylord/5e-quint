// Land's Aid (SRD 5.2.1 classes.md, Circle of the Land): "Each creature of your
// choice in a 10-foot-radius Sphere centered on a point within 60 feet of you
// must make a Constitution saving throw ... One creature of your choice in
// that area regains a number of Hit Points equal to 2d6." The saves and the
// healing are of creatures in the Sphere, so the tools ask who is in it first
// (GH-1567). A save for a creature outside it is refused, and the question
// stays open. The table answers only what the tools ask, to end_battle.
import { combatantId } from "@dnd/battle-runtime";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { characterSheet } from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import {
  druidLevelEightKnownFormStatBlockIds,
  druidLevelPathScenario,
} from "../../character-creation-runtime/src/druid-level-path-scenario.test-support.ts";
import { monkLevelPathScenario } from "../../character-creation-runtime/src/monk-level-path-scenario.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { inSphere, saves } from "./area-feature-answers.test-support.ts";
import {
  attacksFrom,
  declines,
  hits,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  battleOf,
  ogre,
  withHitPoints,
} from "./damage-reaction-battle.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  MONK,
  OGRE,
  SURFACES,
  type Json,
  Table,
  casts,
  hitPointsOf,
  ifAsked,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import {
  answersRest,
  leavesOpen,
  openQuestion,
  refusal,
  rollsFor,
} from "./lowering-dice-play.test-support.ts";

const DRUID = "druid";
const FAR_OGRE = "far-ogre";

const druid = (initiative: number) =>
  characterSheet({
    characterIdText: "character:druid",
    combatantId: combatantId(DRUID),
    build: createClassLevelPathBuild(druidLevelPathScenario, unitLibrary, 8),
    initiative,
    unitLibrary,
    druidCircleLand: { land: "arid" },
    druidWildShapeKnownFormStatBlockIds: druidLevelEightKnownFormStatBlockIds,
  });

const monk = (initiative: number) =>
  characterSheet({
    characterIdText: "character:monk",
    combatantId: combatantId(MONK),
    build: createClassLevelPathBuild(monkLevelPathScenario, unitLibrary, 10),
    initiative,
    unitLibrary,
  });

type Surface = (typeof SURFACES)[number];

const MONK_HP = 50;
const SPHERE = "Magic Action damage and healing Sphere membership";
const SAVES = "Magic Action damage and healing Constitution Saving Throws";
const OUTSIDE =
  "Magic Action damage and healing target must be in the supplied Sphere area.";
const REFUSED_OUTSIDE = {
  operation: { result: { result: { tag: "invalid", message: OUTSIDE } } },
};
/** Each wrong answer to the Sphere, and what the battle says to it. */
const WRONG_SPHERES = (fact: Json): readonly (readonly [Json[], string])[] => [
  [
    [{ ...fact, targetIds: [] }],
    "Expected a value with a length of at least 1",
  ],
  [[fact, fact], "requires caller-supplied Sphere area membership."],
  [
    [{ ...fact, targetIds: [MONK, MONK] }],
    "Sphere membership requires unique creatures in this battle.",
  ],
];

const SphereQuestionSchema = Schema.Struct({
  holeId: Schema.String,
  label: Schema.String,
  sphereFactRequest: JsonSchema,
});
const HoleSchema = Schema.Struct({
  kind: Schema.String,
  holeId: Schema.String,
});
const SavesSchema = Schema.Struct({ targetIds: Schema.Array(Schema.String) });
const FrontierSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({
          holes: Schema.NonEmptyArray(Schema.Unknown),
        }),
      }),
    }),
  }),
});

/** The questions the battle has open now. */
const openHoles = async (table: Table) => {
  const { json } = await table.call("read_battle_state", {});
  return Schema.decodeUnknownSync(FrontierSchema)(json).operation.result
    .envelope.frontier.holes;
};

/** The creatures whose saves the open question asks for. */
const savedTargets = async (table: Table) =>
  Schema.decodeUnknownSync(SavesSchema)((await openHoles(table))[0]).targetIds;

/** The open question of this kind. */
const openHoleOf = async (table: Table, kind: string) => {
  const hole = (await openHoles(table))
    .map((candidate) => Schema.decodeUnknownSync(HoleSchema)(candidate))
    .find((candidate) => candidate.kind === kind);
  if (hole === undefined) throw new Error(`No ${kind} question is open.`);
  return hole;
};

/**
 * The first questions of Land's Aid. The regular surface asks them with the
 * act; the ChatGPT surface starts the act, then asks them.
 */
async function firstQuestions(surface: Surface, table: Table) {
  const act = (await table.acts()).find(casts("Land's Aid"));
  await expect(table.act(casts("Land's Aid"), [])).rejects.toThrow(
    "Nobody answers",
  );
  const asked =
    surface === "chatgpt" ? await openHoles(table) : (act?.initialHoles ?? []);
  return asked.map((hole) =>
    Schema.decodeUnknownSync(SphereQuestionSchema)(hole),
  );
}

const FrontierKindSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({ kind: Schema.String }),
      }),
    }),
  }),
});

/**
 * Land's Aid still asks only the Sphere: as an open question, or, where the
 * regular surface has not started the act, as its first question.
 */
async function stillAsksTheSphere(table: Table, holeId: string) {
  const { json } = await table.call("read_battle_state", {});
  const { kind } =
    Schema.decodeUnknownSync(FrontierKindSchema)(json).operation.result.envelope
      .frontier;
  if (kind === "holes") {
    expect((await openHoles(table)).length).toBe(1);
    expect((await openQuestion(table)).holeId).toBe(holeId);
  } else expect((await table.acts()).some(casts("Land's Aid"))).toBe(true);
}

const CancellationSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      actionCancellation: Schema.Struct({
        kind: Schema.Literal("available"),
        arguments: Schema.Struct({ expectedSelectionId: Schema.String }),
      }),
    }),
  }),
});

/** Cancels the act; Land's Aid is offered again. */
async function cancels(table: Table) {
  const { json } = await table.call("read_battle_state", {});
  const { arguments: args } =
    Schema.decodeUnknownSync(CancellationSchema)(json).operation.result
      .actionCancellation;
  const cancelled = await table.call("cancel_battle_action", args);
  expect(cancelled.refused).toBe(false);
  expect((await table.acts()).some(casts("Land's Aid"))).toBe(true);
}

const saveOf = (targetId: string) => ({
  value: {
    outcomes: [
      {
        targetId,
        succeeded: false,
        d20TestRoll: { tag: "single", naturalD20: 2 },
      },
    ],
  },
});

describe.each(SURFACES)("Land's Aid on the %s surface", (surface) => {
  it("asks who is in the Sphere first, and refuses a save for a creature outside it", async () => {
    const battle = withHitPoints(
      battleOf({
        battleIdText: "battle:lands-aid-sphere-first",
        characters: [druid(20), monk(15)],
        monsters: [ogre(OGRE, 10), ogre(FAR_OGRE, 5)],
      }),
      MONK,
      MONK_HP,
    );
    await Table.play(surface, battle, async (table) => {
      // The first question is the Sphere, and only the Sphere.
      const first = await firstQuestions(surface, table);
      expect(first.map(({ label }) => label)).toEqual([SPHERE]);
      const [{ holeId: sphereHoleId, sphereFactRequest }] = first;
      // Wrong answers to the Sphere are refused, and it stays open.
      const fact = { ...sphereFactRequest, targetIds: [MONK, OGRE] };
      for (const [spatialFacts, refused] of WRONG_SPHERES(fact)) {
        const sent = await table.tries({
          kind: "targetSpatialFacts",
          holeId: sphereHoleId,
          spatialFacts,
        });
        expect(sent.text).toContain(refused);
        await stillAsksTheSphere(table, sphereHoleId);
      }
      // A save sent before the Sphere is refused: its question isn't open.
      const early = await table.tries({
        kind: "savingThrowOutcome",
        holeId: sphereHoleId.replace("sphere-facts", "saving-throws"),
        ...saveOf(OGRE),
      });
      expect(early.refused).toBe(true);
      expect(early.text).toContain("BATTLE_FILL_HOLE_MISMATCH");
      await stillAsksTheSphere(table, sphereHoleId);

      // The Monk and the near Ogre are in the Sphere; the far Ogre isn't.
      const sphereAnswer = [inSphere(MONK, OGRE)];
      expect(await leavesOpen(table, answersRest(table, sphereAnswer))).toBe(
        SAVES,
      );
      expect(await savedTargets(table)).toEqual([MONK, OGRE]);
      // No die is rolled yet, so the table can still cancel, and cast again.
      await cancels(table);
      expect(
        await leavesOpen(table, table.act(casts("Land's Aid"), sphereAnswer)),
      ).toBe(SAVES);
      expect(await refusal(table, saveOf(FAR_OGRE))).toBe(OUTSIDE);
      const farHealing = await table.tries({
        kind: "targetChoice",
        holeId: (await openHoleOf(table, "targetChoice")).holeId,
        value: FAR_OGRE,
      });
      expect(farHealing.json).toMatchObject(REFUSED_OUTSIDE);
      expect((await openQuestion(table)).label).toBe(SAVES);

      const farOgreHp = hitPointsOf(
        await table.played("read_battle_state", {}),
        FAR_OGRE,
      );
      const aided = await answersRest(table, [
        saves({ [OGRE]: false }),
        rollsFor("Magic Action damage (2d6)", [3, 3]),
        (hole) => (hole.kind === "targetChoice" ? { value: MONK } : undefined),
        rollsFor("Magic Action healing (2d6)", [2, 2]),
      ]);
      // The Ogre fails and takes 6; the far Ogre takes nothing. The Druid
      // chose no save for the Monk, which regains 4.
      expect(hitPointsOf(aided, OGRE)).toBe(62);
      expect(hitPointsOf(aided, FAR_OGRE)).toBe(farOgreHp);
      expect(hitPointsOf(aided, MONK)).toBe(MONK_HP + 4);
      // The Ogre's Greatclub hits the Monk, who takes Deflect Attacks.
      await table.endTurn();
      await table.endTurn();
      const struck = await table.act(casts("Greatclub"), [
        attacksFrom(MONK, 5),
        hits,
      ]);
      const deflected = await table.reduces(
        struck,
        "attackDamageReduction",
        MONK,
        [1],
        [rollsTwos, ifAsked(declines)],
      );
      expect(reactionIsAvailable(deflected, MONK)).toBe(false);
      await table.goesOn();
    });
  }, 120_000);
});
