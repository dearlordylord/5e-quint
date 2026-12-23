import { describe, expect, test } from "vitest";
import { DistanceFeet, PositiveInteger } from "@dnd/shared/types";
import { unitId } from "@dnd/shared/game-facts";
import {
  spellMechanicsHeaderPath,
  spellMechanicsRootPath,
  spellOngoingAttachmentPath,
  spellOngoingInitialPhasePath,
  spellOngoingOperationPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { SpellMechanics } from "@dnd/surface/surface/types";
import {
  spellAdmissionSource,
  spellRecord,
} from "../../unit-profile-admission-spell-record.test-support.ts";
import { repeatableAreaSaveDamageProfile } from "./repeatable-area-save-damage.ts";
import {
  mechanicsSource,
  sourceWith,
} from "./support-spell-procedure-admission.test-support.js";

type Ongoing = Extract<SpellMechanics, { readonly family: "ongoing_effect" }>;

function ongoing(update: (mechanics: Ongoing) => Ongoing) {
  return (mechanics: SpellMechanics): SpellMechanics =>
    mechanics.family === "ongoing_effect" ? update(mechanics) : mechanics;
}

function withCylinderRadius(mechanics: Ongoing, radiusFeet: number): Ongoing {
  const attachment = mechanics.attachment;
  if (
    attachment?.kind !== "hole" ||
    attachment.value.kind !== "area" ||
    attachment.value.shape.kind !== "cylinder"
  ) {
    throw new Error("Expected Call Lightning's Cylinder hole.");
  }
  return {
    ...mechanics,
    attachment: {
      ...attachment,
      value: {
        ...attachment.value,
        shape: { ...attachment.value.shape, radiusFeet },
      },
    },
  } as Ongoing;
}

function withStrikeDamageType(mechanics: Ongoing): Ongoing {
  const phase = mechanics.initialPhase;
  if (phase?.kind !== "save_gate" || phase.onFail.kind !== "damage") {
    throw new Error("Expected Call Lightning's first strike.");
  }
  return {
    ...mechanics,
    initialPhase: { ...phase, onFail: { ...phase.onFail, damageType: "fire" } },
  } as Ongoing;
}

function withBonusActionStrike(mechanics: Ongoing): Ongoing {
  const [operation] = mechanics.operations;
  if (operation === undefined) throw new Error("Expected the operation.");
  return {
    ...mechanics,
    operations: [
      {
        ...operation,
        trigger: {
          kind: "on_caster_spends_action",
          cost: { kind: "bonus_action" },
        },
      },
    ],
  } as Ongoing;
}

describe("Repeatable area save-damage spell procedure admission", () => {
  test("admits Call Lightning and a renamed copy", () => {
    const source = spellAdmissionSource(spellRecord("call_lightning"));
    const renamed = {
      ...source,
      id: unitId("synthetic_repeatable_area_strike"),
      name: "Synthetic Storm",
    };
    for (const candidate of [source, renamed]) {
      expect(
        repeatableAreaSaveDamageProfile.admitMechanics(
          mechanicsSource(candidate),
        ),
      ).toMatchObject({ tag: "supported" });
    }
  });

  test.each([
    [
      "level",
      ongoing((mechanics) => ({ ...mechanics, level: 4 })),
      spellMechanicsHeaderPath("level"),
    ],
    [
      "castingTime",
      ongoing((mechanics) => ({
        ...mechanics,
        castingTime: { kind: "bonus_action" },
      })),
      spellMechanicsHeaderPath("castingTime"),
    ],
    [
      "range",
      ongoing((mechanics) => ({
        ...mechanics,
        range: { kind: "point", feet: DistanceFeet.make(60) },
      })),
      spellMechanicsHeaderPath("range"),
    ],
    [
      "hostArea",
      ongoing((mechanics) => withCylinderRadius(mechanics, 30)),
      spellOngoingAttachmentPath(),
    ],
    [
      "initialStrike",
      ongoing(withStrikeDamageType),
      spellOngoingInitialPhasePath(),
    ],
    [
      "operationCount",
      ongoing((mechanics) => ({
        ...mechanics,
        operations: [...mechanics.operations, ...mechanics.operations],
      })),
      spellMechanicsRootPath(),
    ],
    [
      "operation",
      ongoing(withBonusActionStrike),
      spellOngoingOperationPath(PositiveInteger(1)),
    ],
  ] as const)(
    "reports a mutated %s at its path",
    (failedFact, update, mechanicsPath) => {
      const result = repeatableAreaSaveDamageProfile.admitMechanics(
        sourceWith("call_lightning", update),
      );
      expect(result).toMatchObject({
        tag: "unsupported",
        issues: [
          {
            tag: "spellProcedureAdmissionIssue",
            procedure: "repeatableAreaSaveDamage",
            failedFact,
            mechanicsPath,
          },
        ],
      });
    },
  );

  test("reports a shorter Concentration at its duration", () => {
    const result = repeatableAreaSaveDamageProfile.admitMechanics(
      sourceWith(
        "call_lightning",
        ongoing((mechanics) => ({
          ...mechanics,
          duration: {
            kind: "concentration",
            upTo: { amount: 1, unit: "minute" },
          },
        })),
      ),
    );
    expect(result).toMatchObject({
      tag: "unsupported",
      issues: [{ failedFact: "duration" }],
    });
  });

  test("leaves a spell with most of its parts changed to other profiles", () => {
    expect(
      repeatableAreaSaveDamageProfile.admitMechanics(
        sourceWith(
          "call_lightning",
          ongoing((mechanics) =>
            withBonusActionStrike(
              withStrikeDamageType(withCylinderRadius(mechanics, 30)),
            ),
          ),
        ),
      ),
    ).toEqual({ tag: "notRepresented" });
    expect(
      repeatableAreaSaveDamageProfile.admitMechanics(
        mechanicsSource(spellAdmissionSource(spellRecord("fireball"))),
      ),
    ).toEqual({ tag: "notRepresented" });
  });
});
