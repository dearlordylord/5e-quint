// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-SPELL-INVOCATION-UNRESTRICTED-001
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SPELL_INVOCATION_UNRESTRICTED
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.FLAMING_SPHERE_HAZARD_LIFECYCLE
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.spell-invocation.unrestricted
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-flaming-sphere-hazard-ram
import type {
  BattleActiveEffect,
  BattleCreatureState,
  BattleState,
  CasterMoveRepositionPersistentAreaSaveDamageActiveEffect,
  OriginAttachedPersistentAreaSaveDamageActiveEffect,
  SourceTurnStrikePersistentAreaSaveDamageActiveEffect,
  SpatialManifestationPersistentAreaSaveDamageActiveEffect,
} from "../battle-state-execution.ts";
import type { BattleAreaId, BattleEffectExecutionRef } from "../identity.ts";
import { creatureRetainedSpellProcedureExecution } from "../creature-spell-procedure.ts";
import type {
  CasterMoveRepositionPersistentAreaSaveDamageSpellProcedureExecution,
  CollisionRepositionPersistentAreaSaveDamageSpellProcedureExecution,
  DirectedRepositionPersistentAreaSaveDamageSpellProcedureExecution,
  OriginAttachedPersistentAreaSaveDamageSpellProcedureExecution,
  SourceTurnTranslationPersistentAreaSaveDamageSpellProcedureExecution,
  SourceTurnStrikePersistentAreaSaveDamageSpellProcedureExecution,
  SpatialManifestationPersistentAreaSaveDamageSpellProcedureExecution,
  StationaryPersistentAreaSaveDamageSpellProcedureExecution,
} from "../procedure-execution/spell-procedure-execution.ts";
import { persistentAreaSaveDamageRepositionKind } from "./persistent-area-save-damage-lifecycle.ts";
import { Match } from "effect";

export { persistentAreaSaveDamageRepositionKind } from "./persistent-area-save-damage-lifecycle.ts";

type PersistentAreaSaveDamageEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "persistentAreaSaveDamage" }
>;
type StationaryEffect = Extract<
  PersistentAreaSaveDamageEffect,
  { readonly lifecycle: "stationary" }
>;
type TranslatingEffect = Extract<
  PersistentAreaSaveDamageEffect,
  { readonly lifecycle: "sourceTurnTranslation" }
>;
type CollisionEffect = Extract<
  PersistentAreaSaveDamageEffect,
  { readonly lifecycle: "collisionReposition" }
>;
type DirectedEffect = Extract<
  PersistentAreaSaveDamageEffect,
  { readonly lifecycle: "directedReposition" }
>;

type RetainedPersistentAreaFacts = Extract<
  ReturnType<typeof creatureRetainedSpellProcedureExecution>,
  { readonly procedure: "persistentAreaSaveDamage" }
>;
type StationaryFacts = Extract<
  RetainedPersistentAreaFacts,
  StationaryPersistentAreaSaveDamageSpellProcedureExecution
>;
type TranslatingFacts = Extract<
  RetainedPersistentAreaFacts,
  SourceTurnTranslationPersistentAreaSaveDamageSpellProcedureExecution
>;
type OriginAttachedFacts = Extract<
  RetainedPersistentAreaFacts,
  OriginAttachedPersistentAreaSaveDamageSpellProcedureExecution
>;
type SpatialManifestationFacts = Extract<
  RetainedPersistentAreaFacts,
  SpatialManifestationPersistentAreaSaveDamageSpellProcedureExecution
>;
type CasterMoveFacts = Extract<
  RetainedPersistentAreaFacts,
  CasterMoveRepositionPersistentAreaSaveDamageSpellProcedureExecution
>;
type CollisionFacts = Extract<
  RetainedPersistentAreaFacts,
  CollisionRepositionPersistentAreaSaveDamageSpellProcedureExecution
>;
type DirectedFacts = Extract<
  RetainedPersistentAreaFacts,
  DirectedRepositionPersistentAreaSaveDamageSpellProcedureExecution
>;

type SourceTurnStrikeFacts = Extract<
  RetainedPersistentAreaFacts,
  SourceTurnStrikePersistentAreaSaveDamageSpellProcedureExecution
>;

export type BoundPersistentAreaSaveDamageEffect =
  | {
      readonly kind: "stationary";
      readonly effect: StationaryEffect;
      readonly facts: StationaryFacts;
    }
  | {
      readonly kind: "sourceTurnTranslation";
      readonly effect: TranslatingEffect;
      readonly facts: TranslatingFacts;
    }
  | {
      readonly kind: "originAttached";
      readonly effect: OriginAttachedPersistentAreaSaveDamageActiveEffect;
      readonly facts: OriginAttachedFacts;
    }
  | {
      readonly kind: "spatialManifestation";
      readonly effect: SpatialManifestationPersistentAreaSaveDamageActiveEffect;
      readonly facts: SpatialManifestationFacts;
    }
  | {
      readonly kind: "casterMoveReposition";
      readonly effect: CasterMoveRepositionPersistentAreaSaveDamageActiveEffect;
      readonly facts: CasterMoveFacts;
    }
  | {
      readonly kind: "sourceTurnStrike";
      readonly effect: SourceTurnStrikePersistentAreaSaveDamageActiveEffect;
      readonly facts: SourceTurnStrikeFacts;
    }
  | {
      readonly kind: "collisionReposition";
      readonly effect: CollisionEffect;
      readonly facts: CollisionFacts;
    }
  | {
      readonly kind: "directedReposition";
      readonly effect: DirectedEffect;
      readonly facts: DirectedFacts;
    };

