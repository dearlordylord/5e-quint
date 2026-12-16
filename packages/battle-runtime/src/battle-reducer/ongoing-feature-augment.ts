// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.ONGOING_CONDITION_IMMUNITY BATTLE.FEATURE.METAMAGIC_OPTIONS_PER_SPELL
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.ongoing-feature-condition-immunity unit-feature.ongoing-feature-metamagic-options-per-spell
import type { Condition } from "@dnd/shared/types";
import { characterUnitProcedureBindings } from "../character-execution-queries.ts";
import type {
  BattleCreatureState,
  BattleState,
  OngoingFeatureSourceKey,
} from "../battle-state-execution.ts";
import { activeOngoingFeatureOccurrencesForCombatant } from "./creature-state-queries.ts";
import type { UnitSupportProcedureExecution } from "../character-execution-vocabulary.ts";
import type { OngoingFeatureAugmentAddition } from "./procedure-execution-codecs.ts";

type OngoingFeatureAugmentExecution = Extract<
  UnitSupportProcedureExecution,
  { readonly kind: "ongoingFeatureAugment" }
>;

type OngoingFeatureAugmentApplication = {
  readonly ongoingFeatureRef: OngoingFeatureAugmentExecution["ongoingFeatureRef"];
  readonly addition: OngoingFeatureAugmentAddition;
};

// Each addition of every Ongoing Feature augment the creature has earned,
// with the Ongoing Feature it augments.
function ongoingFeatureAugmentApplications(
  creature: BattleCreatureState,
): readonly OngoingFeatureAugmentApplication[] {
  if (creature.origin.kind !== "character") return [];
  return characterUnitProcedureBindings(creature.origin.execution).flatMap(
    ({ procedure }) => {
      if (procedure.kind !== "unitSupportProfile") return [];
      const { execution } = procedure;
      return typeof execution === "object" &&
        execution.kind === "ongoingFeatureAugment"
        ? execution.additions.map((addition) => ({
            ongoingFeatureRef: execution.ongoingFeatureRef,
            addition,
          }))
        : [];
    },
  );
}

// The additions of the augments whose Ongoing Feature is active on the
// creature now.
function activeOngoingFeatureAugmentAdditions(
  state: BattleState,
  creature: BattleCreatureState,
): readonly OngoingFeatureAugmentAddition[] {
  const applications = ongoingFeatureAugmentApplications(creature);
  if (applications.length === 0) return [];
  const active = activeOngoingFeatureOccurrencesForCombatant(state, creature);
  return applications.flatMap(({ ongoingFeatureRef, addition }) =>
    active.has(ongoingFeatureRef) ? [addition] : [],
  );
}

export function conditionApplicationPreventedByOngoingFeatureImmunity(
  state: BattleState,
  target: BattleCreatureState,
  condition: Condition,
): boolean {
  return activeOngoingFeatureAugmentAdditions(state, target).some(
    (addition) =>
      addition.kind === "conditionImmunityWhileActive" &&
      addition.conditions.includes(condition),
  );
}

export function conditionsEndedOnOngoingFeatureEntry(
  actor: BattleCreatureState,
  occurrenceKey: OngoingFeatureSourceKey,
): readonly Condition[] {
  return ongoingFeatureAugmentApplications(actor).flatMap(
    ({ ongoingFeatureRef, addition }) =>
      ongoingFeatureRef === occurrenceKey &&
      addition.kind === "conditionsEndOnActivation"
        ? addition.conditions
        : [],
  );
}

/**
 * How many Metamagic options can apply to one spell the creature casts now:
 * one, unless an active augment raises it (Sorcery Incarnate).
 */
export function metamagicOptionsPerSpell(
  state: BattleState,
  caster: BattleCreatureState | undefined,
): number {
  if (caster === undefined) return 1;
  return activeOngoingFeatureAugmentAdditions(state, caster).reduce(
    (limit, addition) =>
      addition.kind === "metamagicOptionsPerSpellWhileActive"
        ? Math.max(limit, addition.count)
        : limit,
    1,
  );
}
