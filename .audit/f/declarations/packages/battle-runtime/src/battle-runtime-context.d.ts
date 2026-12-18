import type { BattleUnitRef } from "./battle-init.ts";
import type {
  CharacterBattleResourceOwnership,
  CharacterBattleSpellcastingState,
} from "./character-battle-resources.ts";
import type {
  AuthoredSelectedSpellInvocation,
  CharacterUnitProcedureOwnership,
} from "./character-execution-admission.ts";
import type {
  BattleProcedureExecutionRef,
  BattleStatBlockExecutionScopeRef,
  BattleStatBlockProcedureExecutionRef,
  CombatantId,
} from "./identity.ts";
import type { WeaponId } from "@dnd/shared/game-facts";
import type {
  CreatureTraitEffect,
  WeaponRecord,
} from "@dnd/surface/surface/types";
import type {
  StatBlockCommunication,
  StatBlockProcedureOrdinal,
  StatBlockProcedureResourceOrdinal,
  StatBlockTextOnlyReason,
} from "@dnd/surface/surface/stat-block-types";
import type { StatBlockActionProjectionSection } from "./stat-block-presentation-contract.ts";
import { Result } from "effect";
import type {
  SpawnedCompanionFormSelection,
  PactOfTheChainSpawnedCompanionFormSelection,
} from "@dnd/surface/surface/find-familiar-forms";
export type RetainedCompanionBattleSelection =
  | {
      readonly formAccess: "spawnedCompanion";
      readonly selectedForm: SpawnedCompanionFormSelection;
    }
  | {
      readonly formAccess: "pactOfTheChain";
      readonly selectedForm: PactOfTheChainSpawnedCompanionFormSelection;
    };
export type SpellPresentationSource = {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly invocation: AuthoredSelectedSpellInvocation;
};
/**
 * Authored composition ownership used by presentation and cross-runtime
 * settlement. Reducer state and snapshots must never retain this value.
 */
export type CharacterBattleRuntimeContext = {
  /** Presentation-only label joined by the boundary, never copied into state. */
  readonly displayName?: string;
  readonly resourceOwnership: readonly CharacterBattleResourceOwnership[];
  readonly spellcastingPresentationSource?: CharacterBattleSpellcastingState;
  readonly spellPresentationSources: readonly SpellPresentationSource[];
  readonly unitProcedureOwnership: readonly CharacterUnitProcedureOwnership[];
  readonly unitPresentationSources: readonly BattleUnitRef[];
  readonly retainedCompanionSelection?: RetainedCompanionBattleSelection;
  /** Authored Wild Shape presentation joined only at the presentation boundary. */
  readonly druidWildShapeFormPresentations?: ReadonlyMap<
    BattleStatBlockExecutionScopeRef,
    BattleStatBlockPresentationSource
  >;
};
export type CharacterWeaponPresentationSourceIssue = {
  readonly tag: "characterWeaponPresentationSourceIssue";
  readonly reason: "missing" | "ambiguous";
  readonly weaponUnitId: WeaponId;
};
export type BattleStatBlockProcedurePresentation =
  | {
      readonly procedureRef: BattleStatBlockProcedureExecutionRef;
      readonly kind: "attack";
      readonly name: string;
    }
  | {
      readonly procedureRef: BattleStatBlockProcedureExecutionRef;
      readonly kind: "multiattack" | "bonusActionOption";
      readonly label: string;
    }
  | {
      readonly procedureRef: BattleStatBlockProcedureExecutionRef;
      readonly kind: "spellcasting";
      readonly label: string;
    };
type BattleStatBlockProcedurePresentationBase = {
  readonly section: StatBlockActionProjectionSection;
  readonly procedureOrdinal: StatBlockProcedureOrdinal;
  readonly name: string;
  readonly resourceRefs: readonly StatBlockProcedureResourceOrdinal[];
};
export type BattleStatBlockAuthoredProcedurePresentation =
  | (BattleStatBlockProcedurePresentationBase & {
      readonly kind: "attack";
    })
  | (BattleStatBlockProcedurePresentationBase & {
      readonly kind: "multiattack";
    })
  | (BattleStatBlockProcedurePresentationBase & {
      readonly kind: "bonusActionOption";
    })
  | (BattleStatBlockProcedurePresentationBase & {
      readonly kind: "spellcasting";
    })
  | (BattleStatBlockProcedurePresentationBase & {
      readonly kind: "textOnly";
      readonly description: string;
      readonly reason: StatBlockTextOnlyReason;
    });
