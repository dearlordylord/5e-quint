// SRD 5.2.1 magic-items.md, "Necklace of Fireballs": "You can take a Magic
// action to detach a bead and throw it up to 60 feet away. When it reaches the
// end of its trajectory, the bead detonates as a level 3 Fireball (save DC 15).
// You can hurl multiple beads, or even the whole necklace, at one time. When
// you do so, increase the damage of the Fireball by 1d6 for each bead after the
// first (maximum 12d6)."
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { SHARED_HOST_TEST_TIMEOUT_MILLISECONDS } from "../../../scripts/shared-host-test-policy.mjs";
import {
  type CharacterWishes,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import {
  failsSave,
  reportsAsAsked,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  hitPointsOf,
  type Json,
  offeredCommands,
  OGRE,
  SURFACES,
  Table,
  WARLOCK,
} from "./damage-reaction-table.test-support.ts";
import {
  betweenBattles,
  characterIdOf,
  instanceIdOf,
} from "./magic-items-between-battles.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const WEARER = "wearer";
const RAKSHASA = "rakshasa";
const NECKLACE = "magic_item_necklace_of_fireballs";
const COPY = `${NECKLACE}:1`;
const BEADS = 3;

const COMMON = ["background_soldier", "species_human", "option_b"];
const WEARER_WISHES: CharacterWishes = {
  name: WEARER,
  classPath: [
    "class_fighter",
    "class_fighter",
    "class_fighter",
    "class_fighter",
    "class_fighter",
  ],
  abilityScores: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 },
  options: [...COMMON, "two_and_one:str:con"],
};
/** A Warlock of level 5 with Hellish Rebuke. */
const WARLOCK_WISHES: CharacterWishes = {
  name: WARLOCK,
  classPath: [
    "class_warlock",
    "class_warlock",
    "class_warlock",
    "class_warlock",
    "class_warlock",
  ],
  abilityScores: { str: 8, dex: 13, con: 14, int: 10, wis: 12, cha: 15 },
  options: [...COMMON, "two_and_one:cha:con", "hellish_rebuke"],
};

/**
 * The tools make the wearer, the GM gives it a necklace with three beads, and it
 * puts the necklace on. It acts first in a battle against the enemy.
 */
const necklaceBattle = (
  surface: (typeof SURFACES)[number],
  enemy: typeof WARLOCK | typeof OGRE | typeof RAKSHASA,
  game: (table: Table) => Promise<void>,
) =>
  Table.open(surface, async (table) => {
    const items = betweenBattles(surface, table);
    await createsCharacter(table, WEARER_WISHES);
    const given = await items.gives(WEARER, {
      kind: "itemInstance",
      unitId: NECKLACE,
      charges: BEADS,
    });
    await items.equips(WEARER, { wornItems: [instanceIdOf(given)] });
    if (enemy === WARLOCK) await createsCharacter(table, WARLOCK_WISHES);
    await table.played("start_battle", {
      battleId: "battle:necklace",
      initiativeMode: "direct",
      companionAdmissions: [],
      initialCombatants: [
        {
          kind: "characterSession",
          characterId: characterIdOf(WEARER),
          combatantId: WEARER,
          initiative: 20,
          ammunitionStocks: [],
        },
        {
          ...(enemy === WARLOCK
            ? {
                kind: "characterSession",
                characterId: characterIdOf(WARLOCK),
              }
            : {
                kind: "statBlock",
                statBlockId: `stat_block_${enemy}`,
                admissionSource: { kind: "encounterParticipant" },
              }),
          combatantId: enemy,
          initiative: 10,
          ammunitionStocks: [],
        },
      ],
    });
    await game(table);
  });

type Match = Parameters<Table["act"]>[0];
const throws: Match = ({ summary }) => summary.startsWith("Throw ");
const throwsBeads =
  (summary: string): Match =>
  (act) =>
    act.summary === summary;
const ONE_BEAD = throwsBeads(`Throw 1 charge from ${COPY}.`);
const TWO_BEADS = throwsBeads(`Throw 2 charges from ${COPY}.`);