export function boundPersistentAreaSaveDamageEffectForArea(
  state: BattleState,
  effectRef: BattleEffectExecutionRef,
  areaId: BattleAreaId,
): BoundPersistentAreaSaveDamageEffect | undefined {
  const bound = boundPersistentAreaSaveDamageEffectForRef(state, effectRef);
  return bound?.effect.areaId === areaId ? bound : undefined;
}

export function boundPersistentAreaSaveDamageEffectForRef(
  state: BattleState,
  effectRef: BattleEffectExecutionRef,
): BoundPersistentAreaSaveDamageEffect | undefined {
  for (const combatant of state.combatants.values()) {
    const effect = combatant.activeEffects.find(
      (candidate): candidate is PersistentAreaSaveDamageEffect =>
        candidate.kind === "persistentAreaSaveDamage" &&
        candidate.effectRef === effectRef,
    );
    if (effect === undefined) continue;
    const owner = state.combatants.get(effect.sourceCombatantId);
    return owner === undefined
      ? undefined
      : boundPersistentAreaSaveDamageEffect(owner, effect);
  }
  return undefined;
}

export function boundPersistentAreaSaveDamageEffect(
  owner: BattleCreatureState,
  effect: PersistentAreaSaveDamageEffect,
): BoundPersistentAreaSaveDamageEffect | undefined {
  if (effect.sourceCombatantId !== owner.combatantId) {
    return undefined;
  }
  const facts = creatureRetainedSpellProcedureExecution(
    owner,
    effect.sourceProcedureRef,
  );
  if (facts?.procedure !== "persistentAreaSaveDamage") return undefined;
  return Match.value(effect).pipe(
    Match.discriminatorsExhaustive("lifecycle")({
      stationary: (stationaryEffect) =>
        isStationaryFacts(facts)
          ? { kind: "stationary" as const, effect: stationaryEffect, facts }
          : undefined,
      sourceTurnTranslation: (translatingEffect) =>
        isTranslatingFacts(facts)
          ? {
              kind: "sourceTurnTranslation" as const,
              effect: translatingEffect,
              facts,
            }
          : undefined,
      originAttached: (originAttachedEffect) =>
        isOriginAttachedFacts(facts)
          ? {
              kind: "originAttached" as const,
              effect: originAttachedEffect,
              facts,
            }
          : undefined,
      spatialManifestation: (manifestationEffect) =>
        isSpatialManifestationFacts(facts)
          ? {
              kind: "spatialManifestation" as const,
              effect: manifestationEffect,
              facts,
            }
          : undefined,
      casterMoveReposition: (packEffect) =>
        isCasterMoveFacts(facts)
          ? { kind: "casterMoveReposition" as const, effect: packEffect, facts }
          : undefined,
      sourceTurnStrike: (strikeEffect) =>
        isSourceTurnStrikeFacts(facts)
          ? { kind: "sourceTurnStrike" as const, effect: strikeEffect, facts }
          : undefined,
      collisionReposition: (collisionEffect) =>
        isCollisionFacts(facts)
          ? {
              kind: "collisionReposition" as const,
              effect: collisionEffect,
              facts,
            }
          : undefined,
      directedReposition: (directedEffect) =>
        isDirectedFacts(facts)
          ? {
              kind: "directedReposition" as const,
              effect: directedEffect,
              facts,
            }
          : undefined,
    }),
  );
}

function isStationaryFacts(
  facts: RetainedPersistentAreaFacts,
): facts is StationaryFacts {
  return facts.lifecycle.kind === "stationary";
}

function isTranslatingFacts(
  facts: RetainedPersistentAreaFacts,
): facts is TranslatingFacts {
  return facts.lifecycle.kind === "sourceTurnTranslation";
}

function isOriginAttachedFacts(
  facts: RetainedPersistentAreaFacts,
): facts is OriginAttachedFacts {
  return facts.lifecycle.kind === "originAttached";
}

function isSpatialManifestationFacts(
  facts: RetainedPersistentAreaFacts,
): facts is SpatialManifestationFacts {
  return facts.lifecycle.kind === "spatialManifestation";
}

function isCasterMoveFacts(
  facts: RetainedPersistentAreaFacts,
): facts is CasterMoveFacts {
  return facts.lifecycle.kind === "casterMoveReposition";
}

function isSourceTurnStrikeFacts(
  facts: RetainedPersistentAreaFacts,
): facts is SourceTurnStrikeFacts {
  return facts.lifecycle.kind === "sourceTurnStrike";
}

function isCollisionFacts(
  facts: RetainedPersistentAreaFacts,
): facts is CollisionFacts {
  return (
    facts.lifecycle.kind === "casterActionReposition" &&
    persistentAreaSaveDamageRepositionKind(facts.lifecycle) ===
      "collisionReposition"
  );
}

function isDirectedFacts(
  facts: RetainedPersistentAreaFacts,
): facts is DirectedFacts {
  return (
    facts.lifecycle.kind === "casterActionReposition" &&
    persistentAreaSaveDamageRepositionKind(facts.lifecycle) ===
      "directedReposition"
  );
}
