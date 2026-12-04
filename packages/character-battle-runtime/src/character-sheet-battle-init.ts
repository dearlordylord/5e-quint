// KERNEL-COVERAGE: runtime-owner CHARACTER.BATTLE.HANDOFF.INIT_PROJECTION
import {
  LETHAL_EXHAUSTION_LEVEL,
  type BattleCreatureInit,
  type BattleExhaustionLevel,
} from "@dnd/battle-runtime/consumer-protocol";
import type { CharacterBuildProjectionIssue } from "@dnd/character-creation-runtime/consumer-protocol";
import {
  characterSheetCurrentHp,
  characterSheetDruidWildShapeKnownForms,
  characterSheetHitPointMaximumProjectionWithIssues,
  characterSheetPactSlots,
  characterSheetSpellSlots,
  characterSheetTempHp,
  type CharacterSheet,
  type CharacterSheetHitPointMaximumProjectionIssue,
  type CharacterSheetSpellSlotState,
  type CharacterSheetStableRecovery,
} from "@dnd/character-sheet-runtime/battle-init-protocol";

import { type ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { StatBlockRecord } from "@dnd/surface/surface/stat-block-types";
import { Match, Option, Result } from "effect";

import {
  battleCreatureInitFromCharacterBuild,
  type CharacterBuildCreatureInput,
  type BattleSheetHistory,
  type CharacterBattleCreatureInitResult,
  type CharacterSheetBattleInit,
  type CharacterSheetBattleInitInput,
} from "./battle-creature-init.ts";
import {
  battleCreatureInitIssue,
  battleCreatureInitIssuesFromCharacterBuildProjection,
  characterBattleInitIssueFactFields,
  type BattleCreatureInitIssue,
} from "./battle-character-build-projection.ts";
import {
  enterBattleRuntimeRoute,
  projectCharacterSheetToBattleRoute,
  recordCharacterBattleHandoffFactsRoute,
  rejectCharacterBattleHandoffRoute,
  type CharacterBattleRouteEvent,
} from "./character-battle-route.ts";
import { characterBattleOriginFeatSelectedReferenceProjection } from "./origin-feat-selected-reference-projection.ts";

export type CharacterBattleInitProjection = {
  readonly init: Extract<
    BattleCreatureInit,
    { readonly creatureInit: { readonly kind: "character" } }
  >;
  readonly routeEvents: readonly CharacterBattleRouteEvent[];
};

export type CharacterBattleInitProjectionIssue = BattleCreatureInitIssue & {
  readonly routeEvents: readonly CharacterBattleRouteEvent[];
};

export function characterBattleInitProjectionFromInit(
  init: CharacterBattleCreatureInitResult,
  routeEvents: readonly CharacterBattleRouteEvent[],
): Result.Result<
  CharacterBattleInitProjection,
  CharacterBattleInitProjectionIssue
> {
  return Result.succeed({ init, routeEvents });
}

export function characterBattleInitIssueWithoutRouteEvents(
  issue: CharacterBattleInitProjectionIssue,
): BattleCreatureInitIssue {
  const { routeEvents: _routeEvents, ...routeFreeIssue } = issue;
  return routeFreeIssue;
}

export const characterSheetBattleInit: CharacterSheetBattleInit = (input) => {
  const projection = characterSheetBattleInitWithRoute(input);
  return Result.isFailure(projection)
    ? Result.fail(
        characterBattleInitIssueWithoutRouteEvents(projection.failure),
      )
    : Result.succeed(projection.success.init);
};

export function characterSheetBattleInitWithRoute(
  input: CharacterSheetBattleInitInput,
): Result.Result<
  CharacterBattleInitProjection,
  CharacterBattleInitProjectionIssue
> {
  const { sheet, unitLibrary, statBlockCatalog, ...battleInput } = input;
  const stableRecoveryIssue = unsupportedStableRecoveryBattleBoundary(sheet);
  if (stableRecoveryIssue !== null) {
    return Result.fail({
      tag: "battleCreatureInitIssue",
      message: stableRecoveryIssue,
      ...characterBattleInitIssueFactFields({
        kind: "characterBuildProjection",
        phase: "derivedState",
      }),
      routeEvents: rejectStableRecoveryBattleInitRoute(),
    });
  }
  const initialConditions = characterSheetBattleInitialConditions(sheet);
  if (Result.isFailure(initialConditions)) {
    return Result.fail(initialConditions.failure);
  }
  if (hasMixedSpellAndPactSlotState(sheet)) {
    return Result.fail({
      tag: "battleCreatureInitIssue",
      message: mixedSpellAndPactSlotStateMessage,
      ...characterBattleInitIssueFactFields({
        kind: "characterBuildProjection",
        phase: "spellcasting",
      }),
      routeEvents: rejectMixedSpellAndPactSlotBattleInitRoute(),
    });
  }
  const selectedReference =
    characterBattleOriginFeatSelectedReferenceProjection({
      build: sheet.build,
      unitLibrary,
    });
  if (Result.isFailure(selectedReference)) {
    return Result.fail({
      ...selectedReference.failure,
      routeEvents: rejectCharacterBattleInitProjectionRoute(),
    });
  }
  const druidWildShapeAvailableForms =
    battleDruidWildShapeAvailableFormsFromSheet({
      sheet,
      statBlockCatalog,
    });
  const hitPointMaximum = characterSheetHitPointMaximumProjectionWithIssues({
    sheet,
    unitLibrary,
  });
  if (Result.isFailure(hitPointMaximum)) {
    const issue = characterBattleHitPointMaximumIssue(hitPointMaximum.failure);
    return Result.fail({
      ...issue,
      routeEvents: rejectBuildHitPointBattleInitRoute(),
    });
  }
  const init = battleCreatureInitFromCharacterBuild({
    ...battleInput,
    unitLibrary,
    build: sheet.build,
    characterId: sheet.characterId,
    hitPointMaximum: hitPointMaximum.success.effectiveHitPointMaximum,
    currentHp: characterSheetCurrentHp(sheet),
    tempHp: characterSheetTempHp(sheet),
    ...withDefinedCharacterBattleSheetState(sheet, initialConditions.success),
    ...(druidWildShapeAvailableForms === undefined
      ? {}
      : { druidWildShapeAvailableForms }),
  });
  if (Result.isFailure(init)) {
    return Result.fail({
      ...init.failure,
      routeEvents: rejectCharacterBattleInitProjectionRoute(),
    });
  }
  return characterBattleInitProjectionFromInit(
    init.success,
    acceptedCharacterSheetBattleInitRoute({ sheet }),
  );
}

function characterBattleHitPointMaximumIssue(
  issue: CharacterSheetHitPointMaximumProjectionIssue,
): BattleCreatureInitIssue {
  if (isCharacterBuildProjectionIssues(issue)) {
    return Result.merge(
      battleCreatureInitIssuesFromCharacterBuildProjection(issue, "hitPoints"),
    );
  }
  return Result.merge(
    battleCreatureInitIssue(issue.message, {
      kind: "characterBuildProjection",
      phase: "hitPoints",
    }),
  );
}

function isCharacterBuildProjectionIssues(
  issue: CharacterSheetHitPointMaximumProjectionIssue,
): issue is ReadonlyNonEmptyArray<CharacterBuildProjectionIssue> {
  return Array.isArray(issue);
}

function acceptedCharacterSheetBattleInitRoute(input: {
  readonly sheet: CharacterSheet<BattleSheetHistory>;
}): readonly CharacterBattleRouteEvent[] {
  const baseRoute = hasPurePactSlotState(input.sheet)
    ? [
        projectCharacterSheetToBattleRoute({
          subject: "handoffResourceProjection",
          owner: "characterBattleResourceProjection",
        }),
        recordCharacterBattleHandoffFactsRoute({
          subject: "handoffResourceProjection",
          facts: ["sourceExactPactSlotDelta"],
          owner: "characterBattleResourceProjection",
        }),
        enterBattleRuntimeRoute({
          subject: "handoffResourceProjection",
          owner: "characterBattleInitProjection",
        }),
      ]
    : [
        projectCharacterSheetToBattleRoute({
          subject: "sheetToBattleInit",
          owner: "characterBattleSheet",
        }),
        projectCharacterSheetToBattleRoute({
          subject: "sheetToBattleInit",
          owner: "characterBattleBuildProjection",
        }),
        recordCharacterBattleHandoffFactsRoute({
          subject: "sheetToBattleInit",
          facts: ["buildHitPointMaximumInput"],
          owner: "characterBattleBuildProjection",
        }),
        enterBattleRuntimeRoute({
          subject: "sheetToBattleInit",
          owner: "characterBattleInitProjection",
        }),
      ];
  return [...baseRoute, ...selectedReferenceBattleInitRouteEvents()];
}

function selectedReferenceBattleInitRouteEvents(): readonly CharacterBattleRouteEvent[] {
  return [
    projectCharacterSheetToBattleRoute({
      subject: "handoffSelectedReference",
      owner: "characterBattleBuildProjection",
    }),
    recordCharacterBattleHandoffFactsRoute({
      subject: "handoffSelectedReference",
      facts: ["selectedReferenceRetention"],
      owner: "characterBattleBuildProjection",
    }),
    projectCharacterSheetToBattleRoute({
      subject: "handoffSelectedReference",
      owner: "characterBattleInitProjection",
    }),
    enterBattleRuntimeRoute({
      subject: "handoffSelectedReference",
      owner: "characterBattleRuntime",
    }),
  ];
}

function rejectMixedSpellAndPactSlotBattleInitRoute(): readonly CharacterBattleRouteEvent[] {
  return [
    rejectCharacterBattleHandoffRoute({
      subject: "handoffResourceProjection",
      fill: "resourceDelta",
      holes: ["spellResourceProjection"],
      owner: "characterBattleResourceProjection",
    }),
  ];
}

export function rejectBuildHitPointBattleInitRoute(): readonly CharacterBattleRouteEvent[] {
  return [
    rejectCharacterBattleHandoffRoute({
      subject: "sheetToBattleInit",
      fill: "sheetProjection",
      holes: ["hitPointProjection"],
      owner: "characterBattleBuildProjection",
    }),
  ];
}

function rejectStableRecoveryBattleInitRoute(): readonly CharacterBattleRouteEvent[] {
  return [
    rejectCharacterBattleHandoffRoute({
      subject: "sheetToBattleInit",
      fill: "sheetProjection",
      holes: ["settlementConflict"],
      owner: "characterBattleInitProjection",
    }),
  ];
}

export function rejectCharacterBattleInitProjectionRoute(): readonly CharacterBattleRouteEvent[] {
  return [
    rejectCharacterBattleHandoffRoute({
      subject: "sheetToBattleInit",
      fill: "sheetProjection",
      holes: ["settlementConflict"],
      owner: "characterBattleInitProjection",
    }),
  ];
}

function battleDruidWildShapeAvailableFormsFromSheet(input: {
  readonly sheet: CharacterSheet<BattleSheetHistory>;
  readonly statBlockCatalog: CharacterSheetBattleInitInput["statBlockCatalog"];
}): readonly StatBlockRecord[] | undefined {
  const knownForms = characterSheetDruidWildShapeKnownForms(input.sheet);
  if (knownForms === undefined) return undefined;
  const forms: StatBlockRecord[] = [];
  for (const statBlockId of knownForms.statBlockIds) {
    const statBlock = input.statBlockCatalog.getStatBlock(statBlockId);
    if (Option.isSome(statBlock)) {
      forms.push(statBlock.value);
    }
  }
  return forms;
}

type CharacterSheetBattleInitialConditions = {
  readonly conditions: NonNullable<CharacterBuildCreatureInput["conditions"]>;
  readonly exhaustionLevel: BattleExhaustionLevel;
};

/**
 * The conditions and Exhaustion level the sheet starts the battle with, or
 * the issue that refuses a sheet whose condition can't carry into a battle.
 */
function characterSheetBattleInitialConditions(
  sheet: CharacterSheet<BattleSheetHistory>,
): Result.Result<
  CharacterSheetBattleInitialConditions,
  CharacterBattleInitProjectionIssue
> {
  const conditions = characterSheetInitialConditions(sheet);
  if (conditions === null) {
    return Result.fail({
      tag: "battleCreatureInitIssue",
      message: grappledSheetConditionMessage,
      ...characterBattleInitIssueFactFields({
        kind: "characterBattleInitialConditions",
        constraint: "grappledNeedsInitialGrapple",
      }),
      routeEvents: rejectCharacterBattleInitProjectionRoute(),
    });
  }
  return Result.map(
    characterSheetBattleExhaustionLevel(sheet),
    (exhaustionLevel) => ({ conditions, exhaustionLevel }),
  );
}

export const lethalExhaustionSheetMessage =
  "A Character Sheet at Exhaustion level 6 is dead of Exhaustion, so it can't carry into a battle.";

// rules-glossary.md, "Exhaustion [Condition]": "You die if your Exhaustion
// level is 6." A battle has no procedure for that death, so a sheet at that
// level is refused here and every creature in a battle holds 0 to 5.
function characterSheetBattleExhaustionLevel(
  sheet: CharacterSheet<BattleSheetHistory>,
): Result.Result<BattleExhaustionLevel, CharacterBattleInitProjectionIssue> {
  const exhaustionLevel = sheet.exhaustionLevel;
  return exhaustionLevel === LETHAL_EXHAUSTION_LEVEL
    ? Result.fail({
        tag: "battleCreatureInitIssue",
        message: lethalExhaustionSheetMessage,
        ...characterBattleInitIssueFactFields({
          kind: "characterBattleInitialConditions",
          constraint: "exhaustionLevelBelowLethal",
        }),
        routeEvents: rejectCharacterBattleInitProjectionRoute(),
      })
    : Result.succeed(exhaustionLevel);
}

export const grappledSheetConditionMessage =
  "A Character Sheet's Grappled condition names no grappler or escape DC, so it can't carry into a battle; a battle that starts with the grapple names it in its initial grapples.";

/**
 * The sheet's conditions as battle initial conditions, or null when the sheet
 * says Grappled: a battle starts Grappled only through an initial grapple that
 * names the grappler and the escape DC.
 */
function characterSheetInitialConditions(
  sheet: CharacterSheet<BattleSheetHistory>,
): NonNullable<CharacterBuildCreatureInput["conditions"]> | null {
  const conditions: NonNullable<
    CharacterBuildCreatureInput["conditions"]
  >[number][] = [];
  for (const condition of sheet.conditions) {
    if (condition === "grappled") return null;
    conditions.push(condition);
  }
  return [
    ...conditions,
    ...(sheet.hitPoints.tag === "knockedOut" ? (["unconscious"] as const) : []),
  ];
}

function withDefinedCharacterBattleSheetState(
  sheet: CharacterSheet<BattleSheetHistory>,
  { conditions, exhaustionLevel }: CharacterSheetBattleInitialConditions,
): Pick<
  CharacterBuildCreatureInput,
  "resourceExpenditures" | "heroicInspiration"
> &
  Partial<
    Pick<
      CharacterBuildCreatureInput,
      | "conditions"
      | "positiveHpUnconscious"
      | "zeroHpLifecycle"
      | "spellSlots"
      | "bookOfShadowsPresence"
      | "druidCircleLand"
      | "exhaustionLevel"
    >
  > {
  const positiveHpUnconscious = characterSheetPositiveHpUnconscious(sheet);
  const zeroHpLifecycle = characterSheetZeroHpLifecycle(sheet);
  const spellSlots = characterSheetBattleSpellSlots(sheet);
  return {
    conditions,
    ...(positiveHpUnconscious === undefined ? {} : { positiveHpUnconscious }),
    ...(zeroHpLifecycle === undefined ? {} : { zeroHpLifecycle }),
    ...(spellSlots === undefined ? {} : { spellSlots }),
    ...(sheet.bookOfShadowsPresence === undefined
      ? {}
      : { bookOfShadowsPresence: sheet.bookOfShadowsPresence }),
    ...(sheet.druidCircleLand === undefined
      ? {}
      : { druidCircleLand: sheet.druidCircleLand }),
    resourceExpenditures: sheet.resourceExpenditures,
    heroicInspiration: sheet.heroicInspiration,
    ...(exhaustionLevel === 0 ? {} : { exhaustionLevel }),
  };
}

function characterSheetBattleSpellSlots(
  sheet: CharacterSheet<BattleSheetHistory>,
): readonly CharacterSheetSpellSlotState[] | undefined {
  const spellSlots = characterSheetSpellSlots(sheet);
  const pactSlots = characterSheetPactSlots(sheet);
  if (
    pactSlots !== undefined &&
    (spellSlots === undefined || spellSlots.length === 0)
  ) {
    return [
      {
        spellLevel: pactSlots.slotLevel,
        count: pactSlots.count,
        expended: pactSlots.expended,
      },
    ];
  }
  return spellSlots;
}

export const mixedSpellAndPactSlotStateMessage =
  "Battle handoff cannot project mixed Spell Slot and Pact Slot state without source-distinct battle slots.";

export function hasMixedSpellAndPactSlotState(
  sheet: CharacterSheet<BattleSheetHistory>,
): boolean {
  const spellSlots = characterSheetSpellSlots(sheet);
  return (
    characterSheetPactSlots(sheet) !== undefined &&
    spellSlots !== undefined &&
    spellSlots.length > 0
  );
}

function hasPurePactSlotState(
  sheet: CharacterSheet<BattleSheetHistory>,
): boolean {
  const spellSlots = characterSheetSpellSlots(sheet);
  return (
    characterSheetPactSlots(sheet) !== undefined &&
    (spellSlots === undefined || spellSlots.length === 0)
  );
}

function characterSheetPositiveHpUnconscious(
  sheet: CharacterSheet<BattleSheetHistory>,
): CharacterBuildCreatureInput["positiveHpUnconscious"] {
  return sheet.hitPoints.tag === "knockedOut"
    ? { tag: "knockedOut" }
    : undefined;
}

function characterSheetZeroHpLifecycle(
  sheet: CharacterSheet<BattleSheetHistory>,
): CharacterBuildCreatureInput["zeroHpLifecycle"] {
  if (sheet.hitPoints.tag !== "zero") return undefined;
  const lifecycle = sheet.hitPoints.lifecycle;
  return Match.value(lifecycle).pipe(
    Match.when({ tag: "stable" }, () => ({
      policy: "usesDeathSavingThrows" as const,
      deathSaves: { tag: "stable" as const },
    })),
    Match.when({ tag: "dead" }, () => ({
      policy: "usesDeathSavingThrows" as const,
      deathSaves: { tag: "dead" as const },
    })),
    Match.when({ tag: "unstable" }, ({ deathSaves }) => ({
      policy: "usesDeathSavingThrows" as const,
      deathSaves: {
        tag: "dying" as const,
        deathSaves,
      },
    })),
    Match.exhaustive,
  );
}

export function unsupportedStableRecoveryBattleBoundary(
  sheet: CharacterSheet<BattleSheetHistory>,
): string | null {
  if (
    sheet.hitPoints.tag !== "zero" ||
    sheet.hitPoints.lifecycle.tag !== "stable"
  ) {
    return null;
  }
  return freshStableRecovery(sheet.hitPoints.lifecycle.recovery)
    ? null
    : "Battle handoff cannot preserve in-progress Stable recovery timers.";
}

function freshStableRecovery(recovery: CharacterSheetStableRecovery): boolean {
  return (
    recovery.kind === "regains1HpAfter1d4Hours" &&
    Number(recovery.elapsedBeforeRecoveryRoll) === 0
  );
}
