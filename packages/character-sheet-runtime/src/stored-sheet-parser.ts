// KERNEL-COVERAGE: runtime-owner SHEET.SPELL_ACCESS.FREE_CAST_LIFECYCLE
import { StatBlockId, UnitId } from "@dnd/shared/game-facts";
import {
  Hp,
  resourceCount,
  SpellSlotLevel,
  type ResourceCount,
} from "@dnd/shared/types";
import {
  parseElapsedTimeTicks,
  parsePositiveElapsedTimeTicks,
} from "@dnd/shared/elapsed-time";
import type { DeathSaves } from "@dnd/shared-algebras/death-saves-algebra";
import { DeathSaveCount as DeathSaveCountSchema } from "@dnd/shared/types";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { Result, Schema } from "effect";

import { isDruidCircleLandChoice } from "./druid-features.ts";
import { parseHp } from "./hit-points.ts";
import { isRecord, recordHasExactKeys } from "./record-shape.ts";
import {
  characterSheetIssue,
  isCharacterSheetPointPoolResourceUnitId,
  isNonNegativeInteger,
  isPositiveInteger,
  type CharacterPactSlotExpenditure,
  type CharacterSheetBookOfShadowsPresence,
  type CharacterSheetCreatedSpellSlotState,
  type CharacterSheetDruidCircleLand,
  type CharacterSheetDruidWildShapeKnownForms,
  type CharacterSheetIssue,
  type CharacterSheetPointPoolResourceUnitId,
  type CharacterSheetResourceExpenditure,
  type CharacterSheetStableRecovery,
  type CharacterSheetZeroHpLifecycleInput,
  type CharacterSpellSlotExpenditure,
} from "./sheet-types.ts";
import type { StoredCharacterSheetHitPoints } from "./stored-character-sheet.ts";

export function parseStoredHitPoints(
  value: unknown,
): Result.Result<StoredCharacterSheetHitPoints, CharacterSheetIssue> {
  if (!isRecord(value))
    return characterSheetIssue("Expected Character Sheet hit points.");
  return Result.flatMap(parseHp(value.tempHp), (tempHp) =>
    parseStoredHitPointState(value, tempHp),
  );
}

function parseStoredHitPointState(
  value: Record<string, unknown>,
  tempHp: Hp,
): Result.Result<StoredCharacterSheetHitPoints, CharacterSheetIssue> {
  if (value.tag === "positive") {
    if (!recordHasExactKeys(value, ["tag", "currentHp", "tempHp"])) {
      return characterSheetIssue(
        "Unexpected fields on positive Character Sheet Hit Points.",
      );
    }
    return Result.map(parseStoredPositiveHp(value.currentHp), (currentHp) => ({
      tag: "positive" as const,
      currentHp,
      tempHp,
    }));
  }
  if (value.tag === "knockedOut") {
    if (!recordHasExactKeys(value, ["tag", "tempHp"])) {
      return characterSheetIssue(
        "Unexpected fields on knocked-out Character Sheet Hit Points.",
      );
    }
    return Result.succeed({ tag: "knockedOut", tempHp });
  }
  if (value.tag !== "zero") {
    return characterSheetIssue("Expected Character Sheet hit point state.");
  }
  if (!recordHasExactKeys(value, ["tag", "tempHp", "lifecycle"])) {
    return characterSheetIssue(
      "Unexpected fields on zero Character Sheet Hit Points.",
    );
  }
  return Result.map(
    parseStoredZeroHpLifecycle(value.lifecycle),
    (lifecycle) => ({
      tag: "zero" as const,
      tempHp,
      lifecycle,
    }),
  );
}

function parseStoredPositiveHp(
  value: unknown,
): Result.Result<Hp, CharacterSheetIssue> {
  const currentHp = parseHp(value);
  if (Result.isSuccess(currentHp) && currentHp.success === Hp(0))
    return characterSheetIssue(
      "Positive-HP Character Sheet requires positive current HP.",
    );
  return currentHp;
}

function parseStoredZeroHpLifecycle(
  value: unknown,
): Result.Result<CharacterSheetZeroHpLifecycleInput, CharacterSheetIssue> {
  if (!isRecord(value))
    return characterSheetIssue("Expected zero-HP lifecycle.");
  if (value.tag === "stable") {
    const recovery = parseStoredStableRecovery(value.recovery);
    return Result.isFailure(recovery)
      ? Result.fail(recovery.failure)
      : Result.succeed({ tag: "stable", recovery: recovery.success });
  }
  if (value.tag !== "unstable" && value.tag !== "dead") {
    return characterSheetIssue("Expected zero-HP lifecycle state.");
  }
  const deathSaves = parseStoredDeathSaves(value.deathSaves);
  return Result.isFailure(deathSaves)
    ? Result.fail(deathSaves.failure)
    : Result.succeed({ tag: value.tag, deathSaves: deathSaves.success });
}

