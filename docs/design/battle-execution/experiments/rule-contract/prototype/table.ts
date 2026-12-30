// The table's side: which rules lie on it, and playing on from a save.
import { readdirSync, readFileSync } from "node:fs";
import type { Action, Answer, Save } from "./core";

export type Core = typeof import("./core");
export type Input =
  | Readonly<{ answer: Answer; to: string }>
  | Readonly<{ action: Action }>
  | Readonly<{ sight: Readonly<{ of: string; cannotSee: readonly string[] }> }>
  | Readonly<{ turn: string }>;

const here = new URL(".", import.meta.url);
const folders = { rules: "the five", neighbours: "their neighbours" };
export const documents: ReadonlyMap<string, unknown> = new Map(
  Object.keys(folders).flatMap((folder) =>
    readdirSync(new URL(`${folder}/`, here)).map((file) => {
      const text = readFileSync(new URL(`${folder}/${file}`, here), "utf8");
      const document = JSON.parse(text);
      return [document.id, document] as const;
    }),
  ),
);

/** Text only. Nothing that lived in the last step can reach the next one. */
export const saved = (save: Save): Save => JSON.parse(JSON.stringify(save));

/** One input from the table. Between actions the table may restate its facts. */
export function take(core: Core, save: Save, input: Input): Save {
  if ("answer" in input) return core.submit(save, input.to, input.answer);
  const now = core.open(save);
  if (now.state === "asks") throw new Error(`Still open: ${now.question.id}`);
  const { world } = now;
  if ("action" in input)
    return { ...save, world, action: input.action, answers: {} };
  if ("turn" in input) world.turn = input.turn;
  else world.creatures[input.sight.of].cannotSee = input.sight.cannotSee;
  // Standing still is the action that changes nothing.
  const [who] = world.order;
  const action = { kind: "move", who, to: world.creatures[who].at } as const;
  return { ...save, world, action, answers: {} };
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
