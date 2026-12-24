// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.magic-action-restore-or-save-damage
import * as Result from "effect/Result";
import {
  canSpendAction,
  spendActivationResource,
} from "@dnd/shared-algebras/action-economy-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { rolledDiceTotal } from "@dnd/shared-algebras/runtime-dice-algebra";
import {
  damageAmount as toDamageAmount,
  type DamageType,
  type DifficultyClass,
} from "@dnd/shared/types";
import {
  resourceHasUsesRemaining,
  spendCharacterResourceUse,
} from "../character-battle-resource-execution.ts";
import { characterAbilityScores } from "../character-creature-execution-facts.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import {
  RESTORE_OR_SAVE_DAMAGE_EFFECT_CHOICES,
  type RestoreOrSaveDamageEffect,
} from "../unit-feature-execution-constants.ts";
import {
  validateRolledDiceFillForDiceExpr,
  type BattleActDiscoveryCandidate,
  type BattleChosenTargetFactRequest,
  type BattleCreatureState,
  type BattleFill,
  type BattleOrdinaryHole,
  type BattleResolutionResult,
  type BattleState,
  type BattleTargetChoiceHole,
  type BattleTargetSpatialFact,
  type BattleUnitFeatureDecisionHole,
  type BattleUnitFeatureRollHole,
  type BattleUnitFeatureSavingThrowOutcomeHole,
  type CharacterBattleCreatureState,
  type UnitFeatureBattleResolutionInput,
} from "../battle-state-execution.ts";
import { combatantsOnBattlefield } from "./away-from-battlefield.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { applyHpHealing } from "./damage-apply.ts";
import { scoreModifier } from "./domain-helpers.ts";
import { featureTargetEvidenceIssue } from "./feature-target-evidence.ts";
import { healingDiceTotal } from "./healing-dice.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-action-interdiction.ts";
import {
  OTHER_MAGICAL_EFFECT_SOURCE,
  magicalEffectTargetsInterdictionMessage,
} from "./magic-suppression-magical-effect-interdiction.ts";
import {
  belongsToMarkedSecondaryDamage,
  settleAttributedCreatureDamage,
} from "./marked-secondary-damage.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import { invalidResult } from "./result-helpers.ts";
import {
  stateWithUnitFeatureSavingThrowRelationships,
  unitFeatureSingleTargetSavingThrowProjection,
} from "./unit-feature-saving-throw.ts";
import { savingThrowOutcomeFillThatStands } from "./d20-test-rolls-that-stand.ts";
import { spellSaveDcForCaster } from "./spell-save-dc.ts";
import type { MechanicalUnitFeature } from "./unit-feature-discovery.ts";
import {
  damageLifecycleAnswers,
  fillsAnswerDistinctHoles,
  fillsOfKind,
} from "./damage-lifecycle-answers.ts";
import {
  applyAvailableSourceDamageRollPenalty,
  applyAvailableSpellDamageReduction,
  damageTakenByTarget,
  sourceDamageRollPenaltyRollForDamageRoll,
  spellDamageReductionRollForTarget,
  type DamageTaken,
} from "./damage-helpers.ts";
import { damageTakenReactionRequestsField } from "./damage-taken-reaction-requests.ts";
import { openAfterDamageSequenceInterruptWindow } from "./interrupt-execution.ts";
import {
  normalizeBattleGrapples,
  zeroHpLifecycleIsTerminal,
} from "./creature-state-leaves.ts";
import { reactionSpellTargetFactsForAfterDamage } from "./reaction-triggered-spells.ts";
import { damageAfterHalfDamageSave } from "./save-damage-result.ts";
import {
  creatureChoiceSight,
  targetSightRequest,
} from "./visible-creature-choice.ts";

type RestoreOrSaveDamageFeature =
  MechanicalUnitFeature<"magicActionRestoreOrSaveDamage">;
type DecisionFill = Extract<
  BattleFill,
  { readonly kind: "unitFeatureDecision" }
