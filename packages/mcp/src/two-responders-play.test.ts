// Two creatures can take the same Reaction. Each is asked about its own casting,
// under the same ids, and the answer for either of them is taken.
//
// .references/srd-5.2.1/spells.md, "Counterspell": "a creature within 60 feet of
// yourself"; "Feather Fall": "you or a creature you can see within 60 feet of
// you falls". Either casting can be countered in turn.
//
// Only the regular surface: a ChatGPT host takes a Reaction without answers, and
// isn't asked who could counter it.
import { describe, expect, it } from "vitest";
import {
  doesNotSeeTheCasting,
  SECOND_CASTER,
  seesTheCasting,
  THIRD_CASTER,
} from "./cancelled-battle-action.test-support.ts";
import {
  fallsWhenItEndsFly,
  flyingWarlockAndTwoSorcerers,
  reportOfFall,
  slowsTheFaller,
  threeSorcerers,
} from "./caster-battles.test-support.ts";
import {
  failsSave,
  rollsSpellDamage,
  sendsDartsAt,
} from "./damage-reaction-answers.test-support.ts";
import { type Played } from "./damage-reaction-played.test-support.ts";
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
import { respondersOffered } from "./reaction-pass.test-support.ts";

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
      expect(respondersOffered(countered)).toEqual([other]);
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
      expect(respondersOffered(cast)).toContain(THIRD_CASTER);
      const done = await table.passes(cast, [
        ifAsked(failsSave(CASTER)),
        ifAsked(rollsSpellDamage(1, 1, 1)),
      ]);
      expect(reactionIsAvailable(done, SECOND_CASTER)).toBe(false);
      await table.goesOn();
    });
  },
);

const THE_FALL = {
  "that the table reports": async (table: Table, battle: Battle) => {
    const fall = reportOfFall(battle, [SECOND_CASTER, THIRD_CASTER]);
    const offered = await table.played("resolve_battle_act", fall);
    return { offered, subject: fall.subject };
  },
  "at the end of Fly": async (table: Table) => {
    const offered = await fallsWhenItEndsFly(table, doesNotSeeTheCasting);
    return { offered, subject: undefined };
  },
} as const;
const FALLS = ["that the table reports", "at the end of Fly"] as const;

describe.each(FALLS)("a fall %s", (kind) => {
  it.each(RESPONDERS)(
    "of two who could cast Feather Fall, %s does, and %s could counter that",
    async (responder, other) => {
      const battle = flyingWarlockAndTwoSorcerers("counterspell");
      await Table.play("regular", battle, async (table) => {
        const { offered, subject } = await THE_FALL[kind](table, battle);
        const cast = await table.answer(
          subject,
          castingOf(offered, responder, [seesTheCasting, slowsTheFaller]),
        );
        expect(offeredCommands(cast)).toContain(REACTION_SPELL);
        expect(respondersOffered(cast)).toContain(other);
        const done = await table.passes(cast, []);
        expect(reactionIsAvailable(done, responder)).toBe(false);
        expect(reactionIsAvailable(done, other)).toBe(true);
        await table.goesOn();
      });
    },
  );
});
