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
  BattleInterruptCheckpoint,
  BattleInterruptProcedureSelection,
  BattleResolutionInput,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import { interruptChoiceResponderId } from "../battle-state-execution.ts";
import type {
  BattleInterruptSubject,
  BattleSubject,
} from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import {
  attackHitDamageSpellInvocation,
  type AttackHitDamageSpellInvocation,
} from "./attack-hit-damage-spells.ts";
import { executableSpellProceduresForActor } from "./executable-spell-procedures.ts";
import { currentInterruptCheckpoint } from "./battle-snapshot.ts";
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
import { spellInvocationForInterruptChoice } from "./reducer-route-spell-query.ts";
import {
  combatantsActiveEffectsChanged,
  combatantsConcentrationChanged,
  combatantsConditionsChanged,
} from "./reducer-route-state-query.ts";
import { isEndTurnSubject } from "./reducer-route-subject-query.ts";
import { isCharacterBattleCreatureState } from "./creature-state-execution.ts";
import { isAttackHitDamageSpellInvocation } from "./spell-interrupt-procedure-kinds.ts";
import { triggeredUseDecisionHoleId } from "./triggered-use-stage.ts";

type AfterHitSpellChoice = Extract<
  BattleInterruptCheckpoint["choices"][number],
  { readonly kind: "nestedProcedure" }
> & {
  readonly subject: Extract<
    BattleInterruptSubject,
    { readonly command: "castAttackHitBonusActionSpell" }
  >;
};
type AfterHitSpellSelection = Extract<
  BattleInterruptProcedureSelection,
  { readonly kind: "castAttackHitBonusActionSpell" }
>;

export function afterHitSpellDiscoveryRoutesForResolution(
  result: BattleResolutionResult,
): BattleReducerRouteEvents | undefined {
  const discovery = afterHitSpellInterruptDiscovery(result);
  if (discovery === undefined) return undefined;

  const owners = new Set<BattleReducerRouteOwnerGroup>([
    "battleInterruptStack",
  ]);
  for (const choice of discovery.frame.choices) {
    if (!isAfterHitSpellChoice(choice)) {
      continue;
    }
    const invocation = spellInvocationForInterruptChoice(
      discovery.state,
      interruptChoiceResponderId(choice),
      choice.subject.procedureRef,
    );
    /* v8 ignore next -- @preserve -- Every admitted after-hit choice retains its executable procedure binding. */
    if (invocation === undefined) continue;
    addAfterHitSpellDiscoveryOwners(owners, invocation);
  }

  return nonEmptyRouteEvents(
    [...owners].map((owner) =>
      afterHitSpellDiscoverRoute(["interruptDecision"], owner),
    ),
  );
}

function afterHitSpellInterruptDiscovery(result: BattleResolutionResult):
  | {
      readonly frame: BattleInterruptCheckpoint;
      readonly state: BattleState;
    }
  | undefined {
  if (result.tag !== "needsHoles") return undefined;
  if (
    !battleReducerRouteHolesForResolution(result).includes("interruptDecision")
  ) {
    return undefined;
  }
  const frame = currentInterruptCheckpoint(result.state);
  return frame?.trigger === "attackHit" &&
    frame.choices.some(isAfterHitSpellChoice)
    ? { frame, state: result.state }
    : undefined;
}

function addAfterHitSpellDiscoveryOwners(
  owners: Set<BattleReducerRouteOwnerGroup>,
  invocation: NonNullable<ReturnType<typeof spellInvocationForInterruptChoice>>,
): void {
  const resourceTag = afterHitSpellResourceTag(invocation);
  if (resourceTag === "spellSlot") {
    owners.add("battleSpellSlotAndActionEconomy");
  }
  if (resourceTag === "spellAccessFreeCast") {
    owners.add("battleFeatureResource");
  }
}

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

