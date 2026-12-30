// SRD 5.2.1 classes.md:7040, Sneak Attack: "Once per turn, you can deal an
// extra 1d6 damage to one creature you hit with an attack roll if you have
// Advantage on the roll and the attack uses a Finesse or a Ranged weapon."
// classes.md:7042: "You don't need Advantage on the attack roll if at least one
// of your allies is within 5 feet of the target".
// feats.md:49, Savage Attacker: "Once per turn when you hit a target with a
// weapon, you can roll the weapon's damage dice twice and use either roll
// against the target."
// Both are the player's choice, so a hit asks about each. The tools make a
// Soldier Rogue 3, who has Savage Attacker, and a Wizard 5 with Shield.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  loadoutHoleId,
  unitHoleId,
} from "../test-support/creation-hole-ids.ts";
import {
  createAndFinalizeElfWizardFive,
  createAndFinalizeIteratively,
  retainAcceptancePlaySessionAccess,
} from "../test-support/mcp-acceptance-scenarios.ts";
import { attacks } from "./attack-facts-answers.test-support.ts";
import { accepted } from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  declines,
  hits,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  OGRE,
  SURFACES,
  Table,
  hitPointsOf,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const ROGUE = "rogue";
const WIZARD = "wizard";
const ROGUE_DRAFT = "draft:named-hit-uses-rogue";
const WIZARD_DRAFT = "draft:named-hit-uses-wizard";
const characterIdOf = (draft: string) =>
  `character:${encodeURIComponent(draft)}`;

/** A Soldier Rogue 3 with the Rogue's own kit and a Dagger more. */
function createRogue(table: Table, species = "species_orc") {
  return createAndFinalizeIteratively(table.connection.client, ROGUE_DRAFT, {
    classPath: ["class_rogue", "class_rogue", "class_rogue"],
    abilityScores: { str: 10, dex: 15, con: 13, int: 8, wis: 14, cha: 12 },
    unsupportedHoleMessage: "Unsupported Rogue 3 creation hole kind",
    optionIdsForReturnedHole: (holeId) =>
      new Map<string, readonly string[]>([
        ["cc:draft:draft.background", ["background_soldier"]],
        ["cc:draft:draft.species", [species]],
        ["cc:draft:draft.languages", ["Dwarvish", "Goblin"]],
        ["cc:draft:draft.alignment", ["lawful_good"]],
        [
          unitHoleId("background_soldier", "background_ability_score_increase"),
          ["two_and_one:dex:con"],
        ],
        [unitHoleId("class_rogue", "class_equipment_choice"), ["option_a"]],
        [
          unitHoleId("background_soldier", "background_equipment_choice"),
          ["option_a"],
        ],
        [unitHoleId("class_rogue", "equipment_purchase"), ["weapon_dagger"]],
        // The Rogue draws a Dagger in the battle.
        [loadoutHoleId("weapon"), ["none"]],
      ]).get(holeId),
  });
}

/** Makes the characters through the tools and starts the battle. */
async function startBattle(
  table: Table,
  species = "species_orc",
): Promise<void> {
  const { client, playSessionId } = table.connection;
  retainAcceptancePlaySessionAccess(client, { playSessionId });
  expect(await createRogue(table, species)).toMatchObject({
    finalization: { tag: "ready" },
  });
  expect(
    await createAndFinalizeElfWizardFive(client, WIZARD_DRAFT),
  ).toMatchObject({ finalization: { tag: "ready" } });
  const character = (draft: string, id: string, initiative: number) => ({
    kind: "characterSession",
    ammunitionStocks: [],
    characterId: characterIdOf(draft),
    combatantId: id,
    initiative,
  });
  await table.played("start_battle", {
    battleId: "battle:named-hit-uses",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      character(ROGUE_DRAFT, ROGUE, 20),
      {
        kind: "statBlock",
        ammunitionStocks: [],
        statBlockId: "stat_block_ogre",
        combatantId: OGRE,
        initiative: 15,
        admissionSource: { kind: "encounterParticipant" },
      },
      character(WIZARD_DRAFT, WIZARD, 10),
    ],
  });
}

const UseSchema = Schema.Struct({
  kind: Schema.Literal("triggeredUseDecision"),
  holeId: Schema.String,
  label: Schema.String,
  choices: Schema.Array(Schema.String),
});

/** The "use it?" questions the open hit asks, side by side. */
async function usesAsked(table: Table) {
  const open: Played = await table.played("read_battle_state", {});
  return (open.operation.result.envelope.frontier.holes ?? []).flatMap(
    (hole) => (Schema.is(UseSchema)(hole) ? [hole] : []),
  );
}

const daggerAttack = ({ label, summary }: { label: string; summary: string }) =>
  label === "Attack" &&
  summary ===
    "Take the Attack action with Dagger. Draw the carried Dagger and equip it in the main hand before the attack.";

