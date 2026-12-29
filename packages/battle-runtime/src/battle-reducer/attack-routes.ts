// KERNEL-COVERAGE: runtime-owner BATTLE.COMPOSITION.REDUCER_ROUTE_CONNECTOR

import type {
  BattleActDiscoveryCandidate,
  BattleFill,
  BattleResolutionInput,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import { ATTACK_OUTCOME_POINT_EVENTS } from "../battle-state-execution.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";
import type { BattleProcedureExecutionRef } from "../identity.ts";
import { WEAPON_MASTERY_PROPERTY_SUPPORT_PROFILES } from "../unit-feature-execution-constants.ts";
import { isTriggeredUseFillOf } from "./triggered-use-stage.ts";
import { afterHitDamageSpellTaken } from "./after-hit-spell-routes.ts";
import {
  attackActionOptionForSubject,
  weaponAttackUsesActiveSpellOverride,
} from "./attack-damage-apply.ts";
import {
  ATTACK_ROLL_REQUIRED_BEFORE_DAMAGE_MESSAGE,
  ATTACK_TARGET_REQUIRED_BEFORE_ROLL_OR_DAMAGE_MESSAGE,
} from "./attack-ordering-messages.ts";
import { WEAPON_MASTERY_CLEAVE_DECISION_HOLE_ID } from "./domain-constants.ts";
import {
  markedDamageRiderTransferRouteForResolution,
  markedDamageRiderWeaponAttackRouteForDiscoveredAct,
} from "./marked-damage-routes.ts";
import {
  charmSourceDamageBreakRouteForResolution,
  protectionCharmAttackRollModeRouteForResolution,
} from "./protection-charm-routes.ts";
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
  BattleReducerRouteSubjectFamily,
} from "./reducer-route-protocol.ts";
import {
  battleCombatantHasActiveEffectKind,
  combatantsActiveEffectsChanged,
} from "./reducer-route-state-query.ts";
import { battleHasWeaponDamageRiderHole } from "./weapon-spell-routes.ts";
type WeaponAttackResolutionSubject = Extract<
  BattleResolutionInput["subject"],
  { readonly tag: "action"; readonly action: "attack" }
>;

export function statBlockActionRouteForDiscoveredAct(
  state: BattleState,
  act: BattleActDiscoveryCandidate,
): BattleReducerRouteEvents | undefined {
  return isStatBlockActionRouteSubject(state, act.subject)
    ? [
        discoverBattleActsRoute(
          "statBlockAction",
          battleReducerRouteHoles(act.initialHoles),
          "battleStatBlockAction",
        ),
      ]
    : undefined;
}

export function weaponAttackRouteForDiscoveredAct(
  state: BattleState,
  act: BattleActDiscoveryCandidate,
): BattleReducerRouteEvents | undefined {
  if (!isWeaponAttackSubject(act.subject)) return undefined;
  const markedRoute = markedDamageRiderWeaponAttackRouteForDiscoveredAct(
    state,
    act,
  );
  const weaponRoute = discoverBattleActsRoute(
    "weaponAttack",
    battleReducerRouteHoles(act.initialHoles),
    "battleActionEconomy",
  );
  return markedRoute === undefined ? [weaponRoute] : [markedRoute, weaponRoute];
}

