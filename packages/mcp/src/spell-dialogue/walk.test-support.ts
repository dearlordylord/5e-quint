// Plays an act on from each of its questions, and says where the table can't go on.
import type { BattleFill, CombatantId } from "@dnd/battle-runtime";
import { Match, Result } from "effect";
import { saysNobody, type Handling } from "./handling.test-support.ts";
import {
  answer,
  release,
  type Position,
  type Question,
} from "./position.test-support.ts";
import { tableHandling } from "./table-handling.test-support.ts";

/** What is wrong with a question, and the answers that led to it. */
export type Finding = {
  readonly problem:
    | "no way out if nobody is there"
    | "refuses an answer that can be true"
    | "takes no answer"
    | "takes an answer and is stuck later"
    | "the turn doesn't end"
    | "the act doesn't end"
    | "the table has no answer to this question";
  readonly question: string;
  readonly after: readonly string[];
  readonly detail: string;
};

/** A position on the way, and the answers given since the act was taken. */
export type Reached = {
  readonly position: Position;
  readonly after: readonly string[];
  /** The answers that chose between plays. */
  readonly branch: string;
};

export type Walked = {
  readonly findings: readonly Finding[];
  /** The act is over: one position for each play that was chosen. */
  readonly ends: readonly Reached[];
};

/**
 * Judges the questions that are open together once for each play and for whether
 * the act can still be withdrawn. How they were reached beyond that isn't told
 * apart, which keeps the work in proportion to their number. The first answers
 * are played to the end first, so that an end is one where the act had its
 * effect: the attack hit and the save failed.
 */
export function walk(start: Position): Walked {
  const findings: Finding[] = [];
  const ends = new Map<string, Reached>();
  const judged = new Set<string>();
  const open: Reached[] = [{ position: start, after: [], branch: "" }];
  let visited = 0;
  for (let at = open.shift(); at !== undefined; at = open.shift()) {
    const { frontier, canCancel } = at.position;
    // A question that comes back after a Reaction, a release or an answer that
    // chose a play is a new position each time, so only a count ends the walk.
    if (++visited > MOST_POSITIONS) {
      findings.push({
        problem: "the act doesn't end",
        question: askedAt(frontier),
        after: at.after.slice(0, 8),
        detail: `more than ${MOST_POSITIONS} positions`,
      });
      break;
    }
    if (frontier.kind === "acts") {
      if (!ends.has(at.branch)) ends.set(at.branch, at);
      continue;
    }
    if (frontier.kind === "interruptDecision") {
      const refused: string[] = [];
      open.unshift(...declined(at, refused), ...released(at, refused));
      findings.push(
        ...refused.map((detail) => ({
          problem: "takes no answer" as const,
          question: `interruptDecision: ${frontier.trigger}`,
          after: at.after,
          detail,
        })),
      );
      continue;
    }
    // The questions open together, and not each alone: an answer to one leaves
    // the others open, which is another position to go on from.
    const key = JSON.stringify([
      frontier.holes.map(({ kind, label }) => [kind, label]),
      canCancel,
      at.branch,
    ]);
    if (judged.has(key)) continue;
    judged.add(key);
    const reached: Reached[] = [];
    for (const question of frontier.holes) {
      const next = judge(at, question, frontier.holes);
      findings.push(...next.findings);
      reached.push(...next.reached);
    }
    open.unshift(...reached);
  }
  return { findings, ends: [...ends.values()] };
}

const MOST_POSITIONS = 200;

const askedAt = (frontier: Position["frontier"]): string =>
  Match.value(frontier).pipe(
    Match.discriminatorsExhaustive("kind")({
      acts: () => "the acts",
      holes: ({ holes }) => holes.map(({ label }) => label).join(" and "),
      interruptDecision: ({ trigger }) => trigger,
    }),
  );

type Judged = {
  readonly findings: readonly Finding[];
  readonly reached: readonly Reached[];
};

