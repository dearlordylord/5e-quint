import { Match } from "effect";
import { spellActiveEffectExecutionRef } from "../effect-execution-ref.ts";
import {
  givesCondition,
  isConditionActiveEffectEndingBy,
} from "../active-effect/condition-ledger.ts";
import type {
  AdmittedBattleResolutionInput,
  BattleActDiscoveryCandidate,
  BattleActiveEffect,
  BattleFill,
  BattleResolutionInput,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { BattleSpellProcedureExecution } from "../character-execution-queries.ts";
import type { CombatantId } from "../identity.ts";
import {
  attackHitDamageSpellInvocation,
  type AttackHitDamageSpellInvocation,
} from "./attack-hit-damage-spells.ts";
import {
  attackHitEffectSpellInvocation,
  type AttackHitEffectSpellInvocation,
} from "./attack-hit-effect-spells.ts";
import { executableSpellProceduresForActor } from "./executable-spell-procedures.ts";
import {
  battleReducerRouteFill,
  battleReducerRouteHoles,
  battleReducerRouteHolesForResolution,
  discoverBattleActsRoute,
  nonEmptyRouteEvents,
  resolveBattleSubjectRoute,
  resolveBattleSubjectWithoutFillRoute,
} from "./reducer-route-builders.ts";
import type {
  BattleReducerRouteEvent,
  BattleReducerRouteEvents,
  BattleReducerRouteFill,
  BattleReducerRouteHole,
  BattleReducerRouteOwnerGroup,
} from "./reducer-route-protocol.ts";
import {
  combatantsActiveEffectsChanged,
  combatantsConcentrationChanged,
  combatantsConditionsChanged,
} from "./reducer-route-state-query.ts";
import { isEndTurnSubject } from "./reducer-route-subject-query.ts";
import { isCharacterBattleCreatureState } from "./creature-state-execution.ts";
import {
  isAttackHitDamageSpellInvocation,
  isAttackHitEffectSpellInvocation,
} from "./spell-interrupt-procedure-kinds.ts";
import {
  isTriggeredUseFillOf,
  triggeredUseDecisionHoleId,
} from "./triggered-use-stage.ts";

export function afterHitSpellDiscoveryRoutesForDiscoveredAct(
  state: BattleState,
  act: BattleActDiscoveryCandidate,
): BattleReducerRouteEvents | undefined {
  if (isAfterHitSpellConcentrationTeardownSubject(state, act.subject)) {
    return [
      afterHitSpellDiscoverRoute(
        battleReducerRouteHoles(act.initialHoles),
        "battleConcentration",
      ),
      afterHitSpellDiscoverRoute(
        battleReducerRouteHoles(act.initialHoles),
        "battleActiveEffect",
      ),
    ];
  }
  if (!isAfterHitEscapeAbilityCheckSubject(state, act.subject)) {
    return undefined;
  }
  const holes = battleReducerRouteHoles(act.initialHoles);
  return nonEmptyRouteEvents([
    afterHitSpellDiscoverRoute(holes, "battleAbilityCheck"),
    afterHitSpellDiscoverRoute(holes, "battleConditionLifecycle"),
    afterHitSpellDiscoverRoute(holes, "battleConcentration"),
  ]);
}

function afterHitSpellResourceTag(
  invocation: AttackHitSpellInvocation,
): "spellSlot" | "spellAccessFreeCast" | undefined {
  if (!("resource" in invocation)) return undefined;
  if (invocation.resource.tag === "spellSlot") return "spellSlot";
  return invocation.resource.tag === "spellAccessFreeCast"
    ? "spellAccessFreeCast"
    : undefined;
}

export function afterHitSpellEscapeRouteForResolution(
  input: AdmittedBattleResolutionInput,
  result: BattleResolutionResult,
): BattleReducerRouteEvents | undefined {
  if (!isAfterHitEscapeAbilityCheckSubject(input.state, input.subject)) {
    return undefined;
  }
  if (result.tag === "invalid") {
    return undefined;
  }
  const fill = input.fills.at(-1);
  const routeFill =
    fill === undefined ? undefined : battleReducerRouteFill(fill);
  if (routeFill !== "abilityCheck") {
    return undefined;
  }
  const holes =
    result.tag === "needsHoles"
      ? battleReducerRouteHolesForResolution(result)
      : [];
  const route: BattleReducerRouteEvent[] = [
    afterHitSpellResolveRoute(routeFill, holes, "battleAbilityCheck"),
  ];
  if (combatantsConditionsChanged(input.state, result.state)) {
    route.push(
      afterHitSpellResolveRoute(routeFill, holes, "battleConditionLifecycle"),
    );
  }
  if (combatantsConcentrationChanged(input.state, result.state)) {
    route.push(
      afterHitSpellResolveRoute(routeFill, holes, "battleConcentration"),
    );
  }
  return nonEmptyRouteEvents(route);
}

function isAfterHitEscapeAbilityCheckSubject(
  state: BattleState,
  subject: BattleResolutionInput["subject"],
): boolean {
  if (subject.tag !== "action" || subject.action !== "escapeSpellRestraint") {
    return false;
  }
  const target = state.combatants.get(subject.targetId);
  return (
    target?.activeEffects.some(
      (effect) =>
        isConditionActiveEffectEndingBy(effect, "escape") &&
        spellActiveEffectExecutionRef(effect) === subject.effectRef &&
        givesCondition(effect, "restrained") &&
        effect.turnStartDamage !== null &&
        effect.end.escape.kind === "abilityCheck",
    ) ?? false
  );
}

function isAfterHitSpellConcentrationTeardownSubject(
  state: BattleState,
  subject: BattleResolutionInput["subject"],
): boolean {
  if (
    subject.tag !== "runtimeCommand" ||
    subject.command !== "endConcentration"
  ) {
    return false;
  }
  const actor = state.combatants.get(subject.actorId);
  const concentration = actor?.concentration ?? null;
  if (concentration === null) {
    return false;
  }
  return [...state.combatants.values()].some((combatant) =>
    combatant.activeEffects.some(
      (effect) =>
        effect.kind === "afterHitDamageAndIllumination" &&
        effect.sourceProcedureRef === concentration.sourceProcedureRef &&
        effect.sourceCombatantId === subject.actorId,
    ),
  );
}

function afterHitSpellDiscoverRoute(
  holes: readonly BattleReducerRouteHole[],
  owner: BattleReducerRouteOwnerGroup,
): BattleReducerRouteEvent {
  return discoverBattleActsRoute("afterHitSpell", holes, owner);
}

function afterHitSpellResolveRoute(
  fill: BattleReducerRouteFill,
  holes: readonly BattleReducerRouteHole[],
  owner: BattleReducerRouteOwnerGroup,
): BattleReducerRouteEvent {
  return resolveBattleSubjectRoute("afterHitSpell", fill, holes, owner);
}

function afterHitSpellResolveWithoutFillRoute(
  holes: readonly BattleReducerRouteHole[],
  owner: BattleReducerRouteOwnerGroup,
): BattleReducerRouteEvent {
  return resolveBattleSubjectWithoutFillRoute("afterHitSpell", holes, owner);
}

export function afterHitSpellConcentrationTeardownRoutes(input: {
  readonly state: BattleState;
  readonly subject: BattleResolutionInput["subject"];
  readonly holes: readonly BattleReducerRouteHole[];
}): BattleReducerRouteEvents | undefined {
  if (
    !isAfterHitSpellConcentrationTeardownSubject(input.state, input.subject)
  ) {
    return undefined;
  }
  return [
    afterHitSpellResolveWithoutFillRoute(input.holes, "battleConcentration"),
    afterHitSpellResolveWithoutFillRoute(input.holes, "battleActiveEffect"),
  ];
}

export function afterHitSpellTurnBoundaryRouteForResolution(
  input: AdmittedBattleResolutionInput,
  result: BattleResolutionResult,
): BattleReducerRouteEvents | undefined {
  if (!isEndTurnSubject(input.subject)) {
    return undefined;
  }
  if (!battleHasAfterHitTurnBoundaryEffects(input.state)) {
    return undefined;
  }
  if (result.tag === "invalid") {
    return undefined;
  }

  const fill = input.fills.at(-1);
  const holes =
    result.tag === "needsHoles"
      ? battleReducerRouteHolesForResolution(result)
      : [];
  if (fill === undefined) {
    return holes.length === 0
      ? undefined
      : [afterHitSpellDiscoverRoute(holes, "battleActiveEffect")];
  }

  const routeFill = battleReducerRouteFill(fill);
  if (routeFill === "rolledDice") {
    const nextHoles =
      result.tag === "resolved" &&
      battleHasAfterHitEscapeAbilityCheck(result.state)
        ? (["abilityCheck"] as const)
        : holes;
    return [afterHitSpellResolveRoute(routeFill, nextHoles, "battleHitPoint")];
  }
  if (routeFill === "savingThrowOutcome") {
    return [
      afterHitSpellResolveRoute(
        "rolledDice",
        ["savingThrowOutcome"],
        "battleHitPoint",
      ),
      afterHitSpellResolveRoute(routeFill, holes, "battleActiveEffect"),
    ];
  }
  return undefined;
}

function battleHasAfterHitTurnBoundaryEffects(state: BattleState): boolean {
  return [...state.combatants.values()].some((combatant) =>
    combatant.activeEffects.some(isAfterHitTurnBoundaryEffect),
  );
}

function battleHasAfterHitEscapeAbilityCheck(state: BattleState): boolean {
  return [...state.combatants.values()].some((combatant) =>
    combatant.activeEffects.some(
      (effect) =>
        isAfterHitTurnBoundaryEffect(effect) &&
        isConditionActiveEffectEndingBy(effect, "escape") &&
        effect.end.escape.kind === "abilityCheck",
    ),
  );
}

function isAfterHitTurnBoundaryEffect(effect: BattleActiveEffect): boolean {
  return (
    (effect.kind === "spellTurnStartDamageAndSave" &&
      effect.source === "afterHitTimedDamageAndSave") ||
    (effect.kind === "condition" &&
      effect.turnStartDamage !== null &&
      effect.turnStartDamage.castOn !== null)
  );
}

/** A spell cast at a weapon attack's hit by a use there. */
type AttackHitSpellInvocation =
  | AttackHitDamageSpellInvocation
  | AttackHitEffectSpellInvocation;

/**
 * The spell a weapon attack's fills take at its hit (Divine Smite, Ensnaring
 * Strike): the attacker's spell whose use the fills decide "use" at the
 * attack's hit.
 */
function afterHitSpellTaken(
  state: BattleState,
  attackerId: CombatantId,
  fills: readonly BattleFill[],
): AttackHitSpellInvocation | undefined {
  const attackRoll = fills.find((fill) => fill.kind === "attackRoll");
  const attacker = state.combatants.get(attackerId);
  if (attackRoll === undefined || !isCharacterBattleCreatureState(attacker)) {
    return undefined;
  }
  const point = {
    attackRollHoleId: attackRoll.holeId,
    outcome: "attackHit",
  } as const;
  return executableSpellProceduresForActor(state, attacker)
    .filter(isAttackHitSpellInvocation)
    .find((invocation) =>
      fills.some(
        (fill) =>
          fill.kind === "triggeredUseDecision" &&
          fill.value === "use" &&
          fill.holeId ===
            triggeredUseDecisionHoleId(point, invocation.sourceProcedureRef),
      ),
    );
}

/** The spell whose damage joins the attack's that the fills take at its hit (a smite). */
export function afterHitDamageSpellTaken(
  state: BattleState,
  attackerId: CombatantId,
  fills: readonly BattleFill[],
): AttackHitDamageSpellInvocation | undefined {
  const taken = afterHitSpellTaken(state, attackerId, fills);
  return taken !== undefined && isAttackHitDamageSpellInvocation(taken)
    ? taken
    : undefined;
}

function isAttackHitSpellInvocation(
  invocation: BattleSpellProcedureExecution,
): invocation is AttackHitSpellInvocation {
  return (
    isAttackHitDamageSpellInvocation(invocation) ||
    isAttackHitEffectSpellInvocation(invocation)
  );
}

/**
 * The routes of a weapon attack's step at its hit that offers a spell cast
 * there, or decides to cast one: the owners of the spell's spend, of its
 * illumination for Shining Smite's shape and of its condition for Ensnaring
 * Strike's, the Reaction window its casting opens, and the damage roll a
 * smite then joins.
 */
export function afterHitSpellUseRouteForResolution(
  input: BattleResolutionInput,
  result: BattleResolutionResult,
): BattleReducerRouteEvents | undefined {
  if (
    !subjectMakesOwnTurnWeaponAttack(input.subject) ||
    result.tag === "invalid"
  ) {
    return undefined;
  }
  const holes =
    result.tag === "needsHoles"
      ? battleReducerRouteHolesForResolution(result)
      : [];
  const cast = afterHitSpellCastThisStep(
    input.state,
    input.subject.actorId,
    input.fills,
  );
  const lastFill = routeFillOf(input.fills.at(-1));
  if (cast !== undefined && lastFill !== undefined) {
    return nonEmptyRouteEvents([
      ...[
        ...afterHitSpellOwners(cast, input.state, result.state),
        ...(holes.includes("interruptDecision")
          ? ["battleInterruptStack" as const]
          : []),
      ].map((owner) => afterHitSpellResolveRoute(lastFill, holes, owner)),
      ...(holes.includes("rolledDice")
        ? [afterHitSpellDiscoverRoute(holes, "battleHitPoint")]
        : []),
    ]);
  }
  const offered = new Set(
    afterHitSpellsOffered(result).flatMap((invocation) =>
      afterHitSpellOwners(invocation, null, null),
    ),
  );
  return nonEmptyRouteEvents(
    [...offered].map((owner) =>
      afterHitSpellDiscoverRoute(["triggeredUseDecision"], owner),
    ),
  );
}

/**
 * A subject whose weapon attack its actor makes with something other than a
 * Bonus Action (an Attack action's, Nick's extra attack as part of it, or a
 * spell's like True Strike), the attacks a spell whose damage joins the
 * attack's can be cast at.
 */
function subjectMakesOwnTurnWeaponAttack(subject: BattleSubject): boolean {
  return (
    (subject.tag === "action" && subject.action === "attack") ||
    subject.tag === "attackActionOffHandAttack" ||
    subject.tag === "actionSpell"
  );
}

function routeFillOf(
  fill: BattleFill | undefined,
): BattleReducerRouteFill | undefined {
  return fill === undefined ? undefined : battleReducerRouteFill(fill);
}

/**
 * The spell this step casts at the hit, or decides to: the spell the fills
 * take, when the step answers its decision or one of its follow-ups.
 */
function afterHitSpellCastThisStep(
  state: BattleState,
  attackerId: CombatantId,
  fills: readonly BattleFill[],
): AttackHitSpellInvocation | undefined {
  const taken = afterHitSpellTaken(state, attackerId, fills);
  const attackRoll = fills.find((fill) => fill.kind === "attackRoll");
  if (taken === undefined || attackRoll === undefined) return undefined;
  const point = {
    attackRollHoleId: attackRoll.holeId,
    outcome: "attackHit",
  } as const;
  return attackHitStepFills(fills).some((fill) =>
    isTriggeredUseFillOf(fill, point, taken.sourceProcedureRef),
  )
    ? taken
    : undefined;
}

/**
 * The fills of the step that gave the last fill: the decisions it fills
 * together (holes a point asks together), or its one other answer (a use's
 * follow-up, or the table's facts for a casting's window, each asked alone).
 */
function attackHitStepFills(
  fills: readonly BattleFill[],
): readonly BattleFill[] {
  if (fills.at(-1)?.kind !== "triggeredUseDecision") return fills.slice(-1);
  let start = fills.length - 1;
  while (fills[start - 1]?.kind === "triggeredUseDecision") start -= 1;
  return fills.slice(start);
}

/** The spells cast at the hit that the result asks about. */
function afterHitSpellsOffered(
  result: Exclude<BattleResolutionResult, { readonly tag: "invalid" }>,
): readonly AttackHitSpellInvocation[] {
  if (result.tag !== "needsHoles" || result.frontier.kind !== "holes") {
    return [];
  }
  return result.frontier.holes.flatMap((hole) => {
    if (hole.kind !== "triggeredUseDecision") return [];
    const invocation =
      attackHitDamageSpellInvocation(result.state, hole.actorId, hole.useRef) ??
      attackHitEffectSpellInvocation(result.state, hole.actorId, hole.useRef);
    return invocation === null ? [] : [invocation];
  });
}

/**
 * The owners of a spell cast at the hit: its spend's (a Spell Slot and the
 * Bonus Action, or a feature's free casting), and its effect's: for Shining
 * Smite's shape its illumination's and Concentration's, and for Ensnaring
 * Strike's its condition's and Concentration's, which a casting names when it
 * changes them (`before` and `after`) and an offer always names.
 */
function afterHitSpellOwners(
  invocation: AttackHitSpellInvocation,
  before: BattleState | null,
  after: BattleState | null,
): readonly BattleReducerRouteOwnerGroup[] {
  const resourceTag = afterHitSpellResourceTag(invocation);
  const effectOwners = afterHitSpellEffectOwners(invocation).filter(
    (owner) =>
      before === null ||
      after === null ||
      AFTER_HIT_SPELL_EFFECT_CHANGED[owner](before, after),
  );
  return [
    ...(resourceTag === "spellSlot"
      ? (["battleSpellSlotAndActionEconomy"] as const)
      : []),
    ...(resourceTag === "spellAccessFreeCast"
      ? (["battleFeatureResource"] as const)
      : []),
    ...effectOwners,
  ];
}

/** The owners of what a spell cast at the hit does besides its spend. */
type AfterHitSpellEffectOwner =
  | "battleActiveEffect"
  | "battleConcentration"
  | "battleConditionLifecycle";

const AFTER_HIT_SPELL_EFFECT_CHANGED: Readonly<
  Record<
    AfterHitSpellEffectOwner,
    (before: BattleState, after: BattleState) => boolean
  >
> = {
  battleActiveEffect: combatantsActiveEffectsChanged,
  battleConcentration: combatantsConcentrationChanged,
  battleConditionLifecycle: combatantsConditionsChanged,
};

function afterHitSpellEffectOwners(
  invocation: AttackHitSpellInvocation,
): readonly AfterHitSpellEffectOwner[] {
  return Match.value(invocation.procedure).pipe(
    Match.withReturnType<readonly AfterHitSpellEffectOwner[]>(),
    Match.when("afterHitDamageAndIllumination", () => [
      "battleActiveEffect",
      "battleConcentration",
    ]),
    Match.when("afterHitSaveGatedCondition", () => [
      "battleConditionLifecycle",
      "battleConcentration",
    ]),
    Match.when("afterHitDamage", () => []),
    Match.when("afterHitTimedDamageAndSave", () => []),
    Match.exhaustive,
  );
}