function parseStoredStableRecovery(
  value: unknown,
): Result.Result<CharacterSheetStableRecovery, CharacterSheetIssue> {
  if (!isRecord(value)) {
    return characterSheetIssue("Expected Stable recovery state.");
  }
  if (value.kind === "regains1HpAfter1d4Hours") {
    if (typeof value.elapsedBeforeRecoveryRoll !== "number") {
      return characterSheetIssue(
        "Stable recovery elapsed time must be elapsed-time ticks.",
      );
    }
    const elapsedBeforeRecoveryRoll = parseElapsedTimeTicks(
      value.elapsedBeforeRecoveryRoll,
    );
    return Result.isFailure(elapsedBeforeRecoveryRoll)
      ? characterSheetIssue(
          "Stable recovery elapsed time must be elapsed-time ticks.",
        )
      : Result.succeed({
          kind: "regains1HpAfter1d4Hours",
          elapsedBeforeRecoveryRoll: elapsedBeforeRecoveryRoll.success,
        });
  }
  if (value.kind !== "regains1HpAfter") {
    return characterSheetIssue("Expected Stable recovery state.");
  }
  if (typeof value.remaining !== "number") {
    return characterSheetIssue(
      "Stable recovery remaining time must be positive elapsed-time ticks.",
    );
  }
  const remaining = parsePositiveElapsedTimeTicks(value.remaining);
  return Result.isFailure(remaining)
    ? characterSheetIssue(
        "Stable recovery remaining time must be positive elapsed-time ticks.",
      )
    : Result.succeed({ kind: "regains1HpAfter", remaining: remaining.success });
}

function parseStoredDeathSaves(
  value: unknown,
): Result.Result<DeathSaves, CharacterSheetIssue> {
  if (!isRecord(value)) return characterSheetIssue("Expected death saves.");
  const successes = Schema.decodeUnknownResult(DeathSaveCountSchema)(
    value.successes,
  );
  if (Result.isFailure(successes)) {
    return characterSheetIssue("Death saves must be counts from 0 to 3.");
  }
  const failures = Schema.decodeUnknownResult(DeathSaveCountSchema)(
    value.failures,
  );
  if (Result.isFailure(failures)) {
    return characterSheetIssue("Death saves must be counts from 0 to 3.");
  }
  return Result.succeed({
    successes: successes.success,
    failures: failures.success,
  });
}

export function parseStoredSpellSlotExpenditures(
  value: unknown,
): Result.Result<
  readonly CharacterSpellSlotExpenditure[],
  CharacterSheetIssue
> {
  if (!Array.isArray(value)) {
    return characterSheetIssue("Spell Slot expenditure state must be a list.");
  }
  return Result.all(value.map(parseStoredSpellSlotExpenditure));
}

function parseStoredSpellSlotExpenditure(
  value: unknown,
): Result.Result<CharacterSpellSlotExpenditure, CharacterSheetIssue> {
  if (
    !isRecord(value) ||
    !recordHasExactKeys(value, ["spellLevel", "expended"])
  ) {
    return characterSheetIssue(
      "Spell Slot expenditure state must contain exactly spell level and expended count.",
    );
  }
  return Result.gen(function* () {
    const spellLevel = yield* parseSpellSlotLevel(value.spellLevel);
    const expended = yield* parseResourceCount(value.expended);
    return { spellLevel, expended };
  });
}

export function parseStoredCreatedSpellSlots(
  value: unknown,
): Result.Result<
  readonly CharacterSheetCreatedSpellSlotState[],
  CharacterSheetIssue
> {
  if (!Array.isArray(value)) {
    return characterSheetIssue("Created Spell Slot state must be a list.");
  }
  return Result.all(value.map(parseStoredCreatedSpellSlot));
}

function parseStoredCreatedSpellSlot(
  value: unknown,
): Result.Result<CharacterSheetCreatedSpellSlotState, CharacterSheetIssue> {
  if (
    !isRecord(value) ||
    !recordHasExactKeys(value, ["spellLevel", "count", "expended"])
  ) {
    return characterSheetIssue(
      "Created Spell Slot state must contain exactly spell level, count, and expended count.",
    );
  }
  return Result.gen(function* () {
    const spellLevel = yield* parseSpellSlotLevel(value.spellLevel);
    const count = yield* parsePositiveResourceCount(value.count);
    const expended = yield* parseResourceCount(value.expended);
    return { spellLevel, count, expended };
  });
}

