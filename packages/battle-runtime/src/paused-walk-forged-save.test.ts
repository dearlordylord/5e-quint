// A save taken while a walk through Spike Growth waits for an answer.
//
// It keeps the rest of the walk: the legs still to come, the feet paid, the
// answers that the walked legs used and, for Tactical Shift, the healing still
// due. All of that follows from the settled battle before the act and the
// answers accepted since, which the save keeps too. The restore plays these
// again, refuses a save that differs anywhere, and goes on with the battle that
// it played, never with the one that it read.
//
// So nothing here is derived a second time. Each forged save below breaks one
// thing that has to hold in an honest one, beside a note of what the change
// would give a player.
import { isDeepStrictEqual } from "node:util";
import { Result } from "effect";
import { movementFeet } from "@dnd/shared/types";
import fc from "fast-check";
import { describe, expect, test } from "vitest";
import {
  battleId,
  movementFill,
  resource,
  startBattleSessionRight,
  supportedBattleUnitRef,
  testMovementPath,
  unitFeatureDecisionFill,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import { restoreBattleRuntimeContinuation } from "./battle-runtime-transaction.ts";
import {
  type BattleAfterDamageCompletion,
  type BattleHealingMovement,
  type BattleState,
} from "./battle-state-execution.ts";
import {
  A,
  C,
  D,
  huntTable,
  person,
  spells,
  type HuntTable,
  type Traits,
} from "./hunt-reactions-table.test-support.ts";
import { battleAreaId } from "./identity.ts";
import {
  savedCast,
  type SavedCast,
} from "./spell-cast-reactions.test-support.ts";
import { spikeGrowthAreaFill } from "./unit-profile-admission-spell-fill.test-support.ts";

type Pending = ReturnType<HuntTable["pending"]>;
type Writable<T> = { -readonly [Key in keyof T]: T[Key] };
type SavedWalk = Writable<Omit<BattleHealingMovement, "completion">> & {
  completion?: BattleHealingMovement["completion"];
};

const RAY_OFFER = `afterDamage? ${C}:releaseReadiedSpell`;
const secondWind = resource();
/** Speed 40, so that its shift has 20 feet: 10 of them in the spikes. */
const shifter: Traits = {
  classLevels: [
    { className: "fighter", level: 5 },
    { className: "barbarian", level: 5 },
    { className: "wizard", level: 3 },
  ],
  resources: [secondWind],
  characterUnitRefs: [
    "fighter_second_wind",
    "fighter_tactical_shift",
    "barbarian_fast_movement",
  ].map((id) => supportedBattleUnitRef(unitLibrary.requireUnit(id))),
};

/** D walks through its own spikes, and C holds a Ray of Frost for its damage. */
const spikesUnderD = (traits: Traits = {}) => {
  const t = huntTable(
    startBattleSessionRight({
      battleId: battleId("paused-walk"),
      combatants: [
        person(D, 50, 60, {
          currentHp: 50,
          ...spells(["spike_growth"], 2),
          ...traits,
        }),
        person(C, 40, 20, spells([], 1, ["ray_of_frost"])),
        person(A, 30, 40),
      ],
    }),
    false,
    false,
  );
  t.cast("spike_growth");
  t.answer(
    spikeGrowthAreaFill(t.hole("spellAreaChoice"), battleAreaId("spikes")),
  );
  t.endTurn(D);
  t.cast("ray_of_frost", "ready", "afterDamage");
  t.endTurn(C);
  t.endTurn(A);
  return t;
};

const throughSpikes = (t: HuntTable, feet: number) => {
  const request = t
    .hole("movement")
    .factRequests.find(({ kind }) => kind === "areaDifficultTerrain");
  if (request?.kind !== "areaDifficultTerrain")
    throw new Error("Expected the question about the spikes.");
  t.answer(
    movementFill(t.hole("movement"), {
      path: testMovementPath({
        distanceFeet: feet,
        difficultTerrain: "areaDifficultTerrain",
      }),
      provokedOpportunityAttacks: [],
      areaDifficultTerrain: {
        ...request,
        sources: request.sources.map((source) => ({
          ...source,
          damageDistanceFeet: movementFeet(feet),
        })),
      } as never,
    }),
  );
};

type Order = "moveFirst" | "healFirst";
const WALKS = {
  /** 15 feet for 30. */
  "an ordinary Move": (feet = 15, order: Order = "moveFirst") => {
    const t = spikesUnderD();
    t.begin({ tag: "runtimeCommand", actorId: D, command: "move" });
    throughSpikes(t, feet);
    return t;
  },
  /** 10 feet for 20, then the healing of 3 + 5. */
  "Tactical Shift": (feet = 10, order: Order = "moveFirst") => {
    const t = spikesUnderD(shifter);
    const wind = t
      .acts()
      .find(({ subject }) => subject.tag === "unitFeature")?.subject;
    if (wind === undefined) throw new Error("Expected the Second Wind.");
    t.begin(wind);
    t.damage([3]);
    t.answer(unitFeatureDecisionFill(t.hole("unitFeatureDecision"), "use"));
    t.answer(unitFeatureDecisionFill(t.hole("unitFeatureDecision"), order));
    throughSpikes(t, Math.min(feet, 10));
    return t;
  },
};
type Walk = keyof typeof WALKS;

/**
 * What can still be due after a walk, and the walk that owes it. A new kind
 * doesn't compile here before it has its walk and its forged saves.
 */
const COMPLETIONS: {
  readonly [Kind in BattleAfterDamageCompletion["kind"]]: {
    readonly owedBy: Walk;
    readonly completion: Extract<
      BattleAfterDamageCompletion,
      { readonly kind: Kind }
    >;
  };
} = {
  bonusActionHealingMovement: {
    owedBy: "Tactical Shift",
    completion: { kind: "bonusActionHealingMovement" },
  },
};

/** Up to the Reaction to the first 5 feet, whose Concentration save is made. */
const atReaction = (walk: Walk) => {
  const t = WALKS[walk]();
  t.damage([2, 2]);
  t.keepsConcentration(true);
  expect(t.asks()).toBe(RAY_OFFER);
  return t;
};
const PAUSES = {
  "in the Reaction window": atReaction,
  "at the next dice": (walk: Walk) => {
    const t = atReaction(walk);
    t.pass(C);
    expect(t.asks()).toBe("rolledDice");
    return t;
  },
  "at the next Concentration save": (walk: Walk) => {
    const t = atReaction(walk);
    t.pass(C);
    t.damage([2, 2]);
    expect(t.asks()).toBe("concentrationSavingThrow");
    return t;
  },
};
const SCENES = (Object.keys(WALKS) as Walk[]).flatMap((walk) =>
  (Object.keys(PAUSES) as (keyof typeof PAUSES)[]).map(
    (pause) => [walk, pause] as const,
  ),
);

/** The rest of the walk, as the state keeps it at this pause. */
const walkIn = (state: BattleState): SavedWalk | undefined => {
  const phase = state.subjectResolutionPhase;
  return [
    phase.kind === "subjectContinuation" ? phase.admittedMovement : undefined,
    // Under the questions of the Reaction, once it is taken.
    ...state.interruptStack.map((entry) =>
      entry.kind === "interruptCheckpoint" &&
      entry.frame.continuation.kind === "movement"
        ? entry.frame.continuation.movement
        : undefined,
    ),
  ].find((movement) => movement !== undefined);
};
const currentState = (saved: SavedCast) => {
  const state = saved.sessions[saved.currentSession]?.state;
  if (state === undefined) throw new Error("The save has no battle.");
  return state;
};
const savedWalk = (saved: SavedCast): SavedWalk => {
  const walk = walkIn(currentState(saved));
  if (walk === undefined) throw new Error("The save has no paused walk.");
  return walk;
};
const savedCreature = (saved: SavedCast, id: typeof A) => {
  const creature = currentState(saved).combatants.get(id);
  if (creature === undefined) throw new Error(`The save has no ${id}.`);
  return creature as Writable<typeof creature>;
};

/** Answers the next question, or takes or leaves the next Reaction. */
const answerNext = (t: HuntTable, next: () => number) => {
  const asked = t.asks();
  if (asked === "rolledDice") {
    const die = () => (next() % 4) + 1;
    return "areaMovementDistanceDamage" in t.hole("rolledDice")
      ? t.damage([die(), die()])
      : t.damage([die()]);
  }
  if (asked === "concentrationSavingThrow")
    return t.keepsConcentration(next() % 4 !== 0);
  if (asked === RAY_OFFER)
    return next() % 2 === 0 ? t.pass(C) : t.take(C, "releaseReadiedSpell");
  if (asked === "targetChoice") return t.spellTarget(C, D);
  if (asked === "attackRoll") return t.roll(next() % 3 === 0 ? 5 : 18);
  throw new Error(`Nobody expected ${asked}.`);
};
const streamOf = (numbers: readonly number[]) => {
  let index = 0;
  return () => numbers[index++ % numbers.length] ?? 0;
};
/** The end of the act, with these answers from here on. */
const playedToTheEnd = (
  { session, transaction }: Pending,
  answers: readonly number[] = [4, 5, 6],
) => {
  const t = huntTable(session, false, false, transaction);
  const next = streamOf(answers);
  while (t.asks() !== "nothing") answerNext(t, next);
  return { state: t.state(), moves: t.moves(), log: t.log };
};

/** What the restore says to this save: why it refuses it, or its battle. */
const restored = (saved: SavedCast): string | Pending => {
  const result = restoreBattleRuntimeContinuation(saved);
  if (Result.isFailure(result)) return result.failure;
  const { session, transaction } = result.success;
  if (transaction === null) throw new Error("The save lost its act.");
  return { session, transaction };
};

describe.each(SCENES)("%s saved %s", (walk, pause) => {
  test("the honest save plays on like the battle that was never saved", () => {
    const live = PAUSES[pause](walk).pending();
    const reopened = restored(savedCast(live));
    if (typeof reopened === "string") throw new Error(reopened);
    expect(playedToTheEnd(reopened)).toEqual(playedToTheEnd(live));
  });
  const forged: readonly (readonly [
    string,
    (walk: SavedWalk, saved: SavedCast) => void,
  ])[] = [
    [
      "the walked feet cost less: 5 feet for free",
      (rest) => {
        rest.movementCostFeet = movementFeet(
          Number(rest.movementCostFeet) - 10,
        );
      },
    ],
    [
      "the walked feet were never paid",
      (_, saved) => {
        const mover = savedCreature(saved, D);
        mover.movementSpentFeet = movementFeet(
          Number(mover.movementSpentFeet) + 5,
        );
      },
    ],
    [
      "the next leg costs nothing",
      (rest) => {
        rest.legs = rest.legs.map((leg) => ({
          ...leg,
          costFeet: movementFeet(0),
        }));
      },
    ],
    [
      "the rest costs less once the spikes are gone",
      (rest) => {
        rest.legs = rest.legs.map((leg) => ({
          ...leg,
          plainCostFeet: movementFeet(0),
        }));
      },
    ],
    [
      "a leg still to come is gone, and its damage with it",
      (rest) => {
        rest.legs = rest.legs.slice(1);
      },
    ],
    [
      "a walked leg is still to come: 5 feet more",
      (rest) => {
        rest.legs = [...rest.legs.slice(0, 1), ...rest.legs];
      },
    ],
    [
      "the next 5 feet hurt nobody",
      (rest) => {
        rest.legs = rest.legs.map((leg) => ({ ...leg, hurts: [] }));
      },
    ],
    [
      "the next 5 feet hurt a creature that isn't there",
      (rest) => {
        rest.legs = rest.legs.map((leg) => ({
          ...leg,
          hurts: leg.hurts.map((hurt) => ({ ...hurt, targetId: A })),
        }));
      },
    ],
    [
      "the next 5 feet are the ones already hurt for, whose dice are known",
      (rest) => {
        rest.legs = rest.legs.map((leg) => ({
          ...leg,
          hurts: leg.hurts.map((hurt) => ({
            ...hurt,
            travelledFeet: movementFeet(5),
          })),
        }));
      },
    ],
    [
      "a used answer is free to be used again",
      (rest) => {
        rest.answeredHoleIds = rest.answeredHoleIds.slice(1);
      },
    ],
    [
      "a used answer is used twice, so the next one like it is dropped",
      (rest) => {
        rest.answeredHoleIds = [
          ...rest.answeredHoleIds,
          ...rest.answeredHoleIds,
        ];
      },
    ],
    [
      "what is due after the walk is lost, or another walk's is added",
      (rest) => {
        const [due] = Object.values(COMPLETIONS).filter(
          ({ owedBy }) => owedBy !== walk,
        );
        if (rest.completion !== undefined) delete rest.completion;
        else if (due !== undefined) rest.completion = due.completion;
      },
    ],
    [
      "the movement is another creature's",
      (rest) => {
        rest.moverId = A;
      },
    ],
    [
      "the movement is of a creature that isn't in the battle",
      (rest) => {
        rest.moverId = "nobody" as typeof A;
      },
    ],
    [
      "the walk is paid from the other purse",
      (rest) => {
        rest.spendsTurnMovement = !rest.spendsTurnMovement;
      },
    ],
    [
      "the walk is a flight",
      (rest) => {
        rest.speedKind = "fly";
      },
    ],
    [
      "the mover is at 0 Hit Points",
      (_, saved) => {
        const mover = savedCreature(saved, D);
        mover.hp = 0 as typeof mover.hp;
      },
    ],
    [
      "the walk crosses no spikes",
      (rest) => {
        delete rest.areaDifficultTerrain;
      },
    ],
    [
      "the spikes are gone",
      (_, saved) => {
        const caster = savedCreature(saved, D);
        caster.activeEffects = caster.activeEffects.filter(
          ({ kind }) => kind !== "areaMovementDistanceDamage",
        );
      },
    ],
  ];
  test.each(forged)("refused: %s", (_name, forge) => {
    const saved = savedCast(PAUSES[pause](walk).pending());
    const honest = structuredClone(saved);
    forge(savedWalk(saved), saved);
    expect(saved).not.toEqual(honest);
    expect(restored(saved)).toMatch(/saved/iu);
  });

  test("refused: the act's answers are gone, so that nothing is owed", () => {
    const saved = savedCast(PAUSES[pause](walk).pending());
    expect(restored({ ...saved, pending: null, pendingReplay: null })).toMatch(
      /requires its pending transaction/,
    );
  });
});

type Place = readonly unknown[];
const entriesOf = (
  value: unknown,
): readonly (readonly [unknown, unknown])[] => {
  if (typeof value !== "object" || value === null) return [];
  if (value instanceof Map) return [...value];
  if (value instanceof Set) return [...value].map((entry) => [entry, entry]);
  return Object.entries(value);
};
/** Every place in the value, each under the ones that hold it. */
const placesIn = (value: unknown, at: Place = []): readonly Place[] =>
  entriesOf(value).flatMap(([key, entry]) => [
    [...at, key],
    ...placesIn(entry, [...at, key]),
  ]);

const PEOPLE = [A, C, D];
/** Another value of the same kind. */
const otherValue = (value: unknown, pick: number): unknown => {
  if (typeof value === "number")
    return value + ([-10, -5, -1, 1, 5, 10][pick % 6] ?? 1);
  if (typeof value === "boolean") return !value;
  if (typeof value === "string") {
    const others = PEOPLE.filter((id) => id !== value);
    return others.length < PEOPLE.length
      ? others[pick % others.length]
      : `${value}x`;
  }
  if (Array.isArray(value))
    return pick % 2 === 0 ? [...value, ...value.slice(-1)] : value.slice(1);
  if (value instanceof Map) return new Map([...value].slice(1));
  return value;
};
/** A copy of the value with the one place changed. */
const changedAt = (
  value: unknown,
  [key, ...deeper]: Place,
  pick: number,
): unknown => {
  const change = (entry: unknown) =>
    deeper.length === 0
      ? otherValue(entry, pick)
      : changedAt(entry, deeper, pick);
  const entries = entriesOf(value).map(
    ([name, entry]) => [name, name === key ? change(entry) : entry] as const,
  );
  if (value instanceof Map) return new Map(entries);
  if (value instanceof Set) return new Set(entries.map(([, entry]) => entry));
  if (Array.isArray(value)) return entries.map(([, entry]) => entry);
  return Object.fromEntries(entries);
};
/** Where the save keeps this very object, the first time. */
const placeOf = (value: unknown, sought: unknown): Place => {
  const found = (inside: unknown): Place | undefined => {
    if (inside === sought) return [];
    for (const [key, entry] of entriesOf(inside)) {
      const deeper = found(entry);
      if (deeper !== undefined) return [key, ...deeper];
    }
    return undefined;
  };
  const place = found(value);
  if (place === undefined) throw new Error("The save doesn't keep it.");
  return place;
};
const sameValue = (one: unknown, other: unknown) =>
  isDeepStrictEqual(one, other);
const nameOf = (place: Place) =>
  place
    .map((key) => (/^\d+$/u.test(String(key)) ? "*" : String(key)))
    .join(".");

test.each([
  ["the paused walk", 1],
  ["the whole save", 2],
] as const)(
  "one place changed at random in %s",
  (where, seed) => {
    const refused = new Map<string, number>();
    const harmless: string[] = [];
    fc.assert(
      fc.property(
        fc.record({
          walk: fc.constantFrom(...(Object.keys(WALKS) as Walk[])),
          order: fc.constantFrom<Order>("moveFirst", "healFirst"),
          feet: fc.constantFrom(5, 10, 15),
          answers: fc.array(fc.nat(1000), { minLength: 12, maxLength: 12 }),
          later: fc.array(fc.nat(1000), { minLength: 12, maxLength: 12 }),
          picks: fc.array(fc.nat(100_000), { minLength: 12, maxLength: 12 }),
        }),
        ({ walk, order, feet, answers, later, picks }) => {
          const t = WALKS[walk](feet, order);
          const next = streamOf(answers);
          const pick = streamOf(picks);
          for (; t.asks() !== "nothing"; answerNext(t, next)) {
            const live = t.pending();
            const saved = savedCast(live);
            const honest = restored(saved);
            if (typeof honest === "string") throw new Error(honest);
            const end = playedToTheEnd(live, later);
            expect(playedToTheEnd(honest, later)).toEqual(end);
            const paused = walkIn(currentState(saved));
            if (paused === undefined) continue;
            const root =
              where === "the paused walk" ? placeOf(saved, paused) : [];
            const places = placesIn(
              where === "the paused walk" ? paused : saved,
            );
            const inside = places[pick() % places.length];
            if (inside === undefined) throw new Error("Nothing to change.");
            const place = [...root, ...inside];
            const forged = changedAt(saved, place, pick()) as SavedCast;
            if (sameValue(forged, saved)) continue;
            const verdict = (() => {
              try {
                return restored(forged);
              } catch (error) {
                return `threw at ${nameOf(place)}: ${String(error)}`;
              }
            })();
            if (typeof verdict === "string") {
              refused.set(verdict, (refused.get(verdict) ?? 0) + 1);
            } else {
              harmless.push(nameOf(place));
              expect(playedToTheEnd(verdict, later)).toEqual(end);
            }
          }
        },
      ),
      { seed, numRuns: 30 },
    );
    console.info(`${where}, one change each:`, {
      refused: Object.fromEntries(refused),
      harmless,
    });
    expect(refused.size).toBeGreaterThan(0);
    if (where === "the paused walk") expect(harmless).toEqual([]);
  },
  60_000,
);
