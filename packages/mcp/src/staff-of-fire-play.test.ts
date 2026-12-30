// SRD 5.2.1 magic-items.md, "Staff of Fire": "Requires Attunement by a Druid,
// Sorcerer, Warlock, or Wizard." "You have Resistance to Fire damage while you
// hold this staff." Burning Hands costs 1 of its 10 charges, Fireball 3 and Wall
// of Fire 4. "The staff regains 1d6 + 4 expended charges daily at dawn. If you
// expend the last charge, roll 1d20. On a 1, the staff crumbles into cinders and
// is destroyed."
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { SHARED_HOST_TEST_TIMEOUT_MILLISECONDS } from "../../../scripts/shared-host-test-policy.mjs";
import { cancelsAction } from "./cancelled-action.test-support.ts";
import { says } from "./cancelled-battle-action.test-support.ts";
import {
  type CharacterWishes,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  failsSave,
  keepsConcentration,
  reportsAsAsked,
  rolls,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  hitPointsOf,
  ifAsked,
  type Json,
  offeredCommands,
  OGRE,
  reactionIsAvailable,
  SURFACES,
  Table,
  WARLOCK,
} from "./damage-reaction-table.test-support.ts";
import {
  battleWaits,
  createsEnemy,
  fights,
  levelFiveFighter,
} from "./item-fight.test-support.ts";
import {
  betweenBattles,
  dawn,
  type Given,
  instanceIdOf,
} from "./magic-items-between-battles.test-support.ts";
import { cannotCancel } from "./lowering-dice-play.test-support.ts";
import { stateOf } from "./open-battle.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

type Surface = (typeof SURFACES)[number];

const HOLDER = "holder";
const STAFF = "magic_item_staff_of_fire";
const OWN_BURNING_HANDS = "Use Burning Hands. Level 1 Spell Slot.";
const BURNING_HANDS = "Use Burning Hands. Level 1 from the item's charges.";
const FIREBALL = "Use Fireball.";
const WALL_OF_FIRE = "Use Wall of Fire.";
const FROM_STAFF: readonly string[] = [BURNING_HANDS, FIREBALL, WALL_OF_FIRE];
const LAST_CHARGE = "Roll for the Item's Last Charge";
/** The Sorcerer's 12, which Shield makes 17. */
const HITS_WITHOUT_SHIELD = 15;

/** A Sorcerer of level 5, who also knows Burning Hands. */
const SORCERER: CharacterWishes = {
  name: HOLDER,
  classPath: [
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
  ],
  abilityScores: { str: 8, dex: 14, con: 13, int: 10, wis: 12, cha: 15 },
  options: [
    "background_soldier",
    "species_human",
    "option_b",
    "two_and_one:cha:con",
    "shield",
    "burning_hands",
  ],
};

const WRONG_D20S = [
  [[0], "greater than or equal to 1"],
  [[21], "outside d20"],
  [[1, 1], "dice count"],
] as const;

type Items = ReturnType<typeof betweenBattles>;

/** The tools make the Sorcerer, who takes the GM's staff in hand. */
async function takesStaff(items: Items, table: Table, charges?: number) {
  await createsCharacter(table, SORCERER);
  const staff = await items.gives(HOLDER, {
    kind: "itemInstance",
    unitId: STAFF,
    ...(charges === undefined ? {} : { charges }),
  });
  await items.equips(HOLDER, {
    shield: null,
    weapon: null,
    heldItem: { instanceId: instanceIdOf(staff), hand: "right" },
  });
  return staff;
}
/** The charges of the holder's staffs: none, once it is destroyed. */
const chargesLeft = async (items: Items) =>
  (await items.owned(HOLDER))
    .filter(({ definitionId }) => definitionId === STAFF)
    .map(({ remaining }) => remaining);

const act =
  (wanted: string) =>
  ({ summary }: { readonly summary: string }) =>
    summary === wanted;
const offered = async (table: Table) =>
  (await table.acts()).map(({ summary }) => summary);
const castsFromStaff = async (table: Table) =>
  (await offered(table)).filter((summary) => FROM_STAFF.includes(summary));
const lastChargeRolls = async (table: Table) =>
  (await table.acts()).flatMap(({ label }) =>
    label === LAST_CHARGE ? [label] : [],
  );
