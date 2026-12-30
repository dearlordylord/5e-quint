// A host that sends a call a second time, at every later point of a battle.
import { Schema } from "effect";
import { vi } from "vitest";
import type { Json, Table } from "./damage-reaction-table.test-support.ts";

/** A call that changed the battle, and what the battle waited for when it came. */
type SentCall = {
  readonly name: string;
  readonly args: Json;
  readonly question: string;
};

const READS = new Set(["discover_battle_acts", "create_play_session"]);
/**
 * On the regular surface an act that asks nothing, such as End Turn, names no
 * question. Its repeat is the same act once more, if the battle offers it.
 */
const ACT_WITHOUT_QUESTION = "resolve_battle_act";

const StandsSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({
          kind: Schema.String,
          holes: Schema.optionalKey(
            Schema.Array(
              Schema.Struct({
                kind: Schema.String,
                holeId: Schema.String,
                label: Schema.optionalKey(Schema.String),
              }),
            ),
          ),
          decisionHole: Schema.optionalKey(
            Schema.Struct({ holeId: Schema.String, trigger: Schema.String }),
          ),
        }),
      }),
      result: Schema.optionalKey(Schema.Struct({ tag: Schema.String })),
    }),
  }),
});

type Reply = Awaited<ReturnType<Table["call"]>>;

const wasTaken = ({ refused, json }: Reply): boolean =>
  !refused &&
  Schema.decodeUnknownSync(StandsSchema)(json).operation.result.result?.tag !==
    "invalid";

/** What the battle waits for: its open questions, or the next act. */
function openQuestion(json: unknown): string {
  const { kind, holes, decisionHole } =
    Schema.decodeUnknownSync(StandsSchema)(json).operation.result.envelope
      .frontier;
  if (decisionHole !== undefined)
    return `${decisionHole.trigger} (${decisionHole.holeId})`;
  return holes === undefined
    ? kind
    : holes.map((hole) => `${hole.kind} (${hole.holeId})`).join(" + ");
}

/** An earlier call that the tools took for the answer to a later question. */
export type TakenRepeat = {
  readonly call: string;
  /** What the call answered when the host sent it first. */
  readonly answered: string;
  /** What the battle asked when the host sent it again. */
  readonly takenFor: string;
};

/** Which earlier calls the host sends again, by what they answered and what is open. */
type Tries = (answered: string, open: string) => boolean;

/** The questions with one id, which a call for the first can answer. */
export const sameQuestion: Tries = (answered, open) => answered === open;

const REPEAT_TAKEN = "A repeated call was taken.";

/**
 * Plays the game and sends every earlier call again before each later one and
 * at the end. Each one that is taken is listed, and the game starts over
 * without it. The game itself fails if a refused repeat changed its questions.
 */
export async function repeatsTaken(
  play: (game: (table: Table) => Promise<void>) => Promise<void>,
  game: (table: Table) => Promise<void>,
  tries: Tries = () => true,
): Promise<readonly TakenRepeat[]> {
  const taken = new Map<string, TakenRepeat>();
  let isOver = false;
  while (!isOver) {
    try {
      await play(async (table) => {
        const sent: SentCall[] = [];
        let open = "acts";
        const call = table.call.bind(table);
        const sendsAgain = async () => {
          for (const [index, { name, args, question }] of sent.entries()) {
            const place = `${index} at ${sent.length}`;
            if (name === ACT_WITHOUT_QUESTION || taken.has(place)) continue;
            if (!tries(question, open)) continue;
            const reply = await call(name, args).catch((cause: unknown) => {
              throw new Error(
                `${name} for ${question} crashed when sent again at ${open}: ${JSON.stringify(args)}`,
                { cause },
              );
            });
            if (!wasTaken(reply)) continue;
            taken.set(place, {
              call: name,
              answered: question,
              takenFor: open,
            });
            throw new Error(REPEAT_TAKEN);
          }
        };
        vi.spyOn(table, "call").mockImplementation(async (name, args) => {
          if (READS.has(name)) return call(name, args);
          await sendsAgain();
          const reply = await call(name, args);
          if (wasTaken(reply)) {
            sent.push({ name, args, question: open });
            open = openQuestion(reply.json);
          }
          return reply;
        });
        await game(table);
        await sendsAgain();
      });
      isOver = true;
    } catch (error) {
      if (!(error instanceof Error) || error.message !== REPEAT_TAKEN)
        throw error;
    }
  }
  return [...taken.values()];
}
