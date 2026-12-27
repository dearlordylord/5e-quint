import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import {
  allocateBattleEffectOccurrenceForCreature,
  type BattleSourcedEffectOccurrenceTemplate,
} from "../effect-execution-ref.ts";

type SpellConcentrationDurationEffectTemplate = Extract<
  BattleSourcedEffectOccurrenceTemplate,
  { readonly kind: "spellConcentrationDuration" }
>;

/** Allocate the cast's owner clock once, keeping its occurrence across later ticks. */
export function withSpellConcentrationDurationEffect(input: {
  readonly state: BattleState;
  readonly actor: BattleCreatureState;
  readonly actorId: CombatantId;
  readonly effect: SpellConcentrationDurationEffectTemplate;
  readonly replaceExistingSameSpellDuration: boolean;
}) {
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: input.actor,
    effect: input.effect,
  });
  const owner = {
    ...allocation.owner,
    activeEffects: [
      ...(input.replaceExistingSameSpellDuration
        ? allocation.owner.activeEffects.filter(
            (candidate) =>
              candidate.kind !== "spellConcentrationDuration" ||
              candidate.sourceProcedureRef !==
                input.effect.sourceProcedureRef ||
              candidate.sourceCombatantId !== input.effect.sourceCombatantId,
          )
        : allocation.owner.activeEffects),
      allocation.effect,
    ],
  };
  return {
    state: {
      ...input.state,
      combatants: new Map(input.state.combatants).set(input.actorId, owner),
    },
    effect: allocation.effect,
  };
}
