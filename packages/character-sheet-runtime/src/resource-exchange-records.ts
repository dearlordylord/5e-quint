import {
  characterBuildFeatureUnitIds,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import { resourceExchangeSpendKey } from "@dnd/surface/surface/schema";
import type { ResourceExchange, UnitRecord } from "@dnd/surface/surface/types";
import { Match, Option } from "effect";
import { projectCharacterSheetClassFeature } from "./character-feature-projection.ts";
import {
  type CharacterSheet,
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
  return mechanics.family === "use_count_resource_recovery" ||
    mechanics.family === "resource_exchanges"
    ? mechanics.exchanges
    : [];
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
 * The Spell Slots the build's earned exchanges can have created: any count of
 * a level an exchange without a rest limit creates, and otherwise at most one
 * per recorded use of the exchange since the last Long Rest.
 */
export type ExchangeCreatedSpellSlotAllowance = {
  readonly unbounded: ReadonlySet<number>;
  readonly recordedUses: ReadonlyMap<number, number>;
};

/** The created Spell Slots the build's earned exchanges account for. */
export function exchangeCreatedSpellSlotAllowance(input: {
  readonly build: CharacterSheet<SheetBuildHistory>["build"];
  readonly unitLibrary: UnitCatalog;
  readonly restFeatureUses: readonly CharacterSheetRestFeatureUse[];
}): ExchangeCreatedSpellSlotAllowance {
  const unbounded = new Set<number>();
  const recordedUses = new Map<number, number>();
  for (const featureUnitId of characterBuildFeatureUnitIds(
    input.build,
    input.unitLibrary,
  )) {
    const unit = input.unitLibrary.getUnit(featureUnitId);
    if (Option.isNone(unit)) continue;
    for (const exchange of featureResourceExchanges(unit.value)) {
      if (exchange.gain.kind !== "created_spell_slot") continue;
      const level = exchange.gain.spellLevel;
      const limit = createdSpellSlotLimit(
        exchange,
        featureUnitId,
        input.restFeatureUses,
      );
      if (limit === "unbounded") unbounded.add(level);
      else recordedUses.set(level, (recordedUses.get(level) ?? 0) + limit);
    }
  }
  return { unbounded, recordedUses };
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
