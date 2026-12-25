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
  threeSorcerers,
} from "./cancelled-battle-action.test-support.ts";
import { failsSave } from "./damage-reaction-answers.test-support.ts";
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

/** This creature casts its Reaction spell, and answers each question listed with it. */
async function castsReaction(
  table: Table,
  offered: Played,
  subject: Json | undefined,
  responderId: string,
  answers: readonly Answer[],
): Promise<Played> {
  const { decisionHole, choices, replaySubject } =
    offered.operation.result.envelope.frontier;
  const choice = choices
    ?.map((offer) => offer.choice)
    .find(
      (candidate) =>
        candidate?.subject?.command === REACTION_SPELL &&
        candidate.subject.reactorId === responderId,
    );
  if (choice === undefined) throw new Error(`${responderId} isn't offered it.`);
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
  return table.answer(replaySubject ?? subject, {
    kind: "interruptDecision",
    holeId: decisionHole?.holeId,
    value: {
      kind: "resolve",
      responderId,
      choice: { kind: REACTION_SPELL, procedureRef, fills },
    },
  });
}

const responderOffered = (played: Played) =>
  played.operation.result.envelope.frontier.decisionHole?.eligibleResponders;

it.each(RESPONDERS)(
  "of two who could cast Counterspell, %s does, and %s could counter that",
  async (responder, other) => {
    await Table.play("regular", threeSorcerers(), async (table) => {
      const offered = await table.act(casts("Use Blur."), [seesTheCasting]);
      const countered = await castsReaction(
        table,
        offered,
        undefined,
        responder,
        [seesTheCasting],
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
      const cast = await castsReaction(table, offered, subject, responder, [
        seesTheCasting,
        slowsTheFaller,
      ]);
      expect(offeredCommands(cast)).toContain(REACTION_SPELL);
      expect(responderOffered(cast)).toContain(other);
      const done = await table.passes(cast, []);
      expect(reactionIsAvailable(done, responder)).toBe(false);
      await table.goesOn();
    });
  },
);
