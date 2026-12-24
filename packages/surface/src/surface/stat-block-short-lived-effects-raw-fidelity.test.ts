import { describe, expect, test } from "vitest";

import {
  authoredProcedureProjection,
  loadRawStatBlockSourceFixture,
  rawProcedureProjection,
} from "./stat-block-raw-fidelity-fixture.test-support.ts";

const MONSTERS = loadRawStatBlockSourceFixture(
  ".references/srd-5.2.1/monsters-A-Z.md",
);

const SPEED_DECREASE = {
  kind: "decrease_speed",
  feet: 10,
  expiresAt: { kind: "target_next_turn_end" },
};

const effectsAfterDamage = (
  projection: ReturnType<typeof rawProcedureProjection>,
): readonly unknown[] | undefined =>
  projection?.kind === "attack_roll"
    ? projection.onHit.filter(({ kind }) => kind !== "damage")
    : undefined;

describe("short-lived hit effect RAW fidelity", () => {
  test.each([
    [
      "Worg",
      "Bite",
      {
        kind: "next_attack_roll_advantage",
        appliesTo: "rolls_against_target",
        expiresAt: { kind: "source_next_turn_start" },
      },
    ],
    [
      "Pirate Captain",
      "Rapier",
      {
        kind: "next_attack_roll_advantage",
        appliesTo: "rolls_by_source",
        expiresAt: { kind: "current_turn_end" },
      },
    ],
    [
      "Balor",
      "Lightning Blade",
      {
        kind: "prevent_reactions",
        expiresAt: { kind: "source_next_turn_start" },
      },
    ],
    ["Frost Giant", "Great Bow", SPEED_DECREASE],
    ["Merfolk Skirmisher", "Ocean Spear", SPEED_DECREASE],
  ] as const)(
    "%s's %s does what its hit prints after the damage",
    (statBlock, procedure, effect) => {
      const raw = rawProcedureProjection(MONSTERS, statBlock, procedure);

      expect(effectsAfterDamage(raw)).toEqual([effect]);
      expect(
        authoredProcedureProjection(MONSTERS, statBlock, procedure),
      ).toEqual(raw);
    },
  );

  test.each(["Frost Giant", "Balor", "Pirate Captain"])(
    "%s's Multiattack runs, because each of its attacks does",
    (statBlock) => {
      const raw = rawProcedureProjection(MONSTERS, statBlock, "Multiattack");

      expect(raw).toMatchObject({ kind: "multiattack" });
      expect(
        authoredProcedureProjection(MONSTERS, statBlock, "Multiattack"),
      ).toEqual(raw);
    },
  );

  test("the printed Speed decrease is read, not assumed", () => {
    const source = MONSTERS.source.replaceAll(
      "Speed decreases by 10 feet until the end of its next turn",
      "Speed decreases by 15 feet until the end of its next turn",
    );
    expect(source).not.toBe(MONSTERS.source);

    expect(
      effectsAfterDamage(
        rawProcedureProjection(MONSTERS, "Frost Giant", "Great Bow", source),
      ),
    ).toEqual([{ ...SPEED_DECREASE, feet: 15 }]);
  });

  test.each([
    [
      "Advantage on every attack roll",
      "Worg",
      "Bite",
      "the next attack roll made against the target before",
      "each attack roll made against the target before",
    ],
    [
      "Advantage that outlasts the turn",
      "Pirate Captain",
      "Rapier",
      "the next attack roll it makes before the end of this turn",
      "the next attack roll it makes before the end of its next turn",
    ],
    [
      "Advantage until the target's turn",
      "Worg",
      "Bite",
      "before the start of the worg's next turn has Advantage",
      "before the start of the target's next turn has Advantage",
    ],
    [
      "Advantage for the target",
      "Pirate Captain",
      "Rapier",
      "and the pirate has Advantage on the next attack roll",
      "and the target has Advantage on the next attack roll",
    ],
    [
      "no Reactions until the target's turn",
      "Balor",
      "Lightning Blade",
      "can't take Reactions until the start of the balor's next turn",
      "can't take Reactions until the start of the target's next turn",
    ],
    [
      "losing more than Reactions",
      "Balor",
      "Lightning Blade",
      "the target can't take Reactions until",
      "the target can't take Bonus Actions or Reactions until",
    ],
    [
      "a Speed decrease with another duration",
      "Frost Giant",
      "Great Bow",
      "Speed decreases by 10 feet until the end of its next turn",
      "Speed decreases by 10 feet for 1 minute",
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
