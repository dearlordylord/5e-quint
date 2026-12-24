import { describe, expect, test } from "vitest";

import {
  authoredProcedureProjection,
  loadRawStatBlockSourceFixture,
  rawProcedureProjection,
} from "./stat-block-raw-fidelity-fixture.test-support.ts";

const MONSTERS = loadRawStatBlockSourceFixture(
  ".references/srd-5.2.1/monsters-A-Z.md",
);

const NEXT_ATTACK_ROLL_DISADVANTAGE = {
  kind: "next_attack_roll_disadvantage",
  expiresAt: { kind: "target_next_turn_end" },
};

const push = (feet: number, maxCreatureSize?: string) => ({
  kind: "forced_movement",
  direction: "straight_away_from_source",
  distance: { kind: "up_to", feet },
  ...(maxCreatureSize === undefined ? {} : { maxCreatureSize }),
});

const pull = (
  kind: "up_to" | "exactly",
  feet: number,
  maxCreatureSize: string,
) => ({
  kind: "forced_movement",
  direction: "straight_toward_source",
  distance: { kind, feet },
  maxCreatureSize,
});

const effectsAfterDamage = (
  projection: ReturnType<typeof rawProcedureProjection>,
): readonly unknown[] | undefined =>
  projection?.kind === "attack_roll"
    ? projection.onHit.filter(({ kind }) => kind !== "damage")
    : undefined;

describe("push, pull and next attack roll RAW fidelity", () => {
  test.each([
    ["Satyr", "Hooves", [push(10, "medium")]],
    ["Tough Boss", "Warhammer", [push(10, "large")]],
    ["Fire Giant", "Hammer Throw", [push(15), NEXT_ATTACK_ROLL_DISADVANTAGE]],
    ["Merrow", "Harpoon", [pull("up_to", 15, "large")]],
    ["Shambling Mound", "Charged Tendril", [pull("exactly", 5, "medium")]],
    [
      "Balor",
      "Flame Whip",
      [
        pull("up_to", 25, "huge"),
        {
          kind: "apply_condition_if_target_size_at_most",
          condition: "prone",
          maxCreatureSize: "huge",
        },
      ],
    ],
    ["Ettin", "Morningstar", [NEXT_ATTACK_ROLL_DISADVANTAGE]],
  ] as const)(
    "%s's %s does what its hit prints after the damage",
    (statBlock, procedure, effects) => {
      const raw = rawProcedureProjection(MONSTERS, statBlock, procedure);

      expect(effectsAfterDamage(raw)).toEqual(effects);
      expect(
        authoredProcedureProjection(MONSTERS, statBlock, procedure),
      ).toEqual(raw);
    },
  );

  test.each(["Tough Boss", "Fire Giant", "Merrow", "Ettin"])(
    "%s's Multiattack runs, because each of its attacks does",
    (statBlock) => {
      const raw = rawProcedureProjection(MONSTERS, statBlock, "Multiattack");

      expect(raw).toMatchObject({ kind: "multiattack" });
      expect(
        authoredProcedureProjection(MONSTERS, statBlock, "Multiattack"),
      ).toEqual(raw);
    },
  );

  test("a push that ends the hit needs no Disadvantage after it", () => {
    const source = MONSTERS.source.replaceAll(
      " and has Disadvantage on the next attack roll it makes before the end of its next turn",
      "",
    );
    expect(source).not.toBe(MONSTERS.source);

    expect(
      effectsAfterDamage(
        rawProcedureProjection(MONSTERS, "Fire Giant", "Hammer Throw", source),
      ),
    ).toEqual([push(15)]);
  });

  test("a push can be of exactly the printed distance", () => {
    const source = MONSTERS.source.replaceAll(
      "the target is pushed up to 15 feet",
      "the target is pushed 15 feet",
    );
    expect(source).not.toBe(MONSTERS.source);

    expect(
      effectsAfterDamage(
        rawProcedureProjection(MONSTERS, "Fire Giant", "Hammer Throw", source),
      )?.[0],
    ).toMatchObject({ distance: { kind: "exactly", feet: 15 } });
  });

  test.each([
    [
      "a direction no printed attack uses",
      "Satyr",
      "Hooves",
      "the satyr pushes the target up to 10 feet straight away from itself",
      "the satyr pushes the target up to 10 feet in any direction",
    ],
    [
      "a different movement",
      "Merrow",
      "Harpoon",
      "the merrow pulls the target up to 15 feet",
      "the merrow drags the target up to 15 feet",
    ],
    [
      "a second consequence",
      "Balor",
      "Flame Whip",
      "and the target has the Prone condition",
      "and the target drops what it is holding",
    ],
    [
      "Disadvantage on more than the next attack roll",
      "Ettin",
      "Morningstar",
      "has Disadvantage on the next attack roll it makes",
      "has Disadvantage on each attack roll it makes",
    ],
  ])(
    "%s keeps the attack text-only",
    (_, statBlock, attack, printed, changed) => {
      const source = MONSTERS.source.replaceAll(printed, changed);
      expect(source).not.toBe(MONSTERS.source);

      expect(
        rawProcedureProjection(MONSTERS, statBlock, attack, source),
      ).toMatchObject({ kind: "textOnly" });
    },
  );
});
