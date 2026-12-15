// KERNEL-COVERAGE: runtime-owner SHEET.FEATURE_RESOURCES.USE_COUNT_RECOVERY
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.use-count-resource-recovery
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.resource-exchange
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.font-of-magic-slot-to-sorcery-points
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.font-of-magic-sorcery-points-to-spell-slot
import {
  characterBuildFeatureUnitIds,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import { resourceExchangeSpendKey } from "@dnd/surface/surface/schema";
import type {
  ResourceExchange,
  ResourceExchangeGain,
  ResourceExchangeSpend,
  UnitRecord,
} from "@dnd/surface/surface/types";
import {
  resourceCount,
  spellSlotLevel,
  type ResourceCount,
  type SpellSlotLevel,
} from "@dnd/shared/types";
import { Match, Result } from "effect";
import {
  featureResourceExchanges,
  isResourceExchangeRestUse,
  resourceExchangeFeatureOwnerLevel,
} from "./resource-exchange-records.ts";
import {
  characterSheetResources,
  replacePointPoolResourceExpenditure,
  replaceUseCountResourceExpenditure,
} from "./resources.ts";
import {
  addCreatedSpellSlot,
  isCharacterSheetWithSpellSlots,
  spendCharacterSheetSpellSlot,
} from "./spell-slots.ts";
import {
  characterSheetIssue,
  getRequiredUnit,
  RESOURCE_EXCHANGE_REST_FEATURE_TAG,
  type CharacterSheet,
  type CharacterSheetIssue,
  type CharacterSheetResourceState,
  type CharacterSheetSpellSlotSource,
  type SheetBuildHistory,
} from "./sheet-types.ts";

/** What the caller spends; it selects one of the feature's exchanges. */
export type CharacterSheetResourceExchangeSpend =
  | {
      readonly tag: "spellSlot";
      readonly spellLevel: SpellSlotLevel;
      readonly spellSlotSource?: CharacterSheetSpellSlotSource;
    }
  | {
      readonly tag: "classFeatureUse";
      readonly resourceUnitId: UnitRecord["id"];
    }
  | {
      readonly tag: "classFeaturePoints";
      readonly resourceUnitId: UnitRecord["id"];
      /** The level of the Spell Slot the points create; it sets their cost. */
      readonly createdSpellSlotLevel: SpellSlotLevel;
    };

/** Input to {@link exchangeCharacterSheetResource}. */
export type CharacterSheetResourceExchangeInput<
  History extends SheetBuildHistory,
> = {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly featureUnitId: UnitRecord["id"];
  readonly spend: CharacterSheetResourceExchangeSpend;
  /**
   * Present only during the character's own turn, saying whether this exchange
   * was already made this turn. The Character Sheet has no turns, so an
   * exchange limited to once on each of the character's turns needs it.
   */
  readonly ownTurn?: { readonly exchangedThisTurn: boolean };
};

type UseCountResourceState = Extract<
  CharacterSheetResourceState,
  { readonly tag: "useCountResource" }
>;

type PointPoolResourceState = Extract<
  CharacterSheetResourceState,
  { readonly tag: "pointPoolResource" }
>;

/** A spend whose amount the record fixes at one. */
type UnitSpend = Exclude<
  CharacterSheetResourceExchangeSpend,
  { readonly tag: "classFeaturePoints" }
>;

/** What one exchange spends and gains, with every amount settled. */
type ExchangeTerms = {
  readonly spend:
    | UnitSpend
    | {
        readonly tag: "points";
        readonly resourceUnitId: UnitRecord["id"];
        readonly points: ResourceCount;
      };
  readonly gain:
    | {
        readonly tag: "expendedUse";
        readonly resourceUnitId: UnitRecord["id"];
        readonly condition: "no_unexpended_uses" | undefined;
      }
    | { readonly tag: "createdSpellSlot"; readonly spellLevel: SpellSlotLevel }
    | {
        readonly tag: "points";
        readonly resourceUnitId: UnitRecord["id"];
        readonly points: ResourceCount;
      };
};

/**
 * Make one of a feature's resource exchanges: spend what the caller names and
 * gain what the feature's record names, as one change to the sheet.
 */
export function exchangeCharacterSheetResource<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetResourceExchangeInput<History>,
): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  const exchange = characterSheetResourceExchange({
    build: input.sheet.build,
    unitLibrary: input.unitLibrary,
    featureUnitId: input.featureUnitId,
    spend: surfaceExchangeSpend(input.spend),
  });
  if (Result.isFailure(exchange)) return Result.fail(exchange.failure);
  const limitIssue = exchangeLimitIssue(input, exchange.success);
  if (limitIssue !== undefined) return characterSheetIssue(limitIssue);
  const terms = exchangeTerms(input, exchange.success.gain);
  if (Result.isFailure(terms)) return Result.fail(terms.failure);
  // The gain is checked and applied first, so its condition reads the sheet
  // as it was before the trade; no exchange spends what it gains.
  const gained = gainExchangeResource(input, terms.success.gain);
  if (Result.isFailure(gained)) return Result.fail(gained.failure);
  const spent = spendExchangeResource(
    { ...input, sheet: gained.success },
    terms.success.spend,
  );
  if (Result.isFailure(spent)) return Result.fail(spent.failure);
  return Result.succeed(
    recordExchangeLimitUse({
      sheet: spent.success,
      featureUnitId: input.featureUnitId,
      exchange: exchange.success,
    }),
  );
}

