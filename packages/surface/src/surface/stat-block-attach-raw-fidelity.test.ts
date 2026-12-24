import { describe, expect, test } from "vitest";

import {
  authoredProcedureProjection,
  loadRawStatBlockSourceFixture,
  rawProcedureProjection,
} from "./stat-block-raw-fidelity-fixture.test-support.ts";

const MONSTERS = loadRawStatBlockSourceFixture(
  ".references/srd-5.2.1/monsters-A-Z.md",
);

describe("attaching hit effect RAW fidelity", () => {
  test("the Stirge's Proboscis drains its target until it detaches", () => {
    const raw = rawProcedureProjection(MONSTERS, "Stirge", "Proboscis");

    expect(raw).toMatchObject({
      kind: "attack_roll",
      onHit: [
        { kind: "damage", damageType: "piercing" },
        {
          kind: "attach_to_target",
          whileAttached: {
            sourceAttacks: "cannot_repeat_this_attack",
            turnStartDamage: {
              damageType: "necrotic",
              amount: { static: 5, expr: { dice: 2, dieSize: 4 } },
            },
          },
          detach: {
            sourceMovementFeet: 5,
            action: { actor: "target_or_creature_within_5_feet" },
          },
        },
      ],
    });
    expect(raw).not.toHaveProperty("onHit.1.detach.action.check");
    expect(raw).not.toHaveProperty("onHit.1.maxCreatureSize");
    expect(
      authoredProcedureProjection(MONSTERS, "Stirge", "Proboscis"),
    ).toEqual(raw);
  });

  test("the Cloaker's Attach blinds its target and shares its own damage", () => {
    const raw = rawProcedureProjection(MONSTERS, "Cloaker", "Attach");

    expect(raw).toMatchObject({
      kind: "attack_roll",
      onHit: [
        { kind: "damage", damageType: "piercing" },
        {
          kind: "attach_to_target",
          maxCreatureSize: "large",
          whileAttached: {
            sourceAttacks: "repeats_this_attack_only_against_target",
            targetCondition: "blinded",
            halvesDamageAndTargetTakesTheSame: true,
          },
          detach: {
            sourceMovementFeet: 5,
            action: {
              actor: "target_or_creature_within_5_feet",
              check: { ability: "str", skill: "athletics", dc: 14 },
            },
          },
        },
      ],
    });
    expect(authoredProcedureProjection(MONSTERS, "Cloaker", "Attach")).toEqual(
      raw,
    );
  });

  test("the Darkmantle's Crush covers a Medium target it hit with Advantage", () => {
    const raw = rawProcedureProjection(MONSTERS, "Darkmantle", "Crush");

    expect(raw).toMatchObject({
      kind: "attack_roll",
      onHit: [
        { kind: "damage", damageType: "bludgeoning" },
        {
          kind: "attach_to_target",
          whileAttached: {
            sourceAttacks: "attacks_only_target_with_advantage",
            coversTarget: {
              when: "attack_roll_had_advantage",
              maxCreatureSize: "medium",
              condition: "blinded",
              suffocating: true,
            },
            sourceMovesOnlyWithTarget: true,
          },
          detach: {
            sourceMovementFeet: 5,
            action: {
              actor: "target",
              check: { ability: "str", skill: "athletics", dc: 13 },
            },
          },
        },
      ],
    });
    expect(raw).not.toHaveProperty("onHit.1.maxCreatureSize");
    expect(
      authoredProcedureProjection(MONSTERS, "Darkmantle", "Crush"),
    ).toEqual(raw);
  });

  test("the Cloaker's Multiattack runs, because its Attach does", () => {
    const raw = rawProcedureProjection(MONSTERS, "Cloaker", "Multiattack");

    expect(raw).toMatchObject({ kind: "multiattack" });
    expect(
      authoredProcedureProjection(MONSTERS, "Cloaker", "Multiattack"),
    ).toEqual(raw);
  });

  test.each([
    [
      "limiting another attack",
      "Stirge",
      "Proboscis",
      "the stirge can't make Proboscis attacks",
      "the stirge can't make Bite attacks",
    ],
    [
      "naming another creature",
      "Stirge",
      "Proboscis",
      "The stirge can detach itself by spending",
      "The bat can detach itself by spending",
    ],
    [
      "detaching another way",
      "Cloaker",
      "Attach",
      "on a DC 14 Strength (Athletics) check",
      "on a DC 14 Dexterity (Acrobatics) check",
    ],
    [
      "covering without Advantage",
      "Darkmantle",
      "Crush",
      " and the darkmantle had Advantage on the attack roll",
      "",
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
