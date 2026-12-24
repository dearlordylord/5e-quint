// KERNEL-COVERAGE: runtime-owner BATTLE.DAMAGE.HEROIC_INSPIRATION_WEAPON_DAMAGE_DIE
import { Index } from "@dnd/shared/types";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";

import type {
  BattleAcceptedSubjectReplayEvidence,
  BattleFill,
  BattleHeroicInspirationDamageDieDecisionHole,
  BattleHeroicInspirationDamageDieReplacementHole,
  BattleRolledDiceFill,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";
import {
  replaceHeroicInspirationDamageDie,
  type DamageDiePosition,
} from "./heroic-inspiration-damage-die.ts";
import { characterAfterHeroicInspirationSpend } from "./heroic-inspiration-reroll.ts";
import type { AttackDamageComponent } from "./statblock-attacks.ts";
import { subjectContinuationPhaseFor } from "./subject-continuation-phase.ts";

type DamageRerollFill = Extract<
  BattleFill,
  {
    readonly kind:
      | "heroicInspirationDamageDieDecision"
      | "heroicInspirationDamageDieReplacement";
  }
>;

export function isHeroicInspirationDamageFill(
  fill: BattleFill,
): fill is DamageRerollFill {
  return (
    fill.kind === "heroicInspirationDamageDieDecision" ||
    fill.kind === "heroicInspirationDamageDieReplacement"
  );
}

type DamageRerollResolution =
  | {
      readonly tag: "ready";
      readonly state: BattleState;
      readonly roll: BattleRolledDiceFill;
    }
  | {
      readonly tag: "needsHole";
      readonly hole:
        | BattleHeroicInspirationDamageDieDecisionHole
        | BattleHeroicInspirationDamageDieReplacementHole;
    }
  | { readonly tag: "invalid"; readonly message: string };

type DamageRerollInput = {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly attackerId: CombatantId;
  readonly components: readonly AttackDamageComponent[];
  readonly roll: BattleRolledDiceFill;
  readonly fills: readonly DamageRerollFill[];
};

function invalid(message: string) {
  return { tag: "invalid" as const, message };
}

function sameDie(left: DamageDiePosition, right: DamageDiePosition): boolean {
  return (
    left.groupIndex === right.groupIndex && left.dieIndex === right.dieIndex
  );
}

export function resolveHeroicInspirationWeaponDamage(
  input: DamageRerollInput,
): DamageRerollResolution {
  const { state, subject, attackerId, components, roll, fills } = input;
  const ready = { tag: "ready" as const, state, roll };
  const roller = state.combatants.get(attackerId);
  const phase = subjectContinuationPhaseFor(state, subject);
  const receipt = phase.acceptedHeroicInspirationDamageReroll;
  if (!isCharacterBattleCreatureState(roller)) {
    return fills.length === 0
      ? ready
      : invalid("A player character must own this damage reroll.");
  }
  const canSpend = roller.origin.heroicInspiration.tag === "available";
  if (!canSpend && receipt === undefined) {
    return damageRollStandsWithoutInspiration(input, phase)
      ? ready
      : invalid("Heroic Inspiration is unavailable for this damage roll.");
  }

  const selection = resolveDamageDieChoice(input, ready, receipt !== undefined);
  if (selection.tag !== "selectedDie") return selection;
  const { address, position, dieSize, replacement } = selection;
  const replacementResult = resolveDamageDieReplacement({
    address,
    position,
    dieSize,
    replacement,
    previouslyAccepted: receipt !== undefined,
    roll,
    components,
  });
  if (replacementResult.tag !== "replacement") return replacementResult;
  const { replacement: effectiveFace, roll: effectiveRoll } = replacementResult;

  return settleAcceptedDamageDie(state, subject, effectiveRoll, receipt, {
    rollerId: attackerId,
    damageHoleId: roll.holeId,
    position,
    replacement: effectiveFace,
  });
}

/**
 * Whether the damage roll stands for an attacker without Heroic Inspiration:
 * nothing was decided about it, or it was kept, and a later D20 Test of the
 * same subject, such as the save against Deflect Attacks, spent the Inspiration.
 */
function damageRollStandsWithoutInspiration(
  { attackerId, fills }: DamageRerollInput,
  { acceptedHeroicInspirationRerolls }: BattleAcceptedSubjectReplayEvidence,
): boolean {
  const [decision, ...extra] = fills;
  if (decision === undefined) return true;
  return (
    extra.length === 0 &&
    decision.kind === "heroicInspirationDamageDieDecision" &&
    decision.value.kind === "keep" &&
    acceptedHeroicInspirationRerolls?.some(
      ({ rollerId }) => rollerId === attackerId,
    ) === true
  );
}

type ReadyDamageReroll = Extract<
  DamageRerollResolution,
  { readonly tag: "ready" }
>;

function damageDieDecision(
  address: string,
  fills: readonly DamageRerollFill[],
  previouslyAccepted: boolean,
) {
  const [decision, replacement, ...extra] = fills;
  if (
    decision?.kind !== "heroicInspirationDamageDieDecision" ||
    decision.holeId !== holeId(address) ||
    extra.length > 0
  ) {
    return invalid(
      "Resolve this attack's Heroic Inspiration damage die decision first.",
    );
  }
  if (decision.value.kind === "keep") {
    return replacement === undefined && !previouslyAccepted
      ? { tag: "keep" as const }
      : invalid("Keeping the damage roll cannot accept a replacement die.");
  }

  return {
    tag: "reroll" as const,
    position: decision.value.position,
    replacement,
  };
}

function resolveDamageDieChoice(
  input: DamageRerollInput,
  ready: ReadyDamageReroll,
  previouslyAccepted: boolean,
) {
  const { components, roll, fills } = input;
  const dice = components.flatMap(({ expr }, groupIndex) =>
    (roll.value[groupIndex]?.results ?? []).map((face, dieIndex) => ({
      groupIndex: Index(groupIndex),
      dieIndex: Index(dieIndex),
      dieSize: expr.dieSize,
      face,
    })),
  );
  const [first, ...remainingDice] = dice;
  if (first === undefined) {
    return fills.length === 0
      ? ready
      : invalid("This attack has no rolled damage die to replace.");
  }
  const address = `${roll.holeId}:heroic-inspiration-damage`;

  if (fills.length === 0 && !previouslyAccepted) {
    return {
      tag: "needsHole" as const,
      hole: {
        kind: "heroicInspirationDamageDieDecision" as const,
        holeId: holeId(address),
        holeInstanceKey: holeInstanceKey(address),
        label: "Keep the damage roll or reroll one die with Heroic Inspiration",
        dice: [first, ...remainingDice] as const,
      },
    };
  }

  const decision = damageDieDecision(address, fills, previouslyAccepted);
  if (decision.tag === "keep") return ready;
  if (decision.tag !== "reroll") return decision;
  const position = decision.position;
  const chosen = dice.find((die) => sameDie(die, position));
  if (chosen === undefined) {
    return invalid(
      "The Heroic Inspiration decision must name a die in the admitted damage roll.",
    );
  }

  return {
    tag: "selectedDie" as const,
    address,
    position,
    dieSize: chosen.dieSize,
    replacement: decision.replacement,
  };
}

type AcceptedDamageReroll = NonNullable<
  BattleAcceptedSubjectReplayEvidence["acceptedHeroicInspirationDamageReroll"]
>;

function settleAcceptedDamageDie(
  state: BattleState,
  subject: BattleSubject,
  roll: BattleRolledDiceFill,
  receipt: AcceptedDamageReroll | undefined,
  proposed: AcceptedDamageReroll,
): DamageRerollResolution {
  if (receipt !== undefined) {
    return sameAcceptedDamageReroll(receipt, proposed)
      ? { tag: "ready", state, roll }
      : invalid(
          "This attack already spent Heroic Inspiration on a different damage die.",
        );
  }
  return {
    tag: "ready",
    roll,
    state: battleStateWithAcceptedDamageReroll(state, subject, proposed),
  };
}

function sameAcceptedDamageReroll(
  accepted: AcceptedDamageReroll,
  proposed: AcceptedDamageReroll,
): boolean {
  return (
    accepted.rollerId === proposed.rollerId &&
    accepted.damageHoleId === proposed.damageHoleId &&
    sameDie(accepted.position, proposed.position) &&
    accepted.replacement === proposed.replacement
  );
}

function battleStateWithAcceptedDamageReroll(
  state: BattleState,
  subject: BattleSubject,
  receipt: AcceptedDamageReroll,
): BattleState {
  const roller = state.combatants.get(receipt.rollerId);
  if (!isCharacterBattleCreatureState(roller)) return state;
  return {
    ...state,
    combatants: new Map(state.combatants).set(
      receipt.rollerId,
      characterAfterHeroicInspirationSpend(roller),
    ),
    subjectResolutionPhase: {
      ...subjectContinuationPhaseFor(state, subject),
      acceptedHeroicInspirationDamageReroll: receipt,
    },
  };
}

/** Retain the accepted reroll when the rest of damage settlement must replay. */
export function retainAcceptedHeroicInspirationDamageReroll(
  replayBase: BattleState,
  stateAfterDamageReroll: BattleState,
  subject: BattleSubject,
): BattleState {
  const accepted = subjectContinuationPhaseFor(
    stateAfterDamageReroll,
    subject,
  ).acceptedHeroicInspirationDamageReroll;
  if (
    accepted === undefined ||
    subjectContinuationPhaseFor(replayBase, subject)
      .acceptedHeroicInspirationDamageReroll === accepted
  )
    return replayBase;
  return battleStateWithAcceptedDamageReroll(replayBase, subject, accepted);
}

function resolveDamageDieReplacement(input: {
  readonly address: string;
  readonly position: DamageDiePosition;
  readonly dieSize: number;
  readonly replacement: DamageRerollFill | undefined;
  readonly previouslyAccepted: boolean;
  readonly roll: BattleRolledDiceFill;
  readonly components: readonly AttackDamageComponent[];
}) {
  const {
    address,
    position,
    dieSize,
    replacement,
    previouslyAccepted,
    roll,
    components,
  } = input;
  const replacementAddress = `${address}:${position.groupIndex}:${position.dieIndex}`;
  if (replacement === undefined && !previouslyAccepted) {
    return {
      tag: "needsHole" as const,
      hole: {
        kind: "heroicInspirationDamageDieReplacement" as const,
        holeId: holeId(replacementAddress),
        holeInstanceKey: holeInstanceKey(replacementAddress),
        label: `Roll the replacement damage die (1d${dieSize})`,
        position,
        dieSize: dieSize,
      },
    };
  }
  if (
    replacement?.kind !== "heroicInspirationDamageDieReplacement" ||
    replacement.holeId !== holeId(replacementAddress)
  ) {
    return invalid(
      "The replacement must answer the selected damage die's hole.",
    );
  }
  const effective = replaceHeroicInspirationDamageDie({
    components,
    groups: roll.value,
    position,
    replacement: replacement.value,
  });
  if (effective.tag !== "accepted") {
    return invalid(
      effective.tag === "invalidReplacementFace"
        ? effective.reason
        : "The selected damage die is absent.",
    );
  }
  return {
    tag: "replacement" as const,
    replacement: replacement.value,
    roll: { ...roll, value: effective.groups },
  };
}
