// Heroic Inspiration is one use, whichever roll of an attack it rerolls.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  attacksFrom,
  declines,
  noting,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { inspiredFighterAndMonk } from "./attack-sequence-battle.test-support.ts";
import {
  type Answer,
  FIGHTER,
  type Json,
  MONK,
  SURFACES,
  Table,
  spendableOf,
} from "./damage-reaction-table.test-support.ts";

type Reroll = "heroicInspirationRerolls" | "failedSavingThrowRerolls";
type Decision = "decline" | { readonly naturalD20: number };

const RerollOptionsSchema = Schema.NonEmptyArray(
  Schema.Struct({
    effectKind: Schema.String,
    procedureRef: Schema.optionalKey(Schema.String),
  }),
);

/** The rerolls that the question offers now, decided as `decisions` says. */
const decided = (
  hole: Json,
  decisions: Readonly<Record<Reroll, Decision>>,
  result: (naturalD20: number) => Json,
): readonly Json[] =>
  (["heroicInspirationRerolls", "failedSavingThrowRerolls"] as const).flatMap(
    (reroll) => {
      if (hole[reroll] === undefined) return [];
      const [{ effectKind, procedureRef }] = Schema.decodeUnknownSync(
        RerollOptionsSchema,
      )(hole[reroll]);
      const source =
        procedureRef === undefined
          ? { effectKind }
          : { effectKind, procedureRef };
      const decision = decisions[reroll];
      return [
        decision === "decline"
          ? { kind: "decline", ...source }
          : {
              kind: "reroll",
              ...source,
              replacement: {
                ...result(decision.naturalD20),
                d20TestRoll: { tag: "single", naturalD20: decision.naturalD20 },
              },
            },
      ];
    },
  );

/**
 * The Longsword's Sap lasts until the Fighter's next turn, and no battle ends
 * before that. The Champion, without Heroic Inspiration, is asked about it then.
 */
async function endsTheRound(table: Table): Promise<void> {
  await table.endTurn();
  await table.act(
    ({ label }) => label === "End Turn",
    [
      (hole) =>
        hole.kind === "turnStartHeroicInspirationChoice"
          ? { value: "decline" }
          : undefined,
    ],
  );
  await table.goesOn();
}

/** Hits with a natural 15, or first misses and rerolls into it. */
const hitsOn = (inspiration: Decision): Answer => {
  const natural = inspiration === "decline" ? 15 : 3;
  return (hole) => {
    if (hole.kind !== "attackRoll") return undefined;
    const rerolls = decided(
      hole,
      {
        heroicInspirationRerolls: inspiration,
        failedSavingThrowRerolls: "decline",
      },
      (naturalD20) => ({ total: naturalD20 + 10 }),
    );
    return {
      value: {
        total: natural + 10,
        d20TestRoll: { tag: "single", naturalD20: natural },
        ...(rerolls.length === 0 ? {} : { d20TestRerolls: rerolls }),
      },
    };
  };
};

/** The Fighter fails its save, and decides on each reroll once it is offered. */
const failsItsSave = (
  decisions: Readonly<Record<Reroll, Decision>>,
): Answer => {
  const taken: Json[] = [];
  return (hole) => {
    if (hole.kind !== "savingThrowOutcome") return undefined;
    taken.push(...decided(hole, decisions, () => ({ succeeded: false })));
    return {
      value: {
        outcomes: [
          {
            targetId: FIGHTER,
            succeeded: false,
            d20TestRoll: { tag: "single", naturalD20: 2 },
            ...(taken.length === 0 ? {} : { d20TestRerolls: [...taken] }),
          },
        ],
      },
    };
  };
};

const redirectsAtTheFighter: Answer = (hole) =>
  hole.kind === "targetChoice" && hole.attack === undefined
    ? {
        value: FIGHTER,
        spatialFacts: [
          {
            kind: "meleeRedirectTargetWithin5Feet",
            sourceId: MONK,
            targetId: FIGHTER,
          },
        ],
      }
    : undefined;

const redirects: Answer = (hole) =>
  hole.label === "Spend a Focus Point to redirect the reduced attack damage?"
    ? { value: "use" }
    : undefined;

const rollsRedirect: Answer = (hole) =>
  hole.label === "Attack damage reduction redirected damage"
    ? { value: [{ results: [2, 2] }] }
    : undefined;