>;
type TargetFill = Extract<BattleFill, { readonly kind: "targetChoice" }>;
type RollFill = Extract<BattleFill, { readonly kind: "rolledDice" }>;
type SaveFill = Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>;
type RestoreOrSaveDamageFills = {
  readonly effect: DecisionFill | undefined;
  readonly target: TargetFill | undefined;
  readonly roll: RollFill | undefined;
  readonly save: SaveFill | undefined;
  /** The answers to what the damage asks: Concentration, Reactions and more. */
  readonly rest: readonly BattleFill[];
};
type Invalid = { readonly tag: "invalid"; readonly message: string };

const DAMAGE_TYPE_OF_EFFECT = {
  necroticDamage: "necrotic",
  radiantDamage: "radiant",
} as const satisfies Record<
  Exclude<RestoreOrSaveDamageEffect, "restoreHitPoints">,
  DamageType
>;

function protocolId(
  procedureRef: BattleProcedureExecutionRef,
  hole: "effect" | "target" | "roll" | "saving-throw",
): string {
  return `battle:unit-feature:${procedureRef}:restore-or-save-damage:${hole}`;
}

function restoreOrSaveDamageHoleIds(procedureRef: BattleProcedureExecutionRef) {
  return {
    effect: holeId(protocolId(procedureRef, "effect")),
    target: holeId(protocolId(procedureRef, "target")),
    roll: holeId(protocolId(procedureRef, "roll")),
    save: holeId(protocolId(procedureRef, "saving-throw")),
  };
}

export function magicActionRestoreOrSaveDamageActs(
  state: BattleState,
  actor: CharacterBattleCreatureState,
  battleObserverSenses: BattleObserverSenses | undefined,
): readonly BattleActDiscoveryCandidate[] {
  if (
    !canSpendAction(state.currentTurnResources, "magic") ||
    combatantInsideActiveMagicSuppressionEmanation(state, actor.combatantId)
  ) {
    return [];
  }
  return actor.origin.execution.procedureBindings.flatMap(
    ({ procedure, procedureRef }): readonly BattleActDiscoveryCandidate[] => {
      if (
        procedure.kind !== "unitFeature" ||
        procedure.execution.kind !== "magicActionRestoreOrSaveDamage"
      ) {
        return [];
      }
      const unitFeature = procedure.execution;
      const offered =
        hasUseLeft(actor, unitFeature) &&
        spellSaveDcForCaster(state, actor.combatantId, procedureRef) !== null &&
        targetChoices(state, actor.combatantId, battleObserverSenses).length >
          0;
      return offered
        ? [
            {
              subject: {
                tag: "unitFeature" as const,
                actorId: actor.combatantId,
                procedureRef,
              },
              initialHoles: [effectHole(procedureRef, unitFeature)],
            },
          ]
        : [];
    },
  );
}

function hasUseLeft(
  actor: CharacterBattleCreatureState,
  unitFeature: RestoreOrSaveDamageFeature,
): boolean {
  return actor.origin.resources.some(
    (candidate) =>
      candidate.resourcePoolRef ===
        unitFeature.restoreOrDamage.spends.resourcePoolRef &&
      resourceHasUsesRemaining(candidate),
  );
}

/** Another creature on the battlefield, alive, that the user may see. */
function targetChoices(
  state: BattleState,
  actorId: CombatantId,
  battleObserverSenses: BattleObserverSenses | undefined,
): readonly CombatantId[] {
  return combatantsOnBattlefield(state).flatMap((target) =>
    target.combatantId !== actorId &&
    !zeroHpLifecycleIsTerminal(target) &&
    creatureChoiceSight({
      state,
      observerId: actorId,
      targetId: target.combatantId,
      battleObserverSenses,
    }).tag !== "cannotSee" &&
    magicalEffectTargetsInterdictionMessage({
      state,
      source: OTHER_MAGICAL_EFFECT_SOURCE,
      targetIds: [target.combatantId],
    }) === null
      ? [target.combatantId]
      : [],
  );
}

function effectHole(
  procedureRef: BattleProcedureExecutionRef,
  unitFeature: RestoreOrSaveDamageFeature,
): BattleUnitFeatureDecisionHole {
  const [first, second] = unitFeature.restoreOrDamage.damageTypes.map(
    (type) => `${type.charAt(0).toUpperCase()}${type.slice(1)}`,
  );
  return {
    kind: "unitFeatureDecision",
    holeId: restoreOrSaveDamageHoleIds(procedureRef).effect,
    holeInstanceKey: holeInstanceKey(protocolId(procedureRef, "effect")),
    label: `Restore Hit Points, or deal ${first} or ${second} damage`,
    choices: RESTORE_OR_SAVE_DAMAGE_EFFECT_CHOICES,
  };
}

