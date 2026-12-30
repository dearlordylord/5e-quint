// .references/srd-5.2.1/spells.md, "Resilient Sphere", played from the casting to
// the end of the battle, with a Wizard that the tools make.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { says } from "./cancelled-battle-action.test-support.ts";
import { createsCaster } from "./created-casters.test-support.ts";
import {
  attacksFrom,
  castsAt,
  castsAtWilling,
  failsSave,
  noting,
  rolls,
  sendsDartsAt,
  teleportsFarOff,
} from "./damage-reaction-answers.test-support.ts";
import {
  tenFeet,
  walksAwayFrom,
} from "./damage-reaction-battle.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  CASTER,
  type Json,
  OGRE,
  SECOND_OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import { castsSpell, refuses } from "./impossible-spell-battle.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const NOT_IN_RANGE = "target must be a creature within range";
const NONE_IN_RANGE =
  "Spell targets must be combatants within the selected spell's supported range.";
const NOTHING_PASSES =
  "Nothing passes the barrier around a creature to target or affect another.";
const NO_SUCH_ROLL =
  "takes one movement with the creature's Speed, which provokes no Opportunity Attacks";

type Match = Parameters<Table["act"]>[0];

const SPHERE = castsSpell("Resilient Sphere");
const ROLL = "Roll Enclosing Barrier";

const SoloTeleportHoleSchema = Schema.Struct({
  kind: Schema.Literal("accompaniedTeleportation"),
  actorId: Schema.String,
  sourceProcedureRef: Schema.String,
});

/** The current caster answers the offered destination, travelling alone. */
const teleportsAloneByDoor: Answer = (hole) => {
  if (hole.kind !== "accompaniedTeleportation") return undefined;
  const { actorId, sourceProcedureRef } = Schema.decodeUnknownSync(
    SoloTeleportHoleSchema,
  )(hole);
  return {
    value: {
      actorId,
      sourceProcedureRef,
      destinationId: "sphere-exit-destination",
      distanceFeet: 30,
      companion: null,
      arrival: "clear",
      magicSuppressionTransit: [],
    },
  };
};

/** The tools make a Wizard 9, who goes before the two Ogres. */
async function startsBattle(table: Table): Promise<void> {
  await createsCaster(table, "wizard9", {
    name: CASTER,
    alsoPrefers: [
      "resilient_sphere",
      "shield",
      "misty_step",
      "dispel_magic",
      "dimension_door",
      "hold_monster",
      "magic_missile",
    ],
  });
  await table.played("start_battle", {
    battleId: "battle:resilient-sphere",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId: `character:draft%3A${CASTER}`,
        combatantId: CASTER,
        initiative: 20,
        ammunitionStocks: [],
      },
      ...[OGRE, SECOND_OGRE].map((combatantId, index) => ({
        kind: "statBlock",
        statBlockId: "stat_block_ogre",
        combatantId,
        initiative: 10 - index,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      })),
    ],
  });
}

const plays =
  (surface: (typeof SURFACES)[number], play: (table: Table) => Promise<void>) =>
  () =>
    Table.openSaved(surface, async (table) => {
      await startsBattle(table);
      await play(table);
    });

const labels = async (table: Table) =>
  (await table.acts()).map(({ label }) => label);

const encloses = (table: Table, targetId: string) =>
  table.act(SPHERE, [castsAt(targetId), failsSave(targetId)]);

const TargetListHoleSchema = Schema.Struct({
  kind: Schema.Literal("spellTargetList"),
  spellTargetSpatialFactRequest: Schema.Struct({
    casterId: Schema.String,
    sourceProcedureRef: Schema.String,
  }),
});

/** Hold Monster's one target, within its 90 feet. */
const holds =
  (targetId: string): Answer =>
  (hole) => {
    if (!Schema.is(TargetListHoleSchema)(hole)) return undefined;
    const { casterId, sourceProcedureRef } = hole.spellTargetSpatialFactRequest;
    return {
      value: { targetIds: [targetId] },
      spatialFacts: [
        { kind: "spellTarget", casterId, targetId, sourceProcedureRef },
      ],
    };
  };

