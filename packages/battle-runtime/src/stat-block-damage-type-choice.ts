// RAW: .references/srd-5.2.1/monsters-A-Z.md, Half-Dragon: "Resistances:
// Damage type chosen for the Draconic Origin trait below" and "Claw. [...] plus
// 7 (2d6) damage of the type chosen for the Draconic Origin trait."
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.DAMAGE_TYPE_CHOICE
import type { DamageType, ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type {
  StandaloneStatBlock,
  StatBlockProcedureEntry,
  StatBlockRecord,
} from "@dnd/surface/surface/stat-block-types";
import * as Result from "effect/Result";

import { mapReadonlyNonEmptyArray } from "./readonly-non-empty-array.ts";
import type { BattleStatBlockProjectionFailure } from "./stat-block-projection-failure.ts";

type ExecutableProcedure = Extract<
  StatBlockProcedureEntry,
  { readonly kind: "executable" }
>["procedure"];
type AttackHitEffect = Extract<
  ExecutableProcedure,
  { readonly kind: "attack_roll" }
>["onHit"][number];

const hitEffectWithChosenDamageType = (
  effect: AttackHitEffect,
  damageType: DamageType,
): AttackHitEffect =>
  effect.kind === "damage_of_chosen_resistance_type"
    ? { kind: "damage", damageType, amount: effect.amount }
    : effect;

function procedureEntryWithChosenDamageType(
  entry: StatBlockProcedureEntry,
  damageType: DamageType,
): StatBlockProcedureEntry {
  if (entry.kind !== "executable") return entry;
  const { procedure } = entry;
  if (procedure.kind !== "attack_roll") return entry;
  return {
    ...entry,
    procedure: {
      ...procedure,
      onHit: mapReadonlyNonEmptyArray(procedure.onHit, (effect) =>
        hitEffectWithChosenDamageType(effect, damageType),
      ),
    },
  };
}

/** The Stat Block once its Resistance choice is this damage type. */
function statBlockWithChosenDamageType(
  source: StandaloneStatBlock,
  damageType: DamageType,
): StandaloneStatBlock {
  const resolved = (
    entries: ReadonlyNonEmptyArray<StatBlockProcedureEntry>,
  ): ReadonlyNonEmptyArray<StatBlockProcedureEntry> =>
    mapReadonlyNonEmptyArray(entries, (entry) =>
      procedureEntryWithChosenDamageType(entry, damageType),
    );
  return {
    ...source,
    resistances: { kind: "fixed", damageTypes: [damageType] },
    ...(source.actions === undefined
      ? {}
      : { actions: resolved(source.actions) }),
    ...(source.bonusActions === undefined
      ? {}
      : { bonusActions: resolved(source.bonusActions) }),
    ...(source.legendaryActions === undefined
      ? {}
      : {
          legendaryActions: {
            ...source.legendaryActions,
            entries: resolved(source.legendaryActions.entries),
          },
        }),
  };
}

/**
 * The Stat Block as if its first Resistance option were chosen, to judge which
 * of its procedures run: every option gives the same procedures, so the choice
 * changes only their damage type.
 */
export const statBlockWithAnyChosenDamageType = (
  source: StandaloneStatBlock,
): StandaloneStatBlock =>
  source.resistances?.kind === "choose_one_from"
    ? statBlockWithChosenDamageType(source, source.resistances.options[0])
    : source;

/** One of the Stat Block's procedures under that same first option. */
export const procedureEntryWithAnyChosenDamageType = (
  source: StandaloneStatBlock,
  entry: StatBlockProcedureEntry,
): StatBlockProcedureEntry =>
  source.resistances?.kind === "choose_one_from"
    ? procedureEntryWithChosenDamageType(entry, source.resistances.options[0])
    : entry;

/**
 * Settle the damage type the GM chooses for the creature: its Resistance, and
 * the damage its attacks deal of "the type chosen" (ASSUMPTIONS.md A149).
 */
export function resolveAuthoredStatBlockDamageType(
  record: StatBlockRecord,
  chosenDamageType: DamageType | undefined,
): Result.Result<StatBlockRecord, BattleStatBlockProjectionFailure> {
  if (chosenDamageType === undefined) return Result.succeed(record);
  const { resistances } = record.statBlock;
  if (resistances?.kind !== "choose_one_from") {
    return Result.fail({
      tag: "battleStatBlockProjectionFailure",
      reason: "inapplicableDamageTypeSelection",
      statBlockId: record.id,
      chosenDamageType,
    });
  }
  if (!resistances.options.includes(chosenDamageType)) {
    return Result.fail({
      tag: "battleStatBlockProjectionFailure",
      reason: "invalidDamageTypeSelection",
      statBlockId: record.id,
      chosenDamageType,
      availableDamageTypes: resistances.options,
    });
  }
  return Result.succeed({
    ...record,
    statBlock: statBlockWithChosenDamageType(
      record.statBlock,
      chosenDamageType,
    ),
  });
}
