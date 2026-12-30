// Which implementation makes each step of nested releases. Expected by hand.
//
// The mover has 22 HP and AC 13, the spikes deal 2 + 2, and each Ray 3. The
// first Ray answers the spikes, the second the hit of the first, and the third
// the hit of the second. Every Ray rolls 13. A hit is judged when its window
// closes, so Shield (AC 18) makes every Ray miss that still has its window open.
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import type { CombatantId } from "./identity.ts";
import {
  REFUSED,
  answersTo,
  firstRay,
  mover,
  nativeReleases,
  replayed,
  seat,
  secondRay,
  selectedImplementation,
  thirdRay,
  waits,
  watchNativeReleases,
  type Selection,
  type Table,
} from "./selected-release-route.test-support.ts";

watchNativeReleases();

const RAYS = [firstRay, secondRay, thirdRay];
const nested = [
  [firstRay, "afterDamage"],
  [secondRay, "attackHit"],
  [thirdRay, "attackHit"],
] as const;

type Kind = "replayed" | "waits" | "native";
type Cast = {
  readonly cast: string;
  readonly kinds: readonly [Kind, Kind, Kind];
};
const CASTS: readonly Cast[] = [
  {
    cast: "three that are replayed",
    kinds: ["replayed", "replayed", "replayed"],
  },
  {
    cast: "one replayed around two that wait",
    kinds: ["replayed", "waits", "waits"],
  },
  {
    cast: "two replayed around one that waits",
    kinds: ["replayed", "replayed", "waits"],
  },
  {
    cast: "two that wait around the native one",
    kinds: ["waits", "waits", "native"],
  },
  {
    cast: "the native one around two replayed",
    kinds: ["native", "replayed", "replayed"],
  },
  {
    cast: "two replayed around and inside the native one",
    kinds: ["replayed", "native", "replayed"],
  },
];
const [ALL_REPLAYED, AROUND_WAITING] = CASTS as [Cast, Cast];

/** Each replayed Ray has an implementation of its own. Those that wait share one. */
function selectionFor({ kinds }: Cast): Selection {
  const waiting = selectedImplementation("nested-release/waits", waits);
  return new Map(
    RAYS.flatMap((caster, index) => {
      const kind = kinds[index];
      return kind === "native"
        ? []
        : [
            [
              caster,
              kind === "waits"
                ? waiting
                : selectedImplementation(`nested-release/${caster}`, replayed),
            ] as const,
          ];
    }),
  );
}

type Step = {
  readonly step: string;
  readonly take: (table: Table) => void;
  /** Whose releases go on with the answer, in this order. */
  readonly by: readonly CombatantId[];
  /** The releases of these go on because their own window has closed. */
  readonly closes: readonly CombatantId[];
  readonly asks: string;
  readonly hp: number;
};
const hit = (...responders: readonly CombatantId[]) =>
  `attackHit: ${responders.join()}`;
const answered = (
  caster: CombatantId,
  step: string,
  take: Step["take"],
  asks: string,
  hp: number,
): Step => ({
  step: `${caster}: ${step}`,
  take,
  by: [caster],
  closes: [],
  asks,
  hp,
});
const upToHit = (caster: CombatantId, hp: number, window: string): Step[] => [
  answered(
    caster,
    "release",
    (table) => table.react(caster, "releaseReadiedSpell"),
    "targetChoice",
    hp,
  ),
  answered(caster, "target", (table) => table.aimRay(caster), "attackRoll", hp),
  answered(caster, "attack roll", (table) => table.attack(), window, hp),
];
const damage = (caster: CombatantId, asks: string, hp: number) =>
  answered(caster, "damage", (table) => table.roll(3), asks, hp);
