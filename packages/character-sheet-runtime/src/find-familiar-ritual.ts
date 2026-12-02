// RAW-COVERAGE: runtime-owner RAW-WIZARD-FIND-FAMILIAR-RITUAL-PROGRESS-001
// KERNEL-COVERAGE: runtime-owner SHEET.SPELLBOOK_RITUAL.RETAINED_CASTING_PROGRESS
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.find-familiar-ritual-progress
import { Option, Result, Schema } from "effect";
import { unitId } from "@dnd/shared/game-facts";
import {
  ELAPSED_TIME_TICKS_PER_HOUR,
  ELAPSED_TIME_TICKS_PER_MINUTE,
  elapsedTimeTicks,
  ElapsedTimeTicksSchema,
  PositiveElapsedTimeTicksSchema,
  type PositiveElapsedTimeTicks,
} from "@dnd/shared/elapsed-time";
import {
  EMPTY_CONDITION_STATE,
  applyCondition,
  isIncapacitated,
} from "@dnd/shared-algebras/conditions-algebra";
import {
  characterSheetCompanion,
  settleWizardSpellbookFamiliar,
} from "./companions.ts";
import { characterSheetSpellbookRitualAccess } from "./spell-invocation.ts";
import { characterSheetTopLevelSpellCastingTime } from "./spell-profile-shape.ts";
import {
  RITUAL_ADDITIONAL_CASTING_TIME_MINUTES,
  CharacterSheetIdSchema,
  characterSheetIssue,
  type CharacterSheet,
  type CharacterSheetIssue,
  type CharacterSheetRetainedCompanionCreationInput,
  type SheetBuildHistory,
} from "./sheet-types.ts";

const findFamiliar = unitId("find_familiar");
const wizard = unitId("class_wizard");

export const RitualAttemptOrdinalSchema = Schema.Number.pipe(
  Schema.check(
    Schema.isInt(),
    Schema.isGreaterThanOrEqualTo(1),
    Schema.isLessThanOrEqualTo(Number.MAX_SAFE_INTEGER),
  ),
  Schema.brand("RitualAttemptOrdinal"),
);
export type RitualAttemptOrdinal = typeof RitualAttemptOrdinalSchema.Type;
const ritualAttemptOrdinal = RitualAttemptOrdinalSchema.make;
const requiredCastingTicks = PositiveElapsedTimeTicksSchema.check(
  Schema.isLessThanOrEqualTo(Number.MAX_SAFE_INTEGER),
);
export const FindFamiliarRitualProgressSchema = Schema.Struct({
  casterId: CharacterSheetIdSchema,
  ordinal: RitualAttemptOrdinalSchema,
  elapsed: ElapsedTimeTicksSchema,
  requiredElapsedTicks: requiredCastingTicks,
});
type RitualProgress = typeof FindFamiliarRitualProgressSchema.Type;

type RitualFamiliarEffect = Pick<
  CharacterSheetRetainedCompanionCreationInput,
  "companionId" | "selectedForm" | "creatureTypeOverrideChoiceId"
>;
type ActiveRitual = {
  readonly progress: RitualProgress;
  readonly sourceUnitId: typeof wizard;
  readonly effect: RitualFamiliarEffect;
};

export type RetainedFindFamiliarRitual = {
  readonly nextOrdinal: RitualAttemptOrdinal;
  readonly active?: ActiveRitual;
};

type ActiveFindFamiliarRitual = RetainedFindFamiliarRitual & {
  readonly active: ActiveRitual;
};

type RitualOwner<History extends SheetBuildHistory> = Pick<
  CharacterSheetRetainedCompanionCreationInput<History>,
  "sheet" | "unitLibrary" | "statBlockCatalog"
> & { readonly casting?: RetainedFindFamiliarRitual };

export function findFamiliarRitualGeneration(
  casting?: RetainedFindFamiliarRitual,
): RitualAttemptOrdinal {
  return casting?.nextOrdinal ?? ritualAttemptOrdinal(1);
}

type RitualStartTableFacts = {
  readonly readingSpellbookForSource: typeof wizard;
  readonly concentrationEstablished: true;
  readonly verbalAndSomaticComponentsAvailable: true;
  readonly burningIncenseValueGp: number;
};

type RitualInterval = {
  readonly expected: RitualProgress;
  readonly ticks: PositiveElapsedTimeTicks;
  readonly readingSpellbookForSource: typeof wizard;
  readonly keptConcentration: true;
  readonly tookRequiredMagicActions: true;
  readonly suppliedVerbalAndSomaticComponents: true;
  readonly burningIncenseValueGp: number;
} & (
  | { readonly kind: "continuousCasting" }
  | {
      readonly kind: "completion";
      readonly tableConsumedBurningIncense: true;
      readonly placement?: {
        readonly unoccupied: true;
        readonly feetFromCaster: number;
      };
    }
);

