// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.OUTCOME_TRIGGER
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
// Open Hand Technique, a triggered use at the hit point of an attack its
// Attack Outcome Trigger fires for.
// RAW-COVERAGE: runtime-owner RAW-QCORE9-UNIT-FEATURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.open-hand-technique

import { characterAbilityScores } from "../character-creature-execution-facts.ts";
import { AGAINST_NONMAGICAL_EFFECT } from "./saving-throw-modifier-collector.ts";
import { savingThrowOutcomesThatStand } from "./d20-test-rolls-that-stand.ts";
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { difficultyClass, movementFeet } from "@dnd/shared/types";
import { Match } from "effect";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";

import type {
  BattleAttackOutcomePoint,
  BattleFill,
  BattleCreatureState,
  BattleShovePushDisposition,
  BattlePushAwayOutcome,
  BattleState,
  BattleUnitFeatureSavingThrowOutcomeHole,
  CharacterBattleCreatureState,
  TriggeredUseFills,
} from "../battle-state-execution.ts";
import type { SupportedAttackActionOption } from "../battle-action-options.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import type { UnitSupportProcedureExecution } from "../character-execution-queries.ts";

import {
  battleCreatureStateWithKnockOutPreservedConditions,
  isCharacterBattleCreatureState,
} from "./creature-state-execution.ts";
import {
  attackOutcomeFactsForAttack,
  CREATURE_ATTACK_TARGET,
} from "./statblock-attacks.ts";
import {
  attackOutcomeTriggerFires,
  type AttackGrant,
  type AttackOutcomeFacts,
} from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import { combatantProficiencyBonus } from "./movement-speed.ts";
import { endGrapplesAfterStraightAwayPush } from "./creature-state-leaves.ts";
import { LEAST_DISTANCE_BETWEEN_CREATURES_FEET } from "./distance-after-push.ts";
import { scoreModifier } from "./domain-helpers.ts";
import {
  OPEN_HAND_TECHNIQUE_DECISION_CHOICES,
  type OpenHandTechniqueDecisionChoice,
} from "./domain-constants.ts";
import {
  afterFailedSave,
  triggeredUseEntry,
  withCombatantAtPoint,
  triggeredUseFollowUp,
  triggeredUseFollowUpFill,
  type TriggeredUseFollowUp,
  type TriggeredUseBodyResult,
  type TriggeredUseBodyEntry,
} from "./triggered-use-stage.ts";
import {
  stateWithUnitFeatureSavingThrowRelationships,
  unitFeatureSingleTargetSavingThrowProjection,
} from "./unit-feature-saving-throw.ts";

type OpenHandTechniqueSavingThrowChoice = Extract<
  OpenHandTechniqueDecisionChoice,
  "pushAwayOnFailedSave" | "applyConditionOnFailedSave"
>;

type OpenHandTechniqueHit = {
  readonly actor: CharacterBattleCreatureState;
  readonly actorId: CombatantId;
  readonly targetId: CombatantId;
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly execution: Extract<
    UnitSupportProcedureExecution,
    { readonly kind: "openHandTechnique" }
  >;
};

const OPEN_HAND_TECHNIQUE_SAVE_STEP = "save";

type OpenHandTechniqueSaveHoleKeys = TriggeredUseFollowUp<"savingThrowOutcome">;

/**
 * Open Hand Technique as a triggered use at the attack's hit point (SRD 5.2.1
 * classes.md, Monk, Warrior of the Open Hand): "Whenever you hit a creature
 * with an attack granted by your Flurry of Blows, you can impose one of the
 * following effects on that target." Its decision offers the three effects or
 * decline; Push and Topple then ask for the target's save.
 */