function targetHole(
  state: BattleState,
  actorId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
  unitFeature: RestoreOrSaveDamageFeature,
  battleObserverSenses: BattleObserverSenses | undefined,
  effect: RestoreOrSaveDamageEffect,
): BattleTargetChoiceHole & {
  readonly targetSpatialFactRequest: BattleChosenTargetFactRequest<"unitFeatureVisibleTargetWithinRange">;
} {
  const { rangeFeet } = unitFeature.restoreOrDamage.target;
  const choices = targetChoices(state, actorId, battleObserverSenses);
  return {
    kind: "targetChoice",
    holeId: restoreOrSaveDamageHoleIds(procedureRef).target,
    holeInstanceKey: holeInstanceKey(protocolId(procedureRef, "target")),
    label: `Another creature you can see within ${rangeFeet} feet`,
    choices,
    requiresTableSpatialFact: true,
    ...(effect === "restoreHitPoints"
      ? {}
      : damageTakenReactionRequestsField(state, {
          damageSourceId: actorId,
          damagedIds: choices,
          distanceIsAsked: false,
        })),
    targetSightRequest: targetSightRequest({
      kind: "actorSeesTarget",
      state,
      actorId,
      targetIds: choices,
      battleObserverSenses,
    }),
    targetSpatialFactRequest: {
      kind: "unitFeatureVisibleTargetWithinRange",
      actorId,
      sourceProcedureRef: procedureRef,
      rangeFeet,
    },
  };
}

function rollHole(
  procedureRef: BattleProcedureExecutionRef,
  unitFeature: RestoreOrSaveDamageFeature,
): BattleUnitFeatureRollHole {
  const { dice, dieSize } = unitFeature.restoreOrDamage.amount;
  return {
    kind: "rolledDice",
    holeId: restoreOrSaveDamageHoleIds(procedureRef).roll,
    holeInstanceKey: holeInstanceKey(protocolId(procedureRef, "roll")),
    label: `Healing or damage (${dice}d${dieSize} + Wisdom modifier)`,
  };
}

function saveHole(
  state: BattleState,
  actorId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
  unitFeature: RestoreOrSaveDamageFeature,
  spellSaveDc: DifficultyClass,
  targetId: CombatantId,
): BattleUnitFeatureSavingThrowOutcomeHole {
  const { ability } = unitFeature.restoreOrDamage.save;
  return {
    kind: "savingThrowOutcome",
    holeId: restoreOrSaveDamageHoleIds(procedureRef).save,
    holeInstanceKey: holeInstanceKey(protocolId(procedureRef, "saving-throw")),
    label: "Constitution Saving Throw against the damage",
    ...unitFeatureSingleTargetSavingThrowProjection({
      state,
      actorId,
      targetId,
      ability,
      dc: { kind: "fixed", dc: spellSaveDc },
      against: OTHER_MAGICAL_EFFECT_SOURCE,
    }),
  };
}

