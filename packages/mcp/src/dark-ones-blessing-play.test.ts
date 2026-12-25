import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  casterWarlockAndRat,
  RAT,
  SECOND_CASTER,
  says,
} from "./cancelled-battle-action.test-support.ts";
import {
  attacksFrom,
  castsAt,
  declines,
  failsSave,
  hits,
  noting,
  rolls,
  rollsSpellDamage,
  rollsTwos,
  sendsDartsAt,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  CASTER,
  type Json,
  SURFACES,
  Table,
  casts,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import { castsSpell, refuses } from "./impossible-spell-battle.test-support.ts";

const DropHoleSchema = Schema.Struct({
  questions: Schema.NonEmptyArray(
    Schema.Struct({
      kind: Schema.Literal("enemyZeroHitPointTemporaryHitPoints"),
      questionId: Schema.String,
      beneficiaryId: Schema.Literal(SECOND_CASTER),
      targetId: Schema.Literal(RAT),
      targetWithinFeetOfBeneficiary: Schema.optionalKey(Schema.Number),
    }),
  ),
});
const dropQuestions = (hole: Json) =>
  Schema.decodeUnknownSync(DropHoleSchema)(hole).questions;

/** The Rat is the Warlock's enemy, this many feet from it. */
const ratIsFrom =
  (distanceFeet: number) =>
  (hole: Json): { readonly answers: readonly Json[] } | undefined =>
    hole.kind === "damageRelationshipDecisions"
      ? {
          answers: dropQuestions(hole).map(
            ({ questionId, targetWithinFeetOfBeneficiary: within }) => ({
              questionId,
              answer: within === undefined || distanceFeet <= within,
            }),
          ),
        }
      : undefined;

const answersTwice: Answer = (hole) => {
  const answered = ratIsFrom(5)(hole);
  return answered && { answers: [...answered.answers, ...answered.answers] };
};

const CheckpointSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              tempHp: Schema.Number,
            }),
          ),
        }),
      }),
    }),
  }),
});
const temporaryHitPointsOfWarlock = async (table: Table) =>
  Schema.decodeUnknownSync(CheckpointSchema)(
    (await table.call("read_battle_state", {})).json,
  ).operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId: id }) => id === SECOND_CASTER,
  )?.tempHp;

const heatsRat: readonly Answer[] = [
  (hole) =>
    hole.kind === "objectTargetChoice"
      ? {
          value: "collar",
          spatialFacts: [
            {
              kind: "spellManufacturedMetalObjectTarget",
              casterId: CASTER,
              objectId: "collar",
              sourceProcedureRef: hole.sourceProcedureRef,
              rangeFeet: 60,
              casterCanSeeObject: true,
            },
          ],
        }
      : undefined,
  (hole) => {
    if (hole.kind !== "objectContactTargets") return undefined;
    const { sourceCombatantId, sourceProcedureRef, objectId } =
      Schema.decodeUnknownSync(
        Schema.Struct({
          objectContact: Schema.Struct({
            sourceCombatantId: Schema.String,
            sourceProcedureRef: Schema.String,
            objectId: Schema.String,
          }),
        }),
      )(hole).objectContact;
    return {
      value: { targetIds: [RAT] },
      spatialFacts: [
        {
          kind: "spellObjectPhysicalContact",
          sourceCombatantId,
          sourceProcedureRef,
          objectId,
          targetId: RAT,
        },
      ],
    };
  },
  rollsSpellDamage(4, 4),
];

const firesAtRat: readonly Answer[] = [
  castsAt(RAT, undefined, { distanceFeet: 30 }),
  hits,
  rollsSpellDamage(4, 4),
];

const ratBurns = failsSave(RAT, {
  kind: "pointOriginSphereSaveDamageArea",
  originAnchor: { kind: "combatant", combatantId: RAT },
  affectedTargetIds: [RAT],
  objectIgnitionFacts: [],
});

/** What drops the Rat: the act, who takes it, and the answers it needs. */
const DROPS = [
  ["an attack roll", "class_sorcerer", "Fire Bolt", firesAtRat],
  [
    "a saving throw",
    "class_sorcerer",
    "Fireball",
    [ratBurns, rollsSpellDamage(2, 2, 2, 2, 2, 2, 2, 2)],
  ],
  [
    "damage without a roll to hit",
    "class_sorcerer",
    "Magic Missile",
    [sendsDartsAt(RAT), rollsSpellDamage(2, 2, 2)],
  ],
  ["a heated object", "class_druid", "Heat Metal", heatsRat],
] as const;

