import { characterClassLevel } from "@dnd/shared/game-facts";
import { Match, Result } from "effect";
import {
  applyAttackRollDefenseSelection,
  applyWeaponMasterySelection,
  selectedWeaponMasteryUnitIds,
} from "./mutable-class-choices.ts";
import { weaponMasteryChoiceProfileForFeature } from "./weapon-mastery.ts";
import { characterBuildAttunementIssues } from "./character-build-attunement.ts";
import { characterBuildWeaponDawnUseIssues } from "./character-build-weapon-dawn-use.ts";
import {
  ownedItemInstanceIssues,
  validateCharacterBuildEquipmentLoadout,
} from "./character-build-equipment.ts";
import { characterProgressionNextLevel } from "./character-progression-types.ts";
import {
  applyCharacterBuildClassLevel,
  preparationSourceForLevelGain,
  type CharacterBuildClassLevelGain,
  type CharacterBuildAdvancementIssue,
  type CharacterBuildFighterFightingStyleReplacementLevelGain,
  type CharacterBuildFightingStyleReplacementRoute,
  type CharacterBuildFightingStyleReplacementRouteEvent,
  type CharacterBuildWarlockInvocationRouteRejectionIssue,
  type CharacterBuildWarlockLevelGain,
  type CharacterBuildWarlockLevelGainAcceptedRouteEvent,
  type CharacterBuildWarlockLevelGainRejectedRouteEvent,
  type CharacterBuildWarlockLevelGainRoute,
} from "./character-build-advancement.ts";
import type {
  AcceptedCharacterLevelGain,
  CharacterDevelopmentIssue,
  CharacterMutableFeatureSelection,
  CharacterPreparedSpellSelection,
  RetainedCharacterEquipment,
  StoredCharacterBuild,
  StoredCharacterDevelopment,
} from "./character-development-types.ts";
import { finalizeCharacterDecisions } from "./finalization.ts";
import {
  preparationReplacementSource,
  restoreCharacterPreparedSpellSelection,
  samePreparedSpellOrder,
} from "./prepared-spell-selection.ts";
import { resolveCharacterClassLevelGain } from "./resolve-character-class-level-gain.ts";
import type { CharacterCreationSupportProfile } from "./support-gates.ts";
import {
  nonEmptyReadonlyArray,
  type CharacterBuild,
  type CharacterBuildProjection,
  type UnitCatalog,
} from "./types.ts";

type CharacterBuildAdvanceInput = {
  readonly build: CharacterBuild;
  readonly unitLibrary: UnitCatalog;
  readonly levelGain: CharacterBuildClassLevelGain;
  readonly supportProfile?: CharacterCreationSupportProfile;
};

function preparedSpellIdsForLevelGain(input: CharacterBuildAdvanceInput) {
  return Result.gen(function* () {
    const { levelGain, unitLibrary } = input;
    const preparationSource = preparationSourceForLevelGain(input);
    if (preparationSource === undefined) return undefined;
    const selected = preparationSource.source.preparedSpells;
    if (preparationSource.kind !== "longRest") return selected;
    if (
      "preparedSpellcasting" in levelGain &&
      levelGain.preparedSpellcasting.preparedSpellReplacement !== undefined
    ) {
      return yield* Result.fail({
        code: "listPreparedSpellReplacementRequiresLongRest",
        message:
          "This prepared spell list allows replacement after a Long Rest.",
      } satisfies CharacterBuildAdvancementIssue);
    }
    const replayFailure = (
      cause: CharacterDevelopmentIssue,
    ): CharacterBuildAdvancementIssue => ({
      code: "invalidPreparationReplay",
      cause,
      message:
        "Cannot establish the retained preparation before the class level gain.",
    });
    const derived = yield* Result.mapError(
      restoreCharacterDevelopment({
        ...input,
        development: input.build.development,
      }),
      replayFailure,
    );
    const sourceUnitId = levelGain.classUnitId;
    const baseline = derived.spellcasting?.sources.find(
      (entry) => entry.sourceUnitId === sourceUnitId,
    );
    if (
      baseline !== undefined &&
      samePreparedSpellOrder(baseline.preparedSpells, selected)
    ) {
      return undefined;
    }
    yield* Result.mapError(
      restoreCharacterPreparedSpellSelection({
        build: derived,
        unitLibrary,
        sourceUnitId,
        preparedSpellIds: selected,
      }),
      (cause) => replayFailure({ tag: "invalidRetainedPreparation", cause }),
    );
    return selected;
  });
}

