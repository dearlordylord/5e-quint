// Expected numbers, by hand. The mover has 22 HP and AC 13. The spikes deal
// 2 + 2, the Ogre's Greatclub 2 + 2 + 4, each Ray 3. A Ray rolls 13: it hits AC
// 13 and misses AC 18, which Shield gives ("a +5 bonus to AC, including against
// the triggering attack", .references/srd-5.2.1/spells.md, Shield).
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import type { CombatantId } from "./identity.ts";
import {
  REFUSED,
  firstRay,
  mover,
  nativeReleases,
  ogre,
  replayed,
  seat,
  secondRay,
  selectedImplementation,
  waits,
  watchNativeReleases,
  type Selected,
  type Selection,
  type Table,
} from "./selected-release-route.test-support.ts";

watchNativeReleases();

const implementationId = "selected-release/ray";
const selectionOf = (selected: Selected | undefined): Selection =>
  new Map(
    selected === undefined
      ? []
      : [
          [firstRay, selected],
          [secondRay, selected],
        ],
  );

const offered = (trigger: string, ...responders: readonly CombatantId[]) =>
  `${trigger}: ${responders.join()}`;
const SHIELD = offered("attackHit", mover);

type Step = {
  readonly step: string;
  readonly take: (table: Table) => void;
  /** The question that the step leads to, and the mover's HP then. */
  readonly asks: string;
  readonly hp: number;
  /** The answer to a window that the release itself opened. */
  readonly closesWindow?: true;
};

/** One Ray at a mover who does not use Shield, up to the roll of its damage. */
const ray = (caster: CombatantId, hp: number, window: string): Step[] => [
  {
    step: "release",
    take: (table) => table.react(caster, "releaseReadiedSpell"),
    asks: "targetChoice",
    hp,
  },
  {
    step: "target",
    take: (table) => table.aimRay(caster),
    asks: "attackRoll",
    hp,
  },
  { step: "attack roll", take: (table) => table.attack(), asks: window, hp },
];
const unshielded = (hp: number): Step => ({
  step: "no Shield",
  take: (table) => table.decline(mover),
  asks: "rolledDice",
  hp,
  closesWindow: true,
});
const hurt = (asks: string, hp: number): Step => ({
  step: "Ray damage",
  take: (table) => table.roll(3),
  asks,
  hp,
});
const named = (depth: string, steps: readonly Step[]) =>
  steps.map((step) => ({ ...step, step: `${depth}: ${step.step}` }));

type Scene = {
  readonly scene: string;
  readonly secondWaitsFor?: "attackHit";
  readonly root: (table: Table) => void;
  readonly asks: string;
  readonly hp: number;
  readonly steps: readonly Step[];
  /** What is left of the Move, and the HP that the mover keeps. */
  readonly ends?: (table: Table) => void;
  readonly finalHp: number;
};

const spikes = (table: Table) => {
  table.walk(false);
  table.roll(2, 2);
};
const declinedOgre = (table: Table) => {
  table.walk(true);
  table.decline(ogre);
  table.roll(2, 2);
};
const struck = (table: Table) => {
  table.walk(true);
  table.greatclub(7);
  expect(table.outcome()).toBe(SHIELD);
  table.decline(mover);
  table.roll(2, 2);
};
const spikesLeft = (table: Table) => table.roll(2, 2);

/** The second Ray answers the damage of the first, inside its release. */
const rayAfterRay = (hp: number, ends: string): Step[] => [
  ...named("first Ray", [
    ...ray(firstRay, hp, SHIELD),
    unshielded(hp),
    hurt(offered("afterDamage", secondRay), hp - 3),
  ]),
  ...named("second Ray", [
    ...ray(secondRay, hp - 3, SHIELD),
    unshielded(hp - 3),
    hurt(ends, hp - 6),
  ]),
];

