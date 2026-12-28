// What a spell leaves behind, over one round after it was cast.
import { Result } from "effect";
import {
  actsAt,
  endTurn,
  take,
  type Act,
  type Played,
  type Position,
} from "./position.test-support.ts";
import { walk, type Finding, type Walked } from "./walk.test-support.ts";

/** The rest of the caster's turn, one turn of the others, and the caster again. */
const TURNS = 6;

/** The acts that each creature is offered when no spell was cast. */
export type UsualActs = ReadonlyMap<string, ReadonlySet<string>>;

export function usualActs(start: Position): UsualActs {
  const usual = new Map<string, ReadonlySet<string>>();
  playRound(start, (position) => {
    const before = usual.get(position.actorId) ?? [];
    const now = actsAt(position).map(nameOf);
    usual.set(position.actorId, new Set([...before, ...now]));
    return { findings: [], ends: [] };
  });
  return usual;
}

/** Walks the acts that are on offer because of the spell, and ends each turn. */
export function walkRound(
  start: Position,
  usual: UsualActs,
): readonly Finding[] {
  const walked = new Set<string>();
  // A creature that the spell brings can do what everybody can, and more.
  const everybodys = new Set([...usual.values()].flatMap((acts) => [...acts]));
  return playRound(start, (position) => {
    const known = usual.get(position.actorId) ?? everybodys;
    const news = actsAt(position).filter((act) => {
      const name = nameOf(act);
      if (known.has(name) || walked.has(name)) return false;
      walked.add(name);
      return true;
    });
    const plays = news.map((act) => walkAct(position, act));
    return {
      findings: plays.flatMap(({ findings }) => findings),
      ends: plays.flatMap(({ ends }) => ends),
    };
  });
}

/** Takes the act and walks its questions. */
export const walkAct = (position: Position, act: Act): Walked =>
  Result.match(take(position, act), {
    onFailure: (detail) => ({
      findings: [
        {
          problem: "takes no answer" as const,
          question: nameOf(act),
          after: [],
          detail,
        },
      ],
      ends: [],
    }),
    onSuccess: walk,
  });

function playRound(
  start: Position,
  atTurn: (position: Position) => Walked,
): readonly Finding[] {
  const findings: Finding[] = [];
  let position = start;
  for (let turn = 0; turn < TURNS; turn++) {
    const news = atTurn(position);
    findings.push(...news.findings);
    const ended = endTurnAfter(position, news);
    if (Result.isFailure(ended))
      return [
        ...findings,
        {
          problem: "the turn doesn't end",
          question: position.actorId,
          after: [],
          detail: ended.failure,
        },
      ];
    const over = walk(ended.success);
    findings.push(...over.findings);
    const [next] = over.ends;
    if (next === undefined)
      return over.findings.length > 0
        ? findings
        : [
            ...findings,
            {
              problem: "the turn doesn't end",
              question: position.actorId,
              after: [],
              detail: "Its last questions lead nowhere.",
            },
          ];
    position = next.position;
  }
  return findings;
}

/**
 * A creature under Command or in fear has to act on it before its turn ends,
 * and that act can end the turn itself.
 */
function endTurnAfter(position: Position, { ends }: Walked): Played {
  const atOnce = endTurn(position);
  if (Result.isSuccess(atOnce)) return atOnce;
  for (const end of ends) {
    if (end.position.actorId !== position.actorId)
      return Result.succeed(end.position);
    const ended = endTurn(end.position);
    if (Result.isSuccess(ended)) return ended;
  }
  return atOnce;
}

const nameOf = ({ label, summary, subject }: Act): string =>
  [subject.tag, "command" in subject ? subject.command : "", label, summary]
    .join(" ")
    .replaceAll(/\d+/gu, "#");
