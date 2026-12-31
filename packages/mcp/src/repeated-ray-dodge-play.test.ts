import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { createsCharacter } from "./character-over-tools.test-support.ts";
import {
  castsAt,
  keepsConcentration,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import { lowersDamageOf, wards } from "./lowering-dice-play.test-support.ts";

const ROGUE = "rogue";
const WIZARD = "wizard";

const DodgeChoiceSchema = Schema.Struct({
  responderId: Schema.String,
  sightRequirement: Schema.Struct({
    targetId: Schema.String,
    sightFacts: Schema.String,
  }),
  modifier: Schema.Struct({
    kind: Schema.String,
    procedureRef: Schema.String,
  }),
});

const DodgeOfferSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({
          decisionHole: Schema.Struct({ holeId: Schema.String }),
          choices: Schema.Array(Schema.Struct({ choice: Schema.Unknown })),
          replaySubject: Schema.optionalKey(
            Schema.Record(Schema.String, Schema.Unknown),
          ),
        }),
      }),
    }),
  }),
});

describe.each(SURFACES)(
  "three rays through Dodge and Resistance on the %s surface",
  (surface) => {
    it("plays created characters from the offered cast to end_battle", async () => {
      await Table.open(surface, async (table) => {
        let targetCount = 0;
        let attackCount = 0;
        let damageCount = 0;
        let wardCount = 0;
        const concentrationDamage: number[] = [];
        const attackRoll: Answer = (hole) => {
          if (hole.kind !== "attackRoll") return undefined;
          const { attackBonus, rollMode } = Schema.decodeUnknownSync(
            Schema.Struct({
              attackBonus: Schema.Number,
              rollMode: Schema.optionalKey(Schema.String),
            }),
          )(hole);
          expect(rollMode ?? "normal").toBe("normal");
          attackCount++;
          const naturalD20 = attackCount === 3 ? 1 : 12;
          return {
            value: {
              total: naturalD20 + attackBonus,
              d20TestRoll: { tag: "single", naturalD20 },
            },
          };
        };
        const damageRoll: Answer = (hole) => {
          if (
            hole.kind !== "rolledDice" ||
            hole.spellDamageReduction !== undefined
          )
            return undefined;
          damageCount++;
          return { value: [{ results: [4, 5] }] };
        };
        const wardRoll = lowersDamageOf(ROGUE, [3]);
        const resistance: Answer = (hole) => {
          const fill = wardRoll(hole);
          if (fill !== undefined) wardCount++;
          return fill;
        };
        const concentration: Answer = (hole) => {
          if (hole.kind !== "concentrationSavingThrow") return undefined;
          const { damageAmount } = Schema.decodeUnknownSync(
            Schema.Struct({ damageAmount: Schema.Number }),
          )(hole);
          concentrationDamage.push(damageAmount);
          return keepsConcentration(hole);
        };
        const rogue = await createsCharacter(table, {
          name: ROGUE,
          classPath: [
            "class_rogue",
            "class_rogue",
            "class_rogue",
            "class_rogue",
            "class_rogue",
            "class_cleric",
          ],
          abilityScores: {
            str: 8,
            dex: 15,
            con: 13,
            int: 10,
            wis: 14,
            cha: 12,
          },
          options: ["background_soldier", "species_human", "resistance"],
        });
        const wizard = await createsCharacter(table, {
          name: WIZARD,
          classPath: ["class_wizard", "class_wizard", "class_wizard"],
          abilityScores: {
            str: 8,
            dex: 14,
            con: 13,
            int: 15,
            wis: 12,
            cha: 10,
          },
          options: [
            "background_sage",
            "species_human",
            "scorching_ray",
            "option_b",
          ],
          byQuestion: {
            "class_wizard:c:wizard_spellbook_choices": [
              "burning_hands",
              "chromatic_orb",
              "mage_armor",
              "magic_missile",
              "shield",
              "sleep",
              "detect_magic",
              "feather_fall",
              "ray_of_enfeeblement",
              "acid_arrow",
            ],
            "wizard_evocation_savant:c:wizard_spellbook_choices": [
              "scorching_ray",
              "shatter",
            ],
          },
        });
        const started = await table.played("start_battle", {
          battleId: "battle:repeated-ray-dodge-resistance",
          initiativeMode: "direct",
          companionAdmissions: [],
          initialCombatants: [
            {
              kind: "characterSession",
              characterId: rogue,
              combatantId: ROGUE,
              initiative: 20,
              ammunitionStocks: [],
            },
            {
              kind: "characterSession",
              characterId: wizard,
              combatantId: WIZARD,
              initiative: 10,
              ammunitionStocks: [],
            },
          ],
        });
        await table.act(casts("Resistance"), wards(ROGUE, "fire"));
        await table.endTurn();
        const choosesTarget = castsAt(ROGUE, () => [], { distanceFeet: 60 });
        await table.act(casts("Scorching Ray"), [
          (hole) => {
            const fill = choosesTarget(hole);
            if (fill !== undefined) targetCount++;
            return fill;
          },
          attackRoll,
        ]);
        const { json } = await table.call("read_battle_state", {});
        const { decisionHole, choices, replaySubject } =
          Schema.decodeUnknownSync(DodgeOfferSchema)(json).operation.result
            .envelope.frontier;
        const choice = choices
          .map(({ choice }) => choice)
          .find(Schema.is(DodgeChoiceSchema));
        const dodge = Schema.decodeUnknownSync(DodgeChoiceSchema)(choice);
        expect(dodge.responderId).toBe(ROGUE);
        expect(dodge.modifier.kind).toBe("attackDamageReduction");
        expect(dodge.sightRequirement).toMatchObject({
          targetId: WIZARD,
          sightFacts: "optional",
        });
        const fill = {
          kind: "interruptDecision",
          holeId: decisionHole.holeId,
          value: {
            kind: "resolve",
            responderId: dodge.responderId,
            choice: {
              kind: "reactionRollOrDamageReduction",
              procedureRef: dodge.modifier.procedureRef,
              modifierKind: dodge.modifier.kind,
              fills: [],
            },
          },
        };
        const reduced =
          surface === "chatgpt"
            ? await table.played("reduce_attack_damage", { fill })
            : await table.answer(replaySubject, fill);
        const finished = await table.settle(reduced, [
          attackRoll,
          damageRoll,
          resistance,
          concentration,
        ]);
        expect(targetCount).toBe(3);
        expect(attackCount).toBe(3);
        expect(damageCount).toBe(2);
        expect(wardCount).toBe(1);
        expect(concentrationDamage).toHaveLength(2);
        expect([1, 3]).toContain(concentrationDamage[0]);
        expect(concentrationDamage[1]).toBe(9);
        const damage =
          Number(hitPointsOf(started, ROGUE)) -
          Number(hitPointsOf(finished, ROGUE));
        expect(damage).toBe(
          concentrationDamage.reduce((sum, value) => sum + value, 0),
        );
        expect(reactionIsAvailable(finished, ROGUE)).toBe(false);
        await table.goesOn();
      });
    }, 300_000);
  },
);
