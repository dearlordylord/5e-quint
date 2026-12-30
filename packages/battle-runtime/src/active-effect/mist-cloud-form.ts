// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MIST_CLOUD_FORM
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-mist-cloud-form
//
// The effect of a creature that Gaseous Form, or a potion that gives its effect,
// turned into a misty cloud. Its Fly Speed, Resistances, Immunity and saving
// throw Advantage are effects of their own from the same source.
// This module is a value leaf: it reads stored effects only.
import type {
  BattleActiveEffect,
  MistCloudFormDismissal,
  MistCloudFormEffect,
} from "./types.ts";

type EffectOwner = { readonly activeEffects: readonly BattleActiveEffect[] };

function mistCloudForms(creature: EffectOwner): readonly MistCloudFormEffect[] {
  return creature.activeEffects.filter(
    (effect) => effect.kind === "mistCloudForm",
  );
}

/** The creature's misty form, the latest one if several overlap. */
export function mistCloudFormEffect(
  creature: EffectOwner,
): MistCloudFormEffect | undefined {
  return mistCloudForms(creature).at(-1);
}

/** The latest misty form that the creature can end in this way, if any. */
export function mistCloudFormEndedBy(
  creature: EffectOwner | undefined,
  dismissal: MistCloudFormDismissal,
): MistCloudFormEffect | undefined {
  return creature === undefined
    ? undefined
    : mistCloudForms(creature)
        .filter((form) => form.dismissal === dismissal)
        .at(-1);
}

export function creatureIsMistCloud(
  creature: EffectOwner | undefined,
): boolean {
  return creature !== undefined && mistCloudFormEffect(creature) !== undefined;
}