export function parseStoredPactSlotExpenditure(
  value: unknown,
): Result.Result<
  CharacterPactSlotExpenditure | undefined,
  CharacterSheetIssue
> {
  if (value === undefined) return Result.succeed(undefined);
  if (!isRecord(value) || !recordHasExactKeys(value, ["expended"])) {
    return characterSheetIssue(
      "Pact Slot expenditure state must contain exactly expended count.",
    );
  }
  return Result.map(parseResourceCount(value.expended), (expended) => ({
    expended,
  }));
}

export function parseStoredBookOfShadowsPresence(
  value: unknown,
): Result.Result<
  CharacterSheetBookOfShadowsPresence | undefined,
  CharacterSheetIssue
> {
  if (value === undefined) return Result.succeed(undefined);
  if (
    !isRecord(value) ||
    (value.tag !== "onPerson" && value.tag !== "notOnPerson")
  ) {
    return characterSheetIssue(
      "Character Sheet Book of Shadows presence is invalid.",
    );
  }
  return Result.succeed({ tag: value.tag });
}

export function parseStoredResourceExpenditures(
  value: unknown,
): Result.Result<
  readonly CharacterSheetResourceExpenditure[],
  CharacterSheetIssue
> {
  if (!Array.isArray(value)) {
    return characterSheetIssue(
      "Character Sheet requires resource expenditure state.",
    );
  }
  const expenditures: CharacterSheetResourceExpenditure[] = [];
  for (const expenditure of value) {
    const parsed = parseStoredResourceExpenditure(expenditure);
    if (Result.isFailure(parsed)) return Result.fail(parsed.failure);
    expenditures.push(parsed.success);
  }
  return Result.succeed(expenditures);
}

function parseStoredResourceExpenditure(
  value: unknown,
): Result.Result<CharacterSheetResourceExpenditure, CharacterSheetIssue> {
  if (!isRecord(value)) {
    return characterSheetIssue(
      "Expected Character Sheet resource expenditure.",
    );
  }
  switch (value.tag) {
    case "layOnHandsHealingPool":
      return parseStoredLayOnHandsResourceExpenditure(value);
    case "useCountResource":
      return parseStoredUseCountResourceExpenditure(value);
    case "pointPoolResource":
      return parseStoredPointPoolResourceExpenditure(value);
    case "spellAccessFreeCast":
      return parseStoredSpellAccessFreeCastExpenditure(value);
    default:
      return characterSheetIssue(
        "Expected Character Sheet resource expenditure.",
      );
  }
}

function parseStoredUseCountResourceExpenditure(
  value: Readonly<Record<string, unknown>>,
): Result.Result<CharacterSheetResourceExpenditure, CharacterSheetIssue> {
  if (!recordHasExactKeys(value, ["tag", "unitId", "expended"])) {
    return characterSheetIssue(
      "Character Sheet keyed resource expenditure must contain exactly tag, Unit id, and expended count.",
    );
  }
  const expended = parseResourceCount(value.expended);
  if (Result.isFailure(expended)) return Result.fail(expended.failure);
  const unitId = parseUseCountResourceExpenditureUnitId(value);
  if (Result.isFailure(unitId)) return Result.fail(unitId.failure);
  return Result.succeed({
    tag: "useCountResource",
    unitId: unitId.success,
    expended: expended.success,
  });
}

function parseStoredPointPoolResourceExpenditure(
  value: Readonly<Record<string, unknown>>,
): Result.Result<CharacterSheetResourceExpenditure, CharacterSheetIssue> {
  if (!recordHasExactKeys(value, ["tag", "unitId", "expended"])) {
    return characterSheetIssue(
      "Character Sheet keyed resource expenditure must contain exactly tag, Unit id, and expended count.",
    );
  }
  const expended = parseResourceCount(value.expended);
  if (Result.isFailure(expended)) return Result.fail(expended.failure);
  const unitId = parsePointPoolResourceExpenditureUnitId(value);
  if (Result.isFailure(unitId)) return Result.fail(unitId.failure);
  return Result.succeed({
    tag: "pointPoolResource",
    unitId: unitId.success,
    expended: expended.success,
  });
}

