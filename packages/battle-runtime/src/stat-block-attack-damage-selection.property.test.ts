import fc from "fast-check";
import { Result, Schema } from "effect";
import { describe, expect, it } from "vitest";

import { PositiveInteger, type ReadonlyNonEmptyArray } from "@dnd/shared/types";

import {
  statBlockAttackDamageSelectionForDamage,
  type StatBlockAttackDamage,
  type StatBlockAttackDamageComponent,
} from "./battle-action-options.ts";
import {
  parseSelectedStatBlockAttackDamage,
  selectedStatBlockAttackDamageHasCanonicalComponentRefs,
  selectedStatBlockAttackDamageOptions,
  supportedStatBlockAttackDamage,
} from "./statblock-attack-damage-support.ts";
import {
  StatBlockAttackDamageSelection,
  parseStatBlockBaseDamageComponentOrdinal,
  parseStatBlockAttackDamageSelection,
  statBlockAdvantageBonusDamageComponentRef,
  statBlockAlternativeDamageComponentRef,
  statBlockAttackDamageSelection,
  statBlockAttackDamageSelectionKey,
  statBlockAttackDamageSelectionsEqual,
  statBlockBaseDamageComponentOrdinal,
  statBlockBaseDamageComponentRef,
  statBlockStraightMovementBonusDamageComponentRef,
  type StatBlockAttackDamageComponentRef,
  type StatBlockAttackDamageComponentSelection,
  type StatBlockDamageComponentNotation,
} from "./stat-block-attack-damage-selection.ts";

const notationArbitrary = fc.constantFrom("rolled" as const, "static" as const);

const componentShapeArbitrary = fc.constantFrom(
  "intrinsicStatic" as const,
  "rollable" as const,
);

const conditionalShapeArbitrary = fc.constantFrom(
  "none" as const,
  "intrinsicStatic" as const,
  "rollable" as const,
);

const CONDITIONAL_COMPONENT_REFS = {
  advantageBonus: statBlockAdvantageBonusDamageComponentRef,
  straightMovementBonus: statBlockStraightMovementBonusDamageComponentRef,
  alternative: statBlockAlternativeDamageComponentRef,
} as const;
type ConditionalRole = keyof typeof CONDITIONAL_COMPONENT_REFS;
const conditionalRoleArbitrary = fc.constantFrom<ConditionalRole>(
  "advantageBonus",
  "straightMovementBonus",
  "alternative",
);

const INVALID_COMPONENT_ROLE_SELECTIONS = [
  {
    name: "rejects a bonus-only selection",
    selection: [
      {
        componentRef: statBlockAdvantageBonusDamageComponentRef,
        notation: "static",
      },
    ],
  },
  {
    name: "rejects a gapped base ordinal",
    selection: [
      {
        componentRef: statBlockBaseDamageComponentRef(
          statBlockBaseDamageComponentOrdinal(PositiveInteger(1)),
        ),
        notation: "static",
      },
      {
        componentRef: statBlockBaseDamageComponentRef(
          statBlockBaseDamageComponentOrdinal(PositiveInteger(3)),
        ),
        notation: "rolled",
      },
    ],
  },
  {
    name: "rejects out-of-order base ordinals",
    selection: [
      {
        componentRef: statBlockBaseDamageComponentRef(
          statBlockBaseDamageComponentOrdinal(PositiveInteger(2)),
        ),
        notation: "rolled",
      },
      {
        componentRef: statBlockBaseDamageComponentRef(
          statBlockBaseDamageComponentOrdinal(PositiveInteger(1)),
        ),
        notation: "static",
      },
    ],
  },
  {
    name: "rejects an Advantage bonus before the base components",
    selection: [
      {
        componentRef: statBlockAdvantageBonusDamageComponentRef,
        notation: "rolled",
      },
      {
        componentRef: statBlockBaseDamageComponentRef(
          statBlockBaseDamageComponentOrdinal(PositiveInteger(1)),
        ),
        notation: "static",
      },
    ],
  },
  {
    name: "rejects a straight-movement bonus beside an Advantage bonus",
    selection: [
      {
        componentRef: statBlockBaseDamageComponentRef(
          statBlockBaseDamageComponentOrdinal(PositiveInteger(1)),
        ),
        notation: "static",
      },
      {
        componentRef: statBlockAdvantageBonusDamageComponentRef,
        notation: "rolled",
      },
      {
        componentRef: statBlockStraightMovementBonusDamageComponentRef,
        notation: "rolled",
      },
    ],
  },
  {
    name: "rejects a duplicate Advantage bonus role",
    selection: [
      {
        componentRef: statBlockBaseDamageComponentRef(
          statBlockBaseDamageComponentOrdinal(PositiveInteger(1)),
        ),
        notation: "static",
      },
      {
        componentRef: statBlockAdvantageBonusDamageComponentRef,
        notation: "rolled",
      },
      {
        componentRef: statBlockAdvantageBonusDamageComponentRef,
        notation: "static",
      },
    ],
  },
] as const;