export function weaponAttackRouteForResolution(
  input: BattleResolutionInput,
  result: BattleResolutionResult,
): BattleReducerRouteEvents | undefined {
  if (!isWeaponAttackSubject(input.subject)) {
    return undefined;
  }

  const routeSubject = attackRouteSubject(input.state, input.subject);
  const fill = input.fills.at(-1);
  if (fill === undefined) {
    if (result.tag !== "invalid" || result.reason !== "staleSubject") {
      return undefined;
    }
    return [
      resolveBattleSubjectWithoutFillRoute(
        "weaponAttack",
        [],
        "battleHoleFrontier",
      ),
    ];
  }
  if (fill.kind === "attackDamageDisposition") {
    const transferRoute = markedDamageRiderTransferRouteForResolution({
      state: input.state,
      result,
      holes: [],
    });
    if (transferRoute !== undefined) {
      return transferRoute;
    }
  }
  const routeFill = battleReducerRouteFill(fill);
  if (routeFill === undefined) {
    return nonEmptyRouteEvents(
      charmSourceDamageBreakRouteForResolution(input, result),
    );
  }
  if (result.tag === "invalid") {
    return weaponAttackInvalidFillRoute(result, routeSubject, routeFill);
  }
  const holes =
    result.tag === "needsHoles"
      ? battleReducerRouteHolesForResolution(result)
      : [];
  const hostedRoute = weaponHostedAttackCompositionRouteForResolution({
    state: input.state,
    subject: input.subject,
    fill: routeFill,
    holes,
    result,
  });
  if (hostedRoute !== undefined) {
    return hostedRoute;
  }
  const event = (
    subject: BattleReducerRouteSubjectFamily,
    owner: BattleReducerRouteOwnerGroup,
  ): BattleReducerRouteEvent =>
    resolveBattleSubjectRoute(subject, routeFill, holes, owner);

  if (weaponMasteryCleaveRouteStarted(input.fills)) {
    return weaponMasteryCleaveRouteForResolution(input, result, event);
  }

  if (routeFill === "targetChoice") {
    return [
      event(routeSubject, "battleTargetSelection"),
      ...protectionCharmAttackRollModeRouteForResolution(input, result),
    ];
  }
  if (routeFill !== "rolledDice") {
    return weaponAttackOutcomeRoute(
      routeFill,
      holes,
      routeSubject,
      event,
      hasWeaponMasteryUseRoute(input, result),
    );
  }

  const weaponDamageRoute = event(routeSubject, "battleHitPoint");
  const routeTail: BattleReducerRouteEvent[] = [];
  if (
    afterHitDamageSpellTaken(
      input.state,
      input.subject.actorId,
      input.fills,
    ) !== undefined
  ) {
    routeTail.push(event("afterHitSpell", "battleHitPoint"));
  }
  routeTail.push(...charmSourceDamageBreakRouteForResolution(input, result));
  if (holes.includes("unitFeatureDecision")) {
    routeTail.push(
      resolveBattleSubjectWithoutFillRoute(
        "weaponMasteryProperty",
        holes,
        "battleFeatureResource",
      ),
    );
  } else if (combatantsActiveEffectsChanged(input.state, result.state)) {
    routeTail.push(
      resolveBattleSubjectWithoutFillRoute(
        "weaponMasteryProperty",
        holes,
        "battleActiveEffect",
      ),
    );
  }
  if (
    input.state.interruptStack.at(-1)?.kind === "replayContinuation" &&
    result.tag === "resolved"
  ) {
    routeTail.push(
      resolveBattleSubjectWithoutFillRoute(
        "interruptStackResume",
        [],
        "battleInterruptStack",
      ),
    );
  }
  return [weaponDamageRoute, ...routeTail];
}

