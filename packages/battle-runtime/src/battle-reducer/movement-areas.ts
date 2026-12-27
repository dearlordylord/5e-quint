// The spell areas that a movement's path can cross at a price: Difficult
// Terrain, and a Line that costs more to move closer through (Gust of Wind).
// The movement question names them, and the path's price checks the table's fact
// against the same list.
import type {
  BattleActiveEffect,
  BattleAreaDifficultTerrainArea,
  BattleCreatureState,
  BattleDirectionalPersistentAreaMovementFact,
  BattleState,
} from "../battle-state-execution.ts";
import { boundPersistentAreaSaveDamageEffect } from "./persistent-area-save-damage-binding.ts";
import {
  boundDirectionalPersistentAreaEffect,
  boundPersistentAreaSaveCompositeEffect,
  type BoundDirectionalPersistentAreaEffect,
} from "./persistent-spell-area-binding.ts";

type AreaEffect = Extract<
  BattleActiveEffect,
  { readonly kind: BattleAreaDifficultTerrainArea["kind"] }
>;

/** Every spell area whose ground is Difficult Terrain now. */
export function areaDifficultTerrainAreas(
  state: BattleState,
): readonly BattleAreaDifficultTerrainArea[] {
  return [...state.combatants.values()].flatMap((owner) =>
    owner.activeEffects.flatMap((effect) =>
      isDifficultTerrainArea(state, owner, effect)
        ? [
            {
              kind: effect.kind,
              effectRef: effect.effectRef,
              sourceCombatantId: effect.sourceCombatantId,
              sourceProcedureRef: effect.sourceProcedureRef,
              areaId: effect.areaId,
            },
          ]
        : [],
    ),
  );
}

function isDifficultTerrainArea(
  state: BattleState,
  owner: BattleCreatureState,
  effect: BattleActiveEffect,
): effect is AreaEffect {
  if (effect.sourceCombatantId !== owner.combatantId) return false;
  if (effect.kind === "persistentAreaSaveComposite") {
    return (
      boundPersistentAreaSaveCompositeEffect(state, effect)?.hazard.kind ===
      "proneAndConcentrationLoss"
    );
  }
  return effect.kind === "persistentAreaSaveDamage"
    ? isStationaryDifficultTerrain(owner, effect)
    : effect.kind === "persistentAreaSaveCondition" ||
        effect.kind === "persistentAreaSaveConditionEscape" ||
        effect.kind === "areaMovementDistanceDamage";
}

/**
 * SRD 5.2.1 spells.md: Insect Plague's "area is Lightly Obscured and Difficult
 * Terrain", and Black Tentacles "turn the ground in that area into Difficult
 * Terrain". The bound facts keep no word on terrain, so the hazard tells these
 * two spells: Insect Plague has `damageHalvedOnSave` and Black Tentacles
 * `damageAndRestrained`. Another spell with one of these hazards needs its own
 * reading.
 */
function isStationaryDifficultTerrain(
  owner: BattleCreatureState,
  effect: Extract<AreaEffect, { readonly kind: "persistentAreaSaveDamage" }>,
): boolean {
  const bound = boundPersistentAreaSaveDamageEffect(owner, effect);
  return (
    bound?.kind === "stationary" &&
    (bound.facts.hazard.kind === "damageHalvedOnSave" ||
      bound.facts.hazard.kind === "damageAndRestrained")
  );
}

export function sameDifficultTerrainArea(
  left: BattleAreaDifficultTerrainArea,
  right: BattleAreaDifficultTerrainArea,
): boolean {
  return (
    left.kind === right.kind &&
    left.effectRef === right.effectRef &&
    left.sourceCombatantId === right.sourceCombatantId &&
    left.sourceProcedureRef === right.sourceProcedureRef &&
    left.areaId === right.areaId
  );
}

function directionalPersistentAreas(
  state: BattleState,
): readonly BoundDirectionalPersistentAreaEffect[] {
  return [...state.combatants.values()].flatMap((owner) =>
    owner.activeEffects.flatMap((effect) => {
      if (
        effect.kind !== "directionalPersistentArea" ||
        effect.sourceCombatantId !== owner.combatantId
      ) {
        return [];
      }
      const bound = boundDirectionalPersistentAreaEffect(state, effect);
      return bound === undefined ? [] : [bound];
    }),
  );
}

/** The facts that a movement can cite, one for each Line there is now. */
export function directionalPersistentAreaMovementFacts(
  state: BattleState,
): readonly BattleDirectionalPersistentAreaMovementFact[] {
  return directionalPersistentAreas(state).map((area) => ({
    kind: "directionalPersistentAreaMovement",
    effectRef: area.effectRef,
    sourceCombatantId: area.sourceCombatantId,
    sourceProcedureRef: area.sourceProcedureRef,
    areaId: area.areaId,
    directionId: area.directionId,
  }));
}

export function directionalPersistentAreaForMovementFact(
  state: BattleState,
  fact: BattleDirectionalPersistentAreaMovementFact,
): BoundDirectionalPersistentAreaEffect | null {
  return (
    directionalPersistentAreas(state).find(
      (area) =>
        area.effectRef === fact.effectRef &&
        area.sourceCombatantId === fact.sourceCombatantId &&
        area.sourceProcedureRef === fact.sourceProcedureRef &&
        area.areaId === fact.areaId &&
        area.directionId === fact.directionId,
    ) ?? null
  );
}
