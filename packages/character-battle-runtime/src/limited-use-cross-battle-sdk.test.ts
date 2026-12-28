// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.class-feature-use-count-resource
import type { UnitRecord } from "@dnd/surface/surface/types";
import {
  battleActUnitPresentation,
  combatantId,
  discoverBattleActs,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import { admitCharacterBattleResourceForUnit } from "@dnd/battle-runtime/consumer-protocol";
import { battleRuntimeSessionForTest } from "@dnd/battle-runtime/test-support";
import {
  advanceCharacterBuildClassLevel,
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testUnitChoiceSourceKey,
} from "@dnd/character-creation-runtime/test-support";
import {
  CHARACTER_SHEET_SHORT_REST_TICKS,
  characterSheetResources,
  completeLongRest,
  completeShortRest,
  finishLongRest,
  finishShortRest,
  startLongRest,
  startShortRest,
} from "@dnd/character-sheet-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { resourceCount } from "@dnd/shared/types";
import { expect, test } from "vitest";

import { settleCharacterSheetFromBattle } from "./index.ts";
import { requireResultSuccess } from "./result.test-support.ts";
import {
  battleSessionFromSheets,
  characterResources,
  characterSheet,
  levelFiveLegalFighterBuild,
  monsterBattleInput,
  requireCharacterCombatant,
  resolvedRuntimeSubject,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const heroId = combatantId("hero");
const opponentId = combatantId("opponent");

// Two Fighting Styles and an ability score a Fighter 8 can legally hold.
const FIGHTER_CHOICES = {
  preferredOptionIdsBySource: {
    [testUnitChoiceSourceKey(
      unitId("fighter_fighting_style"),
      "class_feature_feat_choice",
    )]: [creationChoiceOptionId("feat_archery")],
    [testUnitChoiceSourceKey(
      unitId("fighter_additional_fighting_style"),
      "class_feature_feat_choice",
    )]: [creationChoiceOptionId("defense")],
    [testUnitChoiceSourceKey(
      unitId("fighter_ability_score_improvement_l4"),
      "class_feature_feat_choice",
    )]: [creationChoiceOptionId("feat_ability_score_improvement")],
    [testUnitChoiceSourceKey(
      unitId("fighter_ability_score_improvement_l4"),
      "class_feature_ability_score_increase_choice",
    )]: [creationChoiceOptionId("ability_score:con:+2:max20")],
  },
  standardArrayAssignment: {
    str: 10,
    dex: 15,
    con: 14,
    int: 8,
    wis: 13,
    cha: 12,
  },
};

function heroBuild(input: {
  readonly className: string;
  readonly level: number;
  readonly species: string;
  /** Creation stops here; the one level after it is an ordinary level gain. */
  readonly createdLevel?: number;
}) {
  const heroClass = classUnitId(unitId(`class_${input.className}`));
  const createdLevel = input.createdLevel ?? input.level;
  const finalized = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: `draft:limited-use-${input.className}-${input.species}`,
      unitLibrary,
      speciesUnitId: unitId(input.species),
      ...(input.className === "fighter" ? FIGHTER_CHOICES : {}),
      progression: {
        startingClass: heroClass,
        advancements: Array.from({ length: createdLevel - 1 }, () => ({
          classUnitId: heroClass,
          hitPointRule: { tag: "fixedHigherLevelGain" as const },
        })),
      },
    }),
    unitLibrary,
  });
  if (finalized.tag !== "ready")
    throw new Error(`Hero creation: ${finalized.tag}`);
  return input.level === createdLevel
    ? finalized.build
    : requireResultSuccess(
        advanceCharacterBuildClassLevel({
          build: finalized.build,
          unitLibrary,
          levelGain: {
            tag: "classLevelGain",
            classUnitId: heroClass,
            hitPointRule: { tag: "fixedHigherLevelGain" },
          },
        }),
      );
}

function heroSheet(build: Parameters<typeof characterSheet>[0]["build"]) {
  return characterSheet({
    characterIdText: "character:hero",
    combatantId: heroId,
    build,
    initiative: 20,
  });
}

