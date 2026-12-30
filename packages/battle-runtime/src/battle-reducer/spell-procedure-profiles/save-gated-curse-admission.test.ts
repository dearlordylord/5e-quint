import { PositiveInteger, spellSlotLevel } from "@dnd/shared/types";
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
import { decodeSpellAreaShapeForTest } from "../../unit-profile-admission-spell-record.test-support.ts";
import { sourceWith } from "./support-spell-procedure-admission.test-support.js";
import { saveGatedCurseProfile } from "./save-gated-curse.ts";

type ActivationMechanics = Extract<
  SpellMechanics,
  { readonly family: "activation" }
>;
type SaveGate = Extract<ActivationPhase, { readonly kind: "save_gate" }>;
type CurseOccurrence = Extract<
  SaveGate["onFail"],
  { readonly kind: "curse_occurrence" }
>;
type CurseOption = CurseOccurrence["options"][number];
type CurseOptions = CurseOccurrence["options"];
type CurseOperation = CurseOption["operations"][number];

const PHASE = PositiveInteger(1);
const curseEffectPath = spellActivationEffectPath(PHASE, PositiveInteger(1));

function admit(update: (mechanics: ActivationMechanics) => SpellMechanics) {
  return saveGatedCurseProfile.admitMechanics(
    sourceWith("bestow_curse", (mechanics) => {
      if (mechanics.family !== "activation")
        throw new Error("Expected Bestow Curse activation mechanics.");
      return update(mechanics);
    }),
  );
}

function withPhase(
  update: (gate: SaveGate, curse: CurseOccurrence) => ActivationPhase,
) {
  return admit((mechanics) => {
    const [phase] = mechanics.phases;
    if (phase.kind !== "save_gate" || phase.onFail.kind !== "curse_occurrence")
      throw new Error("Expected Bestow Curse's save.");
    return { ...mechanics, phases: [update(phase, phase.onFail)] };
  });
}

function withOptions(
  update: (options: CurseOptions) => readonly CurseOption[],
) {
  return withPhase((gate, curse) => {
    const [first, ...rest] = update(curse.options);
    if (first === undefined) throw new Error("Expected a curse option.");
    return { ...gate, onFail: { ...curse, options: [first, ...rest] } };
  });
}

function optionNamed(options: CurseOptions, id: string): CurseOption {
  const option = options.find((candidate) => candidate.id === id);
  if (option === undefined) throw new Error(`Expected the ${id} option.`);
  return option;
}

function issues(result: ReturnType<typeof admit>) {
  if (result.tag !== "unsupported")
    throw new Error(`Expected unsupported mechanics, got ${result.tag}.`);
  return result.issues.map(({ failedFact, mechanicsPath }) => ({
    failedFact,
    mechanicsPath,
  }));
}