/** The Sphere holds these creatures and a hay bale. */
const sphere = (...affectedTargetIds: readonly string[]) => ({
  kind: "pointOriginSphereSaveDamageArea",
  originAnchor: { kind: "tableSelectedPoint" },
  affectedTargetIds,
  objectIgnitionFacts: [
    { objectId: "hay-bale", disposition: { kind: "flammableUnattended" } },
  ],
});
const saveOf = (targetId: string, succeeded: boolean) => ({
  targetId,
  succeeded,
  d20TestRoll: { tag: "single", naturalD20: succeeded ? 18 : 2 },
});

/** The enemy alone is in the Sphere, and saves or not. */
const enemySaves =
  (
    targetId: string,
    succeeded: boolean,
    facts: (hole: Json) => Json = () => ({}),
  ): Answer =>
  (hole) =>
    hole.kind === "savingThrowOutcome" && hole.areaInput !== undefined
      ? {
          value: {
            area: sphere(targetId),
            outcomes: [saveOf(targetId, succeeded)],
          },
          ...facts(hole),
        }
      : undefined;

const twos = (count: number) =>
  rollsSpellDamage(...Array<number>(count).fill(2));

/** What the wearer owns and wears on the sheet after the battle. */
async function necklaceOnTheSheet(table: Table) {
  const { json } = await table.call("inspect_character_session", {
    characterId: characterIdOf(WEARER),
  });
  const { owned, loadout } =
    Schema.decodeUnknownSync(Inspected)(json).operation.result.detail.build
      .equipment;
  const copy = owned.find(({ instanceId }) => instanceId === COPY);
  return { beads: copy?.remaining, wornItems: loadout.wornItems };
}

const inspectedHp = async (table: Table, id: string) =>
  hitPointsOf(await table.played("discover_battle_acts", {}), id);

const Inspected = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      detail: Schema.Struct({
        build: Schema.Struct({
          equipment: Schema.Struct({
            owned: Schema.Array(JsonSchema),
            loadout: JsonSchema,
          }),
        }),
      }),
    }),
  }),
});