function parseStoredSpellAccessFreeCastExpenditure(
  value: Readonly<Record<string, unknown>>,
): Result.Result<CharacterSheetResourceExpenditure, CharacterSheetIssue> {
  if (
    !recordHasExactKeys(value, [
      "tag",
      "sourceUnitId",
      "spellId",
      "expended",
    ]) ||
    typeof value.sourceUnitId !== "string" ||
    typeof value.spellId !== "string"
  ) {
    return characterSheetIssue(
      "Character Sheet Spell Access free-cast expenditure must contain exactly tag, source Unit id, spell Unit id, and expended count.",
    );
  }
  const expended = parseResourceCount(value.expended);
  if (Result.isFailure(expended)) return Result.fail(expended.failure);
  return Result.gen(function* () {
    const sourceUnitId = yield* parseStoredUnitId(value.sourceUnitId);
    const spellId = yield* parseStoredUnitId(value.spellId);
    return {
      tag: "spellAccessFreeCast" as const,
      sourceUnitId,
      spellId,
      expended: expended.success,
    };
  });
}

function parseStoredLayOnHandsResourceExpenditure(
  value: Readonly<Record<string, unknown>>,
): Result.Result<CharacterSheetResourceExpenditure, CharacterSheetIssue> {
  if (!recordHasExactKeys(value, ["tag", "expended"])) {
    return characterSheetIssue(
      "Character Sheet tagged resource expenditure must contain exactly tag and expended count.",
    );
  }
  const expended = parseResourceCount(value.expended);
  if (Result.isFailure(expended)) return Result.fail(expended.failure);
  return Result.succeed({
    tag: "layOnHandsHealingPool",
    expended: expended.success,
  });
}

export function parseStoredDruidWildShapeKnownForms(
  value: unknown,
): Result.Result<
  CharacterSheetDruidWildShapeKnownForms | undefined,
  CharacterSheetIssue
> {
  if (value === undefined) return Result.succeed(undefined);
  if (!isRecord(value) || !recordHasExactKeys(value, ["statBlockIds"])) {
    return characterSheetIssue("Expected Wild Shape known-form state.");
  }
  const statBlockIds = Schema.decodeUnknownResult(Schema.Array(StatBlockId))(
    value.statBlockIds,
  );
  return Result.isFailure(statBlockIds)
    ? characterSheetIssue("Expected Wild Shape known-form state.")
    : Result.succeed({ statBlockIds: statBlockIds.success });
}

export function parseStoredDruidCircleLand(
  value: unknown,
): Result.Result<
  CharacterSheetDruidCircleLand | undefined,
  CharacterSheetIssue
> {
  if (value === undefined) return Result.succeed(undefined);
  if (!isRecord(value) || !isDruidCircleLandChoice(value.land)) {
    return characterSheetIssue(
      "Expected Circle of the Land selected land state.",
    );
  }
  return Result.succeed({ land: value.land });
}

function parseUseCountResourceExpenditureUnitId(
  expenditure: Record<string, unknown>,
): Result.Result<UnitRecord["id"], CharacterSheetIssue> {
  if (typeof expenditure.unitId !== "string") {
    return characterSheetIssue(
      "Character Sheet use-count expenditure requires a supported class feature Unit id.",
    );
  }
  return parseStoredUnitId(expenditure.unitId);
}

function parsePointPoolResourceExpenditureUnitId(
  expenditure: Record<string, unknown>,
): Result.Result<CharacterSheetPointPoolResourceUnitId, CharacterSheetIssue> {
  const id = parseStoredUnitId(expenditure.unitId);
  if (
    Result.isSuccess(id) &&
    isCharacterSheetPointPoolResourceUnitId(id.success)
  ) {
    return Result.succeed(id.success);
  }
  return characterSheetIssue(
    "Character Sheet point-pool expenditure requires a supported class feature Unit id.",
  );
}

function parseStoredUnitId(
  value: unknown,
): Result.Result<UnitRecord["id"], CharacterSheetIssue> {
  const id = Schema.decodeUnknownResult(UnitId)(value);
  return Result.isFailure(id)
    ? characterSheetIssue(id.failure.message)
    : Result.succeed(id.success);
}

export function parseResourceCount(
  value: unknown,
): Result.Result<ResourceCount, CharacterSheetIssue> {
  return isNonNegativeInteger(value)
    ? Result.succeed(resourceCount(value))
    : characterSheetIssue("Expected nonnegative resource count.");
}

function parsePositiveResourceCount(
  value: unknown,
): Result.Result<ResourceCount, CharacterSheetIssue> {
  return isPositiveInteger(value)
    ? Result.succeed(resourceCount(value))
    : characterSheetIssue("Expected positive resource count.");
}

function parseSpellSlotLevel(
  value: unknown,
): Result.Result<SpellSlotLevel, CharacterSheetIssue> {
  const level = Schema.decodeUnknownResult(SpellSlotLevel)(value);
  return Result.isFailure(level)
    ? characterSheetIssue("Expected Spell Slot level from 1 to 9.")
    : Result.succeed(level.success);
}