type HeroFixture = ReturnType<typeof heroSheet>;

function battleFor(
  battleIdText: string,
  hero: HeroFixture,
  sheet: HeroFixture["sheet"],
) {
  return battleSessionFromSheets({
    battleIdText,
    characters: [{ ...hero, sheet }],
    monsters: [
      monsterBattleInput(
        opponentId,
        10,
        srdStatBlock(statBlockId("stat_block_skeleton")),
      ),
    ],
  });
}

function battlePool(session: BattleRuntimeSession, resourceUnitId: string) {
  const poolRef = session.context.characters
    .get(heroId)
    ?.resourceOwnership.find(
      ({ unit }) => unit.id === resourceUnitId,
    )?.resourcePoolRef;
  const pool = characterResources(
    requireCharacterCombatant(session.state, heroId),
  ).find((resource) => resource.resourcePoolRef === poolRef);
  if (pool === undefined) throw new Error(`No battle ${resourceUnitId} pool.`);
  return pool;
}

/** The session once the hero has spent one use of the pool. */
function withUseSpent(
  session: BattleRuntimeSession,
  resourceUnitId: string,
): BattleRuntimeSession {
  const pool = battlePool(session, resourceUnitId);
  const hero = requireCharacterCombatant(session.state, heroId);
  return battleRuntimeSessionForTest({
    context: session.context,
    state: {
      ...session.state,
      combatants: new Map(session.state.combatants).set(heroId, {
        ...hero,
        origin: {
          ...hero.origin,
          resources: hero.origin.resources.map((resource) =>
            resource === pool && resource.usesRemaining !== undefined
              ? {
                  ...resource,
                  usesRemaining: resourceCount(
                    Number(resource.usesRemaining) - 1,
                  ),
                }
              : resource,
          ),
        },
      }),
    },
  });
}

function settledSheet(
  sheet: HeroFixture["sheet"],
  battleSession: BattleRuntimeSession,
) {
  return requireResultSuccess(
    settleCharacterSheetFromBattle({
      sheet,
      battleSession,
      combatantId: heroId,
      unitLibrary,
    }),
  );
}

function sheetPool(sheet: HeroFixture["sheet"], resourceUnitId: string) {
  return requireResultSuccess(characterSheetResources(sheet, unitLibrary)).find(
    (resource) =>
      resource.tag === "useCountResource" && resource.unitId === resourceUnitId,
  );
}

function shortRested(sheet: HeroFixture["sheet"]) {
  return requireResultSuccess(
    completeShortRest({
      completion: requireResultSuccess(
        finishShortRest({
          rest: requireResultSuccess(startShortRest({ sheet })),
          restedTicks: CHARACTER_SHEET_SHORT_REST_TICKS,
        }),
      ),
      unitLibrary,
    }),
  );
}

function longRested(sheet: HeroFixture["sheet"]) {
  const rest = requireResultSuccess(
    startLongRest({ sheet, timing: { tag: "noPriorLongRest" } }),
  );
  return requireResultSuccess(
    completeLongRest({
      completion: requireResultSuccess(
        finishLongRest({ rest, restedTicks: rest.requiredRestTicks }),
      ),
      unitLibrary,
    }),
  );
}

// SRD 5.2.1 classes.md and character-origins.md. `afterShortRest` is what stays
// expended of two uses, or of the only one, after a Short Rest.
type LimitedUseCase = {
  readonly resource: string;
  readonly className: string;
  readonly level: number;
  readonly species: string;
  readonly count: number;
  readonly afterShortRest: number;
  readonly createdLevel?: number;
};