function weaponHostedAttackCompositionRouteForResolution(input: {
  readonly state: BattleState;
  readonly subject: WeaponAttackResolutionSubject;
  readonly fill: BattleReducerRouteFill;
  readonly holes: readonly BattleReducerRouteHole[];
  readonly result: Exclude<BattleResolutionResult, { readonly tag: "invalid" }>;
}): BattleReducerRouteEvents | undefined {
  const selectedAttack = attackActionOptionForSubject(
    input.state,
    input.subject,
  );
  const heldWeaponSubject =
    selectedAttack !== undefined &&
    weaponAttackUsesActiveSpellOverride(
      input.state,
      input.subject.actorId,
      selectedAttack,
    )
      ? "heldWeaponActiveEffect"
      : undefined;
  const hasMarkedDamageRider = battleCombatantHasActiveEffectKind(
    input.state,
    input.subject.actorId,
    "spellMarkedDamageRider",
  );
  const hasWeaponDamageRider =
    selectedAttack?.kind === "weapon" &&
    battleCombatantHasActiveEffectKind(
      input.state,
      input.subject.actorId,
      "spellWeaponDamageRider",
    );
  if (
    heldWeaponSubject === undefined &&
    !hasMarkedDamageRider &&
    !hasWeaponDamageRider
  ) {
    return undefined;
  }

  const route: BattleReducerRouteEvent[] = [];
  if (input.fill === "targetChoice") {
    if (hasMarkedDamageRider && input.result.tag === "needsHoles") {
      route.push(
        resolveBattleSubjectRoute(
          "markedDamageRiderEffect",
          input.fill,
          input.holes,
          "battleTargetSelection",
        ),
      );
    }
    if (heldWeaponSubject !== undefined && input.result.tag === "needsHoles") {
      route.push(
        discoverBattleActsRoute(
          heldWeaponSubject,
          input.holes,
          "battleActiveEffect",
        ),
      );
    }
    return nonEmptyRouteEvents(route);
  }

  if (input.fill === "attackRoll") {
    if (hasMarkedDamageRider) {
      route.push(
        resolveBattleSubjectRoute(
          "markedDamageRiderEffect",
          input.fill,
          input.holes,
          "battleAttackRoll",
        ),
      );
    }
    if (heldWeaponSubject !== undefined) {
      route.push(
        resolveBattleSubjectRoute(
          heldWeaponSubject,
          input.fill,
          input.holes,
          "battleAttackRoll",
        ),
      );
      if (input.result.tag === "needsHoles") {
        route.push(
          discoverBattleActsRoute(
            heldWeaponSubject,
            input.holes,
            "battleActiveEffect",
          ),
        );
      }
    }
    if (battleHasWeaponDamageRiderHole(input.result)) {
      route.push(
        discoverBattleActsRoute(
          "weaponDamageRider",
          input.holes,
          "battleActiveEffect",
        ),
      );
    }
    return nonEmptyRouteEvents(route);
  }

  if (input.fill === "rolledDice") {
    if (heldWeaponSubject !== undefined) {
      route.push(
        resolveBattleSubjectRoute(
          heldWeaponSubject,
          input.fill,
          input.holes,
          "battleHitPoint",
        ),
      );
    }
    if (hasMarkedDamageRider) {
      route.push(
        resolveBattleSubjectRoute(
          "markedDamageRiderEffect",
          input.fill,
          input.holes,
          "battleHitPoint",
        ),
      );
      route.push(
        ...(markedDamageRiderTransferRouteForResolution({
          state: input.state,
          result: input.result,
          holes: input.holes,
        }) ?? []),
      );
    }
    if (hasWeaponDamageRider) {
      route.push(
        resolveBattleSubjectRoute(
          "weaponDamageRider",
          input.fill,
          input.holes,
          "battleHitPoint",
        ),
      );
    }
    return nonEmptyRouteEvents(route);
  }

  return undefined;
}

function weaponAttackInvalidFillRoute(
  result: Extract<BattleResolutionResult, { readonly tag: "invalid" }>,
  subject: BattleReducerRouteSubjectFamily,
  routeFill: BattleReducerRouteFill,
): BattleReducerRouteEvents | undefined {
  const holes = weaponAttackOrderingInvalidHoles(result, routeFill);
  if (holes !== undefined) {
    return [
      resolveBattleSubjectRoute(
        subject,
        routeFill,
        holes,
        "battleHoleFrontier",
      ),
    ];
  }
  if (routeFill !== "targetChoice") {
    return undefined;
  }
  return [
    resolveBattleSubjectRoute(
      subject,
      routeFill,
      ["targetChoice"],
      "battleTargetSelection",
    ),
  ];
}

