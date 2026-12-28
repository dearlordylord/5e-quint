import type { BattleState } from "../battle-state-execution.ts";
import { battleSpellEffectOccurrenceId } from "../identity.ts";

/** The next free occurrence id among the spell light emitters of one prefix. */
export function nextSpellLightEffectOccurrenceId(
  state: BattleState,
  prefix: string,
) {
  const nextOrdinal =
    Math.max(
      0,
      ...state.lightEmitters.flatMap((emitter) => {
        if (
          emitter.kind !== "spellLightEmitter" ||
          !("sourceEffectId" in emitter) ||
          !emitter.sourceEffectId.startsWith(prefix)
        ) {
          return [];
        }
        const ordinal = Number(emitter.sourceEffectId.slice(prefix.length));
        return Number.isInteger(ordinal) && ordinal > 0 ? [ordinal] : [];
      }),
    ) + 1;
  return battleSpellEffectOccurrenceId(`${prefix}${nextOrdinal}`);
}