export function advanceCharacterBuildClassLevel(
  input: CharacterBuildAdvanceInput,
): Result.Result<CharacterBuild, CharacterBuildAdvancementIssue> {
  return Result.gen(function* () {
    const build = yield* applyCharacterBuildClassLevel(input);
    const { levelGain } = input;
    const preparedSpellIdsBeforeGain =
      yield* preparedSpellIdsForLevelGain(input);
    const preparation =
      preparedSpellIdsBeforeGain === undefined
        ? {}
        : { preparedSpellIdsBeforeGain };
    const accepted: AcceptedCharacterLevelGain =
      "weaponMastery" in levelGain
        ? {
            gain: levelGain,
            masteredWeaponIdsBeforeGain: selectedWeaponMasteryUnitIds(
              input.build,
              levelGain.weaponMastery.featureUnitId,
            ),
            ...preparation,
          }
        : { gain: levelGain, ...preparation };
    return {
      ...build,
      development: {
        ...input.build.development,
        levelGains: [...input.build.development.levelGains, accepted],
      },
    };
  });
}

export function advanceCharacterBuildFightingStyleReplacementWithRoute<
  RouteEvent,
>(input: {
  readonly build: CharacterBuild;
  readonly unitLibrary: UnitCatalog;
  readonly levelGain: CharacterBuildFighterFightingStyleReplacementLevelGain;
  readonly route: readonly RouteEvent[];
}): Result.Result<
  CharacterBuildFightingStyleReplacementRoute<RouteEvent>,
  CharacterBuildAdvancementIssue
> {
  const advanced = advanceCharacterBuildClassLevel({
    build: input.build,
    unitLibrary: input.unitLibrary,
    levelGain: input.levelGain,
  });
  /* v8 ignore start -- @preserve -- The route constructor already admitted every class-level gain invariant consumed by the reducer. */
  if (Result.isFailure(advanced)) return Result.fail(advanced.failure);
  /* v8 ignore stop -- @preserve */

  return Result.succeed({
    build: advanced.success,
    route: [...input.route, routeApplyFightingStyleReplacementFill()],
  });
}

export function applyCharacterBuildWarlockLevelGainWithRoute<
  RouteEvent,
>(input: {
  readonly build: CharacterBuild;
  readonly unitLibrary: UnitCatalog;
  readonly levelGain: CharacterBuildWarlockLevelGain;
  readonly route: readonly RouteEvent[];
}): Result.Result<
  CharacterBuildWarlockLevelGainRoute<RouteEvent>,
  CharacterBuildAdvancementIssue
> {
  const advanced = advanceCharacterBuildClassLevel({
    build: input.build,
    unitLibrary: input.unitLibrary,
    levelGain: input.levelGain,
  });
  if (Result.isSuccess(advanced)) {
    return Result.succeed({
      tag: "accepted",
      build: advanced.success,
      route: [...input.route, routeApplyWarlockLevelGainFill()],
    });
  }

  if (isWarlockInvocationRouteRejectionIssue(advanced.failure)) {
    return Result.succeed({
      tag: "rejected",
      build: input.build,
      issue: advanced.failure,
      route: [...input.route, routeRejectWarlockInvocationSelectionFill()],
    });
  }

  return Result.fail(advanced.failure);
}

function routeApplyFightingStyleReplacementFill(): CharacterBuildFightingStyleReplacementRouteEvent {
  return {
    kind: "applyCreationFillBatch",
    subject: "selectedReference",
    fills: ["choiceSet"],
    holes: [],
    owner: "characterBuild",
  };
}

function routeApplyWarlockLevelGainFill(): CharacterBuildWarlockLevelGainAcceptedRouteEvent {
  return {
    kind: "applyCreationFillBatch",
    subject: "selectedReference",
    fills: ["choiceSet"],
    holes: [],
    owner: "characterBuild",
  };
}

function routeRejectWarlockInvocationSelectionFill(): CharacterBuildWarlockLevelGainRejectedRouteEvent {
  return {
    kind: "applyCreationFillBatch",
    subject: "selectedReference",
    fills: ["choiceSet"],
    holes: ["unitChoice"],
    owner: "creationSupportProfileAdmission",
  };
}