function weaponAttackOrderingInvalidHoles(
  result: Extract<BattleResolutionResult, { readonly tag: "invalid" }>,
  routeFill: BattleReducerRouteFill,
): readonly ["targetChoice"] | readonly ["attackRoll"] | undefined {
  if (
    result.reason === "invalidFill" &&
    result.message === ATTACK_TARGET_REQUIRED_BEFORE_ROLL_OR_DAMAGE_MESSAGE &&
    routeFill === "attackRoll"
  ) {
    return ["targetChoice"] as const;
  }
  if (
    result.reason === "invalidFill" &&
    result.message === ATTACK_ROLL_REQUIRED_BEFORE_DAMAGE_MESSAGE &&
    routeFill === "rolledDice"
  ) {
    return ["attackRoll"] as const;
  }
  return undefined;
}

function hasWeaponMasteryUseRoute(
  input: BattleResolutionInput,
  result: Exclude<BattleResolutionResult, { readonly tag: "invalid" }>,
): boolean {
  if (input.subject.tag !== "action") return false;
  const actor = input.state.combatants.get(input.subject.actorId);
  if (!isCharacterBattleCreatureState(actor)) return false;
  return actor.origin.execution.procedureBindings.some((binding) => {
    if (
      binding.procedure.kind !== "unitSupportProfile" ||
      typeof binding.procedure.execution !== "object"
    )
      return false;
    const executionKind = binding.procedure.execution.kind;
    return (
      WEAPON_MASTERY_PROPERTY_SUPPORT_PROFILES.some(
        (profile) => profile === executionKind,
      ) && attackRouteConcernsUse(input, result, binding.procedureRef)
    );
  });
}

function attackRouteConcernsUse(
  input: BattleResolutionInput,
  result: Exclude<BattleResolutionResult, { readonly tag: "invalid" }>,
  useRef: BattleProcedureExecutionRef,
): boolean {
  const fill = input.fills.at(-1);
  if (fill?.kind === "simultaneousEffectOrder") {
    return fill.value.effects.some(
      (effect) => effect.kind === "triggeredUse" && effect.useRef === useRef,
    );
  }
  const roll = input.fills
    .slice()
    .reverse()
    .find((candidate) => candidate.kind === "attackRoll");
  if (fill !== undefined && roll !== undefined && fill.kind !== "attackRoll") {
    return ATTACK_OUTCOME_POINT_EVENTS.some((outcome) =>
      isTriggeredUseFillOf(
        fill,
        { attackRollHoleId: roll.holeId, outcome },
        useRef,
      ),
    );
  }
  return pendingAttackUseRefs(result).includes(useRef);
}

function pendingAttackUseRefs(
  result: Exclude<BattleResolutionResult, { readonly tag: "invalid" }>,
): readonly BattleProcedureExecutionRef[] {
  if (result.tag !== "needsHoles" || result.frontier.kind !== "holes")
    return [];
  return result.frontier.holes.flatMap((hole) => {
    if (hole.kind === "triggeredUseDecision") return [hole.useRef];
    if (hole.kind === "simultaneousEffectOrder") {
      return hole.effects.flatMap((effect) =>
        effect.kind === "triggeredUse" ? [effect.useRef] : [],
      );
    }
    return [];
  });
}

/**
 * The route of an attack's roll and of the Triggered Uses it offers: a use's
 * order and decision are the feature's, and Topple's saving throw changes
 * conditions.
 */
function weaponAttackOutcomeRoute(
  routeFill: BattleReducerRouteFill,
  holes: readonly BattleReducerRouteHole[],
  routeSubject: BattleReducerRouteSubjectFamily,
  event: (
    subject: BattleReducerRouteSubjectFamily,
    owner: BattleReducerRouteOwnerGroup,
  ) => BattleReducerRouteEvent,
  hasWeaponMasteryUse: boolean,
): BattleReducerRouteEvents | undefined {
  const useSubject = hasWeaponMasteryUse
    ? "weaponMasteryProperty"
    : routeSubject;
  if (routeFill === "attackRoll") {
    return holes.includes("triggeredUseDecision") ||
      holes.includes("simultaneousEffectOrder")
      ? [event(useSubject, "battleFeatureResource")]
      : [event(routeSubject, "battleAttackRoll")];
  }
  if (
    routeFill === "triggeredUseDecision" ||
    routeFill === "simultaneousEffectOrder"
  ) {
    return [event(useSubject, "battleFeatureResource")];
  }
  if (routeFill === "savingThrowOutcome") {
    return [event(useSubject, "battleConditionLifecycle")];
  }
  return undefined;
}

