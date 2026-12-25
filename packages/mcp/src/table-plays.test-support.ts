// What a test plays through the MCP tools, read from the calls and answers
// themselves. A test can't say that it played a record: an offered act names its
// record, and it counts once the act is over and the battle has ended.
import { basename, join, relative, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { Option, Schema } from "effect";
import { type RunnerTestSuite, beforeAll, expect, test } from "vitest";
import type { Surface } from "./surface-connection.test-support.ts";

type Json = Readonly<Record<string, unknown>>;

/** Where a record has its consequence: in a battle or on the changed sheet. */
type Place = "battle" | "sheet";

/**
 * A record without an act of its own, such as a Resistance, shows as a
 * difference: the same thing happens to a character who has it and to one who
 * doesn't.
 */
export type Difference = {
  readonly unitId: string;
  readonly place: Place;
  /** Which profiles of the claim show, if it has several in this place. */
  readonly profileIds?: readonly string[];
  readonly withRecord: unknown;
  readonly withoutRecord: unknown;
};

type Play =
  | {
      readonly by: "act";
      readonly unitId: string;
      readonly place: "battle";
    }
  | ({ readonly by: "difference" } & Difference);

const JsonRecord = Schema.Record(Schema.String, Schema.Unknown);
const PresentationSchema = Schema.Struct({
  unitId: Schema.optionalKey(Schema.String),
  invocation: Schema.optionalKey(Schema.Struct({ spellId: Schema.String })),
});
const AnsweredSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      result: Schema.optionalKey(Schema.Struct({ tag: Schema.String })),
      envelope: Schema.Struct({
        frontier: Schema.Struct({
          kind: Schema.String,
          acts: Schema.optionalKey(
            Schema.Array(
              Schema.Struct({
                label: Schema.String,
                subject: JsonRecord,
                presentation: PresentationSchema,
              }),
            ),
          ),
          choices: Schema.optionalKey(
            Schema.Array(
              Schema.Struct({
                choice: JsonRecord,
                presentation: Schema.optionalKey(PresentationSchema),
              }),
            ),
          ),
        }),
      }),
    }),
  }),
  chatGptBattleOperations: Schema.optionalKey(
    Schema.Struct({
      acts: Schema.optionalKey(
        Schema.Array(
          Schema.Struct({
            label: Schema.String,
            readyCalls: Schema.optionalKey(
              Schema.Array(Schema.Struct({ arguments: JsonRecord })),
            ),
            // An act that waits for a fact of the table has its key here.
            arguments: Schema.optionalKey(JsonRecord),
          }),
        ),
      ),
    }),
  ),
});
const TakenChoiceSchema = Schema.Struct({
  fill: Schema.Struct({
    value: Schema.Struct({
      kind: Schema.Literal("resolve"),
      choice: Schema.Struct({
        kind: Schema.String,
        procedureRef: Schema.optionalKey(Schema.Unknown),
        selection: Schema.optionalKey(JsonRecord),
      }),
    }),
  }),
});

/** An offer that names its record, and whether a call takes it. */
type Offer = {
  readonly unitId: string;
  readonly isTakenBy: (args: Json) => boolean;
};

function offersOf(answer: typeof AnsweredSchema.Type): readonly Offer[] {
  const { acts = [], choices = [] } = answer.operation.result.envelope.frontier;
  const calls = answer.chatGptBattleOperations?.acts;
  if (
    calls !== undefined &&
    !isDeepStrictEqual(
      calls.map(({ label }) => label),
      acts.map(({ label }) => label),
    )
  )
    throw new Error("The ChatGPT tools list other acts than the battle does.");
  return [
    ...acts.flatMap(({ subject, presentation }, index) =>
      recordOf(presentation).map((unitId) => ({
        unitId,
        isTakenBy: (args: Json) =>
          isDeepStrictEqual(args.subject, subject) ||
          (args.actKey !== undefined &&
            keysOf(calls?.[index]).includes(args.actKey)),
      })),
    ),
    ...choices.flatMap(({ choice, presentation }) =>
      recordOf(presentation).map((unitId) => ({
        unitId,
        isTakenBy: (args: Json) => takesChoice(args, choice),
      })),
    ),
  ];
}

type ChatGptAct = NonNullable<
  NonNullable<(typeof AnsweredSchema.Type)["chatGptBattleOperations"]>["acts"]
>[number];
const keysOf = (act: ChatGptAct | undefined): readonly unknown[] => [
  act?.arguments?.actKey,
  ...(act?.readyCalls ?? []).map((call) => call.arguments.actKey),
];