/** Rolls for the last charge, also when the question is open after a wrong roll. */
async function rollsForStaff(table: Table, ...results: readonly number[]) {
  const answers = [rollsSpellDamage(...results)];
  const open = await table.played("read_battle_state", {});
  await (open.operation.result.envelope.frontier.kind === "holes"
    ? table.settle(open, answers)
    : table.act(({ label }) => label === LAST_CHARGE, answers));
}
const ones = (dice: number) => rollsSpellDamage(...Array<number>(dice).fill(1));
const coneTo = (targetId: string) => ({
  originAnchorId: HOLDER,
  affectedTargetIds: [targetId],
});
const burstOn = (targetId: string) => ({
  kind: "pointOriginSphereSaveDamageArea",
  originAnchor: { kind: "combatant", combatantId: targetId },
  affectedTargetIds: [targetId],
  objectIgnitionFacts: [],
});
/** The answer, with every fact its question asks about who could react. */
const reporting =
  (answer: Answer): Answer =>
  (hole) => {
    const fill = answer(hole);
    return fill && { ...fill, spatialFacts: reportsAsAsked(hole) };
  };
const hitPoints = async (table: Table, id: string) =>
  Number(hitPointsOf(await table.played("discover_battle_acts", {}), id));

/**
 * The Warlock answers this damage with Hellish Rebuke, whose 4d10 Fire damage
 * comes to 10. Returns what the holder takes.
 */
async function rebuked(table: Table, hurt: Played): Promise<number> {
  expect(offeredCommands(hurt)).toContain("castTriggeredReactionSpell");
  const after = await table.react(hurt, "castTriggeredReactionSpell", [
    failsSave(HOLDER),
    rollsSpellDamage(1, 2, 3, 4),
    ifAsked(keepsConcentration),
  ]);
  return Number(hitPointsOf(hurt, HOLDER)) - Number(hitPointsOf(after, HOLDER));
}