/** The earned feature's exchange whose spend matches the given spend. */
export function characterSheetResourceExchange(input: {
  readonly build: CharacterSheet<SheetBuildHistory>["build"];
  readonly unitLibrary: UnitCatalog;
  readonly featureUnitId: UnitRecord["id"];
  readonly spend: ResourceExchangeSpend;
}): Result.Result<ResourceExchange, CharacterSheetIssue> {
  if (
    !characterBuildFeatureUnitIds(input.build, input.unitLibrary).includes(
      input.featureUnitId,
    )
  ) {
    return characterSheetIssue(
      "Resource exchange requires an earned exchange feature.",
    );
  }
  const unit = getRequiredUnit(input.unitLibrary, input.featureUnitId);
  if (Result.isFailure(unit)) return Result.fail(unit.failure);
  const exchange = featureResourceExchanges(unit.success).find(
    (candidate) =>
      resourceExchangeSpendKey(candidate.spend) ===
      resourceExchangeSpendKey(input.spend),
  );
  return exchange === undefined
    ? characterSheetIssue(
        "Selected feature has no resource exchange for that spend.",
      )
    : Result.succeed(exchange);
}

function surfaceExchangeSpend(
  spend: CharacterSheetResourceExchangeSpend,
): ResourceExchangeSpend {
  return Match.value(spend).pipe(
    Match.when({ tag: "spellSlot" }, () => ({ kind: "spell_slot" as const })),
    Match.when({ tag: "classFeatureUse" }, ({ resourceUnitId }) => ({
      kind: "one_class_feature_use" as const,
      resourceUnitId,
    })),
    Match.when({ tag: "classFeaturePoints" }, ({ resourceUnitId }) => ({
      kind: "class_feature_points" as const,
      resourceUnitId,
    })),
    Match.exhaustive,
  );
}

/**
 * Settle the exchange's amounts. An amount the record ties to a Spell Slot's
 * level reads the level the caller named on the other side of the trade.
 */
