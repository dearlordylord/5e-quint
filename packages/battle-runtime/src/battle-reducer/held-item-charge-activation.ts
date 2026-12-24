// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.HELD_CHARGE_HEALING BATTLE.ITEM.HELD_CHARGE_SAVING_THROW BATTLE.ITEM.HELD_LAST_CHARGE_DESTRUCTION
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.held-charge-healing magic-item.held-charge-saving-throw magic-item.held-last-charge-destruction
import {
  canSpendAction,
  spendActivationResource,
} from "@dnd/shared-algebras/action-economy-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  resourceCount,
  type HeldOwnedItem,
  type ResourceCount,
} from "@dnd/shared/types";
import { Match, Result } from "effect";

import {
  type BattleActDiscoveryCandidate,
  type BattleFill,
  type BattleHole,
  type BattleResolutionResult,
  type BattleState,
  type BattleUnitFeatureRollHole,
  type CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import { characterHeldItemProcedureRef } from "../character-execution-queries.ts";
import {
  heldItemActivationOutcome,
  type HeldItemActivationOutcome,
} from "../held-item-activation-outcome.ts";
import type {
  BattleId,
  BattleProcedureExecutionRef,
  CombatantId,
} from "../identity.ts";
import {
  equivalentHeldItemChargePools,
  isHeldItemActivationPool,
  isIntactHeldItemPool,
  type HeldItemActivationPool,
  type HeldItemLastChargeDestruction,
} from "../held-item-charge-pool.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { effectiveHeldOwnedItem } from "./character-effective-loadout.ts";
import {
  combatantCanTakeActions,
  currentActorId,
} from "./creature-state-leaves.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";
import { healingDiceTotal } from "./healing-dice.ts";
import { applyHpHealing } from "./damage-apply.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-action-interdiction.ts";
import {
  heldItemSavingThrowEffect,
  heldItemSavingThrowHole,
} from "./held-item-saving-throw.ts";
import { stateWithCreature } from "./held-potion-outcome.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import {
  answersHeldItemRoll,
  heldItemRollIssue,
  lastChargeRollDestroysItem,
} from "./held-item-roll.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import { invalidResult } from "./result-helpers.ts";

type SharedChargePoolMechanics = HeldItemActivationPool["mechanics"];
type SharedChargeActivation = SharedChargePoolMechanics["activations"][number];
type HeldItemHealingAmount = Extract<
  HeldItemActivationOutcome,
  { readonly kind: "healing" }
>["amount"];

export type BattleHeldItemChargeActivationSubject = Extract<
  BattleSubject,
  { readonly tag: "runtimeCommand"; readonly command: "activateHeldItemCharge" }
>;

export function isHeldChargeActivationSubject(
  subject: BattleSubject,
): subject is BattleHeldItemChargeActivationSubject {
  return (
    subject.tag === "runtimeCommand" &&
    subject.command === "activateHeldItemCharge"
  );
}

export function heldChargeActivationSubmissionIssue(
  subject: BattleSubject,
  fills: readonly BattleFill[],
): string | null {
  return isHeldChargeActivationSubject(subject) && fills.length > 1
    ? "Answer only the current held item roll."
    : null;
}

type HeldChargeActivationAvailability = {
  readonly actor: CharacterBattleCreatureState;
  readonly item: HeldOwnedItem;
  readonly pool: HeldItemActivationPool;
  readonly remaining: ResourceCount;
  /** The item as the source of the effects its activations leave behind. */
  readonly procedureRef: BattleProcedureExecutionRef;
};

function heldChargeActivationAvailability(
  state: BattleState,
  actorId: CombatantId,
): HeldChargeActivationAvailability | undefined {
  const actor = state.combatants.get(actorId);
  if (!isCharacterBattleCreatureState(actor)) return undefined;
  if (!heldChargeMagicActionAvailable(state, actorId, actor)) return undefined;
  const item = effectiveHeldOwnedItem(state, actor);
  const pool = usableActivationPool(actor);
  if (item === undefined || pool === undefined) return undefined;
  const procedureRef = characterHeldItemProcedureRef(actor.origin.execution, {
    kind: "heldChargedItem",
    instanceId: item.instanceId,
  });
  return procedureRef === undefined
    ? undefined
    : {
        actor,
        item,
        pool,
        remaining: pool.disposition.remaining,
        procedureRef,
      };
}

type LiveActivationPool = Extract<
  HeldItemActivationPool,
  { readonly disposition: { readonly kind: "live" } }
>;

