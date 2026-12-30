// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-soundless-area
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SOUNDLESS_AREA
//
// An area where no sound can be (Silence), and what it does to the creatures
// entirely inside it: Immunity to Thunder damage, the Deafened condition, and no
// casting with a Verbal component. The battle has no positions, so the area
// records the creatures the table last reported inside it (ASSUMPTIONS.md A210).
// RAW: .references/srd-5.2.1/spells.md, "Silence" ("Any creature or object
// entirely inside the Sphere has Immunity to Thunder damage, and creatures have
// the Deafened condition while entirely inside it. Casting a spell that includes
// a Verbal component is impossible there.").
import type { Condition, DamageType } from "@dnd/shared/types";
import type {
  BattleActiveEffect,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-membership.ts";

export type SoundlessAreaEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "soundlessArea" }
>;

type SoundlessAreaBattle = Pick<BattleState, "combatants">;

/** Every soundless area in the battle. */
export function soundlessAreas(
  state: SoundlessAreaBattle,
): readonly SoundlessAreaEffect[] {
  return [...state.combatants.values()].flatMap(({ activeEffects }) =>
    activeEffects.filter((effect) => effect.kind === "soundlessArea"),
  );
}

/**
 * Whether a soundless area has its effect on the creature: it is entirely
 * inside, and not in the aura of an Antimagic Field. That suppresses ongoing
 * spells "in the area" of its Emanation, not on the creatures outside of it
 * (.references/srd-5.2.1/spells.md, "Antimagic Field").
 */
export function combatantInsideSoundlessArea(
  state: SoundlessAreaBattle,
  creatureId: CombatantId,
): boolean {
  return (
    soundlessAreas(state).some(({ insideIds }) =>
      insideIds.includes(creatureId),
    ) && !combatantInsideActiveMagicSuppressionEmanation(state, creatureId)
  );
}

/** Whether a soundless area makes the creature immune to the damage type. */
export function soundlessAreaPreventsDamageType(
  state: SoundlessAreaBattle,
  creatureId: CombatantId,
  damageType: DamageType,
): boolean {
  return (
    damageType === "thunder" && combatantInsideSoundlessArea(state, creatureId)
  );
}

/** The conditions a soundless area gives the creature. */
export function soundlessAreaConditions(
  state: SoundlessAreaBattle,
  creatureId: CombatantId,
): readonly Condition[] {
  return combatantInsideSoundlessArea(state, creatureId) ? ["deafened"] : [];
}

/** The battle once no soundless area counts a creature that isn't there. */
export function stateWithSoundlessAreasVacatedBy(
  state: BattleState,
  isGone: (creatureId: CombatantId) => boolean,
): BattleState {
  return soundlessAreas(state)
    .filter(({ insideIds }) => insideIds.some(isGone))
    .reduce(
      (next, area) =>
        stateWithCreaturesInsideSoundlessArea(
          next,
          area,
          area.insideIds.filter((id) => !isGone(id)),
        ),
      state,
    );
}

/** The battle once the creatures entirely inside this area are the ones given. */
export function stateWithCreaturesInsideSoundlessArea(
  state: BattleState,
  { effectRef, sourceCombatantId }: SoundlessAreaEffect,
  insideIds: readonly CombatantId[],
): BattleState {
  const caster = state.combatants.get(sourceCombatantId);
  /* v8 ignore start -- @preserve -- Defensive internal guard: a soundless area is an active effect of its caster, who is in the battle while it lasts. */
  if (caster === undefined) return state;
  /* v8 ignore stop -- @preserve */
  return {
    ...state,
    combatants: new Map(state.combatants).set(sourceCombatantId, {
      ...caster,
      activeEffects: caster.activeEffects.map((effect) =>
        effect.kind === "soundlessArea" && effect.effectRef === effectRef
          ? { ...effect, insideIds }
          : effect,
      ),
    }),
  };
}
