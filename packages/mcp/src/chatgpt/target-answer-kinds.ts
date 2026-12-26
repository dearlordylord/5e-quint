import type { BattleHole } from "@dnd/battle-runtime";

type TargetChoiceHole = Extract<BattleHole, { readonly kind: "targetChoice" }>;

/** What the table must answer for a spell's target itself. */
export function targetAnswerKinds(
  {
    spellTargetSpatialFactRequest: request,
    linkedEffectFactRequests: bond,
  }: Pick<
    TargetChoiceHole,
    "spellTargetSpatialFactRequest" | "linkedEffectFactRequests"
  >,
  targetId: TargetChoiceHole["choices"][number],
) {
  return [
    ...(request?.requiresKnownWillingTarget === true &&
    targetId !== request.casterId
      ? ["spellTargetKnownWilling"]
      : []),
    ...(request?.requiresSpiritDecision === true
      ? ["spellTargetSpiritDecision"]
      : []),
    ...(bond ?? []).map(({ kind }) => kind),
  ];
}

/** What a familiar's touch asks of the target, beside the familiar's own fact. */
export function touchDeliveryAnswerKinds(
  hole: Pick<
    TargetChoiceHole,
    | "requiresKnownWillingTarget"
    | "asksWhetherTargetIsWilling"
    | "requiresSpiritDecision"
  >,
): readonly string[] {
  return [
    ...(hole.requiresKnownWillingTarget === true ||
    hole.asksWhetherTargetIsWilling === true
      ? ["spellTargetKnownWilling"]
      : []),
    ...(hole.requiresSpiritDecision === true
      ? ["spellTargetSpiritDecision"]
      : []),
  ];
}
