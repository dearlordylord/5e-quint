import {
  combatantId,
  discoverBattleActs,
  snapshotBattle,
} from "@dnd/battle-runtime";
import { resolveBattleRuntimeSubject } from "@dnd/battle-runtime/consumer-protocol";
import {
  advanceCharacterBuildClassLevel,
  creationChoiceOptionId,
  decodeStoredCharacterBuild,
  finalizeCharacterDraft,
  restoreCharacterBuild,
  retainCharacterBuild,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testProgression,
  testUnitChoiceSourceKey,
} from "@dnd/character-creation-runtime/test-support";
import {
  characterSheetHitDice,
  characterSheetResources,
} from "@dnd/character-sheet-runtime";
import {
  characterClassLevel,
  statBlockId,
  unitId,
} from "@dnd/shared/game-facts";
import { movementFeet } from "@dnd/shared/types";
import { expect, test } from "vitest";
import { requireResultSuccess } from "./result.test-support.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  monsterBattleInput,
  requireHoleFromList,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

function monkBuild(level: number) {
  const draft = completeSupportedProgressionDraft({
    draftId: `draft:monk-${level}`,
    unitLibrary,
    progression: testProgression(unitLibrary, unitId("class_monk"), level),
    fixtureOptionIds: manifestFixtureOptionIds,
    preferredOptionIdsBySource: {
      [testUnitChoiceSourceKey(
        unitId("class_monk"),
        "class_skill_proficiency_choice",
      )]: ["acrobatics", "insight"].map(creationChoiceOptionId),
      [testUnitChoiceSourceKey(
        unitId("monk_ability_score_improvement_l4"),
        "class_feature_feat_choice",
      )]: [creationChoiceOptionId("feat_ability_score_improvement")],
      [testUnitChoiceSourceKey(
        unitId("monk_ability_score_improvement_l4"),
        "class_feature_ability_score_increase_choice",
      )]: [creationChoiceOptionId("ability_score:dex:+2:max20")],
    },
    standardArrayAssignment: {
      str: 8,
      dex: 15,
      con: 13,
      int: 12,
      wis: 14,
      cha: 10,
    },
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready") {
    throw new Error(`Monk creation: ${result.tag}`);
  }
  return result.build;
}

test.each([
  { level: 2, deflectAttacks: false, evasion: false },
  { level: 3, deflectAttacks: true, evasion: false },
  { level: 6, deflectAttacks: true, evasion: false },
  { level: 7, deflectAttacks: true, evasion: true },
])(
  "hands off earned Monk features at level $level",
  ({ level, deflectAttacks, evasion }) => {
    const monkId = combatantId("monk");
    const session = battleSessionFromSheets({
      battleIdText: `battle:monk-${level}`,
      characters: [
        characterSheet({
          characterIdText: `character:monk-${level}`,
          combatantId: monkId,
          build: monkBuild(level),
          initiative: 20,
        }),
      ],
      monsters: [
        monsterBattleInput(
          combatantId("opponent"),
          10,
          srdStatBlock(statBlockId("stat_block_skeleton")),
        ),
      ],
    });
    const ownership =
      session.context.characters.get(monkId)?.unitProcedureOwnership;
    expect(
      ownership?.some((entry) => entry.unitId === "monk_deflect_attacks"),
    ).toBe(deflectAttacks);
    expect(ownership?.some((entry) => entry.unitId === "monk_evasion")).toBe(
      evasion,
    );
  },
);

test("Monk 9 earns Acrobatic Movement through retained advancement", () => {
  const seven = monkBuild(7);
  const gain = {
    tag: "classLevelGain",
    classUnitId: seven.progression.startingClass,
    hitPointRule: { tag: "fixedHigherLevelGain" },
  } as const;
  const eight = requireResultSuccess(
    advanceCharacterBuildClassLevel({
      build: seven,
      unitLibrary,
      levelGain: {
        ...gain,
        gainedChoices: [
          {
            kind: "feat",
            featureUnitId: unitId("monk_ability_score_improvement_l4"),
            grantLevel: characterClassLevel(8),
            selectedFeatUnitId: unitId("feat_ability_score_improvement"),
            abilityScoreIncreaseOptionId: creationChoiceOptionId(
              "ability_score:wis:+2:max20",
            ),
          },
        ],
      },
    }),
  );
  const nine = requireResultSuccess(
    advanceCharacterBuildClassLevel({
      build: eight,
      unitLibrary,
      levelGain: gain,
    }),
  );
  const retained = retainCharacterBuild({ build: nine, unitLibrary });
  const reopened = requireResultSuccess(
    restoreCharacterBuild({
      retained: requireResultSuccess(
        decodeStoredCharacterBuild(JSON.parse(JSON.stringify(retained))),
      ),
      unitLibrary,
    }),
  );

  const monkId = combatantId("acrobatic-monk");
  for (const { build, level } of [
    { build: eight, level: 8 },
    { build: reopened, level: 9 },
  ]) {
    const monk = characterSheet({
      characterIdText: "character:acrobatic-monk",
      combatantId: monkId,
      build,
      initiative: 20,
    });
    expect(
      requireResultSuccess(characterSheetHitDice(monk.sheet, unitLibrary)),
    ).toEqual([
      { classUnitId: "class_monk", dieSize: 8, total: level, spent: 0 },
    ]);
    expect(
      requireResultSuccess(characterSheetResources(monk.sheet, unitLibrary)),
    ).toContainEqual(
      expect.objectContaining({
        unitId: "monk_monks_focus",
        count: level,
        expended: 0,
      }),
    );
    const session = battleSessionFromSheets({
      battleIdText: `battle:acrobatic-monk-${level}`,
      characters: [monk],
      monsters: [
        monsterBattleInput(
          combatantId("opponent"),
          10,
          srdStatBlock(statBlockId("stat_block_skeleton")),
        ),
      ],
    });
    const ownership =
      session.context.characters.get(monkId)?.unitProcedureOwnership;
    expect(
      ownership?.some(({ unitId }) => unitId === "monk_acrobatic_movement"),
    ).toBe(level === 9);
    const movement = discoverBattleActs(session).find(
      ({ subject }) =>
        subject.tag === "runtimeCommand" &&
        subject.actorId === monkId &&
        subject.command === "move",
    );
    if (movement === undefined)
      throw new Error("Expected the Monk's Movement act.");
    const hole = requireHoleFromList(movement.initialHoles, "movement");
    const moved = resolveBattleRuntimeSubject({
      session,
      subject: movement.subject,
      fills: [
        {
          kind: "movement",
          holeId: hole.holeId,
          value: {
            speedKind: "walk",
            path: [
              {
                distanceFeet: movementFeet(20),
                activity: "ordinary",
                difficultTerrain: "none",
                movesCloserThroughDirectionalArea: false,
                draggedGrappledTargetIds: [],
              },
            ],
            provokedOpportunityAttacks: [],
            acrobaticMovement: {
              kind: "acrobaticMovement",
              paths: ["alongVerticalSurface", "acrossLiquid"],
              withoutFallingDuringMovement: true,
            },
          },
        },
      ],
    });
    if (level === 8) {
      expect(moved).toMatchObject({
        tag: "invalid",
        message:
          "Acrobatic Movement requires a selected Acrobatic Movement support profile.",
      });
      continue;
    }
    if (moved.tag !== "resolved")
      throw new Error(`Acrobatic Movement: ${moved.tag}`);
    expect(snapshotBattle(moved.session.state).combatants).toContainEqual(
      expect.objectContaining({
        combatantId: monkId,
        movement: expect.objectContaining({ spentFeet: 20 }),
      }),
    );
  }
});
