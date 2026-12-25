import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  choosesMetalObject,
  druidSorcererAndOgre,
  SECOND_CASTER,
  says,
} from "./cancelled-battle-action.test-support.ts";
import {
  attacksFrom,
  castsAt,
  failsSave,
  inTurn,
  misses,
  noting,
  rolls,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  CASTER,
  type Json,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import { castsSpell, refuses } from "./impossible-spell-battle.test-support.ts";

const ARMOR = "breastplate";
const INVALID = '"tag":"invalid"';

const choosesMetal = choosesMetalObject(ARMOR);

const ContactHoleSchema = Schema.Struct({
  objectContact: Schema.Struct({
    sourceCombatantId: Schema.String,
    sourceProcedureRef: Schema.String,
    objectId: Schema.String,
    rangeFeet: Schema.Number,
    requiresObjectWithinRange: Schema.Boolean,
    requestsHoldingOrWearing: Schema.optionalKey(Schema.Boolean),
  }),
});
type Relation = "holding" | "wearing" | "only touching";

/**
 * The Sorcerer touches the metal. The table says how, for this creature, only
 * where the question asks for it.
 */
const touches =
  (relation: Relation, relatedId: string = SECOND_CASTER): Answer =>
  (hole) => {
    if (hole.kind !== "objectContactTargets") return undefined;
    const {
      rangeFeet,
      requiresObjectWithinRange,
      requestsHoldingOrWearing,
      ...object
    } = Schema.decodeUnknownSync(ContactHoleSchema)(hole).objectContact;
    return {
      value: { targetIds: [SECOND_CASTER] },
      spatialFacts: [
        {
          kind: "spellObjectPhysicalContact",
          ...object,
          targetId: SECOND_CASTER,
        },
        ...(requiresObjectWithinRange
          ? [{ kind: "spellObjectWithinSpellRange", ...object, rangeFeet }]
          : []),
        ...(requestsHoldingOrWearing === true && relation !== "only touching"
          ? [
              {
                kind: "spellObjectHoldingOrWearing",
                ...object,
                targetId: relatedId,
                relation,
              },
            ]
          : []),
      ],
    };
  };

const dropOf = (targetId: string, canDrop: boolean): Answer =>
  says("objectDropResolution", {
    outcomes: [
      {
        targetId,
        capability: { kind: canDrop ? "canDrop" : "cannotDrop" },
        result: { kind: canDrop ? "dropped" : "notDropped" },
      },
    ],
  });
const drops = dropOf(SECOND_CASTER, true);
const cannotDrop = dropOf(SECOND_CASTER, false);

/** The Bonus Action of a later turn, which starts with who touches the object. */
const heatsAgain: Parameters<Table["act"]>[0] = ({
  initialHoles,
  readyCalls,
}) =>
  initialHoles?.[0]?.kind === "objectContactTargets" ||
  readyCalls?.[0]?.tool === "repeat_spell_contact_damage";

const kindsOf = (questions: readonly Json[]) =>
  questions.map(({ kind }) => kind);

/** The Sorcerer attacks the Druid. How it rolls is what its question says. */
async function rollModeOfFireBolt(table: Table) {
  const questions: Json[] = [];
  await table.act(castsSpell("Fire Bolt"), [
    noting(questions),
    castsAt(CASTER, undefined, { distanceFeet: 30 }),
    misses,
  ]);
  return questions.find(({ kind }) => kind === "attackRoll")?.rollMode;
}

/** The Ogre's club would hit the Sorcerer, who casts Shield. */
async function ogreMeetsShield(table: Table) {
  const offered = await table.act(casts("Greatclub"), [
    attacksFrom(SECOND_CASTER, 5),
    rolls(15),
  ]);
  expect(offeredCommands(offered)).toContain("castTriggeredReactionSpell");
  await table.react(offered, "castTriggeredReactionSpell", []);
}

// .references/srd-5.2.1/spells.md:3121 (Heat Metal): "If a creature is holding
// or wearing the object and takes the damage from it, the creature must succeed
// on a Constitution saving throw or drop the object if it can. If it doesn't
// drop the object, it has Disadvantage on attack rolls and ability checks until
// the start of your next turn."
describe.each(SURFACES)("Heat Metal on the %s surface", (surface) => {
  const play = (game: (table: Table) => Promise<void>) =>
    Table.play(surface, druidSorcererAndOgre(), async (table) => {
      table.failOnUnaskedAnswers();
      await game(table);
    });

  it.each([
    [
      "wears it",
      "wearing",
      ["savingThrowOutcome", "objectDropResolution"],
      "disadvantage",
    ],
    ["only touches it", "only touching", [], undefined],
  ] as const)(
    "asks a creature that %s for what follows from that, at the cast and on a later turn",
    async (_how, relation, asked, rollMode) => {
      await play(async (table) => {
        const heats = async (
          match: Parameters<Table["act"]>[0],
          ...choosesObject: readonly Answer[]
        ) => {
          const questions: Json[] = [];
          const heated = await table.act(match, [
            noting(questions),
            ...choosesObject,
            touches(relation),
            rollsSpellDamage(4, 4),
            ...(relation === "wearing"
              ? [failsSave(SECOND_CASTER), cannotDrop]
              : []),
          ]);
          expect(heated.operation.result.result?.tag).toBe("resolved");
          expect(kindsOf(questions)).toEqual([
            ...choosesObject.map(() => "objectTargetChoice"),
            "objectContactTargets",
            "rolledDice",
            ...asked,
          ]);
          return hitPointsOf(heated, SECOND_CASTER);
        };

        const afterCast = await heats(castsSpell("Heat Metal"), choosesMetal);
        await table.endTurn();
        expect(await rollModeOfFireBolt(table)).toBe(rollMode);
        await table.endTurn();
        await ogreMeetsShield(table);
        await table.endTurn();

        const afterRepeat = await heats(heatsAgain);
        expect(Number(afterCast) - Number(afterRepeat)).toBe(8);
        await table.endTurn();
        expect(await rollModeOfFireBolt(table)).toBe(rollMode);
        await table.goesOn();
      });
    },
  );

  it("leaves a creature that drops the object without Disadvantage", async () => {
    await play(async (table) => {
      const questions: Json[] = [];
      await table.act(castsSpell("Heat Metal"), [
        noting(questions),
        choosesMetal,
        touches("holding"),
        rollsSpellDamage(4, 4),
        failsSave(SECOND_CASTER),
        drops,
      ]);
      expect(kindsOf(questions).slice(-2)).toEqual([
        "savingThrowOutcome",
        "objectDropResolution",
      ]);
      await table.endTurn();
      expect(await rollModeOfFireBolt(table)).toBeUndefined();
      await table.goesOn();
    });
  });

  it("refuses each wrong answer, and the battle goes on", async () => {
    await play(async (table) => {
      const wrongHolder = await refuses(
        table,
        table.act(castsSpell("Heat Metal"), [
          choosesMetal,
          inTurn(touches("holding", OGRE)),
        ]),
        INVALID,
        "objectContactTargets",
      );
      const wrongSave = await refuses(
        table,
        table.settle(wrongHolder, [
          touches("holding"),
          rollsSpellDamage(4, 4),
          inTurn(failsSave(OGRE)),
        ]),
        INVALID,
        "savingThrowOutcome",
      );
      const wrongDrop = await refuses(
        table,
        table.settle(wrongSave, [
          failsSave(SECOND_CASTER),
          inTurn(dropOf(OGRE, true)),
        ]),
        INVALID,
        "objectDropResolution",
      );
      await table.settle(wrongDrop, [drops]);
      await table.goesOn();
    });
  });

  it("can be cancelled after a wrong answer", async () => {
    await play(async (table) => {
      await refuses(
        table,
        table.act(castsSpell("Heat Metal"), [
          choosesMetal,
          touches("holding", OGRE),
        ]),
        INVALID,
        "objectContactTargets",
      );
      const { refused, text } = await table.call("cancel_battle_action", {
        expectedSelectionId: "battle-action-selection:1",
      });
      expect(refused, text).toBe(false);
      await table.goesOn();
    });
  });
});
