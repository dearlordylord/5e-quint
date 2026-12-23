import { describe, expect, test } from "vitest";

import { decodeStatBlockRecordSync } from "./schema.ts";
import {
  authoredProcedureProjection,
  loadRawStatBlockSourceFixture,
  rawProcedureProjection,
} from "./stat-block-raw-fidelity-fixture.test-support.ts";

const ANIMALS = loadRawStatBlockSourceFixture(
  ".references/srd-5.2.1/animals.md",
);
const MONSTERS = loadRawStatBlockSourceFixture(
  ".references/srd-5.2.1/monsters-A-Z.md",
);

const SOURCE_START = "source_next_turn_start";
const SOURCE_END = "source_next_turn_end";
const TARGET_END = "target_next_turn_end";

const effectsOf = (
  projection: ReturnType<typeof rawProcedureProjection>,
): readonly unknown[] | undefined =>
  projection?.kind === "attack_roll" ? projection.onHit : undefined;

describe("condition-until-a-turn RAW fidelity", () => {
  test.each([
    [ANIMALS, "Giant Centipede", "Bite", "poisoned", SOURCE_START, {}],
    [ANIMALS, "Giant Vulture", "Gouge", "poisoned", TARGET_END, {}],
    [MONSTERS, "Assassin", "Shortsword", "poisoned", SOURCE_START, {}],
    [
      MONSTERS,
      "Bearded Devil",
      "Beard",
      "poisoned",
      SOURCE_START,
      { preventsHitPointRegain: true },
    ],
    [
      MONSTERS,
      "Bone Devil",
      "Infernal Sting",
      "poisoned",
      SOURCE_START,
      { preventsHitPointRegain: true },
    ],
    [MONSTERS, "Cloud Giant", "Thundercloud", "incapacitated", TARGET_END, {}],
    [MONSTERS, "Couatl", "Bite", "poisoned", SOURCE_END, {}],
    [MONSTERS, "Ettercap", "Bite", "poisoned", SOURCE_START, {}],
    [MONSTERS, "Hill Giant", "Trash Lob", "poisoned", TARGET_END, {}],
    [MONSTERS, "Lich", "Paralyzing Touch", "paralyzed", SOURCE_START, {}],
    [MONSTERS, "Merrow", "Bite", "poisoned", SOURCE_END, {}],
    [MONSTERS, "Oni", "Nightmare Ray", "frightened", SOURCE_START, {}],
    [MONSTERS, "Quasit", "Rend", "poisoned", SOURCE_START, {}],
    [MONSTERS, "Sprite", "Enchanting Bow", "charmed", SOURCE_START, {}],
    [MONSTERS, "Wyvern", "Sting", "poisoned", SOURCE_START, {}],
  ] as const)(
    "%#: %s's %s gives its condition as printed",
    (fixture, statBlock, procedure, condition, expiresAt, whileHeld) => {
      const raw = rawProcedureProjection(fixture, statBlock, procedure);

      expect(effectsOf(raw)?.at(-1)).toEqual({
        kind: "apply_condition",
        condition,
        expiresAt,
        ...whileHeld,
      });
      expect(
        authoredProcedureProjection(fixture, statBlock, procedure),
      ).toEqual(raw);
    },
  );

  test("a Storm Giant's Thunderbolt gives each of its two conditions", () => {
    const raw = rawProcedureProjection(MONSTERS, "Storm Giant", "Thunderbolt");

    expect(effectsOf(raw)?.slice(1)).toEqual(
      ["blinded", "deafened"].map((condition) => ({
        kind: "apply_condition",
        condition,
        expiresAt: SOURCE_START,
      })),
    );
    expect(
      authoredProcedureProjection(MONSTERS, "Storm Giant", "Thunderbolt"),
    ).toEqual(raw);
  });

  test.each([
    ["Assassin", "Multiattack"],
    ["Bone Devil", "Multiattack"],
    ["Ettercap", "Multiattack"],
    ["Hill Giant", "Multiattack"],
    ["Lich", "Multiattack"],
    ["Storm Giant", "Multiattack"],
    ["Wyvern", "Multiattack"],
  ])("the %s's %s names attacks that all run", (...at) => {
    const raw = rawProcedureProjection(MONSTERS, ...at);

    expect(raw).toMatchObject({ kind: "multiattack" });
    expect(authoredProcedureProjection(MONSTERS, ...at)).toEqual(raw);
  });

  test.each([
    [
      "a turn boundary no printed attack uses",
      "until the start of the assassin's next turn.",
      "until the start of its next turn.",
    ],
    [
      "an unread sentence after the condition",
      "until the start of the assassin's next turn.",
      "until the start of the assassin's next turn. The target glows.",
    ],
  ])("%s keeps the attack text-only", (_, printed, changed) => {
    const source = MONSTERS.source.replaceAll(printed, changed);
    expect(source).not.toBe(MONSTERS.source);

    expect(
      rawProcedureProjection(MONSTERS, "Assassin", "Shortsword", source),
    ).toMatchObject({ kind: "textOnly" });
  });
});