const DiceSchema = Schema.Struct({
  dice: Schema.NonEmptyArray(
    Schema.Struct({ groupIndex: Schema.Number, dieIndex: Schema.Number }),
  ),
});

const keepsDamage: Answer = (hole) =>
  hole.kind === "heroicInspirationDamageDieDecision"
    ? { value: { kind: "keep" } }
    : undefined;

const rerollsDamage: Answer = (hole) => {
  if (hole.kind === "heroicInspirationDamageDieReplacement")
    return { value: 1 };
  if (hole.kind !== "heroicInspirationDamageDieDecision") return undefined;
  const [{ groupIndex, dieIndex }] =
    Schema.decodeUnknownSync(DiceSchema)(hole).dice;
  return { value: { kind: "reroll", position: { groupIndex, dieIndex } } };
};

const offersInspiration = (hole: Json): boolean =>
  hole.heroicInspirationRerolls !== undefined ||
  hole.kind === "heroicInspirationDamageDieDecision";

const isSave = ({ kind }: Json) => kind === "savingThrowOutcome";

// rules-glossary.md, Heroic Inspiration: "you can expend it to reroll any die
// immediately after rolling it".
describe.each(SURFACES)(
  "Heroic Inspiration in an attack that Deflect Attacks redirects, on the %s surface",
  (surface) => {
    /** The Fighter strikes the Monk, who sends the attack back at it. */
    const exchange = async (
      table: Table,
      answers: {
        readonly attack: Decision;
        /** Left out where no reroll of the damage may be offered. */
        readonly damage?: Answer;
        readonly save: Readonly<Record<Reroll, Decision>>;
      },
    ) => {
      const questions: Json[] = [];
      const struck = await table.act(
        ({ summary }) => summary.includes("with Longsword"),
        [
          noting(questions),
          attacksFrom(MONK, 5),
          hitsOn(answers.attack),
          declines,
        ],
      );
      const settled = await table.reduces(
        struck,
        "attackDamageReduction",
        MONK,
        [10],
        [
          noting(questions),
          redirects,
          redirectsAtTheFighter,
          failsItsSave(answers.save),
          rollsRedirect,
          ...(answers.damage === undefined ? [] : [answers.damage]),
          rollsTwos,
          declines,
        ],
      );
      return {
        questions,
        inspiration: spendableOf(settled, FIGHTER)?.heroicInspiration,
      };
    };

    it("isn't offered on the save after it rerolled a damage die", async () => {
      await Table.play(surface, inspiredFighterAndMonk(), async (table) => {
        const { questions, inspiration } = await exchange(table, {
          attack: "decline",
          damage: rerollsDamage,
          save: {
            heroicInspirationRerolls: { naturalD20: 4 },
            failedSavingThrowRerolls: { naturalD20: 5 },
          },
        });
        const saves = questions.filter(isSave);
        expect(saves.length).toBeGreaterThan(1);
        expect(saves.filter(offersInspiration)).toEqual([]);
        expect(inspiration).toEqual({ tag: "none" });
        await endsTheRound(table);
      });
    });

    it("rerolls the save once when the damage roll was kept", async () => {
      await Table.play(surface, inspiredFighterAndMonk(), async (table) => {
        const { questions, inspiration } = await exchange(table, {
          attack: "decline",
          damage: keepsDamage,
          save: {
            heroicInspirationRerolls: { naturalD20: 4 },
            failedSavingThrowRerolls: "decline",
          },
        });
        expect(questions.filter(isSave).filter(offersInspiration)).toHaveLength(
          1,
        );
        expect(inspiration).toEqual({ tag: "none" });
        await endsTheRound(table);
      });
    });

    it("isn't offered again after it rerolled the attack roll", async () => {
      await Table.play(surface, inspiredFighterAndMonk(), async (table) => {
        const { questions, inspiration } = await exchange(table, {
          attack: { naturalD20: 15 },
          save: {
            heroicInspirationRerolls: { naturalD20: 4 },
            failedSavingThrowRerolls: "decline",
          },
        });
        expect(questions.filter(offersInspiration)).toHaveLength(1);
        expect(inspiration).toEqual({ tag: "none" });
        await endsTheRound(table);
      });
    });
  },
);