function isWarlockInvocationRouteRejectionIssue(
  issue: CharacterBuildAdvancementIssue,
): issue is CharacterBuildWarlockInvocationRouteRejectionIssue {
  return (
    issue.code === "lockedEldritchInvocationReplacement" ||
    issue.code === "duplicateEldritchInvocationSelection" ||
    issue.code === "unmetEldritchInvocationPrerequisite"
  );
}

export function retainCharacterBuild(input: {
  readonly build: CharacterBuild;
  readonly unitLibrary: UnitCatalog;
  readonly supportProfile?: CharacterCreationSupportProfile;
}): Result.Result<StoredCharacterBuild, CharacterDevelopmentIssue> {
  const { build, unitLibrary } = input;
  const { startingEquipmentCurrencyRemainderCp: _coin, ...equipment } =
    build.equipment;
  return Result.gen(function* () {
    const derived = yield* restoreCharacterDevelopment({
      ...input,
      development: build.development,
    });
    const preparedSpells: CharacterPreparedSpellSelection[] = [];
    for (const { sourceUnitId } of derived.spellcasting?.sources ?? []) {
      const selection = yield* retainedPreparationForSource({
        build,
        derived,
        unitLibrary,
        sourceUnitId,
      });
      if (selection !== undefined) preparedSpells.push(selection);
    }
    return {
      development: build.development,
      preparedSpells,
      equipment,
      mutableFeatureSelections: retainMutableFeatureSelections(
        build,
        unitLibrary,
      ),
    };
  });
}

function retainedPreparationForSource(input: {
  readonly build: CharacterBuild;
  readonly derived: CharacterBuild;
  readonly unitLibrary: UnitCatalog;
  readonly sourceUnitId: CharacterPreparedSpellSelection["sourceUnitId"];
}): Result.Result<
  CharacterPreparedSpellSelection | undefined,
  RetainedPreparationIssue
> {
  const { build, derived, unitLibrary, sourceUnitId } = input;
  const preparation = preparationReplacementSource({
    build: derived,
    unitLibrary,
    sourceUnitId,
  });
  if (Result.isFailure(preparation)) return Result.succeed(undefined);
  const live = build.spellcasting?.sources.find(
    (source) => source.sourceUnitId === sourceUnitId,
  );
  if (live === undefined)
    return Result.fail({
      tag: "invalidRetainedPreparation",
      cause: {
        sourceUnitId,
        message: "The build is missing an owned mutable preparation source.",
      },
    });
  const preparedSpellIds = live.preparedSpells;
  if (
    preparation.success.kind === "longRest" &&
    samePreparedSpellOrder(
      preparation.success.source.preparedSpells,
      preparedSpellIds,
    )
  )
    return Result.succeed(undefined);
  return Result.mapBoth(
    restoreCharacterPreparedSpellSelection({
      build: derived,
      unitLibrary,
      sourceUnitId,
      preparedSpellIds,
    }),
    {
      onFailure: (cause): RetainedPreparationIssue => ({
        tag: "invalidRetainedPreparation",
        cause,
      }),
      onSuccess: () => ({ sourceUnitId, preparedSpellIds }),
    },
  );
}

export function restoreCharacterDevelopment(input: {
  readonly development: StoredCharacterDevelopment;
  readonly unitLibrary: UnitCatalog;
  readonly supportProfile?: CharacterCreationSupportProfile;
}): Result.Result<CharacterBuild, CharacterDevelopmentIssue> {
  const { development, unitLibrary, supportProfile } = input;
  return Result.flatMap(
    finalizeCharacterDecisions({
      decisions: development.creation,
      unitLibrary,
      ...(supportProfile === undefined ? {} : { supportProfile }),
    }),
    (build) => replayLevelGains(build, development.levelGains, unitLibrary),
  );
}

export function restoreCharacterBuild(input: {
  readonly retained: StoredCharacterBuild;
  readonly unitLibrary: UnitCatalog;
  readonly supportProfile?: CharacterCreationSupportProfile;
}): Result.Result<CharacterBuild, CharacterDevelopmentIssue> {
  const { retained, ...rules } = input;
  return Result.flatMap(
    restoreCharacterDevelopment({
      ...rules,
      development: retained.development,
    }),
    (build) =>
      restoreCharacterBuildPlayState({
        build,
        unitLibrary: rules.unitLibrary,
        equipment: retained.equipment,
        preparedSpells: retained.preparedSpells,
        mutableFeatureSelections: retained.mutableFeatureSelections,
      }),
  );
}

