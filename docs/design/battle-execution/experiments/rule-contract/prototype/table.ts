// The table's side: which rules lie on it, and playing on from a save.
import { readdirSync, readFileSync } from "node:fs";
import { Refused } from "./core";
import type {
  Action,
  Answer,
  ConcentrationReading,
  Creature,
  Instance,
  Save,
} from "./core";

export type Core = typeof import("./core");
export type Input =
  | Readonly<{ answer: Answer; to: string }>
  | Readonly<{ action: Action }>
  | Readonly<{ sight: Readonly<{ of: string; cannotSee: readonly string[] }> }>
  | Readonly<{ turn: string }>;

/** Reads JSON and refuses a key that an object has twice. JSON.parse keeps one. */
export function read(text: string): any {
  const keys: Set<string>[] = [];
  let last = "";
  for (const [token] of text.matchAll(/"(?:[^"\\]|\\.)*"|[{}:]/g)) {
    if (token === "{") keys.push(new Set());
    else if (token === "}") keys.pop();
    else if (token !== ":") last = JSON.parse(token);
    else if (keys.at(-1)!.has(last)) throw new Refused(`Twice: ${last}`);
    else keys.at(-1)!.add(last);
  }
  return JSON.parse(text);
}

const here = new URL(".", import.meta.url);
const folders = {
  rules: "the five",
  neighbours: "their neighbours",
  further: "the ten hard ones, but Great Weapon Fighting and Hellish Rebuke",
};
export const documents: ReadonlyMap<string, unknown> = new Map();
for (const folder of Object.keys(folders))
  for (const file of readdirSync(new URL(`${folder}/`, here))) {
    const document = read(
      readFileSync(new URL(`${folder}/${file}`, here), "utf8"),
    );
    if (documents.has(document.id)) throw new Error(`Twice: ${document.id}`);
    (documents as Map<string, unknown>).set(document.id, document);
  }

/** Text only. Nothing that lived in the last step can reach the next one. */
export const saved = (save: Save): Save => read(JSON.stringify(save));

/** Every place where a rule begins something. */
export function placesIn(document: unknown): readonly string[] {
  const find = (at: any, path: string): string[] =>
    typeof at !== "object" || at === null
      ? []
      : at.kind === "begin"
        ? [path]
        : Object.entries(at).flatMap(([key, value]) =>
            find(value, `${path}/${key}`),
          );
  return find(document, "");
}
export const held = (on: string, rule: string, item?: string): Instance => ({
  id: item ? `${on}'s ${rule} of the ${item}` : `${on}'s ${rule}`,
  rule,
  at: "",
  on,
  ...(item ? { item } : {}),
});
/** What a rule has begun in the one of its places that contains this text. */
export function begunIn(
  rule: string,
  where: string,
  on: string,
  source: string,
  rounds: number,
  document = documents.get(rule),
): Instance {
  const [at, another] = placesIn(document).filter((place) =>
    place.includes(where),
  );
  if (!at || another)
    throw new Error(`${rule} doesn't begin one thing: ${at}, ${another}`);
  return {
    id: `${source}'s ${rule} on ${on}`,
    ...{ rule, at, on, source },
    until: { turnOf: source, fromRound: rounds },
    ...(rounds === 10 ? { concentration: true } : {}),
  };
}
export const begun = (
  rule: string,
  on: string,
  source: string,
  rounds: number,
) => begunIn(rule, "", on, source, rounds);

export const creature = (given: Partial<Creature>): Creature => ({
  kind: "character",
  humanoid: true,
  size: "large_or_smaller",
  hp: 1,
  maxHp: 1,
  temporaryHp: 0,
  dead: false,
  knockedOut: false,
  deathSaveFailures: 0,
  ac: 10,
  saves: {},
  slots: {},
  freeCastings: {},
  uses: {},
  reaction: true,
  bonusAction: true,
  weapons: {},
  speed: 30,
  prone: false,
  at: [0, 0],
  cannotSee: [],
  ...given,
});

/** What is counted within one turn. */
export const newTurn = {
  castWithSlot: [],
  usedThisTurn: [],
  moved: 0,
  dashes: 0,
};
/** A battle before its first action. The first creature has the turn. */
export function battle(setup: {
  creatures: Readonly<Record<string, Partial<Creature>>>;
  rules: readonly Instance[];
  documents?: readonly unknown[];
  published?: ReadonlyMap<string, unknown>;
  reading?: ConcentrationReading;
  order?: readonly string[];
}): Save {
  const order = setup.order ?? Object.keys(setup.creatures);
  return saved({
    world: {
      ...{ settled: 0, round: 1, order, turn: order[0] },
      ...newTurn,
      creatures: Object.fromEntries(
        Object.entries(setup.creatures).map(([id, given]) => [
          id,
          creature(given),
        ]),
      ),
      rules: [...setup.rules],
    },
    rules: [
      ...(setup.published ?? documents).values(),
      ...(setup.documents ?? []),
    ],
    concentration: setup.reading ?? "save_first",
    action: { kind: "nothing" },
    answers: [],
  });
}

/** One input from the table. Between actions the table may restate its facts. */
export function take(core: Core, save: Save, input: Input): Save {
  if ("answer" in input) return core.submit(save, input.to, input.answer);
  const now = core.open(save);
  if (now.state === "asks") throw new Error(`Still open: ${now.question.id}`);
  const { world } = now;
  if ("action" in input)
    return { ...save, world, action: input.action, answers: [] };
  if ("turn" in input) Object.assign(world, newTurn, { turn: input.turn });
  else world.creatures[input.sight.of].cannotSee = input.sight.cannotSee;
  return { ...save, world, action: { kind: "nothing" }, answers: [] };
}

/** Everything the table sees from this save on, one entry for each input. */
export function inputs(core: Core, save: Save, rest: readonly Input[]) {
  const seen = [core.open(save)];
  for (const input of rest) {
    save = saved(take(core, save, input));
    seen.push(core.open(save));
  }
  return seen;
}