function expectUsesStaySpentUntilRest({
  resource,
  count,
  afterShortRest,
  ...buildInput
}: LimitedUseCase) {
  const hero = heroSheet(heroBuild(buildInput));
  expect(sheetPool(hero.sheet, resource)).toMatchObject({
    count,
    expended: 0,
  });

  let sheet = hero.sheet;
  const spends = Math.min(count, 2);
  for (let spent = 1; spent <= spends; spent += 1) {
    const session = battleFor(`battle:${resource}-${spent}`, hero, sheet);
    expect(battlePool(session, resource)).toMatchObject({
      usesRemaining: count - spent + 1,
    });
    sheet = settledSheet(sheet, withUseSpent(session, resource));
    expect(sheet.resourceExpenditures).toEqual([
      { tag: "useCountResource", unitId: resource, expended: spent },
    ]);
  }

  expect(sheetPool(shortRested(sheet), resource)).toMatchObject({
    count,
    expended: afterShortRest,
  });
  expect(sheetPool(longRested(sheet), resource)).toMatchObject({
    count,
    expended: 0,
  });
}

test.each<LimitedUseCase>([
  {
    resource: "fighter_second_wind",
    className: "fighter",
    level: 9,
    species: "species_orc",
    count: 3,
    afterShortRest: 1,
  },
  {
    resource: "fighter_indomitable",
    className: "fighter",
    level: 9,
    species: "species_orc",
    count: 1,
    afterShortRest: 1,
  },
  {
    resource: "barbarian_rage",
    className: "barbarian",
    level: 5,
    species: "species_orc",
    count: 3,
    afterShortRest: 1,
  },
  {
    resource: "sorcerer_innate_sorcery",
    className: "sorcerer",
    level: 5,
    species: "species_orc",
    count: 2,
    afterShortRest: 2,
  },
  {
    resource: "orc_adrenaline_rush",
    className: "fighter",
    level: 5,
    species: "species_orc",
    count: 3,
    afterShortRest: 0,
  },
  {
    resource: "orc_relentless_endurance",
    className: "fighter",
    level: 5,
    species: "species_orc",
    count: 1,
    afterShortRest: 1,
  },
  {
    resource: "species_dragonborn_breath_weapon",
    className: "fighter",
    level: 5,
    species: "species_dragonborn",
    count: 3,
    afterShortRest: 2,
  },
  {
    resource: "species_dragonborn_draconic_flight",
    className: "fighter",
    level: 5,
    species: "species_dragonborn",
    count: 1,
    afterShortRest: 1,
  },
  {
    resource: "species_goliath_large_form",
    className: "fighter",
    level: 5,
    species: "species_goliath",
    count: 1,
    afterShortRest: 1,
  },
  {
    resource: "species_dwarf_stonecunning",
    className: "fighter",
    level: 5,
    species: "species_dwarf",
    count: 3,
    afterShortRest: 2,
  },
])(
  "$resource uses spent in battle stay spent until the rest that restores them",
  expectUsesStaySpentUntilRest,
);

test("a Fighter 8 who gains level 9 keeps spent Indomitable uses the same way", () => {
  expectUsesStaySpentUntilRest({
    resource: "fighter_indomitable",
    className: "fighter",
    level: 9,
    createdLevel: 8,
    species: "species_orc",
    count: 1,
    afterShortRest: 1,
  });
});

// By the real acts. Rage must end before its battle can settle: unless extended,
// it lasts until the end of the Barbarian's next turn (classes.md:250).
test.each([
  { resource: "orc_adrenaline_rush", className: "fighter" },
  { resource: "barbarian_rage", className: "barbarian" },
])(
  "a character who uses $resource in one battle starts the next with one use fewer",
  ({ resource, className }) => {
    const hero = heroSheet(
      heroBuild({ className, level: 5, species: "species_orc" }),
    );
    const session = battleFor(`battle:${resource}-first`, hero, hero.sheet);
    const act = discoverBattleActs(session).find(
      (candidate) => battleActUnitPresentation(candidate)?.unitId === resource,
    );
    if (act === undefined) throw new Error(`Expected ${resource}.`);
    const used = resolvedRuntimeSubject(session, act.subject, []);
    const ended = [heroId, opponentId, heroId].reduce(
      (current, actorId) =>
        resolvedRuntimeSubject(
          current,
          { tag: "runtimeCommand", command: "endTurn", actorId },
          [],
        ),
      used,
    );

    const sheet = settledSheet(hero.sheet, ended);
    expect(sheet.resourceExpenditures).toEqual([
      { tag: "useCountResource", unitId: resource, expended: 1 },
    ]);
    expect(
      battlePool(battleFor(`battle:${resource}-next`, hero, sheet), resource),
    ).toMatchObject({ usesRemaining: 2 });
  },
);