type RetainedPreparationIssue = Extract<
  CharacterDevelopmentIssue,
  { readonly tag: "invalidRetainedPreparation" }
>;
type RetainedFeatureSelectionIssue = Extract<
  CharacterDevelopmentIssue,
  { readonly tag: "invalidRetainedFeatureSelection" }
>;
type RetainedEquipmentIssue = Extract<
  CharacterDevelopmentIssue,
  { readonly tag: "invalidRetainedEquipment" }
>;

export function restoreCharacterBuildPlayState(input: {
  readonly build: CharacterBuild;
  readonly unitLibrary: UnitCatalog;
  readonly preparedSpells: readonly CharacterPreparedSpellSelection[];
  readonly equipment: RetainedCharacterEquipment;
  readonly mutableFeatureSelections: readonly CharacterMutableFeatureSelection[];
}): Result.Result<
  CharacterBuild,
  | RetainedPreparationIssue
  | RetainedEquipmentIssue
  | RetainedFeatureSelectionIssue
> {
  const {
    build,
    unitLibrary,
    preparedSpells,
    equipment,
    mutableFeatureSelections,
  } = input;
  return Result.gen(function* () {
    const prepared = yield* restoreRetainedPreparation(
      build,
      preparedSpells,
      unitLibrary,
    );
    yield* validateRetainedCharacterEquipment({
      build: prepared,
      equipment,
      unitLibrary,
    });
    const features = yield* restoreMutableFeatureSelections(
      prepared,
      unitLibrary,
      mutableFeatureSelections,
    );
    return {
      ...prepared,
      features,
      equipment: {
        startingEquipmentCurrencyRemainderCp:
          prepared.equipment.startingEquipmentCurrencyRemainderCp,
        ...equipment,
      },
    };
  });
}