describe("spell curse admission", () => {
  test("reads the four curses", () => {
    const result = admit((mechanics) => mechanics);
    if (result.tag !== "supported")
      throw new Error(`Expected supported mechanics, got ${result.tag}.`);
    const { facts, evidence } = result.admitted;
    expect(facts.curses.map(({ kind }) => kind)).toEqual([
      ...Array(6).fill("abilityDisadvantage"),
      "attacksAgainstCasterDisadvantage",
      "turnStartDodge",
      "extraDamageFromCaster",
    ]);
    expect(facts.curses.at(-1)).toEqual({
      kind: "extraDamageFromCaster",
      damage: { expr: { dice: 1, dieSize: 8 }, damageType: "necrotic" },
    });
    expect(evidence.consumed).toContainEqual(curseEffectPath);
    expect(evidence.unowned).toEqual([]);
  });

  test("offers only the abilities the record lists", () => {
    const result = withOptions((options) => {
      const option = optionNamed(options, "chosen_ability_disadvantage");
      const [{ trigger, effect }] = option.operations;
      if (
        effect.kind !== "modify_roll_advantage" ||
        effect.abilityFilter === undefined ||
        !("kind" in effect.abilityFilter) ||
        effect.abilityFilter.kind !== "hole"
      )
        throw new Error("Expected the picked ability.");
      return [
        {
          ...option,
          operations: [
            {
              trigger,
              effect: {
                ...effect,
                abilityFilter: {
                  ...effect.abilityFilter,
                  value: {
                    ...effect.abilityFilter.value,
                    options: ["str", "dex"],
                  },
                },
              },
            },
          ],
        },
      ];
    });
    expect(result).toMatchObject({
      tag: "supported",
      admitted: {
        facts: {
          curses: [
            { kind: "abilityDisadvantage", ability: "str" },
            { kind: "abilityDisadvantage", ability: "dex" },
          ],
        },
      },
    });
  });

  test("leaves spells without a curse to other procedures", () => {
    expect(
      withPhase((gate) => ({ ...gate, onFail: { kind: "none" } })),
    ).toEqual({ tag: "notRepresented" });
  });

  test.each([
    ["level", { level: 4 }],
    ["school", { school: "evocation" }],
    ["castingTime", { castingTime: { kind: "bonus_action" } }],
    ["range", { range: { kind: "self" } }],
    ["components", { components: { v: true, s: false, m: false } }],
  ] satisfies readonly (readonly [
    Parameters<typeof spellMechanicsHeaderPath>[0],
    Partial<ActivationMechanics>,
  ])[])("refuses another %s", (fact, changes) => {
    expect(
      issues(admit((mechanics) => ({ ...mechanics, ...changes }))),
    ).toEqual([
      { failedFact: fact, mechanicsPath: spellMechanicsHeaderPath(fact) },
    ]);
  });

  test("refuses a second phase", () => {
    expect(
      issues(
        admit((mechanics) => ({
          ...mechanics,
          phases: [mechanics.phases[0], mechanics.phases[0]],
        })),
      ),
    ).toEqual([
      { failedFact: "phases", mechanicsPath: spellMechanicsRootPath() },
    ]);
  });

  test("refuses an area and another save", () => {
    expect(
      issues(
        withPhase(({ ability, dc, onSuccess }, curse) => ({
          kind: "save_gate",
          ability,
          dc,
          onSuccess,
          onFail: curse,
          attachment: {
            kind: "area",
            origin: { kind: "self" },
            shape: decodeSpellAreaShapeForTest({
              kind: "sphere",
              radiusFeet: 10,
            }),
          },
        })),
      ),
    ).toEqual([
      {
        failedFact: "attachment",
        mechanicsPath: spellActivationAttachmentPath(PHASE),
      },
    ]);
    expect(issues(withPhase((gate) => ({ ...gate, ability: "cha" })))).toEqual([
      {
        failedFact: "saveGate",
        mechanicsPath: spellActivationPhasePath(PHASE),
      },
    ]);
  });

  test.each([
    ["an instantaneous duration", { kind: "instantaneous" }],
    [
      "a tier that ends on another event",
      {
        kind: "slot_tiered",
        base: {
          kind: "concentration",
          upTo: { unit: "minute", amount: 1 },
        },
        tiers: [
          {
            atSlot: spellSlotLevel(9),
            duration: { kind: "permanent", endsOn: ["dispel", "damage"] },
          },
        ],
      },
    ],
    [
      "an instantaneous base",
      {
        kind: "slot_tiered",
        base: { kind: "instantaneous" },
        tiers: [
          {
            atSlot: spellSlotLevel(5),
            duration: { kind: "timed", value: { unit: "hour", amount: 8 } },
          },
        ],
      },
    ],
  ] satisfies readonly (readonly [string, SpellMechanics["duration"]])[])(
    "refuses %s",
    (_label, duration) => {
      expect(
        issues(admit((mechanics) => ({ ...mechanics, duration }))),
      ).toEqual([
        {
          failedFact: "duration",
          mechanicsPath: spellMechanicsHeaderPath("duration"),
        },
      ]);
    },
  );

  test("refuses a curse with a changed or an extra operation", () => {
    const refused = [
      { failedFact: "curseOption", mechanicsPath: curseEffectPath },
    ];
    expect(
      issues(
        withOptions((options) => {
          const attack = optionNamed(
            options,
            "caster_targeted_attack_disadvantage",
          );
          const [{ effect }] = attack.operations;
          return [
            ...options,
            {
              ...attack,
              operations: [
                { trigger: { kind: "on_attached_turn_start" }, effect },
              ],
            },
          ];
        }),
      ),
    ).toEqual(refused);
    expect(
      issues(
        withOptions((options) => {
          const attack = optionNamed(
            options,
            "caster_targeted_attack_disadvantage",
          );
          const [operation] = attack.operations;
          return [
            ...options,
            { ...attack, operations: [operation, operation] },
          ];
        }),
      ),
    ).toEqual(refused);
  });

  test("refuses the damage curse with other damage or another trigger", () => {
    const withDamageOperation = (
      change: (operation: CurseOperation) => CurseOperation,
    ) =>
      issues(
        withOptions((options) => {
          const option = optionNamed(options, "caster_damage_necrotic_rider");
          return [{ ...option, operations: [change(option.operations[0])] }];
        }),
      );
    const refused = [
      { failedFact: "curseOption", mechanicsPath: curseEffectPath },
    ];
    expect(
      withDamageOperation(({ effect }) => ({
        trigger: { kind: "on_attached_turn_start" },
        effect,
      })),
    ).toEqual(refused);
    expect(
      withDamageOperation(({ trigger, effect }) => {
        if (effect.kind !== "damage") throw new Error("Expected damage.");
        return {
          trigger,
          effect: {
            ...effect,
            amount: {
              kind: "fixed",
              expr: { dice: 1, dieSize: 8, spellcastingMod: true },
            },
          },
        };
      }),
    ).toEqual(refused);
  });
});
