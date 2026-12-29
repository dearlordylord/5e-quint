// The table makes a Fighter 11 and a Wizard 1 with the creation tools and
// starts a battle with a Skeleton.
import { describe, expect, it } from "vitest";
import { createsCharacter } from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  hits,
  misses,
  rolls,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { tenFeet } from "./damage-reaction-battle.test-support.ts";
import type { ActSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  FIGHTER,
  SURFACES,
  Table,
  hitPointsOf,
  offeredCommands,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const FIGHTER_TEN = "fighter-ten";
const WIZARD = "wizard";
const SKELETON = "skeleton";

/** A Human Soldier Champion with a Longsword, whose mastery it knows. */
const createsFighter = (table: Table, name: string, level: 10 | 11) =>
  createsCharacter(table, {
    name,
    classPath: [
      "class_fighter",
      ...Array<string>(level - 1).fill("class_fighter"),
    ],
    abilityScores: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 },
    options: [
      "background_soldier",
      "species_human",
      "two_and_one:str:con",
      "option_c",
      "weapon_longsword",
      "defense",
      "feat_ability_score_improvement",
      "ability_score:str:+2:max20",
    ],
    byQuestion: {
      "fighter_additional_fighting_style:c:class_feature_feat_choice": [
        "feat_archery",
      ],
      "ability_score_increase_choice:g:6": ["ability_score:con:+2:max20"],
      "ability_score_increase_choice:g:8": ["ability_score:con:+2:max20"],
    },
  });

/** A Human Soldier Wizard 1 who has prepared Shield, with Armor Class 11. */
const createsWizard = (table: Table) =>
  createsCharacter(table, {
    name: WIZARD,
    classPath: ["class_wizard"],
    abilityScores: { str: 8, dex: 13, con: 14, int: 15, wis: 12, cha: 10 },
    options: [
      "background_soldier",
      "species_human",
      "two_and_one:str:con",
      "option_b",
      "shield",
    ],
  });

/**
 * The Fighter 11's turn is first, then the Fighter 10's, the Wizard's and the
 * Skeleton's.
 */
async function startsBattle(table: Table): Promise<void> {
  const characters = [
    [FIGHTER, await createsFighter(table, FIGHTER, 11), 20],
    [FIGHTER_TEN, await createsFighter(table, FIGHTER_TEN, 10), 18],
    [WIZARD, await createsWizard(table), 15],
  ] as const;
  const { refused, text } = await table.call("start_battle", {
    battleId: "battle:fighter-two-extra-attacks",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      ...characters.map(([combatantId, characterId, initiative]) => ({
        kind: "characterSession",
        characterId,
        combatantId,
        initiative,
        ammunitionStocks: [],
      })),
      {
        kind: "statBlock",
        statBlockId: "stat_block_skeleton",
        combatantId: SKELETON,
        initiative: 10,
        ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
  if (refused) throw new Error(text);
}

/** The Champion's Heroic Warrior asks at the start of its turn. */
const declinesInspiration: Answer = (hole) =>
  hole.kind === "turnStartHeroicInspirationChoice"
    ? { value: "decline" }
    : undefined;

const replacesMastery =
  (choice: "push" | "sap" | "slow" | "decline"): Answer =>
  (hole) =>
    hole.label === "Tactical Master mastery replacement"
      ? { value: choice }
      : undefined;

/** Savage Attacker, from the Soldier background, is not taken. */
const declinesSavageAttacker: Answer = (hole) =>
  hole.kind === "triggeredUseDecision" &&
  hole.label === "Use Savage Attacker with this hit's damage roll"
    ? { value: "decline" }
    : undefined;

const usesSlow: Answer = (hole) =>
  hole.label === "Use Slow" ? { value: "use" } : undefined;

const walksTenFeet: Answer = (hole) =>
  hole.kind === "movement" ? { value: tenFeet("walk", []) } : undefined;

type Act = typeof ActSchema.Type;
const withLongsword = ({ summary }: Act) =>
  summary === "Take the Attack action with Longsword.";

async function attackSummaries(table: Table) {
  return (await table.acts())
    .filter(({ label }) => label === "Attack")
    .map(({ summary }) => summary);
}

const speedOf = (
  played: Awaited<ReturnType<Table["act"]>>,
  id: string,
): number | undefined =>
  played.operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId: combatant }) => combatant === id,
  )?.movement.speedFeet;

