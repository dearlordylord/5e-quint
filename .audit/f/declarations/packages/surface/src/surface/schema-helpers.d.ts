import { Schema } from "effect";
export declare const exactOptional: <S extends Schema.Constraint>(
  schema: S,
) => Schema.optionalKey<S>;
export declare const ForbiddenValueSchema: Schema.Never;
export declare const nonEmpty: <S extends Schema.Constraint>(
  schema: S,
) => Schema.NonEmptyArray<S>;
