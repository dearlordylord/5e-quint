// A spell's question names every fact without which its answer is refused. The
// table here answers only what a question asks, and a wrong answer is told what
// is missing.
import { combatantId } from "@dnd/battle-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  characterSheet,
  legalFighterBuild,
  levelFiveWizardBuild,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  casterAndOgre,
  clericWithWardingBond,
  ogreAndTwoSorcerers,
  PALADIN,
  paladinSorcererAndOgre,
  says,
  SECOND_CASTER,
  seesTheCasting,
} from "./cancelled-battle-action.test-support.ts";
import {
  attacksFrom,
  castsAt,
  castsAtDoor,
  declines,
  inTurn,
  noting,
  rolls,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { battleOf, ogre } from "./damage-reaction-battle.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import { PreparedAnswers } from "./damage-reaction-prepared-answers.test-support.ts";
import { lightsUp } from "./heated-object-answers.test-support.ts";
import {
  type Answer,
  CASTER,
  FIGHTER,
  type Json,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";

/** A Wizard 5 with this spell on its turn, a Fighter 5 and an Ogre. */
const wizardWith = (...spells: readonly string[]) =>
  battleOf({
    battleIdText: "battle:spell-target-facts",
    characters: [
      {
        id: CASTER,
        initiative: 20,
        build: levelFiveWizardBuild({ preparedSpells: spells.map(unitId) }),
      },
      { id: FIGHTER, initiative: 10, build: legalFighterBuild(5) },
    ].map(({ id, ...character }) =>
      characterSheet({
        characterIdText: `character:${id}`,
        combatantId: combatantId(id),
        unitLibrary,
        ...character,
      }),
    ),
    monsters: [ogre(OGRE, 5)],
  });

/** Takes the act and leaves its question open, which it returns. */
async function questionOf(
  table: Table,
  spell: string,
  index = 0,
): Promise<Json> {
  const questions: Json[] = [];
  await expect(table.act(casts(spell), [noting(questions)])).rejects.toThrow(
    "Nobody answers",
  );
  const question = questions[index];
  if (question === undefined) throw new Error(`${spell} asks nothing.`);
  return question;
}

/** What the tools say to an answer that leaves facts out. */
async function refusalOf(table: Table, hole: Json, fill: Json) {
  const { text } = await table.tries({
    kind: hole.kind,
    holeId: hole.holeId,
    ...fill,
  });
  return text;
}

/** The answer without the facts of this kind. */
const without =
  (kind: string, answer: Answer) =>
  (hole: Json): Json => {
    const fill = answer(hole);
    if (!Array.isArray(fill?.spatialFacts)) throw new Error("No facts.");
    return {
      ...fill,
      spatialFacts: fill.spatialFacts.filter(
        (fact: Json) => fact.kind !== kind,
      ),
    };
  };

type Offered = Parameters<Table["react"]>[0];
/** The Reaction spell on offer, and what it asks before it is cast. */
const reactionSpellIn = (offered: Offered) =>
  offered.operation.result.envelope.frontier.choices?.find(
    ({ choice }) => choice?.subject?.command === "castTriggeredReactionSpell",
  )?.choice;

function castQuestionIn(offered: Offered): Json {
  const question = reactionSpellIn(offered)?.initialHoles?.find(
    ({ kind }) => kind === "targetSpatialFacts",
  );
  if (question === undefined) throw new Error("Nobody asks who sees the cast.");
  return question;
}

/** The hit creature casts Shield, and the table says who could react to that. */
async function castsShield(table: Table, offered: Offered, answer: Json) {
  const { decisionHole, replaySubject } =
    offered.operation.result.envelope.frontier;
  const fill = {
    kind: "interruptDecision",
    holeId: decisionHole?.holeId,
    value: {
      kind: "resolve",
      responderId: SECOND_CASTER,
      choice: {
        kind: "castTriggeredReactionSpell",
        procedureRef: reactionSpellIn(offered)?.subject?.procedureRef,
        fills: [answer],
      },
    },
  };
  return table.answer(replaySubject, fill);
}

const AsksWillSchema = Schema.Struct({
  spellTargetSpatialFactRequest: Schema.Struct({
    casterId: Schema.String,
    sourceProcedureRef: Schema.String,
    asksWhetherTargetIsWilling: Schema.Literal(true),
  }),
});
/** Casts at a creature that wants the spell, which the table says if it is asked. */
const willingIfAsked =
  (targetId: string): Answer =>
  (hole) =>
    castsAt(targetId, () => {
      if (!Schema.is(AsksWillSchema)(hole)) return [];
      const { casterId, sourceProcedureRef } =
        hole.spellTargetSpatialFactRequest;
      return [
        {
          kind: "spellTargetKnownWilling",
          casterId,
          targetId,
          sourceProcedureRef,
        },
      ];
    })(hole);

const IgnitionSchema = Schema.Struct({
  spellObjectTargetSpatialFactRequest: Schema.Struct({
    casterId: Schema.String,
    sourceProcedureRef: Schema.String,
    requiresObjectIgnition: Schema.Literal(true),
  }),
});
/** The door is of dry wood, which the table says when it is asked. */
const burnsIfAsked =
  (answer: Answer): Answer =>
  (hole) => {
    const fill = answer(hole);
    if (fill === undefined || !Schema.is(IgnitionSchema)(hole)) return fill;
    const { casterId, sourceProcedureRef } =
      hole.spellObjectTargetSpatialFactRequest;
    return {
      ...fill,
      spatialFacts: [
        ...Schema.decodeUnknownSync(Schema.Array(Schema.Unknown))(
          fill.spatialFacts,
        ),
        {
          kind: "spellObjectIgnition",
          casterId,
          sourceProcedureRef,
          objectId: fill.value,
          disposition: { kind: "flammableUnattended" },
        },
      ],
    };
  };

const BondSchema = Schema.Struct({
  linkedEffectFactRequests: Schema.Tuple([
    JsonSchema,
    Schema.StructWithRest(Schema.Struct({ maxDistanceFeet: Schema.Number }), [
      JsonSchema,
    ]),
  ]),
});
/** The two wear the rings and stand side by side. */
const bonds =
  (targetId: string): Answer =>
  (hole) =>
    castsAt(targetId, () => {
      const [worn, { maxDistanceFeet: _limit, ...apart }] =
        Schema.decodeUnknownSync(BondSchema)(hole).linkedEffectFactRequests;
      return [
        { ...worn, targetId },
        { ...apart, targetId, distanceFeet: 5 },
      ];
    })(hole);

describe.each(SURFACES)(
  "the facts of a spell's target on the %s surface",
  (surface) => {
    // .references/srd-5.2.1/spells.md:3081 (Haste): "Choose a willing creature
    // that you can see within range."
    it("asks whether the target of Haste is willing", async () => {
      await Table.play(surface, wizardWith("haste"), async (table) => {
        const question = await questionOf(table, "Haste");
        const hastes = castsAt(FIGHTER);
        expect(
          await refusalOf(
            table,
            question,
            without("spellTargetKnownWilling", hastes)(question),
          ),
        ).toContain("spellTargetKnownWilling");
        const cast = await table.settle(
          await table.played("read_battle_state", {}),
          [hastes],
        );
        expect(cast.operation.result.result?.tag).toBe("resolved");
        await table.goesOn();
      });
    });

    // .references/srd-5.2.1/spells.md:5877 and 5880 (Warding Bond): "a pair of
    // platinum rings worth 50+ GP each, which you and the target must wear";
    // "You touch another creature that is willing".
    it("asks about the rings and the distance of Warding Bond", async () => {
      await Table.play(surface, clericWithWardingBond(), async (table) => {
        const question = await questionOf(table, "Warding Bond");
        for (const kind of [
          "linkedEffectPairedWornComponents",
          "linkedEffectCreaturesDistance",
        ])
          expect(
            await refusalOf(
              table,
              question,
              without(kind, bonds(SECOND_CASTER))(question),
            ),
          ).toMatch(/platinum rings|linkedEffect/u);
        const cast = await table.settle(
          await table.played("read_battle_state", {}),
          [bonds(SECOND_CASTER)],
        );
        expect(cast.operation.result.result?.tag).toBe("resolved");
        await table.goesOn();
      });
    });

    // .references/srd-5.2.1/spells.md, "Enlarge/Reduce": "If the target is an
    // unwilling creature, it can make a Constitution saving throw."
    it("asks whether the target of Enlarge/Reduce is willing", async () => {
      const battle = wizardWith("enlarge_reduce");
      await Table.play(surface, battle, async (table) => {
        const questions: Json[] = [];
        const cast = await table.act(casts("Enlarge/Reduce"), [
          noting(questions),
          willingIfAsked(FIGHTER),
        ]);
        expect(questions.map(({ kind }) => kind)).toEqual(["targetChoice"]);
        expect(cast.operation.result.result?.tag).toBe("resolved");
        await table.goesOn();
      });
    });

    // .references/srd-5.2.1/spells.md:3503 (Light): "You touch one Large or
    // smaller object that isn't being worn or carried by someone else."
    it("asks what Light is cast on", async () => {
      const battle = casterAndOgre("class_sorcerer");
      await Table.play(surface, battle, async (table) => {
        const question = await questionOf(table, "Light");
        expect(question).toMatchObject({
          targetSpatialFactRequest: {
            kind: "spellObjectLightTarget",
            maxSize: "large",
          },
        });
        const carried = lightsUp("club", {
          kind: "someoneElse",
          relation: "carried",
        })(question);
        expect(await refusalOf(table, question, carried ?? {})).toContain(
          "object targeting requirements",
        );
        const cast = await table.settle(
          await table.played("read_battle_state", {}),
          [lightsUp("stone")],
        );
        expect(cast.operation.result.result?.tag).toBe("resolved");
        await table.goesOn();
      });
    });

    // .references/srd-5.2.1/spells.md:2455 (Fire Bolt): "A flammable object hit by
    // this spell starts burning if it isn't being worn or carried."
    it("asks whether the object of Fire Bolt can burn", async () => {
      const battle = casterAndOgre("class_sorcerer");
      await Table.play(surface, battle, async (table) => {
        const question = await questionOf(table, "Fire Bolt", 1);
        expect(
          await refusalOf(table, question, castsAtDoor()(question) ?? {}),
        ).toContain("gnition");
        const cast = await table.settle(
          await table.played("read_battle_state", {}),
          [burnsIfAsked(castsAtDoor()), rolls(20), rollsSpellDamage(3, 3)],
        );
        expect(cast.operation.result.result?.tag).toBe("resolved");
        await table.goesOn();
      });
    });

    // .references/srd-5.2.1/spells.md:1492 (Counterspell): "Reaction, which you
    // take when you see a creature within 60 feet of yourself casting a spell".
    // ChatGPT takes Shield without this question (#1277).
    it.skipIf(surface === "chatgpt").each([
      ["near enough, and counters Shield", true, 20],
      ["too far away, and Shield turns the blow", false, 0],
    ])(
      "asks who could react to a cast: somebody %s",
      async (_where, near, loses) => {
        await Table.play(surface, ogreAndTwoSorcerers(), async (table) => {
          const hit = await table.act(
            ({ summary }) => summary.includes("Greatclub"),
            [attacksFrom(SECOND_CASTER, 5), rolls(16)],
          );
          const question = castQuestionIn(hit);
          expect(question).toMatchObject({
            spellCastReactionRequests: [
              {
                reactorId: CASTER,
                casterId: SECOND_CASTER,
                rangeFeet: 60,
                requiresVisibleCaster: true,
              },
            ],
          });
          const shielded = await castsShield(
            table,
            hit,
            new PreparedAnswers([
              near ? seesTheCasting : () => ({ spatialFacts: [] }),
            ]).to([question]),
          );
          const over = near
            ? await table.react(shielded, "castTriggeredReactionSpell", [
                says("savingThrowOutcome", {
                  outcomes: [
                    {
                      targetId: SECOND_CASTER,
                      succeeded: false,
                      d20TestRoll: { tag: "single", naturalD20: 2 },
                    },
                  ],
                }),
                says("rolledDice", [{ results: [8, 8] }]),
              ])
            : shielded;
          expect(
            Number(hitPointsOf(hit, SECOND_CASTER)) -
              Number(hitPointsOf(over, SECOND_CASTER)),
          ).toBe(loses);
          await table.goesOn();
        });
      },
    );

    // The spell that a hit casts asks on both surfaces.
    it.each([
      ["near enough, and counters Divine Smite", true, 6],
      ["too far away, and Divine Smite adds 2d8", false, 10],
    ])(
      "asks who could react to a cast: somebody %s",
      async (_where, near, loses) => {
        await Table.play(surface, paladinSorcererAndOgre(), async (table) => {
          const questions: Json[] = [];
          const before = await table.played("read_battle_state", {});
          const takesSmite: Answer = (hole) =>
            hole.kind === "triggeredUseDecision" ? { value: "use" } : undefined;
          const smites = await table.act(
            ({ summary }) => summary === "Take the Attack action with Dagger.",
            [
              noting(questions),
              attacksFrom(OGRE, 5),
              rolls(25),
              // The Paladin's Savage Attacker is asked first.
              inTurn(declines, takesSmite),
              ...(near
                ? [seesTheCasting]
                : [
                    (hole: Json) =>
                      seesTheCasting(hole) && { spatialFacts: [] },
                    rollsTwos,
                  ]),
              declines,
            ],
          );
          expect(questions).toContainEqual(
            expect.objectContaining({
              spellCastReactionRequests: [
                expect.objectContaining({
                  reactorId: SECOND_CASTER,
                  casterId: PALADIN,
                  rangeFeet: 60,
                  requiresVisibleCaster: true,
                }),
              ],
            }),
          );
          const over = near
            ? await table.react(smites, "castTriggeredReactionSpell", [
                says("savingThrowOutcome", {
                  outcomes: [
                    {
                      targetId: PALADIN,
                      succeeded: false,
                      d20TestRoll: { tag: "single", naturalD20: 2 },
                    },
                  ],
                }),
                rollsTwos,
              ])
            : smites;
          expect(
            Number(hitPointsOf(before, OGRE)) - Number(hitPointsOf(over, OGRE)),
          ).toBe(loses);
          await table.goesOn();
        });
      },
    );
  },
);