export function resolveMagicActionRestoreOrSaveDamageUnitFeature(
  input: UnitFeatureBattleResolutionInput,
  actor: CharacterBattleCreatureState,
  unitFeature: RestoreOrSaveDamageFeature,
): BattleResolutionResult {
  const { state, subject } = input;
  const spellSaveDc = spellSaveDcForCaster(
    state,
    actor.combatantId,
    subject.procedureRef,
  );
  /* v8 ignore start -- @preserve -- Discovery offers the act only with a use left and a spell save DC. */
  if (!hasUseLeft(actor, unitFeature) || spellSaveDc === null) {
    return invalidResult(
      state,
      "staleSubject",
      "Healing or damage has no resource use or spell save DC.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const fills = restoreOrSaveDamageFills(input.fills, subject.procedureRef);
  if (fills.tag === "invalid") {
    return invalidResult(state, "invalidFill", fills.message);
  }
  const chosen = chosenEffectAndTarget(input, actor, unitFeature, fills.value);
  if (chosen.tag === "invalid") {
    return invalidResult(state, "invalidFill", chosen.message);
  }
  if (chosen.tag === "needs") {
    return needsHolesResult(state, subject, [chosen.hole]);
  }
  const { effect, target, roll } = chosen;
  const wisdomModifier = scoreModifier(
    characterAbilityScores(actor.origin).wis,
  );
  const paid = paidState(state, actor, unitFeature);
  if (paid === undefined) {
    return invalidResult(
      state,
      "staleSubject",
      "Healing or damage needs a Magic action.",
    );
  }
  if (effect === "restoreHitPoints") {
    return healed({
      state,
      paid,
      targetId: target.value,
      roll,
      unitFeature,
      wisdomModifier,
      fills: fills.value,
    });
  }
  return damaged({
    input,
    actor,
    unitFeature,
    spellSaveDc,
    paid,
    damageType: DAMAGE_TYPE_OF_EFFECT[effect],
    target,
    roll,
    total: Math.max(0, rolledDiceTotal(roll.value) + wisdomModifier),
    fills: fills.value,
  });
}

function restoreOrSaveDamageFills(
  fills: readonly BattleFill[],
  procedureRef: BattleProcedureExecutionRef,
): { readonly tag: "ok"; readonly value: RestoreOrSaveDamageFills } | Invalid {
  const ids = restoreOrSaveDamageHoleIds(procedureRef);
  const ownIds: readonly BattleFill["holeId"][] = [
    ids.effect,
    ids.target,
    ids.roll,
    ids.save,
  ];
  const own = fills.filter((fill) => ownIds.includes(fill.holeId));
  const byId = new Map(own.map((fill) => [fill.holeId, fill]));
  if (byId.size !== own.length) {
    return {
      tag: "invalid",
      message: "Each healing or damage question takes one answer.",
    };
  }
  const kinds = new Map<BattleFill["holeId"], BattleFill["kind"]>([
    [ids.effect, "unitFeatureDecision"],
    [ids.target, "targetChoice"],
    [ids.roll, "rolledDice"],
    [ids.save, "savingThrowOutcome"],
  ]);
  if (own.some((fill) => kinds.get(fill.holeId) !== fill.kind)) {
    return {
      tag: "invalid",
      message: "An answer is of the wrong kind for its question.",
    };
  }
  const pick = <Kind extends BattleFill["kind"]>(
    id: BattleFill["holeId"],
    kind: Kind,
  ): Extract<BattleFill, { readonly kind: Kind }> | undefined => {
    const fill = byId.get(id);
    return fill !== undefined && isFillOfKind(fill, kind) ? fill : undefined;
  };
  const save = pick(ids.save, "savingThrowOutcome");
  return {
    tag: "ok",
    value: {
      effect: pick(ids.effect, "unitFeatureDecision"),
      target: pick(ids.target, "targetChoice"),
      roll: pick(ids.roll, "rolledDice"),
      save:
        save === undefined ? undefined : savingThrowOutcomeFillThatStands(save),
      rest: fills.filter((fill) => !ownIds.includes(fill.holeId)),
    },
  };
}

function isFillOfKind<Kind extends BattleFill["kind"]>(
  fill: BattleFill,
  kind: Kind,
): fill is Extract<BattleFill, { readonly kind: Kind }> {
  return fill.kind === kind;
}

/**
 * The effect, then the target, then the roll, in the order the rules ask for
 * them: the choice between healing and damage comes before the roll.
 */
function chosenEffectAndTarget(
  input: UnitFeatureBattleResolutionInput,
  actor: CharacterBattleCreatureState,
  unitFeature: RestoreOrSaveDamageFeature,
  fills: RestoreOrSaveDamageFills,
):
  | Invalid
  | { readonly tag: "needs"; readonly hole: BattleOrdinaryHole }
  | {
      readonly tag: "chosen";
      readonly effect: RestoreOrSaveDamageEffect;
      readonly target: TargetFill;
      readonly roll: RollFill;
    } {
  const { procedureRef } = input.subject;
  if (fills.effect === undefined) {
    return { tag: "needs", hole: effectHole(procedureRef, unitFeature) };
  }
  const effect = RESTORE_OR_SAVE_DAMAGE_EFFECT_CHOICES.find(
    (choice) => choice === fills.effect?.value,
  );
  if (effect === undefined) {
    return {
      tag: "invalid",
      message: "Choose to restore Hit Points, or one of the damage types.",
    };
  }
  const hole = targetHole(
    input.state,
    actor.combatantId,
    procedureRef,
    unitFeature,
    input.battleObserverSenses,
    effect,
  );
  if (fills.target === undefined) return { tag: "needs", hole };
  const targetIssue = chosenTargetIssue(input, hole, fills.target);
  if (targetIssue !== null) return { tag: "invalid", message: targetIssue };
  if (fills.roll === undefined) {
    return { tag: "needs", hole: rollHole(procedureRef, unitFeature) };
  }
  const { dice, dieSize } = unitFeature.restoreOrDamage.amount;
  const rollIssue = validateRolledDiceFillForDiceExpr(fills.roll, {
    dice,
    dieSize,
  });
  if (rollIssue !== null) return { tag: "invalid", message: rollIssue };
  return { tag: "chosen", effect, target: fills.target, roll: fills.roll };
}

function chosenTargetIssue(
  input: UnitFeatureBattleResolutionInput,
  hole: ReturnType<typeof targetHole>,
  target: TargetFill,
): string | null {
  if (!hole.choices.includes(target.value)) {
    return "The target must be another creature the user can see.";
  }
  return featureTargetEvidenceIssue({
    state: input.state,
    spatialFacts: target.spatialFacts,
    request: hole.targetSpatialFactRequest,
    targetId: target.value,
    battleObserverSenses: input.battleObserverSenses,
  });
}

/** The state with the Magic action and one use of the resource spent. */
function paidState(
  state: BattleState,
  actor: CharacterBattleCreatureState,
  unitFeature: RestoreOrSaveDamageFeature,
): BattleState | undefined {
  const spent = spendActivationResource(state.currentTurnResources, {
    kind: "action",
    action: "magic",
  });
  if (Result.isFailure(spent)) return undefined;
  const { resourcePoolRef } = unitFeature.restoreOrDamage.spends;
  return {
    ...state,
    currentTurnResources: spent.success,
    combatants: new Map(state.combatants).set(actor.combatantId, {
      ...actor,
      origin: {
        ...actor.origin,
        resources: actor.origin.resources.map((candidate) =>
          candidate.resourcePoolRef === resourcePoolRef &&
          resourceHasUsesRemaining(candidate)
            ? spendCharacterResourceUse(candidate)
            : candidate,
        ),
      },
    }),
  };
}

function healed(input: {
  readonly state: BattleState;
  readonly paid: BattleState;
  readonly targetId: CombatantId;
  readonly roll: RollFill;
  readonly unitFeature: RestoreOrSaveDamageFeature;
  readonly wisdomModifier: number;
  readonly fills: RestoreOrSaveDamageFills;
}): BattleResolutionResult {
  const { paid: state, targetId, roll, unitFeature, wisdomModifier } = input;
  if (input.fills.save !== undefined || input.fills.rest.length > 0) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Healing takes no Saving Throw and asks nothing more.",
    );
  }
  const target = state.combatants.get(targetId);
  /* v8 ignore start -- @preserve -- The target was one of the hole's choices in this same state. */
  if (target === undefined) {
    return invalidResult(state, "staleSubject", "The target left the battle.");
  }
  /* v8 ignore stop -- @preserve */
  const healing =
    healingDiceTotal(target, roll, unitFeature.restoreOrDamage.amount) +
    wisdomModifier;
  const next = {
    ...state,
    combatants: new Map(state.combatants).set(
      targetId,
      applyHpHealing(state, target, healing),
    ),
  };
  return { tag: "resolved", state: next, snapshot: snapshotBattle(next) };
}

