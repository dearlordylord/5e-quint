// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
import type { AttackGrant } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import type { SupportedAttackActionOption } from "../battle-action-options.ts";
import type {
  BattleAttackOutcomePoint,
  BattleCreatureState,
  BattleFill,
  BattleHoleId,
  BattleShovePushOutcome,
  BattleState,
  BattleTargetSpatialFact,
  BattleOrdinaryHole,
  BattleTriggeredUseDecisionFill,
} from "../battle-state-execution.ts";
import {
  applyWeaponMasteryPushOnHit,
  applyWeaponMasterySapOnHit,
  applyWeaponMasterySlowAfterDamage,
  applyWeaponMasteryToppleSavingThrow,
  selectedWeaponMasteryProperty,
} from "./attack-roll.ts";
import { CREATURE_ATTACK_TARGET } from "./statblock-attacks.ts";
import {
  triggeredUseDecision,
  triggeredUseFollowUpHoleKeys,
  unofferedTriggeredUseDecisionIssue,
  unrequestedTriggeredUseFollowUpIssue,
  type OfferedTriggeredUse,
  type TriggeredUseDecisionOutcome,
} from "./triggered-use-stage.ts";
import { weaponMasteryToppleSavingThrowHole } from "./weapon-mastery-topple-hole.ts";
import {
  WEAPON_MASTERY_PUSH_SUPPORT_PROFILE,
  WEAPON_MASTERY_SAP_SUPPORT_PROFILE,
  WEAPON_MASTERY_SLOW_SUPPORT_PROFILE,
  WEAPON_MASTERY_TOPPLE_SUPPORT_PROFILE,
  weaponMasteryExecutionPropertyForSupportProfile,
  type WeaponMasteryPropertySupportProfile,
} from "../unit-feature-execution-constants.ts";

/**
 * The Weapon Mastery properties as triggered uses (SRD 5.2.1 equipment.md,
 * Mastery Properties). Push, Topple and Slow say "you can", so each is offered
 * with a decision; Sap just happens. A weapon has one mastery property, so at
 * most one of them is offered at a point.
 */

const TOPPLE_SAVE_STEP = "save";

type SavingThrowOutcomeFill = Extract<
  BattleFill,
  { readonly kind: "savingThrowOutcome" }
>;

type WeaponMasteryUseInput = {
  readonly state: BattleState;
  readonly attacker: BattleCreatureState;
  readonly target: BattleCreatureState;
  readonly attack: SupportedAttackActionOption;
  readonly grantedBy: AttackGrant;
  readonly attackRollHoleId: BattleHoleId;
  readonly decisions: readonly BattleTriggeredUseDecisionFill[];
};

export type WeaponMasteryUsesResult<Applied> =
  | ({ readonly tag: "ok"; readonly state: BattleState } & Applied)
  | {
      readonly tag: "needsHoles";
      readonly holes: readonly [BattleOrdinaryHole];
    }
  | { readonly tag: "invalid"; readonly message: string };

/** The decision label for a mastery property's use: "Use" and its name. */
function weaponMasteryUseLabel(
  supportProfile: WeaponMasteryPropertySupportProfile,
): string {
  const property =
    weaponMasteryExecutionPropertyForSupportProfile(supportProfile);
  return `Use ${property.charAt(0).toUpperCase()}${property.slice(1)}`;
}

function offeredWeaponMasteryUse(
  input: WeaponMasteryUseInput,
  supportProfile: WeaponMasteryPropertySupportProfile,
  point: BattleAttackOutcomePoint,
): OfferedTriggeredUse | null {
  const selection = selectedWeaponMasteryProperty({
    state: input.state,
    attacker: input.attacker,
    attack: input.attack,
    target: CREATURE_ATTACK_TARGET,
    grantedBy: input.grantedBy,
    supportProfile,
    event: point.outcome,
  });
  return selection === null
    ? null
    : {
        useRef: selection.procedureRef,
        actorId: input.attacker.combatantId,
        label: weaponMasteryUseLabel(supportProfile),
      };
}

/**
 * Push, Topple and Sap when the attack hits a creature. On a miss nothing is
 * offered, so a decision or save for this point is invalid.
 */
