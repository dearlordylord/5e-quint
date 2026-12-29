// SRD 5.2.1 spells.md, "Major Image": "The image appears at a spot that you can
// see within range", "you can take a Magic action to cause the image to move to
// any other spot within range", "Physical interaction with the image reveals it to
// be an illusion", and "The spell lasts until dispelled, without requiring
// Concentration, if cast with a level 4+ spell slot." Played from the casting to
// the end of the battle, with a character that the tools make.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { SHARED_HOST_TEST_TIMEOUT_MILLISECONDS } from "../../../scripts/shared-host-test-policy.mjs";
import { get } from "../test-support/mcp-acceptance-scenarios.ts";
import { cancelsAction } from "./cancelled-action.test-support.ts";
import { says } from "./cancelled-battle-action.test-support.ts";
import { createsCharacter } from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  noting,
  rolls,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  CASTER,
  type Json,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import { castsSpell, refuses } from "./impossible-spell-battle.test-support.ts";
import { dispelsEffect } from "./spell-target-answers.test-support.ts";
import type { Surface } from "./surface-connection.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const STUDY = "See Through Major Image";
const MOVE = "Move Major Image";
const REPORT = "Report Who Sees Through Major Image";

const IN_PLAIN_VIEW = {
  distanceFeet: 60,
  cover: "none",
  hasSightLine: true,
  illumination: "brightLight",
};

/** The image of a dragon appears at this spot, 60 feet away unless it says more. */
const appears = ({
  areaId = "dragon",
  ...sight
}: { readonly areaId?: string } & Json = {}): Answer =>
  says("spellAreaChoice", {
    kind: "illusoryImage",
    areaId,
    casterSightFacts: { ...IN_PLAIN_VIEW, ...sight },
  });

const MoveHoleSchema = Schema.Struct({
  kind: Schema.Literal("targetSpatialFacts"),
  illusoryImageMoveRequest: Schema.Struct({
    kind: Schema.Literal("illusoryImageMove"),
    casterId: Schema.Literal(CASTER),
    areaId: Schema.String,
    sourceProcedureRef: Schema.String,
  }),
});

/** Says how far the image is, and how far its new spot is. */
const movesImage =
  (imageDistanceFeet: number, newSpotDistanceFeet: number): Answer =>
  (hole) =>
    Schema.is(MoveHoleSchema)(hole)
      ? {
          spatialFacts: [
            {
              ...hole.illusoryImageMoveRequest,
              imageDistanceFeet,
              newSpotDistanceFeet,
            },
          ],
        }
      : undefined;

const movesAnotherImage: Answer = (hole) =>
  Schema.is(MoveHoleSchema)(hole)
    ? {
        spatialFacts: [
          // The engine refuses this: the question names another area.
          {
            ...hole.illusoryImageMoveRequest,
            areaId: "wall",
            imageDistanceFeet: 0,
            newSpotDistanceFeet: 0,
          },
        ],
      }
    : undefined;

const statesNothing: Answer = (hole) =>
  hole.kind === "targetSpatialFacts" ? { spatialFacts: [] } : undefined;

const investigates = (total: number, naturalD20 = 10) =>
  says("abilityCheck", {
    total,
    d20TestRoll: { tag: "single", naturalD20 },
  });

/** From the lowest slot, level 3, which needs Concentration. */
const castsBriefImage = castsSpell("Major Image");

const castsLastingImage = ({ summary }: { readonly summary: string }) =>
  summary === "Use Major Image. Level 4 Spell Slot.";

const wordings = async (table: Table) =>
  (await table.acts()).map(({ label, summary }) => `${label}: ${summary}`);

const labels = async (table: Table) =>
  (await table.acts()).map(({ label }) => label);

