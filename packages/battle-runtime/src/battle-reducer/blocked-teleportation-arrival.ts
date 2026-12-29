// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.ACCOMPANIED_TELEPORTATION
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-accompanied-teleportation
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
//
// SRD 5.2.1, spells.md, "Dimension Door": "If you, the other creature, or both
// would arrive in a space occupied by a creature or completely filled by one or
// more objects, you and any creature traveling with you each take 4d6 Force
// damage, and the teleportation fails." The spell damages them at the same
// time, so it rolls once for both, and the caster, whose turn it is, says who
// takes the damage first (rules-glossary.md, "Simultaneous Effects"; ASSUMPTIONS.md
// A172).
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { damageAmount as toDamageAmount } from "@dnd/shared/types";

import type { BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import type {
  BattleFill,
  BattleHoleId,
  BattleResolutionResult,
  BattleSimultaneousDamageOrderHole,
  BattleSpellDamageRollHole,
  BattleState,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import type { SpellAccompaniedTeleportation } from "../procedure-execution/spell-execution-vocabulary.ts";
import { SPELL_CAST_REACTION_FACTS_HOLE_ID } from "./battle-runtime-protocol.ts";
import {
  damageRollAdjustmentRefusal,
  applyAvailableSourceDamageRollPenalty,
  applyAvailableSpellDamageReduction,
  damageAmountByTypeEntriesToMap,
  damageByTypeWithCurseDamage,
  damageTakenByTarget,
  sourceDamageRollPenaltyRollForDamageRoll,
  spellDamageReductionRollForTarget,
} from "./damage-helpers.ts";
import {
  damageApplicationAnswers,
  fillsAnswerDistinctHoles,
  fillsOfKind,
} from "./damage-lifecycle-answers.ts";
import { resolveDamageRelationshipApplication } from "./damage-relationship-decisions.ts";
import { rolledDiceFillForHole } from "./fill-hole-protocol.ts";
import { openAfterDamageSequenceInterruptWindow } from "./interrupt-execution.ts";
import {
  laterSpellDamageRollHole,
  laterSpellDamageRollIssue,
  laterSpellRolledDamage,
  type LaterSpellDamageRoll,
} from "./later-spell-damage.ts";
import { listsEachOnce } from "./lists-each-once.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { reactionSpellTargetFactsForAfterDamage } from "./reaction-triggered-spells.ts";
import { invalidResult } from "./result-helpers.ts";
import { currentTurnAnchor } from "./spell-casting-turn.ts";
import { spellCurseDamageTo } from "./spell-curse-damage.ts";
import { resolvedSpellDamageApplication } from "./spells-damage-fills.ts";
import { saveGatedConditionDamageOccurrenceKeyForHoleTarget } from "./staged-condition-repeat-save.ts";

type RolledDiceFill = Extract<BattleFill, { readonly kind: "rolledDice" }>;
type RolledDamage = ReturnType<typeof laterSpellRolledDamage>;
type DamageByType = Parameters<typeof damageTakenByTarget>[2];

type BlockedArrivalInput = {
  /** The battle the cast started from, which its questions are asked in. */
  readonly opening: BattleState;
  /** The battle with the cast's action and slot spent. */
  readonly cast: BattleState;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
  readonly handledInterruptTrigger: BattleInterruptTrigger | undefined;
  /** Whose turn it is, too: the battle doesn't let the spell be readied. */
  readonly casterId: CombatantId;
  readonly companionId: CombatantId | null;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly damage: SpellAccompaniedTeleportation["blockedArrivalDamage"];
  readonly teleportationHoleId: BattleHoleId;
  readonly spatialFacts: readonly BattleTargetSpatialFact[];
};

/** What still has to be answered, or an answer that can't be right. */
type Unanswered =
  | {
      readonly tag: "needsHoles";
      readonly holes: Parameters<typeof needsHolesResult>[2];
    }
  | { readonly tag: "invalid"; readonly message: string };
type Step<T> = ({ readonly tag: "ok" } & T) | Unanswered;

const UNEXPECTED_FILL = {
  tag: "invalid",
  message:
    "Fills must answer the questions of the teleportation and its blocked arrival's damage.",
} as const satisfies Unanswered;

/** The battle after some travellers' damage, and what that asked. */
type Damaged = {
  readonly state: BattleState;
  readonly answeredHoleIds: readonly BattleHoleId[];
  readonly events: readonly {
    readonly damagedId: CombatantId;
    readonly damageAmount: number;
  }[];
};

function damageRoll(input: BlockedArrivalInput): LaterSpellDamageRoll {
  return {
    source: {
      sourceCombatantId: input.casterId,
      sourceProcedureRef: input.sourceProcedureRef,
      castOn: currentTurnAnchor(input.opening),
    },
    damage: input.damage,
    targetIds: travellerIds(input),
  };
}

function travellerIds({
  casterId,
  companionId,
}: BlockedArrivalInput): readonly CombatantId[] {
  return companionId === null ? [casterId] : [casterId, companionId];
}

function damageRollHole(input: BlockedArrivalInput): BattleSpellDamageRollHole {
  const { expr, damageType } = input.damage;
  const key = `battle:spell:blocked-teleportation-arrival-damage:${JSON.stringify(
    [input.casterId, input.sourceProcedureRef],
  )}`;
  return laterSpellDamageRollHole<BattleSpellDamageRollHole>(
    input.opening,
    damageRoll(input),
    {
      kind: "rolledDice",
      holeId: holeId(key),
      holeInstanceKey: holeInstanceKey(key),
      label: `Blocked arrival ${damageType} damage (${expr.dice}d${expr.dieSize})`,
      sourceProcedureRef: input.sourceProcedureRef,
      critical: false,
    },
  );
}

type DamageOrder = {
  readonly travellerIds: readonly CombatantId[];
  readonly holeIds: readonly BattleHoleId[];
};

/** Who takes the damage first: the caster's to say when somebody travels along. */
function damageOrder(input: BlockedArrivalInput): Step<DamageOrder> {
  const { casterId, companionId, sourceProcedureRef } = input;
  if (companionId === null)
    return { tag: "ok", travellerIds: [casterId], holeIds: [] };
  const key = `battle:spell:blocked-teleportation-arrival-damage-order:${JSON.stringify(
    [casterId, sourceProcedureRef],
  )}`;
  const hole: BattleSimultaneousDamageOrderHole = {
    kind: "simultaneousDamageOrder",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: "Choose who takes the blocked arrival's damage first",
    sourceProcedureRef,
    actorId: casterId,
    damagedIds: [casterId, companionId],
  };
  const fill = fillsOfKind(input.fills, "simultaneousDamageOrder").find(
    (order) => order.holeId === hole.holeId,
  );
  if (fill === undefined) return { tag: "needsHoles", holes: [hole] };
  const { damagedIds } = fill.value;
  return listsEachOnce(damagedIds, hole.damagedIds)
    ? { tag: "ok", travellerIds: damagedIds, holeIds: [hole.holeId] }
    : {
        tag: "invalid",
        message: "The damage order must list each traveller once.",
      };
}

/** Nobody teleports, and each traveller takes the spell's one damage roll. */
export function resolveBlockedTeleportationArrival(
  input: BlockedArrivalInput,
): BattleResolutionResult {
  const { opening, subject, casterId, spatialFacts } = input;
  const damaged = damageTravellers(input);
  if (damaged.tag === "needsHoles")
    return needsHolesResult(opening, subject, damaged.holes);
  if (damaged.tag === "invalid")
    return invalidResult(opening, "invalidFill", damaged.message);
  return openAfterDamageSequenceInterruptWindow({
    subject,
    state: damaged.state,
    events: damaged.events.map(({ damagedId, damageAmount }) => ({
      damageSourceId: casterId,
      damagedId,
      damageAmount: toDamageAmount(damageAmount),
      reactionSpellTargetFacts: reactionSpellTargetFactsForAfterDamage({
        facts: spatialFacts,
        damagedId,
        damageSourceId: casterId,
      }),
    })),
    objectDamages: [],
    objectIgnitions: [],
    droppedObjects: [],
    handledInterruptTrigger: input.handledInterruptTrigger,
  });
}

/**
 * Damages the travellers in the caster's order, each on the battle the damage
 * before left: a Warding Bond between them ends when its caster drops to 0 Hit
 * Points, so the order can change what the other takes.
 */
function damageTravellers(input: BlockedArrivalInput): Step<Damaged> {
  const { opening, fills } = input;
  const rolls = fillsOfKind(fills, "rolledDice");
  const hole = damageRollHole(input);
  const roll = rolledDiceFillForHole(rolls, hole);
  if (roll === undefined) return { tag: "needsHoles", holes: [hole] };
  const rollIssue = laterSpellDamageRollIssue(opening, damageRoll(input), roll);
  if (rollIssue !== null) return { tag: "invalid", message: rollIssue };
  const penalized = penalizedDamage(input, rolls, roll);
  if (penalized.tag !== "ok") return penalized;
  const order = damageOrder(input);
  if (order.tag !== "ok") return order;
  let damaged: Damaged = {
    state: input.cast,
    answeredHoleIds: [
      SPELL_CAST_REACTION_FACTS_HOLE_ID,
      input.teleportationHoleId,
      roll.holeId,
      ...penalized.holeIds,
      ...order.holeIds,
    ],
    events: [],
  };
  for (const travellerId of order.travellerIds) {
    const next = damageTraveller(input, roll, penalized, damaged, travellerId);
    if (next.tag !== "ok") return next;
    damaged = next;
  }
  return fillsAnswerDistinctHoles(fills, damaged.answeredHoleIds)
    ? { tag: "ok", ...damaged }
    : UNEXPECTED_FILL;
}

type PenalizedDamage = {
  readonly damageByType: DamageByType;
  readonly curseDamage: RolledDamage["curseDamage"];
  readonly holeIds: readonly BattleHoleId[];
};

/** The one roll's damage, after what lowers the caster's damage rolls. */
function penalizedDamage(
  input: BlockedArrivalInput,
  rolls: readonly RolledDiceFill[],
  roll: RolledDiceFill,
): Step<PenalizedDamage> {
  const { opening } = input;
  const caster = opening.combatants.get(input.casterId);
  const { rolledDamage, curseDamage } = laterSpellRolledDamage(
    opening,
    damageRoll(input),
    roll,
  );
  const rolled = damageAmountByTypeEntriesToMap([
    { damageType: input.damage.damageType, amount: rolledDamage },
  ]);
  const penaltyRoll = sourceDamageRollPenaltyRollForDamageRoll(
    rolls,
    caster,
    rolled,
    roll.holeId,
  );
  const penalized = applyAvailableSourceDamageRollPenalty(
    caster,
    rolled,
    roll.holeId,
    penaltyRoll,
  );
  if (penalized.tag !== "ok") return unansweredDamageChange(penalized);
  return {
    tag: "ok",
    damageByType: penalized.damageByType,
    curseDamage,
    holeIds: rollHoleIds(penaltyRoll),
  };
}

/** The roll that changes the damage, asked, or one its die can't make, refused. */
function unansweredDamageChange(
  change: Exclude<
    ReturnType<
      | typeof applyAvailableSourceDamageRollPenalty
      | typeof applyAvailableSpellDamageReduction
    >,
    { readonly tag: "ok" }
  >,
): Unanswered {
  return change.tag === "needsHoles"
    ? change
    : {
        tag: "invalid",
        message: damageRollAdjustmentRefusal(change, UNEXPECTED_FILL.message),
      };
}

function rollHoleIds(
  roll: RolledDiceFill | undefined,
): readonly BattleHoleId[] {
  return roll === undefined ? [] : [roll.holeId];
}

function damageTraveller(
  input: BlockedArrivalInput,
  roll: RolledDiceFill,
  { damageByType, curseDamage }: PenalizedDamage,
  { state, answeredHoleIds, events }: Damaged,
  travellerId: CombatantId,
): Step<Damaged> {
  const { fills, casterId } = input;
  const traveller = state.combatants.get(travellerId);
  /* v8 ignore start -- @preserve -- Malformed internal state: the caster acts in this battle, the companion was checked to be on its battlefield, and one traveller's damage removes no other combatant. */
  if (traveller === undefined) return UNEXPECTED_FILL;
  /* v8 ignore stop -- @preserve */
  const withCurses = damageByTypeWithCurseDamage(
    state,
    damageByType,
    spellCurseDamageTo(curseDamage, travellerId),
  );
  const reductionRoll = spellDamageReductionRollForTarget(
    fillsOfKind(fills, "rolledDice"),
    traveller,
    withCurses,
  );
  const reduced = applyAvailableSpellDamageReduction(
    traveller,
    withCurses,
    reductionRoll,
  );
  if (reduced.tag !== "ok") return unansweredDamageChange(reduced);
  const taken = damageTakenByTarget(
    state,
    reduced.target,
    reduced.damageByType,
  );
  const lifecycle = damageApplicationAnswers({
    state,
    fills,
    target: reduced.target,
    damageAmount: taken.damageAmount,
    damageSourceId: casterId,
    damageOccurrenceKey: saveGatedConditionDamageOccurrenceKeyForHoleTarget({
      holeId: roll.holeId,
      targetId: travellerId,
    }),
  });
  if (lifecycle.tag !== "ok") return lifecycle;
  const applied = resolveDamageRelationshipApplication({
    application: resolvedSpellDamageApplication(
      state,
      {
        ...taken,
        targetId: travellerId,
        spellDamageReductionConsumption: reduced.consumption,
      },
      false,
      {
        ...lifecycle.answers,
        damageSourceId: casterId,
        spatialFacts: input.spatialFacts,
      },
    ),
    damageEventHoleId: roll.holeId,
    fills,
    scope: { kind: "targets", targetIds: travellerIds(input) },
  });
  if (applied.tag !== "ok") return applied;
  return {
    tag: "ok",
    state: applied.state,
    answeredHoleIds: [
      ...answeredHoleIds,
      ...rollHoleIds(reductionRoll),
      ...lifecycle.holeIds,
      ...applied.consumedFills.map((fill) => fill.holeId),
    ],
    events: [
      ...events,
      { damagedId: travellerId, damageAmount: taken.damageAmount },
    ],
  };
}
