// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.GRADED_SAVING_THROW_ON_HIT
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SAVING_THROW_ON_HIT
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.WOUND_ON_HIT
// The saving throw a stat block attack's hit calls for from its target.
import type { Condition, ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type {
  StatBlockAttackSavingThrowRider,
  SupportedAttackActionOption,
} from "../battle-action-options.ts";
import type {
  BattleAttackOutcomePoint,
  BattleCreatureState,
  BattleStatBlockAttackHitSavingThrowOutcomeHole,
  TriggeredUseFills,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { optionalProperty } from "../optional-property.ts";
import { breakConcentrationIfCombatantIsIncapacitated } from "./damage-apply.ts";
import { battleCreatureType } from "./domain-helpers.ts";
import { hitSavingThrowEntry } from "./hit-saving-throw.ts";
import { AGAINST_NONMAGICAL_EFFECT } from "./saving-throw-modifier-collector.ts";
import { battleWithStatBlockAttackSavingThrowFailure } from "./stat-block-timed-condition.ts";
import type { TriggeredUseBodyEntry } from "./triggered-use-stage.ts";
import { battleWithStatBlockAttackWound, creatureHasWound } from "./wounds.ts";

/** How a hit's order names the saving throw its attack calls for. */
export const STAT_BLOCK_ATTACK_HIT_SAVE_LABEL =
  "Saving throw against the attack's hit";

type StatBlockAttackHit = {
  readonly attack: SupportedAttackActionOption;
  readonly attackerId: CombatantId;
  readonly target: BattleCreatureState;
  readonly fills: TriggeredUseFills;
};

/**
 * The target's saving throw, always after the attack's damage (ASSUMPTIONS
 * A118), or none when the attack calls for none or the target isn't affected.
 */
export function statBlockAttackHitSaveEntry(
  hit: StatBlockAttackHit,
  point: BattleAttackOutcomePoint,
): TriggeredUseBodyEntry | null {
  if (hit.attack.kind !== "statBlockAttack") return null;
  const { procedureRef } = hit.attack;
  const rider = hit.attack.attack.onHit.savingThrowRider;
  if (
    rider === undefined ||
    targetIsUnaffected(hit.target, rider) ||
    targetHasWoundOfFailure(hit.target, rider)
  ) {
    return null;
  }
  const { attackerId } = hit;
  const targetId = hit.target.combatantId;
  return hitSavingThrowEntry(
    {
      useRef: procedureRef,
      label: STAT_BLOCK_ATTACK_HIT_SAVE_LABEL,
      attackerId,
      sourceId: attackerId,
      saverId: targetId,
      actsOn: [targetId],
      afterAttackDamage: true,
      fills: hit.fills,
      ability: rider.ability,
      ...optionalProperty("avoidsConditions", conditionsOfFailure(rider)),
      against: AGAINST_NONMAGICAL_EFFECT,
      dc: () => rider.dc,
      hole: (facts): BattleStatBlockAttackHitSavingThrowOutcomeHole => ({
        ...facts,
        statBlockAttackHitSave: {
          sourceProcedureRef: procedureRef,
          sourceCombatantId: attackerId,
          ...optionalProperty("elvesAreUnaffected", rider.elvesAreUnaffected),
          ...(rider.onFailureByFiveOrMore === undefined
            ? {}
            : { failureByFiveOrMoreIsWorse: true }),
        },
      }),
      saverMayBeUnaffected: rider.elvesAreUnaffected === true,
      failureByFiveOrMoreIsWorse: rider.onFailureByFiveOrMore !== undefined,
      afterFailure: (state, target, { byFiveOrMore }) => {
        const failure =
          (byFiveOrMore ? rider.onFailureByFiveOrMore : undefined) ??
          rider.onFailure;
        return failure.kind === "wound"
          ? battleWithStatBlockAttackWound(state, target, {
              attackerId,
              procedureRef,
              wound: failure,
            })
          : breakConcentrationIfCombatantIsIncapacitated(
              battleWithStatBlockAttackSavingThrowFailure({
                state,
                attackerId,
                targetId,
                procedureRef,
                rider,
                failure,
              }),
              targetId,
            );
      },
    },
    point,
  );
}

function conditionsOfFailure({
  onFailure,
  onFailureByFiveOrMore,
}: StatBlockAttackSavingThrowRider):
  | ReadonlyNonEmptyArray<Condition>
  | undefined {
  if (onFailure.kind === "wound") return undefined;
  const condition =
    onFailure.kind === "timedCondition"
      ? onFailure.timedCondition.condition
      : onFailure.condition;
  return onFailureByFiveOrMore === undefined
    ? [condition]
    : [
        condition,
        onFailureByFiveOrMore.condition,
        onFailureByFiveOrMore.conditionUntilDamage,
      ];
}

function targetIsUnaffected(
  target: BattleCreatureState,
  rider: StatBlockAttackSavingThrowRider,
): boolean {
  const creatureType = battleCreatureType(target);
  return (
    rider.unaffectedCreatureTypes?.some((type) => type === creatureType) ??
    false
  );
}

/** "If the target [...] doesn't already have an infernal wound". */
function targetHasWoundOfFailure(
  target: BattleCreatureState,
  { onFailure }: StatBlockAttackSavingThrowRider,
): boolean {
  return (
    onFailure.kind === "wound" && creatureHasWound(target, onFailure.woundKind)
  );
}
