import { Schema } from "effect";
export declare const StatBlockCantripSpellAccessSchema: Schema.Struct<{
  readonly tag: Schema.Literal<"statBlockCantrip">;
  readonly invocationRef: Schema.Struct<{
    readonly procedureRef: Schema.brand<
      Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
      "BattleStatBlockProcedureExecutionRef"
    >;
    readonly groupOrdinal: Schema.brand<
      Schema.Number,
      "StatBlockSpellcastingGroupOrdinal"
    >;
    readonly invocationOrdinal: Schema.brand<
      Schema.Number,
      "StatBlockSpellcastingInvocationOrdinal"
    >;
  }>;
}>;
export declare const StatBlockLeveledSpellAccessSchema: Schema.Struct<{
  readonly tag: Schema.Literal<"statBlockLeveled">;
  readonly invocationRef: Schema.Struct<{
    readonly procedureRef: Schema.brand<
      Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
      "BattleStatBlockProcedureExecutionRef"
    >;
    readonly groupOrdinal: Schema.brand<
      Schema.Number,
      "StatBlockSpellcastingGroupOrdinal"
    >;
    readonly invocationOrdinal: Schema.brand<
      Schema.Number,
      "StatBlockSpellcastingInvocationOrdinal"
    >;
  }>;
}>;
export declare const StatBlockLeveledSpellInvocationResourceSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly tag: Schema.Literal<"statBlockAtWill">;
      readonly castLevel: Schema.brand<Schema.Number, "SpellSlotLevel">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"statBlockLimited">;
      readonly castLevel: Schema.brand<Schema.Number, "SpellSlotLevel">;
      readonly resourcePoolRef: Schema.brand<
        Schema.Trimmed,
        "BattleResourcePoolExecutionRef"
      >;
    }>,
  ]
>;
export declare const StatBlockCantripSpellInvocationResourceSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly tag: Schema.Literal<"statBlockAtWill">;
      readonly castLevel: Schema.Literal<0>;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"statBlockLimited">;
      readonly castLevel: Schema.Literal<0>;
      readonly resourcePoolRef: Schema.brand<
        Schema.Trimmed,
        "BattleResourcePoolExecutionRef"
      >;
    }>,
  ]
>;
export declare const ClassCantripSpellAccessSchema: Schema.Struct<{
  readonly tag: Schema.Literal<"classCantrip">;
}>;
export declare const SpellAccessCantripSpellAccessSchema: Schema.Struct<{
  readonly tag: Schema.Literal<"spellAccessCantrip">;
}>;
export declare const CantripSpellAccessSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly tag: Schema.Literal<"statBlockCantrip">;
      readonly invocationRef: Schema.Struct<{
        readonly procedureRef: Schema.brand<
          Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
          "BattleStatBlockProcedureExecutionRef"
        >;
        readonly groupOrdinal: Schema.brand<
          Schema.Number,
          "StatBlockSpellcastingGroupOrdinal"
        >;
        readonly invocationOrdinal: Schema.brand<
          Schema.Number,
          "StatBlockSpellcastingInvocationOrdinal"
        >;
      }>;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"classCantrip">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"spellAccessCantrip">;
    }>,
  ]
>;
export declare const NoSpellInvocationResourceSchema: Schema.Struct<{
  readonly tag: Schema.Literal<"none">;
}>;
export declare const CantripSpellInvocationResourceSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly tag: Schema.Literal<"none">;
    }>,
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly tag: Schema.Literal<"statBlockAtWill">;
          readonly castLevel: Schema.Literal<0>;
        }>,
        Schema.Struct<{
          readonly tag: Schema.Literal<"statBlockLimited">;
          readonly castLevel: Schema.Literal<0>;
          readonly resourcePoolRef: Schema.brand<
            Schema.Trimmed,
            "BattleResourcePoolExecutionRef"
          >;
        }>,
      ]
    >,
  ]
>;
