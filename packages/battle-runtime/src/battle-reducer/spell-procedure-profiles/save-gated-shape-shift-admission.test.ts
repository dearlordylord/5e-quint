import { DistanceFeet, PositiveInteger } from "@dnd/shared/types";
import {
  spellActivationAttachmentPath,
  spellActivationEffectPath,
  spellActivationPhasePath,
  spellMechanicsHeaderPath,
  spellMechanicsRootPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type {
  ActivationPhase,
  SpellMechanics,
} from "@dnd/surface/surface/types";
import { describe, expect, test } from "vitest";
import { saveGatedShapeShiftProfile } from "./save-gated-shape-shift.ts";
import { sourceWith } from "./support-spell-procedure-admission.test-support.js";

type ActivationMechanics = Extract<
  SpellMechanics,
  { readonly family: "activation" }
>;
type SaveGate = Extract<ActivationPhase, { readonly kind: "save_gate" }>;
type Transformation = Extract<
  SaveGate["onFail"],
  { readonly kind: "transform_target" }
>;

function admit(update: (mechanics: ActivationMechanics) => SpellMechanics) {
  return saveGatedShapeShiftProfile.admitMechanics(
    sourceWith("polymorph", (mechanics) => {
      if (mechanics.family !== "activation")
        throw new Error("Expected Polymorph's activation mechanics.");
      return update(mechanics);
    }),
  );
}

function saveGate({ phases: [phase] }: ActivationMechanics): SaveGate {
  if (phase.kind !== "save_gate")
    throw new Error("Expected Polymorph's Saving Throw.");
  return phase;
}

const withGate = (update: (gate: SaveGate) => ActivationPhase) =>
  admit((mechanics) => ({
    ...mechanics,
    phases: [update(saveGate(mechanics))],
  }));

const withTransformation = (
  update: (transformation: Transformation) => SaveGate["onFail"],
) =>
  withGate((gate) => {
    if (gate.onFail.kind !== "transform_target")
      throw new Error("Expected Polymorph's transformation.");
    return { ...gate, onFail: update(gate.onFail) };
  });

function issues(result: ReturnType<typeof admit>) {
  if (result.tag !== "unsupported")
    throw new Error(`Expected unsupported mechanics, got ${result.tag}.`);
  return result.issues.map(({ failedFact, mechanicsPath }) => ({
    failedFact,
    mechanicsPath,
  }));
}

const FIRST = PositiveInteger(1);

describe("save-gated shape-shift admission", () => {
  test("reads the save, the range and the duration from the record", () => {
    expect(
      admit((mechanics) => ({
        ...mechanics,
        range: { kind: "point", feet: DistanceFeet.make(30) },
        duration: {
          kind: "concentration",
          upTo: { unit: "minute", amount: 10 },
        },
        phases: [{ ...saveGate(mechanics), ability: "cha" }],
      })),
    ).toMatchObject({
      tag: "supported",
      admitted: {
        facts: { ability: "cha", rangeFeet: 30, durationTicks: 100 },
      },
    });
  });

  test("leaves records without such a phase to other procedures", () => {
    expect(withGate((gate) => ({ ...gate, onFail: { kind: "none" } }))).toEqual(
      { tag: "notRepresented" },
    );
    expect(
      saveGatedShapeShiftProfile.admitMechanics(
        sourceWith("gaseous_form", (mechanics) => mechanics),
      ),
    ).toEqual({ tag: "notRepresented" });
  });

  test("refuses a header that it can't run", () => {
    expect(
      issues(
        admit((mechanics) => ({
          ...mechanics,
          castingTime: { kind: "bonus_action" },
          range: { kind: "touch" },
          duration: { kind: "instantaneous" },
        })),
      ),
    ).toEqual(
      (["castingTime", "range", "duration"] as const).map((failedFact) => ({
        failedFact,
        mechanicsPath: spellMechanicsHeaderPath(failedFact),
      })),
    );
  });

  test("refuses a second phase", () => {
    expect(
      issues(
        admit((mechanics) => ({
          ...mechanics,
          phases: [saveGate(mechanics), saveGate(mechanics)],
        })),
      ),
    ).toEqual([
      { failedFact: "phases", mechanicsPath: spellMechanicsRootPath() },
    ]);
  });

  test("refuses a target that isn't one creature the caster sees", () => {
    expect(
      issues(
        withGate((gate) => ({
          ...gate,
          attachment: {
            kind: "hole",
            holeId: "polymorph_target",
            label: "target",
            value: {
              kind: "target",
              selection: { mode: "one", targetKinds: ["creature"] },
            },
          },
        })),
      ),
    ).toEqual([
      {
        failedFact: "attachment",
        mechanicsPath: spellActivationAttachmentPath(FIRST),
      },
    ]);
  });

  test("refuses a save with a consequence on a success", () => {
    expect(
      issues(
        withGate((gate) => ({
          ...gate,
          onSuccess: { kind: "end_current_effect" },
        })),
      ),
    ).toEqual([
      {
        failedFact: "saveGate",
        mechanicsPath: spellActivationPhasePath(FIRST),
      },
    ]);
  });

  test("refuses another transformation", () => {
    const refused = [
      {
        failedFact: "transformation",
        mechanicsPath: spellActivationEffectPath(FIRST, FIRST),
      },
    ];
    expect(
      issues(
        withTransformation((transformation) => ({
          ...transformation,
          revertTriggers: [{ kind: "spell_ends" }],
        })),
      ),
    ).toEqual(refused);
  });
});
