// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-sunlight-emission spell.invocation-magical-darkness-point-origin
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SUNLIGHT_EMISSION_LIFECYCLE BATTLE.SPELL.MAGICAL_DARKNESS_POINT_ORIGIN_LIFECYCLE
//
// What the area question of Daylight or Darkness asks the table about: the
// standing magical Darkness or spell-created light that the new area can
// overlap with an effect.
import type { BattleState } from "../battle-state-execution.ts";
import { nonEmptyArrayProperty } from "../optional-property.ts";
import { isTrackedOngoingSpellLightEmitter } from "./magic-suppression-ongoing-effect.ts";
import { spellAreaChoiceHole } from "./spells-holes-fills.ts";
import {
  castDarknessAndLightAffectEachOther,
  spellCreatedDarknessDispelledUpTo,
} from "./sunlight-and-darkness.ts";

type AreaChoiceSpellInvocation = Parameters<typeof spellAreaChoiceHole>[0];

/** The area question of a cast, with the standing areas it asks about. */
export function spellAreaChoiceHoleWithOverlaps(
  state: BattleState,
  invocation: AreaChoiceSpellInvocation,
) {
  const hole = spellAreaChoiceHole(invocation);
  if (invocation.procedure === "sunlightEmission") {
    return {
      ...hole,
      ...nonEmptyArrayProperty(
        "spellCreatedDarknessOverlapChoices",
        spellCreatedDarknessDispelledUpTo(
          state,
          invocation.dispelledSpellCreatedDarknessMaxSpellLevel,
        ).map(({ effectRef, areaId }) => ({ effectRef, areaId })),
      ),
    };
  }
  if (invocation.procedure === "magicalDarknessPointOrigin") {
    return {
      ...hole,
      ...nonEmptyArrayProperty(
        "spellCreatedLightOverlapChoices",
        state.lightEmitters
          .filter(isTrackedOngoingSpellLightEmitter)
          .filter((light) =>
            castDarknessAndLightAffectEachOther(state, light, invocation),
          )
          .map(({ effectRef, attachment }) => ({ effectRef, attachment })),
      ),
    };
  }
  return hole;
}