type DamageInput = {
  readonly input: UnitFeatureBattleResolutionInput;
  readonly actor: CharacterBattleCreatureState;
  readonly unitFeature: RestoreOrSaveDamageFeature;
  readonly spellSaveDc: DifficultyClass;
  readonly paid: BattleState;
  readonly damageType: DamageType;
  readonly target: TargetFill;
  readonly roll: RollFill;
  readonly total: number;
  readonly fills: RestoreOrSaveDamageFills;
};

/** The damage asks for the target's Saving Throw first. */
function damaged(input: DamageInput): BattleResolutionResult {
  const { state, subject } = input.input;
  const targetId = input.target.value;
  const target = state.combatants.get(targetId);
  /* v8 ignore start -- @preserve -- The target was one of the hole's choices in this same state. */
  if (target === undefined) {
    return invalidResult(state, "staleSubject", "The target left the battle.");
  }
  /* v8 ignore stop -- @preserve */
  const { save } = input.fills;
  if (save === undefined) {
    return needsHolesResult(state, subject, [
      saveHole(
        state,
        input.actor.combatantId,
        subject.procedureRef,
        input.unitFeature,
        input.spellSaveDc,
        targetId,
      ),
    ]);
  }
  return savedDamage(input, target, save);
}

/** The damage after the save, with the questions it asks of the target. */
function savedDamage(
  input: DamageInput,
  target: BattleCreatureState,
  save: SaveFill,
): BattleResolutionResult {
  const { state, subject } = input.input;
  const actorId = input.actor.combatantId;
  const { rest } = input.fills;
  const assessed = assessedDamage(input, target, save);
  if (assessed.tag === "result") return assessed.result;
  const { damage } = assessed;
  const lifecycle = damageLifecycleAnswers({
    state,
    subject,
    fills: rest,
    target: assessed.target,
    damageAmount: damage.damageAmount,
    damageRollHoleId: input.roll.holeId,
    damageSourceId: actorId,
  });
  if (lifecycle.tag !== "ok") return lifecycle.result;
  const spatialFacts = input.target.spatialFacts ?? [];
  const settled = settleAttributedCreatureDamage(
    {
      state: assessed.paid,
      target: assessed.target,
      ...damage,
      ...lifecycle.answers,
      deathFailuresAtZeroHp: 1,
      damageSourceId: actorId,
      spatialFacts,
    },
    input.roll.holeId,
    rest,
    input.input.battleObserverSenses,
  );
  if (settled.tag === "invalid") {
    return invalidResult(state, "invalidFill", settled.message);
  }
  if (settled.tag === "needsHoles") {
    return needsHolesResult(state, subject, settled.holes);
  }
  if (
    hasUnaskedAnswers(
      rest,
      [...assessed.holeIds, ...lifecycle.holeIds],
      settled,
    )
  ) {
    return invalidResult(
      state,
      "invalidFill",
      "An answer does not match a question the damage asks.",
    );
  }
  return afterDamage({
    subject,
    settled,
    damageSourceId: actorId,
    damagedId: target.combatantId,
    damageAmount: damage.damageAmount,
    spatialFacts,
  });
}