// classes.md (Fighter, Two Extra Attacks): "You can attack three times instead
// of once whenever you take the Attack action on your turn."
// classes.md (Fighter, Tactical Master): "When you attack with a weapon whose
// mastery property you can use, you can replace that property with the Push,
// Sap, or Slow property for that attack."
// classes.md (Fighter, Action Surge): "you can take one additional action,
// except the Magic action."
describe.each(SURFACES)(
  "a created Fighter 11's battle on the %s surface",
  (surface) => {
    it("attacks three times per Attack action, moving between them and through Shield, and three more with Action Surge", async () => {
      await Table.open(surface, async (table) => {
        await startsBattle(table);
        await table.act(
          ({ label }) => label === "Start Turn",
          [declinesInspiration],
        );
        const offered = (await table.acts()).find(withLongsword);
        let elevenAttacks = 1;
        const slowed = await table.act(withLongsword, [
          attacksFrom(SKELETON, 5),
          replacesMastery("slow"),
          hits,
          declinesSavageAttacker,
          rollsTwos,
          usesSlow,
        ]);
        expect(speedOf(slowed, SKELETON)).toBe(20);
        // The Action is spent: the attacks of the action are what is left of it.
        const labels = (await table.acts()).map(({ label }) => label);
        expect(labels).toContain("Attack");
        expect(labels).not.toContain("Dash");

        await table.act(({ label }) => label === "Move", [walksTenFeet]);
        elevenAttacks += 1;
        expect(await attackSummaries(table)).toContain(
          "Take the Attack action with Longsword.",
        );

        const hit = await table.act(withLongsword, [
          attacksFrom(WIZARD, 5),
          replacesMastery("sap"),
          // 14 hits Armor Class 11, and misses 16 with Shield.
          rolls(14),
        ]);
        expect(offeredCommands(hit)).toContain("castTriggeredReactionSpell");
        const shielded = await table.react(
          hit,
          "castTriggeredReactionSpell",
          [],
        );
        expect(reactionIsAvailable(shielded, WIZARD)).toBe(false);
        expect(hitPointsOf(shielded, WIZARD)).toBe(hitPointsOf(hit, WIZARD));

        await table.act(withLongsword, [
          attacksFrom(SKELETON, 5),
          replacesMastery("decline"),
          misses,
        ]);
        elevenAttacks += 1;
        // Three attacks, and no fourth.
        expect(await attackSummaries(table)).toEqual([]);
        if (surface === "regular") {
          const fourth = await table.call("resolve_battle_act", {
            subject: offered?.subject,
          });
          expect(fourth.text).toContain("BATTLE_ACT_NOT_AVAILABLE");
        }

        await table.act(({ label }) => label === "Action Surge", []);
        for (const mastery of ["push", "sap", "slow"] as const)
          await table.act(withLongsword, [
            attacksFrom(SKELETON, 5),
            replacesMastery(mastery),
            misses,
          ]);
        expect(await attackSummaries(table)).toEqual([]);
        // The Fighter 10's turn starts as this one ends, and it attacks until
        // its Attack action has none left.
        await table.act(
          ({ label }) => label === "End Turn",
          [declinesInspiration],
        );
        let tenAttacks = 0;
        while ((await table.acts()).some(withLongsword)) {
          await table.act(withLongsword, [
            attacksFrom(SKELETON, 5),
            replacesMastery("decline"),
            misses,
          ]);
          tenAttacks += 1;
        }
        expect([elevenAttacks, tenAttacks]).toEqual([3, 2]);
        table.shows({
          unitId: "fighter_two_extra_attacks",
          place: "battle",
          withRecord: { attacksPerAttackAction: elevenAttacks },
          withoutRecord: { attacksPerAttackAction: tenAttacks },
        });
        await table.goesOn();
      });
    });
  },
);

playsGoOnRecord(import.meta.filename);
