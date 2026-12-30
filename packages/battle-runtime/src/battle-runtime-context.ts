import type { BattleUnitRef } from "./battle-init.ts";
import type { BattleSpeciesLineageId } from "./unit-feature-support.ts";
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
import type { StatBlockId, WeaponId } from "@dnd/shared/game-facts";
import type { PositiveInteger, ReadonlyNonEmptyArray } from "@dnd/shared/types";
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

/** "Understands the languages you know", of a creature that a spell prints. */
export type SummonedCreatureCommunication = {
  readonly kind: "understands_caster_languages";
  readonly telepathy?: { readonly rangeFeet: PositiveInteger };
};

/** What each creature shows that one casting can bring in, in the order of the spell's forms. */
export type SummonableCreaturePresentations = {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly creatures: ReadonlyNonEmptyArray<BattleStatBlockPresentationSource>;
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
  /** Consumed by initial spell admission; never retained by a started session. */
  readonly attunementEndSpellcastingPresentationSource?: CharacterBattleSpellcastingState;
  readonly spellPresentationSources: readonly SpellPresentationSource[];
  readonly unitProcedureOwnership: readonly CharacterUnitProcedureOwnership[];
  readonly unitPresentationSources: readonly BattleUnitRef[];
  /** The option chosen from the lineage trait in `unitPresentationSources`. */
  readonly speciesLineageId?: BattleSpeciesLineageId;
  readonly retainedCompanionSelection?: RetainedCompanionBattleSelection;
  /** What the creatures show that the character's summoning spells can bring in. */
  readonly summonableCreatures?: readonly SummonableCreaturePresentations[];
  /** Authored Wild Shape presentation joined only at the presentation boundary. */
  readonly druidWildShapeFormPresentations?: ReadonlyMap<
    BattleStatBlockExecutionScopeRef,
    BattleStatBlockPresentationSource
  >;
  /** What the creatures show whose forms the character's spells can give. */
  readonly shapeShiftFormPresentations?: ReadonlyMap<
    StatBlockId,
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
      readonly kind: "multiattack" | "bonusActionOption" | "bonusActionEffect";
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
      readonly kind: "bonusActionEffect";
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
  readonly communication:
    | StatBlockCommunication
    | SummonedCreatureCommunication;
  /** Authored trait facts retained for presentation-boundary diagnostics. */
  readonly traits: readonly BattleStatBlockAuthoredTraitPresentation[];
  readonly orderedProcedures: readonly BattleStatBlockAuthoredProcedurePresentation[];
  readonly spellPresentationSources: readonly SpellPresentationSource[];
};

export function characterWeaponPresentationSource(
  context: CharacterBattleRuntimeContext,
  weaponUnitId: WeaponId,
): Result.Result<WeaponRecord, CharacterWeaponPresentationSourceIssue> {
  const matches = context.unitPresentationSources.flatMap(({ unit }) =>
    unit.kind === "weapon" && unit.id === weaponUnitId ? [unit] : [],
  );
  return matches.length === 1
    ? Result.succeed(matches[0]!)
    : Result.fail({
        tag: "characterWeaponPresentationSourceIssue",
        reason: matches.length === 0 ? "missing" : "ambiguous",
        weaponUnitId,
      });
}

class RuntimeContext {
  readonly #contextIdentity = undefined;

  constructor(
    readonly characters: ReadonlyMap<
      CombatantId,
      CharacterBattleRuntimeContext
    >,
    readonly statBlocks: ReadonlyMap<
      CombatantId,
      BattleStatBlockPresentationSource
    > = new Map(),
  ) {
    void this.#contextIdentity;
  }
}

const runtimeSessionPredecessors = new WeakMap<object, object>();

/** Authored context admitted alongside a battle's mechanical execution. */
export type BattleRuntimeContext = RuntimeContext;

class RuntimeSession {
  readonly #sessionIdentity = undefined;

  private constructor(
    readonly state: import("./battle-state-execution.ts").BattleState,
    readonly context: BattleRuntimeContext,
  ) {
    void this.#sessionIdentity;
  }

