// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.ability-check-ability-substitution
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.failed-saving-throw-reaction-reroll
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-save-protected-creatures
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
import { Match } from "effect";
import type { ClassName } from "@dnd/shared/game-facts";
import { NonNegativeInteger } from "@dnd/shared/types";
import {
  BONUS_ACTION_DASH_TEMPORARY_HIT_POINTS_SUPPORT_PROFILE,
  MONK_FOCUS_BATTLE_OPTIONS_SUPPORT_PROFILE,
} from "./unit-feature-execution-constants.ts";

import type { BattleActiveEffect } from "./battle-state-execution.ts";
import {
  battleProcedureExecutionCursor,
  battleProcedureExecutionRef,
  type BattleProcedureExecutionRef,
  type CombatantId,
} from "./identity.ts";
import type {
  BattleSpellProcedureExecution,
  BattleStoredSpellProcedureExecution,
  RepositionMovableLightManifestationSpellProcedureExecution,
  HeldLightHurlSpellProcedureExecution,
  MarkedDamageRiderTransferSpellProcedureExecution,
  ObjectContactDamageRepeatSpellProcedureExecution,
  SpellCreatedHeldObjectAttackSpellProcedureExecution,
  SpellCreatedHeldObjectReEvokeSpellProcedureExecution,
  RepeatSpatialMeleeSpellAttackProxyLiveSpellProcedureExecution,
  SpellProcedureExecution,
  RepeatSpatialMeleeSpellAttackProxySpellProcedureExecution,
  RuntimeSpellProcedureExecution,
} from "./character-execution.ts";
import type { SpellExecutionFacts } from "./battle-reducer/spell-execution-facts.ts";
import { sameSpellProcedureExecution } from "./same-spell-procedure-execution.ts";
import { sameDomainValue } from "./domain-value-equality.ts";
export type { BattleSpellProcedureExecution } from "./character-execution.ts";
import type {
  CharacterExecutionState,
  CharacterHeldItemProcedure,
  CharacterProcedureBinding,
  CharacterUnitProcedureExecution,
  UnitFeatureProcedureExecution,
  UnitSupportProcedureExecution,
} from "./character-execution-vocabulary.ts";
export type {
  CharacterExecutionState,
  CharacterUnitProcedureExecution,
  UnitFeatureProcedureExecution,
  UnitSupportProcedureExecution,
} from "./character-execution-vocabulary.ts";
type StringUnitSupportProfile = Extract<UnitSupportProcedureExecution, string>;
type StructuredUnitSupportProfile = Exclude<
  UnitSupportProcedureExecution,
  string
>;
export type UnitSupportProfileKind =
  | StringUnitSupportProfile
  | StructuredUnitSupportProfile["kind"];

export type CharacterUnitProcedureQuery =
  | { readonly kind: "unitFeatureOrSupportProfile" }
  | {
      readonly kind: "unitFeatureOrSupportProfileKinds";
      readonly featureKinds: ReadonlySet<UnitFeatureProcedureExecution["kind"]>;
      readonly supportKinds: ReadonlySet<UnitSupportProfileKind>;
    }
  | {
      readonly kind: "unitFeature";
      readonly featureKinds: ReadonlySet<UnitFeatureProcedureExecution["kind"]>;
    }
  | {
      readonly kind: "unitSupportProfile";
      readonly supportKinds: ReadonlySet<UnitSupportProfileKind>;
    };

export const CHARACTER_UNIT_FEATURE_PROCEDURE_QUERY = {
  kind: "unitFeatureOrSupportProfile",
} as const satisfies CharacterUnitProcedureQuery;
export const MONK_FOCUS_PROCEDURE_QUERY = {
  kind: "unitFeatureOrSupportProfileKinds",
  featureKinds: new Set<UnitFeatureProcedureExecution["kind"]>([
    MONK_FOCUS_BATTLE_OPTIONS_SUPPORT_PROFILE,
  ]),
  supportKinds: new Set<UnitSupportProfileKind>([
    MONK_FOCUS_BATTLE_OPTIONS_SUPPORT_PROFILE,
  ]),
} as const satisfies CharacterUnitProcedureQuery;
export const BONUS_ACTION_STANDARD_ACTION_PROCEDURE_QUERY = {
  kind: "unitFeatureOrSupportProfileKinds",
  featureKinds: new Set<UnitFeatureProcedureExecution["kind"]>([
    BONUS_ACTION_DASH_TEMPORARY_HIT_POINTS_SUPPORT_PROFILE,
  ]),
  supportKinds: new Set<UnitSupportProfileKind>([
    "alternateActionCost",
    BONUS_ACTION_DASH_TEMPORARY_HIT_POINTS_SUPPORT_PROFILE,
  ]),
} as const satisfies CharacterUnitProcedureQuery;
export const DRUID_WILD_SHAPE_PROCEDURE_QUERY = {
  kind: "unitFeature",
  featureKinds: new Set<UnitFeatureProcedureExecution["kind"]>([
    "druidWildShapeKnownForm",
  ]),
} as const satisfies CharacterUnitProcedureQuery;