function weaponMasteryCleaveRouteStarted(
  fills: readonly BattleFill[],
): boolean {
  return fills.some(
    (fill) =>
      fill.kind === "unitFeatureDecision" &&
      fill.holeId === WEAPON_MASTERY_CLEAVE_DECISION_HOLE_ID,
  );
}

function weaponMasteryCleaveRouteForResolution(
  input: BattleResolutionInput,
  result: Exclude<BattleResolutionResult, { readonly tag: "invalid" }>,
  event: (
    subject: BattleReducerRouteSubjectFamily,
    owner: BattleReducerRouteOwnerGroup,
  ) => BattleReducerRouteEvent,
): BattleReducerRouteEvents | undefined {
  const fill = input.fills.at(-1);
  if (fill === undefined) {
    return undefined;
  }
  const routeFill = battleReducerRouteFill(fill);
  if (routeFill === "unitFeatureDecision") {
    return [event("weaponMasteryProperty", "battleFeatureResource")];
  }
  if (routeFill === "targetChoice") {
    return [event("weaponMasteryProperty", "battleTargetSelection")];
  }
  if (routeFill === "attackRoll") {
    return [event("weaponMasteryProperty", "battleAttackRoll")];
  }
  if (routeFill !== "rolledDice" || result.tag !== "resolved") {
    return undefined;
  }
  return [
    event("weaponMasteryProperty", "battleHitPoint"),
    resolveBattleSubjectWithoutFillRoute(
      "weaponMasteryProperty",
      [],
      "battleFeatureResource",
    ),
  ];
}

export function isWeaponAttackSubject(
  subject: BattleResolutionInput["subject"],
): subject is WeaponAttackResolutionSubject {
  return subject.tag === "action" && subject.action === "attack";
}

function isStatBlockActionRouteSubject(
  state: BattleState,
  subject: BattleResolutionInput["subject"],
): boolean {
  if (subject.tag !== "action") {
    return false;
  }
  if (subject.action !== "attack" && subject.action !== "multiattack") {
    return false;
  }
  return state.combatants.get(subject.actorId)?.origin.kind === "statBlock";
}

function attackRouteSubject(
  state: BattleState,
  subject: BattleResolutionInput["subject"],
): "statBlockAction" | "weaponAttack" {
  return isStatBlockActionRouteSubject(state, subject)
    ? "statBlockAction"
    : "weaponAttack";
}

export function battleActionRouteForResolution(
  input: BattleResolutionInput,
  result: BattleResolutionResult,
): BattleReducerRouteEvent | undefined {
  if (input.subject.tag === "runtimeCommand") {
    if (input.subject.command !== "endTurn") {
      return undefined;
    }
    if (input.fills.length !== 0) {
      return undefined;
    }
    return resolveBattleSubjectWithoutFillRoute(
      "battleAction",
      [],
      "battleActionEconomy",
    );
  }
  if (
    input.subject.tag !== "action" ||
    input.subject.action !== "multiattack" ||
    !isStatBlockActionRouteSubject(input.state, input.subject) ||
    input.fills.length !== 0
  ) {
    return undefined;
  }
  if (
    result.tag !== "resolved" &&
    (result.tag !== "invalid" || result.reason !== "staleSubject")
  ) {
    return undefined;
  }
  return resolveBattleSubjectWithoutFillRoute(
    "statBlockAction",
    [],
    "battleStatBlockAction",
  );
}
