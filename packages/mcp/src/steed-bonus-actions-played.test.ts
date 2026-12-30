// SRD 5.2.1 spells.md, "Find Steed", Otherworldly Steed: "Life Bond", "Fell
// Glare (Fiend Only; Recharges after a Long Rest)", "Fey Step (Fey Only;
// Recharges after a Long Rest)" and "Healing Touch (Celestial Only; Recharges
// after a Long Rest)".
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { standsApart } from "./cancelled-battle-action.test-support.ts";
import {
  attacksFrom,
  castsAt,
  rolls,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  JsonSchema,
  type Played,
} from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  hitPointsOf,
  type Json,
  offeredCommands,
  SURFACES,
  type Table,
} from "./damage-reaction-table.test-support.ts";
import {
  appears,
  cancelsAction,
  CELESTIAL,
  creatureOf,
  does,
  FEY,
  FIEND,
  findSteed,
  isBesideMount,
  MONSTER,
  nextTurn,
  PALADIN,
  plays,
  SORCERER,
  STEED,
} from "./find-steed-played.test-support.ts";
import { castsSpell } from "./impossible-spell-battle.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

/** The Greatclub's 2d8 (2 and 2) plus 4. */
const GREATCLUB = 8;
const STEEDS_HIT_POINTS = 25;
const SHARE = "Share Regained Hit Points";

const RangeRequestSchema = Schema.Struct({
  targetSpatialFactRequest: JsonSchema,
});
/** The fact about the target, which is near enough and seen, as it is asked. */
const isInRange = (hole: Json, targetId: string, change: Json = {}): Json => {
  const { targetSpatialFactRequest } =
    Schema.decodeUnknownSync(RangeRequestSchema)(hole);
  return { ...targetSpatialFactRequest, targetId, ...change };
};

/** Healing Touch on this creature. */
const touches =
  (targetId: string, change?: Json): Answer =>
  (hole) =>
    hole.kind === "targetChoice"
      ? {
          value: targetId,
          spatialFacts: [isInRange(hole, targetId, change)],
        }
      : undefined;

/** Fell Glare at this creature. */
const glaresAt =
  (targetId: string, naturalD20: number, change?: Json): Answer =>
  (hole) =>
    hole.kind === "savingThrowOutcome"
      ? {
          value: {
            outcomes: [
              {
                targetId,
                succeeded: naturalD20 > 10,
                d20TestRoll: { tag: "single", naturalD20 },
              },
            ],
          },
          spatialFacts: [isInRange(hole, targetId, change)],
        }
      : undefined;

/** Fey Step to a space this far away. */
const stepsTo =
  (distanceFeet: number, change: Json = {}): Answer =>
  (hole) =>
    hole.kind === "teleportDestination"
      ? {
          value: {
            kind: hole.destinationKind,
            actorId: hole.actorId,
            sourceProcedureRef: hole.sourceProcedureRef,
            destinationId: "behind-the-ogre",
            distanceFeet,
            magicSuppressionTransit: [],
            ...change,
          },
        }
      : undefined;

const labelsOf = ({ operation }: Played) =>
  operation.result.envelope.frontier.acts?.map(({ label }) => label);

const ogreHits = (table: Table, targetId: string) =>
  table.act(
    ({ summary }) => summary.includes("Greatclub"),
    [attacksFrom(targetId, 5), rolls(25), rollsTwos],
  );

/** From the Paladin's turn to its next one, in which the Ogre hits. */
async function ogreHitsInItsTurn(
  table: Table,
  targetId: string,
): Promise<Played> {
  await table.endTurn();
  await table.endTurn();
  await table.endTurn();
  const struck = await ogreHits(table, targetId);
  await table.endTurn();
  return struck;
}

/** The Paladin's Cure Wounds on itself, and what the battle asks next. */
const curesItself = (table: Table) =>
  table.act(castsSpell("Cure Wounds"), [
    castsAt(PALADIN),
    rollsSpellDamage(8, 8),
  ]);

const conditionsOf = (played: Played, id: string) =>
  creatureOf(played, id)?.conditions;

const SEEN: Json = { kind: "unoccupiedVisibleDestination" };

