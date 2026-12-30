import { isReadiedWeaponChangeActionSubject } from "../battle-subjects.ts";
// KERNEL-COVERAGE: runtime-owner BATTLE.REACTION.OFFER_DECLINE_RESUME

import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  attackExecutionSelectionForOption,
  boundAttackExecutionSelectionMatchesOption,
  attackExecutionSelectionIdentitiesEqual,
} from "../battle-action-options.ts";
import type { BattleReadyResponse } from "../battle-subjects.ts";
import {
  sameBattleSubject,
  type BattleReadyActionSubject,
} from "../battle-subjects.ts";
import type {
  BattleActDiscoveryCandidate,
  BattleFill,
  BattleReadyDeclarationHole,
  BattleState,
} from "../battle-state-execution.ts";
import { attackActionOptionsForActor } from "./attack-damage-apply.ts";
import { combatantCanMoveInState } from "./movement-speed.ts";
import type { CombatantId } from "../identity.ts";
import { optionalProperty } from "../optional-property.ts";
import type { BoundSupportedAttackActionOption } from "../battle-action-options.ts";
import { attackTargetChoices } from "./hole-helpers.ts";
import { mistCloudFormSubjectIssue } from "./mist-cloud-form.ts";
import { isObjectInteractionSubject } from "./object-interaction.ts";

export const READY_DECLARATION_HOLE_ID = holeId("battle:ready:declaration");
export const READY_DECLARATION_HOLE_INSTANCE = holeInstanceKey(
  "battle:ready:declaration",
);

/** What the creature can Ready: some of what it could do now. */
export function readyResponseChoices(
  state: BattleState,
  actorId: CombatantId,
  candidates: readonly BattleActDiscoveryCandidate[],
): readonly BattleReadyResponse[] {
  const responses = candidates.flatMap((candidate): BattleReadyResponse[] => {
    const subject = candidate.subject;
    if (mistCloudFormSubjectIssue(state, subject) !== null) return [];
    if (
      subject.tag === "action" &&
      subject.actorId === actorId &&
      subject.action === "attack"
    ) {
      return [
        {
          kind: "attack",
          selection:
            subject.attackAbility === undefined
              ? {
                  procedureRef: subject.procedureRef,
                  statBlockDamageSelection: subject.statBlockDamageSelection,
                  ...optionalProperty(
                    "statBlockAttackType",
                    subject.statBlockAttackType,
                  ),
                  ...optionalProperty(
                    "attackDamageType",
                    subject.attackDamageType,
                  ),
                }
              : {
                  procedureRef: subject.procedureRef,
                  attackAbility: subject.attackAbility,
                  attackDamageType: subject.attackDamageType,
                  ...optionalProperty("weaponDelivery", subject.weaponDelivery),
                  ...optionalProperty(
                    "ammunitionMagicBonus",
                    subject.ammunitionMagicBonus,
                  ),
                },
        },
      ];
    }
    const actionSubject = readyActionSubject(subject);
    return actionSubject === null
      ? []
      : [{ kind: "action", subject: actionSubject }];
  });
  const actions = [...responses, ...readiedFirstAid(state, actorId)];
  const withMovement = combatantCanMoveInState(state, actorId)
    ? [{ kind: "movement" as const }, ...actions]
    : actions;
  return withMovement.filter(
    (candidate, index) =>
      withMovement.findIndex((other) =>
        readyResponsesEqual(candidate, other),
      ) === index,
  );
}

