// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MIST_CLOUD_FORM
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-mist-cloud-form
//
// The effect of a creature a spell turned into a misty cloud (Gaseous Form).
// Its Fly Speed, Resistances, Immunity and saving throw Advantage are effects
// of their own from the same casting.
// This module is a value leaf: it reads stored effects only.
import type { BattleActiveEffect, MistCloudFormEffect } from "./types.ts";

type EffectOwner = { readonly activeEffects: readonly BattleActiveEffect[] };

/** The creature's misty form, the latest one if two castings overlap. */
export function mistCloudFormEffect(
  creature: EffectOwner,
): MistCloudFormEffect | undefined {
  return creature.activeEffects
    .filter((effect) => effect.kind === "mistCloudForm")
    .at(-1);
}

export function creatureIsMistCloud(
  creature: EffectOwner | undefined,
): boolean {
  return creature !== undefined && mistCloudFormEffect(creature) !== undefined;
}
