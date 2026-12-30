import { movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  resolveObserverLineOfSight,
  resolveObserverLocation,
  resolveObserverSight,
  resolveObserverSightBy,
  type BattleObserverSense,
  type ObserverLocationSpatialFacts,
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
    readonly spatial?: ObserverLocationSpatialFacts | undefined;
  } = {},
): ObserverSightFacts {
  return {
    observerBlinded: false,
    observerUnconscious: false,
    targetHidden: false,
    targetInvisible: false,
    targetEthereal: false,
    observerSeesInvisibleAndEthereal: false,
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
      means: ["vision"],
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
        facts({
          targetInvisible: true,
          observerSeesInvisibleAndEthereal: true,
        }),
      ),
    ).toEqual({ tag: "sees", means: ["vision"] });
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
      means: ["blindsight"],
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
    expect(invisibleAt(30)).toEqual({ tag: "sees", means: ["truesight"] });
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
      means: ["darkvision"],
    });
    expect(inDark([darkvision60], "magicalDarkness")).toEqual({
      tag: "doesNotSee",
    });
    expect(
      inDark(
        [{ ...darkvision60, qualifier: "unimpeded_by_magical_darkness" }],
        "magicalDarkness",
      ),
    ).toEqual({ tag: "sees", means: ["darkvision"] });
    expect(inDark([truesight30], "magicalDarkness")).toEqual({
      tag: "sees",
      means: ["truesight"],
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
    ).toEqual({ tag: "sees", means: ["vision"] });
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
      means: ["vision"],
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
    means: ["truesight"],
  });
  expect(resolveObserverSight({ ...hidden, senses: [] })).toEqual({
    tag: "doesNotSee",
  });
  expect(resolveObserverSight({ ...hidden, spatial: undefined })).toEqual({
    tag: "needsSpatialFacts",
  });
  expect(hidden.targetHidden).toBe(true);
});