export function afterHitSpellRouteForInterrupt(input: {
  readonly before: BattleState;
  readonly fill: Extract<BattleFill, { readonly kind: "interruptDecision" }>;
  readonly holes: readonly BattleReducerRouteHole[];
  readonly result: BattleResolutionResult;
}): BattleReducerRouteEvents | undefined {
  if (input.fill.value.kind !== "resolve") {
    return undefined;
  }
  const choice = input.fill.value.choice;
  if (!isAfterHitSpellSelection(choice)) {
    return undefined;
  }
  const selectedChoice =
    /* v8 ignore next -- @preserve -- Reducer route projection runs only while the admitted interrupt frame remains on the stack. */
    input.before.interruptStack.length === 0
      ? undefined
      : currentInterruptCheckpoint(input.before)?.choices.find(
          (candidate): candidate is AfterHitSpellChoice =>
            isAfterHitSpellChoice(candidate) &&
            candidate.subject.procedureRef === choice.procedureRef,
        );
  const invocation =
    /* v8 ignore next -- @preserve -- The selected after-hit choice is admitted from the same procedure binding retained by the frame. */
    selectedChoice === undefined
      ? undefined
      : spellInvocationForInterruptChoice(
          input.before,
          interruptChoiceResponderId(selectedChoice),
          selectedChoice.subject.procedureRef,
        );
  /* v8 ignore next -- @preserve -- The selected after-hit choice is admitted from the same procedure binding retained by the frame. */
  if (invocation === undefined) return undefined;

  const choiceFillKinds = choice.fills
    .map(battleReducerRouteFill)
    .filter((fill): fill is BattleReducerRouteFill => fill !== undefined);
  const hasSaveFill = choiceFillKinds.includes("savingThrowOutcome");
  const choiceHoles: readonly BattleReducerRouteHole[] = hasSaveFill
    ? ["savingThrowOutcome"]
    : input.holes;
  const choiceFill: BattleReducerRouteFill = hasSaveFill
    ? "savingThrowOutcome"
    : "interruptDecision";
  const route: BattleReducerRouteEvent[] = [
    afterHitSpellResolveRoute(
      "interruptDecision",
      choiceHoles,
      "battleInterruptStack",
    ),
  ];

  const resourceTag = afterHitSpellResourceTag(invocation);
  if (resourceTag === "spellSlot") {
    route.push(
      afterHitSpellDiscoverRoute(
        hasSaveFill ? ["savingThrowOutcome"] : ["interruptDecision"],
        "battleSpellSlotAndActionEconomy",
      ),
      afterHitSpellResolveRoute(
        choiceFill,
        input.holes,
        "battleSpellSlotAndActionEconomy",
      ),
    );
  }
  if (resourceTag === "spellAccessFreeCast") {
    route.push(
      afterHitSpellDiscoverRoute(
        hasSaveFill ? ["savingThrowOutcome"] : ["interruptDecision"],
        "battleFeatureResource",
      ),
      afterHitSpellResolveRoute(
        choiceFill,
        input.holes,
        "battleFeatureResource",
      ),
    );
  }
  if (invocation.procedure === "afterHitSaveGatedCondition") {
    if (
      input.result.tag !== "invalid" &&
      combatantsConditionsChanged(input.before, input.result.state)
    ) {
      route.push(
        afterHitSpellDiscoverRoute(
          ["savingThrowOutcome"],
          "battleConditionLifecycle",
        ),
        afterHitSpellResolveRoute(
          "savingThrowOutcome",
          input.holes,
          "battleConditionLifecycle",
        ),
      );
    }
    if (
      input.result.tag !== "invalid" &&
      combatantsConcentrationChanged(input.before, input.result.state)
    ) {
      route.push(
        afterHitSpellDiscoverRoute(
          ["savingThrowOutcome"],
          "battleConcentration",
        ),
        afterHitSpellResolveRoute(
          "savingThrowOutcome",
          input.holes,
          "battleConcentration",
        ),
      );
    }
  }
  if (input.holes.includes("rolledDice")) {
    route.push(afterHitSpellDiscoverRoute(input.holes, "battleHitPoint"));
  }

  return nonEmptyRouteEvents(route);
}

function afterHitSpellResourceTag(
  invocation: NonNullable<ReturnType<typeof spellInvocationForInterruptChoice>>,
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

function isAfterHitSpellChoice(
  choice: BattleInterruptCheckpoint["choices"][number],
): choice is AfterHitSpellChoice {
  return (
    choice.kind === "nestedProcedure" &&
    choice.subject.tag === "runtimeCommand" &&
    choice.subject.command === "castAttackHitBonusActionSpell"
  );
}

function isAfterHitSpellSelection(
  choice: BattleInterruptProcedureSelection,
): choice is AfterHitSpellSelection {
  return choice.kind === "castAttackHitBonusActionSpell";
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
    (effect.kind === "condition" && effect.turnStartDamage !== null)
  );
}

/**
 * The spell a weapon attack's fills take at its hit to join its damage
 * (Divine Smite, say): the attacker's spell whose use the fills decide "use"
 * at the attack's hit.
 */