export function validateRetainedCharacterEquipment(input: {
  readonly build: CharacterBuildProjection;
  readonly equipment: RetainedCharacterEquipment;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<void, RetainedEquipmentIssue> {
  const validation = validateCharacterBuildEquipmentLoadout(input);
  const loadoutIssues = Result.isSuccess(validation) ? [] : validation.failure;
  const starting = input.build.equipment.loadout;
  const causes = nonEmptyReadonlyArray([
    ...ownedItemInstanceIssues(input.equipment.owned, input.unitLibrary),
    ...characterBuildAttunementIssues(input),
    ...characterBuildWeaponDawnUseIssues(input),
    // The owned item's own issue already says that it needs a damage type.
    ...loadoutIssues.filter(
      (issue) =>
        issue.tag !== "wornItemDamageTypeUnsettled" &&
        !(
          issue.tag === "armorTrainingRequired" &&
          issue.itemId === starting.armor
        ) &&
        !(
          issue.tag === "shieldTrainingRequired" &&
          issue.itemId === starting.shield
        ),
    ),
  ]);
  return causes === undefined
    ? Result.succeed(undefined)
    : Result.fail({ tag: "invalidRetainedEquipment", causes });
}

function replayLevelGains(
  initial: CharacterBuild,
  gains: StoredCharacterDevelopment["levelGains"],
  unitLibrary: UnitCatalog,
): Result.Result<CharacterBuild, CharacterDevelopmentIssue> {
  type ReplayProgress = {
    readonly build: CharacterBuildProjection;
    readonly levelGains: readonly AcceptedCharacterLevelGain[];
  };
  return gains
    .reduce<Result.Result<ReplayProgress, CharacterDevelopmentIssue>>(
      (previous, entry, gainIndex) =>
        Result.flatMap(previous, ({ build, levelGains }) => {
          const level = characterProgressionNextLevel(build.progression);
          if (Result.isFailure(level))
            return Result.fail({ tag: "levelGainBeyondMaximum", gainIndex });
          const characterLevel = level.success;
          return Result.gen(function* () {
            const levelGain = yield* Result.mapError(
              resolveCharacterClassLevelGain({ gain: entry.gain, unitLibrary }),
              (cause): CharacterDevelopmentIssue => ({
                tag: "invalidLevelGain",
                characterLevel,
                cause,
              }),
            );
            const prepared = yield* restorePreparationBeforeGain({
              build,
              unitLibrary,
              levelGain,
              characterLevel,
              preparedSpellIdsBeforeGain: entry.preparedSpellIdsBeforeGain,
            });
            const masteryCheckpoint = entry.masteredWeaponIdsBeforeGain;
            const preparation =
              entry.preparedSpellIdsBeforeGain === undefined
                ? {}
                : {
                    preparedSpellIdsBeforeGain:
                      entry.preparedSpellIdsBeforeGain,
                  };
            const { beforeGain, acceptedGain } = yield* Result.gen(
              function* () {
                if ("weaponMastery" in levelGain) {
                  const { featureUnitId } = levelGain.weaponMastery;
                  if (masteryCheckpoint === undefined)
                    return yield* Result.fail({
                      tag: "invalidLevelGainMastery" as const,
                      characterLevel,
                      cause: {
                        featureUnitId,
                        message: "Missing pre-gain Weapon Mastery selection.",
                      },
                    });
                  const features = yield* Result.mapError(
                    applyWeaponMasterySelection({
                      build: prepared,
                      unitLibrary,
                      featureUnitId,
                      selectedWeaponUnitIds: masteryCheckpoint,
                      timing: "restore",
                    }),
                    (cause): CharacterDevelopmentIssue => ({
                      tag: "invalidLevelGainMastery",
                      characterLevel,
                      cause,
                    }),
                  );
                  return {
                    beforeGain: { ...prepared, features },
                    acceptedGain: {
                      gain: levelGain,
                      masteredWeaponIdsBeforeGain: masteryCheckpoint,
                      ...preparation,
                    } satisfies AcceptedCharacterLevelGain,
                  };
                }
                if (masteryCheckpoint !== undefined)
                  return yield* Result.fail({
                    tag: "unexpectedLevelGainMasteryCheckpoint" as const,
                    characterLevel,
                  });
                return {
                  beforeGain: prepared,
                  acceptedGain: { gain: levelGain, ...preparation },
                };
              },
            );
            const nextBuild = yield* Result.mapError(
              applyCharacterBuildClassLevel({
                build: beforeGain,
                unitLibrary,
                levelGain,
              }),
              (cause): CharacterDevelopmentIssue => ({
                tag: "invalidLevelGain",
                characterLevel,
                cause,
              }),
            );
            return {
              build: nextBuild,
              levelGains: [...levelGains, acceptedGain],
            };
          });
        }),
      Result.succeed({ build: initial, levelGains: [] }),
    )
    .pipe(
      Result.map(({ build, levelGains }) => ({
        ...build,
        development: { creation: initial.development.creation, levelGains },
      })),
    );
}

function restorePreparationBeforeGain(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly levelGain: CharacterBuildClassLevelGain;
  readonly characterLevel: ReturnType<typeof characterClassLevel>;
  readonly preparedSpellIdsBeforeGain: AcceptedCharacterLevelGain["preparedSpellIdsBeforeGain"];
}): Result.Result<CharacterBuildProjection, CharacterDevelopmentIssue> {
  const {
    build,
    unitLibrary,
    levelGain,
    characterLevel,
    preparedSpellIdsBeforeGain,
  } = input;
  const source = preparationSourceForLevelGain({
    build,
    unitLibrary,
    levelGain,
  });
  const sourceUnitId = levelGain.classUnitId;
  if (preparedSpellIdsBeforeGain === undefined && source?.kind !== "shortRest")
    return Result.succeed(build);
  if (preparedSpellIdsBeforeGain === undefined || source === undefined) {
    return Result.fail({
      tag: "invalidLevelGainPreparation",
      characterLevel,
      cause: {
        sourceUnitId,
        message:
          source === undefined
            ? "This level gain does not consume play-modifiable preparation."
            : "This level gain requires the prepared spells before the gain.",
      },
    });
  }
  return Result.mapError(
    restoreCharacterPreparedSpellSelection({
      build,
      unitLibrary,
      sourceUnitId,
      preparedSpellIds: preparedSpellIdsBeforeGain,
    }),
    (cause): CharacterDevelopmentIssue => ({
      tag: "invalidLevelGainPreparation",
      characterLevel,
      cause,
    }),
  );
}

function restoreRetainedPreparation(
  build: CharacterBuild,
  selections: readonly CharacterPreparedSpellSelection[],
  unitLibrary: UnitCatalog,
): Result.Result<CharacterBuild, RetainedPreparationIssue> {
  const missing = build.spellcasting?.sources.find(({ sourceUnitId }) => {
    if (selections.some((selection) => selection.sourceUnitId === sourceUnitId))
      return false;
    const preparation = preparationReplacementSource({
      build,
      unitLibrary,
      sourceUnitId,
    });
    return (
      Result.isSuccess(preparation) && preparation.success.kind === "shortRest"
    );
  });
  if (missing !== undefined) {
    return Result.fail({
      tag: "invalidRetainedPreparation",
      cause: {
        sourceUnitId: missing.sourceUnitId,
        message:
          "Expected the retained preparation for an owned Short Rest replacement source.",
      },
    });
  }
  return selections.reduce<
    Result.Result<CharacterBuild, RetainedPreparationIssue>
  >(
    (previous, selection, index) =>
      Result.flatMap(previous, (next) => {
        if (
          selections.findIndex(
            ({ sourceUnitId }) => sourceUnitId === selection.sourceUnitId,
          ) !== index
        ) {
          return Result.fail({
            tag: "invalidRetainedPreparation",
            cause: {
              sourceUnitId: selection.sourceUnitId,
              message: "Retained preparation must identify distinct sources.",
            },
          });
        }
        const restored = Result.mapError(
          restoreCharacterPreparedSpellSelection({
            ...selection,
            build: next,
            unitLibrary,
          }),
          (cause): RetainedPreparationIssue => ({
            tag: "invalidRetainedPreparation",
            cause,
          }),
        );
        return Result.map(restored, (projection) => ({
          ...projection,
          development: next.development,
        }));
      }),
    Result.succeed(build),
  );
}

function retainMutableFeatureSelections(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): readonly CharacterMutableFeatureSelection[] {
  const masterySources = new Set<
    CharacterMutableFeatureSelection["featureUnitId"]
  >();
  const selections: CharacterMutableFeatureSelection[] = [];
  for (const feature of build.features) {
    if (feature.kind !== "selectedClassChoice") continue;
    if (feature.selectedOption?.kind === "attackRollDefense") {
      selections.push({
        kind: "attackRollDefense",
        featureUnitId: feature.unitId,
        selection: feature.selectedOption.selection,
      });
    }
    const featureUnitId = feature.selectedFromUnitId;
    if (masterySources.has(featureUnitId)) continue;
    masterySources.add(featureUnitId);
    const profile = weaponMasteryChoiceProfileForFeature({
      featureUnitId,
      unitLibrary,
    });
    if (profile !== undefined && profile.longRestChangeCount > 0) {
      selections.push({
        kind: "weaponMastery",
        featureUnitId,
        selectedWeaponUnitIds: selectedWeaponMasteryUnitIds(
          build,
          featureUnitId,
        ),
      });
    }
  }
  return selections;
}

function restoreMutableFeatureSelections(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
  selections: readonly CharacterMutableFeatureSelection[],
): Result.Result<
  CharacterBuildProjection["features"],
  RetainedFeatureSelectionIssue
> {
  const expected = new Map(
    retainMutableFeatureSelections(build, unitLibrary).map(
      ({ kind, featureUnitId }) => [featureUnitId, kind],
    ),
  );
  let features = build.features;
  for (const selection of selections) {
    const { featureUnitId } = selection;
    if (expected.get(featureUnitId) !== selection.kind)
      return Result.fail({
        tag: "invalidRetainedFeatureSelection",
        cause: {
          featureUnitId,
          message: "Unexpected or duplicate mutable feature selection source.",
        },
      });
    expected.delete(featureUnitId);
    const next = Match.value(selection).pipe(
      Match.when({ kind: "weaponMastery" }, (choice) =>
        applyWeaponMasterySelection({
          build: { ...build, features },
          unitLibrary,
          ...choice,
          timing: "restore",
        }),
      ),
      Match.when({ kind: "attackRollDefense" }, (choice) =>
        applyAttackRollDefenseSelection({
          features,
          unitLibrary,
          featureUnitId,
          selectedOption: {
            kind: "attackRollDefense",
            selection: choice.selection,
          },
        }),
      ),
      Match.exhaustive,
    );
    if (Result.isFailure(next))
      return Result.fail({
        tag: "invalidRetainedFeatureSelection",
        cause: next.failure,
      });
    features = next.success;
  }
  const firstMissing = expected.keys().next();
  if (!firstMissing.done)
    return Result.fail({
      tag: "invalidRetainedFeatureSelection",
      cause: {
        featureUnitId: firstMissing.value,
        message: "Missing mutable feature selection.",
      },
    });
  return Result.succeed(features);
}
