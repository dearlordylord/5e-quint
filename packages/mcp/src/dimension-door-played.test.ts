// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-accompanied-teleportation
// .references/srd-5.2.1/spells.md, "Dimension Door", played from the casting to
// the end of the battle, with characters that the tools make: "You can also
// teleport one willing creature. [...] If you, the other creature, or both would
// arrive in a space occupied by a creature or completely filled by one or more
// objects, you and any creature traveling with you each take 4d6 Force damage,
// and the teleportation fails." And rules-glossary.md, "Simultaneous Effects":
// "the person at the game table [...] whose turn it is decides the order in which
// those things happen."
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  ACCOMPANIED_TELEPORTATION_INSTRUCTION,
  SIMULTANEOUS_DAMAGE_ORDER_INSTRUCTION,
} from "./battle-table-fact-instructions.ts";
import { fillBattleHoleInputSchema } from "./battle-tool-input.ts";
import { bonds } from "./cancelled-battle-action.test-support.ts";
import {
  type CharacterWishes,
  accepted,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import {
  failsSave,
  reportsAsAsked,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import {
  JsonSchema,
  type Played,
} from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  CASTER,
  type Json,
  SURFACES,
  Table,
  WARLOCK,
  hitPointsOf,
  offeredCommands,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import { castsSpell } from "./impossible-spell-battle.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

type Surface = (typeof SURFACES)[number];

const CLASS = "class_sorcerer";
const COMMON = ["background_soldier", "species_human", "option_b"];
const ABILITY_SCORES = { str: 8, dex: 13, con: 14, int: 10, wis: 12, cha: 15 };
const SORCERER: CharacterWishes = {
  name: CASTER,
  classPath: [CLASS, CLASS, CLASS, CLASS, CLASS, CLASS, CLASS],
  abilityScores: ABILITY_SCORES,
  options: [...COMMON, "dimension_door"],
};
const COMPANION: CharacterWishes = {
  name: WARLOCK,
  classPath: ["class_warlock"],
  abilityScores: ABILITY_SCORES,
  options: [...COMMON, "hellish_rebuke"],
};

/**
 * 42 Hit Points, Warding Bond, and Spell Slots for three castings of Dimension
 * Door.
 */
const FRAIL_SORCERER_CLERIC: CharacterWishes = {
  name: CASTER,
  classPath: [
    ...SORCERER.classPath,
    "class_cleric",
    "class_cleric",
    "class_cleric",
  ],
  abilityScores: { str: 10, dex: 14, con: 8, int: 12, wis: 13, cha: 15 },
  options: [...SORCERER.options, "warding_bond"],
};
/** 19 Hit Points. */
const STURDIER_COMPANION: CharacterWishes = {
  ...COMPANION,
  classPath: ["class_warlock", "class_warlock"],
  options: ["two_and_one:con:dex", ...COMPANION.options],
};

/** The tools make a caster, whose turn it is, and a Warlock beside it. */
async function startsBattle(
  table: Table,
  caster: CharacterWishes,
  companion: CharacterWishes,
): Promise<void> {
  const initialCombatants = [];
  for (const [wishes, initiative] of [
    [caster, 20],
    [companion, 10],
  ] as const)
    initialCombatants.push({
      kind: "characterSession",
      characterId: await createsCharacter(table, wishes),
      combatantId: wishes.name,
      initiative,
      ammunitionStocks: [],
    });
  await table.played("start_battle", {
    battleId: "battle:dimension-door",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants,
  });
}

const castsDimensionDoor = castsSpell("Dimension Door");

const TeleportationHoleSchema = Schema.Struct({
  actorId: Schema.String,
  sourceProcedureRef: Schema.String,
  companion: Schema.Struct({ choices: Schema.Array(Schema.String) }),
});

/**
 * Teleports the caster 60 feet away, with the companion if there is one, or as
 * `changes` says instead.
 */
const teleportsAway =
  (
    companionId: string | null,
    arrival: "clear" | "blocked",
    reports: (hole: Json) => readonly Json[] = () => [],
    changes: { readonly caster?: Json; readonly companion?: Json } = {},
  ): Answer =>
  (hole) => {
    if (hole.kind !== "accompaniedTeleportation") return undefined;
    const { actorId, sourceProcedureRef, companion } = Schema.decodeUnknownSync(
      TeleportationHoleSchema,
    )(hole);
    expect(companion.choices).toEqual([WARLOCK]);
    return {
      value: {
        actorId,
        sourceProcedureRef,
        destinationId: "far-side",
        distanceFeet: 60,
        companion:
          companionId === null
            ? null
            : {
                combatantId: companionId,
                disposition: "willing",
                distanceFromCasterFeet: 5,
                destinationId: "beside-far-side",
                distanceFromDestinationFeet: 5,
                magicSuppressionTransit: [],
                ...changes.companion,
              },
        arrival,
        magicSuppressionTransit: [],
        ...changes.caster,
      },
      spatialFacts: reports(hole),
    };
  };

/** 4d6 that all come up 2. */
const rollsBlockedArrival = rollsSpellDamage(2, 2, 2, 2);
const BLOCKED_ARRIVAL_DAMAGE = 8;

const CASTER_FIRST = [CASTER, WARLOCK];
const COMPANION_FIRST = [WARLOCK, CASTER];
/** The caster's answer to who takes the damage first. */
const damagesInOrder =
  (damagedIds: readonly string[]): Answer =>
  (hole) => {
    if (hole.kind !== "simultaneousDamageOrder") return undefined;
    expect(hole).toMatchObject({ actorId: CASTER, damagedIds: CASTER_FIRST });
    return { value: { damagedIds } };
  };

const wrongTeleport = (
  changes: NonNullable<Parameters<typeof teleportsAway>[3]>,
) => teleportsAway(WARLOCK, "clear", () => [], changes);

/** What the table can get wrong about the teleport, and what it is told. */
const WRONG_TELEPORTS = [
  [
    wrongTeleport({ caster: { actorId: WARLOCK } }),
    "The teleport must be the caster's own",
  ],

  [wrongTeleport({ caster: { distanceFeet: 505 } }), "within 500 feet"],
  [
    wrongTeleport({ companion: { combatantId: CASTER } }),
    "must be one of the hole's choices",
  ],
  [wrongTeleport({ companion: { disposition: "unwilling" } }), "willing"],
  [
    wrongTeleport({ companion: { distanceFromCasterFeet: 10 } }),
    "must be within 5 feet of the caster",
  ],
  [
    wrongTeleport({ companion: { distanceFromDestinationFeet: 10 } }),
    "must arrive within 5 feet of the caster's destination",
  ],
  [
    wrongTeleport({ companion: { destinationId: "far-side" } }),
    "Two travellers can't both arrive in one space",
  ],
  [
    wrongTeleport({
      caster: {
        magicSuppressionTransit: [
          {
            kind: "magicSuppressionTransit",
            areaId: "no-such-field",
            sourceCombatantId: WARLOCK,
            originInsideAura: false,
            destinationInsideAura: false,
          },
        ],
      },
    }),
    "must reference one active aura",
  ],
] as const;

/** Too few dice, too many, and dice that have no such face. */
const WRONG_ROLLS = [
  [2, 2, 2],
  [2, 2, 2, 2, 2],
  [2, 2, 2, 7],
  [2, 2, 2, 0],
].map((results) => rollsSpellDamage(...results));

const NOT_EACH_ONCE = "The damage order must list each traveller once.";
/** Orders that don't list each traveller once, and what the table is told. */
const WRONG_ORDERS = [
  [damagesInOrder([CASTER]), "damagedIds"],
  [damagesInOrder([WARLOCK, WARLOCK]), NOT_EACH_ONCE],
  [damagesInOrder([CASTER, WARLOCK, WARLOCK]), NOT_EACH_ONCE],
  [damagesInOrder([CASTER, "nobody-here"]), NOT_EACH_ONCE],
] as const;

/** Casts, and leaves open the question that the answers don't get past. */
async function castsUpTo(
  table: Table,
  refusal: string,
  ...answers: readonly Answer[]
): Promise<Played> {
  await expect(table.act(castsDimensionDoor, answers)).rejects.toThrow(refusal);
  return table.played("read_battle_state", {});
}

/** Neither the turn nor the battle ends while the spell waits for an answer. */
async function insistsOnAnAnswer(
  table: Table,
  surface: Surface,
  endTurn: Json,
): Promise<void> {
  const [args, refusal] =
    surface === "regular"
      ? [{ actorId: CASTER }, "BATTLE_FILLS_PENDING"]
      : [endTurn, "BATTLE_ACT_KEY_NOT_AVAILABLE"];
  await expect(accepted(table, "end_turn", args)).rejects.toThrow(refusal);
  await expect(accepted(table, "end_battle", {})).rejects.toThrow(
    "Cannot end battle with pending battle fills.",
  );
}

/** The call with which ChatGPT would end the turn now. */
async function endTurnCall(table: Table): Promise<Json> {
  const act = (await table.acts()).find(({ label }) => label === "End Turn");
  return act?.readyCalls?.[0]?.arguments ?? {};
}

const cancels = (table: Table) =>
  accepted(table, "cancel_battle_action", {
    expectedSelectionId: "battle-action-selection:1",
  });

const CharactersSchema = Schema.Struct({
  characters: Schema.Array(
    Schema.StructWithRest(
      Schema.Struct({ spellSlots: Schema.Array(JsonSchema) }),
      [JsonSchema],
    ),
  ),
});

/** The turn and the battle end, and the sheet has spent the level 4 slot. */
async function endsWithTheSlotSpent(table: Table): Promise<void> {
  await table.goesOn();
  const { characters } = Schema.decodeUnknownSync(CharactersSchema)(
    await accepted(table, "list_characters", {}),
  );
  expect(
    characters.flatMap(({ spellSlots }) =>
      spellSlots.filter(({ spellLevel }) => spellLevel === 4),
    ),
  ).toEqual([{ spellLevel: 4, count: 1, expended: 1 }]);
}

/** Both turns end, and it is the caster's turn again. */
async function nextTurnOfTheCaster(table: Table): Promise<void> {
  await table.endTurn();
  await table.endTurn();
}

const hitPointsLost = (before: Played, after: Played) =>
  [CASTER, WARLOCK].map(
    (id) => Number(hitPointsOf(before, id)) - Number(hitPointsOf(after, id)),
  );

describe.each(SURFACES)(
  "Dimension Door played on the %s surface",
  (surface) => {
    const played = (name: string, game: (table: Table) => Promise<void>) =>
      it(name, () =>
        Table.openSaved(surface, async (table) => {
          await startsBattle(table, SORCERER, COMPANION);
          await game(table);
        }),
      );

    for (const [name, companionId] of [
      ["brings a willing creature to a clear space", WARLOCK],
      ["takes the caster alone to a clear space", null],
    ] as const)
      played(`${name}, and hurts nobody`, async (table) => {
        const before = await table.played("read_battle_state", {});
        const arrived = await table.act(castsDimensionDoor, [
          teleportsAway(companionId, "clear"),
        ]);
        expect(arrived.operation.result.result?.tag).toBe("resolved");
        expect(hitPointsLost(before, arrived)).toEqual([0, 0]);
        expect((await table.acts()).some(castsDimensionDoor)).toBe(false);
        await endsWithTheSlotSpent(table);
      });

    played(
      "hurts the caster alone when its space is blocked",
      async (table) => {
        const before = await table.played("read_battle_state", {});
        const failed = await table.act(castsDimensionDoor, [
          teleportsAway(null, "blocked"),
          rollsBlockedArrival,
        ]);
        expect(hitPointsLost(before, failed)).toEqual([
          BLOCKED_ARRIVAL_DAMAGE,
          0,
        ]);
        await endsWithTheSlotSpent(table);
      },
    );

    played(
      "hurts both travellers with one roll, and the companion rebukes the caster for it",
      async (table) => {
        const before = await table.played("read_battle_state", {});
        const offered = await table.act(castsDimensionDoor, [
          teleportsAway(WARLOCK, "blocked", reportsAsAsked),
          rollsBlockedArrival,
          damagesInOrder(CASTER_FIRST),
        ]);
        expect(hitPointsLost(before, offered)).toEqual([
          BLOCKED_ARRIVAL_DAMAGE,
          BLOCKED_ARRIVAL_DAMAGE,
        ]);
        expect(offeredCommands(offered)).toContain(
          "castTriggeredReactionSpell",
        );
        const rebuked = await table.react(
          offered,
          "castTriggeredReactionSpell",
          [failsSave(CASTER), rollsSpellDamage(3, 4)],
        );
        expect(reactionIsAvailable(rebuked, WARLOCK)).toBe(false);
        expect(hitPointsLost(offered, rebuked)).toEqual([7, 0]);
        await endsWithTheSlotSpent(table);
      },
    );

    played(
      "refuses each wrong teleport, can be cancelled, and is still there to cast",
      async (table) => {
        const endTurn = await endTurnCall(table);
        const before = await table.played("read_battle_state", {});
        const asked = await castsUpTo(
          table,
          "within 500 feet",
          wrongTeleport({ caster: { distanceFeet: 0 } }),
        );
        for (const [wrong, refusal] of WRONG_TELEPORTS)
          await expect(table.settle(asked, [wrong])).rejects.toThrow(refusal);
        await insistsOnAnAnswer(table, surface, endTurn);
        await cancels(table);

        const arrived = await table.act(castsDimensionDoor, [
          teleportsAway(WARLOCK, "clear"),
        ]);
        expect(hitPointsLost(before, arrived)).toEqual([0, 0]);
        await endsWithTheSlotSpent(table);
      },
    );

    played(
      "refuses each wrong roll and order, and a blocked arrival can't be cancelled",
      async (table) => {
        const endTurn = await endTurnCall(table);
        const before = await table.played("read_battle_state", {});
        const asked = await castsUpTo(
          table,
          "Nobody answers",
          teleportsAway(WARLOCK, "blocked"),
        );
        for (const wrong of WRONG_ROLLS)
          await expect(table.settle(asked, [wrong])).rejects.toThrow(
            /filled (dice|die)|greater than or equal to 1/u,
          );
        await insistsOnAnAnswer(table, surface, endTurn);
        await expect(cancels(table)).rejects.toThrow("acceptedOutcome");
        expect(hitPointsLost(before, asked)).toEqual([0, 0]);

        await expect(
          table.settle(asked, [rollsBlockedArrival]),
        ).rejects.toThrow("Nobody answers");
        const rolled = await table.played("read_battle_state", {});
        for (const [wrong, refusal] of WRONG_ORDERS)
          await expect(table.settle(rolled, [wrong])).rejects.toThrow(refusal);
        await insistsOnAnAnswer(table, surface, endTurn);
        await expect(cancels(table)).rejects.toThrow("acceptedOutcome");
        expect(hitPointsLost(before, rolled)).toEqual([0, 0]);

        // The question is still open in the saved game.
        await table.reopen();
        const failed = await table.settle(rolled, [
          damagesInOrder(COMPANION_FIRST),
        ]);
        expect(hitPointsLost(before, failed)).toEqual([
          BLOCKED_ARRIVAL_DAMAGE,
          BLOCKED_ARRIVAL_DAMAGE,
        ]);
        await endsWithTheSlotSpent(table);
      },
    );

    // The caster has 18 Hit Points left, and the roll comes to 18. Its own damage
    // drops it, which ends its Warding Bond before the companion's damage. Half of
    // the companion's damage doesn't, so the bond halves that damage in time.
    for (const [name, order, companionLoses] of [
      ["the caster first, and the bond is gone", CASTER_FIRST, 18],
      ["the companion first, and the bond halves it", COMPANION_FIRST, 9],
    ] as const)
      it(`damages a companion with the caster's Warding Bond: ${name}`, () =>
        Table.openSaved(surface, async (table) => {
          await startsBattle(table, FRAIL_SORCERER_CLERIC, STURDIER_COMPANION);
          await table.act(castsSpell("Warding Bond"), [bonds(WARLOCK)]);
          await nextTurnOfTheCaster(table);
          await table.act(castsDimensionDoor, [
            teleportsAway(null, "blocked"),
            rollsSpellDamage(6, 6, 6, 6),
          ]);
          await nextTurnOfTheCaster(table);

          const before = await table.played("read_battle_state", {});
          expect(hitPointsOf(before, CASTER)).toBe(18);
          const failed = await table.act(castsDimensionDoor, [
            teleportsAway(WARLOCK, "blocked"),
            rollsSpellDamage(6, 6, 3, 3),
            damagesInOrder(order),
          ]);
          expect(hitPointsLost(before, failed)).toEqual([18, companionLoses]);
          await table.goesOn();
        }));

    for (const [name, instruction, answers] of [
      ["what to report", ACCOMPANIED_TELEPORTATION_INSTRUCTION, []],
      [
        "how to order the damages",
        SIMULTANEOUS_DAMAGE_ORDER_INSTRUCTION,
        [teleportsAway(WARLOCK, "blocked"), rollsBlockedArrival],
      ],
    ] as const)
      played(`tells the table ${name}`, async (table) => {
        await castsUpTo(table, "Nobody answers", ...answers);
        // The regular surface says it beside the fill, and ChatGPT beside the question.
        const told =
          surface === "regular"
            ? fillBattleHoleInputSchema
            : (await table.call("read_battle_state", {})).json;
        expect(JSON.stringify(told)).toContain(instruction);
      });
  },
);

playsGoOnRecord(import.meta.filename);