const MovementHoleSchema = Schema.Struct({
  kind: Schema.Literal("movement"),
  movementBudgetFeet: Schema.Number,
});

/** Rolls the sphere as far as the question lets it, and this much farther. */
const rollsAsFarAsItGoes =
  (fartherFeet = 0): Answer =>
  (hole) =>
    Schema.is(MovementHoleSchema)(hole)
      ? {
          value: {
            speedKind: "walk",
            path: [
              {
                distanceFeet: hole.movementBudgetFeet + fartherFeet,
                activity: "ordinary",
                difficultTerrain: "none",
                movesCloserThroughDirectionalArea: false,
                draggedGrappledTargetIds: [],
              },
            ],
            provokedOpportunityAttacks: [],
          },
        }
      : undefined;

const DispelHoleSchema = Schema.Struct({
  kind: Schema.Literal("ongoingSpellTargetChoice"),
  targetSpatialFactRequest: JsonSchema,
  choices: Schema.Array(JsonSchema),
});

/** Aims Dispel Magic at this, or at the one magical effect that it can reach. */
const dispels =
  (aim?: Json): Answer =>
  (hole) => {
    if (!Schema.is(DispelHoleSchema)(hole)) return undefined;
    const target =
      aim ?? hole.choices.find(({ kind }) => kind === "magicalEffect");
    return {
      value: target,
      spatialFacts: [{ ...hole.targetSpatialFactRequest, target }],
    };
  };

/** The check against DC 10 plus the sphere's spell level, above the slot's. */
const succeedsOnTheCheck: Answer = (hole) =>
  hole.kind === "spellcastingAbilityCheck" && hole.dc === 14
    ? {
        kind: "abilityCheck",
        value: { total: 14, d20TestRoll: { tag: "single", naturalD20: 10 } },
      }
    : undefined;

const CancellationSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      actionCancellation: Schema.Struct({
        tool: Schema.Literal("cancel_battle_action"),
        arguments: JsonSchema,
      }),
    }),
  }),
});

/** The table calls off the act whose question is open. */
async function callsOff(table: Table): Promise<void> {
  const { json } = await table.call("read_battle_state", {});
  const { tool, arguments: args } =
    Schema.decodeUnknownSync(CancellationSchema)(json).operation.result
      .actionCancellation;
  const { refused, text } = await table.call(tool, args);
  expect(refused, text).toBe(false);
}

/** Each of these answers to the act's question is refused, and it stays open. */
async function refusesEach(
  table: Table,
  act: Match,
  holeKind: string,
  wrong: readonly (readonly [Answer, string])[],
) {
  const [[firstAnswer, firstReason] = [], ...others] = wrong;
  if (firstAnswer === undefined || firstReason === undefined)
    throw new Error("Expected a wrong answer.");
  let open = await refuses(
    table,
    table.act(act, [firstAnswer]),
    firstReason,
    holeKind,
  );
  for (const [answer, reason] of others)
    open = await refuses(table, table.settle(open, [answer]), reason, holeKind);
  return open;
}

