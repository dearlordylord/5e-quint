// KERNEL-COVERAGE: runtime-owner SHEET.FEATURE_RESOURCES.USE_COUNT_RECOVERY
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.use-count-resource-recovery
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.resource-exchange
import {
  characterBuildFeatureUnitIds,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import { resourceExchangeSpendKey } from "@dnd/surface/surface/schema";
import type {
  ResourceExchange,
  ResourceExchangeSpend,
  UnitRecord,
} from "@dnd/surface/surface/types";
import {
  resourceCount,
  spellSlotLevel,
  type SpellSlotLevel,
} from "@dnd/shared/types";
import { Match, Result } from "effect";
import { featureResourceExchanges } from "./resource-exchange-records.ts";
import {
  characterSheetResources,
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
  const gainIssue = exchangeGainIssue(input, exchange.success);
  if (Result.isFailure(gainIssue)) return Result.fail(gainIssue.failure);
  const spent = spendExchangeResource(input);
  if (Result.isFailure(spent)) return Result.fail(spent.failure);
  const gained = gainExchangeResource(spent.success, exchange.success);
  if (Result.isFailure(gained)) return Result.fail(gained.failure);
  return Result.succeed(
    recordExchangeLimitUse({
      sheet: gained.success,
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
    Match.exhaustive,
  );
}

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
  const spendKey = resourceExchangeSpendKey(exchange.spend);
  return sheet.restFeatureUses.some(
    (use) =>
      use.tag === RESOURCE_EXCHANGE_REST_FEATURE_TAG &&
      use.featureUnitId === featureUnitId &&
      resourceExchangeSpendKey(use.spend) === spendKey,
  );
}

function exchangeGainIssue(
  input: CharacterSheetResourceExchangeInput<SheetBuildHistory>,
  exchange: ResourceExchange,
): Result.Result<void, CharacterSheetIssue> {
  return Match.value(exchange.gain).pipe(
    Match.when({ kind: "one_expended_class_feature_use" }, (gain) =>
      Result.flatMap(useCountResource(input, gain.resourceUnitId), (resource) =>
        expendedUseGainIssue(resource, gain.condition),
      ),
    ),
    Match.when({ kind: "created_spell_slot" }, () =>
      isCharacterSheetWithSpellSlots(input.sheet)
        ? Result.succeed(undefined)
        : characterSheetIssue(
            "Resource exchange gaining a Spell Slot requires Spell Slot state.",
          ),
    ),
    Match.exhaustive,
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

function spendExchangeResource<History extends SheetBuildHistory>(
  input: CharacterSheetResourceExchangeInput<History>,
): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  return Match.value(input.spend).pipe(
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
    Match.exhaustive,
  );
}

function gainExchangeResource<History extends SheetBuildHistory>(
  sheet: CharacterSheet<History>,
  exchange: ResourceExchange,
): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  return Match.value(exchange.gain).pipe(
    Match.when({ kind: "one_expended_class_feature_use" }, (gain) =>
      Result.succeed({
        ...sheet,
        resourceExpenditures: replaceUseCountResourceExpenditure({
          expenditures: sheet.resourceExpenditures,
          unitId: gain.resourceUnitId,
          expended: resourceCount(
            useCountExpended(sheet, gain.resourceUnitId) - 1,
          ),
        }),
      }),
    ),
    Match.when({ kind: "created_spell_slot" }, (gain) =>
      isCharacterSheetWithSpellSlots(sheet)
        ? Result.succeed({
            ...sheet,
            createdSpellSlots: addCreatedSpellSlot({
              createdSpellSlots: sheet.createdSpellSlots,
              spellLevel: spellSlotLevel(gain.spellLevel),
            }),
          })
        : /* v8 ignore next -- @preserve -- Internal invariant: the gain check above admitted only a sheet with Spell Slot state. */
          characterSheetIssue(
            "Resource exchange gaining a Spell Slot requires Spell Slot state.",
          ),
    ),
    Match.exhaustive,
  );
}

function useCountExpended(
  sheet: CharacterSheet<SheetBuildHistory>,
  unitId: UnitRecord["id"],
): number {
  const expenditure = sheet.resourceExpenditures.find(
    (candidate) =>
      candidate.tag === "useCountResource" && candidate.unitId === unitId,
  );
  return expenditure?.tag === "useCountResource" ? expenditure.expended : 0;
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