/**
 * The damage the target takes: the roll after what lowers its user's damage
 * rolls (Ray of Enfeeblement), halved by the save, then lowered by a die of the
 * target (Resistance) and by what the target resists.
 */
function assessedDamage(
  input: DamageInput,
  target: BattleCreatureState,
  save: SaveFill,
):
  | {
      readonly tag: "ok";
      /** The paid state, with what the save extends for the user. */
      readonly paid: BattleState;
      readonly target: BattleCreatureState;
      readonly damage: DamageTaken;
      readonly holeIds: readonly BattleFill["holeId"][];
    }
  | { readonly tag: "result"; readonly result: BattleResolutionResult } {
  const { state } = input.input;
  const { actor, damageType, roll } = input;
  const outcome = singleOutcome(save, target.combatantId);
  const paid = stateWithUnitFeatureSavingThrowRelationships({
    relationshipRequestState: state,
    state: input.paid,
    actorId: actor.combatantId,
    targetId: target.combatantId,
    savingThrow: save,
  });
  if (outcome === undefined || paid === null) {
    return {
      tag: "result",
      result: invalidResult(
        state,
        "invalidFill",
        "The Saving Throw answer must name only the target, with the facts its hole asks for.",
      ),
    };
  }
  const rolls = fillsOfKind(input.fills.rest, "rolledDice");
  const rolled = new Map([[damageType, input.total]]);
  const penaltyRoll = sourceDamageRollPenaltyRollForDamageRoll(
    rolls,
    actor,
    rolled,
    roll.holeId,
  );
  const penalized = applyAvailableSourceDamageRollPenalty(
    actor,
    rolled,
    roll.holeId,
    penaltyRoll,
  );
  if (penalized.tag !== "ok") return loweringDieResult(input, penalized);
  const saved = new Map([
    [
      damageType,
      damageAfterHalfDamageSave({
        state,
        target,
        ability: input.unitFeature.restoreOrDamage.save.ability,
        savingThrowSucceeded: outcome.succeeded,
        rolledDamage: penalized.damageByType.get(damageType) ?? 0,
      }),
    ],
  ]);
  const reductionRoll = spellDamageReductionRollForTarget(rolls, target, saved);
  const reduced = applyAvailableSpellDamageReduction(
    target,
    saved,
    reductionRoll,
  );
  if (reduced.tag !== "ok") return loweringDieResult(input, reduced);
  return {
    tag: "ok",
    paid,
    target: reduced.target,
    damage: damageTakenByTarget(state, reduced.target, reduced.damageByType),
    holeIds: [penaltyRoll, reductionRoll].flatMap((lowering) =>
      lowering === undefined ? [] : [lowering.holeId],
    ),
  };
}

