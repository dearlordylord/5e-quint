import { PositiveInteger } from "@dnd/shared/types";
import {
  spellMechanicsHeaderPath,
  spellOngoingAttachmentPath,
  spellOngoingAuthoredConditionalMechanicPath,
  spellOngoingInitialPhasePath,
  spellOngoingOperationPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { SpellMechanics } from "@dnd/surface/surface/types";
import { describe, expect, test } from "vitest";
import { spellBattleSupport } from "../../spell-battle-support.ts";
import { saveGatedPhantasmProfile } from "./save-gated-phantasm.ts";
import type { SpellOngoingMechanics } from "./spell-mechanics-admission.ts";
import { sourceWith } from "./support-spell-procedure-admission.test-support.js";

const FIRST = PositiveInteger(1);

type Update = (mechanics: SpellOngoingMechanics) => SpellMechanics;
type InitialPhase = NonNullable<SpellOngoingMechanics["initialPhase"]>;
type SaveGate = Extract<InitialPhase, { readonly kind: "save_gate" }>;
type ConditionalMechanic = NonNullable<
  SpellOngoingMechanics["authoredConditionalMechanics"]
>[number];
type PhantasmDamage = Extract<
  ConditionalMechanic,
  { readonly kind: "phantasm_damage" }
>;

function phantasmalForce(update: Update) {
  return sourceWith("phantasmal_force", (mechanics) => {
    if (mechanics.family !== "ongoing_effect")
      throw new Error("Expected Phantasmal Force's ongoing effect.");
    return update(mechanics);
  });
}

function admit(update: Update) {
  return saveGatedPhantasmProfile.admitMechanics(phantasmalForce(update));
}

function saveGate({ initialPhase }: SpellOngoingMechanics): SaveGate {
  if (initialPhase?.kind !== "save_gate")
    throw new Error("Expected Phantasmal Force's save.");
  return initialPhase;
}

function withDamage(
  update: (damage: PhantasmDamage) => readonly ConditionalMechanic[],
): Update {
  return (mechanics) => {
    const [damage] = mechanics.authoredConditionalMechanics ?? [];
    if (damage?.kind !== "phantasm_damage")
      throw new Error("Expected Phantasmal Force's damage.");
    const [first, ...others] = update(damage);
    if (first === undefined) throw new Error("Expected a mechanic.");
    return { ...mechanics, authoredConditionalMechanics: [first, ...others] };
  };
}

describe("phantasm admission", () => {
  test("admits Phantasmal Force and leaves none of its record unowned", () => {
    expect(
      spellBattleSupport(phantasmalForce((same) => same).mechanics),
    ).toEqual({ tag: "admitted" });
    expect(admit((same) => same)).toMatchObject({
      tag: "supported",
      admitted: { evidence: { unowned: [] } },
    });
  });

  test("isn't the profile of a spell that makes no phantasm", () => {
    const notRepresented = { tag: "notRepresented" };
    expect(
      saveGatedPhantasmProfile.admitMechanics(
        sourceWith("fire_shield", (mechanics) => mechanics),
      ),
    ).toEqual(notRepresented);
    expect(
      saveGatedPhantasmProfile.admitMechanics(
        sourceWith("bestow_curse", (mechanics) => mechanics),
      ),
    ).toEqual(notRepresented);
    expect(
      admit((mechanics) => ({
        ...mechanics,
        initialPhase: { ...saveGate(mechanics), onFail: { kind: "none" } },
      })),
    ).toEqual(notRepresented);
  });

  const DURATION = spellMechanicsHeaderPath("duration");
  const OPERATION = spellOngoingOperationPath(FIRST);
  const DAMAGE = spellOngoingAuthoredConditionalMechanicPath(FIRST);
  test.each<{
    readonly name: string;
    readonly update: Update;
    readonly failedFact: string;
    readonly mechanicsPath: ReturnType<typeof spellMechanicsHeaderPath>;
  }>([
    {
      name: "a bonus action",
      update: (m) => ({ ...m, castingTime: { kind: "bonus_action" } }),
      failedFact: "castingTime",
      mechanicsPath: spellMechanicsHeaderPath("castingTime"),
    },
    {
      name: "a range of Self",
      update: (m) => ({ ...m, range: { kind: "self" } }),
      failedFact: "range",
      mechanicsPath: spellMechanicsHeaderPath("range"),
    },
    {
      name: "no Concentration",
      update: (m) => ({
        ...m,
        duration: { kind: "timed", value: { amount: 1, unit: "minute" } },
      }),
      failedFact: "duration",
      mechanicsPath: DURATION,
    },
    {
      name: "another save DC",
      update: (m) => ({
        ...m,
        initialPhase: { ...saveGate(m), dc: { kind: "fixed", dc: 13 } },
      }),
      failedFact: "saveGate",
      mechanicsPath: spellOngoingInitialPhasePath(),
    },
    {
      name: "a target the caster needn't see",
      update: (m) => {
        const attachment = {
          kind: "hole" as const,
          holeId: "target",
          label: "a creature within range",
          value: {
            kind: "target" as const,
            selection: {
              mode: "one" as const,
              targetKinds: ["creature" as const] as const,
            },
          },
        };
        return {
          ...m,
          attachment,
          initialPhase: { ...saveGate(m), attachment },
        };
      },
      failedFact: "attachment",
      mechanicsPath: spellOngoingAttachmentPath(),
    },
    {
      name: "a second operation",
      update: (m) => ({
        ...m,
        operations: [m.operations[0], m.operations[0]],
      }),
      failedFact: "disbeliefCheck",
      mechanicsPath: OPERATION,
    },
    {
      name: "a check that ends the spell on another trigger",
      update: (m) => ({
        ...m,
        operations: [{ ...m.operations[0], trigger: { kind: "passive" } }],
      }),
      failedFact: "disbeliefCheck",
      mechanicsPath: OPERATION,
    },
    {
      name: "no damage",
      update: ({ authoredConditionalMechanics: _damage, ...m }) => m,
      failedFact: "damage",
      mechanicsPath: DAMAGE,
    },
    {
      name: "damage twice",
      update: withDamage((damage) => [damage, damage]),
      failedFact: "damage",
      mechanicsPath: DAMAGE,
    },
    {
      name: "damage with the caster's modifier",
      update: withDamage((damage) => [
        {
          ...damage,
          amount: {
            kind: "fixed",
            expr: { dice: 2, dieSize: 8, spellcastingMod: true },
          },
        },
      ]),
      failedFact: "damage",
      mechanicsPath: DAMAGE,
    },
  ])("refuses $name", ({ update, failedFact, mechanicsPath }) => {
    const result = admit(update);
    if (result.tag !== "unsupported")
      throw new Error(`Expected unsupported mechanics, got ${result.tag}.`);
    expect(result.issues).toEqual([
      {
        tag: "spellProcedureAdmissionIssue",
        procedure: "saveGatedPhantasm",
        failedFact,
        mechanicsPath,
        message: `Unsupported phantasm fact: ${failedFact}.`,
      },
    ]);
  });
});
