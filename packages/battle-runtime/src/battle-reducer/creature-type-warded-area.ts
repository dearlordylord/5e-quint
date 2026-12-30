// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-creature-type-warded-area
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_TYPE_WARDED_AREA
//
// A ward that hampers each creature of the chosen types (Magic Circle), and
// what it keeps such a creature from doing to others. The battle has no
// positions, so the ward records the creatures the table last reported inside
// it (ASSUMPTIONS.md A167).
// RAW: .references/srd-5.2.1/spells.md, "Magic Circle" ("The creature has
// Disadvantage on attack rolls against targets within the Cylinder. Targets
// within the Cylinder can't be possessed by or gain the Charmed or Frightened
// condition from the creature. Each time you cast this spell, you can cause its
// magic to operate in the reverse direction, preventing a creature of the
// specified type from leaving the Cylinder and protecting targets outside it.").
import { Match } from "effect";
import type {
  BattleActiveEffect,
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import {
  combatantIsAwayFromBattlefield,
  combatantOnBattlefield,
} from "./away-from-battlefield.ts";
import { battleCreatureType } from "./domain-helpers.ts";
import { combatantIsEnclosed } from "./enclosing-barrier.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-membership.ts";

export type CreatureTypeWardedAreaEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "creatureTypeWardedArea" }
>;

/** Every ward in the battle, also one that an Antimagic Field reaches. */
export function creatureTypeWardedAreas(
  state: BattleState,
): readonly CreatureTypeWardedAreaEffect[] {
  return [...state.combatants.values()].flatMap(({ activeEffects }) =>
    activeEffects.filter((effect) => effect.kind === "creatureTypeWardedArea"),
  );
}

/**
 * The creature if a ward can affect or protect it: one on the battlefield, and
 * not behind a spell-blocking barrier or in an Antimagic Field. Physical ward
 * membership is retained while its magic cannot reach the creature. The aura
 * suppresses ongoing spells "in
 * the area" of its Emanation, and leaves the rest of a ward it overlaps
 * (.references/srd-5.2.1/spells.md, "Antimagic Field").
 */
function combatantWithinReachOfWards(
  state: BattleState,
  creatureId: CombatantId,
): BattleCreatureState | undefined {
  return combatantIsEnclosed(state, creatureId) ||
    combatantInsideActiveMagicSuppressionEmanation(state, creatureId)
    ? undefined
    : combatantOnBattlefield(state, creatureId);
}

/** The wards that hamper the creature now, wherever it is on the battlefield. */
function wardsAgainst(
  state: BattleState,
  creatureId: CombatantId,
): readonly CreatureTypeWardedAreaEffect[] {
  const creature = combatantWithinReachOfWards(state, creatureId);
  const creatureType =
    creature === undefined ? null : battleCreatureType(creature);
  if (creatureType === null) return [];
  return creatureTypeWardedAreas(state).filter((ward) =>
    ward.creatureTypes.includes(creatureType),
  );
}

/**
 * Whether a ward protects the target from the source: from its attack rolls
 * (Disadvantage), its possession, and its Charmed and Frightened conditions. A
 * ward that keeps creatures out protects those inside it from every creature
 * of its types; one that keeps creatures in hampers only those inside it, and
 * protects everyone outside.
 */
export function creatureTypeWardedAreaProtectsTarget(
  state: BattleState,
  sourceId: CombatantId,
  targetId: CombatantId,
): boolean {
  if (combatantWithinReachOfWards(state, targetId) === undefined) return false;
  return wardsAgainst(state, sourceId).some((ward) => {
    const targetInside = ward.insideIds.includes(targetId);
    return Match.value(ward.direction).pipe(
      Match.when("keepsOut", () => targetInside),
      Match.when(
        "keepsIn",
        () => !targetInside && ward.insideIds.includes(sourceId),
      ),
      Match.exhaustive,
    );
  });
}

/**
 * The wards whose boundary the creature can't cross by its own will: it stands
 * outside one that keeps it out, or inside one that keeps it in.
 */
export function creatureTypeWardedAreasBarring(
  state: BattleState,
  creatureId: CombatantId,
): readonly CreatureTypeWardedAreaEffect[] {
  return wardsAgainst(state, creatureId).filter(
    (ward) =>
      ward.insideIds.includes(creatureId) === (ward.direction === "keepsIn"),
  );
}

/**
 * The creatures the table sees inside the ward. One that is away keeps its
 * place in `insideIds`, since it returns to the space it left (Banishment: "the
 * target reappears in the space it left or in the nearest unoccupied space").
 */
export function creaturesSeenInsideWard(
  state: BattleState,
  { insideIds }: CreatureTypeWardedAreaEffect,
): readonly CombatantId[] {
  return insideIds.filter(
    (id) => !combatantIsAwayFromBattlefield(state.combatants.get(id)),
  );
}

/** The battle once the table has reported whom it sees inside this ward. */
export function stateWithReportedCreaturesInsideWard(
  state: BattleState,
  ward: CreatureTypeWardedAreaEffect,
  seenIds: readonly CombatantId[],
): BattleState {
  const awayIds = ward.insideIds.filter((id) =>
    combatantIsAwayFromBattlefield(state.combatants.get(id)),
  );
  return stateWithCreaturesInsideWard(state, ward, [...seenIds, ...awayIds]);
}

/** The battle once the creatures inside this ward are the ones given. */
export function stateWithCreaturesInsideWard(
  state: BattleState,
  { effectRef, sourceCombatantId }: CreatureTypeWardedAreaEffect,
  insideIds: readonly CombatantId[],
): BattleState {
  const caster = state.combatants.get(sourceCombatantId);
  /* v8 ignore start -- @preserve -- Defensive internal guard: a ward is an active effect of its caster, who is in the battle while it lasts. */
  if (caster === undefined) return state;
  /* v8 ignore stop -- @preserve */
  return {
    ...state,
    combatants: new Map(state.combatants).set(sourceCombatantId, {
      ...caster,
      activeEffects: caster.activeEffects.map((effect) =>
        effect.kind === "creatureTypeWardedArea" &&
        effect.effectRef === effectRef
          ? { ...effect, insideIds }
          : effect,
      ),
    }),
  };
}
