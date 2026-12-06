// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.weapon-mastery-vex
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.WEAPON_MASTERY_VEX
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
import { Match } from "effect";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";
import {
  END_OF_NEXT_TURN_DURING_TURN,
  endOfNextTurnExpiration,
} from "./spell-end-target-state.ts";
import type { AttackGrant } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import type { SupportedAttackActionOption } from "../battle-action-options.ts";
import type {
  BattleAttackOutcomePoint,
  BattleCreatureState,
  BattleFill,
  BattleHoleId,
  BattleShovePushOutcome,
  BattleState,
  BattleTargetSpatialFact,
  TriggeredUseFills,
} from "../battle-state-execution.ts";
import { USE_OR_DECLINE_CHOICES } from "../battle-state-execution.ts";
import {
  applyWeaponMasteryPushOnHit,
  applyWeaponMasterySapOnHit,
  applyWeaponMasterySlowAfterDamage,
  applyWeaponMasteryToppleSavingThrow,
  selectedWeaponMasteryProperty,
  weaponMasteryPushCanMoveTarget,
} from "./attack-roll.ts";
import { CREATURE_ATTACK_TARGET } from "./statblock-attacks.ts";
import { savingThrowOutcomesThatStand } from "./d20-test-rolls-that-stand.ts";
import {
  afterFailedSave,
  offeredTriggeredUse,
  resolveTriggeredUsesAtPoint,
  withCombatantAtPoint,
  triggeredUseEntry,
  triggeredUseFillsAtPointIssue,
  triggeredUseFollowUp,
  triggeredUseFollowUpFill,
  tableFactsAtUse,
  type ChosenTriggeredUse,
  type OfferedTriggeredUse,
  type TriggeredUseBodyResult,
  type TriggeredUseQuestion,
  type TriggeredUseBodyEntry,
  type TriggeredUseFollowUp,
} from "./triggered-use-stage.ts";
import { weaponMasteryToppleSavingThrowHole } from "./weapon-mastery-topple-hole.ts";
import {
  WEAPON_MASTERY_PUSH_SUPPORT_PROFILE,
  WEAPON_MASTERY_SLOW_SUPPORT_PROFILE,
  WEAPON_MASTERY_TOPPLE_SUPPORT_PROFILE,
  WEAPON_MASTERY_VEX_SUPPORT_PROFILE,
  weaponMasteryExecutionPropertyForSupportProfile,
  type WeaponMasteryPropertySupportProfile,
} from "../unit-feature-execution-constants.ts";

/**
 * The Weapon Mastery properties as triggered uses (SRD 5.2.1 equipment.md,
 * Mastery Properties). Push, Topple and Slow say "you can", so each is offered
 * with a decision; Sap just happens. A weapon has one mastery property, so at
 * most one of them is offered at a point. The hit uses run on the attack's
 * hit-point stage (attack-hit-uses.ts) with the class features offered there.
 */

const TOPPLE_SAVE_STEP = "save";
const PUSH_FRESH_FACTS_STEP = "freshFacts";

export type WeaponMasteryUseInput = {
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
  | TriggeredUseQuestion;

/** The decision label for a mastery property's use: "Use" and its name. */
function weaponMasteryUseLabel(
  supportProfile: WeaponMasteryPropertySupportProfile,
): string {
  const property =
    weaponMasteryExecutionPropertyForSupportProfile(supportProfile);
  return `Use ${property.charAt(0).toUpperCase()}${property.slice(1)}`;
}

/** An offered mastery use, with the attack its mastery was selected for. */
type OfferedWeaponMasteryUse = OfferedTriggeredUse<
  typeof USE_OR_DECLINE_CHOICES
> & {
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
        ...offeredTriggeredUse({
          useRef: selection.procedureRef,
          actorId: input.attacker.combatantId,
          actsOn: [input.target.combatantId],
          label: weaponMasteryUseLabel(supportProfile),
        }),
        selection,
      };
}

/**
 * Push and Topple, offered when the attack hits a creature. Push is offered
 * only against a creature it can move: one that is Large or smaller.
 */
export function weaponMasteryHitUseEntries(
  input: WeaponMasteryUseInput & {
    readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
  },
  point: BattleAttackOutcomePoint,
): readonly TriggeredUseBodyEntry[] {
  const push = weaponMasteryPushCanMoveTarget(input.state, input.target)
    ? offeredWeaponMasteryUse(input, WEAPON_MASTERY_PUSH_SUPPORT_PROFILE, point)
    : null;
  const topple = offeredWeaponMasteryUse(
    input,
    WEAPON_MASTERY_TOPPLE_SUPPORT_PROFILE,
    point,
  );
  return [
    ...(push === null ? [] : [pushUseEntry(input, point, push)]),
    ...(topple === null ? [] : [toppleUseEntry(input, point, topple)]),
  ];
}