export function characterProcedureBinding(
  execution: CharacterExecutionState,
  procedureRef: BattleProcedureExecutionRef,
): CharacterProcedureBinding | undefined {
  return execution.procedureBindings.find(
    (candidate) => candidate.procedureRef === procedureRef,
  );
}

export function bindStoredSpellProcedureExecutionFacts<
  I extends SpellProcedureExecution,
>(
  execution: I,
  procedureRef: BattleProcedureExecutionRef,
): I & { readonly sourceProcedureRef: BattleProcedureExecutionRef } {
  return { ...execution, sourceProcedureRef: procedureRef };
}

export function characterStoredExecutionProcedureRef(
  execution: CharacterExecutionState,
  storedProcedure: SpellProcedureExecution,
): BattleProcedureExecutionRef | undefined {
  return execution.procedureBindings.find(
    (binding) =>
      (binding.procedure.kind === "spellInvocation" ||
        binding.procedure.kind === "unavailableSpellInvocation") &&
      sameSpellProcedureExecution(binding.procedure.execution, storedProcedure),
  )?.procedureRef;
}

type CharacterSnapshotProcedureBinding =
  | Exclude<
      CharacterProcedureBinding,
      { readonly procedure: { readonly kind: "spellInvocation" } }
    >
  | {
      readonly procedureRef: BattleProcedureExecutionRef;
      readonly procedure: {
        readonly kind: "spellInvocation";
        readonly execution: BattleStoredSpellProcedureExecution;
      };
    };

function characterProcedureBindingIsSnapshotEligible(
  binding: CharacterProcedureBinding,
): binding is CharacterSnapshotProcedureBinding {
  return (
    binding.procedure.kind !== "spellInvocation" ||
    binding.procedure.execution.procedure !== "spawnedCompanionLifecycle"
  );
}

/** The procedure that owns the effects of an item in hand or worn. */
export function characterHeldItemProcedureRef(
  execution: CharacterExecutionState,
  { kind, instanceId }: CharacterHeldItemProcedure,
): BattleProcedureExecutionRef | undefined {
  return execution.procedureBindings.find(
    ({ procedure }) =>
      procedure.kind === kind && procedure.instanceId === instanceId,
  )?.procedureRef;
}

export function characterProcedureBindingSnapshots(
  execution: CharacterExecutionState,
  executionFactsFor: (
    invocation: BattleStoredSpellProcedureExecution,
  ) => SpellExecutionFacts,
) {
  return execution.procedureBindings
    .filter(characterProcedureBindingIsSnapshotEligible)
    .map((binding) =>
      Match.value(binding.procedure).pipe(
        Match.when({ kind: "unitFeature" }, (procedure) => ({
          procedureRef: binding.procedureRef,
          procedure: {
            kind: procedure.kind,
            source: procedure.source,
            execution: procedure.execution,
          },
        })),
        Match.when({ kind: "unitSupportProfile" }, (procedure) => ({
          procedureRef: binding.procedureRef,
          procedure: {
            kind: procedure.kind,
            source: procedure.source,
            execution: procedure.execution,
          },
        })),
        Match.when({ kind: "spellInvocation" }, (procedure) => ({
          procedureRef: binding.procedureRef,
          procedure: {
            kind: procedure.kind,
            executionFacts: executionFactsFor(procedure.execution),
          },
        })),
        Match.when({ kind: "unavailableSpellInvocation" }, (procedure) => ({
          procedureRef: binding.procedureRef,
          procedure: { kind: procedure.kind },
        })),
        Match.when({ kind: "effectOccurrenceSource" }, (procedure) => ({
          procedureRef: binding.procedureRef,
          procedure,
        })),
        Match.when({ kind: "heldConsumable" }, (procedure) => ({
          procedureRef: binding.procedureRef,
          procedure,
        })),
        Match.when({ kind: "heldChargedItem" }, (procedure) => ({
          procedureRef: binding.procedureRef,
          procedure,
        })),
        Match.when({ kind: "wornChargedItem" }, (procedure) => ({
          procedureRef: binding.procedureRef,
          procedure,
        })),
        Match.exhaustive,
      ),
    );
}

