// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-accompanied-teleportation
// .references/srd-5.2.1/spells.md, "Dimension Door", played from the casting to
// the end of the battle, with characters that the tools make: "You can also
// teleport one willing creature. [...] If you, the other creature, or both would
// arrive in a space occupied by a creature or completely filled by one or more
// objects, you and any creature traveling with you each take 4d6 Force damage,
// and the teleportation fails."
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { ACCOMPANIED_TELEPORTATION_INSTRUCTION } from "./battle-table-fact-instructions.ts";
import { fillBattleHoleInputSchema } from "./battle-tool-input.ts";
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
const COMMON = [
  "background_soldier",
  "species_human",
  "option_b",
  "two_and_one:cha:con",
];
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

/** The tools make a Sorcerer, whose turn it is, and a Warlock beside it. */
async function startsBattle(table: Table): Promise<void> {
  const initialCombatants = [];
  for (const [wishes, initiative] of [
    [SORCERER, 20],
    [COMPANION, 10],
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
          await startsBattle(table);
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
      "refuses each wrong roll, and a blocked arrival can't be cancelled",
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
        const failed = await table.settle(asked, [rollsBlockedArrival]);
        expect(hitPointsLost(before, failed)).toEqual([
          BLOCKED_ARRIVAL_DAMAGE,
          BLOCKED_ARRIVAL_DAMAGE,
        ]);
        await endsWithTheSlotSpent(table);
      },
    );

    played("tells the table what to report", async (table) => {
      await castsUpTo(table, "Nobody answers");
      // The regular surface says it beside the fill, and ChatGPT beside the question.
      const told =
        surface === "regular"
          ? fillBattleHoleInputSchema
          : (await table.call("read_battle_state", {})).json;
      expect(JSON.stringify(told)).toContain(
        ACCOMPANIED_TELEPORTATION_INSTRUCTION,
      );
    });
  },
);

playsGoOnRecord(import.meta.filename);