function exchangeTerms(
  input: CharacterSheetResourceExchangeInput<SheetBuildHistory>,
  gain: ResourceExchangeGain,
): Result.Result<ExchangeTerms, CharacterSheetIssue> {
  return Match.value(gain).pipe(
    Match.when({ kind: "one_expended_class_feature_use" }, (gained) =>
      unitSpendTerms(input.spend, {
        tag: "expendedUse",
        resourceUnitId: gained.resourceUnitId,
        condition: gained.condition,
      }),
    ),
    Match.when({ kind: "created_spell_slot" }, (gained) =>
      unitSpendTerms(input.spend, {
        tag: "createdSpellSlot",
        spellLevel: spellSlotLevel(gained.spellLevel),
      }),
    ),
    Match.when({ kind: "class_feature_points" }, (gained) =>
      input.spend.tag === "spellSlot"
        ? Result.succeed({
            spend: input.spend,
            gain: {
              tag: "points" as const,
              resourceUnitId: gained.resourceUnitId,
              points: resourceCount(input.spend.spellLevel),
            },
          })
        : /* v8 ignore next -- @preserve -- Internal invariant: the record schema pairs points for a Spell Slot's level with a spent Spell Slot, and the spend selected this exchange. */
          exchangeSpendMismatch(),
    ),
    Match.when({ kind: "created_spell_slot_by_point_cost" }, (gained) =>
      pointCostTerms(input, gained),
    ),
    Match.exhaustive,
  );
}

function unitSpendTerms(
  spend: CharacterSheetResourceExchangeSpend,
  gain: ExchangeTerms["gain"],
): Result.Result<ExchangeTerms, CharacterSheetIssue> {
  return spend.tag === "classFeaturePoints"
    ? /* v8 ignore next -- @preserve -- Internal invariant: the record schema prices spent points only with a cost table, and the spend selected this exchange. */
      exchangeSpendMismatch()
    : Result.succeed({ spend, gain });
}

function pointCostTerms(
  input: CharacterSheetResourceExchangeInput<SheetBuildHistory>,
  gain: Extract<
    ResourceExchangeGain,
    { readonly kind: "created_spell_slot_by_point_cost" }
  >,
): Result.Result<ExchangeTerms, CharacterSheetIssue> {
  const spend = input.spend;
  /* v8 ignore next -- @preserve -- Internal invariant: the record schema pairs a cost table with spent points, and the spend selected this exchange. */
  if (spend.tag !== "classFeaturePoints") return exchangeSpendMismatch();
  const level = spend.createdSpellSlotLevel;
  const cost = gain.costs.find(
    (candidate) => candidate.spellSlotLevel === level,
  );
  if (cost === undefined) {
    return characterSheetIssue(
      "Resource exchange has no point cost for a Spell Slot of that level.",
    );
  }
  const unit = getRequiredUnit(input.unitLibrary, input.featureUnitId);
  /* v8 ignore next -- @preserve -- Internal invariant: the exchange was read from this installed feature. */
  if (Result.isFailure(unit)) return Result.fail(unit.failure);
  const ownerLevel = resourceExchangeFeatureOwnerLevel({
    build: input.sheet.build,
    unitLibrary: input.unitLibrary,
    unit: unit.success,
  });
  /* v8 ignore next -- @preserve -- Malformed admitted build: an earned class feature's class is in progression. */
  if (Result.isFailure(ownerLevel)) return Result.fail(ownerLevel.failure);
  if (ownerLevel.success < cost.minimumClassLevel) {
    return characterSheetIssue(
      `Resource exchange requires class level ${cost.minimumClassLevel} for a level ${level} Spell Slot.`,
    );
  }
  return Result.succeed({
    spend: {
      tag: "points",
      resourceUnitId: spend.resourceUnitId,
      points: resourceCount(cost.pointCost),
    },
    gain: { tag: "createdSpellSlot", spellLevel: level },
  });
}

/* v8 ignore start -- @preserve -- Internal invariant: unreachable once the record schema pairs amounts and the spend key selects the exchange. */
function exchangeSpendMismatch(): Result.Result<never, CharacterSheetIssue> {
  return characterSheetIssue(
    "Resource exchange spend does not match its record's gain.",
  );
}
/* v8 ignore stop -- @preserve */