export function unitSupportProfileKind(
  profile: UnitSupportProcedureExecution,
): UnitSupportProfileKind {
  return typeof profile === "string" ? profile : profile.kind;
}

export function characterUnitProcedureBindings(
  execution: CharacterExecutionState,
): readonly {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly procedure: CharacterUnitProcedureExecution;
}[] {
  return execution.procedureBindings.flatMap((binding) =>
    binding.procedure.kind === "unitFeature" ||
    binding.procedure.kind === "unitSupportProfile"
      ? [{ procedureRef: binding.procedureRef, procedure: binding.procedure }]
      : [],
  );
}

export type ClassCantripModifier = Extract<
  UnitFeatureProcedureExecution,
  { readonly kind: "classCantripDamageModifier" }
>["classCantripDamageModifier"];

/**
 * The caster's class cantrip modifiers for cantrips of the class, each with
 * the feature procedure it belongs to (SRD 5.2.1 classes.md: Potent
 * Spellcasting).
 */
export function classCantripModifierBindings(
  execution: CharacterExecutionState,
  className: ClassName,
): readonly {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly modifier: ClassCantripModifier;
}[] {
  return characterUnitProcedureBindings(execution).flatMap(
    ({ procedureRef, procedure }) =>
      procedure.kind === "unitFeature" &&
      procedure.execution.kind === "classCantripDamageModifier" &&
      procedure.execution.classCantripDamageModifier.className === className
        ? [
            {
              procedureRef,
              modifier: procedure.execution.classCantripDamageModifier,
            },
          ]
        : [],
  );
}

export type SpellDamageRollAbilityModifier = Extract<
  UnitSupportProcedureExecution,
  { readonly kind: "spellDamageRollAbilityModifier" }
>["spellDamageRollAbilityModifier"];

/**
 * The caster's optional ability modifiers for one damage roll of a spell its
 * filter admits (a spell that deals a damage type, or a spell of a school cast
 * through a class's Spellcasting feature), each with the feature procedure it
 * belongs to (SRD 5.2.1 classes.md: Elemental Affinity, Empowered Evocation).
 */
export function spellDamageRollAbilityModifierBindings(
  execution: CharacterExecutionState,
): readonly {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly modifier: SpellDamageRollAbilityModifier;
}[] {
  return characterUnitProcedureBindings(execution).flatMap(
    ({ procedureRef, procedure }) =>
      procedure.kind === "unitSupportProfile" &&
      typeof procedure.execution === "object" &&
      procedure.execution.kind === "spellDamageRollAbilityModifier"
        ? [
            {
              procedureRef,
              modifier: procedure.execution.spellDamageRollAbilityModifier,
            },
          ]
        : [],
  );
}

export type SpellSaveProtectedCreatures = Extract<
  UnitSupportProcedureExecution,
  { readonly kind: "spellSaveProtectedCreatures" }
>["spellSaveProtectedCreatures"];

/**
 * The caster's features that protect chosen creatures from the saves of a
 * spell their filter admits (SRD 5.2.1 classes.md: Sculpt Spells).
 */
export function spellSaveProtectedCreatures(
  execution: CharacterExecutionState,
): readonly SpellSaveProtectedCreatures[] {
  return characterUnitProcedureBindings(execution).flatMap(({ procedure }) =>
    procedure.kind === "unitSupportProfile" &&
    typeof procedure.execution === "object" &&
    procedure.execution.kind === "spellSaveProtectedCreatures"
      ? [procedure.execution.spellSaveProtectedCreatures]
      : [],
  );
}

export type AbilityCheckAbilitySubstitution = Extract<
  UnitSupportProcedureExecution,
  { readonly kind: "abilityCheckAbilitySubstitution" }
>["substitution"];