const POOLS_THE_SHEET_DOES_NOT_KEEP = {
  barbarian_retaliation: "It has no use limit, so there is nothing to spend.",
};

// A battle that holds a pool the sheet does not keep refuses to settle, so a new
// catalog record must be found here first. The pools come from the admission that
// builds them for a battle. Free casts from a species' spells or Magic Initiate
// have no pool of their own Unit: battle and sheet read them from the same build.
test("the sheet keeps every battle use pool of a class feature, species trait or feat", () => {
  const { sheet } = heroSheet(levelFiveLegalFighterBuild());
  if (sheet.spellSlotExpenditures !== undefined)
    throw new Error("Expected a Fighter without spell slots.");
  const notKept = unitLibrary.listUnits().flatMap((unit) => {
    if (
      unit.kind !== "class_feature" &&
      unit.kind !== "species_trait" &&
      unit.kind !== "feat"
    )
      return [];
    const admission = admitCharacterBattleResourceForUnit(unit);
    if (admission.tag === "notBattleOwned" || admission.tag === "rejected")
      return [];
    const resources = requireResultSuccess(
      characterSheetResources(
        {
          ...sheet,
          build: {
            ...sheet.build,
            ...chosenBenefitThatABattleRuns(unit),
            ...(unit.kind === "class_feature"
              ? { progression: levelTwentyProgression(unit.className) }
              : {}),
            features: [
              {
                kind: "selectedClassChoice",
                selectedFromUnitId: unit.id,
                unitId: unit.id,
              },
            ],
          },
        },
        unitLibrary,
      ),
    );
    return resources.some(
      (resource) =>
        (resource.tag === "spellAccessFreeCast"
          ? resource.sourceUnitId
          : resource.unitId) === unit.id,
    )
      ? []
      : [unit.id];
  });

  expect(
    notKept,
    "A battle holds a use pool of each id here that the Character Sheet does not keep. " +
      "Add the id to CHARACTER_SHEET_USE_COUNT_RESOURCE_UNIT_IDS (counted uses) or " +
      "CHARACTER_SHEET_POINT_POOL_RESOURCE_UNIT_IDS (points) in " +
      "packages/character-sheet-runtime/src/sheet-types.ts. If the sheet must not keep it, " +
      "add it with the reason to POOLS_THE_SHEET_DOES_NOT_KEEP in this file. If a listed id " +
      "is still here, the Character Build gives no such resource: see characterBuildResources " +
      "in packages/character-creation-runtime/src/finalization.ts.",
  ).toEqual(Object.keys(POOLS_THE_SHEET_DOES_NOT_KEEP));
});

// A species trait that is a choice of benefits has uses only with a chosen
// benefit that a battle runs.
function chosenBenefitThatABattleRuns(unit: UnitRecord) {
  if (
    unit.kind !== "species_trait" ||
    unit.mechanics.family !== "species_ancestry_benefit_choice"
  )
    return {};
  const benefit = unit.mechanics.options.find((option) => "afterHit" in option);
  if (benefit === undefined) return {};
  return {
    speciesChoiceFacts: {
      giantAncestry: {
        kind: "giantAncestry" as const,
        benefitId: benefit.id,
      },
    },
  };
}

function levelTwentyProgression(className: string) {
  const startingClass = classUnitId(unitId(`class_${className}`));
  return {
    startingClass,
    advancements: Array.from({ length: 19 }, () => ({
      classUnitId: startingClass,
      hitPointRule: { tag: "fixedHigherLevelGain" as const },
      constitutionModifierAtGain: 2,
    })),
  };
}
