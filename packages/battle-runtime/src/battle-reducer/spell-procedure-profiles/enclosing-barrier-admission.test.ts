import { DistanceFeet, PositiveInteger } from "@dnd/shared/types";
import {
  spellActivationAttachmentPath,
  spellActivationPhasePath,
  spellDurationValuePath,
  spellMechanicsHeaderPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { SpellMechanics } from "@dnd/surface/surface/types";
import { describe, expect, test } from "vitest";
import { enclosingBarrierProfile } from "./enclosing-barrier.ts";
import { sourceWith } from "./support-spell-procedure-admission.test-support.js";

type ActivationMechanics = Extract<
  SpellMechanics,
  { readonly family: "activation" }
>;
type SaveGate = Extract<
  ActivationMechanics["phases"][number],
  { readonly kind: "save_gate" }
>;

function admit(update: (mechanics: ActivationMechanics) => SpellMechanics) {
  return enclosingBarrierProfile.admitMechanics(
    sourceWith("resilient_sphere", (mechanics) => {
      if (mechanics.family !== "activation")
        throw new Error("Expected Resilient Sphere activation mechanics.");
      return update(mechanics);
    }),
  );
}

function withPhase(update: (phase: SaveGate) => SaveGate) {
  return admit((mechanics) => {
    const [phase] = mechanics.phases;
    if (phase.kind !== "save_gate")
      throw new Error("Expected Resilient Sphere's save.");
    return { ...mechanics, phases: [update(phase)] };
  });
}

/** The save's target limited to other sizes, for a creature and an object. */
function withMaxSizes(
  maxCreatureSize: "medium" | "large",
  maxSize: "medium" | "large",
) {
  return withPhase(({ onFail }) => ({
    kind: "save_gate",
    ability: "dex",
    dc: { kind: "caster_spell_save_dc" },
    saveAppliesIf: "unwilling_creature_target",
    onSuccess: { kind: "none" },
    onFail,
    attachment: {
      kind: "hole",
      holeId: "target",
      label: "target",
      value: {
        kind: "target",
        selection: {
          mode: "one",
          targetKinds: ["creature", "object"],
          maxCreatureSize,
          objectFilter: { maxSize },
        },
      },
    },
  }));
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
const PHASE_PATH = spellActivationPhasePath(FIRST);

describe("enclosing barrier admission", () => {
  test("reads the duration, range, size and save from the record", () => {
    expect(
      admit((mechanics) => ({
        ...mechanics,
        range: { kind: "point", feet: DistanceFeet.make(60) },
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
          maxTargetSize: "large",
          rangeFeet: 60,
        },
        evidence: { unowned: [spellActivationAttachmentPath(FIRST)] },
      },
    });
    expect(withMaxSizes("medium", "medium")).toMatchObject({
      tag: "supported",
      admitted: { facts: { maxTargetSize: "medium" } },
    });
  });

  test("leaves other saves to other procedures", () => {
    expect(
      withPhase((phase) => ({ ...phase, onFail: { kind: "none" } })),
    ).toEqual({ tag: "notRepresented" });
  });

  test("refuses one size for a creature and another for an object", () => {
    expect(issues(withMaxSizes("large", "medium"))).toEqual([
      {
        failedFact: "attachment",
        mechanicsPath: spellActivationAttachmentPath(FIRST),
      },
    ]);
  });

  test("refuses another save, or one that a willing creature makes", () => {
    expect(
      issues(
        withPhase(({ saveAppliesIf: _, ...phase }) => ({
          ...phase,
          ability: "str",
          dc: { kind: "fixed", dc: 15 },
          onSuccess: phase.onFail,
        })),
      ),
    ).toEqual(
      ["saveAppliesIf", "successOutcome", "saveAbility", "saveDc"].map(
        (failedFact) => ({ failedFact, mechanicsPath: PHASE_PATH }),
      ),
    );
  });

  test("refuses a duration with an early end, or cover that the save denies", () => {
    const deniesCover = withPhase((phase) => ({
      ...phase,
      saveCoverBenefit: "denied",
    }));
    expect(issues(deniesCover)).toEqual([
      { failedFact: "phase", mechanicsPath: PHASE_PATH },
    ]);
    const endsEarly = admit((mechanics) => ({
      ...mechanics,
      duration: {
        kind: "concentration",
        upTo: { unit: "minute", amount: 1 },
        earlyEnd: [{ kind: "target_makes_attack_roll" }],
      },
    }));
    expect(issues(endsEarly).map(({ failedFact }) => failedFact)).toEqual([
      "durationModifier",
    ]);
  });

  test("refuses another casting time, range or duration, and a second phase", () => {
    expect(
      issues(
        admit((mechanics) => ({
          ...mechanics,
          castingTime: { kind: "bonus_action" },
          range: { kind: "touch" },
          duration: { kind: "timed", value: { unit: "minute", amount: 1 } },
          phases: [
            ...mechanics.phases,
            { kind: "direct", attachment: { kind: "self" } },
          ],
        })),
      ),
    ).toEqual([
      {
        failedFact: "castingTime",
        mechanicsPath: spellMechanicsHeaderPath("castingTime"),
      },
      { failedFact: "phaseCount", mechanicsPath: PHASE_PATH },
      { failedFact: "duration", mechanicsPath: spellDurationValuePath() },
      {
        failedFact: "range",
        mechanicsPath: spellMechanicsHeaderPath("range"),
      },
    ]);
  });
});