/**
 * Push: the target moves straight away from the attacker as the table's push
 * fact says. The attack's fact was given for where the creatures stood at the
 * hit; after a use ordered before Push moved either of them, Push asks for a
 * fresh one.
 */
function pushUseEntry(
  input: WeaponMasteryUseInput & {
    readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
  },
  point: BattleAttackOutcomePoint,
  push: OfferedWeaponMasteryUse,
): TriggeredUseBodyEntry {
  const freshFactsStep = triggeredUseFollowUp(
    point,
    push.useRef,
    PUSH_FRESH_FACTS_STEP,
    "targetChoice",
  );
  const pushWith = (
    followUps: readonly TriggeredUseFollowUp[],
    targetSpatialFacts: readonly BattleTargetSpatialFact[],
  ): ChosenTriggeredUse => ({
    followUps,
    run: (state) =>
      withParticipantsAtPoint(state, input, (attacker, target) => {
        const pushed = applyWeaponMasteryPushOnHit({
          state,
          attacker,
          target,
          attack: input.attack,
          grantedBy: input.grantedBy,
          targetSpatialFacts,
        });
        return pushed.tag === "ok"
          ? { ...pushed, movedCreatureIds: [] }
          : pushed;
      }),
  });
  return triggeredUseEntry(push, (_choice, earlier) =>
    Match.value(
      tableFactsAtUse({
        fills: input.fills,
        earlier,
        step: freshFactsStep,
        useRef: push.useRef,
        attackerId: input.attacker.combatantId,
        targetId: input.target.combatantId,
        label: "Push target, where does it go after the move?",
      }),
    ).pipe(
      Match.discriminator("tag")("atHit", () =>
        pushWith([], input.targetSpatialFacts),
      ),
      Match.discriminator("tag")("fresh", ({ facts }) =>
        pushWith([freshFactsStep], facts),
      ),
      Match.discriminator("tag")(
        "needsFacts",
        ({ hole }): ChosenTriggeredUse => ({
          followUps: [freshFactsStep],
          run: () => ({ tag: "needsHoles", holes: [hole] }),
        }),
      ),
      Match.discriminator("tag")(
        "invalid",
        ({ message }): ChosenTriggeredUse => ({
          followUps: [freshFactsStep],
          run: () => ({ tag: "invalid", message }),
        }),
      ),
      Match.exhaustive,
    ),
  );
}

/** Sap, which just happens when the attack hits a creature. */
export function weaponMasterySapOnHit(
  input: WeaponMasteryUseInput,
): WeaponMasteryUsesResult<{
  readonly shovePushes: readonly BattleShovePushOutcome[];
  readonly movedCreatureIds: readonly CombatantId[];
}> {
  return withParticipantsAtPoint(input.state, input, (attacker, target) => ({
    tag: "ok" as const,
    state: applyWeaponMasterySapOnHit({
      state: input.state,
      attacker,
      target,
      attack: input.attack,
      grantedBy: input.grantedBy,
    }),
    shovePushes: [],
    movedCreatureIds: [],
  }));
}

/** A step on the attacker and target as the uses before it left them. */
function withParticipantsAtPoint<
  Result extends TriggeredUseBodyResult = TriggeredUseBodyResult,
>(
  state: BattleState,
  input: Pick<WeaponMasteryUseInput, "attacker" | "target">,
  step: (attacker: BattleCreatureState, target: BattleCreatureState) => Result,
): Result | TriggeredUseQuestion {
  return withCombatantAtPoint(state, input.attacker.combatantId, (attacker) =>
    withCombatantAtPoint(state, input.target.combatantId, (target) =>
      step(attacker, target),
    ),
  );
}

/** Whether the creature Topple's save is for failed it. */
function toppledTargetFailedSave(
  save: Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>,
): boolean {
  return savingThrowOutcomesThatStand(save.value).outcomes.some(
    (outcome) => !outcome.succeeded,
  );
}

/** Topple: a chosen use asks for the target's Constitution save. */
function toppleUseEntry(
  input: WeaponMasteryUseInput,
  point: BattleAttackOutcomePoint,
  topple: OfferedWeaponMasteryUse,
): TriggeredUseBodyEntry {
  const saveHole = triggeredUseFollowUp(
    point,
    topple.useRef,
    TOPPLE_SAVE_STEP,
    "savingThrowOutcome",
  );
  return triggeredUseEntry(topple, () => ({
    followUps: [saveHole],
    run: (state) => {
      const save = triggeredUseFollowUpFill(input.fills, saveHole);
      if (save === undefined) {
        return withParticipantsAtPoint(
          state,
          input,
          (attacker, target): TriggeredUseQuestion => ({
            tag: "needsHoles",
            holes: [
              weaponMasteryToppleSavingThrowHole({
                hole: saveHole,
                state,
                attacker,
                target,
                attack: topple.selection.attack,
              }),
            ],
          }),
        );
      }
      const toppled = applyWeaponMasteryToppleSavingThrow(
        state,
        input.attacker.combatantId,
        input.target.combatantId,
        save,
      );
      if (toppled.tag !== "ok") return toppled;
      const done: TriggeredUseBodyResult = {
        tag: "ok",
        state: toppled.state,
        shovePushes: [],
        movedCreatureIds: [],
      };
      return toppledTargetFailedSave(save)
        ? afterFailedSave(done, input.target.combatantId)
        : done;
    },
  }));
}

