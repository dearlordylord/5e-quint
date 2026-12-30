import type { BattleProcedureRoute } from "../../battle-procedure-route.ts";
import type {
  BattleActDiscoveryCandidate,
  BattleInterruptCheckpoint,
  BattleResolutionResult,
  BattleState,
} from "../../battle-state-execution.ts";
import type {
  BattleSpellProcedureExecution,
  BattleSpellProcedureKey,
  SpellProcedureExecutionsOf,
} from "../../character-execution.ts";
import type { CombatantId } from "../../identity.ts";
import type {
  GlyphStoredSpellReleaseExecutionInput,
  ReleaseGlyphStoredSpellResult,
} from "../../glyph-durable-occurrence-execution-types.ts";
import type { SpellProcedureExecutionCodec } from "./execution-schema-contract.ts";
import type {
  SpellProcedureExecutionResolution,
  StoredGlyphSpellProcedureResolution,
} from "./resolution-contract.ts";
export type { SpellProcedureExecutionResolution } from "./resolution-contract.ts";

export type RegisteredSpellProcedure = BattleSpellProcedureKey;

export type RegisteredSpellProcedureExecution<
  Procedure extends RegisteredSpellProcedure,
> = {
  readonly procedure: Procedure;
  readonly executionSchema: SpellProcedureExecutionCodec<Procedure>;
  readonly discoverCastAct: (
    state: BattleState,
    actorId: CombatantId,
    invocation: BattleSpellProcedureExecution<
      SpellProcedureExecutionsOf<Procedure>
    >,
  ) => readonly BattleActDiscoveryCandidate[];
  readonly resolve: (
    resolution: SpellProcedureExecutionResolution<Procedure>,
  ) => BattleResolutionResult;
};

/** The release of a readied spell that a checkpoint gave to an implementation. */
export type SelectedRelease = {
  readonly checkpoint: BattleInterruptCheckpoint;
  /** The implementation that the caller still has, which may not be that one. */
  readonly route: BattleProcedureRoute | undefined;
};

export type SelectedReleaseExecution = Pick<BattleProcedureRoute, "resolve">;

type ExecutionFor = {
  <Procedure extends RegisteredSpellProcedure>(
    procedure: Procedure,
  ): RegisteredSpellProcedureExecution<Procedure>;
  /** Resolves with the implementation that the checkpoint names, or refuses. */
  (selected: SelectedRelease): SelectedReleaseExecution;
};

// Execution consumers depend on this authored-free port. The composition
// boundary projects each execution entry from the canonical declarations;
// callers never traverse the authored admission view or its mixed contract.
export type SpellProcedureExecutionRegistry = {
  readonly executionFor: ExecutionFor;
  readonly resolveStoredGlyph: (
    resolution: StoredGlyphSpellProcedureResolution,
  ) => BattleResolutionResult;
  readonly releaseStoredGlyph: (
    input: GlyphStoredSpellReleaseExecutionInput,
  ) => ReleaseGlyphStoredSpellResult;
};

export function spellProcedureExecutionFor<
  Procedure extends RegisteredSpellProcedure,
>(
  registry: SpellProcedureExecutionRegistry,
  procedure: Procedure,
): RegisteredSpellProcedureExecution<Procedure> {
  return registry.executionFor(procedure);
}

export function resolveStoredGlyphSpellProcedure(
  registry: SpellProcedureExecutionRegistry,
  resolution: StoredGlyphSpellProcedureResolution,
): BattleResolutionResult {
  return registry.resolveStoredGlyph(resolution);
}
