// SRD 5.2.1 spells.md:2735-2822, "Giant Insect". The tools make a Druid 9 and a
// Sorcerer with Shield, and start a battle with an Ogre. The Druid's insect
// attacks after the Druid's turn, until it drops or the spell ends.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { cancelsAction } from "./cancelled-action.test-support.ts";
import { createsCharacter } from "./character-over-tools.test-support.ts";
import { createsCaster } from "./created-casters.test-support.ts";
import { characterIdOf } from "./created-character-table.test-support.ts";
import {
  attacksFrom,
  dealsOrdinaryDamage,
  hits,
  losesConcentration,
  rolls,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  type Json,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import {
  checkpointOf,
  conditionsOf,
  creatureOf,
  does,
  labelsOf,
  makesSave,
  nextTurn,
  SORCERER,
  SORCERER_WISHES,
} from "./find-steed-played.test-support.ts";
import { refuses } from "./impossible-spell-battle.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";
import { refusesEach } from "./wrong-answers.test-support.ts";

const DRUID = "druid";
const INSECT = "insect";
const SECOND_INSECT = "second-insect";
const OGRES_HIT_POINTS = 68;
const OGRES_SPEED = 40;
const TOO_FAR =
  "Attack target is outside the selected attack's supported target constraint.";
const VENOMOUS_SPEW = "Venomous Spew";
const CAST_REACTION_SPELL = "castTriggeredReactionSpell";

/** The tools make the Druid and the Sorcerer, who act before the Ogre. */
async function startsBattle(table: Table): Promise<void> {
  await createsCaster(table, "druid", {
    name: DRUID,
    alsoPrefers: ["giant_insect"],
  });
  const sorcererId = await createsCharacter(table, SORCERER_WISHES);
  const character = (
    combatantId: string,
    characterId: string,
    initiative: number,
  ) => ({
    kind: "characterSession",
    characterId,
    combatantId,
    initiative,
    ammunitionStocks: [],
  });
  await table.played("start_battle", {
    battleId: "battle:giant-insect",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      character(DRUID, characterIdOf(`draft:${DRUID}`), 20),
      character(SORCERER, sorcererId, 12),
      {
        kind: "statBlock",
        statBlockId: "stat_block_ogre",
        combatantId: OGRE,
        initiative: 7,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
}

const plays =
  (surface: (typeof SURFACES)[number], play: (table: Table) => Promise<void>) =>
  () =>
    Table.openSaved(surface, async (table) => {
      await startsBattle(table);
      await play(table);
    });

const PlacementHoleSchema = Schema.Struct({
  kind: Schema.Literal("summonedCreaturePlacement"),
  rangeFeet: Schema.Number,
  requiresCasterSight: Schema.Literal(true),
  forms: Schema.Array(
    Schema.Struct({ formOrdinal: Schema.Number, optionId: Schema.String }),
  ),
});
type Form = "centipede" | "spider" | "wasp";

const IN_THE_OPEN = {
  cover: "none",
  hasSightLine: true,
  illumination: "brightLight",
};

/**
 * The insect appears as far off as the spell reaches, unless `value` says
 * otherwise. What it says is undefined is left out of the answer.
 */
const appears =
  (optionId: Form, value: Json = {}): Answer =>
  (hole) => {
    if (!Schema.is(PlacementHoleSchema)(hole)) return undefined;
    const distanceFeet = value.distanceFeet ?? hole.rangeFeet;
    const answer: Json = {
      combatantId: INSECT,
      formOrdinal: hole.forms.find((form) => form.optionId === optionId)
        ?.formOrdinal,
      positionId: "across-the-clearing",
      distanceFeet,
      occupancy: "unoccupied",
      casterSightFacts: { distanceFeet, ...IN_THE_OPEN },
      ...value,
    };
    return {
      value: Object.fromEntries(
        Object.entries(answer).filter(([, said]) => said !== undefined),
      ),
    };
  };

const castAt = (slotLevel: number) => {
  let earlier = slotLevel - 4;
  return ({ summary }: { readonly summary: string }) =>
    summary.startsWith("Use Giant Insect.") && earlier-- === 0;
};

const attacks = (
  table: Table,
  attack: string,
  targetId: string,
  distanceFeet: number,
  answers: readonly Answer[],
) =>
  table.act(casts(attack), [attacksFrom(targetId, distanceFeet), ...answers]);

/** From the Ogre's turn, in which its venom lasts, to the insect's. */
async function startsRoundAgain(table: Table) {
  const druidsTurn = await nextTurn(table);
  expect(conditionsOf(druidsTurn, OGRE)).toEqual(["poisoned"]);
  return nextTurn(table);
}

const summaries = async (table: Table) =>
  (await table.acts()).map(({ summary }) => summary);

const speedOf = (played: Awaited<ReturnType<typeof nextTurn>>, id: string) =>
  creatureOf(played, id)?.movement.speedFeet;

/** The most that each of the Greatclub's dice can roll, on a Critical Hit. */
const hitsHardest: readonly Answer[] = [
  ({ kind }) =>
    kind === "attackRoll"
      ? { value: { total: 30, d20TestRoll: { tag: "single", naturalD20: 20 } } }
      : undefined,
  ({ kind }) =>
    kind === "rolledDice" ? { value: [{ results: [8, 8, 8, 8] }] } : undefined,
];

describe.each(SURFACES)("Giant Insect played on the %s surface", (surface) => {
  it(
    "brings a spider that webs its target until the spell ends",
    plays(surface, async (table) => {
      const cast = await table.act(castAt(4), [appears("spider")]);
      // "HP 30 + 10 for each spell level above 4"
      expect(creatureOf(cast, INSECT)).toMatchObject({
        summonerId: DRUID,
        hp: 30,
      });

      // "it takes its turn immediately after yours."
      const spidersTurn = await nextTurn(table);
      expect(checkpointOf(spidersTurn).currentActorId).toBe(INSECT);
      await table.act(casts("Multiattack"), []);
      // Its first bolt would hit the Sorcerer, whose Shield turns it.
      const hit = await attacks(table, "Web Bolt", SORCERER, 60, [rolls(15)]);
      expect(offeredCommands(hit)).toContain(CAST_REACTION_SPELL);
      const shielded = await table.react(hit, CAST_REACTION_SPELL, []);
      expect(hitPointsOf(shielded, SORCERER)).toBe(hitPointsOf(cast, SORCERER));
      expect(speedOf(shielded, SORCERER)).toBe(speedOf(cast, SORCERER));
      const webbed = await attacks(table, "Web Bolt", OGRE, 60, [
        hits,
        rollsTwos,
      ]);
      // 1d10 (2) plus 3 plus the spell's level.
      expect(hitPointsOf(webbed, OGRE)).toBe(OGRES_HIT_POINTS - 9);
      // "half this spell's level (round down)": two attacks.
      expect(
        (await summaries(table)).filter((summary) =>
          /Poison Jab|Web Bolt|Multiattack/u.test(summary),
        ),
      ).toEqual([]);
      await table.endTurn();

      // "the target's Speed is reduced to 0 until the start of the insect's
      // next turn."
      const ogresTurn = await nextTurn(table);
      expect(checkpointOf(ogresTurn).currentActorId).toBe(OGRE);
      expect(speedOf(ogresTurn, OGRE)).toBe(0);
      await table.reopen();
      expect(speedOf(await nextTurn(table), OGRE)).toBe(0);
      expect(speedOf(await nextTurn(table), OGRE)).toBe(OGRES_SPEED);

      const jabbed = await attacks(table, "Poison Jab", OGRE, 10, [
        hits,
        rollsTwos,
      ]);
      // 1d6 (2) plus 3 plus the spell's level, and 1d4 (2).
      expect(hitPointsOf(jabbed, OGRE)).toBe(OGRES_HIT_POINTS - 9 - 11);
      await table.endTurn();
      await table.endTurn();
      await table.endTurn();
      const ended = await table.act(
        ({ label }) => label === "End Concentration",
        [],
      );
      expect(creatureOf(ended, INSECT)).toBeUndefined();
      const next = await nextTurn(table);
      expect(checkpointOf(next).currentActorId).toBe(SORCERER);
      await table.goesOn();
    }),
  );

  it(
    "gives way to the insect of a second casting, which drops",
    plays(surface, async (table) => {
      const wasp = await table.act(castAt(5), [appears("wasp")]);
      expect(hitPointsOf(wasp, INSECT)).toBe(40);
      await table.endTurn();
      const jabbed = await attacks(table, "Poison Jab", OGRE, 5, [
        hits,
        rollsTwos,
      ]);
      // The level 5 slot adds 5.
      expect(hitPointsOf(jabbed, OGRE)).toBe(OGRES_HIT_POINTS - 12);
      await table.endTurn();
      await table.endTurn();
      await table.endTurn();

      const recast = await table.act(castAt(4), [
        appears("centipede", { combatantId: SECOND_INSECT }),
      ]);
      expect(creatureOf(recast, INSECT)).toBeUndefined();
      expect(hitPointsOf(recast, SECOND_INSECT)).toBe(30);
      await table.endTurn();
      expect(
        (await summaries(table)).some((summary) =>
          summary.includes("Web Bolt"),
        ),
      ).toBe(false);
      // "The target has the Poisoned condition until the start of the insect's
      // next turn."
      const spewed = await does(table, VENOMOUS_SPEW, [makesSave(OGRE, 2)]);
      expect(conditionsOf(spewed, OGRE)).toEqual(["poisoned"]);
      expect(labelsOf(spewed)).not.toContain(VENOMOUS_SPEW);
      await nextTurn(table);
      await nextTurn(table);
      const centipedesTurn = await startsRoundAgain(table);
      expect(conditionsOf(centipedesTurn, OGRE)).toEqual([]);
      const saved = await does(table, VENOMOUS_SPEW, [makesSave(OGRE, 15)]);
      expect(conditionsOf(saved, OGRE)).toEqual([]);
      await table.endTurn();
      await table.endTurn();
      const dropped = await attacks(table, "Greatclub", SECOND_INSECT, 5, [
        ...hitsHardest,
        dealsOrdinaryDamage,
      ]);
      expect(creatureOf(dropped, SECOND_INSECT)).toBeUndefined();
      const next = await nextTurn(table);
      expect(checkpointOf(next).currentActorId).toBe(DRUID);
      await table.goesOn();
    }),
  );

  it(
    "takes the insect away when a blow ends the Druid's Concentration",
    plays(surface, async (table) => {
      await table.act(castAt(4), [appears("spider", { distanceFeet: 5 })]);
      await table.endTurn();
      await table.endTurn();
      await table.endTurn();
      const struck = await attacks(table, "Greatclub", DRUID, 5, [
        hits,
        rollsTwos,
        losesConcentration,
      ]);
      expect(creatureOf(struck, INSECT)).toBeUndefined();
      await table.goesOn();
    }),
  );

  it(
    "refuses each wrong answer, and the battle goes on without the insect",
    plays(surface, async (table) => {
      const unseen = (facts: Json) =>
        appears("spider", {
          casterSightFacts: { distanceFeet: 60, ...IN_THE_OPEN, ...facts },
        });
      const notSeen = "must see the unoccupied space";
      await refusesEach(table, "Use Giant Insect.", [
        [
          appears("spider", { formOrdinal: 4 }),
          "must be one of the spell's forms",
        ],
        [
          appears("spider", { distanceFeet: 65 }),
          "must appear within 60 feet of the caster",
        ],
        [
          appears("spider", { casterSightFacts: undefined }),
          "supply casterSightFacts",
        ],
        [unseen({ hasSightLine: false }), notSeen],
        [unseen({ illumination: "darkness" }), notSeen],
        [unseen({ distanceFeet: 30 }), "at the same distance"],
        [unseen({ cover: "total" }), "can't be behind Total Cover"],
        [
          appears("spider", { combatantId: SORCERER }),
          "has the summoned creature's id",
        ],
        [
          appears("spider", { combatantId: DRUID }),
          "has the summoned creature's id",
        ],
        [appears("spider", { occupancy: "occupied" }), "occupancy"],
      ]);
      await cancelsAction(table);

      await table.act(castAt(4), [appears("spider")]);
      await table.endTurn();
      await refuses(table, attacks(table, "Poison Jab", OGRE, 15, []), TOO_FAR);
      await cancelsAction(table);
      await refuses(table, attacks(table, "Web Bolt", OGRE, 65, []), TOO_FAR);
      await cancelsAction(table);
      await table.goesOn();
    }),
  );

  it(
    "refuses each wrong Venomous Spew, and the battle goes on without it",
    plays(surface, async (table) => {
      await table.act(castAt(4), [appears("centipede")]);
      await table.endTurn();
      await refusesEach(table, VENOMOUS_SPEW, [
        [makesSave(INSECT, 2), "one of the creatures that the question lists"],
        [
          makesSave(OGRE, 2, { rangeFeet: 15 }),
          "the table-supplied target evidence",
        ],
        [
          makesSave(OGRE, 2, { targetId: DRUID }),
          "the table-supplied target evidence",
        ],
      ]);
      await cancelsAction(table);
      await table.goesOn();
    }),
  );
});

playsGoOnRecord(import.meta.filename);
