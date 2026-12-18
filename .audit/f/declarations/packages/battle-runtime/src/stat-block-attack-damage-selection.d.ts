import type { PositiveInteger, ReadonlyNonEmptyArray } from "@dnd/shared/types";
import { Brand, Schema } from "effect";
export declare const STAT_BLOCK_DAMAGE_COMPONENT_NOTATIONS: readonly [
  "rolled",
  "static",
];
export type StatBlockDamageComponentNotation =
  (typeof STAT_BLOCK_DAMAGE_COMPONENT_NOTATIONS)[number];
export declare const StatBlockBaseDamageComponentOrdinal: Schema.brand<
  Schema.Number,
  "StatBlockBaseDamageComponentOrdinal"
>;
export type StatBlockBaseDamageComponentOrdinal =
  typeof StatBlockBaseDamageComponentOrdinal.Type;
export declare function parseStatBlockBaseDamageComponentOrdinal(
  input: unknown,
): import("effect/Result").Result<
  number & Brand.Brand<"StatBlockBaseDamageComponentOrdinal">,
  Schema.SchemaError
>;
export declare function statBlockBaseDamageComponentOrdinal(
  value: PositiveInteger,
): StatBlockBaseDamageComponentOrdinal;
export declare const StatBlockAttackDamageComponentRef: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"baseDamageComponent">;
      readonly ordinal: Schema.brand<
        Schema.Number,
        "StatBlockBaseDamageComponentOrdinal"
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
    }>,
  ]
>;
export type StatBlockAttackDamageComponentRef =
  typeof StatBlockAttackDamageComponentRef.Type;
export declare function statBlockBaseDamageComponentRef(
  ordinal: StatBlockBaseDamageComponentOrdinal,
): StatBlockAttackDamageComponentRef;
export declare const statBlockAdvantageBonusDamageComponentRef: {
  readonly kind: "advantageBonusDamageComponent";
};
export declare const StatBlockAttackDamageComponentSelection: Schema.Struct<{
  readonly componentRef: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"baseDamageComponent">;
        readonly ordinal: Schema.brand<
          Schema.Number,
          "StatBlockBaseDamageComponentOrdinal"
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
      }>,
    ]
  >;
  readonly notation: Schema.Literals<readonly ["rolled", "static"]>;
}>;
export type StatBlockAttackDamageComponentSelection =
  typeof StatBlockAttackDamageComponentSelection.Type;
export declare const StatBlockAttackDamageSelection: Schema.brand<
  Schema.NonEmptyArray<
    Schema.Struct<{
      readonly componentRef: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"baseDamageComponent">;
            readonly ordinal: Schema.brand<
              Schema.Number,
              "StatBlockBaseDamageComponentOrdinal"
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
          }>,
        ]
      >;
      readonly notation: Schema.Literals<readonly ["rolled", "static"]>;
    }>
  >,
  "StatBlockAttackDamageSelection"
>;
export type StatBlockAttackDamageSelection =
  typeof StatBlockAttackDamageSelection.Type;
export declare function parseStatBlockAttackDamageSelection(
  input: unknown,
): import("effect/Result").Result<
  readonly [
    {
      readonly componentRef:
        | {
            readonly kind: "baseDamageComponent";
            readonly ordinal: number &
              Brand.Brand<"StatBlockBaseDamageComponentOrdinal">;
          }
        | {
            readonly kind: "advantageBonusDamageComponent";
          };
      readonly notation: "rolled" | "static";
    },
    ...{
      readonly componentRef:
        | {
            readonly kind: "baseDamageComponent";
            readonly ordinal: number &
              Brand.Brand<"StatBlockBaseDamageComponentOrdinal">;
          }
        | {
            readonly kind: "advantageBonusDamageComponent";
          };
      readonly notation: "rolled" | "static";
    }[],
  ] &
    Brand.Brand<"StatBlockAttackDamageSelection">,
  Schema.SchemaError
>;
export declare function statBlockAttackDamageSelection(
  selections: ReadonlyNonEmptyArray<StatBlockAttackDamageComponentSelection>,
): import("effect/Result").Result<
  readonly [
    {
      readonly componentRef:
        | {
            readonly kind: "baseDamageComponent";
            readonly ordinal: number &
              Brand.Brand<"StatBlockBaseDamageComponentOrdinal">;
          }
        | {
            readonly kind: "advantageBonusDamageComponent";
          };
      readonly notation: "rolled" | "static";
    },
    ...{
      readonly componentRef:
        | {
            readonly kind: "baseDamageComponent";
            readonly ordinal: number &
              Brand.Brand<"StatBlockBaseDamageComponentOrdinal">;
          }
        | {
            readonly kind: "advantageBonusDamageComponent";
          };
      readonly notation: "rolled" | "static";
    }[],
  ] &
    Brand.Brand<"StatBlockAttackDamageSelection">,
  Schema.SchemaError
>;
export declare function statBlockAttackDamageComponentRefKey(
  componentRef: StatBlockAttackDamageComponentRef,
): string;
export declare function statBlockAttackDamageSelectionKey(
  selection: StatBlockAttackDamageSelection,
): string;
export declare function statBlockAttackDamageSelectionsEqual(
  left: StatBlockAttackDamageSelection,
  right: StatBlockAttackDamageSelection,
): boolean;
export declare function statBlockAttackDamageSelectionUsesOnlyComponentNotation(
  selection: StatBlockAttackDamageSelection,
  notation: StatBlockDamageComponentNotation,
): boolean;
export declare function statBlockAttackDamageComponentRefsMatchSelectionRoles(
  componentRefs: ReadonlyNonEmptyArray<StatBlockAttackDamageComponentRef>,
): boolean;