describe.each(SURFACES)("the uses of a hit on the %s surface", (surface) => {
  it(
    "names Sneak Attack and Savage Attacker in their questions, and Shield turns the Ogre's hit",
    { timeout: 300_000 },
    async () => {
      let withoutSneakAttack = Number.NaN;
      await Table.open(surface, async (table) => {
        await startBattle(table);
        const before = hitPointsOf(
          await table.played("read_battle_state", {}),
          OGRE,
        );
        const declined = await table.act(daggerAttack, [
          attacks(OGRE, { allies: [WIZARD] }),
          hits,
          declines,
          rollsTwos,
        ]);
        withoutSneakAttack =
          Number(before) - Number(hitPointsOf(declined, OGRE));
        expect(withoutSneakAttack).toBe(5);
        await table.goesOn();
      });
      await Table.open(surface, async (table) => {
        await startBattle(table);
        const full = hitPointsOf(
          await table.played("read_battle_state", {}),
          OGRE,
        );
        if (typeof full !== "number") throw new Error("No Hit Points.");

        // The Wizard stands beside the Ogre, so the Dagger's hit can Sneak Attack.
        const answers: readonly Answer[] = [
          attacks(OGRE, { allies: [WIZARD] }),
          hits,
        ];
        await expect(table.act(daggerAttack, answers)).rejects.toThrow(
          "Nobody answers",
        );
        const uses = await usesAsked(table);
        expect(uses.map(({ label }) => label)).toEqual([
          "Use Sneak Attack with this hit's damage roll",
          "Use Savage Attacker with this hit's damage roll",
        ]);
        expect(new Set(uses.map(({ label }) => label)).size).toBe(uses.length);

        const decide = (holeId: string, value: string) => ({
          kind: "triggeredUseDecision",
          holeId,
          value,
        });
        // Fire is a choice of other uses, not of these.
        for (const { holeId } of uses) {
          const { json } = await table.tries(decide(holeId, "fire"));
          expect(JSON.stringify(json)).toContain(
            "A triggered use decision must choose one of the choices its hole offers.",
          );
          expect(await usesAsked(table)).toEqual(uses);
        }

        // A question the battle doesn't ask is refused with the open ones, named.
        const { json: stale } = await table.tries(
          decide("no-such-question", "use"),
        );
        expect(stale).toMatchObject({
          operation: {
            result: {
              details: {
                code: "BATTLE_FILL_HOLE_MISMATCH",
                currentFrontier: {
                  holes: uses.map(({ label }) =>
                    expect.objectContaining({ label }),
                  ),
                },
              },
            },
          },
        });

        const [sneakAttack] = uses;
        if (sneakAttack === undefined) throw new Error("No Sneak Attack.");
        // Sneak Attack is taken and Savage Attacker declined: the Dagger's 2,
        // Dexterity's 3 and two Sneak Attack dice of 2.
        const dealt = await table.settle(
          await table.answer(undefined, decide(sneakAttack.holeId, "use")),
          [declines, rollsTwos],
        );
        expect(full - Number(hitPointsOf(dealt, OGRE))).toBe(2 + 3 + 2 * 2);
        table.shows({
          unitId: "rogue_sneak_attack",
          place: "battle",
          withRecord: full - Number(hitPointsOf(dealt, OGRE)),
          withoutRecord: withoutSneakAttack,
        });
        await table.endTurn();

        // The Ogre's 14 hits the Wizard; with Shield it misses.
        const wizardFull = hitPointsOf(dealt, WIZARD);
        const hit = await table.act(
          ({ summary }) => summary.includes("with Greatclub"),
          [
            attacksFrom(WIZARD, 5),
            (hole) =>
              hole.kind === "attackRoll"
                ? {
                    value: {
                      total: 14,
                      d20TestRoll: { tag: "single", naturalD20: 8 },
                    },
                  }
                : undefined,
          ],
        );
        expect(offeredCommands(hit)).toContain("castTriggeredReactionSpell");
        const shielded = await table.react(
          hit,
          "castTriggeredReactionSpell",
          [],
        );
        expect(hitPointsOf(shielded, WIZARD)).toBe(wizardFull);
        await table.goesOn();
      });
    },
  );

  it(
    "Cunning Action leaves the Attack action available after Dash",
    { timeout: 300_000 },
    async () => {
      let withoutCunningAction: readonly string[] = [];
      for (const bonusAction of [false, true]) {
        await Table.open(surface, async (table) => {
          await startBattle(table, "species_human");
          const summary = bonusAction ? "Dash as a Bonus Action." : "Use Dash.";
          await table.act((act) => act.summary === summary, []);
          expect(await accepted(table, "read_battle_state", {})).toMatchObject({
            envelope: {
              checkpoint: {
                combatants: expect.arrayContaining([
                  expect.objectContaining({
                    combatantId: ROGUE,
                    movement: expect.objectContaining({
                      speedFeet: 30,
                      remainingFeet: 60,
                    }),
                  }),
                ]),
              },
            },
          });
          const offered = await table.acts();
          const carriedDaggerAttack =
            "Take the Attack action with Dagger. Draw the carried Dagger and equip it in the main hand before the attack.";
          const attacksLeft = offered
            .filter(
              (act) =>
                act.label === "Attack" && act.summary === carriedDaggerAttack,
            )
            .map((act) => act.summary);
          expect(attacksLeft).toEqual(bonusAction ? [carriedDaggerAttack] : []);
          expect(
            offered.some((act) => act.summary === "Dash as a Bonus Action."),
          ).toBe(!bonusAction);
          if (bonusAction) {
            table.shows({
              unitId: "rogue_cunning_action",
              place: "battle",
              withRecord: attacksLeft,
              withoutRecord: withoutCunningAction,
            });
          } else {
            withoutCunningAction = attacksLeft;
          }
          await table.goesOn();
        });
      }
    },
  );
});

playsGoOnRecord(import.meta.filename);