  static fromAdmittedContext(
    state: import("./battle-state-execution.ts").BattleState,
    context: BattleRuntimeContext,
    predecessor?: RuntimeSession,
  ): RuntimeSession {
    const session = new RuntimeSession(state, context);
    if (predecessor !== undefined) {
      runtimeSessionPredecessors.set(session, predecessor);
    }
    return session;
  }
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

export function retainBattleRuntimeSession(
  session: BattleRuntimeSession,
): BattleRuntimeSessionContinuation {
  return {
    state: session.state,
    characters: session.context.characters,
    statBlocks: session.context.statBlocks,
  };
}

export function restoreBattleRuntimeSession(
  continuation: BattleRuntimeSessionContinuation,
): BattleRuntimeSession {
  return RuntimeSession.fromAdmittedContext(
    continuation.state,
    new RuntimeContext(continuation.characters, continuation.statBlocks),
  );
}

/** Recognize the nominal session value constructed by this package. */
export function isBattleRuntimeSession(
  value: unknown,
): value is BattleRuntimeSession {
  return value instanceof RuntimeSession;
}

/**
 * True only for the same runtime session or for a session produced by one
 * direct reducer/presentation transition from it.  Scenario controllers use
 * this to reject an unrelated same-battle session that happens to reuse the
 * admitted context and battle id.
 */
export function battleRuntimeSessionFollows(
  candidate: BattleRuntimeSession,
  predecessor: BattleRuntimeSession,
): boolean {
  return (
    candidate === predecessor ||
    runtimeSessionPredecessors.get(candidate) === predecessor
  );
}

/**
 * True when a runtime session is the same session or any descendant produced
 * by this package's reducer/session transitions. This is distinct from
 * battleRuntimeSessionFollows, which intentionally checks only one step for
 * transition-local callers.
 */
export function battleRuntimeSessionDescendsFrom(
  candidate: BattleRuntimeSession,
  ancestor: BattleRuntimeSession,
): boolean {
  const visited = new Set<RuntimeSession>();
  let current: RuntimeSession | undefined = candidate;
  while (current !== undefined) {
    if (current === ancestor) return true;
    if (visited.has(current)) return false;
    visited.add(current);
    const predecessor = runtimeSessionPredecessors.get(current);
    current = predecessor instanceof RuntimeSession ? predecessor : undefined;
  }
  return false;
}

/** Package-internal construction after state/context admission. */
export function battleRuntimeSessionFromAdmittedContext(
  state: import("./battle-state-execution.ts").BattleState,
  context: BattleRuntimeContext,
): BattleRuntimeSession {
  return RuntimeSession.fromAdmittedContext(state, context);
}

/**
 * What the Stat Block shows that the creature has now: its own, or that of the
 * form a spell gave it, which the spell's caster brought to the battle.
 */
export function combatantStatBlockPresentation(
  context: BattleRuntimeContext,
  creature: import("./battle-state-execution.ts").BattleCreatureState,
): BattleStatBlockPresentationSource | undefined {
  const { combatantId, origin, trueForm } = creature;
  if (origin.kind !== "statBlock") return undefined;
  if (trueForm === undefined) return context.statBlocks.get(combatantId);
  for (const { shapeShiftFormPresentations } of context.characters.values()) {
    const form = shapeShiftFormPresentations?.get(origin.statBlockId);
    if (form !== undefined) return form;
  }
  return undefined;
}

/** Preserve the admitted context while advancing only the reducer state. */
export function battleRuntimeSessionWithState(
  session: BattleRuntimeSession,
  state: import("./battle-state-execution.ts").BattleState,
): BattleRuntimeSession {
  return RuntimeSession.fromAdmittedContext(
    state,
    battleRuntimeContextForState(session.context, state),
    session,
  );
}

/**
 * What each summoned creature in the battle shows, when the context doesn't
 * have it yet: the reducer brings the creature in, and its summoner's context
 * has what it shows. A later casting can give the same id to another creature.
 */
function newSummonedCreaturePresentations(
  context: BattleRuntimeContext,
  state: import("./battle-state-execution.ts").BattleState,
): readonly (readonly [CombatantId, BattleStatBlockPresentationSource])[] {
  return [...state.combatants.values()].flatMap(
    ({ combatantId, summoning }) => {
      if (summoning === undefined) return [];
      const presentation = context.characters
        .get(summoning.summonerId)
        ?.summonableCreatures?.find(
          ({ procedureRef }) => procedureRef === summoning.sourceProcedureRef,
        )?.creatures[summoning.formOrdinal - 1];
      return presentation === undefined ||
        context.statBlocks.get(combatantId) === presentation
        ? []
        : [[combatantId, presentation] as const];
    },
  );
}

/**
 * Keep authored presentation context aligned with the source-free combatant
 * roster, which summoned creatures join. Reducer transitions may remove a combatant (for example when a
 * familiar dies); retaining its presentation would leave a stale authored
 * lookup reachable from a later session.
 */
function battleRuntimeContextForState(
  context: BattleRuntimeContext,
  state: import("./battle-state-execution.ts").BattleState,
): BattleRuntimeContext {
  const retainedTemporarilyDismissedStatBlockIds = new Set(
    [...state.companions.values()].flatMap((companion) =>
      companion.status === "temporarilyDismissed"
        ? [companion.reappearanceCombatantId]
        : [],
    ),
  );
  const rosterStillOwnsContext =
    [...context.characters.keys()].every((combatantId) =>
      state.combatants.has(combatantId),
    ) &&
    [...context.statBlocks.keys()].every(
      (combatantId) =>
        state.combatants.has(combatantId) ||
        retainedTemporarilyDismissedStatBlockIds.has(combatantId),
    );
  const summoned = newSummonedCreaturePresentations(context, state);
  if (rosterStillOwnsContext && summoned.length === 0) return context;
  const characters = new Map(
    [...context.characters].filter(([combatantId]) =>
      state.combatants.has(combatantId),
    ),
  );
  const statBlocks = new Map([
    ...[...context.statBlocks].filter(
      ([combatantId]) =>
        state.combatants.has(combatantId) ||
        retainedTemporarilyDismissedStatBlockIds.has(combatantId),
    ),
    ...summoned,
  ]);
  return new RuntimeContext(characters, statBlocks);
}

export function battleRuntimeSessionWithRetainedCompanionTransition(
  session: BattleRuntimeSession,
  ownerId: CombatantId,
  state: import("./battle-state-execution.ts").BattleState,
  selection: RetainedCompanionBattleSelection,
  statBlockPresentation?: {
    readonly combatantId: CombatantId;
    readonly source: BattleStatBlockPresentationSource;
  },
): BattleRuntimeSession | undefined {
  const ownerContext = session.context.characters.get(ownerId);
  if (ownerContext === undefined) return undefined;
  const retainedContext = battleRuntimeContextForState(session.context, state);
  const characters = new Map(retainedContext.characters);
  characters.set(ownerId, {
    ...ownerContext,
    retainedCompanionSelection: selection,
  });
  const statBlocks = new Map(retainedContext.statBlocks);
  if (statBlockPresentation !== undefined) {
    statBlocks.set(
      statBlockPresentation.combatantId,
      statBlockPresentation.source,
    );
  }
  return RuntimeSession.fromAdmittedContext(
    state,
    new RuntimeContext(characters, statBlocks),
    session,
  );
}

export function emptyBattleRuntimeContext(): BattleRuntimeContext {
  return new RuntimeContext(new Map());
}

/** Package-internal boundary for context produced by combatant admission. */
export function battleRuntimeContextFromCharacterAdmission(
  characters: ReadonlyMap<CombatantId, CharacterBattleRuntimeContext>,
  statBlocks: ReadonlyMap<
    CombatantId,
    BattleStatBlockPresentationSource
  > = new Map(),
): BattleRuntimeContext {
  return new RuntimeContext(characters, statBlocks);
}

export function battleRuntimeSessionWithStatBlockPresentation(
  session: BattleRuntimeSession,
  state: import("./battle-state-execution.ts").BattleState,
  combatantId: CombatantId,
  presentation: BattleStatBlockPresentationSource,
): BattleRuntimeSession {
  const retainedContext = battleRuntimeContextForState(session.context, state);
  const statBlocks = new Map(retainedContext.statBlocks);
  statBlocks.set(combatantId, presentation);
  return RuntimeSession.fromAdmittedContext(
    state,
    new RuntimeContext(retainedContext.characters, statBlocks),
    session,
  );
}
