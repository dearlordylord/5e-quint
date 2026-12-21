import { movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  resolveObserverLocation,
  resolveObserverSight,
  type BattleObserverSense,
  type ObserverSightFacts,
  type ObserverSightSpatialFacts,
} from "./observer-sight.ts";

const NEAR: ObserverSightSpatialFacts = {
  distanceFeet: movementFeet(10),
  cover: "none",
  hasSightLine: true,
  illumination: "brightLight",
};

function facts(
  overrides: Partial<Omit<ObserverSightFacts, "spatial">> & {
    readonly spatial?: ObserverSightSpatialFacts | undefined;
  } = {},
): ObserverSightFacts {
  return {
    observerBlinded: false,
    targetHidden: false,
    targetInvisible: false,
    observerSeesInvisible: false,
    senses: [],
    spatial: undefined,
    ...overrides,
  };
}

const blindsight30: BattleObserverSense = { kind: "blindsight", rangeFeet: 30 };
const truesight30: BattleObserverSense = { kind: "truesight", rangeFeet: 30 };
const darkvision60: BattleObserverSense = { kind: "darkvision", rangeFeet: 60 };
const tremorsense30: BattleObserverSense = {
  kind: "tremorsense",
  rangeFeet: 30,
};

describe("shared observer sight decision", () => {
  test("ordinary vision without spatial facts keeps the state-only answer", () => {
    expect(resolveObserverSight(facts())).toEqual({
      tag: "sees",
      means: "vision",
    });
    expect(resolveObserverSight(facts({ observerBlinded: true }))).toEqual({
      tag: "doesNotSee",
    });
    expect(resolveObserverSight(facts({ targetInvisible: true }))).toEqual({
      tag: "doesNotSee",
    });
    expect(resolveObserverSight(facts({ targetHidden: true }))).toEqual({
      tag: "doesNotSee",
    });
    expect(
      resolveObserverSight(
        facts({ targetInvisible: true, observerSeesInvisible: true }),
      ),
    ).toEqual({ tag: "sees", means: "vision" });
  });

  test("a special sense never turns missing geometry into a sighting", () => {
    expect(
      resolveObserverSight(
        facts({ observerBlinded: true, senses: [blindsight30] }),
      ),
    ).toEqual({ tag: "needsSpatialFacts" });
    expect(
      resolveObserverSight(
        facts({ targetInvisible: true, senses: [truesight30] }),
      ),
    ).toEqual({ tag: "needsSpatialFacts" });
    expect(
      resolveObserverSight(
        facts({ observerBlinded: true, senses: [truesight30] }),
      ),
    ).toEqual({ tag: "doesNotSee" });
  });

  test("Blindsight sees while Blinded and through Invisibility, within range and short of Total Cover", () => {
    const blind = { observerBlinded: true, targetInvisible: true };
    const at = (distance: number, cover: ObserverSightSpatialFacts["cover"]) =>
      resolveObserverSight(
        facts({
          ...blind,
          senses: [blindsight30],
          spatial: {
            ...NEAR,
            distanceFeet: movementFeet(distance),
            cover,
            hasSightLine: false,
            illumination: "darkness",
            obscuredBy: "heavyObscurement",
          },
        }),
      );
    expect(at(30, "threeQuarters")).toEqual({
      tag: "sees",
      means: "blindsight",
    });
    expect(at(35, "none")).toEqual({ tag: "doesNotSee" });
    expect(at(5, "total")).toEqual({ tag: "doesNotSee" });
  });

  test("Truesight sees an Invisible target within range but not while Blinded", () => {
    const invisibleAt = (distance: number, observerBlinded = false) =>
      resolveObserverSight(
        facts({
          observerBlinded,
          targetInvisible: true,
          senses: [truesight30],
          spatial: { ...NEAR, distanceFeet: movementFeet(distance) },
        }),
      );
    expect(invisibleAt(30)).toEqual({ tag: "sees", means: "truesight" });
    expect(invisibleAt(35)).toEqual({ tag: "doesNotSee" });
    expect(invisibleAt(10, true)).toEqual({ tag: "doesNotSee" });
  });

  test("Darkvision and Truesight against Darkness and magical Darkness", () => {
    const inDark = (
      senses: readonly BattleObserverSense[],
      obscuredBy?: ObserverSightSpatialFacts["obscuredBy"],
    ) =>
      resolveObserverSight(
        facts({
          senses,
          spatial: {
            ...NEAR,
            illumination: "darkness",
            ...(obscuredBy === undefined ? {} : { obscuredBy }),
          },
        }),
      );
    expect(inDark([])).toEqual({ tag: "doesNotSee" });
    expect(inDark([darkvision60])).toEqual({
      tag: "sees",
      means: "darkvision",
    });
    expect(inDark([darkvision60], "magicalDarkness")).toEqual({
      tag: "doesNotSee",
    });
    expect(
      inDark(
        [{ ...darkvision60, qualifier: "unimpeded_by_magical_darkness" }],
        "magicalDarkness",
      ),
    ).toEqual({ tag: "sees", means: "darkvision" });
    expect(inDark([truesight30], "magicalDarkness")).toEqual({
      tag: "sees",
      means: "truesight",
    });
    expect(inDark([truesight30], "heavyObscurement")).toEqual({
      tag: "doesNotSee",
    });
    expect(
      resolveObserverSight(
        facts({
          senses: [darkvision60],
          spatial: {
            ...NEAR,
            distanceFeet: movementFeet(70),
            illumination: "darkness",
          },
        }),
      ),
    ).toEqual({ tag: "doesNotSee" });
  });

  test("eyes need a sight line; a transparent barrier is cover, not blindness", () => {
    expect(
      resolveObserverSight(
        facts({ spatial: { ...NEAR, hasSightLine: false } }),
      ),
    ).toEqual({ tag: "doesNotSee" });
    expect(
      resolveObserverSight(facts({ spatial: { ...NEAR, cover: "total" } })),
    ).toEqual({ tag: "sees", means: "vision" });
  });

  test("Tremorsense locates without seeing", () => {
    const touching = {
      ...NEAR,
      sharedSurfaceContact: true,
    } satisfies ObserverSightSpatialFacts;
    const blindWithTremorsense = facts({
      observerBlinded: true,
      senses: [tremorsense30],
      spatial: touching,
    });
    expect(resolveObserverSight(blindWithTremorsense)).toEqual({
      tag: "doesNotSee",
    });
    expect(resolveObserverLocation(blindWithTremorsense)).toEqual({
      tag: "byTremorsense",
    });
    expect(
      resolveObserverLocation({
        ...blindWithTremorsense,
        spatial: { ...touching, sharedSurfaceContact: false },
      }),
    ).toEqual({ tag: "notLocated" });
    expect(
      resolveObserverLocation({ ...blindWithTremorsense, spatial: undefined }),
    ).toEqual({ tag: "needsSpatialFacts" });
    expect(resolveObserverLocation(facts())).toEqual({
      tag: "bySight",
      means: "vision",
    });
  });
});

test("Hidden grants concealment per observer without blocking Truesight", () => {
  const hidden = facts({
    targetHidden: true,
    targetInvisible: true,
    senses: [truesight30],
    spatial: NEAR,
  });
  expect(resolveObserverSight(hidden)).toEqual({
    tag: "sees",
    means: "truesight",
  });
  expect(resolveObserverSight({ ...hidden, senses: [] })).toEqual({
    tag: "doesNotSee",
  });
  expect(resolveObserverSight({ ...hidden, spatial: undefined })).toEqual({
    tag: "needsSpatialFacts",
  });
  expect(hidden.targetHidden).toBe(true);
});
