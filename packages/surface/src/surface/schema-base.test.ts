import { Schema } from "effect";
import { describe, expect, expectTypeOf, test } from "vitest";
import { UnitId } from "@dnd/shared/game-facts";
import type { ClassLevel, DistanceFeet } from "@dnd/shared/types";
import type { SurfaceSpellLevel } from "./surface-vocabulary.ts";

import {
  ClassLevelChoiceCountSchema,
  GrantedSpellDurationOverrideSchema,
  GrantedSpellTargetRestrictionSchema,
  SpellAccessModeSchema,
  WeaponPropertyDetailSchema,
  WeaponRangeSchema,
  isSurfaceSchemaRole,
  ProficiencyGrantSchema,
  ProficiencyGrantSubjectSchema,
  readSurfaceSchemaRole,
  ReadonlyNonEmptyArrayProficiencyGrantSubjectSchema,
  ReadonlyNonEmptyArrayToolProficiencyGrantSubjectSchema,
  ToolProficiencyGrantSubjectSchema,
  surfaceSchemaRolesEqual,
} from "./schema-base.ts";

const decode = <A>(schema: Schema.ConstraintDecoder<A>, input: unknown): A =>
  Schema.decodeUnknownSync(schema)(input);

describe("Surface base schemas", () => {
  for (const field of ["feet", "normal", "long"] as const) {
    test.each([-1, 1.5, Number.MAX_SAFE_INTEGER + 1])(
      "rejects invalid " + field + " distance %s",
      (value) => {
        const input =
          field === "feet"
            ? {
                kind: "visible_target_within_feet",
                feet: value,
                origin: "caster",
              }
            : {
                normal: field === "normal" ? value : 30,
                long: field === "long" ? value : 60,
              };
        expect(() =>
          field === "feet"
            ? decode(GrantedSpellTargetRestrictionSchema, input)
            : decode(WeaponRangeSchema, input),
        ).toThrow();
      },
    );
  }
  for (const field of ["minLevel", "maxLevel"] as const) {
    test.each([-1, 1.5, 10])(
      "rejects invalid charge casting " + field + " %s",
      (value) => {
        expect(() =>
          decode(SpellAccessModeSchema, {
            kind: "charge_cast",
            baseCharges: 1,
            perLevelCharges: 0,
            minLevel: field === "minLevel" ? value : 0,
            maxLevel: field === "maxLevel" ? value : 9,
          }),
        ).toThrow();
      },
    );
  }
  test("round trips valid distances and casting levels", () => {
    const range = decode(WeaponRangeSchema, { normal: 0, long: 30 });
    const restriction = decode(GrantedSpellTargetRestrictionSchema, {
      kind: "visible_target_within_feet",
      feet: 30,
      origin: "caster",
    });
    if (restriction.kind === "visible_target_within_feet") {
      expectTypeOf<typeof restriction.feet>().toEqualTypeOf<DistanceFeet>();
    }
    expectTypeOf<typeof range.normal>().toEqualTypeOf<DistanceFeet>();
    expectTypeOf<typeof range.long>().toEqualTypeOf<DistanceFeet>();
    const encodedRange = Schema.encodeSync(WeaponRangeSchema)(range);
    expect(encodedRange).toEqual({ normal: 0, long: 30 });
    expectTypeOf<typeof encodedRange.normal>().toEqualTypeOf<number>();
    const mode = decode(SpellAccessModeSchema, {
      kind: "charge_cast",
      baseCharges: 1,
      perLevelCharges: 0,
      minLevel: 0,
      maxLevel: 9,
    });
    if (typeof mode !== "string" && mode.kind === "charge_cast") {
      expectTypeOf<typeof mode.minLevel>().toEqualTypeOf<SurfaceSpellLevel>();
      expectTypeOf<typeof mode.maxLevel>().toEqualTypeOf<SurfaceSpellLevel>();
      const encodedMode = Schema.encodeSync(SpellAccessModeSchema)(mode);
      if (
        typeof encodedMode !== "string" &&
        encodedMode.kind === "charge_cast"
      ) {
        expectTypeOf<
          typeof encodedMode.minLevel
        >().toEqualTypeOf<SurfaceSpellLevel>();
        expectTypeOf<
          typeof encodedMode.maxLevel
        >().toEqualTypeOf<SurfaceSpellLevel>();
      }
    }
    for (const feet of [0, 30, Number.MAX_SAFE_INTEGER])
      for (const origin of ["caster", "spell_sensor"]) {
        const input = { kind: "visible_target_within_feet", feet, origin };
        expect(
          Schema.encodeSync(GrantedSpellTargetRestrictionSchema)(
            decode(GrantedSpellTargetRestrictionSchema, input),
          ),
        ).toEqual(input);
      }
    const self = { kind: "self_only" };
    expect(
      Schema.encodeSync(GrantedSpellTargetRestrictionSchema)(
        decode(GrantedSpellTargetRestrictionSchema, self),
      ),
    ).toEqual(self);
    for (const input of [
      { kind: "thrown", range: { normal: 20, long: 60 } },
      {
        kind: "ammunition",
        range: { normal: 30, long: 120 },
        ammunition: "arrow",
      },
    ]) {
      expect(
        Schema.encodeSync(WeaponPropertyDetailSchema)(
          decode(WeaponPropertyDetailSchema, input),
        ),
      ).toEqual(input);
    }
    for (const [minLevel, maxLevel, perLevelCharges] of [
      [0, 9, 1],
      [2, 2, 0],
      [1, 9, 2],
    ]) {
      const input = {
        kind: "charge_cast",
        baseCharges: 1,
        perLevelCharges,
        minLevel,
        maxLevel,
      };
      expect(
        Schema.encodeSync(SpellAccessModeSchema)(
          decode(SpellAccessModeSchema, input),
        ),
      ).toEqual(input);
    }
  });

  test.each([-1, 0, 1.5, 21])(
    "rejects additional choice threshold %s",
    (atLevel) => {
      expect(() =>
        decode(ClassLevelChoiceCountSchema, {
          kind: "class_level_additional_choices",
          initial: 1,
          increases: [{ atLevel, choose: 1 }],
        }),
      ).toThrow();
    },
  );

  test.each([-1, 0, 1.5, 21])(
    "rejects total choice threshold %s",
    (atLevel) => {
      expect(() =>
        decode(ClassLevelChoiceCountSchema, {
          kind: "class_level_total_choices",
          levels: [{ atLevel, total: 1 }],
        }),
      ).toThrow();
    },
  );

  test.each([1, 20])(
    "round trips class choice threshold %s and preserves counts",
    (atLevel) => {
      const inputs = [
        {
          kind: "class_level_additional_choices",
          initial: 99,
          increases: [{ atLevel, choose: 99 }],
        },
        { kind: "class_level_total_choices", levels: [{ atLevel, total: 99 }] },
      ];
      for (const input of inputs) {
        const decoded = decode(ClassLevelChoiceCountSchema, input);
        const encoded = Schema.encodeSync(ClassLevelChoiceCountSchema)(decoded);
        expect(encoded).toEqual(input);
        if (decoded.kind === "class_level_additional_choices") {
          expectTypeOf<
            (typeof decoded.increases)[number]["atLevel"]
          >().toEqualTypeOf<ClassLevel>();
        } else {
          expectTypeOf<
            (typeof decoded.levels)[number]["atLevel"]
          >().toEqualTypeOf<ClassLevel>();
        }
        if (encoded.kind === "class_level_additional_choices") {
          expectTypeOf<
            (typeof encoded.increases)[number]["atLevel"]
          >().toEqualTypeOf<number>();
        } else {
          expectTypeOf<
            (typeof encoded.levels)[number]["atLevel"]
          >().toEqualTypeOf<number>();
        }
      }
    },
  );

  test("rejects zero choice counts", () => {
    for (const input of [
      {
        kind: "class_level_additional_choices",
        initial: 0,
        increases: [{ atLevel: 1, choose: 1 }],
      },
      {
        kind: "class_level_additional_choices",
        initial: 1,
        increases: [{ atLevel: 1, choose: 0 }],
      },
      { kind: "class_level_total_choices", levels: [{ atLevel: 1, total: 0 }] },
    ]) {
      expect(() => decode(ClassLevelChoiceCountSchema, input)).toThrow();
    }
  });

  test("decodes granted-spell duration links through the UnitId boundary", () => {
    const encoded = {
      removeConcentration: true,
      endsWhenGrantedSpellEnds: "synthetic_linked_spell",
    } as const;
    const decoded = decode(GrantedSpellDurationOverrideSchema, encoded);

    expect(decoded).toEqual({
      removeConcentration: true,
      endsWhenGrantedSpellEnds: UnitId.make("synthetic_linked_spell"),
    });
    expect(
      Schema.encodeSync(GrantedSpellDurationOverrideSchema)(decoded),
    ).toEqual(encoded);

    for (const endsWhenGrantedSpellEnds of ["", " synthetic_linked_spell "]) {
      expect(() =>
        decode(GrantedSpellDurationOverrideSchema, {
          endsWhenGrantedSpellEnds,
        }),
      ).toThrow();
    }
  });

  test("reads every proficiency-grant subject shape", () => {
    const subjects = [
      { kind: "skill", skill: "arcana" },
      { kind: "weapon_category", category: "simple" },
      { kind: "armor_category", category: "light" },
      { kind: "tool", toolId: "synthetic_tool" },
      { kind: "tool_category", category: "artisan_tool" },
    ] as const;

    for (const subject of subjects) {
      expect(decode(ProficiencyGrantSubjectSchema, subject)).toEqual(subject);
    }
    expect(
      decode(ToolProficiencyGrantSubjectSchema, {
        kind: "tool",
        toolId: "synthetic_tool",
      }),
    ).toEqual({ kind: "tool", toolId: "synthetic_tool" });
    expect(
      decode(ToolProficiencyGrantSubjectSchema, {
        kind: "tool_category",
        category: "gaming_set",
      }),
    ).toEqual({ kind: "tool_category", category: "gaming_set" });
    expect(
      decode(ReadonlyNonEmptyArrayProficiencyGrantSubjectSchema, subjects),
    ).toHaveLength(5);
    expect(
      decode(ReadonlyNonEmptyArrayToolProficiencyGrantSubjectSchema, [
        { kind: "tool_category", category: "musical_instrument" },
      ]),
    ).toHaveLength(1);
  });

  test("reads class-level choice counts and proficiency-grant compositions", () => {
    expect(
      decode(ClassLevelChoiceCountSchema, {
        kind: "class_level_additional_choices",
        initial: 2,
        increases: [{ atLevel: 5, choose: 1 }],
      }),
    ).toEqual({
      kind: "class_level_additional_choices",
      initial: 2,
      increases: [{ atLevel: 5, choose: 1 }],
    });
    expect(
      decode(ClassLevelChoiceCountSchema, {
        kind: "class_level_total_choices",
        levels: [{ atLevel: 1, total: 2 }],
      }),
    ).toEqual({
      kind: "class_level_total_choices",
      levels: [{ atLevel: 1, total: 2 }],
    });
    expect(
      decode(ProficiencyGrantSchema, {
        kind: "mixed",
        fixed: [{ kind: "skill", skill: "history" }],
        choice: {
          choiceKey: "synthetic_training",
          count: 1,
          options: [{ kind: "armor_category", category: "medium" }],
        },
      }),
    ).toMatchObject({ kind: "mixed" });
  });

  test("recognizes the vocabulary role", () => {
    expect(isSurfaceSchemaRole(null)).toBe(false);
    expect(isSurfaceSchemaRole({ category: 1 })).toBe(false);
    expect(
      isSurfaceSchemaRole({ category: "vocabulary", kind: "literal" }),
    ).toBe(true);
    expect(
      isSurfaceSchemaRole({ category: "vocabulary", kind: "authored" }),
    ).toBe(false);
    expect(
      surfaceSchemaRolesEqual(
        { category: "vocabulary", kind: "literal" },
        { category: "vocabulary", kind: "literal" },
      ),
    ).toBe(true);
    expect(readSurfaceSchemaRole(Schema.String.ast)).toBeUndefined();
  });

  test("uses absence as the single generic source-role spelling", () => {
    expect(
      isSurfaceSchemaRole({
        category: "reference",
        relation: "unit-reference",
        targetKind: "unit",
      }),
    ).toBe(true);
    expect(
      isSurfaceSchemaRole({
        category: "reference",
        relation: "unit-reference",
        targetKind: "unit",
        sourceRole: "class-feature-grant",
      }),
    ).toBe(true);
    expect(
      isSurfaceSchemaRole({
        category: "reference",
        relation: "unit-reference",
        targetKind: "unit",
        sourceRole: "generic",
      }),
    ).toBe(false);
    expect(
      isSurfaceSchemaRole({
        category: "reference",
        relation: "stat-block-reference",
        targetKind: "statBlock",
        sourceRole: "class-feature-grant",
      }),
    ).toBe(false);
  });
});
