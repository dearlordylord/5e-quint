// Counterexamples found by playing whole battles through the public tools
// (docs/design/battle-execution/experiments/counterexamples/public-play).
// Each red test is the shortest replay of its finding.
import { describe, expect, it } from "vitest";
import {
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
  type Json,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import {
  dice,
  isOrdinaryDamage,
  rollsDeathSave,
  walks,
} from "./hunt-play-table.test-support.ts";

const TIMEOUT = 120_000;
const WIZARD = "wizard";
const FIGHTER = "fighter";
const CLERIC = "cleric";

const WIZARD_ONE = {
  name: WIZARD,
  classPath: ["class_wizard"],
  abilityScores: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 },
  options: ["background_sage", "species_human", "ray_of_frost"],
  byQuestion: { equipment_purchase: ["weapon_dagger"] },
} as const satisfies CharacterWishes;
const FIGHTER_ONE = {
  name: FIGHTER,
  classPath: ["class_fighter"],
  abilityScores: { str: 15, dex: 12, con: 14, int: 8, wis: 13, cha: 10 },
  options: [
    "background_soldier",
    "species_human",
    "two_and_one:str:con",
    "weapon_longsword",
  ],
} as const satisfies CharacterWishes;
const CLERIC_ONE = {
  name: CLERIC,
  classPath: ["class_cleric"],
  abilityScores: { str: 14, dex: 10, con: 13, int: 8, wis: 15, cha: 12 },
  options: [
    "background_acolyte",
    "species_human",
    "healing_word",
    "cure_wounds",
  ],
} as const satisfies CharacterWishes;

/** The table makes the characters and starts a battle; the first acts first. */
async function starts(
  table: Table,
  seats: readonly (CharacterWishes | { readonly monster: string })[],
): Promise<void> {
  const initialCombatants: Json[] = [];
  for (const [index, seat] of seats.entries()) {
    const initiative = 20 - index;
    initialCombatants.push(
      "monster" in seat
        ? {
            kind: "statBlock",
            statBlockId: `stat_block_${seat.monster}`,
            combatantId: seat.monster,
            initiative,
            ammunitionStocks: [],
            admissionSource: { kind: "encounterParticipant" },
          }
        : {
            kind: "characterSession",
            characterId: await createsCharacter(table, seat),
            combatantId: seat.name,
            initiative,
            ammunitionStocks: [],
          },
    );
  }
  await table.played("start_battle", {
    battleId: "battle:public-play",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants,
  });
}

const PALADIN_FIVE = {
  name: "paladin",
  classPath: [
    "class_paladin",
    "class_paladin",
    "class_paladin",
    "class_paladin",
    "class_paladin",
  ],
  abilityScores: { str: 15, dex: 10, con: 13, int: 8, wis: 12, cha: 14 },
  options: [
    "background_soldier",
    "species_human",
    "two_and_one:str:con",
    "searing_smite",
  ],
} as const satisfies CharacterWishes;
const DRUID_THREE = {
  name: "druid",
  classPath: ["class_druid", "class_druid", "class_druid"],
  abilityScores: { str: 8, dex: 13, con: 14, int: 10, wis: 15, cha: 12 },
  options: ["background_sage", "species_human", "moonbeam"],
  finalize: {
    druidCircleLand: { land: "polar" },
    druidWildShapeKnownFormStatBlockIds: [
      "stat_block_wolf",
      "stat_block_cat",
      "stat_block_rat",
      "stat_block_spider",
    ],
  },
} as const satisfies CharacterWishes;

const summaries = async (table: Table) =>
  (await table.acts()).map(({ summary }) => summary);
const isWeaponAttack = ({ summary }: { readonly summary: string }) =>
  /^Take the Attack action with (?!Unarmed)[A-Za-z]+\.$/.test(summary);
const isSacredWeapon = ({ label }: { readonly label: string }) =>
  label.startsWith("Sacred Weapon");
const greatclub = casts("with Greatclub (roll damage)");