/**
 * Slow when the attack deals damage to the creature it hit. Damage of 0, or a
 * participant the damage removed, offers nothing.
 */
export function resolveWeaponMasteryDamageDealtUses(
  input: WeaponMasteryUseInput & { readonly damageAmount: number },
): WeaponMasteryUsesResult<object> {
  const point = damageDealtPoint(input.attackRollHoleId);
  const offered = offeredDamageDealtUse(input, point);
  const result = resolveTriggeredUsesAtPoint({
    state: input.state,
    fills: input.fills,
    point,
    entries:
      offered === null
        ? []
        : [
            triggeredUseEntry(offered.use, () => ({
              followUps: [],
              run: (state) => ({
                tag: "ok",
                state: applyWeaponMasterySlowAfterDamage({
                  state,
                  attacker: offered.attacker,
                  target: offered.target,
                  attack: input.attack,
                  grantedBy: input.grantedBy,
                  damageAmount: input.damageAmount,
                }),
                shovePushes: [],
                movedCreatureIds: [],
              }),
            })),
          ],
  });
  return result.tag === "ok" ? { tag: "ok", state: result.state } : result;
}

type VexWeaponAttack = Pick<
  WeaponMasteryUseInput,
  "state" | "attack" | "grantedBy"
> & {
  readonly attackerId: CombatantId;
};

export function vexProcedureForWeaponAttack(input: VexWeaponAttack) {
  const attacker = input.state.combatants.get(input.attackerId);
  if (attacker === undefined) return undefined;
  return selectedWeaponMasteryProperty({
    ...input,
    attacker,
    target: CREATURE_ATTACK_TARGET,
    supportProfile: WEAPON_MASTERY_VEX_SUPPORT_PROFILE,
    event: "attackDamageDealt",
  })?.procedureRef;
}

export function stateAfterVexWeaponDamage(
  input: VexWeaponAttack & VexDamageTarget,
): BattleState {
  return stateAfterVexDamage({
    ...input,
    sourceProcedureRef: vexProcedureForWeaponAttack(input),
  });
}

type VexDamageTarget = {
  readonly targetId: CombatantId;
  readonly damageAmount: number;
};

export function stateAfterVexDamage({
  state,
  attackerId,
  targetId,
  damageAmount,
  sourceProcedureRef,
}: VexDamageTarget & {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef | undefined;
}): BattleState {
  if (sourceProcedureRef === undefined || damageAmount <= 0) return state;
  const attacker = state.combatants.get(attackerId);
  if (attacker === undefined || !state.combatants.has(targetId)) return state;
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: attacker,
    effect: {
      kind: "vexNextAttackRoll",
      sourceProcedureRef,
      sourceCombatantId: attackerId,
      targetId,
      expiresAt: endOfNextTurnExpiration(
        state,
        attackerId,
        END_OF_NEXT_TURN_DURING_TURN,
      ),
    },
  });
  const activeEffects = allocation.owner.activeEffects.filter(
    (effect) =>
      effect.kind !== "vexNextAttackRoll" || effect.targetId !== targetId,
  );
  return {
    ...state,
    combatants: new Map(state.combatants).set(attackerId, {
      ...allocation.owner,
      activeEffects: [...activeEffects, allocation.effect],
    }),
  };
}

/** Whether the attack's damage-dealt point offers a use (Slow) for this damage. */
export function weaponMasteryDamageDealtUseOffered(
  input: WeaponMasteryUseInput & { readonly damageAmount: number },
): boolean {
  return (
    offeredDamageDealtUse(input, damageDealtPoint(input.attackRollHoleId)) !==
    null
  );
}

function damageDealtPoint(
  attackRollHoleId: BattleHoleId,
): BattleAttackOutcomePoint {
  return { attackRollHoleId, outcome: "attackDamageDealt" };
}

/** The use offered at the damage-dealt point, with the participants it acts on. */
function offeredDamageDealtUse(
  input: WeaponMasteryUseInput & { readonly damageAmount: number },
  point: BattleAttackOutcomePoint,
): {
  readonly use: OfferedWeaponMasteryUse;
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
  );
}
