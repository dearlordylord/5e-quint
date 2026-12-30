// Every scene with its judge, and the checks that the prototype's judges don't
// have. Each judge returns a problem, or nothing. All frozen values come from
// unedited files.
import { isDeepStrictEqual } from "node:util";
import { own, wrongAnswerProblems } from "../prototype/controls";
import { play } from "../prototype/frozen";
import { checkIdentity } from "../prototype/identity-checks";
import { lawScenes } from "../prototype/law-scenes";
import { ownScenes } from "../prototype/own-scenes";
import type { OwnScene } from "../prototype/own-scenes";
import { furtherScenes, scenes } from "../prototype/settings";
import type { Scene } from "../prototype/settings";
import { battle, saved, take } from "../prototype/table";
import type { Core } from "../prototype/table";
import type { Question, Save } from "../prototype/world";
import { criticalScenes, laterNativeAttack } from "./critical-scenes";
import { battleWith } from "./fake-host";
import type { HostOptions } from "./fake-host";
import type { KernelOf } from "./host";
import { nativeArmorClass, nativeAttack } from "./native";

/** The judges use only these five members of the prototype's Core. */
export const asCore = (kernelOf: KernelOf, options?: HostOptions) =>
  battleWith(kernelOf, options) as unknown as Core;

export type Asked = Readonly<{ save: Save; question: Question }>;
export type Judged = Readonly<{
  problem: string | undefined;
  questions: readonly Question[];
}>;
export type Judge = Readonly<{
  id: string;
  /** Plays the scene, with its rules installed in this order. */
  judge: (core: Core, order?: (count: number) => readonly number[]) => Judged;
}>;

/** A scene in the second author's form, with every question that it asked. */
const ofOwn = (scene: OwnScene): Judge => ({
  id: scene.id,
  judge(core, order) {
    const questions: Question[] = [];
    const listening = {
      ...core,
      submit(save: Save, id: string, answer: unknown) {
        const now = core.open(save);
        if (now.state === "asks") questions.push(now.question);
        return core.submit(save, id, answer);
      },
    } as unknown as Core;
    const rules = order?.(scene.rules.length).map((at) => scene.rules[at]);
    return { problem: own(listening, scene, rules), questions };
  },
});
const ofFrozen = (scene: Scene): Judge => ({
  id: scene.id,
  judge(core, order) {
    const names = [
      ...new Set(play(core, scene).first.world.rules.map(({ rule }) => rule)),
    ];
    const setup = order && {
      installed: order(names.length).map((at) => names[at]),
    };
    const { problem, asked } = play(core, scene, setup);
    return { problem, questions: asked.map(({ question }) => question) };
  },
});

export const groups: Readonly<Record<string, readonly Judge[]>> = {
  "frozen fight": scenes.map(ofFrozen),
  "further rules": furtherScenes.map(ofFrozen),
  "first author's": ownScenes.map(ofOwn),
  laws: lawScenes.map(ofOwn),
  critical: criticalScenes.map(ofOwn),
};
export const every: readonly Judge[] = Object.values(groups).flat();

/** Plays a critical scene to its end and returns the save. */
export function criticalSave(core: Core, id: string): Save {
  const scene = criticalScenes.find((one) => one.id === id)!;
  let save = battle({ creatures: scene.creatures, rules: scene.rules });
  for (const step of scene.steps) {
    const now = core.open(save);
    if ("asks" in step) {
      if (now.state !== "asks") throw new Error(`${id} asks nothing`);
      save = saved(core.submit(save, now.question.id, step.answer));
    } else save = saved(take(core, save, { action: step as never }));
  }
  return save;
}

/** The strongest counterexample: a later attack without the kernel. */
export function laterNativeAttackProblem(core: Core): string | undefined {
  const { id, first, target, ...expected } = laterNativeAttack;
  const see = (
    save: Save,
    those: (typeof expected)["inTheSameTurn" | "fromTheStartOfTheNextTurn"],
  ) => {
    // The battle's own record, as it would be saved, and no rule beside it.
    const { world } = saved({
      ...save,
      world: core.open(save).world,
      rules: [],
    });
    for (const { ac, hits, ...roll } of those) {
      const seen = nativeAttack(world, target, roll);
      if (!isDeepStrictEqual(seen, { ac, hits }))
        return `${id}: ${roll.total} against ${JSON.stringify(seen)}, not ${JSON.stringify({ ac, hits })}`;
    }
    return undefined;
  };
  let save = criticalSave(core, first);
  const problem = see(save, expected.inTheSameTurn);
  if (problem) return problem;
  save = saved(take(core, save, { action: { kind: "end_turn" } }));
  return see(save, expected.fromTheStartOfTheNextTurn);
}

/** Until a casting has succeeded, only the open action knows of its price. */
export function uncommittedProblem(core: Core): string | undefined {
  const id = "counterspell-on-the-shield-of-a-rogue";
  const scene = criticalScenes.find((one) => one.id === id)!;
  let save = battle({ creatures: scene.creatures, rules: scene.rules });
  const seen: unknown[] = [];
  const see = () => {
    const now = core.open(save);
    const { armorClass } = core.look(
      { world: now.world, rules: save.rules },
      "rogue",
    );
    const { slots, reaction } = now.world.creatures.rogue;
    const committed = save.world.creatures.rogue.reaction;
    seen.push({ armorClass, slots, reaction, committed });
    if (now.state !== "asks") throw new Error(`${id} asks nothing`);
    return now.question.id;
  };
  save = saved(take(core, save, { action: scene.steps[0] as never }));
  save = saved(core.submit(save, see(), [7]));
  save = saved(core.submit(save, see(), true));
  // Counterspell is offered while the Shield is only proposed.
  save = saved(core.submit(save, see(), true));
  save = saved(core.submit(save, see(), [20]));
  // The save was made, so Shield is cast. 12 misses 15 and the action is over.
  const { armorClass } = core.look(
    { world: core.open(save).world, rules: save.rules },
    "rogue",
  );
  seen.push(armorClass);
  const before = {
    armorClass: 10,
    slots: { 1: 1 },
    reaction: true,
    committed: true,
  };
  const paid = { ...before, reaction: false };
  const expected = [before, before, paid, paid, 15];
  return isDeepStrictEqual(seen, expected)
    ? undefined
    : `uncommitted-shield: ${JSON.stringify(seen)}`;
}

export const nativeArmorClassAgrees = (core: Core, save: Save) => {
  const { world } = core.open(save);
  return Object.keys(world.creatures).flatMap((id) => {
    const native = nativeArmorClass(world, id);
    const { armorClass } = core.look({ world, rules: save.rules }, id);
    return native === armorClass ? [] : [`${id}: ${native} and ${armorClass}`];
  });
};

/** The checks that are no scenes. */
export const others: readonly Readonly<{
  id: string;
  judge: (core: Core) => string | undefined;
}>[] = [
  { id: "frozen wrong answers", judge: (core) => wrongAnswerProblems(core)[0] },
  { id: laterNativeAttack.id, judge: laterNativeAttackProblem },
  { id: "uncommitted-shield", judge: uncommittedProblem },
  {
    id: "identity",
    judge: (core) =>
      checkIdentity(core).find(({ problem }) => problem)?.problem,
  },
];
