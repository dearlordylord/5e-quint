import type { CorrelatedSpellExecution } from "../../procedure-execution/spell-procedure-execution.ts";
import { Schema } from "effect";
import { type SpellProcedureCastingFacts } from "../../procedure-execution/spell-invocation-casting-facts.ts";
import type {
  BattleActDiscoveryCandidate,
  BattleResolutionResult,
  BattleState,
} from "../../battle-state-execution.ts";
import type {
  BattleSpellProcedureExecution,
  BattleSpellProcedureKey,
  SpellProcedureInput,
  SpellProcedureExecutionsOf,
} from "../../character-execution.ts";
import type { CombatantId } from "../../identity.ts";
import type { SpellFillSet } from "../spells-resolve-fill-set.ts";
import type { SpellProcedureExecutionRegistry } from "./execution-registry.ts";
import type { SpellProcedureExecutionCodec } from "./execution-schema-contract.ts";
import type { SpellProcedureDeclarationResolution } from "./resolution-contract.ts";
export type { SpellProcedureExecutionCodec } from "./execution-schema-contract.ts";
export type OkSpellFillSet = Extract<
  SpellFillSet,
  {
    readonly tag: "ok";
  }
>;
export declare function spellProcedureResolutionContext<
  ResolutionInput,
  ActorId,
  Invocation,
  FillSet,
  ActionCostOverride,
  MetamagicApplications,
>(input: {
  readonly input: ResolutionInput;
  readonly actorId: ActorId;
  readonly invocation: Invocation;
  readonly fillSet: FillSet;
  readonly actionCostOverride?: ActionCostOverride;
  readonly metamagicApplications?: MetamagicApplications;
}): {
  input: ResolutionInput;
  actorId: ActorId;
  invocation: Invocation;
  fillSet: FillSet;
} & ([ActionCostOverride | undefined] extends [undefined]
  ? Readonly<Record<PropertyKey, never>>
  : undefined extends ActionCostOverride | undefined
    ? {
        readonly actionCostOverride?: Exclude<ActionCostOverride, undefined>;
      }
    : {
        readonly actionCostOverride: ActionCostOverride | undefined;
      }) &
  ([MetamagicApplications | undefined] extends [undefined]
    ? Readonly<Record<PropertyKey, never>>
    : undefined extends MetamagicApplications | undefined
      ? {
          readonly metamagicApplications?: Exclude<
            MetamagicApplications,
            undefined
          >;
        }
      : {
          readonly metamagicApplications: MetamagicApplications | undefined;
        });
export type SpellProcedureProfileResolveInput<
  I extends SpellProcedureInput<BattleSpellProcedureKey>,
> =
  SpellProcedureDeclarationResolution<I["procedure"]> extends infer Resolution
    ? Resolution extends {
        readonly invocation: unknown;
      }
      ? Omit<Resolution, "invocation"> & {
          readonly invocation: BattleSpellProcedureExecution<I>;
        }
      : never
    : never;
export type SpellProcedureExecutionFields<
  P extends BattleSpellProcedureKey,
  Codec,
  Discover,
  Resolve,
> = {
  readonly procedure: P;
  readonly executionSchema: Codec;
  readonly discoverCastAct: Discover;
  readonly resolve: Resolve;
};
export type SpellProcedureExecutionDeclaration<
  P extends BattleSpellProcedureKey,
> = SpellProcedureExecutionFields<
  P,
  SpellProcedureExecutionCodec<P>,
  (
    state: BattleState,
    actorId: CombatantId,
    invocation: BattleSpellProcedureExecution<SpellProcedureExecutionsOf<P>>,
  ) => readonly BattleActDiscoveryCandidate[],
  (
    input: SpellProcedureDeclarationResolution<P>,
    executionRegistry: SpellProcedureExecutionRegistry,
  ) => BattleResolutionResult
>;
type StatBlockSpellProcedureSchemaFields<F extends Schema.Struct.Fields> = Omit<
  F,
  "actionCost"
> & {
  readonly actionCost: Schema.Literals<readonly ["magicAction", "bonusAction"]>;
};
type StatBlockSpellProcedureSchema<F extends Schema.Struct.Fields> =
  Schema.Struct<StatBlockSpellProcedureSchemaFields<F>>;
type CharacterSpellProcedureSchemaType<F extends Schema.Struct.Fields> =
  Schema.Struct<F>["Type"] &
    Exclude<
      CorrelatedSpellExecution<Schema.Struct<F>["Type"]>,
      {
        readonly access: {
          readonly tag: "statBlockCantrip" | "statBlockLeveled" | "spellEffect";
        };
      }
    >;
type StatBlockSpellProcedureSchemaType<F extends Schema.Struct.Fields> =
  StatBlockSpellProcedureSchema<F>["Type"] &
    Extract<
      CorrelatedSpellExecution<StatBlockSpellProcedureSchema<F>["Type"]>,
      {
        readonly access: {
          readonly tag: "statBlockCantrip" | "statBlockLeveled";
        };
      }
    >;
export type SpellProcedureExecutionSchema<F extends Schema.Struct.Fields> =
  Schema.Union<
    readonly [
      Schema.refine<CharacterSpellProcedureSchemaType<F>, Schema.Struct<F>>,
      Schema.refine<
        StatBlockSpellProcedureSchemaType<F>,
        StatBlockSpellProcedureSchema<F>
      >,
    ]
  >;
export declare function spellProcedureExecutionSchema<
  const F extends Schema.Struct.Fields,
>(schema: Schema.Struct<F>): SpellProcedureExecutionSchema<F>;
/** Effect procedures retain their declared action cost and do not cast again. */
export declare function spellEffectProcedureExecutionSchema<
  S extends Schema.ConstraintCodec<unknown, unknown, never, never>,
>(schema: S): Schema.refine<S["Type"] & SpellProcedureCastingFacts, S>;
