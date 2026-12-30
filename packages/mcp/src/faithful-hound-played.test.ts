// .references/srd-5.2.1/spells.md, "Faithful Hound": "At the start of each of
// your turns, the hound attempts to bite one enemy within 5 feet of it." Played
// from the casting to the end of the battle, with a Wizard that the tools make.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { POINT_IN_PLAIN_VIEW } from "../../battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";
import { cancelsAction } from "./cancelled-action.test-support.ts";
import { createsCaster } from "./created-casters.test-support.ts";
import { characterIdOf } from "./created-character-table.test-support.ts";
import {
  attacksFrom,
  failsSave,
  inTurn,
  noting,
  rolls,
  rollsSpellDamage,
  succeedsOnSave,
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
  WIZARD,
  castsSpell,
  refuses,
} from "./impossible-spell-battle.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const WOLF = "wolf";
const HOUND = "hound";
const SECOND_HOUND = "second-hound";
const SPELL = "Faithful Hound";
const OGRES_HIT_POINTS = 68;
const BITE = 8;
const BITE_ROLL = rollsSpellDamage(2, 2, 2, 2);
const WOLFS_HIT_POINTS = 11;

/** The tools make the Wizard, who goes before the Ogre and the Wolf. */
async function startsBattle(table: Table) {
  await createsCaster(table, "wizard9", {
    name: WIZARD,
    alsoPrefers: ["faithful_hound", "shield"],
  });
  const monster = (
    combatantId: string,
    statBlockId: string,
    initiative: number,
  ) => ({
    kind: "statBlock",
    statBlockId,
    combatantId,
    initiative,
    ammunitionStocks: [],
    admissionSource: { kind: "encounterParticipant" },
  });
  await table.played("start_battle", {
    battleId: "battle:faithful-hound",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId: characterIdOf(`draft:${WIZARD}`),
        combatantId: WIZARD,
        initiative: 20,
        ammunitionStocks: [],
      },
      monster(OGRE, "stat_block_ogre", 10),
      monster(WOLF, "stat_block_wolf", 5),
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

const appears =
  (sight: Json = POINT_IN_PLAIN_VIEW, areaId = HOUND): Answer =>
  (hole) =>
    hole.kind === "spellAreaChoice"
      ? {
          value: {
            kind: "unoccupiedSpaceOriginEmanationArea",
            areaId,
            casterSightFacts: sight,
          },
        }
      : undefined;

const theHound =
  (value: Json): Answer =>
  (hole) =>
    hole.kind === "persistentAreaSourceTurnStrike" ? { value } : undefined;
const bites = (targetId: string) =>
  theHound({ kind: "strikesEnemyWithinReach", targetId });
const FINDS_NOBODY = theHound({ kind: "noEnemyWithinReach" });
const IS_TOO_FAR_AWAY = theHound({ kind: "casterTooFarAway" });

const MOVES = ({
  label,
  summary,
}: {
  readonly label: string;
  readonly summary: string;
}) => label !== SPELL && `${label} ${summary}`.includes(SPELL);

const inListedOrder: Answer = (hole) => {
  if (!Schema.is(OrderHoleSchema)(hole)) return undefined;
  return {
    value: {
      occurrenceIds: hole.occurrences.map(({ occurrenceId }) => occurrenceId),
    },
  };
};

const goes =
  (moveFeet: number): Answer =>
  (hole) =>
    hole.kind === "movableZoneRepositionMovement"
      ? { value: { moveFeet } }
      : undefined;

const isEndOfTurn = ({ label }: { readonly label: string }) =>
  label === "End Turn";

/** The Ogre's and the Wolf's turns pass, and the Wizard's next one begins. */
async function comesRound(table: Table, answers: readonly Answer[]) {
  await table.endTurn();
  await table.endTurn();
  return table.act(isEndOfTurn, answers);
}

const OrderHoleSchema = Schema.Struct({
  kind: Schema.Literal("startTurnOccurrenceOrder"),
  occurrences: Schema.Array(Schema.Struct({ occurrenceId: Schema.String })),
});
const EndedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      leftToTable: Schema.optionalKey(
        Schema.Struct({
          effects: Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
        }),
      ),
    }),
  }),
});

/** Ends the battle, and gives what still ran. */
async function endsBattle(table: Table): Promise<readonly Json[]> {
  const { refused, text, json } = await table.call("end_battle", {});
  if (refused) throw new Error(`end_battle: ${text}`);
  return (
    Schema.decodeUnknownSync(EndedSchema)(json).operation.result.leftToTable
      ?.effects ?? []
  );
}