describe.each(SURFACES)(
  "a Necklace of Fireballs on the %s surface",
  (surface) => {
    // "This necklace has 1d6 + 3 beads hanging from it."
    it("is given with the beads that the table rolled, 9 at most", () =>
      Table.open(surface, async (table) => {
        await createsCharacter(table, WEARER_WISHES);
        const items = betweenBattles(surface, table);
        const gift = { kind: "itemInstance", unitId: NECKLACE };
        const before = await items.owned(WEARER);
        for (const [charges, reason] of [
          [undefined, "The table rolls for them."],
          [10, "9"],
        ] as const) {
          const { refused, text } = await items.attempt(
            "give_magic_item",
            WEARER,
            {
              kind: "giveMagicItem",
              item: charges === undefined ? gift : { ...gift, charges },
            },
          );
          expect(refused).toBe(true);
          expect(text).toContain(reason);
        }
        expect(await items.owned(WEARER)).toEqual(before);
        const given = await items.gives(WEARER, { ...gift, charges: 9 });
        // The necklace doesn't require Attunement.
        const attuning = await items.triesToAttune(WEARER, given);
        expect(attuning.refused).toBe(true);
        expect(attuning.text).toContain("Attunement");
        // No dawn brings a bead back.
        expect(await items.dawns(WEARER, 1, [])).toEqual({
          tag: "dawnPassed",
          recharged: [],
        });
      }));

    it("is thrown two beads at a time, and the sheet keeps the third", () =>
      necklaceBattle(surface, OGRE, async (table) => {
        expect(
          (await table.acts()).filter(throws).map(({ summary }) => summary),
        ).toEqual([
          `Throw 1 charge from ${COPY}.`,
          `Throw 2 charges from ${COPY}.`,
          `Throw 3 charges from ${COPY}.`,
        ]);
        const before = await inspectedHp(table, OGRE);
        const asked: Json[] = [];
        const noted =
          (answer: Answer): Answer =>
          (hole) => {
            const fill = answer(hole);
            if (fill !== undefined) asked.push(hole);
            return fill;
          };

        const thrown = await table.act(TWO_BEADS, [
          noted(enemySaves(OGRE, true)),
          noted(twos(9)),
        ]);

        expect(asked).toMatchObject([
          {
            kind: "savingThrowOutcome",
            ability: "dex",
            dc: { kind: "fixed", dc: 15 },
            areaInput: { rangeFeet: 60, radiusFeet: 20 },
          },
          { kind: "rolledDice" },
        ]);
        // 9d6 of 2 is 18, half on the save.
        expect(hitPointsOf(thrown, OGRE)).toBe(Number(before) - 9);
        expect(thrown.operation.result.result?.objectIgnitions).toMatchObject([
          { kind: "startsBurning", objectId: "hay-bale" },
        ]);
        expect((await table.acts()).filter(throws)).toEqual([]);

        await table.goesOn();
        expect(await necklaceOnTheSheet(table)).toEqual({
          beads: 1,
          wornItems: [COPY],
        });
      }));

    // spells.md, "Hellish Rebuke": a Reaction "which you take in response to
    // taking damage from a creature that you can see within 60 feet of yourself".
    it.each(["takes", "passes"] as const)(
      "a Warlock it hurts %s Hellish Rebuke, and the battle goes on",
      (choice) =>
        necklaceBattle(surface, WARLOCK, async (table) => {
          const before = await inspectedHp(table, WEARER);
          const offered = await table.act(ONE_BEAD, [
            enemySaves(WARLOCK, false, (hole) => ({
              spatialFacts: reportsAsAsked(hole),
            })),
            twos(8),
          ]);
          expect(offeredCommands(offered)).toContain(
            "castTriggeredReactionSpell",
          );
          // The level 3 slot of a level 5 Warlock makes it 4d10.
          const after =
            choice === "takes"
              ? await table.react(offered, "castTriggeredReactionSpell", [
                  failsSave(WEARER),
                  rollsSpellDamage(5, 5, 5, 5),
                ])
              : await table.passes(offered, []);
          expect(Number(before) - Number(hitPointsOf(after, WEARER))).toBe(
            choice === "takes" ? 20 : 0,
          );
          expect((await table.acts()).filter(throws)).toEqual([]);
          await table.goesOn();
          expect((await necklaceOnTheSheet(table)).beads).toBe(2);
        }),
    );

    // monsters-A-Z.md, "Rakshasa", Greater Magic Resistance: "The rakshasa
    // automatically succeeds on saving throws against spells and other magical
    // effects".
    it("a Rakshasa saves without a roll", () =>
      necklaceBattle(surface, RAKSHASA, async (table) => {
        const before = await inspectedHp(table, RAKSHASA);
        const thrown = await table.act(ONE_BEAD, [
          (hole) =>
            hole.kind === "savingThrowOutcome"
              ? {
                  value: {
                    area: sphere(RAKSHASA),
                    outcomes: [
                      {
                        targetId: RAKSHASA,
                        succeeded: true,
                        withoutRoll: true,
                      },
                    ],
                  },
                }
              : undefined,
          twos(8),
        ]);
        expect(hitPointsOf(thrown, RAKSHASA)).toBe(Number(before) - 8);
        await table.goesOn();
      }));

    it("refuses each wrong answer, and never leaves the battle stuck", () =>
      necklaceBattle(surface, WARLOCK, async (table) => {
        const state = async () =>
          (await table.played("read_battle_state", {})).operation.result
            .envelope;
        /** Each wrong answer is refused for its reason, and changes no creature. */
        const refuses = async (
          subject: Json | undefined,
          { kind, holeId }: Json,
          wrong: readonly (readonly [Json, string])[],
        ) => {
          const { checkpoint } = await state();
          for (const [fill, reason] of wrong) {
            const told = await table
              .answer(subject, { kind, holeId, ...fill })
              .then(({ operation }) => operation.result.result, String);
            expect(JSON.stringify(told)).toContain(reason);
            expect((await state()).checkpoint).toEqual(checkpoint);
          }
        };

        const endTurn = (await table.acts()).find(
          ({ label }) => label === "End Turn",
        );
        /** The turn and the battle wait for the throw. */
        const waits = async () => {
          const [ready] = endTurn?.readyCalls ?? [];
          const ended =
            surface === "chatgpt" && ready !== undefined
              ? await table.call(ready.tool, ready.arguments)
              : await table.call("resolve_battle_act", {
                  subject: endTurn?.subject,
                });
          expect(ended.refused).toBe(true);
          // While the act is open, a ChatGPT host has no key for another one.
          expect(ended.text).toContain(
            surface === "chatgpt"
              ? "BATTLE_ACT_KEY_NOT_AVAILABLE"
              : "BATTLE_FILLS_PENDING",
          );
          const ending = await table.call("end_battle", {});
          expect(ending.refused).toBe(true);
          expect(ending.text).toContain("BATTLE_FILLS_PENDING");
        };

        // A ChatGPT host selects the act before its first question.
        const act = (await table.acts()).find(TWO_BEADS);
        const [ready] = act?.readyCalls ?? [];
        const selected =
          surface === "chatgpt" && ready !== undefined
            ? (await table.played(ready.tool, ready.arguments)).operation.result
                .envelope.frontier
            : undefined;
        const [saves] = selected?.holes ?? act?.initialHoles ?? [];
        const area = sphere(WARLOCK);
        const failed = saveOf(WARLOCK, false);
        const saying = (named: Json, ...outcomes: readonly Json[]): Json => ({
          value: { area: named, outcomes },
        });
        await refuses(act?.subject, saves ?? {}, [
          [{ value: { outcomes: [failed] } }, "needs the facts of its area"],
          [
            saying(sphere("nobody"), saveOf("nobody", false)),
            "Name each creature",
          ],
          [saying(sphere(WARLOCK, WARLOCK), failed), "Name each creature"],
          [saying(area), "Every creature in the area"],
          [saying(area, failed, failed), "Every creature in the area"],
          [saying(sphere(), failed), "Every creature in the area"],
          [
            saying(
              {
                ...area,
                objectIgnitionFacts: [
                  ...area.objectIgnitionFacts,
                  ...area.objectIgnitionFacts,
                ],
              },
              failed,
            ),
            "must not duplicate objects",
          ],
          [
            saying(area, {
              ...failed,
              d20TestRoll: {
                tag: "multiple",
                first: 2,
                second: 2,
                rollMode: "advantage",
              },
            }),
            "neither Advantage nor Disadvantage",
          ],
          [
            {
              ...saying(area, failed),
              spatialFacts: [true, false].flatMap((reactorCanSeeSource) =>
                reportsAsAsked(saves ?? {}).map((fact) => ({
                  ...fact,
                  reactorCanSeeSource,
                })),
              ),
            },
            "at most one witness",
          ],
          [
            { holeId: "battle:another-question", ...saying(area, failed) },
            "BATTLE_FILL_HOLE_MISMATCH",
          ],
          [
            saying({ ...area, kind: "stagedConditionAreaMembership" }, failed),
            "INVALID_ARGUMENTS",
          ],
          [
            saying(
              {
                kind: area.kind,
                originAnchor: area.originAnchor,
                affectedTargetIds: [WARLOCK],
              },
              failed,
            ),
            "INVALID_ARGUMENTS",
          ],
          [
            { kind: "rolledDice", value: [{ results: [2] }] },
            "BATTLE_FILL_KIND_MISMATCH",
          ],
        ]);

        // Nothing has happened at the table yet, so the throw can be cancelled.
        const cancel = (selection: number) =>
          table.call("cancel_battle_action", {
            expectedSelectionId: `battle-action-selection:${selection}`,
          });
        await waits();
        expect((await cancel(1)).refused).toBe(false);
        expect((await table.acts()).filter(throws)).toHaveLength(BEADS);

        await expect(
          table.act(TWO_BEADS, [enemySaves(WARLOCK, false)]),
        ).rejects.toThrow("Nobody answers");
        const { holes: [dice] = [], replaySubject } = (await state()).frontier;
        const eight = Array<number>(8).fill(2);
        const rolling = (...results: readonly number[]): Json => ({
          value: [{ results }],
        });
        await refuses(replaySubject, dice ?? {}, [
          [rolling(...eight), "dice count does not match"],
          [rolling(...eight, 7), "7 is outside d6"],
          [rolling(...eight, 0), "greater than or equal to 1"],
          [
            { kind: "savingThrowOutcome", ...saying(area, failed) },
            "BATTLE_FILL_KIND_MISMATCH",
          ],
        ]);

        // The save stands. The battle waits for the damage, and then goes on.
        expect((await cancel(2)).text).toContain('"reason":"acceptedOutcome"');
        await waits();
        const thrown = await table.answer(replaySubject, {
          kind: "rolledDice",
          holeId: dice?.holeId,
          ...rolling(...eight, 2),
        });
        expect(thrown.operation.result.result?.tag).toBe("resolved");
        await table.goesOn();
        expect((await necklaceOnTheSheet(table)).beads).toBe(1);
      }));
  },
  SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
);

playsGoOnRecord(import.meta.filename);
