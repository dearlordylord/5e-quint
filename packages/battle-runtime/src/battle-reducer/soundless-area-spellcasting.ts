// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-soundless-area
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SOUNDLESS_AREA
//
// What a soundless area leaves its creatures able to cast: a spell without a
// Verbal component, or one whose Verbal component Subtle Spell takes away.
// RAW: .references/srd-5.2.1/spells.md, "Silence" ("Casting a spell that
// includes a Verbal component is impossible there."); classes.md, Sorcerer,
// "Subtle Spell" ("you can spend 1 Sorcery Point to cast it without any Verbal,
// Somatic, or Material components").
import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type { RuntimeSpellProcedureExecution } from "../character-execution.ts";
import type { SpellMetamagicSelection } from "../battle-subjects.ts";
import { combatantInsideSoundlessArea } from "./soundless-area.ts";
import { spellCastTakesComponent } from "./effective-spell-components.ts";
import {
  discoverSubtleSpellMetamagicSelections,
  spellInvocationHasMagicActionCastingTime,
} from "./metamagic.ts";
import type { SpellMetamagicApplicationFact } from "./metamagic-support.ts";
import { activeOngoingFeaturesPreventSpellInvocation } from "./spells-invocation-guards.ts";

/** Why a cast that a soundless area prevents is refused. */
export const SOUNDLESS_AREA_CAST_MESSAGE =
  "A creature entirely inside a soundless area can't cast a spell with a Verbal component.";

type SoundlessAreaCast = {
  readonly state: BattleState;
  readonly actor: BattleCreatureState;
  readonly invocation: RuntimeSpellProcedureExecution;
};

/** Whether a soundless area prevents the cast as it is made. */
export function soundlessAreaPreventsCast(
  input: SoundlessAreaCast & {
    readonly metamagicApplications?: readonly SpellMetamagicApplicationFact[];
  },
): boolean {
  return (
    spellCastTakesComponent({
      component: "verbal",
      invocation: input.invocation,
      metamagicApplications: input.metamagicApplications,
    }) && combatantInsideSoundlessArea(input.state, input.actor.combatantId)
  );
}

/**
 * Why the cast is refused now, naming it by its label, or undefined when an
 * active feature and a soundless area both let it be made.
 */
export function preventedCastReason(
  label: string,
  cast: Parameters<typeof soundlessAreaPreventsCast>[0],
): string | undefined {
  if (
    activeOngoingFeaturesPreventSpellInvocation(
      cast.state,
      cast.actor,
      cast.invocation,
    )
  ) {
    return `${label} is unavailable while an active ongoing feature prevents spellcasting.`;
  }
  return soundlessAreaPreventsCast(cast)
    ? SOUNDLESS_AREA_CAST_MESSAGE
    : undefined;
}

/** The Subtle Spell selection that would take the cast's components away. */
export function subtleCastSelections({
  actor,
  invocation,
}: Omit<SoundlessAreaCast, "state">): readonly (readonly [
  SpellMetamagicSelection,
])[] {
  return spellInvocationHasMagicActionCastingTime(invocation)
    ? discoverSubtleSpellMetamagicSelections({
        actor,
        invocation,
        subject: { tag: "actionSpell", mode: { tag: "cast" } },
      })
    : [];
}

/**
 * Whether the actor can't cast the spell at all now: an active feature keeps it
 * from casting, or it stands in a soundless area that no Subtle Spell gets
 * the spell's Verbal component around.
 */
export function spellInvocationIsPrevented(
  state: BattleState,
  actor: BattleCreatureState,
  invocation: RuntimeSpellProcedureExecution,
): boolean {
  return (
    activeOngoingFeaturesPreventSpellInvocation(state, actor, invocation) ||
    (soundlessAreaPreventsCast({ state, actor, invocation }) &&
      subtleCastSelections({ actor, invocation }).length === 0)
  );
}
