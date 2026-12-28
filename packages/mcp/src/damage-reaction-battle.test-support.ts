// Battles in which a creature can react to damage.
import { battleId, combatantId } from "@dnd/battle-runtime";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { Hp, classLevel } from "@dnd/shared/types";
import { battleRuntimeSessionForTest } from "../../battle-runtime/src/battle-runtime-session.test-support.ts";
import { spellBattle } from "../../battle-runtime/src/unit-profile-admission-spell-battle.test-support.ts";
import { spellRecord } from "../../battle-runtime/src/unit-profile-admission-spell-record.test-support.ts";
import { bardLevelPathScenario } from "../../character-creation-runtime/src/bard-level-path-scenario.test-support.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import { fighterLevelPathScenario } from "../../character-creation-runtime/src/fighter-level-path-scenario.test-support.ts";
import { barbarianLevelPathScenario } from "../../character-creation-runtime/src/barbarian-level-path-scenario.test-support.ts";
import {
  CLASS_CANTRIP_CHOICE_KEY,
  EQUIPMENT_PURCHASE_CHOICE_KEY,
} from "../../character-creation-runtime/src/phase1-manifest.ts";
import {
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "../../character-creation-runtime/src/index.ts";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testProgression,
  testUnitChoiceSourceKey,
} from "../../character-creation-runtime/src/supported-progression-fill.test-support.ts";
import {
  type ClassLevelPathScenario,
  classChoice,
  createClassLevelPathBuild,
} from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  characterBattleFeatureInitForTest,
  characterSeed,
  startBattleSessionRight,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  testCharacterWeaponAttackForUnit,
} from "../../battle-runtime/src/battle-runtime.test-support.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  monsterBattleInput,
  srdStatBlock,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import {
  type Answer,
  BARBARIAN,
  type Battle,
  CASTER,
  FIGHTER,
  type Json,
  OGRE,
  SATYR,
  SECOND_OGRE,
  WARLOCK,
} from "./damage-reaction-table.test-support.ts";

/** Whether the sheet has the history of its creation, which a session keeps. */
const hasCreationHistory = (
  sheet: ReturnType<typeof characterSheet>["sheet"],
): sheet is CharacterSheet => sheet.build.development !== undefined;

export const battleOf = (
  input: Parameters<typeof battleSessionFromSheets>[0],
): Battle => ({
  session: battleSessionFromSheets(input),
  sheets: input.characters.flatMap(({ sheet }) =>
    hasCreationHistory(sheet) ? [sheet] : [],
  ),
});

/** The battle with this creature down to so many Hit Points. */
export function withHitPoints(
  { session, sheets }: Battle,
  id: string,
  hitPoints: number,
): Battle {
  const creature = session.state.combatants.get(combatantId(id));
  if (creature === undefined) throw new Error(`${id} isn't in the battle.`);
  return {
    session: battleRuntimeSessionForTest({
      ...session,
      state: {
        ...session.state,
        combatants: new Map(session.state.combatants).set(
          combatantId(id),
          Object.assign({ ...creature }, { hp: Hp(hitPoints) }),
        ),
      },
    }),
    sheets,
  };
}

/** The path of a character who bought a Longsword. */
export const buyingLongsword = (scenario: ClassLevelPathScenario) => ({
  ...scenario,
  levels: {
    ...scenario.levels,
    8: {
      choices: [
        ...scenario.levels[8].choices,
        classChoice(
          scenario.classUnitId,
          EQUIPMENT_PURCHASE_CHOICE_KEY,
        )(["weapon_longsword"]),
      ],
    },
  },
});

export const longswordFighterScenario = buyingLongsword(
  fighterLevelPathScenario,
);

export const ogre = (id: string, initiative: number) =>
  monsterBattleInput(
    combatantId(id),
    initiative,
    srdStatBlock(statBlockId("stat_block_ogre")),
  );

export type Builder = Parameters<typeof characterSheet>[0]["build"];