const BOTH = offered("afterDamage", firstRay, secondRay);
const SCENES: readonly Scene[] = [
  {
    scene: "directly after the spikes",
    root: spikes,
    asks: BOTH,
    hp: 18,
    steps: rayAfterRay(18, "settled"),
    finalHp: 12,
  },
  {
    scene: "after a declined Opportunity Attack",
    root: declinedOgre,
    asks: BOTH,
    hp: 18,
    steps: rayAfterRay(18, "settled"),
    finalHp: 12,
  },
  {
    scene: "at the damage of an Opportunity Attack",
    root: struck,
    asks: BOTH,
    hp: 14,
    steps: rayAfterRay(14, "rolledDice"),
    ends: spikesLeft,
    finalHp: 4,
  },
  {
    scene: "against Shield",
    root: spikes,
    asks: BOTH,
    hp: 18,
    steps: named("first Ray", [
      ...ray(firstRay, 18, SHIELD),
      {
        step: "Shield",
        take: (table) => table.react(mover, "castTriggeredReactionSpell"),
        asks: offered("afterDamage", secondRay),
        hp: 18,
        closesWindow: true,
      },
    ]),
    ends: (table) => table.decline(secondRay),
    finalHp: 18,
  },
  {
    scene: "with the second Ray at the hit of the first",
    secondWaitsFor: "attackHit",
    root: spikes,
    asks: offered("afterDamage", firstRay),
    hp: 18,
    steps: [
      ...named(
        "first Ray",
        ray(firstRay, 18, offered("attackHit", secondRay, mover)),
      ),
      ...named("second Ray", [
        ...ray(secondRay, 18, SHIELD),
        unshielded(18),
        hurt(SHIELD, 15),
      ]),
      ...named("first Ray", [unshielded(15), hurt("settled", 12)]),
    ],
    finalHp: 12,
  },
];

const IMPLEMENTATIONS = {
  "that waits for its windows": waits,
  "that the runtime replays": replayed,
} as const;
const styles = Object.keys(IMPLEMENTATIONS) as (keyof typeof IMPLEMENTATIONS)[];

/** Where the game is saved and opened again: before each answer of these steps. */
const PLAYS = [
  { play: "live", restored: undefined },
  { play: "restored throughout the first Ray", restored: "first Ray" },
  { play: "restored throughout the second Ray", restored: "second Ray" },
] as const;
const playsOf = <S extends Scene>(scene: S) =>
  PLAYS.filter(
    ({ restored }) =>
      restored === undefined ||
      scene.steps.some(({ step }) => step.startsWith(restored)),
  ).map((play) => ({ ...scene, ...play }));
const PAUSES = [
  { pause: "live", reopens: false },
  { pause: "restored", reopens: true },
];

/** The style of an implementation that can play the scene to its end. */
const playable = SCENES.flatMap((scene) =>
  styles
    .filter(
      (style) =>
        scene.secondWaitsFor === undefined ||
        style === "that waits for its windows",
    )
    .map((style) => ({ ...scene, style })),
);

/** Every step that asks the implementation, with the implementation refusing it. */
const refusals = playable.flatMap((game) =>
  game.steps.flatMap((refused, index) =>
    // One that waits goes on by itself once its own window has closed.
    game.style === "that waits for its windows" && refused.closesWindow === true
      ? []
      : PAUSES.map((pause) => ({ ...game, ...pause, index, refused })),
  ),
);

function openScene(scene: Scene, selected: Selected | undefined) {
  const table = seat(selectionOf(selected), [
    [firstRay, "afterDamage"],
    [secondRay, scene.secondWaitsFor ?? "afterDamage"],
  ]);
  scene.root(table);
  expect({ asks: table.outcome(), hp: table.view().hp }).toEqual({
    asks: scene.asks,
    hp: scene.hp,
  });
  return table;
}

function take(table: Table, { step, take, asks, hp }: Step): void {
  take(table);
  expect({ step, asks: table.outcome(), hp: table.view().hp }).toEqual({
    step,
    asks,
    hp,
  });
}

function playThrough(
  table: Table,
  { steps, restored }: ReturnType<typeof playsOf>[number],
): void {
  for (const step of steps) {
    table.reopens = restored !== undefined && step.step.startsWith(restored);
    take(table, step);
  }
  table.reopens = false;
}

