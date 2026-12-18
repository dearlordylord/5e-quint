import type { Schema } from "effect";
import type {
  SpellProcedureExecutionsOf,
  SpellProcedureKey,
  SpellProcedureExecution,
} from "../../character-execution.ts";
export type SpellProcedureExecutionCodec<P extends SpellProcedureKey> =
  Schema.ConstraintCodec<
    SpellProcedureExecution<SpellProcedureExecutionsOf<P>>,
    unknown,
    never,
    never
  >;