export const barbarian = (initiative: number, level: 9 | 10 = 10) =>
  characterSheet({
    characterIdText: "character:barbarian",
    combatantId: combatantId(BARBARIAN),
    build: createClassLevelPathBuild(
      barbarianLevelPathScenario,
      unitLibrary,
      level,
    ),
    initiative,
    unitLibrary,
  });

/** A Berserker 10 beside a Satyr, whose turn it is. */
export const berserkerAndSatyr = () =>
  battleOf({
    battleIdText: "battle:pushed",
    characters: [barbarian(1)],
    monsters: [satyr(20)],
  });

const satyr = (initiative: number) =>
  monsterBattleInput(
    combatantId(SATYR),
    initiative,
    srdStatBlock(statBlockId("stat_block_satyr")),
  );

/** A Fighter 10 with a Longsword and Tactical Master beside a Berserker 10. */
export const tacticalMasterAndBerserker = () =>
  battleOf({
    battleIdText: "battle:pushed",
    characters: [
      characterSheet({
        characterIdText: "character:fighter",
        combatantId: combatantId(FIGHTER),
        build: createClassLevelPathBuild(
          longswordFighterScenario,
          unitLibrary,
          10,
        ),
        initiative: 20,
        unitLibrary,
      }),
      barbarian(1),
    ],
    monsters: [],
  });

/**
 * A Barbarian 10 who holds a Pike, which character creation doesn't sell yet,
 * beside a Satyr. It has no sheet to return to, so its battle can't end.
 */
export function pikeBarbarianAndSatyr(): Battle {
  const retaliation = unitLibrary.requireUnit(unitId("barbarian_retaliation"));
  return {
    sheets: [],
    session: startBattleSessionRight({
      battleId: battleId("battle:pushed"),
      combatants: [
        statBlockCreatureInit({
          combatantId: combatantId(SATYR),
          statBlock: srdStatBlock(statBlockId("stat_block_satyr")),
          initiative: 20,
        }),
        characterSeed({
          combatantId: combatantId(BARBARIAN),
          displayName: "Berserker",
          initiative: 1,
          currentHp: 60,
          maxHp: 60,
          attack: testCharacterWeaponAttackForUnit(unitId("weapon_pike")),
          classLevels: [{ className: "barbarian", level: 10 }],
          unitFeatures: [
            characterBattleFeatureInitForTest(retaliation, [
              { className: "barbarian", level: classLevel(10) },
            ]),
          ],
          characterUnitRefs: [supportedBattleUnitRef(retaliation)],
        }),
      ],
    }),
  };
}

export function berserkerAndOgre(
  first: "barbarian" | "ogre",
  level: 9 | 10 = 10,
) {
  return battleOf({
    battleIdText: "battle:retaliation",
    characters: [barbarian(first === "barbarian" ? 20 : 1, level)],
    monsters: [
      monsterBattleInput(
        combatantId(OGRE),
        10,
        srdStatBlock(statBlockId("stat_block_ogre")),
      ),
    ],
  });
}

/** A caster of Hellish Rebuke with an unspent slot, on an Ogre's turn. */
export const hellishRebukeBattle = (): Battle => ({
  sheets: [],
  session: spellBattle({
    casterId: combatantId(WARLOCK),
    preparedSpells: [spellRecord("hellish_rebuke")],
    casterMaxHp: 30,
    casterHp: 30,
    statBlockTargets: [
      {
        combatantId: combatantId(OGRE),
        statBlock: srdStatBlock(statBlockId("stat_block_ogre")),
        initiative: 30,
      },
    ],
  }),
});

function sacredFlameCleric() {
  const cleric = classUnitId(unitId("class_cleric"));
  const finalized = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: "draft:sacred-flame-cleric",
      unitLibrary,
      fixtureOptionIds: manifestFixtureOptionIds,
      progression: testProgression(unitLibrary, cleric, 5),
      preferredOptionIdsBySource: {
        [testUnitChoiceSourceKey(cleric, CLASS_CANTRIP_CHOICE_KEY)]: [
          "sacred_flame",
          "guidance",
          "light",
          "thaumaturgy",
        ].map(creationChoiceOptionId),
      },
    }),
    unitLibrary,
  });
  if (finalized.tag !== "ready") throw new Error("Expected a legal Cleric.");
  return finalized.build;
}