/**
 * The character's features that let checks with their skills use another
 * ability while an Ongoing Feature is active, each with its feature procedure
 * (SRD 5.2.1 classes.md: Primal Knowledge).
 */
export function abilityCheckAbilitySubstitutionBindings(
  execution: CharacterExecutionState,
): readonly {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly substitution: AbilityCheckAbilitySubstitution;
}[] {
  return characterUnitProcedureBindings(execution).flatMap(
    ({ procedureRef, procedure }) =>
      procedure.kind === "unitSupportProfile" &&
      typeof procedure.execution === "object" &&
      procedure.execution.kind === "abilityCheckAbilitySubstitution"
        ? [{ procedureRef, substitution: procedure.execution.substitution }]
        : [],
  );
}

export type FailedSavingThrowReactionReroll = Extract<
  UnitSupportProcedureExecution,
  { readonly kind: "failedSavingThrowReactionReroll" }
>["failedSavingThrowReactionReroll"];

/**
 * The character's features whose Reaction has a failed saving throw rerolled
 * with Advantage, each with its feature procedure (SRD 5.2.1 classes.md:
 * Countercharm).
 */
export function failedSavingThrowReactionRerollBindings(
  execution: CharacterExecutionState,
): readonly {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly reroll: FailedSavingThrowReactionReroll;
}[] {
  return characterUnitProcedureBindings(execution).flatMap(
    ({ procedureRef, procedure }) =>
      procedure.kind === "unitSupportProfile" &&
      typeof procedure.execution === "object" &&
      procedure.execution.kind === "failedSavingThrowReactionReroll"
        ? [
            {
              procedureRef,
              reroll: procedure.execution.failedSavingThrowReactionReroll,
            },
          ]
        : [],
  );
}

/** A Unit procedure execution that carries its own kind. */
type CharacterUnitProcedureKindedExecution = Extract<
  UnitFeatureProcedureExecution | UnitSupportProcedureExecution,
  { readonly kind: string }
>;

/**
 * An execution kind that both binding forms carry. Restricting the query to
 * these kinds makes a kind renamed on one side a compile error rather than a
 * binding the query silently stops reading.
 */
type CharacterUnitProcedureSharedKind = Extract<
  UnitFeatureProcedureExecution,
  { readonly kind: string }
>["kind"] &
  Extract<UnitSupportProcedureExecution, { readonly kind: string }>["kind"];

/**
 * The character's Unit procedure executions of one kind, whether bound as a
 * Unit feature or as a support profile. A character built from a sheet binds
 * its species traits as support profiles, so a rule that reads a trait reads
 * both bindings.
 */
export function characterUnitProcedureExecutionsOfKind<
  Kind extends CharacterUnitProcedureSharedKind,
>(
  execution: CharacterExecutionState,
  kind: Kind,
): readonly Extract<
  CharacterUnitProcedureKindedExecution,
  { readonly kind: Kind }
>[] {
  return characterUnitProcedureBindings(execution).flatMap(({ procedure }) => {
    const candidate = procedure.execution;
    return typeof candidate === "object" &&
      isUnitProcedureExecutionOfKind(candidate, kind)
      ? [candidate]
      : [];
  });
}

function isUnitProcedureExecutionOfKind<
  Kind extends CharacterUnitProcedureSharedKind,
>(
  candidate: CharacterUnitProcedureKindedExecution,
  kind: Kind,
): candidate is Extract<
  CharacterUnitProcedureKindedExecution,
  { readonly kind: Kind }
> {
  return candidate.kind === kind;
}

export function characterUnitProcedure(
  execution: CharacterExecutionState,
  procedureRef: BattleProcedureExecutionRef,
  query: CharacterUnitProcedureQuery,
): CharacterUnitProcedureExecution | undefined {
  const binding = execution.procedureBindings.find(
    (candidate) => candidate.procedureRef === procedureRef,
  );
  if (binding === undefined) return undefined;
  const procedure = binding.procedure;
  const matches = Match.value(query).pipe(
    Match.discriminatorsExhaustive("kind")({
      unitFeatureOrSupportProfile: () =>
        procedure.kind === "unitFeature" ||
        procedure.kind === "unitSupportProfile",
      unitFeatureOrSupportProfileKinds: ({ featureKinds, supportKinds }) =>
        (procedure.kind === "unitFeature" &&
          featureKinds.has(procedure.execution.kind)) ||
        (procedure.kind === "unitSupportProfile" &&
          supportKinds.has(unitSupportProfileKind(procedure.execution))),
      unitFeature: ({ featureKinds }) =>
        procedure.kind === "unitFeature" &&
        featureKinds.has(procedure.execution.kind),
      unitSupportProfile: ({ supportKinds }) =>
        procedure.kind === "unitSupportProfile" &&
        supportKinds.has(unitSupportProfileKind(procedure.execution)),
    }),
  );
  return matches &&
    (procedure.kind === "unitFeature" ||
      procedure.kind === "unitSupportProfile")
    ? procedure
    : undefined;
}