/** The die that lowers the damage, asked, or a roll that isn't its, refused. */
function loweringDieResult(
  { input: { state, subject } }: DamageInput,
  lowered: Exclude<
    ReturnType<
      | typeof applyAvailableSourceDamageRollPenalty
      | typeof applyAvailableSpellDamageReduction
    >,
    { readonly tag: "ok" }
  >,
): { readonly tag: "result"; readonly result: BattleResolutionResult } {
  return {
    tag: "result",
    result:
      lowered.tag === "needsHoles"
        ? needsHolesResult(state, subject, lowered.holes)
        : invalidResult(
            state,
            "invalidFill",
            "A die that lowers the damage doesn't match its question.",
          ),
  };
}

type SettledDamage = Extract<
  ReturnType<typeof settleAttributedCreatureDamage>,
  { readonly tag: "settled" }
>;

/** Whether an answer matches no question the damage asked. */
function hasUnaskedAnswers(
  rest: readonly BattleFill[],
  lifecycleHoleIds: readonly BattleFill["holeId"][],
  settled: SettledDamage,
): boolean {
  const answered = [
    ...lifecycleHoleIds,
    ...(settled.consumedRelationships ?? []).map((fill) => fill.holeId),
  ];
  const marked = rest.filter(belongsToMarkedSecondaryDamage);
  return (
    settled.consumed !== marked.length ||
    !fillsAnswerDistinctHoles(
      rest.filter((fill) => !marked.includes(fill)),
      answered,
    )
  );
}

/** Offers the Reactions to the damage, such as Hellish Rebuke. */
function afterDamage(input: {
  readonly subject: UnitFeatureBattleResolutionInput["subject"];
  readonly settled: SettledDamage;
  readonly damageSourceId: CombatantId;
  readonly damagedId: CombatantId;
  readonly damageAmount: number;
  readonly spatialFacts: readonly BattleTargetSpatialFact[];
}): BattleResolutionResult {
  const { settled, damageSourceId, damagedId } = input;
  return openAfterDamageSequenceInterruptWindow({
    state: normalizeBattleGrapples(settled.state),
    subject: input.subject,
    events: [
      {
        damageSourceId,
        damagedId,
        damageAmount: toDamageAmount(input.damageAmount),
        reactionSpellTargetFacts: reactionSpellTargetFactsForAfterDamage({
          facts: input.spatialFacts,
          damagedId,
          damageSourceId,
        }),
      },
      ...(settled.secondaryDamageEvent === undefined
        ? []
        : [settled.secondaryDamageEvent]),
    ],
    ...(settled.deferredMarkedSecondary === undefined
      ? {}
      : { deferredMarkedSecondary: settled.deferredMarkedSecondary }),
    objectDamages: [],
    objectIgnitions: [],
    droppedObjects: [],
    handledInterruptTrigger: undefined,
  });
}

function singleOutcome(save: SaveFill, targetId: CombatantId) {
  if (!("outcomes" in save.value)) return undefined;
  const [outcome, ...rest] = save.value.outcomes;
  return outcome?.targetId === targetId && rest.length === 0
    ? outcome
    : undefined;
}