const CANTRIP_CASTERS = {
  "Fire Bolt": () =>
    createClassLevelPathBuild(wizardLevelPathScenario, unitLibrary, 9),
  "Sacred Flame": sacredFlameCleric,
};
export type ReadiedCantrip = keyof typeof CANTRIP_CASTERS;

/** A caster who knows the cantrip, on its turn before those of two Ogres. */
export const casterAndTwoOgres = (cantrip: ReadiedCantrip) =>
  twoOgresAnd(CANTRIP_CASTERS[cantrip]());

export const twoOgresAnd = (build: Builder) =>
  battleOf({
    battleIdText: "battle:readied-spell",
    characters: [
      characterSheet({
        characterIdText: "character:caster",
        combatantId: combatantId(CASTER),
        build,
        initiative: 20,
        unitLibrary,
      }),
    ],
    monsters: [
      monsterBattleInput(
        combatantId(OGRE),
        10,
        srdStatBlock(statBlockId("stat_block_ogre")),
      ),
      monsterBattleInput(
        combatantId(SECOND_OGRE),
        5,
        srdStatBlock(statBlockId("stat_block_ogre")),
      ),
    ],
  });

const wizardEight = wizardLevelPathScenario.levels[8];

/** The Wizard, who learned and prepared this spell in place of Wall of Fire. */
const resilientSphereWizardScenario = {
  ...wizardLevelPathScenario,
  levels: {
    ...wizardLevelPathScenario.levels,
    8: {
      choices: wizardEight.choices.map((choice) => ({
        ...choice,
        optionIds: choice.optionIds.map((id) =>
          id === "wall_of_fire" ? "resilient_sphere" : id,
        ),
      })),
    },
  },
};

/** A Wizard 9 who has Resilient Sphere ready, on its turn before the Ogres'. */
const resilientSphereCasterAnd = (
  ...ogreIds: readonly (typeof OGRE | typeof SECOND_OGRE)[]
) =>
  battleOf({
    battleIdText: "battle:resilient-sphere",
    characters: [
      characterSheet({
        characterIdText: "character:caster",
        combatantId: combatantId(CASTER),
        build: createClassLevelPathBuild(
          resilientSphereWizardScenario,
          unitLibrary,
          9,
        ),
        initiative: 20,
        unitLibrary,
      }),
    ],
    monsters: ogreIds.map((id, index) => ogre(id, 10 - index)),
  });

export const resilientSphereCasterAndOgre = () =>
  resilientSphereCasterAnd(OGRE);

export const resilientSphereCasterAndTwoOgres = () =>
  resilientSphereCasterAnd(OGRE, SECOND_OGRE);

/** A Berserker 10 beside a spellcaster 9, whose turn it is. */
export function berserkerAndCaster(
  scenario: typeof bardLevelPathScenario | typeof wizardLevelPathScenario,
) {
  return battleOf({
    battleIdText: "battle:retaliation-spells",
    characters: [
      characterSheet({
        characterIdText: "character:caster",
        combatantId: combatantId(CASTER),
        build: createClassLevelPathBuild(scenario, unitLibrary, 9),
        initiative: 20,
        unitLibrary,
      }),
      barbarian(1),
    ],
    monsters: [],
  });
}

export const tenFeet = (
  speedKind: "walk" | "fly",
  threats: readonly Json[],
): Json => ({
  speedKind,
  path: [
    {
      distanceFeet: 10,
      activity: "ordinary",
      difficultTerrain: "none",
      movesCloserThroughDirectionalArea: false,
      draggedGrappledTargetIds: [],
    },
  ],
  provokedOpportunityAttacks: threats,
});

/** Walks 10 feet out of the creature's reach, behind this cover from it, if any. */
export const walksAwayFrom =
  (reactorId: string, place: { readonly cover?: string } = {}): Answer =>
  (hole) =>
    hole.kind === "movement"
      ? {
          value: tenFeet("walk", [{ reactorId, distanceFeet: 5, ...place }]),
        }
      : undefined;