function judge(
  at: Reached,
  question: Question,
  openTogether: readonly Question[],
): Judged {
  const found = (problem: Finding["problem"], detail = ""): Finding => ({
    problem,
    question: `${question.kind}: ${question.label}`,
    after: at.after,
    detail,
  });
  return Match.value<Handling>(tableHandling(question, at.position.named)).pipe(
    Match.discriminatorsExhaustive("about")({
      notAskedHere: () => ({
        findings: [found("the table has no answer to this question")],
        reached: [],
      }),
      anything: ({ answers, branches, nobody }) => {
        const played = [
          ...answers,
          ...(nobody === undefined || at.position.canCancel ? [] : [nobody]),
        ].map((fill) => ({
          fill,
          result: answer(at.position, fill),
        }));
        return {
          findings: played.flatMap(({ fill, result }) =>
            Result.isFailure(result)
              ? [
                  found(
                    "refuses an answer that can be true",
                    `${inShort(fill)}: ${result.failure}`,
                  ),
                ]
              : [],
          ),
          reached: played.flatMap(({ fill, result }) =>
            Result.isSuccess(result)
              ? [reachedBy(at, fill, result.success, branches === true)]
              : [],
          ),
        };
      },
      world: ({ fits, ruledOut, offered }) => {
        const refusals: string[] = [];
        let next: Reached | undefined;
        // Each creature that the question offers can be the one, with the facts
        // that it asks for. Elsewhere one of the table's guesses has to fit.
        const offersEach = "choices" in question;
        for (const fill of fits) {
          const result = answer(at.position, fill);
          if (Result.isFailure(result))
            refusals.push(`${inShort(fill)}: ${result.failure}`);
          else next ??= reachedBy(at, fill, result.success, false);
          if (next !== undefined && !offersEach) break;
        }
        return {
          findings: [
            ...(at.position.canCancel || saysNobody(question, openTogether)
              ? []
              : [found("no way out if nobody is there")]),
            ...(next === undefined
              ? [found("takes no answer", refusals.join(" | "))]
              : offersEach
                ? refusals.map((refusal) =>
                    found("refuses an answer that can be true", refusal),
                  )
                : []),
            ...offered.flatMap((fill) => {
              const result = answer(at.position, fill);
              return Result.isFailure(result)
                ? [
                    found(
                      "refuses an answer that can be true",
                      `${inShort(fill)}: ${result.failure}`,
                    ),
                  ]
                : [];
            }),
            ...[...ruledOut, ...offered].flatMap((fill) => {
              const stuck = stuckAfter(at.position, fill);
              return stuck === undefined
                ? []
                : [
                    found(
                      "takes an answer and is stuck later",
                      `${inShort(fill)}: ${stuck}`,
                    ),
                  ];
            }),
          ],
          reached: next === undefined ? [] : [next],
        };
      },
    }),
  );
}

const reachedBy = (
  { after, branch }: Reached,
  fill: BattleFill,
  position: Position,
  branches: boolean,
): Reached => ({
  position,
  after: [...after, inShort(fill)],
  branch: branches ? `${branch}/${inShort(fill)}` : branch,
});

/** The first creature that could react doesn't. */
function declined(at: Reached, refused: string[]): readonly Reached[] {
  const { frontier } = at.position;
  if (frontier.kind !== "interruptDecision") return [];
  const { holeId, eligibleResponders } = frontier.decisionHole;
  const [responderId] = eligibleResponders;
  const fill: BattleFill = {
    kind: "interruptDecision",
    holeId,
    value: { kind: "decline", responderId },
  };
  return Result.match(answer(at.position, fill), {
    onFailure: (why) => {
      refused.push(why);
      return [];
    },
    onSuccess: (position) => [reachedBy(at, fill, position, false)],
  });
}

/** A readied spell is let go, which is another play than holding it. */
function released(at: Reached, refused: string[]): readonly Reached[] {
  const result = release(at.position);
  if (result === undefined) return [];
  return Result.match(result, {
    onFailure: (why) => {
      refused.push(why);
      return [];
    },
    onSuccess: (position) => [
      {
        position,
        after: [...at.after, RELEASED],
        branch: `${at.branch}/${RELEASED}`,
      },
    ],
  });
}
export const RELEASED = "the readied spell is let go";

/**
 * Where the battle is stuck after an answer that rules the act out, or nothing
 * if the answer is refused, the act ends or it can be withdrawn.
 */
const stuckAfter = (position: Position, fill: BattleFill): string | undefined =>
  Result.match(answer(position, fill), {
    onFailure: () => undefined,
    onSuccess: stuckFrom,
  });

/** Plays on with the first answer that is taken, and says where none is. */
function stuckFrom(start: Position): string | undefined {
  let position = start;
  for (let step = 0; step < LONGEST_ACT; step++) {
    const { frontier, canCancel } = position;
    if (frontier.kind === "acts" || canCancel) return undefined;
    const next = nextOf(position);
    if (next === undefined) return askedAt(frontier);
    position = next;
  }
  return `no end after ${LONGEST_ACT} answers`;
}
const LONGEST_ACT = 40;

function nextOf(position: Position): Position | undefined {
  const { frontier } = position;
  if (frontier.kind === "acts") return undefined;
  if (frontier.kind === "interruptDecision")
    return declined({ position, after: [], branch: "" }, [])[0]?.position;
  for (const question of frontier.holes)
    for (const fill of answersTo(question, position.named)) {
      const next = answer(position, fill);
      if (Result.isSuccess(next)) return next.success;
    }
  return undefined;
}

const answersTo = (
  question: Question,
  named: readonly CombatantId[],
): readonly BattleFill[] =>
  Match.value<Handling>(tableHandling(question, named)).pipe(
    Match.discriminatorsExhaustive("about")({
      notAskedHere: () => [],
      anything: ({ answers }) => answers,
      world: ({ fits }) => fits,
    }),
  );

const inShort = (fill: BattleFill): string =>
  `${fill.kind} ${JSON.stringify("value" in fill ? fill.value : null)}`.slice(
    0,
    160,
  );
