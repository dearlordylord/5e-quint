// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.owned-consumable-effects
// .references/srd-5.2.1/magic-items.md, "Potion of Gaseous Form": "When you
// drink this potion, you gain the effect of the _Gaseous Form_ spell for 1 hour
// (no Concentration required) or until you end the effect as a Bonus Action."
// Played from the GM's gift to the sheet after the battle.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { cancelsAction } from "./cancelled-action.test-support.ts";
import { LeftToTableSchema } from "./character-departure.ts";
import {
  accepted,
  type CharacterWishes,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  hits,
  landsFor,
  misses,
  rolls,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  CASTER,
  type Json,
  OGRE,
  SECOND_OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  nextTurnStarts,
  offeredCommands,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import { castsSpell, refuses } from "./impossible-spell-battle.test-support.ts";
import { stateOf } from "./open-battle.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

type Surface = (typeof SURFACES)[number];

const POTION = "magic_item_potion_of_gaseous_form";
const SPEED_POTION = "magic_item_potion_of_speed";
const USE_POTION = "Use Held Potion";
const END_FORM = "End Misty Form (Bonus Action)";
const CAST_FORM_END = "End Misty Form";
/** Two 2s on the Ogre's 2d8 + 4. */
const OGRE_DAMAGE = 8;

/** A Sorcerer who can answer a hit with Shield, and casts Dispel Magic. */
const SORCERER: CharacterWishes = {
  name: CASTER,
  classPath: [
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
  ],
  abilityScores: { str: 8, dex: 13, con: 14, int: 10, wis: 12, cha: 15 },
  options: [
    "background_soldier",
    "species_human",
    "option_b",
    "two_and_one:cha:con",
    "shield",
    "dispel_magic",
  ],
};

const ogre = (combatantId: string, initiative: number) => ({
  kind: "statBlock",
  statBlockId: "stat_block_ogre",
  combatantId,
  initiative,
  ammunitionStocks: [],
  admissionSource: { kind: "encounterParticipant" },
});

const GivenSchema = Schema.Struct({
  result: Schema.Struct({
    tag: Schema.Literal("magicItemGiven"),
    item: Schema.Struct({
      kind: Schema.Literal("itemInstance"),
      instanceId: Schema.String,
    }),
  }),
});
const OwnedSchema = Schema.Struct({
  detail: Schema.Struct({
    build: Schema.Struct({
      equipment: Schema.Struct({ owned: Schema.Array(JsonSchema) }),
    }),
  }),
});

/** Whether the Sorcerer's sheet still has the potion that the GM gave. */
type OwnsPotion = () => Promise<boolean>;

/**
 * The GM gives the Sorcerer a potion, which it takes in hand into a battle. It
 * goes before a friendly Ogre and its foe.
 */
async function startsBattle(
  surface: Surface,
  table: Table,
  potion: string,
): Promise<OwnsPotion> {
  const characterId = await createsCharacter(table, SORCERER);
  const changes = (tool: string, operation: Json) =>
    accepted(
      table,
      surface === "chatgpt" ? tool : "apply_character_session_operation",
      { characterId, operation },
    );
  const { instanceId } = Schema.decodeUnknownSync(GivenSchema)(
    await changes("give_magic_item", {
      kind: "giveMagicItem",
      item: { kind: "itemInstance", unitId: potion },
    }),
  ).result.item;
  await changes("set_equipment_loadout", {
    kind: "setEquipmentLoadout",
    loadout: { heldItem: { instanceId, hand: "left" } },
  });
  await table.played("start_battle", {
    battleId: "battle:potion-of-gaseous-form",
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
      ogre(OGRE, 10),
      ogre(SECOND_OGRE, 5),
    ],
  });
  return async () =>
    Schema.decodeUnknownSync(OwnedSchema)(
      await accepted(table, "inspect_character_session", { characterId }),
    ).detail.build.equipment.owned.some(
      (item) => item.instanceId === instanceId,
    );
}

const plays =
  (
    surface: Surface,
    play: (table: Table, ownsPotion: OwnsPotion) => Promise<void>,
    potion = POTION,
  ) =>
  () =>
    Table.openSaved(surface, async (table) => {
      const ownsPotion = await startsBattle(surface, table, potion);
      await play(table, ownsPotion);
    });

const swallows =
  (recipient: Json, swallowed = true): Answer =>
  ({ kind }) =>
    kind === "consumableRecipient"
      ? { value: { recipient, swallowed } }
      : undefined;
const givesTo = (targetId: string, distanceFeet = 5) => ({
  kind: "administer",
  targetId,
  distanceFeet,
});

