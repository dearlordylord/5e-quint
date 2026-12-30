// An answer that comes with the choice of a Reaction and that the Reaction
// doesn't ask for is refused, its window stays open, and the right answers then
// play the battle on, to end_battle. Only a regular host sends answers with the
// choice: ChatGPT's tools take the choice alone.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  attacksFrom,
  castsAt,
  declines,
  failsSave,
  hits,
  keepsConcentration,
  rollsSpellDamage,
  rollsTwos,
  sendsDartsAt,
} from "./damage-reaction-answers.test-support.ts";
import {
  berserkerAndOgre,
  casterAndTwoOgres,
} from "./damage-reaction-battle.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  BARBARIAN,
  CASTER,
  OGRE,
  SECOND_OGRE,
  Table,
  casts,
  ifAsked,
  type Answer,
  type Battle,
  type Json,
} from "./damage-reaction-table.test-support.ts";
import {
  SECOND_CASTER,
  seesTheCasting,
} from "./cancelled-battle-action.test-support.ts";
import { threeSorcerers } from "./caster-battles.test-support.ts";

const NOT_ASKED = "Fills sent with this Reaction must answer its questions.";
const NO_CONCENTRATION_SAVE =
  "No open question asks for this Concentration Saving Throw. Answer the current question.";

const STRAY_ROLL: Json = {
  kind: "rolledDice",
  holeId: "battle:spell-damage-reduction-roll:stray",
  value: [{ results: [1] }],
};
const STRAY_SAVE: Json = {
  kind: "concentrationSavingThrow",
  holeId: "stray",
  value: {
    succeeded: true,
    d20TestRoll: { tag: "single", naturalD20: 15 },
  },
};

type Offered = {
  readonly subject: Json;
  readonly initialHoles: readonly Json[];
};
type Decision = {
  readonly responderId: string;
  readonly offered: (choice: Offered) => boolean;
  /** The Reaction as the table names it: its attack, or its spell. */
  readonly choice: (subject: Json) => Json;
};

const spell = (
  command: string,
  responderId: string,
  asks: (kinds: readonly unknown[]) => boolean = () => true,
): Decision => ({
  responderId,
  offered: ({ subject, initialHoles }) =>
    subject.command === command &&
    (subject.reactorId ?? subject.readiedSpellCasterId) === responderId &&
    asks(initialHoles.map(({ kind }) => kind)),
  choice: ({ procedureRef }) => ({ kind: command, procedureRef }),
});

const RETALIATION: Decision = {
  responderId: BARBARIAN,
  offered: ({ subject }) => subject.command === "retaliationAttack",
  choice: ({
    tag: _tag,
    actorId: _actorId,
    reactorId: _reactorId,
    targetId: _targetId,
    distanceFeet: _distanceFeet,
    command,
    ...selection
  }) => ({ kind: command, selection }),
};

/** The decision for the Reaction, with these answers to its listed questions. */
function decides(
  { operation }: Played,
  { responderId, offered, choice }: Decision,
  answers: readonly Answer[],
  stray: readonly Json[] = [],
) {
  const { choices = [], decisionHole } = operation.result.envelope.frontier;
  const taken = choices
    .map((offer) => ({
      subject: offer.choice?.subject ?? {},
      initialHoles: offer.choice?.initialHoles ?? [],
    }))
    .find(offered);
  if (taken === undefined) throw new Error("The Reaction isn't offered.");
  const fills = answers.map((answer) => {
    for (const hole of taken.initialHoles) {
      const said = answer(hole);
      if (said !== undefined)
        return { kind: hole.kind, holeId: hole.holeId, ...said };
    }
    throw new Error("The Reaction doesn't list this question.");
  });
  return {
    kind: "interruptDecision",
    holeId: decisionHole?.holeId,
    value: {
      kind: "resolve",
      responderId,
      choice: { ...choice(taken.subject), fills: [...fills, ...stray] },
    },
  };
}

const RefusedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      result: Schema.Struct({
        tag: Schema.Literal("invalid"),
        message: Schema.String,
      }),
    }),
  }),
});

const greatclub = ({ summary }: { readonly summary: string }) =>
  summary.includes("with Greatclub");

const readiedSpell =
  (name: string) =>
  async (table: Table): Promise<Played> => {
    await table.act(
      ({ summary }) => summary === `Ready ${name} for an attack hit.`,
      [],
    );
    await table.endTurn();
    return table.act(greatclub, [attacksFrom(CASTER, 5), hits]);
  };

const atSecondOgre = castsAt(SECOND_OGRE, undefined, { distanceFeet: 5 });
const RELEASE = spell("releaseReadiedSpell", CASTER);

type Reaction = {
  readonly name: string;
  readonly battle: () => Battle;
  readonly opens: (table: Table) => Promise<Played>;
  readonly decision: Decision;
  /** The answers sent with the choice, right ones to its listed questions. */
  readonly sent: readonly Answer[];
  /** What the table answers after them. */
  readonly rest: readonly Answer[];
  /** What the spell itself says to each stray answer, before a window opens. */
  readonly ownRefusal?: string;
};