export function resolveWeaponMasteryHitUses(
  input: WeaponMasteryUseInput & {
    readonly hit: boolean;
    readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
    readonly savingThrows: readonly SavingThrowOutcomeFill[];
  },
): WeaponMasteryUsesResult<{
  readonly shovePushes: readonly BattleShovePushOutcome[];
}> {
  const point = {
    attackRollHoleId: input.attackRollHoleId,
    outcome: "attackHit",
  } as const satisfies BattleAttackOutcomePoint;
  const push = input.hit
    ? offeredWeaponMasteryUse(input, WEAPON_MASTERY_PUSH_SUPPORT_PROFILE, point)
    : null;
  const topple = input.hit
    ? offeredWeaponMasteryUse(
        input,
        WEAPON_MASTERY_TOPPLE_SUPPORT_PROFILE,
        point,
      )
    : null;
  const offered = [push, topple].flatMap((use) => (use === null ? [] : [use]));
  const unoffered = unofferedTriggeredUseDecisionIssue(
    input.decisions,
    point,
    offered,
  );
  if (unoffered !== null) return { tag: "invalid", message: unoffered };
  const pushed = resolvePushUse(input, point, push);
  if (pushed.tag !== "ok") return pushed;
  const toppled = resolveToppleUse(
    { ...input, state: pushed.state },
    point,
    topple,
  );
  if (toppled.tag !== "ok") return toppled;
  const sapped = input.hit
    ? applyWeaponMasterySapOnHit({
        state: toppled.state,
        attacker: participantAfterHitUses(toppled.state, input.attacker),
        target: participantAfterHitUses(toppled.state, input.target),
        attack: input.attack,
        grantedBy: input.grantedBy,
      })
    : toppled.state;
  return { tag: "ok", state: sapped, shovePushes: pushed.shovePushes };
}

function resolvePushUse(
  input: Parameters<typeof resolveWeaponMasteryHitUses>[0],
  point: BattleAttackOutcomePoint,
  push: OfferedTriggeredUse | null,
): WeaponMasteryUsesResult<{
  readonly shovePushes: readonly BattleShovePushOutcome[];
}> {
  if (push === null) {
    return { tag: "ok", state: input.state, shovePushes: [] };
  }
  const decision = triggeredUseDecision(input.decisions, point, push);
  if (decision.tag === "needsDecision") {
    return { tag: "needsHoles", holes: [decision.hole] };
  }
  if (decision.tag === "declined") {
    return { tag: "ok", state: input.state, shovePushes: [] };
  }
  return applyWeaponMasteryPushOnHit({
    state: input.state,
    attacker: participantAfterHitUses(input.state, input.attacker),
    target: participantAfterHitUses(input.state, input.target),
    attack: input.attack,
    grantedBy: input.grantedBy,
    targetSpatialFacts: input.targetSpatialFacts,
  });
}

function resolveToppleUse(
  input: Parameters<typeof resolveWeaponMasteryHitUses>[0],
  point: BattleAttackOutcomePoint,
  topple: OfferedTriggeredUse | null,
): WeaponMasteryUsesResult<object> {
  const chosen = toppleSaveHoleKeys(input, point, topple);
  if (chosen.tag === "needsDecision") {
    return { tag: "needsHoles", holes: [chosen.hole] };
  }
  const unrequested = unrequestedTriggeredUseFollowUpIssue(
    input.savingThrows,
    point,
    chosen.tag === "use" ? [chosen.saveHole.holeId] : [],
  );
  if (unrequested !== null) return { tag: "invalid", message: unrequested };
  return chosen.tag === "use"
    ? resolveToppleSave(input, chosen.saveHole)
    : { tag: "ok", state: input.state };
}

/** The save a chosen Topple asks for, its decision hole, or nothing. */
function toppleSaveHoleKeys(
  input: Parameters<typeof resolveWeaponMasteryHitUses>[0],
  point: BattleAttackOutcomePoint,
  topple: OfferedTriggeredUse | null,
):
  | Extract<TriggeredUseDecisionOutcome, { readonly tag: "needsDecision" }>
  | {
      readonly tag: "use";
      readonly saveHole: ReturnType<typeof triggeredUseFollowUpHoleKeys>;
    }
  | { readonly tag: "none" } {
  if (topple === null) return { tag: "none" };
  const decision = triggeredUseDecision(input.decisions, point, topple);
  if (decision.tag === "needsDecision") return decision;
  return decision.tag === "use"
    ? {
        tag: "use",
        saveHole: triggeredUseFollowUpHoleKeys(
          point,
          topple.useRef,
          TOPPLE_SAVE_STEP,
        ),
      }
    : { tag: "none" };
}