function casterCannotConcentrate(
  sheet: CharacterSheet<SheetBuildHistory>,
): boolean {
  return (
    sheet.hitPoints.tag !== "positive" ||
    isIncapacitated(
      sheet.conditions.reduce(
        (state, condition) => applyCondition(state, condition),
        EMPTY_CONDITION_STATE,
      ),
    )
  );
}

export function reconcileFindFamiliarRitualConcentration(
  sheet: CharacterSheet<SheetBuildHistory>,
  casting: RetainedFindFamiliarRitual,
): RetainedFindFamiliarRitual {
  return casting.active !== undefined && casterCannotConcentrate(sheet)
    ? { nextOrdinal: casting.nextOrdinal }
    : casting;
}

function ritualCastingContract(
  owner: Pick<RitualOwner<SheetBuildHistory>, "sheet" | "unitLibrary">,
) {
  const access = characterSheetSpellbookRitualAccess({
    build: owner.sheet.build,
    unitLibrary: owner.unitLibrary,
    spellId: findFamiliar,
    spellcastingSourceUnitId: wizard,
  });
  if (Result.isFailure(access)) return Result.fail(access.failure);
  const spell = access.success.spell;
  const castingTime = characterSheetTopLevelSpellCastingTime(spell.mechanics);
  if (castingTime?.kind !== "hours")
    return characterSheetIssue(
      "Find Familiar Ritual requires the authored hours casting time.",
    );
  const { components, range } = spell.mechanics;
  if (
    components.v !== true ||
    components.s !== true ||
    components.material.kind !== "present" ||
    components.material.consumed !== true ||
    Option.isNone(components.material.costGp) ||
    Number(components.material.costGp.value) !== 10 ||
    range.kind !== "point" ||
    Number(range.feet) !== 10
  )
    return characterSheetIssue(
      "Find Familiar Ritual requires the authored burning-incense and point placement contract.",
    );
  const required =
    castingTime.amount * ELAPSED_TIME_TICKS_PER_HOUR +
    RITUAL_ADDITIONAL_CASTING_TIME_MINUTES * ELAPSED_TIME_TICKS_PER_MINUTE;
  const ticks = Schema.decodeResult(requiredCastingTicks)(required);
  return Result.isSuccess(ticks)
    ? Result.succeed({ ticks: ticks.success, spell })
    : characterSheetIssue("Find Familiar Ritual casting time is out of range.");
}

function boundRitualContract(
  owner: Pick<RitualOwner<SheetBuildHistory>, "sheet" | "unitLibrary">,
  active: ActiveRitual,
) {
  const current = ritualCastingContract(owner);
  if (Result.isFailure(current)) return Result.fail(current.failure);
  if (
    active.sourceUnitId !== wizard ||
    current.success.ticks !== active.progress.requiredElapsedTicks
  )
    return characterSheetIssue(
      "The current Find Familiar Ritual source or casting time differs from the accepted attempt.",
    );
  return current;
}

export function characterSheetFindFamiliarRitualContract(
  owner: Pick<RitualOwner<SheetBuildHistory>, "sheet" | "unitLibrary">,
) {
  if (casterCannotConcentrate(owner.sheet))
    return characterSheetIssue(
      "Find Familiar Ritual requires a caster who can concentrate.",
    );
  return Result.map(ritualCastingContract(owner), ({ ticks }) => ({
    spellId: findFamiliar,
    spellcastingSourceUnitId: wizard,
    requiredElapsedTicks: ticks,
  }));
}

function settleFamiliar<History extends SheetBuildHistory>(
  owner: RitualOwner<History>,
  effect: RitualFamiliarEffect,
  spell: Parameters<typeof settleWizardSpellbookFamiliar>[1],
): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  return settleWizardSpellbookFamiliar(
    {
      sheet: owner.sheet,
      unitLibrary: owner.unitLibrary,
      statBlockCatalog: owner.statBlockCatalog,
      ...effect,
    },
    spell,
  );
}

function tableMaterialQualifies(gp: number): boolean {
  return Number.isFinite(gp) && gp >= 10;
}

export type FindFamiliarRitualIssue =
  | CharacterSheetIssue
  | {
      readonly tag: "staleRitualProgress" | "staleRitualGeneration";
      readonly message: string;
    };

