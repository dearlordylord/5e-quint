// "You can see" of a spell's target, from the question to the answer.
//
// SRD 5.2.1 rules-glossary.md:994, Invisible: "You aren't affected by any effect
// that requires its target to be seen unless the effect's creator can somehow
// see you." rules-glossary.md, "Blinded": "You can't see and automatically fail
// any ability check that requires sight." ASSUMPTIONS.md A106 says what the
// battle knows of it and what the table answers.
import { movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { spellTargetAllocationFill } from "./battle-runtime.test-support.ts";
import type { ObserverSightLineFacts } from "./battle-reducer/observer-sight.ts";
import {
  DARK,
  LIT,
  senseUnitRefs,
  type Sense,
} from "./creature-sight-cases.test-support.ts";
import {
  A,
  B,
  C,
  battleOf,
  person,
  spells,
  type HuntTable,
  type Traits,
} from "./hunt-reactions-table.test-support.ts";
import {
  castAt,
  names,
  pickRefusal,
  targetHole,
  type TargetHole,
} from "./hunt-surface-ambiguity-table.test-support.ts";
import {
  battleActSpellPresentation,
  type BattleFill,
  type CombatantId,
} from "./index.ts";

const FOG = {
  ...LIT,
  obscuredBy: "heavyObscurement",
} satisfies ObserverSightLineFacts;

/** What the table says of a chosen creature. */
type Place = {
  readonly feet?: number;
  readonly line?: ObserverSightLineFacts;
};

const caster = (spellId: string, sense?: Sense, level: 1 | 2 | 3 = 1): Traits => ({
  ...spells([spellId, "see_invisibility"], level, [], 4),
  characterUnitRefs: senseUnitRefs(sense, "wizard"),
});

/** C hides B, blinds A or does neither; then it is A's turn. */
function scene(
  how: "plain" | "B Invisible" | "A Blinded",
  spellId: string,
  { sense, level }: { sense?: Sense; level?: 1 | 2 | 3 } = {},
): HuntTable {
  const t = battleOf(
    false,
    person(C, 40, 40, spells(["invisibility", "blindness_deafness"], 2)),
    person(A, 30, 40, caster(spellId, sense, level)),
    person(B, 20, 40),
  );
  if (how === "B Invisible") castAt(t, C, "invisibility", B);
  if (how === "A Blinded") castAt(t, C, "blindness_deafness", A);
  t.endTurn(C);
  return t;
}

/** The answer that names the creature at this place. */
function placed(
  hole: TargetHole,
  targetId: CombatantId,
  { feet, line }: Place = {},
): BattleFill {
  const fill = names(hole, A, targetId);
  if (!("spatialFacts" in fill)) throw new Error("Expected a target's facts.");
  return {
    ...fill,
    spatialFacts: (fill.spatialFacts ?? []).map((fact) =>
      fact.kind === "spellTarget"
        ? {
            ...fact,
            ...(feet === undefined ? {} : { distanceFeet: movementFeet(feet) }),
            ...(line === undefined ? {} : { targetSightFacts: line }),
          }
        : fact,
    ),
  } as BattleFill;
}

/** Whether the battle offers to cast the spell now, not to ready it. */
const offersCasting = (t: HuntTable, spellId: string) =>
  t
    .acts()
    .some(
      (act) =>
        (act.subject.tag === "actionSpell" ||
          act.subject.tag === "bonusActionSpell") &&
        act.subject.mode.tag === "cast" &&
        battleActSpellPresentation(act)?.invocation.spellId === spellId,
    );

const refusal = (t: HuntTable, targetId: CombatantId, place?: Place) =>
  t.refusal({
    kind: "ordinarySubject",
    subject: t.holes().replaySubject,
    fills: [placed(targetHole(t), targetId, place)],
  });

// spells.md, "Command": "one creature you can see within range", 60 feet, level 1.
// "Magic Missile": "a creature of your choice that you can see within range",
// 120 feet, level 1. "Haste": "a willing creature that you can see", 30 feet,
// level 3. "Enlarge/Reduce": "a creature or an object you can see within
// range", 30 feet, level 2.
const SPELLS = [
  ["command", 1, 60],
  ["magic_missile", 1, 120],
  ["enlarge_reduce", 2, 30],
  ["haste", 3, 30],
] as const;

describe.each(SPELLS)("%s", (spellId, level, range) => {
  test("an Invisible creature isn't offered, the others are", () => {
    const t = scene("B Invisible", spellId, { level });
    t.cast(spellId);
    expect(targetHole(t).choices).not.toContain(B);
    expect(targetHole(t).choices).toContain(C);
  });
  // Readying Magic Missile names no target yet, so that stays on offer.
  test("a Blinded caster isn't offered the casting", () => {
    const t = scene("A Blinded", spellId, { level });
    expect(offersCasting(t, spellId)).toBe(false);
    expect(offersCasting(scene("plain", spellId, { level }), spellId)).toBe(
      true,
    );
  });
  test("fog refuses the target, and the question stays open", () => {
    const t = scene("plain", spellId, { level });
    t.cast(spellId);
    expect(refusal(t, B, { feet: 20, line: FOG })).toMatch(
      /can't see.*targetSightFacts/,
    );
    expect(refusal(t, C, { feet: 20, line: LIT })).toBeNull();
    expect(refusal(t, B, { feet: 20, line: LIT })).toBeNull();
  });
  test("a distance past the range refuses it, and names the distance", () => {
    const t = scene("plain", spellId, { level });
    t.cast(spellId);
    expect(refusal(t, B, { feet: range + 5, line: LIT })).toMatch(
      new RegExp(`${range + 5} feet.*${range} feet`),
    );
    expect(refusal(t, B, { feet: range, line: LIT })).toBeNull();
  });
  test("a target in plain sight needs no facts of sight", () => {
    const t = scene("plain", spellId, { level });
    t.cast(spellId);
    expect(refusal(t, B)).toBeNull();
  });
});

describe("the senses of the caster", () => {
  // rules-glossary.md, "Truesight": "You see invisible creatures and objects."
  test("Truesight shows an Invisible creature within its 30 feet", () => {
    const t = scene("B Invisible", "command", { sense: "truesight" });
    t.cast("command");
    expect(targetHole(t)).toMatchObject({
      choices: expect.arrayContaining([B, C]),
      targetSightRequest: {
        kind: "actorSeesTarget",
        actorId: A,
        sightFactsRequiredFor: [B],
      },
    });
    expect(refusal(t, B)).toMatch(/supply/);
    expect(refusal(t, B, { feet: 30, line: LIT })).toBeNull();
    expect(refusal(t, B, { feet: 35, line: LIT })).toMatch(/can't see/);
  });
  // rules-glossary.md, "Blindsight": "you can see within a specific range
  // without relying on physical sight. Within that range, you can see anything
  // that isn't behind Total Cover even if you have the Blinded condition or are
  // in Darkness."
  test("Blindsight serves a Blinded caster, in fog too", () => {
    const t = scene("A Blinded", "command", { sense: "blindsight" });
    t.cast("command");
    expect(refusal(t, B, { feet: 30, line: FOG })).toBeNull();
    expect(refusal(t, B, { feet: 35, line: LIT })).toMatch(/can't see/);
  });
  test("Darkvision reaches into Darkness, bare eyes don't", () => {
    const answered = (sense?: Sense) => {
      const t = scene("plain", "command", sense === undefined ? {} : { sense });
      t.cast("command");
      return refusal(t, B, { feet: 30, line: DARK });
    };
    expect(answered("darkvision")).toBeNull();
    expect(answered()).toMatch(/can't see/);
  });
  // spells.md, "See Invisibility": "you see creatures and objects that have the
  // Invisible condition as if they were visible"
  test("See Invisibility shows it without facts", () => {
    const t = scene("B Invisible", "haste", { level: 3 });
    castSelf(t, "see_invisibility");
    t.endTurn(A);
    t.endTurn(B);
    t.endTurn(C);
    t.cast("haste");
    expect(targetHole(t).choices).toContain(B);
    expect(refusal(t, B)).toBeNull();
  });
});

function castSelf(t: HuntTable, spellId: string) {
  t.cast(spellId);
  if (t.asks() !== "nothing") throw new Error(`${spellId} asks ${t.asks()}.`);
}

describe("Magic Missile shared among several", () => {
  const darts = (hole: TargetHole, ...targetIds: readonly CombatantId[]) => {
    if (hole.kind !== "spellTargetAllocation")
      throw new Error("Expected the darts' question.");
    const [first, ...others] = targetIds;
    return spellTargetAllocationFill(
      hole,
      [
        {
          targetId: first as CombatantId,
          count: hole.allocationCount - others.length,
        },
        ...others.map((targetId) => ({ targetId, count: 1 })),
      ],
      A,
    );
  };
  test("one unseen creature refuses the share; those seen still take it", () => {
    const t = scene("B Invisible", "magic_missile");
    t.cast("magic_missile");
    const answer = (...targetIds: readonly CombatantId[]) =>
      t.refusal({
        kind: "ordinarySubject",
        subject: t.holes().replaySubject,
        fills: [darts(targetHole(t), ...targetIds)],
      });
    expect(answer(C, B)).toMatch(/can't see B/);
    expect(answer(C)).toBeNull();
  });
});

describe("a target lost from sight", () => {
  // The table saw the question while B stood in plain view.
  test("between the offer and the answer", () => {
    const seen = scene("plain", "command");
    seen.cast("command");
    const answer = placed(targetHole(seen), B);
    const t = scene("B Invisible", "command");
    t.cast("command");
    expect(
      t.refusal({
        kind: "ordinarySubject",
        subject: t.holes().replaySubject,
        fills: [answer],
      }),
    ).toMatch(/can't see B/);
  });
});

// spells.md, "Misty Step": "to an unoccupied space you can see". "Heat Metal":
// "Choose a manufactured metal object ... that you can see within range". Both
// questions ask the table, and neither reads the caster's own conditions yet.
test.fails.each(["misty_step", "heat_metal"] as const)(
  "RED %s: a Blinded caster is told that it can't see",
  (spellId) => {
    expect(pickRefusal(spellId, "caster Blinded")).toMatch(/can't see/);
  },
);