/** Help can be readied for a creature that has yet to fall. */
function readiedFirstAid(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleReadyResponse[] {
  const subject = {
    tag: "action",
    actorId,
    action: "tendFallenCreature",
  } as const;
  return mistCloudFormSubjectIssue(state, subject) === null
    ? [{ kind: "action", subject }]
    : [];
}

export function readyDeclarationHole(
  actorId: CombatantId,
  responseChoices: readonly BattleReadyResponse[],
): BattleReadyDeclarationHole {
  return {
    holeId: READY_DECLARATION_HOLE_ID,
    holeInstanceKey: READY_DECLARATION_HOLE_INSTANCE,
    kind: "readyDeclaration",
    label: "Choose a perceivable trigger and the response to Ready",
    actorId,
    responseChoices,
  };
}

export function readyDeclarationFill(
  fills: readonly BattleFill[],
): Extract<BattleFill, { readonly kind: "readyDeclaration" }> | null {
  const [fill, extra] = fills;
  return fill?.kind === "readyDeclaration" &&
    fill.holeId === READY_DECLARATION_HOLE_ID &&
    extra === undefined
    ? fill
    : null;
}

export function readyResponseIsOffered(
  offered: readonly BattleReadyResponse[],
  selected: BattleReadyResponse,
): boolean {
  return offered.some((candidate) => readyResponsesEqual(candidate, selected));
}

function readyResponsesEqual(
  left: BattleReadyResponse,
  right: BattleReadyResponse,
): boolean {
  if (left.kind !== right.kind) return false;
  if (left.kind === "movement" || right.kind === "movement") return true;
  if (left.kind === "attack" && right.kind === "attack") {
    return attackExecutionSelectionIdentitiesEqual(
      left.selection,
      right.selection,
    );
  }
  return (
    left.kind === "action" &&
    right.kind === "action" &&
    sameBattleSubject(left.subject, right.subject)
  );
}

export function readyActionSubject(
  subject: import("../battle-subjects.ts").BattleSubject,
): BattleReadyActionSubject | null {
  if (isObjectInteractionSubject(subject)) return subject;
  if (subject.tag !== "action") return null;
  if (
    isReadiedWeaponChangeActionSubject(subject) ||
    subject.action === "tendFallenCreature"
  ) {
    return { tag: "action", actorId: subject.actorId, action: subject.action };
  }
  return subject.action !== "attack" &&
    subject.action !== "multiattack" &&
    subject.action !== "ready"
    ? subject
    : null;
}

/**
 * The readied attack against this target, if the reactor can make it: among
 * the attacks it can make now, or among `attacks`: the ones it could make after
 * a weapon change, or the one this release has already made.
 */
export function readiedAttackOption(
  state: BattleState,
  actorId: CombatantId,
  targetId: CombatantId,
  procedureRef: Extract<
    BattleReadyResponse,
    { readonly kind: "attack" }
  >["selection"]["procedureRef"],
  attacks?: readonly BoundSupportedAttackActionOption[],
): BoundSupportedAttackActionOption | undefined {
  const readied = state.readiedResponses.get(actorId);
  if (
    readied?.response.kind !== "attack" ||
    readied.response.selection.procedureRef !== procedureRef
  ) {
    return undefined;
  }
  const selection = readied.response.selection;
  const reaching = (
    attacks ?? attackActionOptionsForActor(state, actorId)
  ).filter((attack) =>
    attackTargetChoices(state, actorId, attack).includes(targetId),
  );
  return (
    reaching.find((attack) =>
      boundAttackExecutionSelectionMatchesOption(selection, attack),
    ) ??
    reaching.find((attack) => isReadiedAttackInOtherForm(selection, attack))
  );
}

/**
 * Whether the attack is the one readied, with the other of Strength and
 * Dexterity. A Monk's strike or Monk weapon stays the same attack when a Wild
 * Shape form starts or ends, though the form can change which of the two it
 * uses (ASSUMPTIONS.md A198). A spell's natural weapons keep their own ability.
 */
function isReadiedAttackInOtherForm(
  selection: Parameters<typeof boundAttackExecutionSelectionMatchesOption>[0],
  attack: BoundSupportedAttackActionOption,
): boolean {
  if (attack.kind === "statBlockAttack") return false;
  const { attackAbility } = selection;
  const now = attackExecutionSelectionForOption(attack);
  return (
    isStrengthOrDexterity(attackAbility) &&
    isStrengthOrDexterity(now.attackAbility) &&
    attackExecutionSelectionIdentitiesEqual(selection, {
      ...now,
      attackAbility,
    })
  );
}

const isStrengthOrDexterity = (
  ability: string | undefined,
): ability is "str" | "dex" => ability === "str" || ability === "dex";