function resolveToppleSave(
  input: Parameters<typeof resolveWeaponMasteryHitUses>[0],
  saveHole: ReturnType<typeof triggeredUseFollowUpHoleKeys>,
): WeaponMasteryUsesResult<object> {
  const save = input.savingThrows.find(
    (fill) => fill.holeId === saveHole.holeId,
  );
  if (save !== undefined) {
    return applyWeaponMasteryToppleSavingThrow(
      input.state,
      input.attacker.combatantId,
      input.target.combatantId,
      save,
    );
  }
  const hole = weaponMasteryToppleSavingThrowHole({
    hole: saveHole,
    state: input.state,
    attacker: participantAfterHitUses(input.state, input.attacker),
    target: participantAfterHitUses(input.state, input.target),
    attack: input.attack,
    grantedBy: input.grantedBy,
  });
  /* v8 ignore start -- @preserve -- Internal invariant: the Topple use was offered from the same attack, attacker and trigger the save hole reads. */
  if (hole === null) {
    throw new Error("An offered Topple use must ask for its save.");
  }
  /* v8 ignore stop -- @preserve */
  return { tag: "needsHoles", holes: [hole] };
}

/**
 * Slow when the attack deals damage to the creature it hit. Damage of 0, or a
 * participant the damage removed, offers nothing.
 */
export function resolveWeaponMasteryDamageDealtUses(
  input: WeaponMasteryUseInput & { readonly damageAmount: number },
): WeaponMasteryUsesResult<object> {
  const point = {
    attackRollHoleId: input.attackRollHoleId,
    outcome: "attackDamageDealt",
  } as const satisfies BattleAttackOutcomePoint;
  const offered = offeredDamageDealtUse(input, point);
  const unoffered = unofferedTriggeredUseDecisionIssue(
    input.decisions,
    point,
    offered === null ? [] : [offered.use],
  );
  if (unoffered !== null) return { tag: "invalid", message: unoffered };
  if (offered === null) return { tag: "ok", state: input.state };
  const decision = triggeredUseDecision(input.decisions, point, offered.use);
  if (decision.tag === "needsDecision") {
    return { tag: "needsHoles", holes: [decision.hole] };
  }
  return decision.tag === "declined"
    ? { tag: "ok", state: input.state }
    : {
        tag: "ok",
        state: applyWeaponMasterySlowAfterDamage({
          state: input.state,
          attacker: offered.attacker,
          target: offered.target,
          attack: input.attack,
          grantedBy: input.grantedBy,
          damageAmount: input.damageAmount,
        }),
      };
}

/** The use offered at the damage-dealt point, with the participants it acts on. */
function offeredDamageDealtUse(
  input: WeaponMasteryUseInput & { readonly damageAmount: number },
  point: BattleAttackOutcomePoint,
): {
  readonly use: OfferedTriggeredUse;
  readonly attacker: BattleCreatureState;
  readonly target: BattleCreatureState;
} | null {
  const attacker = participantAfterDamage(input.state, input.attacker);
  const target = participantAfterDamage(input.state, input.target);
  if (attacker === null || target === null || input.damageAmount <= 0) {
    return null;
  }
  const use = offeredWeaponMasteryUse(
    { ...input, attacker, target },
    WEAPON_MASTERY_SLOW_SUPPORT_PROFILE,
    point,
  );
  return use === null ? null : { use, attacker, target };
}

/**
 * A participant as the damage left it: absent when the damage retired it.
 * Damage can retire a participant; any other absence violates roster
 * ownership.
 */
function participantAfterDamage(
  state: BattleState,
  resolvedParticipant: BattleCreatureState,
): BattleCreatureState | null {
  const current = state.combatants.get(resolvedParticipant.combatantId);
  if (current !== undefined) return current;
  if (
    state.executionScopeCursors.get(resolvedParticipant.combatantId)?.kind ===
    "retired"
  )
    return null;
  /* v8 ignore start -- @preserve -- Internal invariant: a previously resolved participant's absence after damage requires the canonical roster-removal operation to have retired its execution scope. */
  throw new Error("Attack damage must retain or retire resolved participants.");
  /* v8 ignore stop -- @preserve */
}

/**
 * The issue with a decision at an attack's damage-dealt point when the attack
 * dealt no damage at all (a miss without Graze).
 */
export function weaponMasteryDamageDealtUsesWithoutDamageIssue(
  decisions: readonly BattleTriggeredUseDecisionFill[],
  attackRollHoleId: BattleHoleId,
): string | null {
  return unofferedTriggeredUseDecisionIssue(
    decisions,
    { attackRollHoleId, outcome: "attackDamageDealt" },
    [],
  );
}

/** A participant as the hit uses left it: they keep both in the battle. */
export function participantAfterHitUses(
  state: BattleState,
  participant: BattleCreatureState,
): BattleCreatureState {
  const current = state.combatants.get(participant.combatantId);
  /* v8 ignore start -- @preserve -- Internal invariant: the hit uses before damage keep the attacker and target in the battle. */
  if (current === undefined) {
    throw new Error("Hit uses must keep the attacker and target.");
  }
  /* v8 ignore stop -- @preserve */
  return current;
}
