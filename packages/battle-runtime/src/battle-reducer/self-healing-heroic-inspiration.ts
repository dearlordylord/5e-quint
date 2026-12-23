import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  validateRolledDiceFillForDiceExpr,
  type BattleResolutionResult,
  type BattleRolledDiceFill,
  type BattleUnitFeatureDecisionHole,
  type BattleUnitFeatureRollHole,
  type CharacterBattleCreatureState,
  type UnitFeatureBattleResolutionInput,
} from "../battle-state-execution.ts";
import { healingIsMaximized } from "./healing-dice.ts";
import { combatantHasHeroicInspiration } from "./heroic-inspiration-reroll.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import type { MechanicalUnitFeature } from "./unit-feature-discovery.ts";

const SELF_HEALING_SINGLE_D10 = { dice: 1, dieSize: 10 } as const;

type SelfHealingRollResolution =
  | {
      readonly tag: "ok";
      readonly roll: BattleRolledDiceFill;
      readonly spendsHeroicInspiration: boolean;
      readonly remainingFills: UnitFeatureBattleResolutionInput["fills"];
    }
  | {
      readonly tag: "result";
      readonly result: BattleResolutionResult;
    };

export function resolveSelfHealingRoll(
  input: UnitFeatureBattleResolutionInput,
  actor: CharacterBattleCreatureState,
  feature: MechanicalUnitFeature<"selfBonusActionHealing">,
  roll: BattleRolledDiceFill,
): SelfHealingRollResolution {
  if (
    feature.abilityHealing === undefined &&
    feature.dice === SELF_HEALING_SINGLE_D10.dice &&
    feature.dieSize === SELF_HEALING_SINGLE_D10.dieSize &&
    // A reroll can't change healing that is already the most the die can give.
    !healingIsMaximized(actor) &&
    combatantHasHeroicInspiration(actor)
  ) {
    return resolveSelfHealingHeroicInspiration(input, roll);
  }
  return {
    tag: "ok",
    roll,
    spendsHeroicInspiration: false,
    remainingFills: input.fills.filter((fill) => fill.holeId !== roll.holeId),
  };
}

/**
 * The Heroic Inspiration addresses name the only die in the existing
 * self-healing roll. Tactical Shift replays the accepted answers before settlement.
 */
function resolveSelfHealingHeroicInspiration(
  input: UnitFeatureBattleResolutionInput,
  roll: BattleRolledDiceFill,
): SelfHealingRollResolution {
  const [original, decision, ...laterFills] = input.fills;
  const address = `${roll.holeId}:heroic-inspiration`;
  if (original !== roll) {
    return invalidReroll(input, "Resolve the original self-healing die first.");
  }
  if (decision === undefined) {
    return {
      tag: "result",
      result: needsHolesResult(input.state, input.subject, [
        selfHealingRerollDecisionHole(address),
      ]),
    };
  }
  if (
    decision.holeId !== holeId(address) ||
    decision.kind !== "unitFeatureDecision"
  ) {
    return invalidReroll(
      input,
      "Resolve the self-healing Heroic Inspiration decision before following effects.",
    );
  }
  if (decision.value === "decline") {
    return {
      tag: "ok",
      roll,
      spendsHeroicInspiration: false,
      remainingFills: laterFills,
    };
  }
  if (decision.value !== "use") {
    return invalidReroll(input, "Invalid Heroic Inspiration decision.");
  }
  return resolveSelfHealingReplacement(
    input,
    `${address}:replacement`,
    laterFills,
  );
}

function resolveSelfHealingReplacement(
  input: UnitFeatureBattleResolutionInput,
  address: string,
  fills: UnitFeatureBattleResolutionInput["fills"],
): SelfHealingRollResolution {
  const [replacement, ...remainingFills] = fills;
  if (replacement === undefined) {
    const hole: BattleUnitFeatureRollHole = {
      kind: "rolledDice",
      holeId: holeId(address),
      holeInstanceKey: holeInstanceKey(address),
      label: "Roll the replacement self-healing die (1d10)",
    };
    return {
      tag: "result",
      result: needsHolesResult(input.state, input.subject, [hole]),
    };
  }
  if (
    replacement.kind !== "rolledDice" ||
    replacement.holeId !== holeId(address) ||
    replacement.weaponDamageDiceRollChoice !== undefined
  ) {
    return invalidReroll(input, "Invalid self-healing replacement die.");
  }
  const issue = validateRolledDiceFillForDiceExpr(
    replacement,
    SELF_HEALING_SINGLE_D10,
  );
  return issue === null
    ? {
        tag: "ok",
        roll: replacement,
        spendsHeroicInspiration: true,
        remainingFills,
      }
    : invalidReroll(input, issue);
}

function selfHealingRerollDecisionHole(
  address: string,
): BattleUnitFeatureDecisionHole {
  return {
    kind: "unitFeatureDecision",
    holeId: holeId(address),
    holeInstanceKey: holeInstanceKey(address),
    label: "Reroll the self-healing die with Heroic Inspiration",
    choices: ["use", "decline"],
  };
}

function invalidReroll(
  input: UnitFeatureBattleResolutionInput,
  message: string,
): SelfHealingRollResolution {
  return {
    tag: "result",
    result: invalidResult(input.state, "invalidFill", message),
  };
}