type Wrong = readonly [answer: Answer, reason: string];
/**
 * Each of these answers is refused, and then the act is taken back. Gives the
 * acts that are offered after that.
 */
async function refuses(
  table: Table,
  label: string,
  [[first, firstReason], ...others]: readonly [Wrong, ...Wrong[]],
): Promise<readonly string[]> {
  await expect(does(table, label, [first])).rejects.toThrow(firstReason);
  // The question stays open for another answer.
  const open = await table.played("read_battle_state", {});
  for (const [answer, reason] of others)
    await expect(table.settle(open, [answer])).rejects.toThrow(reason);
  await cancelsAction(table);
  return (await table.acts()).map((act) => act.label);
}

describe.each(SURFACES)("steed's abilities on the %s surface", (surface) => {
  it(
    "shares a healing spell's Hit Points, and heals with a touch",
    plays(surface, async (table) => {
      const cast = await table.act(findSteed("spellSlot"), [
        appears(CELESTIAL),
      ]);
      const unhurt = hitPointsOf(cast, PALADIN) ?? 0;
      await ogreHitsInItsTurn(table, PALADIN);
      await table.endTurn();

      // Its Slam would hit the Sorcerer, who casts Shield.
      const slam = await table.act(
        ({ summary }) => summary.includes("Slam"),
        [attacksFrom(SORCERER, 5), rolls(15)],
      );
      expect(offeredCommands(slam)).toContain("castTriggeredReactionSpell");
      await table.react(slam, "castTriggeredReactionSpell", []);
      // 2d8 (1 and 1) plus the spell's level. It isn't a spell, so the steed
      // gets no share, and it can't do it again before a Long Rest.
      const touched = await does(table, "Healing Touch", [
        touches(PALADIN),
        rollsSpellDamage(1, 1),
      ]);
      expect(hitPointsOf(touched, PALADIN)).toBe(unhurt - GREATCLUB + 4);
      expect(labelsOf(touched)).not.toContain(SHARE);
      expect(labelsOf(touched)).not.toContain("Healing Touch");
      await table.endTurn();
      await table.endTurn();
      await ogreHits(table, STEED);
      await table.endTurn();

      // The Paladin regains the 4 that it has lost, so the steed does too.
      const cured = await curesItself(table);
      expect(hitPointsOf(cured, PALADIN)).toBe(unhurt);
      expect(labelsOf(cured)).toEqual([SHARE]);
      // It can only be answered, and only about the steed. There is no act to
      // take back, and the turn doesn't end first.
      const { json } = await table.call("read_battle_state", {});
      expect(json).not.toHaveProperty("actionCancellation.arguments");
      if (surface === "regular") {
        const { text } = await table.call("end_turn", { actorId: PALADIN });
        expect(text).toContain("The table must first say");
      }
      await expect(
        does(table, SHARE, [
          (hole) =>
            standsApart(5)({
              ...hole,
              linkedEffectSeparation: {
                ...Schema.decodeUnknownSync(JsonSchema)(
                  hole.linkedEffectSeparation,
                ),
                targetId: SORCERER,
              },
            }),
        ]),
      ).rejects.toThrow(
        "only the distance between the creature and its summoner",
      );
      const shared = await table.settle(
        await table.played("read_battle_state", {}),
        [standsApart(5)],
      );
      expect(hitPointsOf(shared, STEED)).toBe(STEEDS_HIT_POINTS - 4);

      // Farther away than 5 feet it regains nothing.
      await ogreHitsInItsTurn(table, PALADIN);
      expect(labelsOf(await curesItself(table))).toEqual([SHARE]);
      const apart = await does(table, SHARE, [standsApart(10)]);
      expect(hitPointsOf(apart, PALADIN)).toBe(unhurt);
      expect(hitPointsOf(apart, STEED)).toBe(STEEDS_HIT_POINTS - 4);
      await table.goesOn();
    }),
  );

  it(
    "ends the battle while a share is still owed",
    plays(surface, async (table) => {
      await table.act(findSteed("spellSlot"), [appears(CELESTIAL)]);
      await ogreHitsInItsTurn(table, PALADIN);
      await table.endTurn();
      await table.endTurn();
      await table.endTurn();
      await ogreHits(table, STEED);
      await table.endTurn();
      expect(labelsOf(await curesItself(table))).toEqual([SHARE]);
      const { refused } = await table.call("end_battle", {});
      expect(refused).toBe(false);
    }),
  );

  it(
    "teleports with its rider, on the rider's turn",
    plays(surface, async (table) => {
      await table.act(findSteed("spellSlot"), [appears(FEY)]);
      await does(table, "Mount", [isBesideMount]);
      const stepped = await does(table, "Fey Step", [stepsTo(60)]);
      expect(creatureOf(stepped, PALADIN)?.mountId).toBe(STEED);
      expect(creatureOf(stepped, STEED)?.movement.spentFeet).toBe(0);
      expect(labelsOf(stepped)).not.toContain("Fey Step");
      // Its action is still there.
      const dodged = await does(table, "Direct Mount: Dodge");
      expect(labelsOf(dodged)).toContain("Move Mount");
      expect(labelsOf(await nextTurn(table))).toEqual(["End Turn"]);
      await table.goesOn();
    }),
  );

  it(
    "frightens a creature until the end of the Paladin's next turn",
    plays(surface, async (table) => {
      await table.act(findSteed("spellSlot"), [appears(FIEND)]);
      await table.endTurn();
      const glared = await does(table, "Fell Glare", [glaresAt(MONSTER, 2)]);
      expect(conditionsOf(glared, MONSTER)).toEqual(["frightened"]);
      expect(labelsOf(glared)).not.toContain("Fell Glare");
      await table.endTurn();
      await table.endTurn();
      const paladinsTurn = await nextTurn(table);
      expect(conditionsOf(paladinsTurn, MONSTER)).toEqual(["frightened"]);
      expect(conditionsOf(await nextTurn(table), MONSTER)).toEqual([]);
      await table.goesOn();
    }),
  );

  it(
    "refuses each wrong Fey Step, and the battle goes on without it",
    plays(surface, async (table) => {
      await table.act(findSteed("spellSlot"), [appears(FEY)]);
      await does(table, "Mount", [isBesideMount]);
      const offered = await refuses(table, "Fey Step", [
        [stepsTo(65), "within 60 feet"],
        [stepsTo(0), "another space"],
        [stepsTo(30, { actorId: PALADIN }), "the one that the question asks"],
        [stepsTo(30, SEEN), "the one that the question asks"],
      ]);
      expect(offered).toContain("Fey Step");
      await table.goesOn();
    }),
  );

  it(
    "refuses each wrong Healing Touch, and the battle goes on without it",
    plays(surface, async (table) => {
      await table.act(findSteed("spellSlot"), [appears(CELESTIAL)]);
      await does(table, "Mount", [isBesideMount]);
      const offered = await refuses(table, "Healing Touch", [
        [
          touches(PALADIN, { rangeFeet: 10 }),
          "the table-supplied target evidence",
        ],
        [
          touches(PALADIN, { targetId: SORCERER }),
          "the table-supplied target evidence",
        ],
        [touches("nobody"), "must be a creature on the battlefield"],
      ]);
      expect(offered).toContain("Healing Touch");
      await table.goesOn();
    }),
  );

  it(
    "refuses each wrong Fell Glare, and the battle goes on after a save",
    plays(surface, async (table) => {
      await table.act(findSteed("spellSlot"), [appears(FIEND)]);
      await does(table, "Mount", [isBesideMount]);
      await refuses(table, "Fell Glare", [
        [glaresAt(STEED, 2), "one of the creatures that the question lists"],
        [
          glaresAt(MONSTER, 2, { rangeFeet: 65 }),
          "the table-supplied target evidence",
        ],
        [
          glaresAt(MONSTER, 2, { targetId: PALADIN }),
          "the table-supplied target evidence",
        ],
      ]);
      const saved = await does(table, "Fell Glare", [glaresAt(MONSTER, 15)]);
      expect(conditionsOf(saved, MONSTER)).toEqual([]);
      expect(labelsOf(saved)).not.toContain("Fell Glare");
      await table.goesOn();
    }),
  );
});

playsGoOnRecord(import.meta.filename);
