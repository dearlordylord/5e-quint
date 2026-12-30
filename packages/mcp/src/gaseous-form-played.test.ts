// .references/srd-5.2.1/spells.md, "Gaseous Form", played from the casting to
// the end of the battle, with a character that the tools make.
import { withoutInstances } from "./shown-question.test-support.ts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  type CharacterWishes,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  castsAt,
  hits,
  keepsConcentration,
  landsFor,
  losesConcentration,
  rolls,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { tenFeet } from "./damage-reaction-battle.test-support.ts";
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
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import { castsSpell, refuses } from "./impossible-spell-battle.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

/** A Sorcerer with spell slots of level 4. */
const SORCERER: CharacterWishes = {
  name: CASTER,
  classPath: [
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
  ],
  abilityScores: { str: 8, dex: 13, con: 14, int: 10, wis: 12, cha: 15 },
  options: [
    "background_soldier",
    "species_human",
    "option_b",
    "two_and_one:cha:con",
    "gaseous_form",
    "shield",
    "dispel_magic",
  ],
};

const ogre = (combatantId: string, initiative: number) => ({
  kind: "statBlock",
  statBlockId: "stat_block_ogre",
  combatantId,
  initiative,
  ammunitionStocks: [],
  admissionSource: { kind: "encounterParticipant" },
});

/** The tools make the Sorcerer, who goes before a friendly Ogre and its foe. */
async function startsBattle(table: Table): Promise<void> {
  const characterId = await createsCharacter(table, SORCERER);
  await table.played("start_battle", {
    battleId: "battle:gaseous-form",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId,
        combatantId: CASTER,
        initiative: 20,
        ammunitionStocks: [],
      },
      ogre(OGRE, 10),
      ogre(SECOND_OGRE, 5),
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

/** The casts of Gaseous Form that are offered, from the lowest slot up. */
const gaseousForms = async (table: Table) =>
  (await table.acts()).filter(castsSpell("Gaseous Form"));

/** Casts Gaseous Form with a slot this many levels above 3. */
async function castsGaseousForm(
  table: Table,
  higherLevels: number,
  answers: readonly Answer[],
) {
  const chosen = JSON.stringify((await gaseousForms(table))[higherLevels]);
  return table.act((act) => JSON.stringify(act) === chosen, answers);
}

const TargetListHoleSchema = Schema.Struct({
  sourceProcedureRef: Schema.String,
  requiresKnownWillingTargets: Schema.Literal(true),
  spellTargetSpatialFactRequest: Schema.Struct({ casterId: Schema.String }),
});

/** Touches each creature, and says of the others that these are willing. */
const castsAtEach =
  (targetIds: readonly string[], willingIds = targetIds): Answer =>
  (hole) => {
    if (hole.kind !== "spellTargetList") return undefined;
    const {
      sourceProcedureRef,
      spellTargetSpatialFactRequest: { casterId },
    } = Schema.decodeUnknownSync(TargetListHoleSchema)(hole);
    const fact = (kind: string) => (targetId: string) => ({
      kind,
      casterId,
      targetId,
      sourceProcedureRef,
    });
    return {
      value: { targetIds },
      spatialFacts: [
        ...targetIds.map(fact("spellTarget")),
        ...willingIds
          .filter((targetId) => targetId !== casterId)
          .map(fact("spellTargetKnownWilling")),
      ],
    };
  };

/** Hits the Sorcerer, but not with a Shield up. */
const BARELY_HITS = rolls(16);

const DispelHoleSchema = Schema.Struct({
  kind: Schema.Literal("ongoingSpellTargetChoice"),
  targetSpatialFactRequest: JsonSchema,
  choices: Schema.Array(JsonSchema),
});

/** Aims Dispel Magic at this creature. */
const dispels =
  (targetId: string): Answer =>
  (hole) => {
    if (!Schema.is(DispelHoleSchema)(hole)) return undefined;
    const target = hole.choices.find(
      ({ combatantId }) => combatantId === targetId,
    );
    return {
      value: target,
      spatialFacts: [{ ...hole.targetSpatialFactRequest, target }],
    };
  };

const NOT_IN_REACH =
  "A mist cloud form spell's target must be a willing creature within reach of a touch.";
const MUST_BE_WILLING =
  "Spell target must be willing: its answer needs a spellTargetKnownWilling fact.";

/** Touches this creature, with these facts about these creatures. */
const claims =
  (
    targetId: string,
    facts: readonly (readonly [kind: string, targetId: string])[],
  ): Answer =>
  ({ kind: question, procedureRef: sourceProcedureRef }) =>
    question === "targetChoice"
      ? {
          value: targetId,
          spatialFacts: facts.map(([kind, about]) => ({
            kind,
            casterId: CASTER,
            targetId: about,
            sourceProcedureRef,
          })),
        }
      : undefined;

/** Not near, not willing, someone else is willing, and nobody's name. */
const WRONG_TARGETS = [
  [claims(OGRE, []), NOT_IN_REACH],
  [claims(OGRE, [["spellTargetKnownWilling", OGRE]]), NOT_IN_REACH],
  [claims(OGRE, [["spellTarget", OGRE]]), MUST_BE_WILLING],
  [
    claims(OGRE, [
      ["spellTarget", OGRE],
      ["spellTargetKnownWilling", SECOND_OGRE],
    ]),
    MUST_BE_WILLING,
  ],
  [
    claims("nobody", [
      ["spellTarget", "nobody"],
      ["spellTargetKnownWilling", "nobody"],
    ]),
    NOT_IN_REACH,
  ],
] as const;

/** Nobody, one twice, one too many, nobody's name, and one not willing. */
const WRONG_TARGET_LISTS = [
  [castsAtEach([]), "Spell must target at least 1 creature."],
  [castsAtEach([OGRE, OGRE]), "Spell target list must not repeat a target."],
  [
    castsAtEach([CASTER, OGRE, SECOND_OGRE]),
    "Spell can target at most 2 creatures.",
  ],
  [castsAtEach(["nobody"]), "Spell targets must be combatants"],
  [
    castsAtEach([CASTER, OGRE], []),
    "Spell targets must be willing: the answer needs a spellTargetKnownWilling fact for each one except the caster.",
  ],
] as const;

const fliesUp: Answer = (hole) =>
  hole.kind === "movement" ? { value: tenFeet("fly", []) } : undefined;

/**
 * Everything the host can read about the battle. The keys of the acts are new
 * after each selection.
 */
async function stateOf(table: Table): Promise<unknown> {
  const { text } = await table.call("read_battle_state", {});
  return JSON.parse(text.replaceAll(/"act:[0-9a-f]{32}"/gu, '"act"'));
}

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

const labels = async (table: Table) =>
  (await table.acts()).map(({ label }) => label);

/** The second Ogre hits with its Greatclub for 2d8 + 4, each die a 2. */
const secondOgreHits = (
  table: Table,
  targetId: string,
  concentration: readonly Answer[] = [],
) =>
  table.act(casts("Greatclub"), [
    attacksFrom(targetId, 5),
    hits,
    rollsTwos,
    ...concentration,
  ]);

const endsMistyForm = (table: Table) =>
  table.act(({ label }) => label === "End Misty Form", []);

/** Answers where the end of the form's Fly Speed leaves the creature. */
const comesDown = (table: Table, value: Json) =>
  table.act(casts("Resolve the end of a granted Fly Speed"), [
    (hole) =>
      hole.kind === "grantedFlightEndDisposition" ? { value } : undefined,
  ]);

const speedOf = (played: Awaited<ReturnType<Table["act"]>>, id: string) =>
  played.operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId }) => combatantId === id,
  )?.movement.speedFeet;