describe("condition-until-a-Long-Rest-save RAW fidelity", () => {
  test("the Otyugh's Bite gives its condition and the later save", () => {
    const raw = rawProcedureProjection(MONSTERS, "Otyugh", "Bite");

    expect(effectsOf(raw)).toEqual([
      expect.objectContaining({ kind: "damage", damageType: "piercing" }),
      {
        kind: "apply_condition_until_long_rest_save",
        condition: "poisoned",
        savesAt: "target_finishes_long_rest",
        ability: "con",
        dc: 15,
        onFail: {
          kind: "decrease_hit_point_maximum",
          hitPointMaximumDecrease: {
            kind: "dice_expression",
            static: 5,
            expr: { dice: 1, dieSize: 10 },
          },
          lastsUntil: "condition_ends",
        },
      },
    ]);
    expect(authoredProcedureProjection(MONSTERS, "Otyugh", "Bite")).toEqual(
      raw,
    );
  });

  test.each([
    [
      "a save at another time",
      "Whenever the Poisoned target finishes a Long Rest",
      "Whenever the Poisoned target finishes a Short Rest",
    ],
    [
      "a Hit Point maximum that comes back another way",
      "doesn't return to normal until the Poisoned condition ends",
      "doesn't return to normal until the Charmed condition ends",
    ],
    [
      "a success that leaves the condition",
      "_Success:_ The Poisoned condition ends",
      "_Success:_ Nothing happens",
    ],
  ])("%s keeps the Otyugh's Bite text-only", (_, printed, changed) => {
    const source = MONSTERS.source.replaceAll(printed, changed);
    expect(source).not.toBe(MONSTERS.source);

    expect(
      rawProcedureProjection(MONSTERS, "Otyugh", "Bite", source),
    ).toMatchObject({ kind: "textOnly" });
  });
});

describe("condition-until-a-turn authored attacks", () => {
  const devil = MONSTERS.records.find(({ name }) => name === "Bearded Devil");
  if (devil === undefined) throw new Error("requires the Bearded Devil");
  const withRegainClause = (preventsHitPointRegain: boolean) => ({
    ...devil,
    statBlock: {
      ...devil.statBlock,
      actions: devil.statBlock.actions?.map((entry) =>
        entry.kind === "executable" && entry.procedure.kind === "attack_roll"
          ? {
              ...entry,
              procedure: {
                ...entry.procedure,
                onHit: entry.procedure.onHit.map((effect) =>
                  effect.kind === "apply_condition"
                    ? { ...effect, preventsHitPointRegain }
                    : effect,
                ),
              },
            }
          : entry,
      ),
    },
  });

  test("states the Hit Point clause or leaves it out", () => {
    expect(() =>
      decodeStatBlockRecordSync(withRegainClause(true)),
    ).not.toThrow();
    expect(() => decodeStatBlockRecordSync(withRegainClause(false))).toThrow();
  });
});
