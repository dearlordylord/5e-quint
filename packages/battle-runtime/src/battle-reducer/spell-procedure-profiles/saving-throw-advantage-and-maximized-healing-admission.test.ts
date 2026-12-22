import { DistanceFeet, PositiveInteger } from "@dnd/shared/types";
import {
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellMechanicsRootPath,
  spellOngoingAttachmentPath,
  spellOngoingOperationEffectPath,
  spellOngoingOperationPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import { describe, expect, test } from "vitest";
import { sourceWith } from "./support-spell-procedure-admission.test-support.js";
import { savingThrowAdvantageAndMaximizedHealingProfile } from "./saving-throw-advantage-and-maximized-healing.ts";
import type { SpellOngoingMechanics } from "./spell-mechanics-admission.ts";

type Operation = SpellOngoingMechanics["operations"][number];
type RollAdvantage = Extract<
  Operation["effect"],
  { readonly kind: "modify_roll_advantage" }
>;

function admit(
  update: (mechanics: SpellOngoingMechanics) => SpellOngoingMechanics,
) {
  return savingThrowAdvantageAndMaximizedHealingProfile.admitMechanics(
    sourceWith("beacon_of_hope", (mechanics) => {
      if (mechanics.family !== "ongoing_effect")
        throw new Error("Expected Beacon of Hope ongoing mechanics.");
      return update(mechanics);
    }),
  );
}

function withOperations(
  update: (advantage: Operation, healing: Operation) => readonly Operation[],
) {
  return admit((mechanics) => {
    const [advantage, healing] = mechanics.operations;
    if (advantage === undefined || healing === undefined)
      throw new Error("Expected Beacon of Hope's two operations.");
    const [first, ...rest] = update(advantage, healing);
    if (first === undefined) throw new Error("Expected an operation.");
    return { ...mechanics, operations: [first, ...rest] };
  });
}

function withAdvantage(changes: Partial<RollAdvantage>) {
  return withOperations((advantage, healing) => {
    if (advantage.effect.kind !== "modify_roll_advantage")
      throw new Error("Expected Beacon of Hope's saving throw Advantage.");
    return [
      { ...advantage, effect: { ...advantage.effect, ...changes } },
      healing,
    ];
  });
}

function issues(result: ReturnType<typeof admit>) {
  if (result.tag !== "unsupported")
    throw new Error(`Expected unsupported mechanics, got ${result.tag}.`);
  return result.issues.map(({ failedFact, mechanicsPath }) => ({
    failedFact,
    mechanicsPath,
  }));
}

const missingSaveAdvantage = [
  { failedFact: "requiredOperations", mechanicsPath: spellMechanicsRootPath() },
  {
    failedFact: "effect",
    mechanicsPath: spellOngoingOperationEffectPath(PositiveInteger(1)),
  },
];

describe("saving throw Advantage and maximized healing admission", () => {
  test("reads the range, duration, level and save ability from the record", () => {
    const result = admit((mechanics) => ({
      ...mechanics,
      level: 5,
      range: { kind: "point", feet: DistanceFeet.make(90) },
      duration: {
        kind: "concentration",
        upTo: { unit: "minute", amount: 10 },
      },
      operations: [
        {
          trigger: { kind: "passive" },
          effect: {
            kind: "modify_roll_advantage",
            mode: "advantage",
            on: ["death_saving_throw", "saving_throw"],
            saveAbilityFilter: ["cha"],
          },
        },
        {
          trigger: { kind: "passive" },
          effect: { kind: "maximize_healing_received" },
        },
      ],
    }));
    expect(result).toMatchObject({
      tag: "supported",
      admitted: {
        facts: {
          level: 5,
          rangeFeet: 90,
          durationTicks: 100,
          savingThrowAbility: "cha",
        },
      },
    });
  });

  test("leaves spells that don't maximize healing to other procedures", () => {
    expect(withOperations((advantage) => [advantage])).toEqual({
      tag: "notRepresented",
    });
  });

  test("needs the saving throw Advantage as well as the healing", () => {
    expect(issues(withOperations((_advantage, healing) => [healing]))).toEqual([
      {
        failedFact: "requiredOperations",
        mechanicsPath: spellMechanicsRootPath(),
      },
    ]);
  });

  test.each([
    ["Disadvantage", { mode: "disadvantage" }],
    ["ability saves alone", { on: ["saving_throw"] }],
    [
      "Death Saving Throws and ability checks",
      { on: ["death_saving_throw", "ability_check"] },
    ],
    [
      "another roll as well",
      { on: ["saving_throw", "death_saving_throw", "ability_check"] },
    ],
    ["two abilities", { saveAbilityFilter: ["wis", "cha"] }],
    ["a use limit", { count: 1 }],
  ] satisfies readonly (readonly [string, Partial<RollAdvantage>])[])(
    "refuses an Advantage effect with %s",
    (_label, changes) => {
      expect(issues(withAdvantage(changes))).toEqual(missingSaveAdvantage);
    },
  );

  test("refuses an Advantage effect for every ability", () => {
    expect(
      issues(
        withOperations((advantage, healing) => [
          {
            ...advantage,
            effect: {
              kind: "modify_roll_advantage",
              mode: "advantage",
              on: ["saving_throw", "death_saving_throw"],
            },
          },
          healing,
        ]),
      ),
    ).toEqual(missingSaveAdvantage);
  });

  test("refuses a repeated operation", () => {
    expect(
      issues(
        withOperations((advantage, healing) => [advantage, healing, healing]),
      ),
    ).toEqual([
      {
        failedFact: "effect",
        mechanicsPath: spellOngoingOperationEffectPath(PositiveInteger(3)),
      },
    ]);
  });

  test("refuses an operation that isn't passive", () => {
    expect(
      issues(
        withOperations((advantage, healing) => [
          advantage,
          { ...healing, trigger: { kind: "on_attached_damaged" } },
        ]),
      ),
    ).toEqual([
      {
        failedFact: "passiveOperation",
        mechanicsPath: spellOngoingOperationPath(PositiveInteger(2)),
      },
    ]);
  });

  test.each([
    ["one target", { mode: "one", targetKinds: ["creature"] }],
    [
      "creatures and objects",
      { mode: "any_number", targetKinds: ["creature", "object"] },
    ],
    ["targets of any kind", { mode: "any_number" }],
  ] as const)("refuses %s", (_label, selection) => {
    expect(
      issues(
        admit((mechanics) => ({
          ...mechanics,
          attachment: {
            kind: "hole",
            holeId: "target",
            label: "target",
            value: { kind: "target", selection },
          },
        })),
      ),
    ).toEqual([
      { failedFact: "attachment", mechanicsPath: spellOngoingAttachmentPath() },
    ]);
  });

  test("refuses another casting time, range or duration", () => {
    expect(
      issues(
        admit((mechanics) => ({
          ...mechanics,
          castingTime: { kind: "bonus_action" },
        })),
      ),
    ).toEqual([
      {
        failedFact: "castingTime",
        mechanicsPath: spellMechanicsHeaderPath("castingTime"),
      },
    ]);
    expect(
      issues(
        admit((mechanics) => ({ ...mechanics, range: { kind: "touch" } })),
      ),
    ).toEqual([
      {
        failedFact: "range",
        mechanicsPath: spellMechanicsHeaderPath("range"),
      },
    ]);
    expect(
      issues(
        admit((mechanics) => ({
          ...mechanics,
          duration: { kind: "timed", value: { unit: "minute", amount: 1 } },
        })),
      ),
    ).toEqual([
      { failedFact: "duration", mechanicsPath: spellDurationValuePath() },
    ]);
  });
});
