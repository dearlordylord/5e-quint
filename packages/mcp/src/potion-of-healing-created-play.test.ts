// equipment.md:1092–1094 prices the ordinary potion at 50 GP;
// equipment.md:1594–1596 gives a Bonus Action and 2d4 + 2 healing.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  accepted,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  hits,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  SURFACES,
  Table,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const HERO = "potion-buyer";
const OGRE = "ogre";
const OwnedSchema = Schema.Struct({
  detail: Schema.Struct({
    build: Schema.Struct({
      equipment: Schema.Struct({
        owned: Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
      }),
    }),
  }),
});
const potionIn = (json: unknown) => {
  const items =
    Schema.decodeUnknownSync(OwnedSchema)(json).detail.build.equipment.owned;
  const potions = items.filter(
    (item) =>
      item.kind === "itemInstance" && item.definitionId === "potion_of_healing",
  );
  expect(potions).toHaveLength(1);
  return Schema.decodeUnknownSync(
    Schema.Struct({ instanceId: Schema.String, remaining: Schema.Literal(1) }),
  )(potions[0]);
};
const drinks: Answer = (hole) =>
  hole.kind === "consumableRecipient"
    ? { value: { recipient: { kind: "drink" }, swallowed: true } }
    : undefined;
const rollsFour: Answer = (hole) =>
  hole.kind === "rolledDice" ? { value: [{ results: [2, 2] }] } : undefined;

describe.each(SURFACES)(
  "an ordinary purchased Potion of Healing on %s",
  (surface) => {
    it(
      "heals six Hit Points and consumes its actual owned instance",
      { timeout: 300_000 },
      async () => {
        await Table.open(surface, async (table) => {
          const characterId = await createsCharacter(table, {
            name: HERO,
            classPath: ["class_fighter", "class_fighter", "class_fighter"],
            abilityScores: {
              str: 15,
              dex: 12,
              con: 14,
              int: 8,
              wis: 13,
              cha: 10,
            },
            options: ["background_soldier", "species_human", "option_c"],
            byQuestion: { equipment_purchase: ["potion_of_healing"] },
          });
          const inspect = () =>
            accepted(table, "inspect_character_session", { characterId });
          const owned = await inspect();
          const { instanceId } = potionIn(owned);
          await accepted(
            table,
            surface === "chatgpt"
              ? "set_equipment_loadout"
              : "apply_character_session_operation",
            {
              characterId,
              operation: {
                kind: "setEquipmentLoadout",
                loadout: { heldItem: { instanceId, hand: "left" } },
              },
            },
          );
          const started = await table.played("start_battle", {
            battleId: "battle:purchased-healing-potion",
            initiativeMode: "direct",
            companionAdmissions: [],
            initialCombatants: [
              {
                kind: "characterSession",
                characterId,
                combatantId: HERO,
                initiative: 10,
                ammunitionStocks: [],
              },
              {
                kind: "statBlock",
                statBlockId: "stat_block_ogre",
                combatantId: OGRE,
                initiative: 20,
                ammunitionStocks: [],
                admissionSource: { kind: "encounterParticipant" },
              },
            ],
          });
          const injured = await table.act(
            ({ summary }) => summary.includes("Greatclub"),
            [attacksFrom(HERO, 5), hits, rollsTwos],
          );
          const before = Number(hitPointsOf(injured, HERO));
          expect(before).toBeGreaterThan(0);
          expect(Number(hitPointsOf(started, HERO)) - before).toBe(8);
          expect(before).toBeLessThan(Number(hitPointsOf(started, HERO)));
          await table.endTurn();
          const healed = await table.act(
            ({ subject }) =>
              subject?.command === "consumeHeldPotion" &&
              subject.instanceId === instanceId,
            [drinks, rollsFour],
          );
          expect(hitPointsOf(healed, HERO)).toBe(
            Math.min(Number(hitPointsOf(started, HERO)), before + 6),
          );
          expect(
            (await table.acts()).some(
              ({ subject }) =>
                subject?.command === "consumeHeldPotion" &&
                subject.instanceId === instanceId,
            ),
          ).toBe(false);
          table.actPlayed("potion_of_healing", [
            "magic-item.owned-consumable-healing",
          ]);
          await table.goesOn();
          const finalSheet = await inspect();
          const finalItems =
            Schema.decodeUnknownSync(OwnedSchema)(finalSheet).detail.build
              .equipment.owned;
          // Battle departure removes an owned instance whose disposition is consumed.
          expect(
            finalItems.some(
              (item) =>
                item.kind === "itemInstance" && item.instanceId === instanceId,
            ),
          ).toBe(false);
          const read = await table.call("read_battle_state", {});
          expect(read.refused, read.text).toBe(false);
          expect(read.json).toMatchObject({
            operation: {
              result: {
                envelope: null,
                session: { battleState: { tag: "none" } },
              },
            },
          });
        });
      },
    );
  },
);

playsGoOnRecord(import.meta.filename);