const usesPotion = (table: Table, answer: Answer) =>
  table.act(casts(USE_POTION), [answer]);

const endsForm = (table: Table) =>
  table.act(({ label }) => label === END_FORM, []);

/** Answers where the end of the form's Fly Speed leaves the creature. */
const comesDown = (table: Table, value: Json) =>
  table.act(casts("Resolve the end of a granted Fly Speed"), [
    ({ kind }) =>
      kind === "grantedFlightEndDisposition" ? { value } : undefined,
  ]);

/** The labels of the acts, which their labels and summaries tell apart. */
async function labels(table: Table) {
  const acts = await table.acts();
  expect(
    new Set(acts.map(({ label, summary }) => `${label}: ${summary}`)).size,
  ).toBe(acts.length);
  return acts.map(({ label }) => label);
}

const LeavesSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      result: Schema.Struct({
        tag: Schema.Literal("combatantRemoved"),
        leftToTable: Schema.optionalKey(LeftToTableSchema),
      }),
    }),
  }),
});

const EndedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({ leftToTable: LeftToTableSchema }),
  }),
});

/** The battle ends: the effects left to the table. */
async function endsBattle(table: Table) {
  const { refused, text, json } = await table.call("end_battle", {});
  if (refused) throw new Error(text);
  return Schema.decodeUnknownSync(EndedSchema)(json).operation.result
    .leftToTable.effects;
}

/** A creature leaves the battle: the names of the effects left to the table. */
async function leaves(surface: Surface, table: Table, id: string) {
  const { refused, text, json } = await table.call(
    surface === "chatgpt" ? "remove_combatant" : "battle_lifecycle",
    { operation: { kind: "removeCombatant", combatantId: id } },
  );
  if (refused) throw new Error(text);
  const { leftToTable } =
    Schema.decodeUnknownSync(LeavesSchema)(json).operation.result.result;
  return leftToTable?.effects.map(({ name }) => name) ?? [];
}

/** What this surface sends to end the turn, from before a question opened. */
async function endTurnArguments(surface: Surface, table: Table): Promise<Json> {
  if (surface === "regular") return { actorId: CASTER };
  const act = (await table.acts()).find(({ label }) => label === "End Turn");
  const [ready] = act?.readyCalls ?? [];
  if (ready === undefined)
    throw new Error("Expected the call to end the turn.");
  return ready.arguments;
}

const DispelHoleSchema = Schema.Struct({
  kind: Schema.Literal("ongoingSpellTargetChoice"),
  targetSpatialFactRequest: JsonSchema,
  choices: Schema.Array(JsonSchema),
});

/** Aims Dispel Magic at this creature. */
const dispels =
  (targetId: string): Answer =>
  (hole) => {
    if (!Schema.is(DispelHoleSchema)(hole)) return undefined;
    const target = hole.choices.find(
      ({ combatantId }) => combatantId === targetId,
    );
    return {
      value: target,
      spatialFacts: [{ ...hole.targetSpatialFactRequest, target }],
    };
  };

type Played = Awaited<ReturnType<Table["act"]>>;
const creature = (played: Played, id: string) =>
  played.operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId }) => combatantId === id,
  );
const speedOf = (played: Played, id: string) =>
  creature(played, id)?.movement.speedFeet;

const WRONG_RECIPIENT = "Choose a creature that swallows this potion in range.";
/** The GM says who swallowed it, so an answer that nobody did is no answer. */
const MUST_SWALLOW = "Expected true";
/** Too far off, itself, nobody's name, and nobody swallows it. */
const WRONG_ANSWERS = [
  [swallows(givesTo(OGRE, 6)), WRONG_RECIPIENT],
  [swallows(givesTo(CASTER, 0)), WRONG_RECIPIENT],
  [swallows(givesTo("nobody")), WRONG_RECIPIENT],
  [swallows(givesTo(OGRE), false), MUST_SWALLOW],
  [swallows({ kind: "drink" }, false), MUST_SWALLOW],
] as const;

