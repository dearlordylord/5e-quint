// Two creatures can take the same Reaction. Each is asked about its own casting,
// under the same ids, and the answer for either of them is taken.
//
// .references/srd-5.2.1/spells.md, "Counterspell": "a creature within 60 feet of
// yourself"; "Feather Fall": "you or a creature you can see within 60 feet of
// you falls". Either casting can be countered in turn.
//
// Only the regular surface: a ChatGPT host takes a Reaction without answers, and
// isn't asked who could counter it.
import { combatantId } from "@dnd/battle-runtime";
import { Schema } from "effect";
import { expect, it } from "vitest";
import {
  SECOND_CASTER,
  seesTheCasting,
  THIRD_CASTER,
} from "./cancelled-battle-action.test-support.ts";
import { threeSorcerers } from "./caster-battles.test-support.ts";
import {
  failsSave,
  rollsSpellDamage,
  sendsDartsAt,
} from "./damage-reaction-answers.test-support.ts";
import {
  JsonSchema,
  type Played,
} from "./damage-reaction-played.test-support.ts";
import {
  CASTER,
  Table,
  casts,
  ifAsked,
  offeredCommands,
  reactionIsAvailable,
  type Answer,
  type Battle,
  type Json,
} from "./damage-reaction-table.test-support.ts";

const REACTION_SPELL = "castTriggeredReactionSpell";
const RESPONDERS = [
  [SECOND_CASTER, THIRD_CASTER],
  [THIRD_CASTER, SECOND_CASTER],
] as const;

/** The Reaction spells that the creature is offered, with their questions. */
const spellsOf = (offered: Played, responderId: string) =>
  (offered.operation.result.envelope.frontier.choices ?? []).flatMap(
    ({ choice }) =>
      choice?.subject?.command === REACTION_SPELL &&
      choice.subject.reactorId === responderId
        ? [choice]
        : [],
  );
type OfferedSpell = ReturnType<typeof spellsOf>[number];

/** The decision to cast it, which answers each question listed with it. */
function castingOf(
  offered: Played,
  responderId: string,
  answers: readonly Answer[],
  choice: OfferedSpell | undefined = spellsOf(offered, responderId)[0],
): Json {
  if (choice === undefined) throw new Error(`${responderId} isn't offered it.`);
  const { decisionHole } = offered.operation.result.envelope.frontier;
  const fills = (choice.initialHoles ?? []).flatMap((hole) =>
    answers.flatMap((answer) => {
      const fill = answer(hole);
      return fill === undefined
        ? []
        : [{ kind: hole.kind, holeId: hole.holeId, ...fill }];
    }),
  );
  expect(fills).toHaveLength(answers.length);
  const procedureRef = choice.subject?.procedureRef;
  return {
    kind: "interruptDecision",
    holeId: decisionHole?.holeId,
    value: {
      kind: "resolve",
      responderId,
      choice: { kind: REACTION_SPELL, procedureRef, fills },
    },
  };
}

/** The entries of the question listed with another creature's casting. */
const copiesQuestionOf =
  (offered: Played, responderId: string): Answer =>
  (hole) =>
    seesTheCasting(hole) &&
    spellsOf(offered, responderId)
      .flatMap(({ initialHoles = [] }) => initialHoles)
      .map(seesTheCasting)
      .find((fill) => fill !== undefined);

const responderOffered = (played: Played) =>
  played.operation.result.envelope.frontier.decisionHole?.eligibleResponders;

it.each(RESPONDERS)(
  "of two who could cast Counterspell, %s does, and %s could counter that",
  async (responder, other) => {
    await Table.play("regular", threeSorcerers(), async (table) => {
      const offered = await table.act(casts("Use Blur."), [seesTheCasting]);
      const { text } = await table.tries(
        castingOf(offered, responder, [copiesQuestionOf(offered, other)]),
      );
      expect(text).toContain("copies none of the entries");
      const countered = await table.answer(
        undefined,
        castingOf(offered, responder, [seesTheCasting]),
      );
      expect(offeredCommands(countered)).toContain(REACTION_SPELL);
      expect(responderOffered(countered)).toEqual([other]);
      const done = await table.passes(countered, [ifAsked(failsSave(CASTER))]);
      expect(reactionIsAvailable(done, responder)).toBe(false);
      expect(reactionIsAvailable(done, other)).toBe(true);
      await table.goesOn();
    });
  },
);

