// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.HELD_CHARGE_HEALING BATTLE.ITEM.HELD_CHARGE_SAVING_THROW
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.held-charge-healing magic-item.held-charge-saving-throw
import {
  elapsedTimeTicksFromTimeSpanDuration,
  parsePositiveElapsedTimeTicks,
  type PositiveElapsedTimeTicks,
} from "@dnd/shared-algebras/elapsed-time-algebra";
import {
  itemChargePhaseHasOneEffect,
  type SharedChargePoolMagicItemMechanicsSchema,
} from "@dnd/surface/surface/schema";
import { Match, Result } from "effect";

type Phase =
  (typeof SharedChargePoolMagicItemMechanicsSchema.Type)["activations"][number]["phase"];
type SaveGatePhase = Extract<Phase, { readonly kind: "save_gate" }>;

/** What the battle does when a held item's activation is paid for. */
export type HeldItemActivationOutcome =
  | {
      readonly kind: "healing";
      readonly amount: Extract<
        Phase,
        { readonly kind: "direct" }
      >["effects"][0]["amount"]["expr"];
    }
  | ({
      readonly kind: "savingThrow";
      readonly durationTicks: PositiveElapsedTimeTicks;
    } & Pick<SaveGatePhase, "target" | "ability" | "dc" | "onFail">);

export type HeldItemSavingThrowOutcome = Extract<
  HeldItemActivationOutcome,
  { readonly kind: "savingThrow" }
>;

/** The activation's outcome, or undefined when the battle can't play it. */
export function heldItemActivationOutcome({
  phase,
}: {
  readonly phase: Phase;
}): HeldItemActivationOutcome | undefined {
  if (!itemChargePhaseHasOneEffect(phase)) return undefined;
  return Match.value(phase).pipe(
    Match.when({ kind: "direct" }, ({ effects: [effect] }) => ({
      kind: "healing" as const,
      amount: effect.amount.expr,
    })),
    Match.when({ kind: "save_gate" }, savingThrowOutcome),
    Match.exhaustive,
  );
}

function savingThrowOutcome({
  target,
  ability,
  dc,
  onFail,
}: SaveGatePhase): HeldItemSavingThrowOutcome | undefined {
  const ticks = elapsedTimeTicksFromTimeSpanDuration(
    onFail.duration.value,
  ).pipe(Result.flatMap(parsePositiveElapsedTimeTicks));
  return Result.isFailure(ticks)
    ? undefined
    : {
        kind: "savingThrow",
        durationTicks: ticks.success,
        target,
        ability,
        dc,
        onFail,
      };
}