export function characterExecutionWithSpatialMeleeSpellAttackProxyRepeatAttack(
  execution: CharacterExecutionState,
  repeatExecution: RepeatSpatialMeleeSpellAttackProxySpellProcedureExecution,
): CharacterExecutionState {
  const alreadyBound = execution.procedureBindings.some(
    (binding) =>
      binding.procedure.kind === "spellInvocation" &&
      binding.procedure.execution.procedure ===
        "spatialMeleeSpellAttackProxy" &&
      binding.procedure.execution.operation === "repositionAndAttack" &&
      binding.procedure.execution.activeEffectRef ===
        repeatExecution.activeEffectRef &&
      binding.procedure.execution.activeEffectSourceProcedureRef ===
        repeatExecution.activeEffectSourceProcedureRef,
  );
  return alreadyBound
    ? execution
    : characterExecutionWithDynamicSpellProcedures(execution, [
        repeatExecution,
      ]);
}

export function characterExecutionWithObjectContactDamageRepeat(
  execution: CharacterExecutionState,
  repeatExecution: ObjectContactDamageRepeatSpellProcedureExecution,
): CharacterExecutionState {
  const alreadyBound = execution.procedureBindings.some(
    (binding) =>
      binding.procedure.kind === "spellInvocation" &&
      binding.procedure.execution.procedure === "objectContactDamageRepeat" &&
      binding.procedure.execution.activeEffectRef ===
        repeatExecution.activeEffectRef &&
      binding.procedure.execution.activeEffectSourceProcedureRef ===
        repeatExecution.activeEffectSourceProcedureRef,
  );
  return alreadyBound
    ? execution
    : characterExecutionWithDynamicSpellProcedures(execution, [
        repeatExecution,
      ]);
}

export function characterExecutionWithMovableLightReposition(
  execution: CharacterExecutionState,
  repositionExecution: RepositionMovableLightManifestationSpellProcedureExecution,
): CharacterExecutionState {
  return characterExecutionWithDynamicSpellProcedures(execution, [
    repositionExecution,
  ]);
}

export function characterExecutionWithHeldLightHurl(
  execution: CharacterExecutionState,
  hurlExecution: HeldLightHurlSpellProcedureExecution,
): CharacterExecutionState {
  return characterExecutionWithDynamicSpellProcedures(execution, [
    hurlExecution,
  ]);
}

export function characterExecutionWithMarkedDamageRiderTransfer(
  execution: CharacterExecutionState,
  transferExecution: MarkedDamageRiderTransferSpellProcedureExecution,
): CharacterExecutionState {
  return characterExecutionWithDynamicSpellProcedures(execution, [
    transferExecution,
  ]);
}

export function characterExecutionWithSpellCreatedHeldObjectProcedures(
  execution: CharacterExecutionState,
  procedures: readonly [
    SpellCreatedHeldObjectAttackSpellProcedureExecution,
    SpellCreatedHeldObjectReEvokeSpellProcedureExecution,
  ],
): CharacterExecutionState {
  return characterExecutionWithDynamicSpellProcedures(execution, procedures);
}

