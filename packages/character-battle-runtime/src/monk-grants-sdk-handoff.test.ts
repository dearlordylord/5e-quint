import {
  battleFrontierHoles,
  combatantId,
  discoverBattleActs,
  snapshotBattle,
  type BattleRuntimeSession,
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
  attackRollFill,
  attackTargetFill,
  battleSessionFromSheets,
  damageRollFillWithGroups,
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

function advanceMonkToNine() {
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
  return { eight, nine, gain };
}

function reopenMonk(build: ReturnType<typeof advanceMonkToNine>["nine"]) {
  const retained = retainCharacterBuild({ build, unitLibrary });
  return requireResultSuccess(
    restoreCharacterBuild({
      retained: requireResultSuccess(
        decodeStoredCharacterBuild(JSON.parse(JSON.stringify(retained))),
      ),
      unitLibrary,
    }),
  );
}

test("Monk 9 earns Acrobatic Movement through retained advancement", () => {
  const { eight, nine } = advanceMonkToNine();
  const reopened = reopenMonk(nine);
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

function earnedHeightenedFocusBattle(level: 9 | 10) {
  const { nine, gain } = advanceMonkToNine();
  const advanced =
    level === 9
      ? nine
      : requireResultSuccess(
          advanceCharacterBuildClassLevel({
            build: nine,
            unitLibrary,
            levelGain: gain,
          }),
        );
  const monkId = combatantId("heightened-focus-monk");
  const opponentId = combatantId("heightened-focus-opponent");
  const monk = characterSheet({
    characterIdText: "character:heightened-focus-monk",
    combatantId: monkId,
    build: reopenMonk(advanced),
    initiative: 20,
  });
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
    battleIdText: `battle:heightened-focus-monk-${level}`,
    characters: [monk],
    monsters: [
      monsterBattleInput(
        opponentId,
        10,
        srdStatBlock(statBlockId("stat_block_skeleton")),
      ),
    ],
  });
  return { session, monkId, opponentId };
}

function focusUses(
  session: BattleRuntimeSession,
  monkId: ReturnType<typeof combatantId>,
  source: string,
) {
  const actor = session.state.combatants.get(monkId);
  if (actor?.origin.kind !== "character")
    throw new Error("Expected the admitted Monk.");
  const procedure = actor.origin.execution.procedureBindings.find(
    (binding) => binding.procedureRef === source,
  )?.procedure;
  if (
    (procedure?.kind !== "unitFeature" &&
      procedure?.kind !== "unitSupportProfile") ||
    typeof procedure.source !== "object" ||
    procedure.source.kind !== "resourcePool"
  )
    throw new Error("Expected the issued Focus resource owner.");
  const poolRef = procedure.source.resourcePoolRef;
  const resource = actor.origin.resources.find(
    (item) => item.resourcePoolRef === poolRef,
  );
  if (resource === undefined || resource.resource.kind !== "use_count")
    throw new Error("Expected the retained Focus use count.");
  return resource.usesRemaining;
}

function resolvedFocus(result: ReturnType<typeof resolveBattleRuntimeSubject>) {
  if (result.tag !== "resolved")
    throw new Error(`Expected resolved Monk Focus, got ${result.tag}.`);
  return result.session;
}

test.each([
  { level: 9, strikes: 2 },
  { level: 10, strikes: 3 },
] as const)(
  "earned Heightened Focus Flurry spends once and grants $strikes Strikes at Monk $level",
  ({ level, strikes }) => {
    const { session, monkId, opponentId } = earnedHeightenedFocusBattle(level);
    const act = discoverBattleActs(session).find(
      ({ subject }) =>
        subject.tag === "monkFocusOption" &&
        subject.actorId === monkId &&
        subject.option === "flurryOfBlows",
    );
    if (act?.subject.tag !== "monkFocusOption")
      throw new Error("Expected an earned Flurry act.");
    const source = act.subject.procedureRef;
    expect(focusUses(session, monkId, source)).toBe(level);
    let active = resolvedFocus(
      resolveBattleRuntimeSubject({ session, subject: act.subject, fills: [] }),
    );
    const remainingStrikes = (state: BattleRuntimeSession) =>
      snapshotBattle(state.state).turn.actionResources.filter(
        ({ source }) => source === "monkFocusFlurryOfBlows",
      ).length;
    expect(remainingStrikes(active)).toBe(strikes);
    for (let remaining = strikes; remaining > 0; remaining--) {
      const strike = discoverBattleActs(active).find(
        ({ subject }) =>
          subject.tag === "monkFocusFlurryOfBlowsStrike" &&
          subject.actorId === monkId &&
          subject.focusProcedureRef === source,
      );
      if (strike === undefined)
        throw new Error("Expected an issued Flurry Strike.");
      const target = attackTargetFill(
        requireHoleFromList(strike.initialHoles, "targetChoice"),
        monkId,
        opponentId,
        "Unarmed Strike",
      );
      const resolve = (
        ...fills: Parameters<typeof resolveBattleRuntimeSubject>[0]["fills"]
      ) =>
        resolveBattleRuntimeSubject({
          session: active,
          subject: strike.subject,
          fills: [target, ...fills],
        });
      const pending = resolve();
      if (pending.tag !== "needsHoles")
        throw new Error("Expected the Flurry attack roll.");
      const holes = battleFrontierHoles(pending.envelope);
      if (holes === null)
        throw new Error("Expected the ordinary roll frontier.");
      const roll = requireHoleFromList(holes.holes, "attackRoll");
      active = resolvedFocus(
        resolve(
          attackRollFill(roll, {
            total: 1 + Number(roll.attackBonus),
            naturalD20: 1,
          }),
        ),
      );
      expect(remainingStrikes(active)).toBe(remaining - 1);
      expect(focusUses(active, monkId, source)).toBe(level - 1);
    }
    expect(
      discoverBattleActs(active).some(
        ({ subject }) =>
          subject.tag === "monkFocusFlurryOfBlowsStrike" &&
          subject.actorId === monkId,
      ),
    ).toBe(false);
  },
);

test.each([9, 10] as const)(
  "earned Heightened Focus Patient Defense distinguishes paid and free at Monk %i",
  (level) => {
    const { session, monkId } = earnedHeightenedFocusBattle(level);
    for (const mode of ["freeDisengage", "focusDisengageDodge"] as const) {
      const act = discoverBattleActs(session).find(
        ({ subject }) =>
          subject.tag === "monkFocusOption" &&
          subject.actorId === monkId &&
          subject.option === "patientDefense" &&
          subject.mode === mode,
      );
      if (act?.subject.tag !== "monkFocusOption")
        throw new Error("Expected an earned Patient Defense act.");
      const paid = mode === "focusDisengageDodge";
      const hasDice = paid && level === 10;
      const subject = act.subject;
      expect(focusUses(session, monkId, subject.procedureRef)).toBe(level);
      const initial = resolveBattleRuntimeSubject({
        session,
        subject,
        fills: [],
      });
      let settled = initial;
      if (hasDice) {
        if (initial.tag !== "needsHoles")
          throw new Error("Expected two Martial Arts dice.");
        const holes = battleFrontierHoles(initial.envelope);
        if (holes === null)
          throw new Error("Expected the ordinary dice frontier.");
        const roll = requireHoleFromList(holes.holes, "rolledDice");
        expect(roll.label).toMatch(/2d8/);
        expect(focusUses(initial.session, monkId, subject.procedureRef)).toBe(
          level,
        );
        settled = resolveBattleRuntimeSubject({
          session,
          subject,
          fills: [damageRollFillWithGroups(roll, [[3, 4]])],
        });
      } else {
        expect(act.initialHoles).toEqual([]);
      }
      const final = resolvedFocus(settled);
      const snapshot = snapshotBattle(final.state);
      expect(snapshot.turn).toMatchObject({
        disengaged: true,
        bonusActionQuotaAvailable: false,
      });
      expect(snapshot.combatants).toContainEqual(
        expect.objectContaining({
          combatantId: monkId,
          dodging: paid,
          tempHp: hasDice ? 7 : 0,
        }),
      );
      expect(focusUses(final, monkId, subject.procedureRef)).toBe(
        paid ? level - 1 : level,
      );
      const repeat = resolveBattleRuntimeSubject({
        session: final,
        subject,
        fills: [],
      });
      expect(repeat.tag).toBe("invalid");
      expect(focusUses(repeat.session, monkId, subject.procedureRef)).toBe(
        paid ? level - 1 : level,
      );
    }
  },
);