describe.each(SURFACES)("public play on the %s surface", (surface) => {
  // rules-glossary.md:1206 (Ready): "When the trigger occurs, you can either
  // take your Reaction right after the trigger finishes or ignore the trigger."
  // :1208: "hold its energy, which you release with your Reaction when the
  // trigger occurs".
  describe("a cantrip readied for an attack hit", () => {
    const readied = async (table: Table) => {
      await starts(table, [WIZARD_ONE, { monster: OGRE }]);
      await table.act(
        ({ summary }) => summary === "Ready Ray of Frost for an attack hit.",
        [],
      );
      await table.endTurn();
    };

    it(
      "isn't released before anything has hit",
      async () => {
        await Table.open(surface, async (table) => {
          await readied(table);
          expect(
            (await summaries(table)).filter((summary) =>
              summary.includes("Release Ray of Frost"),
            ),
          ).toEqual([]);
        });
      },
      TIMEOUT,
    );

    it(
      "is offered at the hit",
      async () => {
        await Table.open(surface, async (table) => {
          await readied(table);
          const hit = await table.act(greatclub, [
            attacksFrom(WIZARD, 5),
            hits,
          ]);
          expect(offeredCommands(hit)).toContain("releaseReadiedSpell");
        });
      },
      TIMEOUT,
    );
  });

  // rules-glossary.md:1507 (Unconscious): "You have the Incapacitated and Prone
  // conditions, and you drop whatever you're holding."
  describe("a Fighter at 0 Hit Points who is healed", () => {
    it(
      "has dropped the weapon it held",
      async () => {
        await Table.open(surface, async (table) => {
          await starts(table, [FIGHTER_ONE, { monster: OGRE }, CLERIC_ONE]);
          const held = (await summaries(table)).filter((summary) =>
            /^Take the Attack action with (?!Unarmed)[A-Za-z]+\.$/.test(
              summary,
            ),
          );
          expect(held).toHaveLength(1);
          await table.endTurn();
          // 2d8 + 4 = 15 on 12 Hit Points.
          const down = await table.act(greatclub, [
            attacksFrom(FIGHTER, 5),
            hits,
            dice([6, 5]),
            isOrdinaryDamage,
          ]);
          expect(hitPointsOf(down, FIGHTER)).toBe(0);
          await table.endTurn();
          const up = await table.act(casts("Healing Word"), [
            castsAt(FIGHTER),
            rollsSpellDamage(3, 3),
          ]);
          expect(hitPointsOf(up, FIGHTER)).toBeGreaterThan(0);
          await table.endTurn();
          expect(
            (await summaries(table)).filter((summary) =>
              held.includes(summary),
            ),
          ).toEqual([]);
        });
      },
      TIMEOUT,
    );
  });

  // spells.md:3976 (Moonbeam): "A creature also makes this save when the
  // spell's area moves into its space and when it enters the spell's area or ends
  // its turn there." The Wolf runs in, saves, and still has its action.
  it(
    "a Wolf that runs into a Moonbeam saves then, and its turn goes on",
    async () => {
      await Table.open(surface, async (table) => {
        await starts(table, [DRUID_THREE, { monster: "wolf" }]);
        await table.act(casts("Use Moonbeam."), [
          (hole) =>
            hole.kind === "spellAreaChoice"
              ? {
                  value: {
                    kind: "anchoredPointOriginCylinderArea",
                    areaId: "beam",
                    originAnchor: { kind: "tableSelectedPoint" },
                  },
                }
              : undefined,
        ]);
        await table.endTurn();
        await table.act(({ label }) => label === "Move", [walks(20)]);
        const saved = await table.act(casts("Moonbeam"), [
          failsSave("wolf"),
          rollsSpellDamage(2, 3),
        ]);
        expect(hitPointsOf(saved, "wolf")).toBe(11 - 5);
        const { currentActorId } = saved.operation.result.envelope.checkpoint;
        expect(currentActorId).toBe("wolf");
      });
    },
    TIMEOUT,
  );

  // spells.md:1877 (Divine Smite): "Casting Time: Bonus Action, which you take
  // immediately after hitting". The Paladin has one Bonus Action, so a hit that
  // took one smite has no other choice of a smite left to ask about.
  it(
    "a hit that took one smite isn't asked about another",
    async () => {
      await Table.open(surface, async (table) => {
        await starts(table, [PALADIN_FIVE, { monster: OGRE }]);
        const smites: string[] = [];
        await table.act(isWeaponAttack, [
          attacksFrom(OGRE, 5),
          hits,
          (hole) => {
            if (hole.kind !== "triggeredUseDecision") return undefined;
            const label = String(hole.label);
            if (!label.includes("Smite")) return { value: "decline" };
            smites.push(label);
            return { value: smites.length === 1 ? "use" : "decline" };
          },
          rollsTwos,
        ]);
        expect(smites).toHaveLength(1);
      });
    },
    TIMEOUT,
  );

  // playing-the-game.md:1245 (Stabilizing a Character): "You can take the Help
  // action to try to stabilize a creature with 0 Hit Points, which requires a
  // successful DC 10 Wisdom (Medicine) check."
  it(
    "a Fighter beside a dying ally can try to stabilize it",
    async () => {
      await Table.open(surface, async (table) => {
        await starts(table, [{ monster: OGRE }, CLERIC_ONE, FIGHTER_ONE]);
        // 2d8 + 4 = 15 on 9 Hit Points, with 6 left over.
        const down = await table.act(greatclub, [
          attacksFrom(CLERIC, 5),
          hits,
          dice([6, 5]),
          isOrdinaryDamage,
        ]);
        expect(hitPointsOf(down, CLERIC)).toBe(0);
        await table.act(casts("End Turn"), [rollsDeathSave(12)]);
        await table.endTurn();
        expect(
          (await table.acts())
            .map(({ label, summary }) => `${label} ${summary}`)
            .filter((act) => /stabili[sz]/i.test(act)),
        ).not.toEqual([]);
      });
    },
    TIMEOUT,
  );

  // classes.md:6049 (Sacred Weapon): "You can end this effect early (no action
  // required)." The tools offer that, and refuse it with "Unit feature is no
  // longer available for the current actor."
  it(
    "an Incapacitated Paladin can end its Sacred Weapon, as offered",
    async () => {
      await Table.open(surface, async (table) => {
        await starts(table, [
          PALADIN_FIVE,
          {
            ...WIZARD_ONE,
            options: ["background_sage", "species_human", "sleep"],
          },
        ]);
        await table.act(isSacredWeapon, []);
        await table.endTurn();
        const asleep = await table.act(casts("Use Sleep."), [
          failsSave(PALADIN_FIVE.name, {
            originAnchorId: WIZARD,
            affectedTargetIds: [PALADIN_FIVE.name],
          }),
        ]);
        expect(
          asleep.operation.result.envelope.checkpoint.combatants.find(
            ({ combatantId }) => combatantId === PALADIN_FIVE.name,
          )?.conditions,
        ).toEqual(["incapacitated"]);
        await table.endTurn();
        const ended = await table.act(isSacredWeapon, []);
        expect(ended.operation.result.result?.tag).toBe("resolved");
        expect((await table.acts()).filter(isSacredWeapon)).toEqual([]);
      });
    },
    TIMEOUT,
  );
});