describe.each(SURFACES)(
  "a Potion of Gaseous Form played on the %s surface",
  (surface) => {
    it(
      "turns its drinker to mist until it spends a Bonus Action, and is used up",
      plays(surface, async (table, ownsPotion) => {
        expect(await ownsPotion()).toBe(true);
        expect(await labels(table)).toContain(USE_POTION);
        const misty = await usesPotion(table, swallows({ kind: "drink" }));
        expect(speedOf(misty, CASTER)).toBe(10);
        // "no Concentration required"
        expect(creature(misty, CASTER)?.concentrating).toBe(false);
        // Drinking took this turn's Bonus Action, and a mist casts nothing.
        const asMist = await labels(table);
        expect(asMist).not.toContain(END_FORM);
        expect(asMist).not.toContain(CAST_FORM_END);
        expect((await table.acts()).filter(castsSpell("Dispel Magic"))).toEqual(
          [],
        );
        await table.endTurn();
        await table.endTurn();

        const hit = await table.act(casts("Greatclub"), [
          attacksFrom(CASTER, 5),
          hits,
          rollsTwos,
        ]);
        expect(hitPointsOf(hit, CASTER)).toBe(
          Number(hitPointsOf(misty, CASTER)) - OGRE_DAMAGE / 2,
        );
        await table.endTurn();

        const offered = await labels(table);
        expect(offered).toContain(END_FORM);
        expect(offered).not.toContain(CAST_FORM_END);
        const solid = await endsForm(table);
        expect(speedOf(solid, CASTER)).toBe(30);
        await comesDown(table, { kind: "notAloft" });
        // It has its action still, and is no mist any more.
        expect(
          (await table.acts()).filter(castsSpell("Dispel Magic")),
        ).not.toEqual([]);
        await table.goesOn();
        expect(await ownsPotion()).toBe(false);
      }),
    );

    it(
      "given to an Ogre, is the Ogre's to end, while Shield answers a hit",
      plays(surface, async (table, ownsPotion) => {
        const misty = await usesPotion(table, swallows(givesTo(OGRE)));
        expect(speedOf(misty, OGRE)).toBe(10);
        expect(speedOf(misty, CASTER)).toBe(30);
        await table.endTurn();
        // The Ogre has its own Bonus Action, but stays a mist.
        expect(await labels(table)).toContain(END_FORM);
        await table.endTurn();

        const struck = await table.act(casts("Greatclub"), [
          attacksFrom(CASTER, 5),
          rolls(16),
        ]);
        expect(offeredCommands(struck)).toContain("castTriggeredReactionSpell");
        const shielded = await table.react(
          struck,
          "castTriggeredReactionSpell",
          [],
        );
        expect(hitPointsOf(shielded, CASTER)).toBe(hitPointsOf(misty, CASTER));
        expect(speedOf(shielded, OGRE)).toBe(10);
        await table.endTurn();
        // The holder gave the potion away, so the form isn't its own to end.
        expect(await labels(table)).not.toContain(END_FORM);
        await table.endTurn();

        const solid = await endsForm(table);
        expect(speedOf(solid, OGRE)).toBe(40);
        const falling = await comesDown(table, {
          kind: "cannotStopFall",
          reactionSpellTargetFacts: [],
        });
        const landed = await table.act(casts("Resolve the fall landing"), [
          landsFor(7),
        ]);
        expect(hitPointsOf(landed, OGRE)).toBe(
          Number(hitPointsOf(falling, OGRE)) - 7,
        );
        expect(creature(landed, OGRE)?.conditions).toEqual(["prone"]);
        await table.goesOn();
        expect(await ownsPotion()).toBe(false);
      }),
    );

    // spells.md, "Dispel Magic": "Any ongoing spell of level 3 or lower on the
    // target ends." The potion gives a spell's effect, and nobody cast it.
    it(
      "goes on after Dispel Magic is cast on the misty creature",
      plays(surface, async (table) => {
        await usesPotion(table, swallows(givesTo(OGRE)));
        const dispelled = await table.act(castsSpell("Dispel Magic"), [
          dispels(OGRE),
        ]);
        expect(speedOf(dispelled, OGRE)).toBe(10);
        await table.endTurn();
        expect(await labels(table)).toContain(END_FORM);
        // The battle can end with the form still on.
        await table.goesOn();
      }),
    );

    it(
      "goes on for the Ogre after the Sorcerer who gave it leaves the battle",
      plays(surface, async (table) => {
        const misty = await usesPotion(table, swallows(givesTo(OGRE)));
        await table.endTurn();
        await table.endTurn();
        const struck = await table.act(casts("Greatclub"), [
          attacksFrom(CASTER, 5),
          rolls(16),
        ]);
        await table.react(struck, "castTriggeredReactionSpell", []);
        // Its Shield goes with it, and the potion isn't the table's to track.
        expect(await leaves(surface, table, CASTER)).toEqual(["Shield"]);
        await table.reopen();

        const hit = await table.act(casts("End Turn"), []);
        expect(creature(hit, CASTER)).toBeUndefined();
        expect(speedOf(hit, OGRE)).toBe(10);
        expect(hitPointsOf(hit, OGRE)).toBe(hitPointsOf(misty, OGRE));
        expect(await labels(table)).toContain(END_FORM);
        const solid = await endsForm(table);
        expect(speedOf(solid, OGRE)).toBe(40);
        const landing = await comesDown(table, {
          kind: "cannotStopFall",
          reactionSpellTargetFacts: [],
        });
        const landed = await table.act(casts("Resolve the fall landing"), [
          landsFor(7),
        ]);
        expect(hitPointsOf(landed, OGRE)).toBe(
          Number(hitPointsOf(landing, OGRE)) - 7,
        );
        await table.goesOn();
      }),
    );

    it(
      "refuses each wrong recipient, and can be called off",
      plays(surface, async (table, ownsPotion) => {
        const before = await stateOf(table);
        const endTurnCall = await endTurnArguments(surface, table);
        const [[first, issue], ...others] = WRONG_ANSWERS;
        const question = "consumableRecipient";
        let open = await refuses(
          table,
          usesPotion(table, first),
          issue,
          question,
        );
        const asked = await stateOf(table);
        for (const [wrong, message] of others) {
          open = await refuses(
            table,
            table.settle(open, [wrong]),
            message,
            question,
          );
          expect(await stateOf(table)).toEqual(asked);
        }
        // Neither the turn nor the battle ends past the open question.
        for (const [tool, call, code] of [
          [
            "end_turn",
            endTurnCall,
            surface === "chatgpt"
              ? "BATTLE_ACT_KEY_NOT_AVAILABLE"
              : "BATTLE_FILLS_PENDING",
          ],
          ["end_battle", {}, "BATTLE_FILLS_PENDING"],
        ] as const) {
          const { refused, text } = await table.call(tool, call);
          expect(refused).toBe(true);
          expect(text).toContain(`"code":"${code}"`);
          expect(await stateOf(table)).toEqual(asked);
        }
        await cancelsAction(table);
        expect(await stateOf(table)).toEqual(before);
        await table.goesOn();
        expect(await ownsPotion()).toBe(true);
      }),
    );
  },
);