describe("Stat Block per-component damage selection properties", () => {
  it("round-trips every canonical component-role selection", () => {
    fc.assert(
      fc.property(
        fc.array(notationArbitrary, { minLength: 1, maxLength: 6 }),
        conditionalRoleArbitrary,
        fc.option(notationArbitrary, { nil: undefined }),
        (baseNotations, conditionalRole, conditionalNotation) => {
          const selections = componentSelections(
            baseNotations,
            conditionalRole,
            conditionalNotation,
          );
          const parsedSelection = statBlockAttackDamageSelection(selections);
          expect(Result.isSuccess(parsedSelection)).toBe(true);
          if (Result.isFailure(parsedSelection)) return;
          const selection = parsedSelection.success;
          const encoded = Schema.encodeSync(StatBlockAttackDamageSelection)(
            selection,
          );
          const decoded = Schema.decodeUnknownResult(
            StatBlockAttackDamageSelection,
          )(encoded);

          expect(Result.isSuccess(decoded)).toBe(true);
          if (Result.isFailure(decoded)) return;
          expect(
            statBlockAttackDamageSelectionsEqual(selection, decoded.success),
          ).toBe(true);
          expect(statBlockAttackDamageSelectionKey(decoded.success)).toBe(
            statBlockAttackDamageSelectionKey(selection),
          );
        },
      ),
      { numRuns: 100 },
    );
  });

  it.each(INVALID_COMPONENT_ROLE_SELECTIONS)("$name", ({ selection }) => {
    const result = statBlockAttackDamageSelection(selection);
    expect(Result.isFailure(result)).toBe(true);
  });

  it("rejects a malformed zero base ordinal at the raw boundary", () => {
    expect(
      Result.isFailure(
        parseStatBlockAttackDamageSelection([
          {
            componentRef: { kind: "baseDamageComponent", ordinal: 0 },
            notation: "static",
          },
        ]),
      ),
    ).toBe(true);
  });

  it.each([0, -1, 1.5])(
    "returns a typed failure for invalid base ordinal %s",
    (input) => {
      expect(
        Result.isFailure(parseStatBlockBaseDamageComponentOrdinal(input)),
      ).toBe(true);
    },
  );

  it("rejects an Advantage bonus whose type differs from the first base component", () => {
    expect(
      supportedStatBlockAttackDamage({
        onHit: [
          {
            kind: "damage",
            damageType: "slashing",
            amount: { kind: "fixed", static: 5 },
          },
          {
            kind: "conditional_bonus_damage",
            when: { kind: "attack_roll_had_advantage" },
            damageType: "poison",
            amount: { kind: "fixed", static: 3 },
          },
        ],
      }),
    ).toBeNull();
  });

  it("rejects selected damage whose component roles are not canonical", () => {
    expect(
      parseSelectedStatBlockAttackDamage({
        baseComponents: [
          {
            kind: "fixed",
            componentRef: statBlockAdvantageBonusDamageComponentRef,
            amount: 3,
            damageType: "slashing",
          },
        ],
      }),
    ).toEqual(Result.fail({ kind: "nonCanonicalStatBlockAttackDamageRoles" }));
  });

  it.each([
    ["advantageBonus", statBlockStraightMovementBonusDamageComponentRef],
    ["straightMovementBonus", statBlockAdvantageBonusDamageComponentRef],
  ] as const)("rejects a %s that names the other bonus role", (role, ref) => {
    expect(
      parseSelectedStatBlockAttackDamage({
        baseComponents: [
          {
            kind: "fixed",
            componentRef: statBlockBaseDamageComponentRef(
              statBlockBaseDamageComponentOrdinal(PositiveInteger(1)),
            ),
            amount: 3,
            damageType: "slashing",
          },
        ],
        [role]: {
          kind: "fixed",
          componentRef: ref,
          amount: 2,
          damageType: "slashing",
        },
      }),
    ).toEqual(Result.fail({ kind: "nonCanonicalStatBlockAttackDamageRoles" }));
  });

  it("rejects an alternative that names a bonus role", () => {
    expect(
      parseSelectedStatBlockAttackDamage({
        baseComponents: [
          {
            kind: "fixed",
            componentRef: statBlockBaseDamageComponentRef(
              statBlockBaseDamageComponentOrdinal(PositiveInteger(1)),
            ),
            amount: 5,
            damageType: "piercing",
          },
        ],
        alternative: {
          when: { kind: "sourceIsBloodied" },
          component: {
            kind: "fixed",
            componentRef: statBlockAdvantageBonusDamageComponentRef,
            amount: 2,
            damageType: "piercing",
          },
        },
      }),
    ).toEqual(Result.fail({ kind: "nonCanonicalStatBlockAttackDamageRoles" }));
  });

  it("omits a projected damage component with no admitted notation", () => {
    expect(
      selectedStatBlockAttackDamageOptions({
        baseComponents: [
          {
            componentRef: statBlockBaseDamageComponentRef(
              statBlockBaseDamageComponentOrdinal(PositiveInteger(1)),
            ),
            damageType: "slashing",
            expr: { dice: 0, dieSize: 6 },
          },
        ],
      }),
    ).toEqual([]);
  });

  it("rejects multiple Advantage bonus damage effects", () => {
    expect(
      supportedStatBlockAttackDamage({
        onHit: [
          {
            kind: "damage",
            damageType: "slashing",
            amount: { kind: "fixed", static: 5 },
          },
          {
            kind: "conditional_bonus_damage",
            when: { kind: "attack_roll_had_advantage" },
            damageType: "slashing",
            amount: { kind: "fixed", static: 2 },
          },
          {
            kind: "conditional_bonus_damage",
            when: { kind: "attack_roll_had_advantage" },
            damageType: "slashing",
            amount: { kind: "fixed", static: 3 },
          },
        ],
      }),
    ).toBeNull();
  });

  it("rejects an Advantage bonus between base damage components", () => {
    expect(
      supportedStatBlockAttackDamage({
        onHit: [
          {
            kind: "damage",
            damageType: "slashing",
            amount: { kind: "fixed", static: 5 },
          },
          {
            kind: "conditional_bonus_damage",
            when: { kind: "attack_roll_had_advantage" },
            damageType: "slashing",
            amount: { kind: "fixed", static: 2 },
          },
          {
            kind: "damage",
            damageType: "slashing",
            amount: { kind: "fixed", static: 3 },
          },
        ],
      }),
    ).toBeNull();
  });

  it("rejects every duplicate component role regardless of notation", () => {
    const componentRefArbitrary = fc.oneof(
      fc
        .integer({ min: 1, max: 20 })
        .map((ordinal) =>
          statBlockBaseDamageComponentRef(
            statBlockBaseDamageComponentOrdinal(PositiveInteger(ordinal)),
          ),
        ),
      conditionalRoleArbitrary.map((role) => CONDITIONAL_COMPONENT_REFS[role]),
    );

    fc.assert(
      fc.property(
        componentRefArbitrary,
        notationArbitrary,
        notationArbitrary,
        (componentRef, firstNotation, secondNotation) => {
          const decoded = statBlockAttackDamageSelection([
            { componentRef, notation: firstNotation },
            { componentRef, notation: secondNotation },
          ]);
          expect(Result.isFailure(decoded)).toBe(true);
        },
      ),
      { numRuns: 100 },
    );
  });

  it("enumerates the exact canonical product of each component's admitted choices", () => {
    fc.assert(
      fc.property(
        fc.array(componentShapeArbitrary, { minLength: 1, maxLength: 5 }),
        conditionalRoleArbitrary,
        conditionalShapeArbitrary,
        (baseShapes, conditionalRole, conditionalShape) => {
          const damage = projectedDamage(
            baseShapes,
            conditionalRole,
            conditionalShape,
          );
          const options = selectedStatBlockAttackDamageOptions(damage);
          const rollableComponentCount =
            baseShapes.filter((shape) => shape === "rollable").length +
            (conditionalShape === "rollable" ? 1 : 0);
          const expectedOptionCount = 2 ** rollableComponentCount;
          const selectionKeys = options.map((option) =>
            statBlockAttackDamageSelectionKey(
              statBlockAttackDamageSelectionForDamage(option),
            ),
          );

          expect(options).toHaveLength(expectedOptionCount);
          expect(new Set(selectionKeys).size).toBe(expectedOptionCount);
          expect(
            options.every(
              selectedStatBlockAttackDamageHasCanonicalComponentRefs,
            ),
          ).toBe(true);
          expect(
            options.every(
              (option) =>
                statBlockAttackDamageSelectionForDamage(option).length ===
                baseShapes.length + (conditionalShape === "none" ? 0 : 1),
            ),
          ).toBe(true);
        },
      ),
      { numRuns: 100 },
    );
  });
});