export function afterHitDamageSpellTaken(
  state: BattleState,
  attackerId: CombatantId,
  fills: readonly BattleFill[],
): AttackHitDamageSpellInvocation | undefined {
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
    .filter(isAttackHitDamageSpellInvocation)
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

/**
 * The routes of a weapon attack's step at its hit that offers a spell whose
 * damage joins the attack's, or decides to cast one: the owners of the
 * spell's spend, and of its illumination for Shining Smite's shape, the
 * Reaction window its casting opens, and the damage roll it then joins.
 */
export function afterHitDamageSpellUseRouteForResolution(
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
  const cast = afterHitDamageSpellCastThisStep(
    input.state,
    input.subject.actorId,
    input.fills,
  );
  if (cast !== undefined) {
    return nonEmptyRouteEvents([
      ...[
        ...afterHitDamageSpellOwners(cast, input.state, result.state),
        ...(holes.includes("interruptDecision")
          ? ["battleInterruptStack" as const]
          : []),
      ].map((owner) =>
        afterHitSpellResolveRoute("triggeredUseDecision", holes, owner),
      ),
      ...(holes.includes("rolledDice")
        ? [afterHitSpellDiscoverRoute(holes, "battleHitPoint")]
        : []),
    ]);
  }
  const offered = new Set(
    afterHitDamageSpellsOffered(result).flatMap((invocation) =>
      afterHitDamageSpellOwners(invocation, null, null),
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
 * Bonus Action (an Attack action's, or a spell's like True Strike), the
 * attacks a spell whose damage joins the attack's can be cast at.
 */
function subjectMakesOwnTurnWeaponAttack(subject: BattleSubject): boolean {
  return (
    (subject.tag === "action" && subject.action === "attack") ||
    subject.tag === "actionSpell"
  );
}

/**
 * The spell this step decides to cast at the hit: one taken by the decisions
 * the step fills together (those after the attack's last other fill).
 */
function afterHitDamageSpellCastThisStep(
  state: BattleState,
  attackerId: CombatantId,
  fills: readonly BattleFill[],
): AttackHitDamageSpellInvocation | undefined {
  const trailingDecisionCount = [...fills]
    .reverse()
    .findIndex((fill) => fill.kind !== "triggeredUseDecision");
  const earlierFills = fills.slice(
    0,
    trailingDecisionCount === -1 ? 0 : fills.length - trailingDecisionCount,
  );
  return earlierFills.length === fills.length ||
    afterHitDamageSpellTaken(state, attackerId, earlierFills) !== undefined
    ? undefined
    : afterHitDamageSpellTaken(state, attackerId, fills);
}

/** The spells whose damage joins the attack's that the result asks about. */
function afterHitDamageSpellsOffered(
  result: Exclude<BattleResolutionResult, { readonly tag: "invalid" }>,
): readonly AttackHitDamageSpellInvocation[] {
  if (result.tag !== "needsHoles" || result.frontier.kind !== "holes") {
    return [];
  }
  return result.frontier.holes.flatMap((hole) => {
    if (hole.kind !== "triggeredUseDecision") return [];
    const invocation = attackHitDamageSpellInvocation(
      result.state,
      hole.actorId,
      hole.useRef,
    );
    return invocation === null ? [] : [invocation];
  });
}

/**
 * The owners of a spell cast at the hit: its spend's (a Spell Slot and the
 * Bonus Action, or a feature's free casting), and, for Shining Smite's shape,
 * its illumination's and Concentration's, which a casting names when it
 * changes them (`before` and `after`) and an offer always names.
 */
function afterHitDamageSpellOwners(
  invocation: AttackHitDamageSpellInvocation,
  before: BattleState | null,
  after: BattleState | null,
): readonly BattleReducerRouteOwnerGroup[] {
  const resourceTag = afterHitSpellResourceTag(invocation);
  const illuminationOwners: readonly BattleReducerRouteOwnerGroup[] =
    invocation.procedure !== "afterHitDamageAndIllumination"
      ? []
      : before === null || after === null
        ? ["battleActiveEffect", "battleConcentration"]
        : [
            ...(combatantsActiveEffectsChanged(before, after)
              ? (["battleActiveEffect"] as const)
              : []),
            ...(combatantsConcentrationChanged(before, after)
              ? (["battleConcentration"] as const)
              : []),
          ];
  return [
    ...(resourceTag === "spellSlot"
      ? (["battleSpellSlotAndActionEconomy"] as const)
      : []),
    ...(resourceTag === "spellAccessFreeCast"
      ? (["battleFeatureResource"] as const)
      : []),
    ...illuminationOwners,
  ];
}