function usableActivationPool({
  origin: { heldItemChargePool: pool },
}: CharacterBattleCreatureState): LiveActivationPool | undefined {
  return pool !== undefined &&
    isHeldItemActivationPool(pool) &&
    isIntactHeldItemPool(pool) &&
    !("unattuned" in pool)
    ? pool
    : undefined;
}

function heldChargeMagicActionAvailable(
  state: BattleState,
  actorId: CombatantId,
  actor: CharacterBattleCreatureState,
): boolean {
  return (
    actorId === currentActorId(state) &&
    state.currentTurnStart === "started" &&
    combatantCanTakeActions(state, actor) &&
    canSpendAction(state.currentTurnResources, "magic") &&
    !combatantInsideActiveMagicSuppressionEmanation(state, actorId)
  );
}

/** An activation the holder can pay for, and what it does. */
type AffordableActivation = {
  readonly activation: SharedChargeActivation;
  readonly outcome: HeldItemActivationOutcome;
};

function affordableActivations({
  pool,
  remaining,
}: HeldChargeActivationAvailability): readonly AffordableActivation[] {
  return pool.mechanics.activations.flatMap((activation) => {
    const outcome = heldItemActivationOutcome(activation);
    return activation.chargeCost <= remaining && outcome !== undefined
      ? [{ activation, outcome }]
      : [];
  });
}

export function heldItemChargeActivationActs(
  state: BattleState,
  actorId: CombatantId,
  battleObserverSenses: BattleObserverSenses | undefined,
): readonly BattleActDiscoveryCandidate[] {
  const availability = heldChargeActivationAvailability(state, actorId);
  if (availability === undefined) return [];
  const { item } = availability;
  return affordableActivations(availability).flatMap((affordable) => {
    const question = activationQuestion(
      state,
      availability,
      affordable,
      battleObserverSenses,
    );
    return question === undefined
      ? []
      : [
          {
            subject: {
              tag: "runtimeCommand" as const,
              actorId,
              command: "activateHeldItemCharge" as const,
              instanceId: item.instanceId,
              activationId: affordable.activation.activationId,
            },
            initialHoles: [question.hole],
          },
        ];
  });
}

type HeldChargeRollPhase = "healing" | "savingThrow" | "destruction";

function heldChargeRollKey(input: {
  readonly battleId: BattleId;
  readonly round: BattleState["initiative"]["round"];
  readonly origin: CharacterBattleCreatureState["origin"];
  readonly instanceId: HeldOwnedItem["instanceId"];
  readonly poolId: SharedChargePoolMechanics["pool"]["poolId"];
  readonly activationId: SharedChargeActivation["activationId"];
  readonly remaining: ResourceCount;
  readonly phase: HeldChargeRollPhase;
}): string {
  const occurrence = JSON.stringify([
    input.battleId,
    input.round,
    input.origin.execution.scopeRef,
    input.instanceId,
    input.poolId,
    input.activationId,
    input.remaining,
  ]);
  return `battle:held-item-activation:${occurrence}:${input.phase}`;
}

function currentHeldChargeRollKey(
  state: BattleState,
  { actor, item, remaining }: HeldChargeActivationAvailability,
  activation: SharedChargeActivation,
  phase: HeldChargeRollPhase,
): string {
  return heldChargeRollKey({
    battleId: state.battleId,
    round: state.initiative.round,
    origin: actor.origin,
    instanceId: item.instanceId,
    poolId: activation.poolId,
    activationId: activation.activationId,
    remaining,
    phase,
  });
}

export function heldChargeDestructionOccurrenceMatches(
  battleId: BattleId,
  origin: CharacterBattleCreatureState["origin"],
  item: HeldOwnedItem,
  pool: HeldItemActivationPool,
): boolean {
  const { disposition } = pool;
  return (
    disposition.kind !== "destroyed" ||
    disposition.holeId ===
      heldChargeRollKey({
        battleId,
        round: disposition.round,
        origin,
        instanceId: item.instanceId,
        poolId: pool.mechanics.pool.poolId,
        activationId: disposition.activationId,
        remaining: disposition.preSpendRemaining,
        phase: "destruction",
      })
  );
}

/** What an activation asks first, and what the answer does once it is paid for. */
type ActivationQuestion = {
  readonly hole:
    | BattleUnitFeatureRollHole
    | NonNullable<ReturnType<typeof heldItemSavingThrowHole>>;
  readonly effectOf: (
    fill: BattleFill,
  ) => Result.Result<HeldItemActivationEffect, string>;
};

/** What it does to the battle, and to the holder, once the charges are spent. */
type HeldItemActivationEffect = (
  paid: BattleState,
  holder: CharacterBattleCreatureState,
) => BattleState;