/** Reports who sees through the image now, as this surface does. */
async function reports(
  surface: Surface,
  table: Table,
  discernedByIds: readonly string[],
) {
  const act = (await table.acts()).find(casts(REPORT));
  if (act === undefined) throw new Error("No report is offered.");
  return surface === "chatgpt"
    ? table.call("report_revealed_illusion", {
        ...act.arguments,
        memberIds: discernedByIds,
      })
    : table.call("resolve_battle_act", {
        subject: { ...act.subject, discernedByIds },
      });
}

/** A Sorcerer 7 that the tools make, against an Ogre that goes second. */
const plays = (surface: Surface, play: (table: Table) => Promise<void>) => () =>
  Table.openSaved(surface, async (table) => {
    const characterId = await createsCharacter(table, {
      name: CASTER,
      classPath: [
        "class_sorcerer",
        "class_sorcerer",
        "class_sorcerer",
        "class_sorcerer",
        "class_sorcerer",
        "class_sorcerer",
        "class_sorcerer",
      ],
      abilityScores: { str: 8, dex: 13, con: 14, int: 10, wis: 12, cha: 15 },
      options: ["major_image", "shield", "dispel_magic"],
    });
    await table.played("start_battle", {
      battleId: "battle:major-image",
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
    await play(table);
  });

describe.each(SURFACES)("Major Image played on the %s surface", (surface) => {
  it(
    "fools an Ogre until it looks closely, moves, and is dispelled",
    plays(surface, async (table) => {
      const questions: Json[] = [];
      await table.act(castsBriefImage, [noting(questions), appears()]);
      expect(questions).toMatchObject([
        {
          kind: "spellAreaChoice",
          area: { kind: "visibleSpotCube", sideFeet: 20, rangeFeet: 120 },
          requiresCasterSight: true,
        },
      ]);
      const afterCast = await labels(table);
      expect(afterCast).toContain("End Concentration");
      expect(afterCast).not.toContain(STUDY);
      expect(afterCast).not.toContain(MOVE);
      await table.endTurn();

      // The Ogre looks, and takes the dragon for real.
      expect(await labels(table)).not.toContain(MOVE);
      await table.act(casts(STUDY), [investigates(5)]);
      expect(await labels(table)).not.toContain(STUDY);
      await table.endTurn();

      await table.act(casts(MOVE), [movesImage(60, 120)]);
      expect(await labels(table)).not.toContain(MOVE);
      await table.endTurn();

      // Shield turns the Ogre's 16 aside while the caster concentrates.
      const struck = await table.act(casts("Greatclub"), [
        attacksFrom(CASTER, 5),
        rolls(16),
      ]);
      const shielded = await table.react(
        struck,
        "castTriggeredReactionSpell",
        [],
      );
      expect(hitPointsOf(shielded, CASTER)).toBe(hitPointsOf(struck, CASTER));
      await table.endTurn();
      await table.endTurn();

      await table.act(casts(STUDY), [investigates(25)]);
      expect(await wordings(table)).toContain(
        `${REPORT}: Report the creatures to which physical interaction reveals that Major Image (dragon) of ${CASTER} is an illusion. Last report: ${OGRE}.`,
      );
      await table.endTurn();
      await table.endTurn();
      // It knows, so nothing is left to study.
      expect(await labels(table)).not.toContain(STUDY);
      await table.endTurn();

      await table.act(castsSpell("Dispel Magic"), [dispelsEffect]);
      const dispelled = await labels(table);
      expect(dispelled).not.toContain(REPORT);
      expect(dispelled).not.toContain("End Concentration");
      await table.goesOn();
    }),
    SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
  );

  it(
    "lasts from a level 4 slot beside a second image, and the Ogre's club passes through it",
    plays(surface, async (table) => {
      await table.act(castsLastingImage, [appears()]);
      expect(await labels(table)).not.toContain("End Concentration");
      await table.endTurn();
      await table.endTurn();
      await table.act(castsBriefImage, [appears({ areaId: "wall" })]);
      expect(await labels(table)).toContain("End Concentration");
      await table.endTurn();

      const acts = await wordings(table);
      expect(new Set(acts).size).toBe(acts.length);
      expect(acts.filter((act) => act.startsWith(STUDY))).toHaveLength(2);
      const { refused, text } = await reports(surface, table, [OGRE]);
      expect(refused, text).toBe(false);
      const left = (await wordings(table)).filter((act) =>
        act.startsWith(STUDY),
      );
      expect(left).toEqual([expect.stringContaining("(wall)")]);
      // It cost the Ogre nothing: its Greatclub is still there.
      expect(await wordings(table)).toContainEqual(
        expect.stringContaining("Greatclub"),
      );
      await table.endTurn();

      await table.act(casts("End Concentration"), []);
      expect(
        (await labels(table)).filter((label) => label === MOVE),
      ).toHaveLength(1);
      const ended = await table.call("end_battle", {});
      expect(ended.refused, ended.text).toBe(false);
      expect(
        get(ended.json, "operation.result.leftToTable.effects"),
      ).toMatchObject([{ name: "Major Image" }]);
    }),
    SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
  );

  it(
    "refuses each wrong answer, and what they were about can be called off",
    plays(surface, async (table) => {
      for (const [wrong, message] of [
        [appears({ distanceFeet: 121 }), "must be within 120 feet"],
        [appears({ hasSightLine: false }), "The caster must see the spot"],
        [appears({ cover: "total" }), "can't be behind Total Cover"],
        [
          says("spellAreaChoice", {
            kind: "unanchoredPointOriginSphereArea",
            areaId: "dragon",
          }),
          "The spell's area is an illusoryImage",
        ],
      ] as const) {
        await refuses(
          table,
          table.act(castsLastingImage, [wrong]),
          message,
          "spellAreaChoice",
        );
        await cancelsAction(table);
      }
      await table.act(castsLastingImage, [appears()]);
      for (const [ids, message] of [
        [[OGRE, OGRE], "Report each creature that sees through an image once."],
        [[CASTER], "The caster of an image always knows what it is."],
        [["nobody"], "must be in the battle"],
      ] as const)
        expect((await reports(surface, table, ids)).text).toContain(message);
      await table.endTurn();

      await expect(
        table.act(casts(STUDY), [investigates(25, 21)]),
      ).rejects.toThrow("less than or equal to 20");
      // The check comes with the act, so a regular host has taken nothing.
      if (surface === "chatgpt") await cancelsAction(table);
      await table.act(casts(STUDY), [investigates(25)]);
      expect((await reports(surface, table, [])).text).toContain(
        "A creature that has discerned an image keeps seeing through it.",
      );
      await table.endTurn();

      await refuses(
        table,
        table.act(castsBriefImage, [appears()]),
        "An image must have a name no other one has.",
        "spellAreaChoice",
      );
      await cancelsAction(table);
      const before = await labels(table);
      let open = await refuses(
        table,
        table.act(casts(MOVE), [movesImage(121, 0)]),
        "The caster can move the image only while within 120 feet of it.",
        "targetSpatialFacts",
      );
      for (const [wrong, message] of [
        [movesImage(0, 121), "The image's new spot must be within 120 feet"],
        [statesNothing, "State once how far the image is"],
        [movesAnotherImage, "State once how far the image is"],
      ] as const)
        open = await refuses(
          table,
          table.settle(open, [wrong]),
          message,
          "targetSpatialFacts",
        );
      for (const [tool, args] of [
        ["end_turn", { actorId: CASTER }],
        ["end_battle", {}],
      ] as const) {
        const early = await table.call(tool, args);
        expect(early.refused, early.text).toBe(true);
      }
      await cancelsAction(table);
      expect(await labels(table)).toEqual(before);
      await table.act(casts(MOVE), [movesImage(0, 0)]);
      await table.goesOn();
    }),
    SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
  );
});

playsGoOnRecord(import.meta.filename);