const noShield = (caster: CombatantId, hp: number): Step => ({
  step: `${caster}: no Shield`,
  take: (table) => table.decline(mover),
  by: [caster],
  closes: [caster],
  asks: "rolledDice",
  hp,
});
/** Shield ends every release whose window is open, from the inside out. */
const shield = (hp: number, ...misses: readonly CombatantId[]): Step => ({
  step: "Shield",
  take: (table) => table.react(mover, "castTriggeredReactionSpell"),
  by: misses,
  closes: misses,
  asks: "nothing",
  hp,
});
const passes = (caster: CombatantId, asks: string, hp: number): Step => ({
  step: `${caster}: declines`,
  take: (table) => table.decline(caster),
  by: [],
  closes: [],
  asks,
  hp,
});

const allThreeHit = [
  ...upToHit(firstRay, 18, hit(secondRay, thirdRay, mover)),
  ...upToHit(secondRay, 18, hit(thirdRay, mover)),
  ...upToHit(thirdRay, 18, hit(mover)),
];
const thirdLands = [
  ...allThreeHit,
  noShield(thirdRay, 18),
  damage(thirdRay, hit(mover), 15),
];
const SCENES: readonly { readonly scene: string; readonly steps: Step[] }[] = [
  {
    scene: "every inner release is finished",
    steps: [
      ...thirdLands,
      noShield(secondRay, 15),
      damage(secondRay, hit(mover), 12),
      noShield(firstRay, 12),
      damage(firstRay, "nothing", 9),
    ],
  },
  {
    scene: "Shield answers the innermost release",
    steps: [...allThreeHit, shield(18, thirdRay, secondRay, firstRay)],
  },
  {
    scene: "Shield answers the middle release",
    steps: [...thirdLands, shield(15, secondRay, firstRay)],
  },
  {
    scene: "Shield answers the outer release",
    steps: [
      ...thirdLands,
      noShield(secondRay, 15),
      damage(secondRay, hit(mover), 12),
      shield(12, firstRay),
    ],
  },
  {
    scene: "the innermost release is declined",
    steps: [
      ...allThreeHit.slice(0, 6),
      passes(thirdRay, hit(mover), 18),
      noShield(secondRay, 18),
      damage(secondRay, hit(thirdRay, mover), 15),
      passes(thirdRay, hit(mover), 15),
      noShield(firstRay, 15),
      damage(firstRay, "nothing", 12),
    ],
  },
  {
    scene: "the third release follows the finished second one",
    steps: [
      ...allThreeHit.slice(0, 6),
      passes(thirdRay, hit(mover), 18),
      noShield(secondRay, 18),
      damage(secondRay, hit(thirdRay, mover), 15),
      ...upToHit(thirdRay, 15, hit(mover)),
      noShield(thirdRay, 15),
      damage(thirdRay, hit(mover), 12),
      noShield(firstRay, 12),
      damage(firstRay, "nothing", 9),
    ],
  },
];

/** Every answer is given after a restore in one of the two halves. */
const PLAYS = [
  { play: "live", reopensAt: () => false },
  {
    play: "restored before every odd answer",
    reopensAt: (index: number) => index % 2 === 0,
  },
  {
    play: "restored before every even answer",
    reopensAt: (index: number) => index % 2 === 1,
  },
];
const PAUSES = [
  { pause: "live", reopens: false },
  { pause: "restored", reopens: true },
];

function open(selection: Selection): Table {
  const table = seat(selection, nested);
  table.walk(false);
  table.roll(2, 2);
  expect({ asks: table.asks(), hp: table.view().hp }).toEqual({
    asks: `afterDamage: ${firstRay}`,
    hp: 18,
  });
  return table;
}

/** Who asks an implementation: one that waits goes on when its window closes. */
const askedBy = ({ kinds }: Cast, { by, closes }: Step) =>
  by.filter((caster) => {
    const kind = kinds[RAYS.indexOf(caster)];
    return (
      kind === "replayed" || (kind === "waits" && !closes.includes(caster))
    );
  });

function take(table: Table, { step, take: answer, asks, hp }: Step): void {
  answer(table);
  expect({ step, asks: table.asks(), hp: table.view().hp }).toEqual({
    step,
    asks,
    hp,
  });
}

/** Every implementation was asked for its own caster's release only. */
function expectOwn(selection: Selection): void {
  for (const selected of new Set(selection.values()))
    for (const caster of selected.asked)
      expect(selection.get(caster)).toBe(selected);
  for (const caster of nativeReleases())
    expect(selection.has(caster)).toBe(false);
}