function exchangeLimitIssue(
  input: CharacterSheetResourceExchangeInput<SheetBuildHistory>,
  exchange: ResourceExchange,
): string | undefined {
  if (exchange.limit === undefined) return undefined;
  return Match.value(exchange.limit).pipe(
    Match.when({ kind: "once_per_own_turn" }, () =>
      oncePerOwnTurnIssue(input.ownTurn),
    ),
    Match.when({ kind: "once_until_rest_finished" }, () =>
      exchangeUsedSinceLongRest(input.sheet, input.featureUnitId, exchange)
        ? "Resource exchange is already used until a Long Rest is finished."
        : undefined,
    ),
    Match.exhaustive,
  );
}

function oncePerOwnTurnIssue(
  ownTurn: CharacterSheetResourceExchangeInput<SheetBuildHistory>["ownTurn"],
): string | undefined {
  if (ownTurn === undefined) {
    return "Resource exchange limited to once on each of your turns requires your own turn.";
  }
  return ownTurn.exchangedThisTurn
    ? "Resource exchange is already used this turn."
    : undefined;
}

function exchangeUsedSinceLongRest(
  sheet: CharacterSheet<SheetBuildHistory>,
  featureUnitId: UnitRecord["id"],
  exchange: ResourceExchange,
): boolean {
  return sheet.restFeatureUses.some((use) =>
    isResourceExchangeRestUse(use, featureUnitId, exchange),
  );
}

function expendedUseGainIssue(
  resource: UseCountResourceState,
  condition: "no_unexpended_uses" | undefined,
): Result.Result<void, CharacterSheetIssue> {
  if (resource.expended < resourceCount(1)) {
    return characterSheetIssue(
      "Resource exchange requires an expended use to regain.",
    );
  }
  if (
    condition === "no_unexpended_uses" &&
    resource.expended < resource.count
  ) {
    return characterSheetIssue(
      "Resource exchange requires no unexpended uses left.",
    );
  }
  return Result.succeed(undefined);
}

function useCountResource(
  input: Pick<
    CharacterSheetResourceExchangeInput<SheetBuildHistory>,
    "sheet" | "unitLibrary"
  >,
  resourceUnitId: UnitRecord["id"],
): Result.Result<UseCountResourceState, CharacterSheetIssue> {
  const resources = characterSheetResources(input.sheet, input.unitLibrary);
  if (Result.isFailure(resources)) return Result.fail(resources.failure);
  const resource = resources.success.find(
    (candidate): candidate is UseCountResourceState =>
      candidate.tag === "useCountResource" &&
      candidate.unitId === resourceUnitId,
  );
  return resource === undefined
    ? characterSheetIssue(
        "Resource exchange requires its linked use-count resource.",
      )
    : Result.succeed(resource);
}

function pointPoolResource(
  input: Pick<
    CharacterSheetResourceExchangeInput<SheetBuildHistory>,
    "sheet" | "unitLibrary"
  >,
  resourceUnitId: UnitRecord["id"],
): Result.Result<PointPoolResourceState, CharacterSheetIssue> {
  const resources = characterSheetResources(input.sheet, input.unitLibrary);
  /* v8 ignore next -- @preserve -- Malformed build/catalog correlation: an admitted sheet's resources project from its own catalog. */
  if (Result.isFailure(resources)) return Result.fail(resources.failure);
  const resource = resources.success.find(
    (candidate): candidate is PointPoolResourceState =>
      candidate.tag === "pointPoolResource" &&
      candidate.unitId === resourceUnitId,
  );
  return resource === undefined
    ? /* v8 ignore next 3 -- @preserve -- Unsupported authored data: an admitted record links points only to an earned point pool. */
      characterSheetIssue(
        "Resource exchange requires its linked point-pool resource.",
      )
    : Result.succeed(resource);
}

function withPointPoolExpended<History extends SheetBuildHistory>(
  sheet: CharacterSheet<History>,
  resource: PointPoolResourceState,
  expended: number,
): CharacterSheet<History> {
  return {
    ...sheet,
    resourceExpenditures: replacePointPoolResourceExpenditure({
      expenditures: sheet.resourceExpenditures,
      unitId: resource.unitId,
      expended: resourceCount(expended),
    }),
  };
}