describe.each(SURFACES)("Faithful Hound on the %s tools", (surface) => {
  it(
    "bites on each turn of its caster, who casts Shield and moves it",
    plays(surface, async (table) => {
      const asked: Json[] = [];
      await table.act(castsSpell(SPELL), [noting(asked), appears()]);
      expect(asked).toMatchObject([
        { kind: "spellAreaChoice", area: { radiusFeet: 5 } },
      ]);
      await table.endTurn();

      const unhurt = hitPointsOf(
        await table.played("read_battle_state", {}),
        WIZARD,
      );
      const offered = await table.act(casts("Greatclub"), [
        attacksFrom(WIZARD, 5),
        rolls(14),
      ]);
      expect(offeredCommands(offered)).toContain("castTriggeredReactionSpell");
      const missed = await table.react(
        offered,
        "castTriggeredReactionSpell",
        [],
      );
      expect(hitPointsOf(missed, WIZARD)).toBe(unhurt);
      await table.endTurn();
      const strike: Json[] = [];
      const bitten = await table.act(isEndOfTurn, [
        noting(strike),
        bites(OGRE),
        failsSave(OGRE),
        BITE_ROLL,
      ]);
      expect(strike).toMatchObject([
        {
          kind: "persistentAreaSourceTurnStrike",
          areaId: HOUND,
          reachFeet: 5,
          endsBeyondCasterFeet: 300,
          candidateTargetIds: [OGRE, WOLF],
        },
        { kind: "savingThrowOutcome", ability: "dex" },
        { kind: "rolledDice" },
      ]);
      expect(hitPointsOf(bitten, OGRE)).toBe(OGRES_HIT_POINTS - BITE);

      // The saved game keeps the hound.
      await table.reopen();
      await table.act(MOVES, [goes(30)]);
      expect((await table.acts()).some(MOVES)).toBe(false);
      const saved = await comesRound(table, [
        bites(WOLF),
        succeedsOnSave(WOLF),
      ]);
      expect(hitPointsOf(saved, WOLF)).toBe(WOLFS_HIT_POINTS);
      expect(await endsBattle(table)).toMatchObject([
        {
          name: SPELL,
          on: { combatantId: WIZARD },
          timeLeft: "7 hours 59 minutes",
        },
      ]);
    }),
  );

  it(
    "stays while nobody is near it, and goes once its caster is too far away",
    plays(surface, async (table) => {
      await table.act(castsSpell(SPELL), [appears()]);
      await comesRound(table, [FINDS_NOBODY]);
      expect((await table.acts()).some(MOVES)).toBe(true);
      await comesRound(table, [IS_TOO_FAR_AWAY]);
      expect((await table.acts()).some(MOVES)).toBe(false);
      await comesRound(table, []);
      expect(await endsBattle(table)).toEqual([]);
    }),
  );

  it(
    "asks its caster which of two hounds goes first, and they bite two creatures",
    plays(surface, async (table) => {
      await table.act(castsSpell(SPELL), [appears()]);
      await comesRound(table, [FINDS_NOBODY]);
      await table.act(castsSpell(SPELL), [
        appears(POINT_IN_PLAIN_VIEW, SECOND_HOUND),
      ]);
      await table.endTurn();
      await table.endTurn();
      const asked: Json[] = [];
      const bitten = await table.act(isEndOfTurn, [
        noting(asked),
        inListedOrder,
        inTurn(bites(OGRE), bites(WOLF)),
        inTurn(failsSave(OGRE), failsSave(WOLF)),
        inTurn(BITE_ROLL, BITE_ROLL),
      ]);
      expect(
        asked
          .filter(({ kind }) => kind === "persistentAreaSourceTurnStrike")
          .map(({ candidateTargetIds }) => candidateTargetIds),
      ).toEqual([[OGRE, WOLF], [WOLF]]);
      expect(hitPointsOf(bitten, OGRE)).toBe(OGRES_HIT_POINTS - BITE);
      expect(hitPointsOf(bitten, WOLF)).toBe(WOLFS_HIT_POINTS - BITE);
      const moves = (await table.acts()).filter(MOVES);
      expect(moves.map(({ summary }) => summary)).toEqual([
        `Use Move ${SPELL} (${HOUND}).`,
        `Use Move ${SPELL} (${SECOND_HOUND}).`,
      ]);
      await endsBattle(table);
    }),
  );

  it(
    "refuses a wrong answer about the casting and the move, which can be called off",
    plays(surface, async (table) => {
      const castsInto = (area: Answer, message: string) =>
        refuses(
          table,
          table.act(castsSpell(SPELL), [area]),
          message,
          "spellAreaChoice",
        );
      await castsInto(
        appears({ ...POINT_IN_PLAIN_VIEW, hasSightLine: false }),
        "The caster must see the unoccupied space",
      );
      await cancelsAction(table);
      await castsInto(
        appears({ ...POINT_IN_PLAIN_VIEW, distanceFeet: 35 }),
        "must be within 30 feet of the caster",
      );
      await cancelsAction(table);
      await castsInto(
        (hole) =>
          hole.kind === "spellAreaChoice"
            ? {
                value: {
                  kind: "unanchoredPointOriginSphereArea",
                  areaId: HOUND,
                },
              }
            : undefined,
        "one unoccupied-space-origin Emanation area fill",
      );
      await cancelsAction(table);
      await table.act(castsSpell(SPELL), [appears()]);
      expect((await table.acts()).some(MOVES)).toBe(false);
      await comesRound(table, [FINDS_NOBODY]);

      await refuses(
        table,
        table.act(MOVES, [goes(35)]),
        "exceeds the spell's maximum",
        "movableZoneRepositionMovement",
      );
      await cancelsAction(table);
      await table.act(MOVES, [goes(30)]);
      await table.goesOn();
    }),
  );

  it.each<readonly [string, Answer, string]>([
    ["its caster", bites(WIZARD), "one of the creatures its question names"],
    [
      "a stranger",
      bites("stranger"),
      "one of the creatures its question names",
    ],
    [
      "nobody by name",
      theHound({ kind: "strikesEnemyWithinReach" }),
      "targetId",
    ],
    ["in another way", theHound({ kind: "looksAway" }), "kind"],
  ])(
    "refuses a hound that bites %s, and asks again",
    (_whom, answer, message) =>
      plays(surface, async (table) => {
        await table.act(castsSpell(SPELL), [appears()]);
        await table.endTurn();
        await table.endTurn();
        const open = await refuses(
          table,
          table.act(isEndOfTurn, [answer]),
          message,
          "persistentAreaSourceTurnStrike",
        );
        // The turn before is over, so there is nothing to call off.
        expect((await table.call("cancel_battle_action", {})).refused).toBe(
          true,
        );
        await table.settle(open, [FINDS_NOBODY]);
        await table.goesOn();
      })(),
  );
});

playsGoOnRecord(import.meta.filename);