/** The kinds of hole that an activation asks. */
export function heldChargeActivationAsks({
  kind,
}: Pick<BattleHole, "kind">): boolean {
  return kind === "rolledDice" || kind === "savingThrowOutcome";
}

/** Undefined when the activation has no creature to target. */
function activationQuestion(
  state: BattleState,
  available: HeldChargeActivationAvailability,
  { activation, outcome }: AffordableActivation,
  battleObserverSenses: BattleObserverSenses | undefined,
): ActivationQuestion | undefined {
  return Match.value(outcome).pipe(
    Match.when({ kind: "healing" }, ({ amount }) =>
      healingQuestion(state, available, activation, amount),
    ),
    Match.when({ kind: "savingThrow" }, (outcome) => {
      const save = {
        state,
        actorId: available.actor.combatantId,
        sourceProcedureRef: available.procedureRef,
        outcome,
        battleObserverSenses,
      };
      const hole = heldItemSavingThrowHole(
        save,
        currentHeldChargeRollKey(state, available, activation, "savingThrow"),
      );
      return hole === undefined
        ? undefined
        : {
            hole,
            effectOf: (fill: BattleFill) =>
              heldItemSavingThrowEffect(save, hole, fill),
          };
    }),
    Match.exhaustive,
  );
}

function healingQuestion(
  state: BattleState,
  available: HeldChargeActivationAvailability,
  activation: SharedChargeActivation,
  amount: HeldItemHealingAmount,
): ActivationQuestion {
  const key = currentHeldChargeRollKey(state, available, activation, "healing");
  const { dice, dieSize, flat = 0 } = amount;
  const hole: BattleUnitFeatureRollHole = {
    kind: "rolledDice",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `Held item self-healing for ${activation.chargeCost} charge(s) (${dice}d${dieSize}${amount.flat === undefined ? "" : ` + ${flat}`})`,
  };
  return {
    hole,
    effectOf: (fill) => {
      if (!answersHeldItemRoll(fill, hole))
        return Result.fail(
          "The roll does not answer this held item activation.",
        );
      const issue = heldItemRollIssue(fill, amount);
      return issue === null
        ? Result.succeed((paid, holder) =>
            stateWithCreature(
              paid,
              holder.combatantId,
              applyHpHealing(
                paid,
                holder,
                healingDiceTotal(holder, fill, amount) + flat,
              ),
            ),
          )
        : Result.fail(issue);
    },
  };
}

export function heldChargePaymentUnchanged(
  baseState: BattleState,
  currentState: BattleState,
  subject: BattleHeldItemChargeActivationSubject,
): boolean {
  const base = heldChargeActivationAvailability(baseState, subject.actorId);
  const current = heldChargeActivationAvailability(
    currentState,
    subject.actorId,
  );
  return (
    base !== undefined &&
    current !== undefined &&
    base.item.instanceId === subject.instanceId &&
    current.item.instanceId === subject.instanceId &&
    heldChargePaymentFactsMatch(base, current) &&
    baseState.initiative.round === currentState.initiative.round &&
    equivalentHeldItemChargePools(base.pool, current.pool)
  );
}

function heldChargePaymentFactsMatch(
  base: HeldChargeActivationAvailability,
  current: HeldChargeActivationAvailability,
): boolean {
  return (
    base.item.hand === current.item.hand &&
    base.actor.hp === current.actor.hp &&
    base.actor.origin.execution.scopeRef ===
      current.actor.origin.execution.scopeRef
  );
}

type HeldChargeResolutionInput = {
  readonly state: BattleState;
  readonly subject: BattleHeldItemChargeActivationSubject;
  readonly fills: readonly BattleFill[];
  readonly battleObserverSenses?: BattleObserverSenses;
};

export function resolveHeldItemChargeActivation(
  input: HeldChargeResolutionInput,
): BattleResolutionResult {
  const { state, subject } = input;
  const available = heldChargeActivationAvailability(state, subject.actorId);
  if (
    available === undefined ||
    available.item.instanceId !== subject.instanceId
  )
    return invalidResult(
      state,
      "staleSubject",
      "The held item is unavailable.",
    );
  const affordable = affordableActivations(available).find(
    ({ activation: { activationId } }) => activationId === subject.activationId,
  );
  const question =
    affordable &&
    activationQuestion(
      state,
      available,
      affordable,
      input.battleObserverSenses,
    );
  if (affordable === undefined || question === undefined)
    return invalidResult(
      state,
      "staleSubject",
      "The held item activation is unavailable.",
    );

  return resolveHeldItemChargeAnswers(
    input,
    available,
    affordable.activation,
    question,
  );
}