describe.each(SURFACES)(
  "Resilient Sphere played on the %s surface",
  (surface) => {
    it(
      "keeps an Ogre from the fight, in which its caster Shields against another",
      plays(surface, async (table) => {
        const asked: Json[] = [];
        await table.act(SPHERE, [
          noting(asked),
          castsAt(OGRE),
          failsSave(OGRE),
        ]);
        expect(asked.map(({ kind }) => kind)).toEqual([
          "targetChoice",
          "savingThrowOutcome",
        ]);
        await table.endTurn();

        // The enclosed Ogre reaches nobody, and only rolls the sphere.
        const enclosed = await labels(table);
        expect(enclosed).not.toContain("Move");
        const rolled: Json[] = [];
        await table.act(casts(ROLL), [noting(rolled), rollsAsFarAsItGoes()]);
        // Half the Ogre's Speed of 40 feet.
        expect(rolled).toMatchObject([
          { kind: "movement", movementBudgetFeet: 20 },
        ]);
        expect(await labels(table)).not.toContain(ROLL);
        await table.endTurn();

        // The second Ogre can hit only the Wizard, whose Shield stops its 14.
        const choices: Json[] = [];
        const struck = await table.act(casts("with Greatclub"), [
          noting(choices),
          attacksFrom(CASTER, 5),
          rolls(14),
        ]);
        expect(choices[0]).toMatchObject({ choices: [CASTER] });
        const shielded = await table.react(
          struck,
          "castTriggeredReactionSpell",
          [],
        );
        expect(hitPointsOf(shielded, CASTER)).toBe(hitPointsOf(struck, CASTER));
        await table.endTurn();

        await table.act(casts("End Concentration"), []);
        await table.endTurn();
        const freed = await labels(table);
        expect(freed).toContain("Move");
        expect(freed).not.toContain(ROLL);
        await table.goesOn();
      }),
    );

    it.each([
      { whom: "itself", targetId: CASTER },
      { whom: "a willing creature", targetId: OGRE },
    ])("encloses $whom without a save", ({ targetId }) =>
      plays(surface, async (table) => {
        const asked: Json[] = [];
        await table.act(SPHERE, [noting(asked), castsAtWilling(targetId)]);
        expect(asked.map(({ kind }) => kind)).toEqual(["targetChoice"]);
        if (targetId === OGRE) await table.endTurn();
        const enclosed = await labels(table);
        expect(enclosed).not.toContain("Move");
        await table.goesOn();
      })(),
    );

    it.each(["Misty Step", "Dimension Door"] as const)(
      "lets its caster out with %s, which ends the spell",
      (spell) =>
        plays(surface, async (table) => {
          await table.act(SPHERE, [castsAt(CASTER)]);
          for (let turn = 0; turn < 3; turn++) await table.endTurn();
          expect(await labels(table)).not.toContain("Move");
          await table.act(castsSpell(spell), [
            spell === "Misty Step" ? teleportsFarOff : teleportsAloneByDoor,
          ]);
          const freed = await labels(table);
          expect(freed).toContain("Move");
          expect(freed).not.toContain("End Concentration");
          await table.goesOn();
        })(),
    );

    it(
      "leaves nothing around a target that succeeds on the save",
      plays(surface, async (table) => {
        await table.act(SPHERE, [
          castsAt(OGRE),
          says("savingThrowOutcome", {
            outcomes: [
              {
                targetId: OGRE,
                succeeded: true,
                d20TestRoll: { tag: "single", naturalD20: 19 },
              },
            ],
          }),
        ]);
        expect(await labels(table)).not.toContain("End Concentration");
        await table.endTurn();
        const free = await labels(table);
        expect(free).toContain("Move");
        expect(free).not.toContain(ROLL);
        await table.goesOn();
      }),
    );

    it(
      "ends when Dispel Magic from outside reaches the sphere",
      plays(surface, async (table) => {
        await encloses(table, OGRE);
        for (let turn = 0; turn < 3; turn++) await table.endTurn();
        const asked: Json[] = [];
        await table.act(castsSpell("Dispel Magic"), [
          noting(asked),
          dispels(),
          succeedsOnTheCheck,
        ]);
        // The creature in it is out of reach.
        expect(asked[0]?.choices).not.toContainEqual({
          kind: "combatant",
          combatantId: OGRE,
        });
        expect(await labels(table)).not.toContain("End Concentration");
        await table.endTurn();
        expect(await labels(table)).toContain("Move");
        await table.goesOn();
      }),
    );

    // rules-glossary.md:455: "You lose Concentration on an effect the moment you
    // start casting a spell that requires Concentration". So the sphere is gone
    // when the Wizard picks whom the next spell holds.
    it.each([
      { whom: "the Ogre", enclosedId: OGRE },
      { whom: "the Wizard", enclosedId: CASTER },
    ])(
      "around $whom, is gone when its caster holds the Ogre",
      ({ enclosedId }) =>
        plays(surface, async (table) => {
          await table.act(SPHERE, [castsAtWilling(enclosedId)]);
          for (let turn = 0; turn < 3; turn++) await table.endTurn();

          // Magic Missile ends nothing, so the sphere still stops it.
          const missiles: Json[] = [];
          await refuses(
            table,
            table.act(castsSpell("Magic Missile"), [
              noting(missiles),
              sendsDartsAt(OGRE),
            ]),
            NOTHING_PASSES,
            "spellTargetAllocation",
          );
          expect(missiles[0]?.choices).not.toContain(OGRE);
          await callsOff(table);

          const asked: Json[] = [];
          await table.act(castsSpell("Hold Monster"), [
            noting(asked),
            holds(OGRE),
            failsSave(OGRE),
          ]);
          expect(asked).toMatchObject([
            { kind: "spellTargetList", choices: [CASTER, OGRE, SECOND_OGRE] },
            { kind: "savingThrowOutcome" },
          ]);
          await table.endTurn();
          // The Ogre is out of the sphere, and paralyzed.
          const held = await labels(table);
          expect(held).not.toContain(ROLL);
          expect(held).not.toContain("Move");
          await table.act(casts("End Turn"), [failsSave(OGRE)]);
          await table.goesOn();
        })(),
    );

    it(
      "stands while its caster is asked about the next spell, and after that is called off",
      plays(surface, async (table) => {
        await encloses(table, OGRE);
        for (let turn = 0; turn < 3; turn++) await table.endTurn();
        const before = await labels(table);
        expect(before).toContain("End Concentration");
        await refusesEach(
          table,
          castsSpell("Hold Monster"),
          "spellTargetList",
          [[holds("nobody"), NONE_IN_RANGE]],
        );
        await callsOff(table);
        expect(await labels(table)).toEqual(before);
        await table.endTurn();
        const enclosed = await labels(table);
        expect(enclosed).toContain(ROLL);
        expect(enclosed).not.toContain("Move");
        await table.goesOn();
      }),
    );

    it(
      "refuses each wrong answer, and what they were about can be called off",
      plays(surface, async (table) => {
        const before = await labels(table);
        await refusesEach(table, SPHERE, "targetChoice", [
          // The table doesn't say that the Ogre is in range and seen.
          [says("targetChoice", OGRE), NOT_IN_RANGE],
          [
            castsAt(OGRE, undefined, { cover: "total" }),
            "Total Cover prevents directly targeting this spell target.",
          ],
          [castsAt("nobody"), NOT_IN_RANGE],
        ]);
        // The turn and the battle wait for the answer.
        for (const tool of ["end_turn", "end_battle"])
          expect(
            (
              await table.call(
                tool,
                tool === "end_turn" ? { actorId: CASTER } : {},
              )
            ).refused,
          ).toBe(true);
        await callsOff(table);
        expect(await labels(table)).toEqual(before);

        const open = await refuses(
          table,
          table.act(SPHERE, [castsAt(OGRE), failsSave(CASTER)]),
          "outcomes must match the selected targets",
          "savingThrowOutcome",
        );
        const stillOpen = await refuses(
          table,
          table.settle(open, [says("savingThrowOutcome", { outcomes: [] })]),
          "at least one target Saving Throw outcome",
          "savingThrowOutcome",
        );
        // The Ogre's save has begun, so the cast can't be called off any more.
        await table.settle(stillOpen, [failsSave(OGRE)]);
        await table.endTurn();

        const beforeRoll = await labels(table);
        await refusesEach(table, casts(ROLL), "movement", [
          [rollsAsFarAsItGoes(5), "exceeds the combatant's remaining Movement"],
          [says("movement", tenFeet("fly", [])), NO_SUCH_ROLL],
          [walksAwayFrom(CASTER), NO_SUCH_ROLL],
        ]);
        await callsOff(table);
        expect(await labels(table)).toEqual(beforeRoll);

        await refusesEach(table, casts("with Greatclub"), "targetChoice", [
          [attacksFrom(CASTER, 5), NOTHING_PASSES],
        ]);
        await callsOff(table);
        for (let turn = 0; turn < 2; turn++) await table.endTurn();

        await refusesEach(
          table,
          castsSpell("Dispel Magic"),
          "ongoingSpellTargetChoice",
          [[dispels({ kind: "combatant", combatantId: OGRE }), NOTHING_PASSES]],
        );
        await callsOff(table);
        await table.goesOn();
      }),
    );
  },
);

playsGoOnRecord(import.meta.filename);