function activeWithProgress<History extends SheetBuildHistory>(
  owner: RitualOwner<History>,
  expected: RitualProgress,
): Result.Result<ActiveRitual, FindFamiliarRitualIssue> {
  const active = owner.casting?.active;
  if (
    active === undefined ||
    expected.casterId !== owner.sheet.characterId ||
    expected.casterId !== active.progress.casterId ||
    expected.ordinal !== active.progress.ordinal ||
    expected.elapsed !== active.progress.elapsed ||
    expected.requiredElapsedTicks !== active.progress.requiredElapsedTicks
  )
    return Result.fail({
      tag: "staleRitualProgress",
      message: "Find Familiar Ritual progress is stale.",
    });
  return Result.succeed(active);
}

export function startFindFamiliarRitual<History extends SheetBuildHistory>(
  owner: RitualOwner<History>,
  input: {
    readonly expectedGeneration: RitualAttemptOrdinal;
    readonly effect: RitualFamiliarEffect;
    readonly table: RitualStartTableFacts;
  },
): Result.Result<ActiveFindFamiliarRitual, FindFamiliarRitualIssue> {
  const ordinal = findFamiliarRitualGeneration(owner.casting);
  if (input.expectedGeneration !== ordinal)
    return Result.fail({
      tag: "staleRitualGeneration",
      message: "Find Familiar Ritual start generation is stale.",
    });
  if (owner.casting?.active !== undefined)
    return characterSheetIssue(
      "The caster already has an active Find Familiar Ritual.",
    );
  if (casterCannotConcentrate(owner.sheet))
    return characterSheetIssue(
      "Find Familiar Ritual requires a caster who can concentrate.",
    );
  const contract = ritualCastingContract(owner);
  if (Result.isFailure(contract)) return Result.fail(contract.failure);
  if (
    input.table?.concentrationEstablished !== true ||
    input.table.verbalAndSomaticComponentsAvailable !== true ||
    input.table.readingSpellbookForSource !== wizard ||
    !tableMaterialQualifies(input.table.burningIncenseValueGp)
  )
    return characterSheetIssue(
      "Find Familiar Ritual needs Concentration, its verbal and somatic components, Wizard spellbook reading, and at least 10 GP of burning incense.",
    );
  const prospect = settleFamiliar(owner, input.effect, contract.success.spell);
  if (Result.isFailure(prospect)) return Result.fail(prospect.failure);
  if (!Number.isSafeInteger(ordinal + 1))
    return characterSheetIssue(
      "Find Familiar Ritual attempt allocation is exhausted.",
    );
  return Result.succeed({
    nextOrdinal: ritualAttemptOrdinal(ordinal + 1),
    active: {
      progress: {
        casterId: owner.sheet.characterId,
        ordinal,
        elapsed: elapsedTimeTicks(0),
        requiredElapsedTicks: contract.success.ticks,
      },
      sourceUnitId: wizard,
      effect: input.effect,
    },
  });
}

type RitualAdvance<History extends SheetBuildHistory> =
  | {
      readonly tag: "interrupted";
      readonly cause: "casterIncapacitated";
      readonly casting: RetainedFindFamiliarRitual;
    }
  | { readonly tag: "casting"; readonly casting: ActiveFindFamiliarRitual }
  | {
      readonly tag: "settled";
      readonly casting: RetainedFindFamiliarRitual;
      readonly sheet: CharacterSheet<History>;
      readonly companionId: RitualFamiliarEffect["companionId"];
    };

export function advanceFindFamiliarRitual<History extends SheetBuildHistory>(
  owner: RitualOwner<History>,
  interval: RitualInterval,
): Result.Result<RitualAdvance<History>, FindFamiliarRitualIssue> {
  const current = activeWithProgress(owner, interval.expected);
  if (Result.isFailure(current)) return Result.fail(current.failure);
  const active = current.success;
  const nextOrdinal = ritualAttemptOrdinal(active.progress.ordinal + 1);
  if (casterCannotConcentrate(owner.sheet))
    return Result.succeed({
      tag: "interrupted",
      cause: "casterIncapacitated",
      casting: { nextOrdinal },
    });
  if (
    interval.keptConcentration !== true ||
    interval.suppliedVerbalAndSomaticComponents !== true ||
    interval.tookRequiredMagicActions !== true ||
    interval.readingSpellbookForSource !== active.sourceUnitId ||
    !tableMaterialQualifies(interval.burningIncenseValueGp)
  )
    return characterSheetIssue(
      "Find Familiar Ritual elapsed time requires maintained Concentration, its components and spellbook, and continuous Magic actions.",
    );
  const contract = boundRitualContract(owner, active);
  if (Result.isFailure(contract)) return Result.fail(contract.failure);
  const elapsed = active.progress.elapsed + interval.ticks;
  if (
    !Number.isSafeInteger(elapsed) ||
    interval.ticks <= 0 ||
    elapsed > active.progress.requiredElapsedTicks
  )
    return characterSheetIssue(
      "Find Familiar Ritual elapsed time must fit its remaining casting duration.",
    );
  if (elapsed === active.progress.requiredElapsedTicks)
    return finishFindFamiliarRitual(
      owner,
      active,
      interval,
      nextOrdinal,
      contract.success.spell,
    );
  if (interval.kind === "completion")
    return characterSheetIssue(
      "Find Familiar Ritual is not yet ready to finish.",
    );
  return Result.succeed({
    tag: "casting",
    casting: {
      nextOrdinal,
      active: {
        ...active,
        progress: { ...active.progress, elapsed: elapsedTimeTicks(elapsed) },
      },
    },
  });
}