function characterExecutionWithDynamicSpellProcedures(
  execution: CharacterExecutionState,
  procedures: readonly (
    | RepositionMovableLightManifestationSpellProcedureExecution
    | HeldLightHurlSpellProcedureExecution
    | MarkedDamageRiderTransferSpellProcedureExecution
    | ObjectContactDamageRepeatSpellProcedureExecution
    | SpellCreatedHeldObjectAttackSpellProcedureExecution
    | SpellCreatedHeldObjectReEvokeSpellProcedureExecution
    | RepeatSpatialMeleeSpellAttackProxySpellProcedureExecution
  )[],
): CharacterExecutionState {
  const unbound = procedures.filter(
    (procedure) =>
      !execution.procedureBindings.some(
        (binding) =>
          binding.procedure.kind === "spellInvocation" &&
          sameDynamicSpellProcedureExecution(
            binding.procedure.execution,
            procedure,
          ),
      ),
  );
  if (unbound.length === 0) return execution;
  let cursor = Number(execution.nextProcedureOrdinal);
  const procedureBindings = unbound.map((procedure) => ({
    procedureRef: battleProcedureExecutionRef(
      execution.scopeRef,
      NonNegativeInteger(cursor++),
    ),
    procedure: { kind: "spellInvocation" as const, execution: procedure },
  }));
  return {
    ...execution,
    nextProcedureOrdinal: battleProcedureExecutionCursor(cursor),
    procedureBindings: [...execution.procedureBindings, ...procedureBindings],
  };
}

function sameDynamicSpellProcedureExecution(
  left: SpellProcedureExecution,
  right:
    | RepositionMovableLightManifestationSpellProcedureExecution
    | HeldLightHurlSpellProcedureExecution
    | MarkedDamageRiderTransferSpellProcedureExecution
    | ObjectContactDamageRepeatSpellProcedureExecution
    | SpellCreatedHeldObjectAttackSpellProcedureExecution
    | SpellCreatedHeldObjectReEvokeSpellProcedureExecution
    | RepeatSpatialMeleeSpellAttackProxySpellProcedureExecution,
): boolean {
  return sameDomainValue(left, right);
}

export function characterSpellProcedure(
  execution: CharacterExecutionState,
  procedureRef: BattleProcedureExecutionRef,
  liveActor?: {
    readonly combatantId: CombatantId;
    readonly activeEffects: readonly BattleActiveEffect[];
  },
): BattleSpellProcedureExecution | undefined {
  const binding = execution.procedureBindings.find(
    (candidate) => candidate.procedureRef === procedureRef,
  );
  if (binding?.procedure.kind !== "spellInvocation") return undefined;
  if (binding.procedure.execution.procedure === "spawnedCompanionLifecycle") {
    return undefined;
  }
  const executable = executableSpellProcedureFromLiveEffects(
    execution,
    binding.procedure.execution,
    liveActor,
  );
  return executable === undefined
    ? undefined
    : { ...executable, sourceProcedureRef: procedureRef };
}

export function characterSpellProcedureExecution(
  execution: CharacterExecutionState,
  procedureRef: BattleProcedureExecutionRef,
): SpellProcedureExecution | undefined {
  const binding = execution.procedureBindings.find(
    (candidate) => candidate.procedureRef === procedureRef,
  );
  return binding?.procedure.kind === "spellInvocation"
    ? binding.procedure.execution
    : undefined;
}

export function characterRetainedSpellProcedureExecution(
  execution: CharacterExecutionState,
  procedureRef: BattleProcedureExecutionRef,
): SpellProcedureExecution | undefined {
  const binding = execution.procedureBindings.find(
    (candidate) => candidate.procedureRef === procedureRef,
  );
  return binding?.procedure.kind === "spellInvocation" ||
    binding?.procedure.kind === "unavailableSpellInvocation"
    ? binding.procedure.execution
    : undefined;
}

