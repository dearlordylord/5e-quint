import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  attacksFrom,
  declines,
  hits,
  noting,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  type Json,
  SURFACES,
  Table,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import { takesWith } from "./opportunity-attack-choice.test-support.ts";
import {
  MONK,
  dealsDamageFirst,
  druidMonkBattle,
  merges,
  walk,
} from "./wild-shape-monk.test-support.ts";

const SKELETON = "skeleton";
const wolfMonkBattle = () => druidMonkBattle(SKELETON, "stat_block_skeleton");

/** The last blow deals ordinary damage rather than knocking the target out. */
const dealsOrdinaryDamage: Answer = (hole) =>
  hole.kind === "attackDamageDisposition"
    ? { value: { kind: "ordinaryDamage" } }
    : undefined;

const strikes =
  (damageType: "bludgeoning" | "force") =>
  ({ summary }: { readonly summary: string }) =>
    summary === `Take the Attack action with Unarmed Strike (${damageType}).`;

const AttackSelectionSchema = Schema.Struct({
  attack: Schema.Struct({ selection: JsonSchema }),
});

/** The selection of the first attack target question among `questions`. */
function attackSelection(questions: readonly Json[]): Json {
  const question = questions.find(({ kind }) => kind === "targetChoice");
  return Schema.decodeUnknownSync(AttackSelectionSchema)(question).attack
    .selection;
}

const hpOf = (played: Awaited<ReturnType<Table["played"]>>, id: string) =>
  played.operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId: candidate }) => candidate === id,
  )?.hp;

// .references/srd-5.2.1/classes.md:3580 (Wild Shape): "You also retain ...
// class features; languages; and feats." classes.md:5204 (Empowered Strikes):
// "Whenever you deal damage with your Unarmed Strike, it can deal your choice
// of Force damage or its normal damage type."
describe.each(SURFACES)(
  "Empowered Strikes in Wolf form on the %s surface",
  (surface) => {
    it("strikes with Force, refuses a target out of reach, takes an Opportunity Attack and ends the battle", async () => {
      await Table.play(surface, wolfMonkBattle(), async (table) => {
        const shaped = await table.act(
          ({ label }) => label === "Wild Shape: Wolf",
          [merges],
        );
        expect(hpOf(shaped, SKELETON)).toBe(13);
        const strikesOffered = (await table.acts())
          .map(({ summary }) => summary)
          .filter((summary) => summary.includes("with Unarmed Strike ("));
        expect(strikesOffered).toEqual([
          "Take the Attack action with Unarmed Strike (bludgeoning).",
          "Take the Attack action with Unarmed Strike (force).",
        ]);

        // The Martial Arts die is asked for before Stunning Strike is offered.
        const hit = [hits, dealsDamageFirst, rollsTwos, declines];
        const strike = [attacksFrom(SKELETON, 5), ...hit];
        await expect(
          table.act(strikes("force"), [attacksFrom(SKELETON, 10)]),
        ).rejects.toThrow(
          "Attack target is outside the selected attack's supported target constraint.",
        );
        const stillOpen = await table.played("read_battle_state", {});
        expect(stillOpen.operation.result.envelope.frontier.kind).toBe("holes");
        expect(hpOf(stillOpen, SKELETON)).toBe(13);
        const questions: Json[] = [];
        const struck = await table.settle(stillOpen, [
          noting(questions),
          ...strike,
        ]);
        expect(attackSelection(questions)).toMatchObject({
          attackDamageType: "force",
        });
        // The Martial Arts die, a d8 rolled as 2, + the Wolf's Strength
        // modifier, 2 (a tie with its Dexterity), deals 4.
        expect(hpOf(struck, SKELETON)).toBe(9);
        expect(hpOf(await table.act(strikes("force"), strike), SKELETON)).toBe(
          5,
        );
        await table.endTurn();

        const provoked = await table.act(
          ({ label }) => label === "Move",
          [walk([{ reactorId: MONK, distanceFeet: 5 }])],
        );
        expect(offeredCommands(provoked)).toContain("opportunityAttack");
        const answered = await takesWith(
          table,
          surface,
          "Unarmed Strike (force)",
          hit,
        );
        expect(hpOf(answered, SKELETON)).toBe(1);
        await table.endTurn();

        await table.act(({ label }) => label === "Move", [walk([])]);
        // A Skeleton has Vulnerability to Bludgeoning damage, and none to Force.
        const finished = await table.act(strikes("bludgeoning"), [
          attacksFrom(SKELETON, 5),
          hits,
          dealsDamageFirst,
          rollsTwos,
          dealsOrdinaryDamage,
        ]);
        expect(hpOf(finished, SKELETON)).toBe(0);
        // The battle hands the sheet back only once the Monk leaves the form.
        await table.act(({ label }) => label === "Wild Shape", []);
        await table.goesOn();
      });
    });
  },
);
