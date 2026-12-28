import { PositiveInteger } from "@dnd/shared/types";
import {
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellOngoingAttachmentPath,
  spellOngoingInitialPhasePath,
  spellOngoingOperationEffectPath,
  spellOngoingOperationPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { SpellMechanics } from "@dnd/surface/surface/types";
import { describe, expect, test } from "vitest";
import { mistCloudFormProfile } from "./mist-cloud-form.ts";
import { sourceWith } from "./support-spell-procedure-admission.test-support.js";

type OngoingMechanics = Extract<
  SpellMechanics,
  { readonly family: "ongoing_effect" }
>;
type Operation = OngoingMechanics["operations"][number];
type Transformation = Extract<
  Operation["effect"],
  { readonly kind: "transform_target" }
>;

function admit(update: (mechanics: OngoingMechanics) => SpellMechanics) {
  return mistCloudFormProfile.admitMechanics(
    sourceWith("gaseous_form", (mechanics) => {
      if (mechanics.family !== "ongoing_effect")
        throw new Error("Expected Gaseous Form ongoing effect mechanics.");
      return update(mechanics);
    }),
  );
}

function withTransformation(
  update: (transformation: Transformation) => Operation["effect"],
) {
  return admit((mechanics) => {
    const [operation] = mechanics.operations;
    if (operation.effect.kind !== "transform_target")
      throw new Error("Expected Gaseous Form's transformation.");
    return {
      ...mechanics,
      operations: [{ ...operation, effect: update(operation.effect) }],
    };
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

const FIRST = PositiveInteger(1);

describe("mist cloud form admission", () => {
  test("reads the duration, the form and the target count from the record", () => {
    expect(
      admit((mechanics) => ({
        ...mechanics,
        duration: {
          kind: "concentration",
          upTo: { unit: "minute", amount: 10 },
        },
      })),
    ).toMatchObject({
      tag: "supported",
      admitted: {
        facts: {
          durationTicks: 100,
          mistCloud: { movement: { speedKind: "fly", feet: 10, hover: true } },
          targetCount: { base: 1, baseLevel: 3, perSlotAboveBase: 1 },
        },
      },
    });
  });

  test("leaves other transformations to other procedures", () => {
    expect(withTransformation(() => ({ kind: "none" }))).toEqual({
      tag: "notRepresented",
    });
  });

  test("needs all three of the ways back", () => {
    expect(
      issues(
        withTransformation((transformation) => ({
          ...transformation,
          revertTriggers: [{ kind: "zero_hp" }, { kind: "spell_ends" }],
        })),
      ),
    ).toEqual([
      {
        failedFact: "revertTriggers",
        mechanicsPath: spellOngoingOperationEffectPath(FIRST),
      },
    ]);
  });

  test("refuses a second operation or one that isn't passive", () => {
    expect(
      issues(
        admit((mechanics) => ({
          ...mechanics,
          operations: [
            ...mechanics.operations,
            { trigger: { kind: "passive" }, effect: { kind: "none" } },
          ],
        })),
      ),
    ).toEqual([
      {
        failedFact: "operation",
        mechanicsPath: spellOngoingOperationPath(PositiveInteger(2)),
      },
    ]);
    expect(
      issues(
        admit((mechanics) => {
          const [operation] = mechanics.operations;
          return {
            ...mechanics,
            operations: [
              { ...operation, trigger: { kind: "on_caster_turn_start" } },
            ],
          };
        }),
      ),
    ).toEqual([
      {
        failedFact: "passiveOperation",
        mechanicsPath: spellOngoingOperationPath(FIRST),
      },
    ]);
  });

  test("refuses a target that need not be willing", () => {
    expect(
      issues(
        admit((mechanics) => ({
          ...mechanics,
          attachment: {
            kind: "hole",
            holeId: "target",
            label: "target",
            value: {
              kind: "target",
              selection: {
                mode: "choose_up_to",
                count: 1,
                targetKinds: ["creature"],
              },
            },
          },
        })),
      ),
    ).toEqual([
      {
        failedFact: "attachment",
        mechanicsPath: spellOngoingAttachmentPath(),
      },
    ]);
  });

  test("refuses another casting time, range or duration, and an initial phase", () => {
    expect(
      issues(
        admit((mechanics) => ({
          ...mechanics,
          castingTime: { kind: "bonus_action" },
          range: { kind: "self" },
          initialPhase: { kind: "direct", attachment: { kind: "self" } },
        })),
      ),
    ).toEqual([
      {
        failedFact: "castingTime",
        mechanicsPath: spellMechanicsHeaderPath("castingTime"),
      },
      {
        failedFact: "range",
        mechanicsPath: spellMechanicsHeaderPath("range"),
      },
      {
        failedFact: "initialPhase",
        mechanicsPath: spellOngoingInitialPhasePath(),
      },
    ]);
    expect(
      issues(
        admit((mechanics) => ({
          ...mechanics,
          duration: { kind: "timed", value: { unit: "hour", amount: 1 } },
        })),
      ),
    ).toEqual([
      { failedFact: "duration", mechanicsPath: spellDurationValuePath() },
    ]);
  });
});
