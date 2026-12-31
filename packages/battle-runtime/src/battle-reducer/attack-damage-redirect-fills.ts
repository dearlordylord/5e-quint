import type { BattleFill } from "../battle-state-execution.ts";
import {
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DAMAGE_TYPE_HOLE_ID,
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DECISION_HOLE_ID,
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DAMAGE_HOLE_ID,
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SAVE_HOLE_ID,
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_TARGET_HOLE_ID,
} from "./domain-constants.ts";

type Fill<K extends BattleFill["kind"]> = Extract<
  BattleFill,
  { readonly kind: K }
>;
export type AttackDamageRedirectFills = {
  attackDamageReductionRedirectDecision:
    | Fill<"unitFeatureDecision">
    | undefined;
  attackDamageReductionRedirectTarget: Fill<"targetChoice"> | undefined;
  attackDamageReductionRedirectSave: Fill<"savingThrowOutcome"> | undefined;
  attackDamageReductionRedirectDamage: Fill<"rolledDice"> | undefined;
  attackDamageReductionRedirectDamageType: Fill<"damageTypeChoice"> | undefined;
};

export function emptyAttackDamageRedirectFills(): AttackDamageRedirectFills {
  return {
    attackDamageReductionRedirectDecision: undefined,
    attackDamageReductionRedirectTarget: undefined,
    attackDamageReductionRedirectSave: undefined,
    attackDamageReductionRedirectDamage: undefined,
    attackDamageReductionRedirectDamageType: undefined,
  };
}

type Admission =
  | { readonly tag: "invalid"; readonly message: string }
  | null
  | undefined;
function remember<T>(
  existing: T | undefined,
  value: T,
  message: string,
  assign: (value: T) => void,
): Admission {
  if (existing !== undefined) return { tag: "invalid", message };
  assign(value);
  return null;
}

/** Undefined leaves the fill with its caller; null admits one redirect reply. */
export function admitAttackDamageRedirectFill(
  fill: BattleFill,
  context: AttackDamageRedirectFills,
): Admission {
  if (
    fill.kind === "unitFeatureDecision" &&
    fill.holeId === ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_TARGET_HOLE_ID
  ) {
    const decision = context.attackDamageReductionRedirectDecision;
    if (
      fill.value !== "decline" ||
      decision?.value !== "use" ||
      context.attackDamageReductionRedirectTarget !== undefined
    )
      return {
        tag: "invalid",
        message:
          "Only a chosen use whose target isn't named yet can be declined at its target question.",
      };
    context.attackDamageReductionRedirectDecision = {
      ...decision,
      value: "decline",
    };
    return null;
  }
  if (
    fill.kind === "unitFeatureDecision" &&
    fill.holeId ===
      ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DECISION_HOLE_ID
  )
    return remember(
      context.attackDamageReductionRedirectDecision,
      fill,
      "Attack damage reduction redirect decision was filled twice.",
      (value) => {
        context.attackDamageReductionRedirectDecision = value;
      },
    );
  if (
    fill.kind === "targetChoice" &&
    fill.holeId === ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_TARGET_HOLE_ID
  )
    return (
      remember(
        context.attackDamageReductionRedirectTarget,
        fill,
        "Attack damage reduction redirect target was filled twice.",
        (value) => {
          context.attackDamageReductionRedirectTarget = value;
        },
      ) ??
      (fill.relationshipFacts !== undefined
        ? {
            tag: "invalid",
            message:
              "Attack damage redirect target relationship facts do not match a requested target decision.",
          }
        : null)
    );
  if (
    fill.kind === "savingThrowOutcome" &&
    fill.holeId === ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SAVE_HOLE_ID
  )
    return remember(
      context.attackDamageReductionRedirectSave,
      fill,
      "Attack damage reduction redirect save was filled twice.",
      (value) => {
        context.attackDamageReductionRedirectSave = value;
      },
    );
  if (
    fill.kind === "rolledDice" &&
    fill.holeId === ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DAMAGE_HOLE_ID
  )
    return remember(
      context.attackDamageReductionRedirectDamage,
      fill,
      "Attack damage reduction redirect damage was filled twice.",
      (value) => {
        context.attackDamageReductionRedirectDamage = value;
      },
    );
  if (
    fill.kind === "damageTypeChoice" &&
    fill.holeId ===
      ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DAMAGE_TYPE_HOLE_ID
  )
    return remember(
      context.attackDamageReductionRedirectDamageType,
      fill,
      "Attack damage reduction redirect damage type was filled twice.",
      (value) => {
        context.attackDamageReductionRedirectDamageType = value;
      },
    );
  return undefined;
}

export type CollectedAttackDamageRedirectFills = {
  readonly fills: AttackDamageRedirectFills;
  readonly accepted: ReadonlySet<BattleFill>;
};

export function collectAttackDamageRedirectFills(
  fills: readonly BattleFill[],
):
  | ({ readonly tag: "ok" } & CollectedAttackDamageRedirectFills)
  | { readonly tag: "invalid"; readonly message: string } {
  const collected = emptyAttackDamageRedirectFills();
  const accepted = new Set<BattleFill>();
  for (const fill of fills) {
    const admission = admitAttackDamageRedirectFill(fill, collected);
    if (admission === undefined) continue;
    if (admission !== null) return admission;
    accepted.add(fill);
  }
  return { tag: "ok", fills: collected, accepted };
}