export function openHandTechniqueHitUseEntry(
  input: {
    readonly state: BattleState;
    readonly grantedBy: AttackGrant;
    readonly actorId: CombatantId;
    readonly targetId: CombatantId;
    readonly attack: SupportedAttackActionOption;
    readonly fills: TriggeredUseFills;
  },
  point: BattleAttackOutcomePoint,
): TriggeredUseBodyEntry | null {
  const hit = openHandTechniqueHit(input);
  if (hit === null) return null;
  const saveHole = triggeredUseFollowUp(
    point,
    hit.procedureRef,
    OPEN_HAND_TECHNIQUE_SAVE_STEP,
    "savingThrowOutcome",
  );
  const savingThrow = triggeredUseFollowUpFill(input.fills, saveHole);
  return triggeredUseEntry(
    {
      useRef: hit.procedureRef,
      actorId: hit.actorId,
      actsOn: [hit.targetId],
      label: "Open Hand Technique",
      choices: OPEN_HAND_TECHNIQUE_DECISION_CHOICES,
    },
    (choice) =>
      Match.value(choice).pipe(
        Match.when("denyOpportunityAttacks", () => ({
          followUps: [],
          run: (state: BattleState) =>
            withCombatantAtPoint(state, hit.targetId, (target) => ({
              tag: "ok",
              state: applyOpenHandTechniqueOpportunityAttackDenial(
                state,
                hit,
                target,
              ),
              shovePushes: [],
              movedCreatureIds: [],
            })),
        })),
        Match.whenOr(
          "pushAwayOnFailedSave",
          "applyConditionOnFailedSave",
          (saveChoice) => ({
            followUps: [saveHole],
            run: (state: BattleState) =>
              resolveOpenHandTechniqueSaveChoice(
                state,
                savingThrow,
                hit,
                saveChoice,
                saveHole,
              ),
          }),
        ),
        Match.exhaustive,
      ),
  );
}

