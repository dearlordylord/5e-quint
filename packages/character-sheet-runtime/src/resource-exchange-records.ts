import {
  characterBuildFeatureUnitIds,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import { resourceExchangeSpendKey } from "@dnd/surface/surface/schema";
import type { ResourceExchange, UnitRecord } from "@dnd/surface/surface/types";
import { Match, Option, Result } from "effect";
import { projectCharacterSheetClassFeature } from "./character-feature-projection.ts";
import { classFeatureOwnerLevel } from "./resources.ts";
import {
  characterSheetIssue,
  getRequiredUnit,
  type CharacterSheet,
  type CharacterSheetIssue,
  type CharacterSheetRestFeatureUse,
  RESOURCE_EXCHANGE_REST_FEATURE_TAG,
  type SheetBuildHistory,
} from "./sheet-types.ts";

/** The resource exchanges a class feature's record names, if any. */
export function featureResourceExchanges(
  unit: UnitRecord,
): readonly ResourceExchange[] {
  const projection = projectCharacterSheetClassFeature(unit);
  if (Option.isNone(projection)) return [];
  const mechanics = projection.value.mechanics;
  if (
    mechanics.family === "resource_exchanges" ||
    mechanics.family === "resource_pool"
  ) {
    return mechanics.exchanges;
  }
  return mechanics.family === "resource_recovery"
    ? (mechanics.exchanges ?? [])
    : [];
}

/** The level of the class whose feature makes the exchange. */
export function resourceExchangeFeatureOwnerLevel(input: {
  readonly sheet: CharacterSheet<SheetBuildHistory>;
  readonly unitLibrary: UnitCatalog;
  readonly featureUnitId: UnitRecord["id"];
}): Result.Result<number, CharacterSheetIssue> {
  const unit = getRequiredUnit(input.unitLibrary, input.featureUnitId);
  /* v8 ignore next -- @preserve -- Internal invariant: the exchange was read from this installed feature. */
  if (Result.isFailure(unit)) return Result.fail(unit.failure);
  const projection = projectCharacterSheetClassFeature(unit.success);
  return Option.isNone(projection)
    ? /* v8 ignore next -- @preserve -- Internal invariant: only a class feature's record carries a priced exchange. */
      characterSheetIssue("Resource exchange requires a class feature.")
    : classFeatureOwnerLevel(
        { build: input.sheet.build, unitLibrary: input.unitLibrary },
        projection.value,
      );
}

/** Whether a recorded rest feature use is this exchange's Long Rest lockout. */
export function isResourceExchangeRestUse(
  use: CharacterSheetRestFeatureUse,
  featureUnitId: UnitRecord["id"],
  exchange: ResourceExchange,
): boolean {
  return (
    use.tag === RESOURCE_EXCHANGE_REST_FEATURE_TAG &&
    use.featureUnitId === featureUnitId &&
    resourceExchangeSpendKey(use.spend) ===
      resourceExchangeSpendKey(exchange.spend)
  );
}

/**
 * Created Spell Slots a sheet can hold: any count of an unbounded level (one a
 * cost table prices at the feature's class level, or an exchange without a
 * rest limit), and otherwise at most one per recorded use of a rest-limited
 * exchange since the last Long Rest.
 */
export type CreatedSpellSlotAllowance = {
  readonly unbounded: ReadonlySet<number>;
  readonly recordedUses: ReadonlyMap<number, number>;
};

/** The created Spell Slots the build's earned exchanges account for. */
export function exchangeCreatedSpellSlotAllowance(input: {
  readonly build: CharacterSheet<SheetBuildHistory>["build"];
  readonly unitLibrary: UnitCatalog;
  readonly restFeatureUses: readonly CharacterSheetRestFeatureUse[];
}): CreatedSpellSlotAllowance {
  const allowance = {
    unbounded: new Set<number>(),
    recordedUses: new Map<number, number>(),
  };
  for (const featureUnitId of characterBuildFeatureUnitIds(
    input.build,
    input.unitLibrary,
  )) {
    const unit = input.unitLibrary.getUnit(featureUnitId);
    if (Option.isNone(unit)) continue;
    for (const exchange of featureResourceExchanges(unit.value)) {
      addCreatedSpellSlotAllowance(allowance, input, unit.value, exchange);
    }
  }
  return allowance;
}

function addCreatedSpellSlotAllowance(
  allowance: {
    readonly unbounded: Set<number>;
    readonly recordedUses: Map<number, number>;
  },
  input: Parameters<typeof exchangeCreatedSpellSlotAllowance>[0],
  unit: UnitRecord,
  exchange: ResourceExchange,
): void {
  if (exchange.gain.kind === "created_spell_slot_by_point_cost") {
    const levels = affordableCreatedSpellSlotLevels(
      input,
      unit,
      exchange.gain.costs,
    );
    for (const level of levels) allowance.unbounded.add(level);
    return;
  }
  if (exchange.gain.kind !== "created_spell_slot") return;
  const level = exchange.gain.spellLevel;
  const limit = createdSpellSlotLimit(exchange, unit.id, input.restFeatureUses);
  if (limit === "unbounded") allowance.unbounded.add(level);
  else
    allowance.recordedUses.set(
      level,
      (allowance.recordedUses.get(level) ?? 0) + limit,
    );
}

/** Spell Slot levels a cost table lets the feature's class level create. */
function affordableCreatedSpellSlotLevels(
  input: {
    readonly build: CharacterSheet<SheetBuildHistory>["build"];
    readonly unitLibrary: UnitCatalog;
  },
  unit: UnitRecord,
  costs: readonly {
    readonly spellSlotLevel: number;
    readonly minimumClassLevel: number;
  }[],
): readonly number[] {
  const projection = projectCharacterSheetClassFeature(unit);
  /* v8 ignore next -- @preserve -- Internal invariant: only a class feature's record carries a priced exchange. */
  if (Option.isNone(projection)) return [];
  const ownerLevel = classFeatureOwnerLevel(input, projection.value);
  /* v8 ignore next -- @preserve -- Malformed admitted build: an earned class feature's class is in progression. */
  if (Result.isFailure(ownerLevel)) return [];
  return costs
    .filter((cost) => ownerLevel.success >= cost.minimumClassLevel)
    .map((cost) => cost.spellSlotLevel);
}

function createdSpellSlotLimit(
  exchange: ResourceExchange,
  featureUnitId: UnitRecord["id"],
  restFeatureUses: readonly CharacterSheetRestFeatureUse[],
): number | "unbounded" {
  /* v8 ignore start -- @preserve -- Unsupported authored data: every admitted exchange that creates a Spell Slot is limited until a Long Rest. */
  if (exchange.limit === undefined) return "unbounded";
  return Match.value(exchange.limit).pipe(
    Match.when({ kind: "once_per_own_turn" }, () => "unbounded" as const),
    /* v8 ignore stop -- @preserve */
    Match.when(
      { kind: "once_until_rest_finished" },
      () =>
        restFeatureUses.filter((use) =>
          isResourceExchangeRestUse(use, featureUnitId, exchange),
        ).length,
    ),
    Match.exhaustive,
  );
}