function resolveHeldItemChargeAnswers(
  { state, subject, fills }: HeldChargeResolutionInput,
  available: HeldChargeActivationAvailability,
  activation: SharedChargeActivation,
  { hole, effectOf }: ActivationQuestion,
): BattleResolutionResult {
  const [fill, destructionFill, ...extraFills] = fills;
  if (fill === undefined) return needsHolesResult(state, subject, [hole]);
  const effect =
    extraFills.length === 0
      ? effectOf(fill)
      : Result.fail(
          "A held item activation asks for nothing after its destruction roll.",
        );
  if (Result.isFailure(effect))
    return invalidResult(state, "invalidFill", effect.failure);
  return resolveHeldChargeSpend({
    state,
    subject,
    available,
    activation,
    destructionFill,
    effect: effect.success,
  });
}

function resolveHeldChargeSpend(input: {
  readonly state: BattleState;
  readonly subject: BattleHeldItemChargeActivationSubject;
  readonly available: HeldChargeActivationAvailability;
  readonly activation: SharedChargeActivation;
  readonly destructionFill: BattleFill | undefined;
  readonly effect: HeldItemActivationEffect;
}): BattleResolutionResult {
  const { state, subject, available, activation, destructionFill, effect } =
    input;
  const nextRemaining = resourceCount(
    available.remaining - activation.chargeCost,
  );
  const policy = available.pool.lastChargeDestruction;
  if (nextRemaining === 0 && policy !== undefined) {
    return resolveLastChargeRoll({
      state,
      subject,
      available,
      activation,
      policy,
      destructionFill,
      effect,
    });
  }
  if (destructionFill !== undefined)
    return invalidResult(
      state,
      "invalidFill",
      "This activation does not ask for a destruction roll.",
    );

  return settleHeldItemActivation(
    state,
    available.actor,
    {
      ...available.pool,
      disposition: { kind: "live", remaining: nextRemaining },
    },
    effect,
  );
}

function resolveLastChargeRoll(input: {
  readonly state: BattleState;
  readonly subject: BattleHeldItemChargeActivationSubject;
  readonly available: HeldChargeActivationAvailability;
  readonly activation: SharedChargeActivation;
  readonly policy: HeldItemLastChargeDestruction;
  readonly destructionFill: BattleFill | undefined;
  readonly effect: HeldItemActivationEffect;
}): BattleResolutionResult {
  const {
    state,
    subject,
    available,
    activation,
    policy,
    destructionFill,
    effect,
  } = input;
  const key = currentHeldChargeRollKey(
    state,
    available,
    activation,
    "destruction",
  );
  const hole: BattleUnitFeatureRollHole = {
    kind: "rolledDice",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `Held item last-charge destruction (1d${policy.die})`,
  };
  if (destructionFill === undefined)
    return needsHolesResult(state, subject, [hole]);
  const destroys = lastChargeRollDestroysItem(destructionFill, hole, policy);
  if (Result.isFailure(destroys))
    return invalidResult(state, "invalidFill", destroys.failure);

  const poolFacts = { ...available.pool, lastChargeDestruction: policy };
  const pool: HeldItemActivationPool = destroys.success
    ? {
        ...poolFacts,
        disposition: {
          kind: "destroyed",
          activationId: activation.activationId,
          round: state.initiative.round,
          preSpendRemaining: available.remaining,
          result: policy.destroyOn,
          holeId: hole.holeId,
        },
      }
    : {
        ...poolFacts,
        disposition: { kind: "live", remaining: resourceCount(0) },
      };
  return settleHeldItemActivation(state, available.actor, pool, effect);
}

function settleHeldItemActivation(
  state: BattleState,
  actor: CharacterBattleCreatureState,
  pool: HeldItemActivationPool,
  effect: HeldItemActivationEffect,
): BattleResolutionResult {
  const action = spendActivationResource(state.currentTurnResources, {
    kind: "action",
    action: "magic",
  });
  if (Result.isFailure(action))
    return invalidResult(
      state,
      "staleSubject",
      "The held item Magic action is unavailable.",
    );

  const debited: CharacterBattleCreatureState = {
    ...actor,
    origin: { ...actor.origin, heldItemChargePool: pool },
  };
  const next = effect(
    {
      ...stateWithCreature(state, actor.combatantId, debited),
      currentTurnResources: action.success,
    },
    debited,
  );
  return { tag: "resolved", state: next, snapshot: snapshotBattle(next) };
}
