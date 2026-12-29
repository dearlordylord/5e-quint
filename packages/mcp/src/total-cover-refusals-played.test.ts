// SRD 5.2.1 playing-the-game.md:1066: Total Cover "Can't be targeted directly".
// The tools create the attacker, offer the act, refuse the covered target, and
// accept its corrected answer before the table ends the battle.
import { describe, expect, it } from "vitest";
import {
  accepted,
  createsCharacter,
  type CharacterWishes,
} from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  castsAt,
  failsSave,
  hits,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  OGRE,
  SURFACES,
  Table,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import { castsSpell, refuses } from "./impossible-spell-battle.test-support.ts";

const HERO = "hero";
const ACTIONS = ["Fire Bolt", "Sacred Flame", "Shortbow"] as const;
type Action = (typeof ACTIONS)[number];

const wishesFor = (action: Action): CharacterWishes => ({
  name: HERO,
  classPath: [
    action === "Shortbow"
      ? "class_rogue"
      : action === "Sacred Flame"
        ? "class_cleric"
        : "class_sorcerer",
  ],
  abilityScores: { str: 8, dex: 14, con: 13, int: 10, wis: 15, cha: 12 },
  options:
    action === "Shortbow"
      ? ["background_acolyte", "species_human", "option_a"]
      : [
          "background_soldier",
          "species_human",
          action === "Sacred Flame" ? "sacred_flame" : "fire_bolt",
        ],
});

async function starts(
  table: Table,
  surface: (typeof SURFACES)[number],
  action: Action,
) {
  const characterId = await createsCharacter(table, wishesFor(action));
  if (action === "Shortbow")
    await accepted(
      table,
      surface === "chatgpt"
        ? "set_equipment_loadout"
        : "apply_character_session_operation",
      {
        characterId,
        operation: {
          kind: "setEquipmentLoadout",
          loadout: {
            weapon: { itemId: "main:weapon_shortbow", grip: "two_handed" },
          },
        },
      },
    );
  return table.played("start_battle", {
    battleId: "battle:total-cover-refusals",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId,
        combatantId: HERO,
        initiative: 20,
        ammunitionStocks:
          action === "Shortbow" ? [{ ammunition: "arrow", remaining: 20 }] : [],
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
}

const target = (
  action: Action,
  place: { readonly distanceFeet?: number; readonly cover?: "total" },
): Answer => {
  if (action === "Shortbow")
    return place.cover === "total"
      ? attacksFrom(OGRE, { distanceFeet: 5, cover: "total" })
      : attacksFrom(OGRE, place.distanceFeet ?? 5);
  return castsAt(OGRE, undefined, place);
};

const noBattle = async (table: Table) => {
  const { refused, text, json } = await table.call("read_battle_state", {});
  expect(refused, text).toBe(false);
  expect(json).toMatchObject({
    operation: {
      result: { envelope: null, session: { battleState: { tag: "none" } } },
    },
  });
};

describe.each(SURFACES)("Total Cover refusals on the %s surface", (surface) => {
  it.each(ACTIONS)(
    "%s names Total Cover and accepts correction of its pending target",
    { timeout: 300_000 },
    async (action) => {
      await Table.open(surface, async (table) => {
        const started = await starts(table, surface, action);
        const match: Parameters<Table["act"]>[0] =
          action === "Shortbow"
            ? ({ summary }) =>
                summary === "Take the Attack action with Shortbow."
            : castsSpell(action);
        // Ordinary Sacred Flame asks for the target within range, rather than
        // an exact distance. Do not volunteer an unused distance to that spell.
        let open = await refuses(
          table,
          table.act(match, [
            target(
              action,
              action === "Sacred Flame"
                ? { cover: "total" }
                : { distanceFeet: 5, cover: "total" },
            ),
          ]),
          "Total Cover",
        );
        expect(open.operation.result.envelope.checkpoint).toEqual(
          started.operation.result.envelope.checkpoint,
        );
        if (action !== "Sacred Flame") {
          const sameQuestion = open.operation.result.envelope.frontier.holes;
          open = await refuses(
            table,
            table.settle(open, [target(action, { distanceFeet: 5_000 })]),
            action === "Shortbow" ? "supported target constraint" : "range",
          );
          expect(open.operation.result.envelope.frontier.holes).toEqual(
            sameQuestion,
          );
          expect(open.operation.result.envelope.checkpoint).toEqual(
            started.operation.result.envelope.checkpoint,
          );
        }
        const corrected = await table.settle(open, [
          target(action, action === "Sacred Flame" ? {} : { distanceFeet: 5 }),
          ...(action === "Sacred Flame" ? [failsSave(OGRE)] : [hits]),
          action === "Shortbow" ? rollsTwos : rollsSpellDamage(2),
        ]);
        expect(hitPointsOf(corrected, OGRE)).toBeLessThan(
          Number(hitPointsOf(started, OGRE)),
        );
        await table.goesOn();
        await noBattle(table);
      });
    },
  );
});