function executableSpellProcedureFromLiveEffects(
  execution: CharacterExecutionState,
  stored: BattleStoredSpellProcedureExecution,
  liveActor:
    | {
        readonly combatantId: CombatantId;
        readonly activeEffects: readonly BattleActiveEffect[];
      }
    | undefined,
): RuntimeSpellProcedureExecution | undefined {
  if (
    stored.procedure === "markedDamageRider" &&
    stored.action === "transfer"
  ) {
    if (liveActor === undefined) return undefined;
    const source = characterRetainedSpellProcedureExecution(
      execution,
      stored.activeEffectSourceProcedureRef,
    );
    const activeEffect = liveActor.activeEffects.find(
      (
        effect,
      ): effect is Extract<
        BattleActiveEffect,
        { readonly kind: "spellMarkedDamageRider" }
      > =>
        effect.kind === "spellMarkedDamageRider" &&
        effect.effectRef === stored.activeEffectRef &&
        effect.sourceProcedureRef === stored.activeEffectSourceProcedureRef &&
        effect.sourceCombatantId === liveActor.combatantId,
    );
    return activeEffect !== undefined &&
      source?.procedure === "markedDamageRider" &&
      source.action === "cast"
      ? {
          spellRuleFacts: source.spellRuleFacts,
          access: {
            tag: "spellEffect",
            sourceCombatantId: liveActor.combatantId,
          },
          resource: { tag: "none" },
          procedure: stored.procedure,
          action: stored.action,
          actionCost: "bonusAction",
          activeEffect,
          rangeFeet: source.rangeFeet,
          targeting: { kind: "singleCombatant" },
        }
      : undefined;
  }
  if (stored.procedure === "objectContactDamageRepeat") {
    if (liveActor === undefined) return undefined;
    const source = characterRetainedSpellProcedureExecution(
      execution,
      stored.activeEffectSourceProcedureRef,
    );
    const activeEffect = liveActor.activeEffects.find(
      (
        effect,
      ): effect is Extract<
        BattleActiveEffect,
        { readonly kind: "spellObjectContactDamage" }
      > =>
        effect.kind === "spellObjectContactDamage" &&
        effect.effectRef === stored.activeEffectRef &&
        effect.sourceProcedureRef === stored.activeEffectSourceProcedureRef &&
        effect.sourceCombatantId === liveActor.combatantId,
    );
    return activeEffect !== undefined &&
      source?.procedure === "objectContactDamage"
      ? {
          spellRuleFacts: source.spellRuleFacts,
          access: {
            tag: "spellEffect",
            sourceCombatantId: liveActor.combatantId,
          },
          resource: { tag: "none" },
          procedure: stored.procedure,
          actionCost: "bonusAction",
          activeEffect,
        }
      : undefined;
  }
  if (isSpatialMeleeSpellAttackProxyReposition(stored)) {
    return executableSpatialMeleeSpellAttackProxyReposition(
      execution,
      stored,
      liveActor,
    );
  }
  return stored;
}

type SpatialMeleeSpellAttackProxyReposition = Extract<
  BattleStoredSpellProcedureExecution,
  { readonly procedure: "spatialMeleeSpellAttackProxy" }
> & { readonly operation: "repositionAndAttack" };

function isSpatialMeleeSpellAttackProxyReposition(
  stored: BattleStoredSpellProcedureExecution,
): stored is SpatialMeleeSpellAttackProxyReposition {
  return (
    stored.procedure === "spatialMeleeSpellAttackProxy" &&
    stored.operation === "repositionAndAttack"
  );
}

function executableSpatialMeleeSpellAttackProxyReposition(
  execution: CharacterExecutionState,
  stored: SpatialMeleeSpellAttackProxyReposition,
  liveActor:
    | {
        readonly combatantId: CombatantId;
        readonly activeEffects: readonly BattleActiveEffect[];
      }
    | undefined,
): RepeatSpatialMeleeSpellAttackProxyLiveSpellProcedureExecution | undefined {
  if (liveActor === undefined) return undefined;
  const source = characterRetainedSpellProcedureExecution(
    execution,
    stored.activeEffectSourceProcedureRef,
  );
  if (source?.procedure !== "spatialMeleeSpellAttackProxy") return undefined;
  if (source.operation !== "createAndAttack") return undefined;
  const activeEffect = liveActor.activeEffects.find(
    (
      effect,
    ): effect is Extract<
      BattleActiveEffect,
      { readonly kind: "spatialMeleeSpellAttackProxy" }
    > =>
      effect.kind === "spatialMeleeSpellAttackProxy" &&
      effect.effectRef === stored.activeEffectRef &&
      effect.sourceProcedureRef === stored.activeEffectSourceProcedureRef &&
      effect.sourceCombatantId === liveActor.combatantId,
  );
  if (activeEffect === undefined) return undefined;
  return {
    spellRuleFacts: source.spellRuleFacts,
    access: {
      tag: "spellEffect",
      sourceCombatantId: liveActor.combatantId,
    },
    resource: { tag: "none" },
    procedure: stored.procedure,
    operation: "repositionAndAttack",
    actionCost: "bonusAction",
    activeEffect,
    targeting: { kind: "singleCombatant" },
    repeatTargeting: activeEffect.repeatTargeting,
    damage: source.damage,
    attackKind: source.attackKind,
    attackBonus: source.attackBonus,
    forceReachFeet: source.forceReachFeet,
    repeatMoveMaxFeet: source.repeatMoveMaxFeet,
  };
}