const REACTIONS: readonly Reaction[] = [
  {
    name: "a readied Fire Bolt",
    battle: () => casterAndTwoOgres("Fire Bolt"),
    opens: readiedSpell("Fire Bolt"),
    decision: RELEASE,
    sent: [atSecondOgre],
    rest: [
      hits,
      rollsSpellDamage(2, 2),
      rollsTwos,
      ifAsked(keepsConcentration),
    ],
  },
  {
    name: "a readied Sacred Flame",
    battle: () => casterAndTwoOgres("Sacred Flame"),
    opens: readiedSpell("Sacred Flame"),
    decision: RELEASE,
    sent: [atSecondOgre],
    rest: [
      failsSave(SECOND_OGRE),
      rollsSpellDamage(2, 2),
      rollsTwos,
      ifAsked(keepsConcentration),
    ],
  },
  {
    name: "Retaliation",
    battle: () => berserkerAndOgre("ogre"),
    opens: (table) =>
      table.act(greatclub, [attacksFrom(BARBARIAN, 5), hits, rollsTwos]),
    decision: RETALIATION,
    sent: [],
    rest: [attacksFrom(OGRE, 5), hits, declines, rollsTwos],
  },
  {
    // A Counterspell window opens before Shield is cast.
    name: "Shield",
    battle: threeSorcerers,
    opens: (table) =>
      table.act(casts("Magic Missile"), [
        seesTheCasting,
        sendsDartsAt(SECOND_CASTER),
      ]),
    decision: spell(
      "castTriggeredReactionSpell",
      SECOND_CASTER,
      (kinds) => !kinds.includes("savingThrowOutcome"),
    ),
    sent: [seesTheCasting],
    rest: [rollsSpellDamage(2, 2, 2)],
    ownRefusal:
      "attack-hit defense reaction accepts only spell-cast Reaction trigger facts.",
  },
  {
    // A Counterspell window opens before this Counterspell is cast.
    name: "Counterspell",
    battle: threeSorcerers,
    opens: (table) => table.act(casts("Use Blur."), [seesTheCasting]),
    decision: spell("castTriggeredReactionSpell", SECOND_CASTER, (kinds) =>
      kinds.includes("savingThrowOutcome"),
    ),
    sent: [seesTheCasting],
    rest: [failsSave(CASTER)],
    ownRefusal:
      "SpellCastInterruption targets the caster from the spell-cast trigger and uses only that caster's Constitution Saving Throw when needed.",
  },
];

const STRAY_FACTS: Json = {
  kind: "targetSpatialFacts",
  holeId: "stray",
  spatialFacts: [],
};

type Stray = {
  readonly stray: string;
  readonly fill: Json;
  readonly refused: string;
  /** What every spell says to it, before the Reaction's own check. */
  readonly spellRefusal?: string;
};
const STRAYS: readonly Stray[] = [
  { stray: "a roll", fill: STRAY_ROLL, refused: NOT_ASKED },
  { stray: "a save", fill: STRAY_SAVE, refused: NO_CONCENTRATION_SAVE },
  {
    stray: "an empty report",
    fill: STRAY_FACTS,
    refused: NOT_ASKED,
    spellRefusal:
      "Fill targetSpatialFacts does not match the spell replay holes.",
  },
];

describe("a stray answer sent with a Reaction's choice", () => {
  it.each(
    REACTIONS.flatMap((reaction) =>
      STRAYS.map(({ refused, spellRefusal, ...stray }) => ({
        ...reaction,
        ...stray,
        refusal:
          reaction.decision === RETALIATION
            ? refused
            : (spellRefusal ?? reaction.ownRefusal ?? refused),
      })),
    ),
  )(
    "$stray sent with $name is refused, and the battle goes on",
    { timeout: 300_000 },
    async ({ battle, opens, decision, sent, rest, fill, refusal }) => {
      await Table.play("regular", battle(), async (table) => {
        const offered = await opens(table);
        const refused = await table.tries(
          decides(offered, decision, sent, [fill]),
        );
        const { message } = Schema.decodeUnknownSync(RefusedSchema)(
          refused.json,
        ).operation.result.result;
        expect(message).toBe(refusal);
        const open = await table.played("read_battle_state", {});
        expect(open.operation.result.envelope.frontier.kind).toBe(
          "interruptDecision",
        );
        const { replaySubject } = open.operation.result.envelope.frontier;
        const taken = await table.answer(
          replaySubject,
          decides(open, decision, sent),
        );
        // Where another Reaction window opens first, nobody reacts.
        const settled =
          taken.operation.result.envelope.frontier.kind === "holes"
            ? await table.settle(taken, rest)
            : await table.passes(taken, rest);
        expect(settled.operation.result.envelope.frontier.kind).toBe("acts");
        await table.goesOn();
      });
    },
  );
});
