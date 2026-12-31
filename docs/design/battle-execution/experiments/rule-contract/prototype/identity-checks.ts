// What a question is, and what may not decide anything. run.ts plays it on the
// Core and on broken ones.
import { isDeepStrictEqual } from "node:util";
import type { Action, Answer, Instance, Opened, Question, Save } from "./core";
import { play } from "./frozen";
import { playable } from "./settings";
import { battle, documents, held, inputs, read, saved, take } from "./table";
import type { Core } from "./table";

export type Checked = Readonly<{ line: string; problem: string | undefined }>;

export function checkIdentity(core: Core): readonly Checked[] {
  const checked: Checked[] = [];
  const report = (ok: boolean, line: string, seen: unknown = "") => {
    checked.push({ line, problem: ok ? undefined : `${line}: ${seen}` });
  };
  /** Refused, and not a crash or a silent choice. */
  const refuses = (line: string, attempt: () => unknown) => {
    try {
      attempt();
      report(false, line, "it is accepted");
    } catch (error) {
      // By name, because a broken Core has a class of its own.
      report((error as Error).constructor.name === "Refused", line, error);
    }
  };
  const asked = (save: Save): Question => {
    const opened = core.open(save);
    if (opened.state !== "asks") throw new Error("Nothing is asked");
    return opened.question;
  };
  const answer = (save: Save, given: Answer) =>
    saved(core.submit(save, asked(save).id, given));
  const act = (save: Save, action: Action) =>
    saved(take(core, save, { action }));

  const mace = {
    attackBonus: 5,
    abilityModifier: 3,
    dice: { count: 1, sides: 6 },
    type: "bludgeoning",
    melee: true,
  } as const;
  const armed = { hp: 30, maxHp: 30, weapons: { mace } };
  const attack = (attacker: string, target: string): Action => ({
    kind: "attack",
    attacker,
    target,
    weapon: "mace",
  });

  // ---- The accepted history is part of a question ----

  {
    const wizard = { hp: 30, maxHp: 30, freeCastings: { shield: 1 } };
    const start = act(
      battle({
        creatures: { fighter: armed, wizard },
        rules: [held("wizard", "shield")],
      }),
      attack("fighter", "wizard"),
    );
    const eighteen = answer(start, [18]);
    const twenty = answer(start, [20]);
    report(
      asked(eighteen).about === "Shield" && asked(twenty).about === "Shield",
      "an 18 and a natural 20 both offer Shield",
    );
    report(
      asked(eighteen).id !== asked(twenty).id,
      "the two offers are two questions",
      asked(twenty).id,
    );
    refuses("a yes from the other branch", () =>
      core.submit(twenty, asked(eighteen).id, true),
    );
    // The same action from another world is another history.
    const hurt = act(
      battle({
        creatures: { fighter: armed, wizard: { ...wizard, hp: 3 } },
        rules: [held("wizard", "shield")],
      }),
      attack("fighter", "wizard"),
    );
    report(
      asked(start).id !== asked(hurt).id,
      "the same roll in another world is another question",
      asked(hurt).id,
    );
  }

  // ---- Two clauses of one instance ----

  {
    const twoDice = {
      id: "synthetic_two_dice",
      name: "Two Dice",
      srd: [{ quote: "", at: "synthetic" }],
      omits: [],
      statements: [4, 6].map((sides) => ({
        kind: "give",
        effect: {
          kind: "roll_with_die",
          on: ["attack_roll"],
          sign: "+",
          sides,
        },
      })),
    };
    let save = act(
      battle({
        creatures: { fighter: armed, goblin: { hp: 20, maxHp: 20, ac: 20 } },
        rules: [held("fighter", twoDice.id)],
        documents: [twoDice],
      }),
      attack("fighter", "goblin"),
    );
    try {
      save = answer(save, [10]);
      const first = asked(save);
      save = answer(save, [3]);
      const second = asked(save);
      report(
        first.kind === "roll" &&
          second.kind === "roll" &&
          isDeepStrictEqual([first.sides, second.sides].toSorted(), [4, 6]) &&
          first.id !== second.id,
        "two dice of one instance are two questions",
        second.id,
      );
      // 10 + 5 + 3 + 2 meets 20.
      save = answer(save, [2]);
      report(asked(save).about === "damage roll", "and both count");
    } catch (error) {
      report(false, "two dice of one instance are two questions", error);
    }
  }

  // ---- Names ----

  {
    const named = (attacker: string, target: string) => {
      const save = act(
        battle({
          creatures: { [attacker]: armed, [target]: armed },
          rules: [],
        }),
        attack(attacker, target),
      );
      return asked(save).id;
    };
    const path = (id: string) => {
      try {
        return JSON.stringify(JSON.parse(id).slice(1));
      } catch {
        return id;
      }
    };
    // Without the history, so that the names alone keep them apart.
    for (const [one, other] of [
      [
        ["a", "b attacks c"],
        ["a attacks b", "c"],
      ],
      [
        ['a","b', "c"],
        ["a", 'b","c'],
      ],
      [
        ["a > b", "c"],
        ["a", "b > c"],
      ],
    ])
      report(
        path(named(one[0], one[1])) !== path(named(other[0], other[1])),
        `${one.join(" / ")} is not ${other.join(" / ")}`,
      );
    const save = battle({ creatures: { fighter: armed }, rules: [] });
    for (const nobody of ["constructor", "toString", "__proto__", "nobody"])
      refuses(`an attack on ${nobody}, who is not there`, () =>
        core.open(act(save, attack("fighter", nobody))),
      );
    refuses("a weapon called toString", () =>
      core.open(
        act(
          battle({ creatures: { fighter: armed, goblin: armed }, rules: [] }),
          { ...attack("fighter", "goblin"), weapon: "toString" } as Action,
        ),
      ),
    );
  }

  // ---- Nothing is there twice ----

  {
    const creatures = { fighter: armed, wizard: armed };
    const twice: Instance[] = [
      held("wizard", "shield"),
      held("wizard", "shield"),
    ];
    refuses("two instances with one id", () =>
      core.open(battle({ creatures, rules: twice })),
    );
    const save = battle({ creatures, rules: [held("wizard", "shield")] });
    refuses("two rules with one id", () =>
      core.open({ ...save, rules: [...save.rules, save.rules[0]] }),
    );
    refuses("a creature twice in the order of turns", () =>
      core.open({
        ...save,
        world: { ...save.world, order: ["fighter", "wizard", "fighter"] },
      }),
    );
    refuses("a rule on nobody", () =>
      core.open(battle({ creatures, rules: [held("nobody", "shield")] })),
    );
    refuses("a creature twice in the text", () =>
      read('{"creatures":{"ann":{"hp":1},"bob":{"hp":2},"ann":{"hp":3}}}'),
    );
    report(
      isDeepStrictEqual(read('{"a":{"b":":"},"b":["a","a",{"b":1}]}'), {
        a: { b: ":" },
        b: ["a", "a", { b: 1 }],
      }),
      "the same key in two objects is no repetition",
    );
  }

  // ---- The order of keys, and of instances of one rule ----

  const backwards = (at: any): any =>
    Array.isArray(at)
      ? at.map(backwards)
      : typeof at === "object" && at !== null
        ? Object.fromEntries(
            Object.entries(at)
              .toReversed()
              .map(([key, value]) => [key, backwards(value)]),
          )
        : at;
  /** What the table sees, without the place of anything in an object or a set. */
  const plain = (opened: Opened) => ({
    ...opened,
    world: {
      ...opened.world,
      rules: opened.world.rules.toSorted((one, other) =>
        one.id < other.id ? -1 : 1,
      ),
    },
  });
  {
    const orders: readonly (readonly [string, (save: Save) => Save])[] = [
      ["every key of the save backwards", backwards],
      [
        "every instance in another place",
        (save) => ({
          ...save,
          world: { ...save.world, rules: save.world.rules.toReversed() },
          rules: save.rules.toReversed(),
        }),
      ],
      [
        "each instance first once",
        (save) => ({
          ...save,
          world: {
            ...save.world,
            rules: [
              ...save.world.rules.slice(1),
              ...save.world.rules.slice(0, 1),
            ],
          },
        }),
      ],
    ];
    for (const [what, change] of orders) {
      const different = playable.flatMap((scene) => {
        const { first, inputs: given } = play(core, scene);
        try {
          const [one, other] = [first, saved(change(first))].map((save) =>
            inputs(core, save, given).map(plain),
          );
          return isDeepStrictEqual(one, other) ? [] : [scene.id];
        } catch (error) {
          return [`${scene.id}: ${error}`];
        }
      });
      report(different.length === 0, `${what} changes nothing`, different);
    }
    // Backwards statements move the clauses, so only the play stays the same.
    const published = new Map(
      [...documents].map(([id, document]: [string, any]) => [
        id,
        JSON.parse(JSON.stringify(document), (key, value) =>
          key === "statements" ? value.toReversed() : value,
        ),
      ]),
    );
    const different = playable.flatMap(
      (scene) => play(core, scene, { published }).problem ?? [],
    );
    report(
      different.length === 0,
      "every rule with its statements backwards plays the same",
      different[0],
    );
  }
  return checked;
}