function finishFindFamiliarRitual<History extends SheetBuildHistory>(
  owner: RitualOwner<History>,
  active: ActiveRitual,
  interval: RitualInterval,
  nextOrdinal: RitualAttemptOrdinal,
  spell: Parameters<typeof settleWizardSpellbookFamiliar>[1],
): Result.Result<RitualAdvance<History>, FindFamiliarRitualIssue> {
  if (
    interval.kind !== "completion" ||
    interval.tableConsumedBurningIncense !== true
  )
    return characterSheetIssue(
      "Find Familiar Ritual completion needs consumed incense.",
    );
  const existing = characterSheetCompanion(owner.sheet);
  const needsPlacement =
    existing.tag !== "retainedOneAtATime" ||
    existing.companion.manifestation.tag === "disappearedAtZeroHitPoints";
  if (needsPlacement && !validFamiliarPlacement(interval.placement))
    return characterSheetIssue(
      "Find Familiar Ritual manifestation needs an unoccupied space within 10 feet.",
    );
  if (!needsPlacement && interval.placement !== undefined)
    return characterSheetIssue(
      "A familiar adopting a different form does not require a new placement.",
    );
  return Result.map(settleFamiliar(owner, active.effect, spell), (sheet) => ({
    tag: "settled",
    casting: { nextOrdinal },
    companionId: active.effect.companionId,
    sheet,
  }));
}

function validFamiliarPlacement(
  placement: Extract<
    RitualInterval,
    { readonly kind: "completion" }
  >["placement"],
): boolean {
  return (
    placement?.unoccupied === true &&
    Number.isFinite(placement.feetFromCaster) &&
    placement.feetFromCaster >= 0 &&
    placement.feetFromCaster <= 10
  );
}

export function interruptFindFamiliarRitual<History extends SheetBuildHistory>(
  owner: RitualOwner<History>,
  input: {
    readonly expected: RitualProgress;
    readonly cause:
      | "concentrationBroken"
      | "stoppedReadingSpellbook"
      | "stoppedCasting";
  },
): Result.Result<RetainedFindFamiliarRitual, FindFamiliarRitualIssue> {
  return Result.map(activeWithProgress(owner, input.expected), (active) => ({
    nextOrdinal: ritualAttemptOrdinal(active.progress.ordinal + 1),
  }));
}

export function restoreFindFamiliarRitual<History extends SheetBuildHistory>(
  owner: RitualOwner<History>,
  retained: RetainedFindFamiliarRitual,
): Result.Result<RetainedFindFamiliarRitual, CharacterSheetIssue> {
  if (!Number.isSafeInteger(retained.nextOrdinal) || retained.nextOrdinal < 2)
    return characterSheetIssue(
      "Stored Find Familiar Ritual generation is invalid.",
    );
  const active = retained.active;
  if (active === undefined) return Result.succeed(retained);
  if (
    active.sourceUnitId !== wizard ||
    active.progress.casterId !== owner.sheet.characterId ||
    active.progress.ordinal !== retained.nextOrdinal - 1 ||
    !Number.isSafeInteger(active.progress.elapsed) ||
    active.progress.elapsed < 0
  )
    return characterSheetIssue(
      "Stored Find Familiar Ritual belongs to a different source or caster, or has invalid progress.",
    );
  const contract = boundRitualContract(owner, active);
  if (Result.isFailure(contract)) return Result.fail(contract.failure);
  if (casterCannotConcentrate(owner.sheet))
    return characterSheetIssue(
      "Stored Find Familiar Ritual caster cannot concentrate.",
    );
  if (active.progress.elapsed >= active.progress.requiredElapsedTicks)
    return characterSheetIssue(
      "Stored Find Familiar Ritual already reached its casting duration.",
    );
  return Result.map(
    settleFamiliar(owner, active.effect, contract.success.spell),
    () => retained,
  );
}
