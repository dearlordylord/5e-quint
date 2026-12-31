import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { createsCharacter } from "./character-over-tools.test-support.ts";
import {
  castsAt,
  keepsConcentration,
  leapsToNobody,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import {
  RESISTANCE_DIE,
  rollsFor,
  wards,
} from "./lowering-dice-play.test-support.ts";

const ROGUE = "rogue";
const WIZARD = "wizard";

const ordinaryHit: Answer = (hole) => {
  if (hole.kind !== "attackRoll") return undefined;
  const { attackBonus, rollMode } = Schema.decodeUnknownSync(
    Schema.Struct({
      attackBonus: Schema.Number,
      rollMode: Schema.optionalKey(Schema.String),
    }),
  )(hole);
  expect(rollMode ?? "normal").toBe("normal");
  return {
    value: {
      total: 12 + attackBonus,
      d20TestRoll: { tag: "single", naturalD20: 12 },
    },
  };
};

const cold: Answer = (hole) =>
  hole.kind === "damageTypeChoice" ? { value: "cold" } : undefined;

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
  "an ordinary Orb through Dodge and Resistance on the %s surface",
  (surface) => {
    it("plays created characters from the offered cast to end_battle", async () => {
      await Table.open(surface, async (table) => {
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
          classPath: ["class_wizard"],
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
            "chromatic_orb",
            "option_b",
          ],
        });
        const started = await table.played("start_battle", {
          battleId: "battle:orb-dodge-resistance",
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
        await table.act(casts("Resistance"), wards(ROGUE, "cold"));
        await table.endTurn();
        await table.act(casts("Chromatic Orb"), [
          castsAt(ROGUE, () => [], { distanceFeet: 60 }),
          cold,
          ordinaryHit,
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
          rollsFor("Spell damage 1 (3d8-cold)", [4, 4, 5]),
          rollsFor(RESISTANCE_DIE, [3]),
          keepsConcentration,
          leapsToNobody,
        ]);
        const damage =
          Number(hitPointsOf(started, ROGUE)) -
          Number(hitPointsOf(finished, ROGUE));
        expect([3, 5]).toContain(damage);
        expect(reactionIsAvailable(finished, ROGUE)).toBe(false);
        await table.goesOn();
      });
    }, 300_000);
  },
);
