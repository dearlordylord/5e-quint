// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
import type { AttackGrant } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import type {
  BoundSupportedAttackActionOption,
  SupportedAttackActionOption,
} from "../battle-action-options.ts";
import type {
  BattleAttackOutcomePoint,
  BattleCreatureState,
  BattleHoleId,
  BattleShovePushOutcome,
  BattleState,
  BattleTargetSpatialFact,
  BattleWeaponMasteryDamageOutcome,
  BattleWeaponMasteryDamageOutcomePointSource,
  BattleOrdinaryHole,
  TriggeredUseFills,
} from "../battle-state-execution.ts";
import {
  applyWeaponMasteryPushOnHit,
  applyWeaponMasterySapOnHit,
  applyWeaponMasterySlowAfterDamage,
  applyWeaponMasteryToppleSavingThrow,
  selectedWeaponMasteryProperty,
  weaponMasteryPushCanMoveTarget,
} from "./attack-roll.ts";
import { CREATURE_ATTACK_TARGET } from "./statblock-attacks.ts";
import {
  triggeredUseDecision,
  triggeredUseDecisionHoleId,
  triggeredUseFillsAtPointIssue,
  triggeredUseFollowUpHoleKeys,
  type OfferedTriggeredUse,
  type TriggeredUseDecisionOutcome,
} from "./triggered-use-stage.ts";
import { weaponMasteryToppleSavingThrowHole } from "./weapon-mastery-topple-hole.ts";
import {
  WEAPON_MASTERY_PUSH_SUPPORT_PROFILE,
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

type WeaponMasteryUseInput = {
  readonly state: BattleState;
  readonly attacker: BattleCreatureState;
  readonly target: BattleCreatureState;
  readonly attack: SupportedAttackActionOption;
  readonly grantedBy: AttackGrant;
  readonly attackRollHoleId: BattleHoleId;
  readonly fills: TriggeredUseFills;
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

/** An offered mastery use, with the attack its mastery was selected for. */
type OfferedWeaponMasteryUse = OfferedTriggeredUse & {
  readonly selection: NonNullable<
    ReturnType<typeof selectedWeaponMasteryProperty>
  >;
};

function offeredWeaponMasteryUse(
  input: WeaponMasteryUseInput,
  supportProfile: WeaponMasteryPropertySupportProfile,
  point: BattleAttackOutcomePoint,
): OfferedWeaponMasteryUse | null {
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
        selection,
      };
}

/**
 * Push, Topple and Sap when the attack hits a creature. On a miss nothing is
 * offered, so a decision or save for this point is invalid. Push is offered
 * only against a creature it can move: one that is Large or smaller.
 */
export function resolveWeaponMasteryHitUses(
  input: WeaponMasteryUseInput & {
    readonly hit: boolean;
    readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
  },
): WeaponMasteryUsesResult<{
  readonly shovePushes: readonly BattleShovePushOutcome[];
}> {
  const point = {
    attackRollHoleId: input.attackRollHoleId,
    outcome: "attackHit",
  } as const satisfies BattleAttackOutcomePoint;
  const { push, topple } = offeredHitUses(input, point);
  const offered = [push, topple].flatMap((use) => (use === null ? [] : [use]));
  const toppleChoice = toppleSaveChoice(input, point, topple);
  const issue = triggeredUseFillsAtPointIssue(
    input.fills,
    point,
    offered,
    toppleChoice.tag === "use" ? [toppleChoice.saveHole.holeId] : [],
  );
  if (issue !== null) return { tag: "invalid", message: issue };
  const pushed = resolvePushUse(input, point, push);
  if (pushed.tag !== "ok") return pushed;
  const toppled = resolveToppleUse(
    { ...input, state: pushed.state },
    toppleChoice,
  );
  if (toppled.tag !== "ok") return toppled;
  return {
    tag: "ok",
    state: input.hit
      ? sapOnHit({ ...input, state: toppled.state })
      : toppled.state,
    shovePushes: pushed.shovePushes,
  };
}

/** The hit uses offered with a decision: Push and Topple. */
function offeredHitUses(
  input: Parameters<typeof resolveWeaponMasteryHitUses>[0],
  point: BattleAttackOutcomePoint,
): {
  readonly push: OfferedWeaponMasteryUse | null;
  readonly topple: OfferedWeaponMasteryUse | null;
} {
  if (!input.hit) return { push: null, topple: null };
  return {
    push: weaponMasteryPushCanMoveTarget(input.state, input.target)
      ? offeredWeaponMasteryUse(
          input,
          WEAPON_MASTERY_PUSH_SUPPORT_PROFILE,
          point,
        )
      : null,
    topple: offeredWeaponMasteryUse(
      input,
      WEAPON_MASTERY_TOPPLE_SUPPORT_PROFILE,
      point,
    ),
  };
}

/** Sap, which just happens on a hit. */
function sapOnHit(input: WeaponMasteryUseInput): BattleState {
  return applyWeaponMasterySapOnHit({
    state: input.state,
    attacker: participantAfterHitUses(input.state, input.attacker),
    target: participantAfterHitUses(input.state, input.target),
    attack: input.attack,
    grantedBy: input.grantedBy,
  });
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
  const decision = triggeredUseDecision(input.fills.decisions, point, push);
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

/** What the owner chose for an offered Topple: its save hole when used. */
type ToppleSaveChoice =
  | Extract<TriggeredUseDecisionOutcome, { readonly tag: "needsDecision" }>
  | {
      readonly tag: "use";
      readonly topple: OfferedWeaponMasteryUse;
      readonly saveHole: ReturnType<typeof triggeredUseFollowUpHoleKeys>;
    }
  | { readonly tag: "none" };

function toppleSaveChoice(
  input: Parameters<typeof resolveWeaponMasteryHitUses>[0],
  point: BattleAttackOutcomePoint,
  topple: OfferedWeaponMasteryUse | null,
): ToppleSaveChoice {
  if (topple === null) return { tag: "none" };
  const decision = triggeredUseDecision(input.fills.decisions, point, topple);
  if (decision.tag === "needsDecision") return decision;
  return decision.tag === "use"
    ? {
        tag: "use",
        topple,
        saveHole: triggeredUseFollowUpHoleKeys(
          point,
          topple.useRef,
          TOPPLE_SAVE_STEP,
        ),
      }
    : { tag: "none" };
}

function resolveToppleUse(
  input: Parameters<typeof resolveWeaponMasteryHitUses>[0],
  choice: ToppleSaveChoice,
): WeaponMasteryUsesResult<object> {
  if (choice.tag === "needsDecision") {
    return { tag: "needsHoles", holes: [choice.hole] };
  }
  if (choice.tag === "none") return { tag: "ok", state: input.state };
  const save = input.fills.savingThrows.find(
    (fill) => fill.holeId === choice.saveHole.holeId,
  );
  if (save !== undefined) {
    return applyWeaponMasteryToppleSavingThrow(
      input.state,
      input.attacker.combatantId,
      input.target.combatantId,
      save,
    );
  }
  return {
    tag: "needsHoles",
    holes: [
      weaponMasteryToppleSavingThrowHole({
        hole: choice.saveHole,
        state: input.state,
        attacker: participantAfterHitUses(input.state, input.attacker),
        target: participantAfterHitUses(input.state, input.target),
        attack: choice.topple.selection.attack,
      }),
    ],
  };
}

/**
 * Slow when the attack deals damage to the creature it hit. Damage of 0, or a
 * participant the damage removed, offers nothing.
 */
export function resolveWeaponMasteryDamageDealtUses(
  input: WeaponMasteryUseInput & { readonly damageAmount: number },
  fillScope: "attack" | "pendingOutcome" = "attack",
): WeaponMasteryUsesResult<object> {
  const point = {
    attackRollHoleId: input.attackRollHoleId,
    outcome: "attackDamageDealt",
  } as const satisfies BattleAttackOutcomePoint;
  const offered = offeredDamageDealtUse(input, point);
  if (
    fillScope === "pendingOutcome" &&
    input.fills.decisions.some(
      (fill) =>
        offered === null ||
        fill.holeId !== triggeredUseDecisionHoleId(point, offered.use.useRef),
    )
  ) {
    return {
      tag: "invalid",
      message:
        "Attack damage mastery accepts only its requested triggered use decision.",
    };
  }
  const issue = triggeredUseFillsAtPointIssue(
    input.fills,
    point,
    offered === null ? [] : [offered.use],
    [],
  );
  if (issue !== null) return { tag: "invalid", message: issue };
  if (offered === null) return { tag: "ok", state: input.state };
  const decision = triggeredUseDecision(
    input.fills.decisions,
    point,
    offered.use,
  );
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

export function weaponMasteryDamageOutcome(
  input: Omit<
    WeaponMasteryUseInput,
    "attack" | "grantedBy" | "attackRollHoleId"
  > & {
    readonly attack: BoundSupportedAttackActionOption;
  },
  source: BattleWeaponMasteryDamageOutcomePointSource,
): BattleWeaponMasteryDamageOutcome | undefined {
  const { attack } = input;
  if (
    attack.kind !== "weapon" ||
    offeredWeaponMasteryUse(
      { ...input, ...source },
      WEAPON_MASTERY_SLOW_SUPPORT_PROFILE,
      {
        attackRollHoleId: source.attackRollHoleId,
        outcome: "attackDamageDealt",
      },
    ) === null
  ) {
    return undefined;
  }
  return { ...source, attack };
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
  fills: TriggeredUseFills,
  attackRollHoleId: BattleHoleId,
): string | null {
  return triggeredUseFillsAtPointIssue(
    fills,
    { attackRollHoleId, outcome: "attackDamageDealt" },
    [],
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
