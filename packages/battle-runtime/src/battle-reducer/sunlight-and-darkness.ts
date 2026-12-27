// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-sunlight-emission
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SUNLIGHT_EMISSION_LIFECYCLE
//
// Spell-created sunlight and spell-created magical Darkness that share an area.
// "If any of this spell's area overlaps with an area of Darkness created by a
// spell of level 3 or lower, that other spell is dispelled"
// (.references/srd-5.2.1/spells.md "Daylight") holds whichever came first and
// however they came to overlap. The table reports the overlap.
import type { BattleActiveEffectSource } from "../active-effect/source.ts";
import type {
  BattleActiveEffect,
  BattleStoredLightEmitter,
  BattleExecutableSpellInvocation,
  BattleState,
  BattleTrackedOngoingSpellLightEmitter,
} from "../battle-state-execution.ts";
import { creatureRetainedSpellProcedureExecution } from "../creature-spell-procedure.ts";
import type { BattleSpellEffectLevel } from "../procedure-execution/spell-effect-level.ts";
import { breakBattleConcentration } from "./damage-apply.ts";
import {
  isTrackedOngoingSpellLightEmitter,
  magicSuppressionOngoingSpellEffectKeys,
  ongoingSpellEffectRefForEmitter,
  ongoingSpellEffectRefKey,
} from "./magic-suppression-ongoing-effect.ts";
import { spellInvocationEffectiveSpellLevel } from "./spells-effective-level.ts";

export type SpellCreatedDarknessEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "magicalDarknessPointOrigin" }
>;

// Stat Blocks cast these spells too, and keep their own procedures.
function retainedCast(state: BattleState, source: BattleActiveEffectSource) {
  const caster = state.combatants.get(source.sourceCombatantId);
  return caster === undefined
    ? undefined
    : creatureRetainedSpellProcedureExecution(
        caster,
        source.sourceProcedureRef,
      );
}

export function spellCreatedDarknessEffects(
  state: BattleState,
): readonly SpellCreatedDarknessEffect[] {
  return [...state.combatants.values()].flatMap(({ activeEffects }) =>
    activeEffects.filter(
      (effect): effect is SpellCreatedDarknessEffect =>
        effect.kind === "magicalDarknessPointOrigin",
    ),
  );
}

/** Whether sunlight that dispels Darkness up to this level dispels this one. */
function spellCreatedDarknessIsDispelledAt(
  state: BattleState,
  effect: SpellCreatedDarknessEffect,
  maxSpellLevel: BattleSpellEffectLevel,
): boolean {
  const cast = retainedCast(state, effect);
  return (
    cast?.procedure === "magicalDarknessPointOrigin" &&
    spellInvocationEffectiveSpellLevel(cast) <= maxSpellLevel
  );
}

/** The standing Darkness that sunlight dispelling up to this level can reach. */
export function spellCreatedDarknessDispelledUpTo(
  state: BattleState,
  maxSpellLevel: BattleSpellEffectLevel,
): readonly SpellCreatedDarknessEffect[] {
  return spellCreatedDarknessEffects(state).filter((effect) =>
    spellCreatedDarknessIsDispelledAt(state, effect, maxSpellLevel),
  );
}

/** The highest level of Darkness this light dispels, if it is such sunlight. */
function sunlightDispelledDarknessMaxSpellLevel(
  state: BattleState,
  emitter: BattleStoredLightEmitter,
): BattleSpellEffectLevel | undefined {
  if (!isTrackedOngoingSpellLightEmitter(emitter)) return undefined;
  const cast = retainedCast(state, emitter);
  if (cast?.procedure !== "sunlightEmission") return undefined;
  const suppressed = magicSuppressionOngoingSpellEffectKeys(state).has(
    ongoingSpellEffectRefKey(ongoingSpellEffectRefForEmitter(emitter)),
  );
  return suppressed
    ? undefined
    : cast.dispelledSpellCreatedDarknessMaxSpellLevel;
}

type ObscuringCast = Extract<
  BattleExecutableSpellInvocation,
  { readonly procedure: "magicalDarknessPointOrigin" }
>;

/** Whether this light is sunlight that dispels a Darkness cast into it. */
export function sunlightDispelsCastDarkness(
  state: BattleState,
  light: BattleTrackedOngoingSpellLightEmitter,
  cast: ObscuringCast,
): boolean {
  const maxSpellLevel = sunlightDispelledDarknessMaxSpellLevel(state, light);
  return (
    maxSpellLevel !== undefined &&
    spellInvocationEffectiveSpellLevel(cast) <= maxSpellLevel
  );
}

/** Whether the Darkness being cast and a light it overlaps dispel one or both. */
export function castDarknessAndLightAffectEachOther(
  state: BattleState,
  light: BattleTrackedOngoingSpellLightEmitter,
  cast: ObscuringCast,
): boolean {
  return (
    light.sourceSpellLevel <= cast.dispelledSpellCreatedLightMaxSpellLevel ||
    sunlightDispelsCastDarkness(state, light, cast)
  );
}

/** Magical Darkness that ends once the sunlight of a spell reaches it. */
export function sunlightEndsSpellCreatedDarkness(
  state: BattleState,
  effect: BattleActiveEffect,
): effect is SpellCreatedDarknessEffect {
  return (
    effect.kind === "magicalDarknessPointOrigin" &&
    state.lightEmitters.some((emitter) => {
      const maxSpellLevel = sunlightDispelledDarknessMaxSpellLevel(
        state,
        emitter,
      );
      return (
        maxSpellLevel !== undefined &&
        spellCreatedDarknessIsDispelledAt(state, effect, maxSpellLevel)
      );
    })
  );
}

/**
 * A persistent area that ends when something the table reports reaches it: a
 * strong wind, or for magical Darkness the sunlight of a spell.
 */
export type EnvironmentEndedPersistentAreaEffect =
  | Extract<
      BattleActiveEffect,
      { readonly kind: "persistentAreaTrait" | "persistentAreaSaveComposite" }
    >
  | SpellCreatedDarknessEffect;

/**
 * The state once a persistent area's spell has ended. An area a glyph released
 * lasts without its caster's Concentration, which may be on another spell.
 */
export function stateAfterPersistentAreaSpellEnds(
  state: BattleState,
  effect: EnvironmentEndedPersistentAreaEffect,
): BattleState {
  if (effect.expiresAt.kind === "concentration") {
    return breakBattleConcentration(state, effect.sourceCombatantId);
  }
  return {
    ...state,
    combatants: new Map(
      [...state.combatants].map(([combatantId, combatant]) => [
        combatantId,
        {
          ...combatant,
          activeEffects: combatant.activeEffects.filter(
            ({ effectRef }) => effectRef !== effect.effectRef,
          ),
        },
      ]),
    ),
  };
}