function spendExchangeResource<History extends SheetBuildHistory>(
  input: CharacterSheetResourceExchangeInput<History>,
  spend: ExchangeTerms["spend"],
): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  return Match.value(spend).pipe(
    Match.when({ tag: "spellSlot" }, (spend) =>
      spendCharacterSheetSpellSlot({
        sheet: input.sheet,
        spellLevel: spend.spellLevel,
        spellSlotSource: spend.spellSlotSource,
      }),
    ),
    Match.when({ tag: "classFeatureUse" }, (spend) =>
      Result.flatMap(
        useCountResource(input, spend.resourceUnitId),
        (resource) =>
          resource.expended < resource.count
            ? Result.succeed({
                ...input.sheet,
                resourceExpenditures: replaceUseCountResourceExpenditure({
                  expenditures: input.sheet.resourceExpenditures,
                  unitId: resource.unitId,
                  expended: resourceCount(resource.expended + 1),
                }),
              })
            : characterSheetIssue(
                "Resource exchange requires an unexpended use to spend.",
              ),
      ),
    ),
    Match.when({ tag: "points" }, (spent) =>
      Result.flatMap(
        pointPoolResource(input, spent.resourceUnitId),
        (resource) =>
          resource.count - resource.expended >= spent.points
            ? Result.succeed(
                withPointPoolExpended(
                  input.sheet,
                  resource,
                  resource.expended + spent.points,
                ),
              )
            : characterSheetIssue(
                "Resource exchange requires enough unexpended points to spend.",
              ),
      ),
    ),
    Match.exhaustive,
  );
}

function gainExchangeResource<History extends SheetBuildHistory>(
  input: CharacterSheetResourceExchangeInput<History>,
  gain: ExchangeTerms["gain"],
): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  const sheet = input.sheet;
  return Match.value(gain).pipe(
    Match.when({ tag: "expendedUse" }, (gained) =>
      Result.flatMap(
        useCountResource(input, gained.resourceUnitId),
        (resource) =>
          Result.map(expendedUseGainIssue(resource, gained.condition), () => ({
            ...sheet,
            resourceExpenditures: replaceUseCountResourceExpenditure({
              expenditures: sheet.resourceExpenditures,
              unitId: resource.unitId,
              expended: resourceCount(resource.expended - 1),
            }),
          })),
      ),
    ),
    Match.when({ tag: "createdSpellSlot" }, (gained) =>
      isCharacterSheetWithSpellSlots(sheet)
        ? Result.succeed({
            ...sheet,
            createdSpellSlots: addCreatedSpellSlot({
              createdSpellSlots: sheet.createdSpellSlots,
              spellLevel: gained.spellLevel,
            }),
          })
        : /* v8 ignore next 3 -- @preserve -- Unsupported authored data: only a spellcasting class's feature gains a Spell Slot. */
          characterSheetIssue(
            "Resource exchange gaining a Spell Slot requires Spell Slot state.",
          ),
    ),
    Match.when({ tag: "points" }, (gained) =>
      Result.flatMap(
        pointPoolResource(input, gained.resourceUnitId),
        (resource) =>
          resource.expended >= gained.points
            ? Result.succeed(
                withPointPoolExpended(
                  sheet,
                  resource,
                  resource.expended - gained.points,
                ),
              )
            : characterSheetIssue(
                "Resource exchange would gain more points than the pool's maximum.",
              ),
      ),
    ),
    Match.exhaustive,
  );
}

function recordExchangeLimitUse<History extends SheetBuildHistory>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly featureUnitId: UnitRecord["id"];
  readonly exchange: ResourceExchange;
}): CharacterSheet<History> {
  return input.exchange.limit?.kind === "once_until_rest_finished"
    ? {
        ...input.sheet,
        restFeatureUses: [
          ...input.sheet.restFeatureUses,
          {
            tag: RESOURCE_EXCHANGE_REST_FEATURE_TAG,
            featureUnitId: input.featureUnitId,
            spend: input.exchange.spend,
            usedSinceLongRest: true,
          },
        ],
      }
    : input.sheet;
}