export type BattleStatBlockAuthoredTraitPresentation = {
  readonly name: string;
  readonly description: string;
  readonly effect?: CreatureTraitEffect;
};
export type BattleStatBlockPresentationSource = {
  readonly displayName: string;
  /** Authored communication is presentation data; no communication is explicit. */
  readonly communication: StatBlockCommunication;
  /** Authored trait facts retained for presentation-boundary diagnostics. */
  readonly traits: readonly BattleStatBlockAuthoredTraitPresentation[];
  readonly orderedProcedures: readonly BattleStatBlockAuthoredProcedurePresentation[];
  readonly spellPresentationSources: readonly SpellPresentationSource[];
};
export declare function characterWeaponPresentationSource(
  context: CharacterBattleRuntimeContext,
  weaponUnitId: WeaponId,
): Result.Result<WeaponRecord, CharacterWeaponPresentationSourceIssue>;
declare class RuntimeContext {
  #private;
  readonly characters: ReadonlyMap<CombatantId, CharacterBattleRuntimeContext>;
  readonly statBlocks: ReadonlyMap<
    CombatantId,
    BattleStatBlockPresentationSource
  >;
  constructor(
    characters: ReadonlyMap<CombatantId, CharacterBattleRuntimeContext>,
    statBlocks?: ReadonlyMap<CombatantId, BattleStatBlockPresentationSource>,
  );
}
/** Authored context admitted alongside a battle's mechanical execution. */
export type BattleRuntimeContext = RuntimeContext;
declare class RuntimeSession {
  #private;
  readonly state: import("./battle-state-execution.ts").BattleState;
  readonly context: BattleRuntimeContext;
  private constructor();
  static fromAdmittedContext(
    state: import("./battle-state-execution.ts").BattleState,
    context: BattleRuntimeContext,
    predecessor?: RuntimeSession,
  ): RuntimeSession;
}
/**
 * A battle state paired with the authored context admitted for that battle.
 * The nominal type prevents callers from pairing arbitrary state and context.
 */
export type BattleRuntimeSession = RuntimeSession;
export type BattleRuntimeSessionContinuation = {
  readonly state: BattleRuntimeSession["state"];
  readonly characters: BattleRuntimeContext["characters"];
  readonly statBlocks: BattleRuntimeContext["statBlocks"];
};
export declare function retainBattleRuntimeSession(
  session: BattleRuntimeSession,
): BattleRuntimeSessionContinuation;
export declare function restoreBattleRuntimeSession(
  continuation: BattleRuntimeSessionContinuation,
): BattleRuntimeSession;
/** Recognize the nominal session value constructed by this package. */
export declare function isBattleRuntimeSession(
  value: unknown,
): value is BattleRuntimeSession;
/**
 * True only for the same runtime session or for a session produced by one
 * direct reducer/presentation transition from it.  Scenario controllers use
 * this to reject an unrelated same-battle session that happens to reuse the
 * admitted context and battle id.
 */
export declare function battleRuntimeSessionFollows(
  candidate: BattleRuntimeSession,
  predecessor: BattleRuntimeSession,
): boolean;
/**
 * True when a runtime session is the same session or any descendant produced
 * by this package's reducer/session transitions. This is distinct from
 * battleRuntimeSessionFollows, which intentionally checks only one step for
 * transition-local callers.
 */
export declare function battleRuntimeSessionDescendsFrom(
  candidate: BattleRuntimeSession,
  ancestor: BattleRuntimeSession,
): boolean;
/** Package-internal construction after state/context admission. */
export declare function battleRuntimeSessionFromAdmittedContext(
  state: import("./battle-state-execution.ts").BattleState,
  context: BattleRuntimeContext,
): BattleRuntimeSession;
/** Preserve the admitted context while advancing only the reducer state. */
export declare function battleRuntimeSessionWithState(
  session: BattleRuntimeSession,
  state: import("./battle-state-execution.ts").BattleState,
): BattleRuntimeSession;
export declare function battleRuntimeSessionWithRetainedCompanionTransition(
  session: BattleRuntimeSession,
  ownerId: CombatantId,
  state: import("./battle-state-execution.ts").BattleState,
  selection: RetainedCompanionBattleSelection,
  statBlockPresentation?: {
    readonly combatantId: CombatantId;
    readonly source: BattleStatBlockPresentationSource;
  },
): BattleRuntimeSession | undefined;
export declare function emptyBattleRuntimeContext(): BattleRuntimeContext;
/** Package-internal boundary for context produced by combatant admission. */
export declare function battleRuntimeContextFromCharacterAdmission(
  characters: ReadonlyMap<CombatantId, CharacterBattleRuntimeContext>,
  statBlocks?: ReadonlyMap<CombatantId, BattleStatBlockPresentationSource>,
): BattleRuntimeContext;
export declare function battleRuntimeSessionWithStatBlockPresentation(
  session: BattleRuntimeSession,
  state: import("./battle-state-execution.ts").BattleState,
  combatantId: CombatantId,
  presentation: BattleStatBlockPresentationSource,
): BattleRuntimeSession;
export {};