function resolveOpenHandTechniqueSaveChoice(
  state: BattleState,
  savingThrow:
    | Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>
    | undefined,
  hit: OpenHandTechniqueHit,
  choice: OpenHandTechniqueSavingThrowChoice,
  saveHole: OpenHandTechniqueSaveHoleKeys,
): TriggeredUseBodyResult {
  if (savingThrow === undefined) {
    return {
      tag: "needsHoles",
      holes: [openHandTechniqueSavingThrowHole(state, hit, choice, saveHole)],
    };
  }
  const outcomes = savingThrowOutcomesThatStand(savingThrow.value).outcomes;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (outcomes.length !== 1 || outcomes[0]?.targetId !== hit.targetId) {
    return {
      tag: "invalid",
      message:
        "Open Hand Technique Saving Throw must target the attacked creature.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const savingThrowState = stateWithUnitFeatureSavingThrowRelationships({
    relationshipRequestState: state,
    state,
    actorId: hit.actorId,
    targetId: hit.targetId,
    savingThrow,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (savingThrowState === null) {
    return {
      tag: "invalid",
      message:
        "Open Hand Technique relationship facts must answer the saving-throw hole request.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const push = openHandTechniquePush(savingThrow);
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (choice !== "pushAwayOnFailedSave" && push !== undefined) {
    return {
      tag: "invalid",
      message:
        "Open Hand Technique Push disposition is only valid for failed Push saves.",
    };
  }
  /* v8 ignore stop -- @preserve */
  if (outcomes[0].succeeded) {
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (push !== undefined) {
      return {
        tag: "invalid",
        message:
          "Open Hand Technique Push disposition is only valid after a failed save.",
      };
    }
    /* v8 ignore stop -- @preserve */
    return {
      tag: "ok",
      state: savingThrowState,
      shovePushes: [],
      movedCreatureIds: [],
    };
  }
  return afterFailedSave(
    choice === "pushAwayOnFailedSave"
      ? applyOpenHandTechniquePushAway(savingThrowState, hit, push)
      : withCombatantAtPoint(savingThrowState, hit.targetId, (target) =>
          applyOpenHandTechniqueApplyProne(savingThrowState, hit, target),
        ),
    hit.targetId,
  );
}

function openHandTechniqueSavingThrowHole(
  state: BattleState,
  hit: OpenHandTechniqueHit,
  choice: OpenHandTechniqueSavingThrowChoice,
  saveHole: OpenHandTechniqueSaveHoleKeys,
): BattleUnitFeatureSavingThrowOutcomeHole {
  const ability =
    choice === "pushAwayOnFailedSave"
      ? hit.execution.technique.effects.pushAwayOnFailedSave.save.ability
      : hit.execution.technique.effects.applyConditionOnFailedSave.save.ability;
  const actor = hit.actor;
  const wisdomModifier = scoreModifier(
    characterAbilityScores(actor.origin).wis,
  );
  return {
    kind: "savingThrowOutcome",
    holeId: saveHole.holeId,
    holeInstanceKey: saveHole.holeInstanceKey,
    label: `Open Hand Technique ${choice === "pushAwayOnFailedSave" ? "Strength" : "Dexterity"} Saving Throw`,
    ...unitFeatureSingleTargetSavingThrowProjection({
      state,
      actorId: hit.actorId,
      targetId: hit.targetId,
      ability,
      ...(choice === "applyConditionOnFailedSave"
        ? {
            avoidsConditions: [
              hit.execution.technique.effects.applyConditionOnFailedSave
                .condition,
            ] as const,
          }
        : {}),
      against: AGAINST_NONMAGICAL_EFFECT,
      dc: {
        kind: "fixed",
        dc: difficultyClass(
          hit.execution.technique.effectSaveDc.base +
            wisdomModifier +
            combatantProficiencyBonus(actor),
        ),
      },
    }),
  };
}

function applyOpenHandTechniqueOpportunityAttackDenial(
  state: BattleState,
  hit: OpenHandTechniqueHit,
  target: BattleCreatureState,
): BattleState {
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: target,
    effect: {
      kind: "opportunityAttackDenied",
      sourceProcedureRef: hit.procedureRef,
      sourceCombatantId: hit.actorId,
      expiresAt: { kind: "startOfTurn", combatantId: hit.targetId },
    },
  });
  return {
    ...state,
    combatants: new Map(state.combatants).set(hit.targetId, {
      ...allocation.owner,
      activeEffects: [
        ...allocation.owner.activeEffects.filter(
          (candidate) =>
            !(
              candidate.kind === "opportunityAttackDenied" &&
              "sourceProcedureRef" in candidate &&
              candidate.sourceProcedureRef === hit.procedureRef &&
              candidate.sourceCombatantId === hit.actorId
            ),
        ),
        allocation.effect,
      ],
    }),
  };
}

function applyOpenHandTechniquePushAway(
  state: BattleState,
  hit: OpenHandTechniqueHit,
  push: BattlePushAwayOutcome | undefined,
): TriggeredUseBodyResult {
  const distanceFeet =
    hit.execution.technique.effects.pushAwayOnFailedSave.distanceFeet;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (push === undefined) {
    return {
      tag: "invalid",
      message:
        "Open Hand Technique Push failed save requires caller-supplied push disposition.",
    };
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (push.targetId !== hit.targetId) {
    return {
      tag: "invalid",
      message:
        "Open Hand Technique Push disposition must target the attacked creature.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const validation = validateOpenHandTechniquePushDisposition(
    push.disposition,
    distanceFeet,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (validation !== null) {
    return { tag: "invalid", message: validation };
  }
  /* v8 ignore stop -- @preserve */
  // rules-glossary.md, Ending a Grapple: "if the distance between the Grappled
  // target and the grappler exceeds the grapple's range". The two stood at least
  // 5 feet apart before the push (ASSUMPTIONS.md A204).
  const { disposition } = push;
  return {
    tag: "ok",
    state:
      disposition.kind === "pushed"
        ? endGrapplesAfterStraightAwayPush(
            state,
            hit.actorId,
            hit.targetId,
            movementFeet(
              LEAST_DISTANCE_BETWEEN_CREATURES_FEET + disposition.distanceFeet,
            ),
          )
        : state,
    shovePushes: [push],
    movedCreatureIds: [],
  };
}

function applyOpenHandTechniqueApplyProne(
  state: BattleState,
  hit: OpenHandTechniqueHit,
  target: BattleCreatureState,
): TriggeredUseBodyResult {
  return {
    tag: "ok",
    state: {
      ...state,
      combatants: new Map(state.combatants).set(hit.targetId, {
        ...battleCreatureStateWithKnockOutPreservedConditions(
          target,
          applyCondition(
            target.standaloneConditions,
            hit.execution.technique.effects.applyConditionOnFailedSave
              .condition,
          ),
        ),
      }),
    },
    shovePushes: [],
    movedCreatureIds: [],
  };
}

/* v8 ignore start -- @preserve -- Malformed Open Hand push disposition: the discovered forced-movement choice caps distance, forbids opportunity attacks, and requires a destination for an applied push. */
function validateOpenHandTechniquePushDisposition(
  disposition: BattleShovePushDisposition,
  maximumDistanceFeet: BattleShovePushDisposition["distanceFeet"],
): string | null {
  if (disposition.distanceFeet > maximumDistanceFeet) {
    return "Open Hand Technique Push disposition must not exceed the feature's 15-foot maximum.";
  }
  if (disposition.provokesOpportunityAttacks !== false) {
    return "Open Hand Technique Push disposition must not provoke Opportunity Attacks.";
  }
  if (disposition.kind === "pushed") {
    return disposition.destinationId.length === 0
      ? "Open Hand Technique Push destination must be caller-supplied."
      : null;
  }
  return null;
}
/* v8 ignore stop -- @preserve */

/**
 * The Open Hand Technique this hit offers: the attacker's Open Hand Technique
 * whose Attack Outcome Trigger fires for a hit on a creature with this attack,
 * granted by the given act.
 */
function openHandTechniqueHit(input: {
  readonly state: BattleState;
  readonly grantedBy: AttackGrant;
  readonly actorId: CombatantId;
  readonly targetId: CombatantId;
  readonly attack: SupportedAttackActionOption;
}): OpenHandTechniqueHit | null {
  if (input.attack.kind === "statBlockAttack") return null;
  const { actorId, targetId } = input;
  const actor = input.state.combatants.get(actorId);
  const target = input.state.combatants.get(targetId);
  if (!isCharacterBattleCreatureState(actor) || target === undefined) {
    return null;
  }
  const technique = openHandTechniqueFiringFor(
    actor,
    attackOutcomeFactsForAttack(
      input.state,
      actorId,
      input.attack,
      CREATURE_ATTACK_TARGET,
      input.grantedBy,
    ),
  );
  return technique === null ? null : { actor, actorId, targetId, ...technique };
}

/**
 * The attacker's Open Hand Technique whose trigger fires at a hit with these
 * facts.
 */
function openHandTechniqueFiringFor(
  actor: CharacterBattleCreatureState,
  facts: AttackOutcomeFacts,
): Pick<OpenHandTechniqueHit, "procedureRef" | "execution"> | null {
  for (const binding of actor.origin.execution.procedureBindings) {
    const procedure = binding.procedure;
    if (
      (procedure.kind === "unitSupportProfile" ||
        procedure.kind === "unitFeature") &&
      typeof procedure.execution === "object" &&
      procedure.execution.kind === "openHandTechnique" &&
      attackOutcomeTriggerFires(
        procedure.execution.technique.trigger,
        "attackHit",
        facts,
      )
    ) {
      return {
        procedureRef: binding.procedureRef,
        execution: procedure.execution,
      };
    }
  }
  return null;
}

function openHandTechniquePush(
  fill: Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>,
): BattlePushAwayOutcome | undefined {
  return "openHandTechniquePush" in fill.value
    ? fill.value.openHandTechniquePush
    : undefined;
}