function componentSelections(
  baseNotations: readonly StatBlockDamageComponentNotation[],
  conditionalRole: ConditionalRole,
  conditionalNotation: StatBlockDamageComponentNotation | undefined,
): ReadonlyNonEmptyArray<StatBlockAttackDamageComponentSelection> {
  const baseSelections = baseNotations.map(
    (notation, index): StatBlockAttackDamageComponentSelection => ({
      componentRef: statBlockBaseDamageComponentRef(
        statBlockBaseDamageComponentOrdinalAtIndex(index),
      ),
      notation,
    }),
  );
  const [first, ...remaining] = baseSelections;
  if (first === undefined) {
    throw new Error("Property generator must supply one base component.");
  }
  return [
    first,
    ...remaining,
    ...(conditionalNotation === undefined
      ? []
      : [
          {
            componentRef: CONDITIONAL_COMPONENT_REFS[conditionalRole],
            notation: conditionalNotation,
          },
        ]),
  ];
}

function projectedDamage(
  baseShapes: readonly ("intrinsicStatic" | "rollable")[],
  conditionalRole: ConditionalRole,
  conditionalShape: "none" | "intrinsicStatic" | "rollable",
): StatBlockAttackDamage {
  const baseComponents = baseShapes.map((shape, index) =>
    projectedDamageComponent(
      statBlockBaseDamageComponentRef(
        statBlockBaseDamageComponentOrdinalAtIndex(index),
      ),
      shape,
    ),
  );
  const [first, ...remaining] = baseComponents;
  if (first === undefined) {
    throw new Error("Property generator must supply one base component.");
  }
  const damage = { baseComponents: [first, ...remaining] } as const;
  if (conditionalShape === "none") return damage;
  const component = projectedDamageComponent(
    CONDITIONAL_COMPONENT_REFS[conditionalRole],
    conditionalShape,
  );
  return conditionalRole === "alternative"
    ? {
        ...damage,
        alternative: { when: { kind: "sourceIsBloodied" }, component },
      }
    : { ...damage, [conditionalRole]: component };
}

function statBlockBaseDamageComponentOrdinalAtIndex(index: number) {
  const ordinal = parseStatBlockBaseDamageComponentOrdinal(index + 1);
  if (Result.isFailure(ordinal)) {
    throw new Error(
      "A zero-based array index must produce a positive ordinal.",
    );
  }
  return ordinal.success;
}

function projectedDamageComponent(
  componentRef: StatBlockAttackDamageComponentRef,
  shape: "intrinsicStatic" | "rollable",
): StatBlockAttackDamageComponent {
  return shape === "rollable"
    ? {
        componentRef,
        damageType: "slashing",
        expr: { dice: 1, dieSize: 6, flat: 1 },
        static: 4,
      }
    : {
        componentRef,
        damageType: "slashing",
        static: 3,
      };
}