describe.each(SURFACES)("Gaseous Form played on the %s surface", (surface) => {
  it(
    "turns a willing creature to mist, which flies, is hit and ends it",
    plays(surface, async (table) => {
      expect(await gaseousForms(table)).toHaveLength(2);
      const cast = await castsGaseousForm(table, 0, [castsAt(OGRE)]);
      expect(speedOf(cast, OGRE)).toBe(10);
      await table.endTurn();

      expect(await labels(table)).toEqual([
        "Dash (Flying)",
        "Disengage",
        "Dodge",
        "Help",
        "End Misty Form",
        "Move",
        "Ready",
        "End Turn",
      ]);
      await table.act(({ label }) => label === "Move", [fliesUp]);
      await table.endTurn();

      const hit = await secondOgreHits(table, OGRE);
      expect(hitPointsOf(hit, OGRE)).toBe((hitPointsOf(cast, OGRE) ?? 0) - 4);
      await table.endTurn();
      await table.endTurn();

      const ended = await endsMistyForm(table);
      expect(speedOf(ended, OGRE)).toBe(40);
      const falling = await comesDown(table, {
        kind: "cannotStopFall",
        reactionSpellTargetFacts: [],
      });
      expect(await table.acts()).toHaveLength(1);
      const landed = await table.act(casts("Resolve the fall landing"), [
        landsFor(7),
      ]);
      expect(hitPointsOf(landed, OGRE)).toBe(
        Number(hitPointsOf(falling, OGRE)) - 7,
      );
      expect(
        landed.operation.result.envelope.checkpoint.combatants.find(
          ({ combatantId }) => combatantId === OGRE,
        )?.conditions,
      ).toEqual(["prone"]);
      // It used its action to end the form, and handles objects again.
      expect(await labels(table)).toContain("Interact with an Object");
      await table.goesOn();
    }),
  );

  it(
    "turns two creatures to mist from a level 4 slot, and each ends its own",
    plays(surface, async (table) => {
      const cast = await castsGaseousForm(table, 1, [
        castsAtEach([CASTER, OGRE]),
      ]);
      expect(speedOf(cast, CASTER)).toBe(10);
      expect(speedOf(cast, OGRE)).toBe(10);
      expect((await table.acts()).filter(casts("Fire Bolt"))).toEqual([]);
      await table.endTurn();
      await table.endTurn();

      const hit = await secondOgreHits(table, CASTER, [keepsConcentration]);
      expect(hitPointsOf(hit, CASTER)).toBe(
        (hitPointsOf(cast, CASTER) ?? 0) - 4,
      );
      await table.endTurn();

      const casterBack = await endsMistyForm(table);
      expect(speedOf(casterBack, CASTER)).toBe(30);
      expect(speedOf(casterBack, OGRE)).toBe(10);
      await comesDown(table, { kind: "notAloft" });
      await table.endTurn();
      const ogreBack = await endsMistyForm(table);
      expect(speedOf(ogreBack, OGRE)).toBe(40);
      await comesDown(table, { kind: "notAloft" });
      await table.goesOn();
    }),
  );

  it(
    "returns a caster that loses Concentration to its own form",
    plays(surface, async (table) => {
      const cast = await castsGaseousForm(table, 0, [castsAt(CASTER)]);
      expect(speedOf(cast, CASTER)).toBe(10);
      await table.endTurn();
      await table.endTurn();

      const hit = await secondOgreHits(table, CASTER, [losesConcentration]);
      expect(speedOf(hit, CASTER)).toBe(30);
      await comesDown(table, { kind: "notAloft" });
      await table.goesOn();
    }),
  );

  it(
    "goes on for the Ogre while the caster's Shield stops the other one's hit",
    plays(surface, async (table) => {
      const cast = await castsGaseousForm(table, 0, [castsAt(OGRE)]);
      await table.endTurn();
      await table.endTurn();

      const offered = await table.act(casts("Greatclub"), [
        attacksFrom(CASTER, 5),
        BARELY_HITS,
      ]);
      expect(offeredCommands(offered)).toContain("castTriggeredReactionSpell");
      const missed = await table.react(
        offered,
        "castTriggeredReactionSpell",
        [],
      );
      expect(hitPointsOf(missed, CASTER)).toBe(hitPointsOf(cast, CASTER));
      expect(speedOf(missed, OGRE)).toBe(10);
      await table.endTurn();
      await table.endTurn();

      const ended = await endsMistyForm(table);
      expect(speedOf(ended, OGRE)).toBe(40);
      await comesDown(table, { kind: "notAloft" });
      await table.goesOn();
    }),
  );

  it(
    "ends when Dispel Magic is cast on the misty creature",
    plays(surface, async (table) => {
      await castsGaseousForm(table, 0, [castsAt(OGRE)]);
      // The caster's turn, then each Ogre's.
      for (let turn = 1; turn <= 3; turn += 1) await table.endTurn();
      const dispelled = await table.act(castsSpell("Dispel Magic"), [
        dispels(OGRE),
      ]);
      expect(speedOf(dispelled, OGRE)).toBe(40);
      await comesDown(table, { kind: "notAloft" });
      expect(await labels(table)).not.toContain("End Concentration");
      await table.endTurn();
      expect(await labels(table)).not.toContain("End Misty Form");
      await table.goesOn();
    }),
  );

  it.each([
    ["one target", 0, "targetChoice", WRONG_TARGETS],
    ["several targets", 1, "spellTargetList", WRONG_TARGET_LISTS],
  ] as const)(
    "refuses each wrong answer about %s, and can be called off",
    (_targets, higherLevels, question, wrongAnswers) =>
      plays(surface, async (table) => {
        const before = await stateOf(table);
        const [[first, issue], ...others] = wrongAnswers;
        let open = await refuses(
          table,
          castsGaseousForm(table, higherLevels, [first]),
          issue,
          question,
        );
        const asked = await stateOf(table);
        for (const [wrong, message] of others) {
          const answer = table.settle(open, [wrong]);
          open = await refuses(table, answer, message, question);
          expect(await stateOf(table)).toEqual(asked);
        }
        await callsOff(table);
        expect(withoutInstances(await stateOf(table))).toEqual(
          withoutInstances(before),
        );
        await table.goesOn();
      })(),
  );
});

playsGoOnRecord(import.meta.filename);