// spells.md, "Shield": "you are hit by an attack roll or targeted by the Magic
// Missile spell".
it.each(["Shield", "Counterspell"])(
  "one creature could cast Shield or Counterspell, casts %s, and another could counter that",
  async (spell) => {
    await Table.play("regular", threeSorcerers(), async (table) => {
      const offered = await table.act(casts("Magic Missile"), [
        seesTheCasting,
        sendsDartsAt(SECOND_CASTER),
      ]);
      const isCounterspell = ({ initialHoles = [] }: OfferedSpell) =>
        initialHoles.some(({ kind }) => kind === "savingThrowOutcome");
      const cast = await table.answer(
        undefined,
        castingOf(
          offered,
          SECOND_CASTER,
          [seesTheCasting],
          spellsOf(offered, SECOND_CASTER).find(
            (choice) => isCounterspell(choice) === (spell === "Counterspell"),
          ),
        ),
      );
      expect(offeredCommands(cast)).toContain(REACTION_SPELL);
      expect(responderOffered(cast)).toContain(THIRD_CASTER);
      const done = await table.passes(cast, [
        ifAsked(failsSave(CASTER)),
        ifAsked(rollsSpellDamage(1, 1, 1)),
      ]);
      expect(reactionIsAvailable(done, SECOND_CASTER)).toBe(false);
      await table.goesOn();
    });
  },
);

/** The creature's own Feather Fall, which a report of a fall names. */
function featherFallOf({ session }: Battle, id: string): string {
  const origin = session.state.combatants.get(combatantId(id))?.origin;
  if (origin?.kind !== "character") throw new Error(`Expected ${id}.`);
  const binding = origin.execution.procedureBindings.find(({ procedure }) =>
    JSON.stringify(procedure).includes("fallingCreatureMitigationReaction"),
  );
  if (binding === undefined) throw new Error(`${id} has no Feather Fall.`);
  return binding.procedureRef;
}

const FallingTargetSchema = Schema.Struct({
  targetSpatialFactRequest: JsonSchema,
});
const slowsTheFaller: Answer = (hole) =>
  hole.kind === "spellTargetList"
    ? {
        value: { targetIds: [CASTER] },
        spatialFacts: [
          {
            ...Schema.decodeUnknownSync(FallingTargetSchema)(hole)
              .targetSpatialFactRequest,
            targetId: CASTER,
          },
        ],
      }
    : undefined;

it.each(RESPONDERS)(
  "of two who could cast Feather Fall, %s does, and %s could counter that",
  async (responder, other) => {
    const battle = threeSorcerers();
    await Table.play("regular", battle, async (table) => {
      const subject = {
        tag: "runtimeCommand",
        actorId: CASTER,
        command: "creatureFalls",
        fallingCreatureId: CASTER,
      };
      const offered = await table.played("resolve_battle_act", {
        subject,
        reactionSpellTargetFacts: [SECOND_CASTER, THIRD_CASTER].map((id) => ({
          kind: "fallingCreatureMitigationTrigger",
          reactorId: id,
          sourceProcedureRef: featherFallOf(battle, id),
          witness: {
            kind: "visibleCreatureFalls",
            fallingCreatureId: CASTER,
            distanceFeet: 30,
          },
        })),
      });
      const cast = await table.answer(
        subject,
        castingOf(offered, responder, [seesTheCasting, slowsTheFaller]),
      );
      expect(offeredCommands(cast)).toContain(REACTION_SPELL);
      expect(responderOffered(cast)).toContain(other);
      const done = await table.passes(cast, []);
      expect(reactionIsAvailable(done, responder)).toBe(false);
      await table.goesOn();
    });
  },
);