const ended = (table: Table) => ({
  outcome: table.outcome(),
  windows: table.view().windows,
});

describe("nested releases", () => {
  test.for(
    SCENES.flatMap((scene) =>
      CASTS.flatMap((cast) =>
        PLAYS.map((play) => ({ ...scene, ...cast, ...play })),
      ),
    ),
  )(
    "$scene, by $cast, $play: each step is made by its own implementation",
    ({ steps, reopensAt, ...cast }) => {
      const selection = selectionFor(cast);
      const table = open(selection);
      for (const [index, step] of steps.entries()) {
        if (reopensAt(index)) table.reopen();
        for (const { asked } of selection.values()) asked.length = 0;
        take(table, step);
        const asked = askedBy(cast, step);
        for (const [caster, selected] of selection)
          expect({
            step: step.step,
            caster,
            asked: selected.asked.includes(caster),
          }).toEqual({
            step: step.step,
            caster,
            asked: asked.includes(caster),
          });
        expectOwn(selection);
      }
      expect(ended(table)).toEqual({ outcome: "settled", windows: 0 });
    },
  );

  test.for(
    SCENES.slice(0, 2).flatMap((scene) =>
      [ALL_REPLAYED, AROUND_WAITING].flatMap((cast) =>
        PAUSES.flatMap((pause) =>
          scene.steps
            .filter((step) => askedBy(cast, step).length > 0)
            .map((refused) => ({ ...scene, ...cast, ...pause, refused })),
        ),
      ),
    ),
  )(
    "$scene, by $cast, $pause: refused by its own implementation only, at $refused.step",
    ({ steps, reopens, refused, ...cast }) => {
      const selection = selectionFor(cast);
      const table = open(selection);
      const index = steps.indexOf(refused);
      for (const step of steps.slice(0, index)) take(table, step);
      if (reopens) table.reopen();
      const asked = new Set(
        askedBy(cast, refused).map((caster) => selection.get(caster)),
      );
      const before = { ...table.view(), asks: table.asks() };
      for (const selected of selection.values()) selected.told.refuses = true;
      refused.take(table);
      expect({
        outcome: table.outcome(),
        ...table.view(),
        asks: table.asks(),
      }).toEqual({ outcome: `refused: ${REFUSED}`, ...before });
      for (const selected of asked)
        if (selected !== undefined) selected.told.refuses = false;
      // One that waits has gone on with this answer, and cannot do that twice.
      // The save opens the question again.
      if (
        refused.closes.some(
          (caster) => cast.kinds[RAYS.indexOf(caster)] === "waits",
        )
      )
        table.reopen();
      // Those of the other releases still refuse, and are not asked.
      take(table, refused);
      for (const selected of selection.values()) selected.told.refuses = false;
      for (const step of steps.slice(index + 1)) take(table, step);
      expect(ended(table)).toEqual({ outcome: "settled", windows: 0 });
      expectOwn(selection);
    },
  );

  test("a save needs the implementation of every release that its answers began", () => {
    const selection = selectionFor(ALL_REPLAYED);
    const table = open(selection);
    const [scene] = SCENES;
    const begun = new Set<CombatantId>();
    for (const step of scene?.steps ?? []) {
      for (const missing of RAYS) {
        const known = RAYS.filter((caster) => caster !== missing).flatMap(
          (caster) => selection.get(caster) ?? [],
        );
        const opened = table.restore(known);
        expect({
          step: step.step,
          missing,
          opens: Result.isSuccess(opened),
        }).toEqual({ step: step.step, missing, opens: !begun.has(missing) });
        if (Result.isFailure(opened))
          expect(opened.failure).toMatch(
            /selected procedure dependency is unavailable|does not replay/,
          );
      }
      // The refused save cost nothing: the same question goes on.
      take(table, step);
      for (const caster of step.by) begun.add(caster);
    }
    expect(ended(table)).toEqual({ outcome: "settled", windows: 0 });
  });

  test("a release whose implementation the host lacks is refused before it is paid", () => {
    const selection = selectionFor(ALL_REPLAYED);
    const table = open(selection);
    const [scene] = SCENES;
    for (const step of scene?.steps.slice(0, 3) ?? []) take(table, step);
    const second = selection.get(secondRay);
    if (second === undefined) throw new Error("Expected the second Ray.");
    const before = table.view();
    table.lacks.add(second);
    table.react(secondRay, "releaseReadiedSpell");
    expect({ outcome: table.outcome(), ...table.view() }).toEqual({
      outcome: "refused: The selected procedure dependency is unavailable.",
      ...before,
    });
    for (const step of [
      passes(secondRay, hit(thirdRay, mover), 18),
      passes(thirdRay, hit(mover), 18),
      noShield(firstRay, 18),
      damage(firstRay, "nothing", 15),
    ])
      take(table, step);
    expect(ended(table)).toEqual({ outcome: "settled", windows: 0 });
  });

  test.for(PLAYS)(
    "$play: a finished release leaves its route to no later one of the same window",
    ({ reopensAt }) => {
      const selection = selectionFor({
        cast: "only the second",
        kinds: ["native", "replayed", "native"],
      });
      const table = open(selection);
      const steps =
        SCENES.find(({ scene }) => scene.startsWith("the third"))?.steps ?? [];
      expect(steps.length).toBeGreaterThan(0);
      for (const [index, step] of steps.entries()) {
        if (reopensAt(index)) table.reopen();
        take(table, step);
      }
      expect(new Set(selection.get(secondRay)?.asked)).toEqual(
        new Set([secondRay]),
      );
      expect(new Set(nativeReleases())).toEqual(new Set([firstRay, thirdRay]));
      expect(ended(table)).toEqual({ outcome: "settled", windows: 0 });
    },
  );

  test("a host that goes back to an earlier question finds its release there", () => {
    const own = selectionFor(ALL_REPLAYED);
    const table = seat(own, [
      [firstRay, "afterDamage"],
      [secondRay, "afterDamage"],
    ]);
    table.walk(false);
    table.roll(2, 2);
    const both = `afterDamage: ${firstRay},${secondRay}`;
    expect(table.asks()).toBe(both);
    for (const step of [
      ...upToHit(firstRay, 18, hit(mover)),
      noShield(firstRay, 18),
    ])
      take(table, step);
    const back = table.keep();
    const second = `afterDamage: ${secondRay}`;
    take(table, damage(firstRay, second, 15));
    // Declined at the damage of the first Ray, and then taken at the spikes.
    take(table, passes(secondRay, second, 15));
    for (const step of upToHit(secondRay, 15, hit(mover))) take(table, step);
    back();
    take(table, damage(firstRay, second, 15));
    expectOwn(own);
    expect(nativeReleases()).toEqual([]);
  });

  // Every answer to every question, so that no order of them is left out.
  test.for([ALL_REPLAYED, AROUND_WAITING])(
    "by $cast: every play ends, whatever is answered",
    { timeout: 120_000 },
    (cast) => {
      const plays: number[][] = [[]];
      let ends = 0;
      for (let play = plays.pop(); play !== undefined; play = plays.pop()) {
        const selection = selectionFor(cast);
        const table = open(selection);
        const path: string[] = [];
        while (table.asks() !== "nothing") {
          const answers = answersTo(table);
          const chosen = play[path.length] ?? 0;
          if (path.length >= play.length)
            for (let other = 1; other < answers.length; other += 1)
              plays.push([
                ...play,
                ...path.slice(play.length).map(() => 0),
                other,
              ]);
          const answer = answers[chosen];
          if (answer === undefined) throw new Error("Expected an answer.");
          path.push(answer.name);
          answer.take(table);
          expect({ path, refused: table.refusal() }).toEqual({
            path,
            refused: null,
          });
        }
        expectOwn(selection);
        ends += 1;
      }
      expect(ends).toBeGreaterThan(30);
    },
  );
});
