import {
  DistanceFeet,
  movementFeet,
  PositiveInteger,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import {
  spellActivationAttachmentPath,
  spellActivationEffectPath,
  spellActivationPhasePath,
  spellDurationValuePath,
  spellMechanicsHeaderPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { EffectAtom, SpellMechanics } from "@dnd/surface/surface/types";
import { describe, expect, test } from "vitest";
import { sourceWith } from "./support-spell-procedure-admission.test-support.js";
import { unhinderedMovementProfile } from "./unhindered-movement.ts";

type ActivationMechanics = Extract<
  SpellMechanics,
  { readonly family: "activation" }
>;
type DirectPhase = Extract<
  ActivationMechanics["phases"][number],
  { readonly kind: "direct" }
>;
type FreeingPhase = {
  readonly kind: "direct";
  readonly attachment: Extract<
    DirectPhase["attachment"],
    { readonly kind: "hole" }
  >;
  readonly effects: ReadonlyNonEmptyArray<EffectAtom>;
};

function admit(update: (mechanics: ActivationMechanics) => SpellMechanics) {
  return unhinderedMovementProfile.admitMechanics(
    sourceWith("freedom_of_movement", (mechanics) => {
      if (mechanics.family !== "activation")
        throw new Error("Expected Freedom of Movement activation mechanics.");
      return update(mechanics);
    }),
  );
}

function withPhase(
  update: (
    phase: FreeingPhase,
    freeing: Extract<EffectAtom, { readonly kind: "composite" }>,
  ) => FreeingPhase,
) {
  return admit((mechanics) => {
    const phase = mechanics.phases[0];
    if (phase.kind !== "direct" || phase.attachment.kind !== "hole")
      throw new Error("Expected Freedom of Movement's target phase.");
    const { attachment } = phase;
    const effect = phase.effects?.[0];
    if (effect?.kind !== "composite")
      throw new Error("Expected Freedom of Movement's composite effect.");
    return {
      ...mechanics,
      phases: [
        update({ kind: "direct", attachment, effects: [effect] }, effect),
      ],
    };
  });
}

function withEffects(
  update: (effects: readonly EffectAtom[]) => readonly EffectAtom[],
) {
  return withPhase((phase, freeing) => {
    const [first, ...rest] = update(freeing.effects);
    if (first === undefined) throw new Error("Expected an effect.");
    return { ...phase, effects: [{ ...freeing, effects: [first, ...rest] }] };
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
const effectsIssue = [
  {
    failedFact: "effects",
    mechanicsPath: spellActivationEffectPath(FIRST, FIRST),
  },
];

describe("unhindered movement admission", () => {
  test("reads the duration, target count and escape cost from the record", () => {
    const longer = admit((mechanics) => ({
      ...mechanics,
      duration: { kind: "timed", value: { unit: "minute", amount: 10 } },
    }));
    expect(longer).toMatchObject({
      tag: "supported",
      admitted: {
        facts: {
          durationTicks: 100,
          restraintEscapeCostFeet: 5,
          targetCount: { base: 1, baseLevel: 4, perSlotAboveBase: 1 },
        },
      },
    });
    const dearer = withEffects((effects) =>
      effects.map((effect) =>
        effect.kind === "escape_nonmagical_restraints"
          ? { ...effect, movementCostFeet: DistanceFeet.make(10) }
          : effect,
      ),
    );
    expect(dearer).toMatchObject({
      tag: "supported",
      admitted: { facts: { restraintEscapeCostFeet: movementFeet(10) } },
    });
  });

  test("leaves spells that don't ignore Difficult Terrain to other procedures", () => {
    expect(
      withEffects((effects) =>
        effects.filter(({ kind }) => kind !== "ignore_difficult_terrain"),
      ),
    ).toEqual({ tag: "notRepresented" });
  });

  test("needs each of the spell's other effects", () => {
    for (const missing of [1, 2, 3, 4, 5]) {
      expect(
        issues(
          withEffects((effects) =>
            effects.filter((_effect, index) => index !== missing),
          ),
        ),
      ).toEqual(effectsIssue);
    }
  });

  test("refuses a repeated or an unknown effect beside them", () => {
    expect(
      issues(
        withEffects((effects) => [
          ...effects,
          { kind: "ignore_difficult_terrain" },
        ]),
      ),
    ).toEqual(effectsIssue);
    expect(
      issues(withEffects((effects) => [...effects, { kind: "none" }])),
    ).toEqual(effectsIssue);
  });

  test("refuses a Swim Speed of a set number of feet", () => {
    expect(
      issues(
        withEffects((effects) =>
          effects.map((effect) =>
            effect.kind === "grant_speed"
              ? { ...effect, feet: DistanceFeet.make(30) }
              : effect,
          ),
        ),
      ),
    ).toEqual(effectsIssue);
  });

  test.each([
    [
      "an unwilling target",
      { mode: "choose_up_to", count: 1, targetKinds: ["creature"] },
    ],
    [
      "creatures and objects",
      {
        mode: "choose_up_to",
        count: 1,
        targetKinds: ["creature", "object"],
        disposition: "willing",
      },
    ],
  ] as const)("refuses %s", (_label, selection) => {
    expect(
      issues(
        withPhase((phase) => ({
          ...phase,
          attachment: {
            kind: "hole",
            holeId: "target",
            label: "target",
            value: { kind: "target", selection },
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

  test("refuses another casting time, range or duration", () => {
    expect(
      issues(
        admit((mechanics) => ({
          ...mechanics,
          castingTime: { kind: "bonus_action" },
          range: { kind: "self" },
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
    ]);
    expect(
      issues(
        admit((mechanics) => ({
          ...mechanics,
          duration: {
            kind: "concentration",
            upTo: { unit: "hour", amount: 1 },
          },
        })),
      ),
    ).toEqual([
      { failedFact: "duration", mechanicsPath: spellDurationValuePath() },
    ]);
  });

  test("refuses another phase or another effect of the phase", () => {
    expect(
      issues(
        admit((mechanics) => ({
          ...mechanics,
          phases: [...mechanics.phases, mechanics.phases[0]],
        })),
      ),
    ).toEqual([
      {
        failedFact: "phase",
        mechanicsPath: spellActivationPhasePath(PositiveInteger(2)),
      },
    ]);
    expect(
      issues(
        withPhase((phase) => ({
          ...phase,
          effects: [...phase.effects, { kind: "none" }],
        })),
      ),
    ).toEqual([
      {
        failedFact: "effect",
        mechanicsPath: spellActivationEffectPath(FIRST, PositiveInteger(2)),
      },
    ]);
  });
});