// magic-items.md, "Potion of Speed": "you gain the effect of the _Haste_ spell for
// 1 minute (no Concentration required)".
describe.each(SURFACES)(
  "a Potion of Speed played on the %s surface",
  (surface) => {
    it(
      "goes on for the Ogre after the Sorcerer leaves on the turn it gave it",
      plays(
        surface,
        async (table) => {
          const quick = await usesPotion(table, swallows(givesTo(OGRE)));
          expect(speedOf(quick, OGRE)).toBe(80);
          expect(await leaves(surface, table, CASTER)).toEqual([]);
          await table.reopen();
          await nextTurnStarts(table);

          const clubs = () =>
            table.act(casts("Greatclub"), [
              attacksFrom(SECOND_OGRE, 5),
              misses,
            ]);
          const first = await clubs();
          expect(speedOf(first, OGRE)).toBe(80);
          // Haste's additional action takes one more attack, and no third.
          await clubs();
          await expect(clubs()).rejects.toThrow("Not among");
          // Nothing in the battle names the potion once its holder is gone.
          expect(await endsBattle(table)).toEqual([
            {
              name: "Changed Speed, changed Armor Class, advantage on saving throws, extra action",
              on: { combatantId: OGRE, displayName: "Ogre" },
              from: { combatantId: CASTER },
              timeLeft: "1 minute",
            },
          ]);
        },
        SPEED_POTION,
      ),
    );

    // playing-the-game.md, "Combat Step by Step": "When everyone involved in the
    // combat has had a turn, the round ends." rules-glossary.md, "Reaction":
    // "Once you take a Reaction, you can't take another one until the start of
    // your next turn."
    it(
      "is a round older once the last creature leaves on its own turn",
      plays(
        surface,
        async (table) => {
          await usesPotion(table, swallows(givesTo(OGRE)));
          await table.endTurn();
          await table.endTurn();
          const struck = await table.act(casts("Greatclub"), [
            attacksFrom(CASTER, 5),
            rolls(16),
          ]);
          const shielded = await table.react(
            struck,
            "castTriggeredReactionSpell",
            [],
          );
          expect(reactionIsAvailable(shielded, CASTER)).toBe(false);
          expect(await leaves(surface, table, SECOND_OGRE)).toEqual([]);
          await table.reopen();

          expect(await labels(table)).toEqual(["Start Turn"]);
          const started = await nextTurnStarts(table);
          expect(reactionIsAvailable(started, CASTER)).toBe(true);
          await table.endTurn();
          expect(await endsBattle(table)).toMatchObject([
            { on: { combatantId: OGRE }, timeLeft: "9 rounds" },
          ]);
        },
        SPEED_POTION,
      ),
    );
  },
);

playsGoOnRecord(import.meta.filename);
