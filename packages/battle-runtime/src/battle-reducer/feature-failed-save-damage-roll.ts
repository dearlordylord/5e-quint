// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.feature-failed-save-damage-roll
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.FAILED_SAVE_DAMAGE_ROLL
import { characterAbilityScores } from "../character-creature-execution-facts.ts";
import { rolledDiceTotal } from "@dnd/shared-algebras/runtime-dice-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import type { DamageType } from "@dnd/shared/types";
import type { DiceExpr } from "@dnd/surface/surface/types";
import type {
  BattleFill,
  BattleHoleId,
  BattleUnitFeatureDecisionHole,
  BattleUnitFeatureRollHole,
  CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import { validateRolledDiceFillForDiceExpr } from "../battle-state-execution.ts";
import { characterUnitProcedureBindings } from "../character-execution-queries.ts";
import type { BattleProcedureExecutionRef } from "../identity.ts";
import { scoreModifier } from "./domain-helpers.ts";
import type { FeatureFailedSaveDamageRoll } from "./procedure-execution-codecs.ts";

/**
 * The damage roll the actor may make when using the feature behind this
 * procedure, from an augment it has earned (Sear Undead on Turn Undead).
 */
export function featureFailedSaveDamageRollForFeature(
  actor: CharacterBattleCreatureState,
  featureRef: BattleProcedureExecutionRef,
): FeatureFailedSaveDamageRoll | undefined {
  for (const { procedure } of characterUnitProcedureBindings(
    actor.origin.execution,
  )) {
    if (procedure.kind !== "unitSupportProfile") continue;
    const { execution } = procedure;
    if (
      typeof execution === "object" &&
      execution.kind === "featureFailedSaveDamageRoll" &&
      execution.featureRef === featureRef
    ) {
      return execution.roll;
    }
  }
  return undefined;
}

/** The roll's dice: the ability modifier's worth, but never fewer than the minimum. */
export function featureFailedSaveDamageRollDice(
  actor: CharacterBattleCreatureState,
  roll: FeatureFailedSaveDamageRoll,
): DiceExpr {
  const { ability, minimum } = roll.dice.count;
  return {
    dice: Math.max(
      minimum,
      scoreModifier(characterAbilityScores(actor.origin)[ability]),
    ),
    dieSize: roll.dice.dieSize,
  };
}

function featureFailedSaveDamageRollProtocolId(
  featureRef: BattleProcedureExecutionRef,
  hole: "decision" | "roll",
): string {
  return `battle:unit-feature:${featureRef}:failed-save-damage-${hole}`;
}

export function featureFailedSaveDamageRollDecisionHoleId(
  featureRef: BattleProcedureExecutionRef,
): BattleHoleId {
  return holeId(featureFailedSaveDamageRollProtocolId(featureRef, "decision"));
}

export function featureFailedSaveDamageRollHoleId(
  featureRef: BattleProcedureExecutionRef,
): BattleHoleId {
  return holeId(featureFailedSaveDamageRollProtocolId(featureRef, "roll"));
}

/** Whether to make the roll with this use of the feature. */
export function featureFailedSaveDamageRollDecisionHole(
  featureRef: BattleProcedureExecutionRef,
  roll: FeatureFailedSaveDamageRoll,
): BattleUnitFeatureDecisionHole {
  return {
    kind: "unitFeatureDecision",
    holeId: featureFailedSaveDamageRollDecisionHoleId(featureRef),
    holeInstanceKey: holeInstanceKey(
      featureFailedSaveDamageRollProtocolId(featureRef, "decision"),
    ),
    label: `Roll ${roll.damageType} damage for creatures that fail the save`,
    choices: ["use", "decline"],
  };
}

export function featureFailedSaveDamageRollHole(
  featureRef: BattleProcedureExecutionRef,
  roll: FeatureFailedSaveDamageRoll,
  dice: DiceExpr,
): BattleUnitFeatureRollHole {
  return {
    kind: "rolledDice",
    holeId: featureFailedSaveDamageRollHoleId(featureRef),
    holeInstanceKey: holeInstanceKey(
      featureFailedSaveDamageRollProtocolId(featureRef, "roll"),
    ),
    label: `Failed-save ${roll.damageType} damage (${dice.dice}d${dice.dieSize})`,
  };
}

type FeatureFailedSaveDamageRollDecisionFill = Extract<
  BattleFill,
  { readonly kind: "unitFeatureDecision" }
>;
type FeatureFailedSaveDamageRollRollFill = Extract<
  BattleFill,
  { readonly kind: "rolledDice" }
>;

/** The decision and roll fills that answer this feature's holes. */
export type FeatureFailedSaveDamageRollFills = {
  readonly decision: FeatureFailedSaveDamageRollDecisionFill | undefined;
  readonly roll: FeatureFailedSaveDamageRollRollFill | undefined;
};

/** No decision or roll yet, as when the feature is first offered. */
export const NO_FEATURE_FAILED_SAVE_DAMAGE_ROLL_FILLS: FeatureFailedSaveDamageRollFills =
  { decision: undefined, roll: undefined };

/**
 * Splits this feature's decision and roll fills from the others, which the
 * feature's own fill parser reads.
 */
export function splitFeatureFailedSaveDamageRollFills(
  fills: readonly BattleFill[],
  featureRef: BattleProcedureExecutionRef,
): {
  readonly own: FeatureFailedSaveDamageRollFills;
  readonly rest: readonly BattleFill[];
} {
  const decisionHoleId = featureFailedSaveDamageRollDecisionHoleId(featureRef);
  const rollHoleId = featureFailedSaveDamageRollHoleId(featureRef);
  const own: FeatureFailedSaveDamageRollFills = {
    decision: fills.find(
      (fill): fill is FeatureFailedSaveDamageRollDecisionFill =>
        fill.kind === "unitFeatureDecision" && fill.holeId === decisionHoleId,
    ),
    roll: fills.find(
      (fill): fill is FeatureFailedSaveDamageRollRollFill =>
        fill.kind === "rolledDice" && fill.holeId === rollHoleId,
    ),
  };
  // A repeated fill stays with the rest, where the feature's parser rejects it.
  return {
    own,
    rest: fills.filter((fill) => fill !== own.decision && fill !== own.roll),
  };
}

/** The decision Hole still open for the actor's use of this feature, if any. */
export function featureFailedSaveDamageRollOpenDecisionHoles(
  actor: CharacterBattleCreatureState,
  featureRef: BattleProcedureExecutionRef,
  fills: FeatureFailedSaveDamageRollFills,
): readonly BattleUnitFeatureDecisionHole[] {
  const roll = featureFailedSaveDamageRollForFeature(actor, featureRef);
  return roll === undefined || fills.decision !== undefined
    ? []
    : [featureFailedSaveDamageRollDecisionHole(featureRef, roll)];
}

/** The damage a use of the feature deals to each creature that fails its save. */
export type FeatureFailedSaveDamage = {
  readonly total: number;
  readonly damageType: DamageType;
  readonly rollHoleId: BattleHoleId;
};

/** What the actor's fills settle about this use's failed-save damage. */
export type FeatureFailedSaveDamagePlan =
  | {
      readonly tag: "settled";
      readonly damage: FeatureFailedSaveDamage | undefined;
    }
  | {
      readonly tag: "needsHole";
      readonly hole: BattleUnitFeatureDecisionHole | BattleUnitFeatureRollHole;
    }
  | { readonly tag: "invalid"; readonly message: string };

/**
 * Settles the failed-save damage for this use of the feature: none without
 * the augment or after a decline, otherwise the rolled total once the roll is
 * in. When no creature failed, the roll can hit no one, so it isn't asked for.
 */
export function featureFailedSaveDamagePlan(
  actor: CharacterBattleCreatureState,
  featureRef: BattleProcedureExecutionRef,
  fills: FeatureFailedSaveDamageRollFills,
  anyCreatureFailed: boolean,
): FeatureFailedSaveDamagePlan {
  const roll = featureFailedSaveDamageRollForFeature(actor, featureRef);
  if (roll !== undefined) {
    return featureFailedSaveDamagePlanForRoll(
      actor,
      featureRef,
      roll,
      fills,
      anyCreatureFailed,
    );
  }
  return fills.decision === undefined && fills.roll === undefined
    ? { tag: "settled", damage: undefined }
    : {
        tag: "invalid",
        message:
          "A failed-save damage roll requires a feature augment that grants it.",
      };
}

function featureFailedSaveDamagePlanForRoll(
  actor: CharacterBattleCreatureState,
  featureRef: BattleProcedureExecutionRef,
  roll: FeatureFailedSaveDamageRoll,
  fills: FeatureFailedSaveDamageRollFills,
  anyCreatureFailed: boolean,
): FeatureFailedSaveDamagePlan {
  if (fills.decision === undefined) {
    return {
      tag: "needsHole",
      hole: featureFailedSaveDamageRollDecisionHole(featureRef, roll),
    };
  }
  if (fills.decision.value !== "use") {
    return fills.decision.value === "decline" && fills.roll === undefined
      ? { tag: "settled", damage: undefined }
      : {
          tag: "invalid",
          message:
            "A declined failed-save damage roll takes no roll, and the decision is use or decline.",
        };
  }
  const dice = featureFailedSaveDamageRollDice(actor, roll);
  if (fills.roll === undefined) {
    return anyCreatureFailed
      ? {
          tag: "needsHole",
          hole: featureFailedSaveDamageRollHole(featureRef, roll, dice),
        }
      : { tag: "settled", damage: undefined };
  }
  const issue = validateRolledDiceFillForDiceExpr(fills.roll, dice);
  return issue === null
    ? {
        tag: "settled",
        damage: {
          total: rolledDiceTotal(fills.roll.value),
          damageType: roll.damageType,
          rollHoleId: fills.roll.holeId,
        },
      }
    : { tag: "invalid", message: issue };
}