function finish(table: Table, { ends, finalHp }: Scene): void {
  ends?.(table);
  expect({
    outcome: table.outcome(),
    hp: table.view().hp,
    windows: table.view().windows,
  }).toEqual({ outcome: "settled", hp: finalHp, windows: 0 });
}

describe("a readied Ray given to a selected implementation", () => {
  test.for(playable.flatMap(playsOf))(
    "$scene, $play, by one $style: it makes every step",
    (game) => {
      const selected = selectedImplementation(
        implementationId,
        IMPLEMENTATIONS[game.style],
      );
      const table = openScene(game, selected);
      playThrough(table, game);
      finish(table, game);
      expect(selected.asked).not.toEqual([]);
      expect(nativeReleases()).toEqual([]);
    },
  );

  test.for(refusals)(
    "$scene, $pause, by one $style: refused at step $index, $refused.step",
    ({ index, refused, reopens, ...game }) => {
      const selected = selectedImplementation(
        implementationId,
        IMPLEMENTATIONS[game.style],
      );
      const table = openScene(game, selected);
      for (const step of game.steps.slice(0, index)) take(table, step);
      const before = { ...table.view(), asks: table.asks() };
      const calls = selected.asked.length;
      table.reopens = reopens;
      selected.told.refuses = true;
      refused.take(table);
      expect(selected.asked.length).toBeGreaterThan(calls);
      expect({
        outcome: table.outcome(),
        ...table.view(),
        asks: table.asks(),
      }).toEqual({ outcome: `refused: ${REFUSED}`, ...before });
      selected.told.refuses = false;
      take(table, refused);
      table.reopens = false;
      for (const step of game.steps.slice(index + 1)) take(table, step);
      finish(table, game);
      expect(nativeReleases()).toEqual([]);
    },
  );

  test.for(playable)(
    "$scene, by one $style: no save opens without it",
    (game) => {
      const selected = selectedImplementation(
        implementationId,
        IMPLEMENTATIONS[game.style],
      );
      const table = openScene(game, selected);
      for (const step of game.steps) {
        take(table, step);
        if (table.view().windows === 0) continue;
        const opened = table.restore([]);
        expect(Result.isFailure(opened) ? opened.failure : "opened").toMatch(
          /selected procedure dependency is unavailable|does not replay/,
        );
      }
    },
  );

  test.for(SCENES.flatMap(playsOf))(
    "$scene, $play: native play is the same",
    (game) => {
      const table = openScene(game, undefined);
      playThrough(table, game);
      finish(table, game);
    },
  );

  // The transaction remembers one selected release, so the inner Ray displaces
  // the outer one. An implementation that waits keeps its own place. For one that
  // is replayed the outer release has nobody left, and says so.
  test.for(
    PAUSES.flatMap((pause) => [
      {
        ...pause,
        answer: "no Shield",
        take: (table: Table) => table.decline(mover),
      },
      {
        ...pause,
        answer: "Shield",
        take: (table: Table) =>
          table.react(mover, "castTriggeredReactionSpell"),
      },
    ]),
  )(
    "$pause: a replayed Ray displaced by a Ray at its hit is refused at $answer, not made natively",
    ({ reopens, take: answer }) => {
      const scene = SCENES.find((s) => s.secondWaitsFor === "attackHit");
      if (scene === undefined) throw new Error("Expected the nested scene.");
      const selected = selectedImplementation(implementationId, replayed);
      const table = openScene(scene, selected);
      for (const step of scene.steps.slice(0, 8)) take(table, step);
      const before = table.view();
      table.reopens = reopens;
      answer(table);
      expect({
        outcome: table.outcome(),
        asks: table.asks(),
        ...table.view(),
      }).toEqual({
        outcome: "refused: The selected procedure route is unavailable.",
        asks: SHIELD,
        ...before,
      });
      expect(nativeReleases()).toEqual([]);
    },
  );
});
