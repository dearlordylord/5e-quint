// Plays the scenes of this experiment. It asks and compares as `playOwn` of the
// prototype does, and can also look at the table while a question is open.
import { isDeepStrictEqual } from "node:util";
import { unitOf } from "../from-surface/records";
import { battle, documents, saved, take } from "../prototype/table";
import type { Core } from "../prototype/table";
import type { Answer, Instance, Question, Save } from "../prototype/world";
import type { UnreadScene } from "./scenes";
import { ruleOf } from "./split";

/** The published rules, with these Units split and in place of any other text. */
export function published(ids: readonly string[]) {
  const rules = new Map<string, unknown>(documents);
  for (const id of ids) rules.set(id, ruleOf(unitOf(id)));
  return rules;
}
export type Asked = Readonly<{
  save: Save;
  question: Question;
  answer: Answer;
}>;
export type Played = Readonly<{
  problem?: string;
  asked: readonly Asked[];
  last: Save;
}>;
const DERIVED = [
  "maximum",
  "conditions",
  "speed",
  "climbSpeed",
  "armorClass",
  "concentratesOn",
];

/** The battle of this scene before its first action. */
export const first = (
  scene: UnreadScene,
  rules: ReadonlyMap<string, unknown>,
  installed: readonly Instance[] = scene.rules,
) =>
  battle({
    creatures: scene.creatures,
    order: Object.keys(scene.creatures).filter((id) => id !== "sphere"),
    rules: installed,
    published: rules,
    ...(scene.documents ? { documents: scene.documents } : {}),
    ...(scene.reading ? { reading: scene.reading } : {}),
  });

export function play(
  core: Core,
  scene: UnreadScene,
  rules: ReadonlyMap<string, unknown>,
  installed: readonly Instance[] = scene.rules,
): Played {
  const asked: Asked[] = [];
  let save = first(scene, rules, installed);
  const look = (key: string) => {
    const { world } = core.open(save);
    if (key === "begun")
      return world.rules
        .filter(({ at }) => at)
        .map(({ rule }) => rule)
        .toSorted();
    const [id, field] = key.split(".");
    return DERIVED.includes(field)
      ? (core.look({ world, rules: save.rules }, id) as any)[field]
      : (world.creatures[id] as any)[field];
  };
  const differs = (what: string, seen: unknown, expected: unknown) =>
    isDeepStrictEqual(seen, expected)
      ? undefined
      : `${scene.id} after ${asked.length} questions: ${what} is ${JSON.stringify(seen)}, not ${JSON.stringify(expected)}`;
  const all = (those: Readonly<Record<string, unknown>>) =>
    Object.entries(those)
      .map(([key, expected]) => differs(key, look(key), expected))
      .find((one) => one !== undefined);
  const step = (step: UnreadScene["steps"][number]): string | undefined => {
    if ("sees" in step) return all(step.sees);
    const now = core.open(save);
    const question = now.state === "asks" ? now.question : undefined;
    if ("asks" in step) {
      const seen = question && [question.about, question.decider];
      const problem = differs("the question", seen, step.asks);
      if (problem) return problem;
      const { answer: given } = step;
      let answer = given;
      if (question!.kind === "choose" || question!.kind === "choose_some") {
        const { among } = question!;
        const labels = among.map(({ label }) => label).toSorted();
        const offered = differs("what is offered", labels, step.options);
        if (offered) return offered;
        const idOf = (wanted: unknown) =>
          among.find(({ label }) => label === wanted)!.id;
        answer = Array.isArray(given) ? given.map(idOf) : idOf(given);
      }
      asked.push({ save, question: question!, answer });
      save = saved(take(core, save, { answer, to: question!.id }));
      return undefined;
    }
    if (question) return differs("the open question", question.about, "none");
    if ("round" in step) {
      const { world } = now;
      world.round = step.round;
      save = saved({
        ...{ ...save, world, action: { kind: "nothing" }, answers: [] },
      });
    } else if ("turn" in step) save = saved(take(core, save, step));
    else if ("uses" in step) {
      const { who, uses, among } = step;
      const at = { world: now.world, rules: save.rules };
      const options = core.options(at, who);
      const names = options.map(({ name }) => name).toSorted();
      const problem = differs(`what ${who} may use`, names, among);
      if (problem) return problem;
      const option = options.find(({ name }) => name === uses)!.id;
      save = saved(take(core, save, { action: { kind: "use", who, option } }));
    } else if ("refused" in step) {
      try {
        core.open(take(core, save, { action: step.refused }));
      } catch (error) {
        if (error instanceof core.Refused) return undefined;
        throw error;
      }
      return differs("an impossible action", "accepted", "refused");
    } else save = saved(take(core, save, { action: step }));
    return undefined;
  };
  for (const one of scene.steps) {
    const problem = step(one);
    if (problem) return { problem, asked, last: save };
  }
  const last = core.open(save);
  const problem =
    last.state === "asks"
      ? differs("the open question", last.question.about, "none")
      : all(scene.end);
  return { ...(problem ? { problem } : {}), asked, last: save };
}
