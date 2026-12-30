// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-illusory-image
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.ILLUSORY_IMAGE
//
// An image that every creature perceives (Major Image), and which creatures know
// it for an illusion. The battle has no positions and doesn't know what the
// image shows, so the table answers both (ASSUMPTIONS.md A218).
// RAW: .references/srd-5.2.1/spells.md, "Major Image" ("If a creature discerns
// the illusion for what it is, the creature can see through the image, and its
// other sensory qualities become faint to the creature.").
import type { IllusoryImageActiveEffect } from "../active-effect/types.ts";
import type { BattleState } from "../battle-state-execution.ts";
import type { BattleEffectExecutionRef, CombatantId } from "../identity.ts";

type IllusoryImageBattle = Pick<BattleState, "combatants">;

/** Every illusory image in the battle. */
export function illusoryImages(
  state: IllusoryImageBattle,
): readonly IllusoryImageActiveEffect[] {
  return [...state.combatants.values()].flatMap(({ activeEffects }) =>
    activeEffects.filter((effect) => effect.kind === "illusoryImage"),
  );
}

/** The image of this caster's that the reference names, while it lasts. */
export function illusoryImageOfCaster(
  state: IllusoryImageBattle,
  casterId: CombatantId,
  effectRef: BattleEffectExecutionRef,
): IllusoryImageActiveEffect | undefined {
  return illusoryImages(state).find(
    (image) =>
      image.effectRef === effectRef && image.sourceCombatantId === casterId,
  );
}

/** Whether the creature takes the image for real: its caster never does. */
export function creatureIsFooledByImage(
  { sourceCombatantId, discernedByIds }: IllusoryImageActiveEffect,
  creatureId: CombatantId,
): boolean {
  return (
    creatureId !== sourceCombatantId && !discernedByIds.includes(creatureId)
  );
}

/** The battle once these are the creatures that see through the image. */
export function stateWithImageDiscernedBy(
  state: BattleState,
  { effectRef, sourceCombatantId }: IllusoryImageActiveEffect,
  discernedByIds: readonly CombatantId[],
): BattleState {
  const caster = state.combatants.get(sourceCombatantId);
  /* v8 ignore next -- @preserve -- Defensive internal guard: an image is an active effect of its caster, who is in the battle while it lasts. */
  if (caster === undefined) return state;
  return {
    ...state,
    combatants: new Map(state.combatants).set(sourceCombatantId, {
      ...caster,
      activeEffects: caster.activeEffects.map((effect) =>
        effect.kind === "illusoryImage" && effect.effectRef === effectRef
          ? { ...effect, discernedByIds }
          : effect,
      ),
    }),
  };
}