// .references/srd-5.2.1/classes.md:9747 (Dark One's Blessing): "When you reduce
// an enemy to 0 Hit Points, you gain Temporary Hit Points equal to your Charisma
// modifier plus your Warlock level (minimum of 1 Temporary Hit Point). You also
// gain this benefit if someone else reduces an enemy within 10 feet of you to 0
// Hit Points."
describe.each(SURFACES)("Dark One's Blessing on the %s surface", (surface) => {
  it.each([
    ["10 feet", 10, true],
    ["15 feet", 15, false],
  ] as const)(
    "when somebody else drops an enemy %s from the Warlock",
    async (_where, distanceFeet, isBlessed) => {
      const battle = casterWarlockAndRat("class_sorcerer");
      await Table.play(surface, battle, async (table) => {
        const questions: Json[] = [];
        const dropped = await table.act(castsSpell("Fire Bolt"), [
          noting(questions),
          ...firesAtRat,
          ratIsFrom(distanceFeet),
        ]);
        expect(dropped.operation.result.result?.tag).toBe("resolved");
        const drop = questions.find(
          ({ kind }) => kind === "damageRelationshipDecisions",
        );
        expect(dropQuestions(drop ?? {})).toMatchObject([
          { targetWithinFeetOfBeneficiary: 10 },
        ]);
        const gained = await temporaryHitPointsOfWarlock(table);
        if (isBlessed) expect(gained).toBeGreaterThan(5);
        else expect(gained).toBe(0);

        await table.endTurn();
        await table.endTurn();
        const offered = await table.act(casts("Greatclub"), [
          attacksFrom(CASTER, 5),
          rolls(15),
        ]);
        expect(offeredCommands(offered)).toContain(
          "castTriggeredReactionSpell",
        );
        await table.react(offered, "castTriggeredReactionSpell", []);
        expect(await temporaryHitPointsOfWarlock(table)).toBe(gained);
        await table.goesOn();
      });
    },
  );

  it.each(DROPS)(
    "when somebody else drops an enemy nearby with %s",
    async (_how, className, spell, answers) => {
      const battle = casterWarlockAndRat(className);
      await Table.play(surface, battle, async (table) => {
        await table.act(castsSpell(spell), [...answers, ratIsFrom(5)]);
        expect(await temporaryHitPointsOfWarlock(table)).toBeGreaterThan(5);
        await table.goesOn();
      });
    },
  );

  it("when somebody else drops an enemy nearby with a weapon attack", async () => {
    const battle = casterWarlockAndRat("class_druid");
    await Table.play(surface, battle, async (table) => {
      await table.act(
        ({ summary }) => summary.includes("with Dagger"),
        [
          attacksFrom(RAT, 5),
          hits,
          declines,
          rollsTwos,
          says("attackDamageDisposition", { kind: "ordinaryDamage" }),
          ratIsFrom(5),
        ],
      );
      expect(await temporaryHitPointsOfWarlock(table)).toBeGreaterThan(5);
      await table.goesOn();
    });
  });

  it("asks no distance when the Warlock drops the enemy", async () => {
    const battle = casterWarlockAndRat("class_sorcerer");
    await Table.play(surface, battle, async (table) => {
      await table.endTurn();
      const questions: Json[] = [];
      await table.act(castsSpell("Poison Spray"), [
        noting(questions),
        ...firesAtRat,
        ratIsFrom(30),
      ]);
      const drop = questions.find(
        ({ kind }) => kind === "damageRelationshipDecisions",
      );
      expect(dropQuestions(drop ?? {})[0]).not.toHaveProperty(
        "targetWithinFeetOfBeneficiary",
      );
      expect(await temporaryHitPointsOfWarlock(table)).toBeGreaterThan(5);
      await table.goesOn();
    });
  });

  it("refuses a question answered twice, and the battle goes on", async () => {
    const battle = casterWarlockAndRat("class_sorcerer");
    await Table.play(surface, battle, async (table) => {
      const open = await refuses(
        table,
        table.act(castsSpell("Fire Bolt"), [...firesAtRat, answersTwice]),
        '"tag":"invalid"',
        "damageRelationshipDecisions",
      );
      // The dice have fallen, so the attack can't be taken back.
      const { refused } = await table.call("cancel_battle_action", {
        expectedSelectionId: "battle-action-selection:1",
      });
      expect(refused).toBe(true);
      await table.settle(open, [ratIsFrom(15)]);
      expect(await temporaryHitPointsOfWarlock(table)).toBe(0);
      await table.goesOn();
    });
  });
});