// The combined cases of issue 1017, section 5, by number. The same cases are
// in packages/shared-algebras/proofs/rule-core/observer-sight-examples.qnt.
describe("combined sight cases", () => {
  const sees = (...means: readonly string[]) => ({ tag: "sees", means });
  const doesNotSee = { tag: "doesNotSee" };
  const away = (
    distance: number,
    place: Partial<ObserverSightSpatialFacts> = {},
  ): ObserverSightSpatialFacts => ({
    ...NEAR,
    distanceFeet: movementFeet(distance),
    ...place,
  });
  const dark = { illumination: "darkness" } as const;
  const magicallyDark = { ...dark, obscuredBy: "magicalDarkness" } as const;
  const fogged = { obscuredBy: "heavyObscurement" } as const;
  const blindsight60 = { kind: "blindsight", rangeFeet: 60 } as const;
  const truesight60 = { kind: "truesight", rangeFeet: 60 } as const;
  const devilishSight = {
    kind: "normalSightInTheDark",
    rangeFeet: 120,
  } as const;

  test.each([
    [
      "1: Blinded with Truesight",
      { observerBlinded: true, senses: [truesight60], spatial: away(30) },
      doesNotSee,
    ],
    [
      "2: Blinded with Blindsight, Three-Quarters Cover",
      {
        observerBlinded: true,
        senses: [blindsight30],
        spatial: away(20, { cover: "threeQuarters" }),
      },
      sees("blindsight"),
    ],
    [
      "3: Blinded with Blindsight, Total Cover",
      {
        observerBlinded: true,
        senses: [blindsight30],
        spatial: away(20, { cover: "total" }),
      },
      doesNotSee,
    ],
    [
      "4: Darkvision in nonmagical Darkness",
      { senses: [darkvision60], spatial: away(40, dark) },
      sees("darkvision"),
    ],
    [
      "5: Darkvision in magical Darkness",
      { senses: [darkvision60], spatial: away(40, magicallyDark) },
      doesNotSee,
    ],
    [
      "6: Devil's Sight in magical Darkness",
      { senses: [devilishSight], spatial: away(40, magicallyDark) },
      sees("normalSightInTheDark"),
    ],
    [
      "6: Devil's Sight at the end of its range",
      { senses: [devilishSight], spatial: away(120, dark) },
      sees("normalSightInTheDark"),
    ],
    [
      "6: Devil's Sight past its range",
      { senses: [devilishSight], spatial: away(125, dark) },
      doesNotSee,
    ],
    [
      "6: Devil's Sight in fog",
      { senses: [devilishSight], spatial: away(40, fogged) },
      doesNotSee,
    ],
    [
      "7: Truesight in fog",
      { senses: [truesight60], spatial: away(40, fogged) },
      doesNotSee,
    ],
    [
      "8: Truesight in magical Darkness",
      { senses: [truesight60], spatial: away(40, magicallyDark) },
      sees("truesight"),
    ],
    [
      "9: Truesight short of an Invisible target",
      { targetInvisible: true, senses: [truesight60], spatial: away(90) },
      doesNotSee,
    ],
    [
      "10: See Invisibility in Darkness",
      {
        targetInvisible: true,
        observerSeesInvisibleAndEthereal: true,
        spatial: away(10, dark),
      },
      doesNotSee,
    ],
    [
      "11: Faerie Fire's own light, reported by the table",
      { spatial: away(10, { illumination: "dimLight" }) },
      sees("vision"),
    ],
    [
      "12: Hidden",
      { targetHidden: true, targetInvisible: true, spatial: away(30) },
      doesNotSee,
    ],
    [
      "13: Truesight against Hidden behind Three-Quarters Cover",
      {
        targetHidden: true,
        targetInvisible: true,
        senses: [truesight60],
        spatial: away(30, { cover: "threeQuarters" }),
      },
      sees("truesight"),
    ],
    [
      "14: See Invisibility into the Ethereal Plane",
      {
        targetEthereal: true,
        observerSeesInvisibleAndEthereal: true,
        spatial: away(30),
      },
      sees("vision"),
    ],
    [
      "15: Truesight into the Ethereal Plane",
      { targetEthereal: true, senses: [truesight60], spatial: away(60) },
      sees("truesight"),
    ],
    [
      "16: Blindsight into the Ethereal Plane",
      { targetEthereal: true, senses: [blindsight60], spatial: away(60) },
      doesNotSee,
    ],
    [
      "19: the observer stands in fog",
      { spatial: away(30, fogged) },
      doesNotSee,
    ],
    [
      "20: vision and Truesight both reach",
      { senses: [truesight60], spatial: away(40) },
      sees("vision", "truesight"),
    ],
  ] as const)("%s", (_name, overrides, expected) => {
    expect(resolveObserverSight(facts(overrides))).toEqual(expected);
  });

  test.each([
    ["17: a flier is out of Tremorsense's reach", false, "notLocated"],
    ["18: a target on the same floor", true, "byTremorsense"],
  ] as const)("%s", (_name, sharedSurfaceContact, tag) => {
    const sensing = facts({
      observerBlinded: true,
      senses: [{ kind: "tremorsense", rangeFeet: 60 }],
      spatial: away(20, { sharedSurfaceContact }),
    });
    expect(resolveObserverLocation(sensing)).toEqual({ tag });
    expect(resolveObserverSight(sensing)).toEqual(doesNotSee);
  });

  // character-origins.md, Stonecunning: "You must be on a stone surface or
  // touching a stone surface to use this Tremorsense."
  test.each([
    ["on stone", 60, { observerTouchingStone: true }, "byTremorsense"],
    ["beyond its range", 65, { observerTouchingStone: true }, "notLocated"],
    ["off stone", 20, { observerTouchingStone: false }, "notLocated"],
    ["stone not reported", 20, {}, "notLocated"],
    [
      "a flier",
      20,
      { observerTouchingStone: true, sharedSurfaceContact: false },
      "notLocated",
    ],
  ] as const)(
    "a Tremorsense that needs stone, %s",
    (_name, distance, place, tag) => {
      const sensing = facts({
        observerBlinded: true,
        senses: [
          {
            kind: "tremorsense",
            rangeFeet: 60,
            requiresContactWith: "stone",
          },
        ],
        spatial: {
          ...away(distance, { sharedSurfaceContact: true }),
          ...place,
        },
      });
      expect(resolveObserverLocation(sensing)).toEqual({ tag });
      expect(resolveObserverSight(sensing)).toEqual(doesNotSee);
    },
  );

  test("Tremorsense doesn't reach the Ethereal Plane", () => {
    expect(
      resolveObserverLocation(
        facts({
          targetEthereal: true,
          senses: [tremorsense30],
          spatial: away(20, { sharedSurfaceContact: true }),
        }),
      ),
    ).toEqual({ tag: "notLocated" });
  });

  test("a rule can ask about some means only", () => {
    const blurBypass = ["blindsight", "truesight"] as const;
    const by = (overrides: Parameters<typeof facts>[0]) =>
      resolveObserverSightBy(facts(overrides), blurBypass);
    expect(by({ senses: [truesight60], spatial: away(40) })).toEqual(
      sees("truesight"),
    );
    expect(by({ senses: [truesight60], spatial: away(65) })).toEqual(
      doesNotSee,
    );
    expect(by({ spatial: NEAR })).toEqual(doesNotSee);
    // A means asked about twice is one means.
    expect(
      resolveObserverSightBy(
        facts({ senses: [truesight60], spatial: away(40) }),
        ["truesight", "truesight"],
      ),
    ).toEqual(sees("truesight"));
    // Vision needs no facts here, but this question does.
    expect(by({ senses: [truesight60] })).toEqual({ tag: "needsSpatialFacts" });
  });

  test("an Unconscious observer perceives nothing", () => {
    const unaware = {
      observerUnconscious: true,
      senses: [blindsight60, truesight60, tremorsense30],
    };
    expect(resolveObserverSight(facts(unaware))).toEqual(doesNotSee);
    expect(resolveObserverLocation(facts(unaware))).toEqual({
      tag: "notLocated",
    });
    expect(
      resolveObserverLocation(
        facts({
          ...unaware,
          spatial: away(5, { sharedSurfaceContact: true }),
        }),
      ),
    ).toEqual({ tag: "notLocated" });
  });

  test.each([
    ["an open line", {}, {}, "withinLineOfSight"],
    ["Blinded", { observerBlinded: true }, {}, "withinLineOfSight"],
    ["an Invisible target", { targetInvisible: true }, {}, "withinLineOfSight"],
    ["no sight line", {}, { hasSightLine: false }, "outOfLineOfSight"],
    ["a transparent barrier", {}, { cover: "total" }, "withinLineOfSight"],
    ["Darkness", {}, dark, "outOfLineOfSight"],
    [
      "Darkness and Darkvision",
      { senses: [darkvision60] },
      dark,
      "withinLineOfSight",
    ],
    [
      "magical Darkness and Darkvision",
      { senses: [darkvision60] },
      magicallyDark,
      "outOfLineOfSight",
    ],
    [
      "magical Darkness and Devil's Sight",
      { senses: [devilishSight] },
      magicallyDark,
      "withinLineOfSight",
    ],
    [
      "magical Darkness and Truesight",
      { senses: [truesight60] },
      magicallyDark,
      "withinLineOfSight",
    ],
    [
      "fog and Truesight",
      { senses: [truesight60] },
      fogged,
      "outOfLineOfSight",
    ],
    [
      "fog and Blindsight, which sees without it",
      { senses: [blindsight60] },
      fogged,
      "outOfLineOfSight",
    ],
  ] as const)("line of sight: %s", (_name, overrides, place, tag) => {
    expect(
      resolveObserverLineOfSight(
        facts({ ...overrides, spatial: away(10, place) }),
      ),
    ).toEqual({ tag });
  });

  test("line of sight is never assumed", () => {
    expect(resolveObserverLineOfSight(facts())).toEqual({
      tag: "needsSpatialFacts",
    });
  });
});