const recordOf = (
  presentation: typeof PresentationSchema.Type | undefined,
): readonly string[] => {
  const unitId = presentation?.unitId ?? presentation?.invocation?.spellId;
  return unitId === undefined ? [] : [unitId];
};

function takesChoice(args: Json, offered: Json): boolean {
  const taken = Option.getOrUndefined(
    Schema.decodeUnknownOption(TakenChoiceSchema)(args),
  )?.fill.value.choice;
  const subject = Option.getOrUndefined(
    Schema.decodeUnknownOption(JsonRecord)(offered.subject),
  );
  return (
    taken !== undefined &&
    subject !== undefined &&
    taken.kind === subject.command &&
    isDeepStrictEqual(
      taken.procedureRef ?? taken.selection?.procedureRef,
      subject.procedureRef,
    )
  );
}

/** Follows one client's calls and keeps what they played. */
export class PlayObserver {
  readonly #surface: Surface;
  #offers: readonly Offer[] = [];
  /** Taken, and not over yet. */
  #open: readonly Play[] = [];
  /** Over, in a battle that hasn't ended yet. */
  #inBattle: readonly Play[] = [];

  constructor(surface: Surface) {
    this.#surface = surface;
  }

  answered(name: string, args: Json, content: unknown): void {
    if (name === "end_battle") {
      for (const play of this.#inBattle) keep(play, this.#surface);
      this.#offers = [];
      this.#open = [];
      this.#inBattle = [];
      return;
    }
    if (name === "cancel_battle_action") this.#open = [];
    const decoded = Schema.decodeUnknownOption(AnsweredSchema)(content);
    if (Option.isNone(decoded)) return;
    const { result, envelope } = decoded.value.operation.result;
    if (result?.tag === "invalid") return;
    this.#open = [
      ...this.#open,
      ...this.#offers
        .filter(({ isTakenBy }) => isTakenBy(args))
        .map(({ unitId }) => ({ by: "act", unitId, place: "battle" }) as const),
    ];
    if (envelope.frontier.kind === "acts") {
      this.#inBattle = [...this.#inBattle, ...this.#open];
      this.#open = [];
    }
    this.#offers = offersOf(decoded.value);
  }

  shows(difference: Difference): void {
    const { unitId, withRecord, withoutRecord } = difference;
    if (isDeepStrictEqual(withRecord, withoutRecord))
      throw new Error(`${unitId} makes no difference.`);
    const play = { by: "difference", ...difference } as const;
    if (difference.place === "sheet") keep(play, this.#surface);
    else this.#inBattle = [...this.#inBattle, play];
  }
}

type Kept = Map<string, { play: Play; surfaces: Set<Surface> }>;
/** What the running test file has played, if it goes on record. */
let onRecord: Kept | undefined;

const listed = (kept: Kept) =>
  [...kept]
    .sort(([left], [right]) => (left < right ? -1 : 1))
    .map(([, { play, surfaces }]) => ({
      ...play,
      surfaces: [...surfaces].sort(),
    }));

/** What a game that isn't put on record plays. */
export function playsIn(game: () => void) {
  const before = onRecord;
  const kept: Kept = new Map();
  onRecord = kept;
  try {
    game();
  } finally {
    onRecord = before;
  }
  return listed(kept);
}

function keep(play: Play, surface: Surface): void {
  const key = JSON.stringify(play);
  const kept = onRecord?.get(key) ?? { play, surfaces: new Set() };
  kept.surfaces.add(surface);
  onRecord?.set(key, kept);
}

const hasSkipped = ({ tasks }: RunnerTestSuite): boolean =>
  tasks.some((task) =>
    task.type === "suite" ? hasSkipped(task) : task.mode === "skip",
  );

const ROOT = resolve(import.meta.dirname, "../../..");
const PLAYS = join(ROOT, "plans/unit-profile-coverage/plays");

/**
 * Compares what this file's tests played with the committed record, which
 * `vitest run <file> -u` rewrites. Stands last in the file, since it reads what
 * the tests before it did.
 */
export function playsGoOnRecord(testPath: string): void {
  beforeAll(() => {
    onRecord = new Map();
  });
  test("what this file plays is on record", async ({ task }) => {
    const plays = listed(onRecord ?? new Map());
    onRecord = undefined;
    if (hasSkipped(task.file))
      throw new Error("A part of the file plays a part. Run the whole file.");
    expect(plays).not.toEqual([]);
    await expect(
      `${JSON.stringify({ testPath: relative(ROOT, testPath), plays }, null, 2)}\n`,
    ).toMatchFileSnapshot(
      join(PLAYS, `${basename(testPath, ".test.ts")}.json`),
    );
  });
}