describe.each(SURFACES)(
  "a Staff of Fire on the %s surface",
  (surface: Surface) => {
    it("casts its spells and protects its attuned holder, and a dawn recharges it", () =>
      Table.open(surface, async (table) => {
        const items = betweenBattles(surface, table);
        const staff = await takesStaff(items, table);
        await createsEnemy(table, WARLOCK);
        const battle = (battleId: string) =>
          fights(table, { battleId, who: HOLDER, enemy: WARLOCK });
        const saveOf = (area: Json) => reporting(failsSave(WARLOCK, area));

        // In hand, but without Attunement.
        await battle("battle:unattuned");
        const castsWithout = await castsFromStaff(table);
        expect(castsWithout).toEqual([]);
        const damageWithout = await rebuked(
          table,
          await table.act(act(OWN_BURNING_HANDS), [
            saveOf(coneTo(WARLOCK)),
            ones(3),
          ]),
        );
        expect(damageWithout).toBe(10);
        await table.goesOn();

        await items.attunes(HOLDER, staff);
        await battle("battle:attuned");
        const acts = await offered(table);
        expect(new Set(acts).size).toBe(acts.length);
        const castsWith = await castsFromStaff(table);
        expect(castsWith).toEqual(FROM_STAFF);

        // Wall of Fire, 4 charges. Its holder stands in it, and takes half of 5.
        const before = await hitPoints(table, HOLDER);
        await table.act(act(WALL_OF_FIRE), [
          says("spellAreaChoice", {
            kind: "anchoredPointOriginWallArea",
            areaId: "staff:wall",
            originAnchor: { kind: "tableSelectedPoint" },
          }),
        ]);
        const scorched = await table.act(
          ({ label }) => label === `Wall of Fire Appears on ${HOLDER}`,
          [failsSave(HOLDER), ones(5), keepsConcentration],
        );
        expect(hitPointsOf(scorched, HOLDER)).toBe(before - 2);
        await table.endTurn();

        // The Warlock's blow would hit, so the holder casts Shield.
        const struck = await table.act(
          ({ summary }) => summary.startsWith("Take the Attack action"),
          [attacksFrom(HOLDER, 5), rolls(HITS_WITHOUT_SHIELD)],
        );
        const shielded = await table.react(
          struck,
          "castTriggeredReactionSpell",
          [],
        );
        expect(hitPointsOf(shielded, HOLDER)).toBe(before - 2);
        expect(reactionIsAvailable(shielded, HOLDER)).toBe(false);
        await table.endTurn();

        // Fireball, 3 charges.
        const enemyBefore = await hitPoints(table, WARLOCK);
        const burned = await table.act(act(FIREBALL), [
          saveOf(burstOn(WARLOCK)),
          ones(8),
        ]);
        expect(hitPointsOf(burned, WARLOCK)).toBe(enemyBefore - 8);
        const damageWith = await rebuked(table, burned);
        expect(damageWith).toBe(5);
        table.shows({
          unitId: STAFF,
          place: "battle",
          profileIds: ["magic-item.held-charge-spellcasting"],
          withRecord: { casts: castsWith },
          withoutRecord: { casts: castsWithout },
        });
        table.shows({
          unitId: STAFF,
          place: "battle",
          profileIds: ["magic-item.held-damage-resistance"],
          withRecord: { hellishRebukeDamage: damageWith },
          withoutRecord: { hellishRebukeDamage: damageWithout },
        });
        await table.goesOn();
        expect(await chargesLeft(items)).toEqual([10 - 4 - 3]);

        const { holes } = Schema.decodeUnknownSync(
          Schema.Struct({
            holes: Schema.Tuple([
              Schema.Struct({ kind: Schema.String, holeId: Schema.String }),
            ]),
          }),
        )(await items.dawns(HOLDER, 1, []));
        const roll = (...results: readonly number[]) => ({
          ...holes[0],
          value: [{ results }],
        });
        for (const wrong of [roll(7), roll(1, 1)]) {
          const { refused, text } = await items.attempt(
            "pass_dawn",
            HOLDER,
            dawn(1, [wrong]),
          );
          expect(refused).toBe(true);
          expect(text).toContain("invalid");
        }
        expect(await chargesLeft(items)).toEqual([3]);
        expect(await items.dawns(HOLDER, 1, [roll(2)])).toEqual({
          tag: "dawnPassed",
          recharged: [
            {
              instanceId: instanceIdOf(staff),
              definitionId: STAFF,
              remaining: 3 + 2 + 4,
            },
          ],
        });
        expect(await chargesLeft(items)).toEqual([9]);
      }));

    it.each([
      { face: 20, left: [0] },
      { face: 1, left: [] },
    ])(
      "rolls a $face for its last charge, and the battle goes on",
      ({ face, left }) =>
        Table.openSaved(surface, async (table) => {
          const items = betweenBattles(surface, table);
          const staff: Given = await takesStaff(items, table, 2);
          await items.attunes(HOLDER, staff);
          await fights(table, {
            battleId: "battle:last-charge",
            who: HOLDER,
            enemy: OGRE,
          });
          const endTurn = (await table.acts()).find(
            ({ label }) => label === "End Turn",
          );
          const spendsCharge = async () => {
            const before = await hitPoints(table, OGRE);
            const burned = await table.act(act(BURNING_HANDS), [
              failsSave(OGRE, coneTo(OGRE)),
              ones(3),
            ]);
            expect(hitPointsOf(burned, OGRE)).toBe(before - 3);
          };

          // A casting that is called off spends nothing.
          const untouched = await stateOf(table);
          await expect(
            table.act(act(BURNING_HANDS), [
              failsSave(OGRE, { ...coneTo(OGRE), originAnchorId: OGRE }),
            ]),
          ).rejects.toThrow();
          await battleWaits(surface, table, endTurn);
          await cancelsAction(table);
          expect(await stateOf(table)).toEqual(untouched);

          await spendsCharge();
          const rollsBefore = await lastChargeRolls(table);
          expect(rollsBefore).toEqual([]);
          await table.endTurn();
          await table.endTurn();
          await spendsCharge();
          const rollsAfter = await lastChargeRolls(table);
          expect(rollsAfter).toEqual([LAST_CHARGE]);
          expect(await castsFromStaff(table)).toEqual([]);
          // Neither the turn nor the battle ends before the roll.
          expect(await offered(table)).not.toContain("Use End Turn.");
          const early = await table.call("end_battle", {});
          expect(early.refused).toBe(true);
          expect(early.text).toContain("last-charge destruction roll is made");

          await table.reopen();
          for (const [wrong, message] of WRONG_D20S) {
            await expect(rollsForStaff(table, ...wrong)).rejects.toThrow(
              message,
            );
          }
          await cannotCancel(table, "runtimeProcedure");
          await battleWaits(surface, table, endTurn);
          await rollsForStaff(table, face);
          expect(await lastChargeRolls(table)).toEqual([]);
          table.shows({
            unitId: STAFF,
            place: "battle",
            profileIds: ["magic-item.held-last-charge-destruction"],
            withRecord: { rolls: rollsAfter },
            withoutRecord: { rolls: rollsBefore },
          });
          await table.goesOn();
          expect(await chargesLeft(items)).toEqual(left);
        }),
    );

    it("isn't attuned to by a Fighter", () =>
      Table.open(surface, async (table) => {
        const items = betweenBattles(surface, table);
        await createsCharacter(table, levelFiveFighter("fighter"));
        const staff = await items.gives("fighter", {
          kind: "itemInstance",
          unitId: STAFF,
        });
        const { refused, text } = await items.triesToAttune("fighter", staff);
        expect(refused).toBe(true);
        expect(text).toContain(
          "requires one of these classes: druid, sorcerer, warlock, wizard",
        );
      }));
  },
  SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
);

playsGoOnRecord(import.meta.filename);
