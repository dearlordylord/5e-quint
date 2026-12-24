import {
  battleActUnitPresentation,
  combatantId,
  discoverBattleActs,
  resolveBattleRuntimeSubject,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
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
  damageRollFillWithGroups,
  levelFiveLegalFighterBuild,
  monsterBattleInput,
  requireCharacterCombatant,
  requireHoleFromList,
  runtimeResolutionHole,
  srdStatBlock,
  unitFeatureDecisionFill,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const heroId = combatantId("hero");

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
        combatantId("opponent"),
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

test("a Fighter 5 who uses Second Wind in one battle starts the next with one use fewer", () => {
  const hero = heroSheet(levelFiveLegalFighterBuild());
  const session = battleFor("battle:second-wind-first", hero, hero.sheet);
  const act = discoverBattleActs(session).find(
    (candidate) =>
      battleActUnitPresentation(candidate)?.unitId === "fighter_second_wind",
  );
  if (act === undefined) throw new Error("Expected Second Wind.");
  const roll = damageRollFillWithGroups(
    requireHoleFromList(act.initialHoles, "rolledDice"),
    [[3]],
  );
  const resolve = (
    fills: Parameters<typeof resolveBattleRuntimeSubject>[0]["fills"],
  ) => resolveBattleRuntimeSubject({ session, subject: act.subject, fills });
  const tacticalShift = runtimeResolutionHole(
    resolve([roll]),
    "unitFeatureDecision",
  );
  const healed = resolve([
    roll,
    unitFeatureDecisionFill(tacticalShift, "decline"),
  ]);
  if (healed.tag !== "resolved") throw new Error(`Second Wind: ${healed.tag}.`);

  const sheet = settledSheet(hero.sheet, healed.session);
  expect(sheet.resourceExpenditures).toEqual([
    { tag: "useCountResource", unitId: "fighter_second_wind", expended: 1 },
  ]);
  expect(
    battlePool(
      battleFor("battle:second-wind-next", hero, sheet),
      "fighter_second_wind",
    ),
  ).toMatchObject({ usesRemaining: 2 });
});

test("an Orc who uses Adrenaline Rush in one battle starts the next with one use fewer", () => {
  const hero = heroSheet(levelFiveLegalFighterBuild());
  const session = battleFor("battle:adrenaline-rush-first", hero, hero.sheet);
  const act = discoverBattleActs(session).find(
    (candidate) =>
      battleActUnitPresentation(candidate)?.unitId === "orc_adrenaline_rush",
  );
  if (act === undefined) throw new Error("Expected Adrenaline Rush.");
  const rushed = resolveBattleRuntimeSubject({
    session,
    subject: act.subject,
    fills: [],
  });
  if (rushed.tag !== "resolved") {
    throw new Error(`Adrenaline Rush: ${rushed.tag}.`);
  }

  const sheet = settledSheet(hero.sheet, rushed.session);
  expect(sheet.resourceExpenditures).toEqual([
    { tag: "useCountResource", unitId: "orc_adrenaline_rush", expended: 1 },
  ]);
  expect(
    battlePool(
      battleFor("battle:adrenaline-rush-next", hero, sheet),
      "orc_adrenaline_rush",
    ),
  ).toMatchObject({ usesRemaining: 2 });
});
