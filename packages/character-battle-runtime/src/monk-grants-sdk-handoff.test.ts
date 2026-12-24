// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SRD-029 monk_self_restoration
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.SELF_RESTORATION_END_TURN
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH569-MONK-EMPOWERED-STRIKES monk_empowered_strikes
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.self-restoration-end-turn unit-feature.unarmed-strike-damage-type-choice
import {
  battleFrontierHoles,
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
  combatantId,
  discoverBattleActs,
  snapshotBattle,
  type AvailableBattleAct,
  type BattleAttackExecutionSelection,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
  type BattleSubject,
} from "@dnd/battle-runtime";
import {
  battleTablePositionId,
  ordinaryMovementPath,
  resolveBattleRuntimeSubject,
} from "@dnd/battle-runtime/consumer-protocol";
import {
  advanceCharacterBuildClassLevel,
  creationChoiceOptionId,
  decodeStoredCharacterBuild,
  finalizeCharacterDraft,
  restoreCharacterBuild,
  retainCharacterBuild,
} from "@dnd/character-creation-runtime";
import { characterBuildFeatureUnitIds } from "@dnd/character-creation-runtime/consumer-protocol";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testProgression,
  testUnitChoiceSourceKey,
} from "@dnd/character-creation-runtime/test-support";
import {
  characterSheetHitDice,
  characterSheetResources,
  type CharacterSheet,
} from "@dnd/character-sheet-runtime";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  characterClassLevel,
  statBlockId,
  unitId,
} from "@dnd/shared/game-facts";
import { movementFeet } from "@dnd/shared/types";
import { expect, test } from "vitest";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
import { Option } from "effect";
import { characterBaseUnarmedStrikeActionOption } from "./index.ts";
import { requireResultSuccess } from "./result.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  battleSessionFromSheets,
  damageRollFillWithGroups,
  simultaneousEffectOrderFillInListedOrder,
  characterSheet,
  monsterBattleInput,
  requireCombatant,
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
  const retained = requireResultSuccess(
    retainCharacterBuild({ build, unitLibrary }),
  );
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

function earnedHeightenedFocusBattle(
  level: 9 | 10,
  conditions: CharacterSheet["conditions"] = [],
) {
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
  const build = reopenMonk(advanced);
  const monkId = combatantId("heightened-focus-monk");
  const opponentId = combatantId("heightened-focus-opponent");
  const monk = characterSheet({
    characterIdText: "character:heightened-focus-monk",
    combatantId: monkId,
    build,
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
    characters: [{ ...monk, sheet: { ...monk.sheet, conditions } }],
    monsters: [
      monsterBattleInput(
        opponentId,
        10,
        srdStatBlock(statBlockId("stat_block_skeleton")),
      ),
    ],
  });
  return { session, monkId, opponentId, build };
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

test.each([9, 10] as const)(
  "earned Monk %i uses Focus and admits Self-Restoration only when acquired",
  (level) => {
    const { session, monkId, build } = earnedHeightenedFocusBattle(level, [
      "charmed",
      "poisoned",
    ]);
    const heightened = unitId("monk_heightened_focus");
    const restoration = unitId("monk_self_restoration");
    const grants = characterBuildFeatureUnitIds(build, unitLibrary);
    expect(grants.includes(heightened)).toBe(level === 10);
    expect(grants.includes(restoration)).toBe(level === 10);

    const defense = discoverBattleActs(session).find(
      ({ subject }) =>
        subject.actorId === monkId &&
        subject.tag === "monkFocusOption" &&
        subject.option === "patientDefense" &&
        subject.mode === "focusDisengageDodge",
    );
    if (defense?.subject.tag !== "monkFocusOption")
      throw new Error("Expected the issued paid Patient Defense.");
    const subject = defense.subject;
    const rolls =
      level === 10
        ? [
            damageRollFillWithGroups(
              requireHoleFromList(defense.initialHoles, "rolledDice"),
              [[3, 4]],
            ),
          ]
        : [];
    const defended = resolvedFocus(
      resolveBattleRuntimeSubject({ session, subject, fills: rolls }),
    );
    expect(focusUses(defended, monkId, subject.procedureRef)).toBe(level - 1);
    expect(defended.state.combatants.get(monkId)?.tempHp).toBe(
      level === 10 ? 7 : 0,
    );

    const endTurn = {
      tag: "runtimeCommand",
      command: "endTurn",
      actorId: monkId,
    } as const;
    const ending = resolveBattleRuntimeSubject({
      session: defended,
      subject: endTurn,
      fills: [],
    });
    if (level === 9) {
      const ended = resolvedFocus(ending);
      const conditions = combatantConditions(
        BATTLE_WITHOUT_AURAS,
        requireCombatant(ended.state, monkId),
      );
      expect(hasCondition(conditions, "charmed")).toBe(true);
      expect(hasCondition(conditions, "poisoned")).toBe(true);
      return;
    }
    const owned = defended.context.characters
      .get(monkId)
      ?.unitProcedureOwnership.find(({ unitId }) => unitId === restoration);
    if (owned === undefined || ending.tag !== "needsHoles")
      throw new Error("Expected earned Self-Restoration at End Turn.");
    const frontier = battleFrontierHoles(ending.envelope);
    if (frontier === null) throw new Error("Expected the choice frontier.");
    const choice = requireHoleFromList(frontier.holes, "selfRestorationChoice");
    expect(choice.sourceProcedureRef).toBe(owned.procedureRef);
    expect(choice.conditions).toEqual(["charmed", "poisoned"]);
    const ended = resolvedFocus(
      resolveBattleRuntimeSubject({
        session: defended,
        subject: endTurn,
        fills: [
          {
            kind: "selfRestorationChoice",
            holeId: choice.holeId,
            value: { kind: "remove", condition: "poisoned" },
          },
        ],
      }),
    );
    const monk = requireCombatant(ended.state, monkId);
    expect(
      hasCondition(combatantConditions(BATTLE_WITHOUT_AURAS, monk), "poisoned"),
    ).toBe(false);
    expect(
      hasCondition(combatantConditions(BATTLE_WITHOUT_AURAS, monk), "charmed"),
    ).toBe(true);
    expect(focusUses(ended, monkId, subject.procedureRef)).toBe(level - 1);
  },
);

test.each([9, 10] as const)(
  "earned paid Step of the Wind carries a willing creature only at Monk %i",
  (level) => {
    const { session, monkId, opponentId } = earnedHeightenedFocusBattle(level);
    const step = discoverBattleActs(session).find(
      ({ subject }) =>
        subject.tag === "monkFocusOption" &&
        subject.actorId === monkId &&
        subject.option === "stepOfTheWind" &&
        subject.mode === "focusDisengageDash" &&
        subject.speedKind === "walk",
    );
    if (step?.subject.tag !== "monkFocusOption")
      throw new Error("Expected the earned paid Step of the Wind act.");
    const { procedureRef } = step.subject;
    expect(focusUses(session, monkId, procedureRef)).toBe(level);
    const carry = step.initialHoles.find(
      (hole) => hole.kind === "targetChoice",
    );
    expect(carry?.choices).toEqual(level === 10 ? [opponentId] : undefined);
    const stepped = resolvedFocus(
      resolveBattleRuntimeSubject({
        session,
        subject: step.subject,
        fills:
          carry === undefined
            ? []
            : [
                {
                  kind: "targetChoice",
                  holeId: carry.holeId,
                  value: opponentId,
                  spatialFacts: [
                    {
                      kind: "heightenedStepOfTheWindCarryEligible",
                      carrierId: monkId,
                      carriedCreatureId: opponentId,
                    },
                  ],
                },
              ],
      }),
    );
    expect(focusUses(stepped, monkId, procedureRef)).toBe(level - 1);
    expect(snapshotBattle(stepped.state).turn).toMatchObject({
      disengaged: true,
      bonusActionQuotaAvailable: false,
    });

    const move = discoverBattleActs(stepped).find(
      ({ subject }) =>
        subject.tag === "runtimeCommand" &&
        subject.command === "move" &&
        subject.actorId === monkId,
    );
    if (move === undefined) throw new Error("Expected the Monk's Move act.");
    const movement = requireHoleFromList(move.initialHoles, "movement");
    const placement = {
      combatantId: opponentId,
      sourceProcedureRef: procedureRef,
      destinationId: battleTablePositionId("earned-step-destination"),
      areaCrossing: "none",
    } as const;
    expect(movement.carriedCreature).toEqual(
      level === 10
        ? { combatantId: opponentId, sourceProcedureRef: procedureRef }
        : undefined,
    );
    const moved = resolveBattleRuntimeSubject({
      session: stepped,
      subject: move.subject,
      fills: [
        {
          kind: "movement",
          holeId: movement.holeId,
          value: {
            speedKind: "walk",
            path: ordinaryMovementPath(movementFeet(10)),
            provokedOpportunityAttacks: [],
            ...(level === 10 ? { carriedCreaturePlacement: placement } : {}),
          },
        },
      ],
    });
    if (moved.tag !== "resolved")
      throw new Error(`Expected the earned Monk's Move, got ${moved.tag}.`);
    expect(moved.movements).toEqual([
      expect.objectContaining({ moverId: monkId, movementCostFeet: 10 }),
    ]);
    expect(moved.movements?.[0]?.carriedCreature).toEqual(
      level === 10
        ? { ...placement, provokesOpportunityAttacks: false }
        : undefined,
    );
    expect(moved.session.state.combatants.get(monkId)?.movementSpentFeet).toBe(
      10,
    );
    expect(moved.session.state.combatants.get(opponentId)).toMatchObject({
      movementSpentFeet: 0,
      reactionAvailable: true,
    });
    expect(focusUses(moved.session, monkId, procedureRef)).toBe(level - 1);
  },
);

function empoweredStrikesBattle(level: 5 | 6) {
  const monkId = combatantId(`empowered-monk-${level}`);
  const skeletonId = combatantId(`empowered-skeleton-${level}`);
  const session = battleSessionFromSheets({
    battleIdText: `battle:empowered-strikes-${level}`,
    characters: [
      characterSheet({
        characterIdText: `character:empowered-monk-${level}`,
        combatantId: monkId,
        build: monkBuild(level),
        initiative: 20,
      }),
    ],
    monsters: [
      monsterBattleInput(
        skeletonId,
        10,
        srdStatBlock(statBlockId("stat_block_skeleton")),
      ),
    ],
  });
  return { session, monkId, skeletonId };
}

type UnarmedStrikeDamageType = Extract<
  BattleSubject,
  { readonly tag: "bonusAction"; readonly action: "martialArtsUnarmedStrike" }
>["attackDamageType"];

function isMonkUnarmedStrikeAct(
  act: AvailableBattleAct,
  monkId: ReturnType<typeof combatantId>,
): boolean {
  const subject = act.subject;
  if (subject.actorId !== monkId || "weaponChange" in subject) return false;
  if (subject.tag === "bonusAction") {
    return subject.action === "martialArtsUnarmedStrike";
  }
  return (
    subject.tag === "action" &&
    subject.action === "attack" &&
    act.presentation.kind === "attack" &&
    act.presentation.name === "Unarmed Strike"
  );
}

function unarmedStrikeActs(
  session: BattleRuntimeSession,
  monkId: ReturnType<typeof combatantId>,
): readonly AvailableBattleAct[] {
  return discoverBattleActs(session).filter((act) =>
    isMonkUnarmedStrikeAct(act, monkId),
  );
}

function unarmedStrikeDamageType(act: AvailableBattleAct): string | undefined {
  const subject = act.subject;
  if (
    subject.tag === "bonusAction" &&
    subject.action === "martialArtsUnarmedStrike"
  ) {
    return subject.attackDamageType;
  }
  if (subject.tag === "action" && subject.action === "attack") {
    return subject.attackDamageType;
  }
  return undefined;
}

function unarmedStrikeDamageTypes(
  session: BattleRuntimeSession,
  monkId: ReturnType<typeof combatantId>,
): readonly (readonly [string, string | undefined])[] {
  return unarmedStrikeActs(session, monkId).map(
    (act): readonly [string, string | undefined] => [
      act.subject.tag,
      unarmedStrikeDamageType(act),
    ],
  );
}

function requireUnarmedStrikeAct(
  session: BattleRuntimeSession,
  monkId: ReturnType<typeof combatantId>,
  tag: "action" | "bonusAction",
  damageType: string,
): AvailableBattleAct {
  const act = unarmedStrikeActs(session, monkId).find(
    (candidate) =>
      candidate.subject.tag === tag &&
      unarmedStrikeDamageType(candidate) === damageType,
  );
  if (act === undefined) {
    throw new Error(`Expected a ${damageType} Unarmed Strike ${tag}.`);
  }
  return act;
}

/** The same Unarmed Strike subject and selection with a forged damage type. */
function forgedUnarmedStrike(
  subject: BattleSubject,
  damageType: UnarmedStrikeDamageType,
): {
  readonly subject: BattleSubject;
  readonly selection: BattleAttackExecutionSelection;
} {
  if (
    subject.tag === "bonusAction" &&
    subject.action === "martialArtsUnarmedStrike"
  ) {
    return {
      subject: { ...subject, attackDamageType: damageType },
      selection: {
        procedureRef: subject.procedureRef,
        attackAbility: subject.attackAbility,
        attackDamageType: damageType,
      },
    };
  }
  if (
    subject.tag !== "action" ||
    subject.action !== "attack" ||
    "statBlockDamageSelection" in subject
  ) {
    throw new Error("Expected a character Unarmed Strike subject.");
  }
  return {
    subject: { ...subject, attackDamageType: damageType },
    selection: {
      procedureRef: subject.procedureRef,
      attackAbility: subject.attackAbility,
      attackDamageType: damageType,
    },
  };
}

test.each([
  { level: 5, damageTypes: ["bludgeoning"] },
  { level: 6, damageTypes: ["bludgeoning", "force"] },
] as const)(
  "Empowered Strikes offers Force Unarmed Strike damage at Monk $level",
  ({ level, damageTypes }) => {
    const { session, monkId } = empoweredStrikesBattle(level);
    expect(unarmedStrikeDamageTypes(session, monkId)).toEqual([
      ...damageTypes.map((type) => ["action", type]),
      ...damageTypes.map((type) => ["bonusAction", type]),
    ]);
  },
);

test("a Monk 6 Unarmed Strike reports a missing Empowered Strikes Unit", () => {
  const missingUnitId = unitId("monk_empowered_strikes");
  const libraryWithoutEmpoweredStrikes: UnitCatalog = {
    getUnit: (id) =>
      id === missingUnitId ? Option.none() : unitLibrary.getUnit(id),
    listUnits: () => unitLibrary.listUnits(),
    requireUnit: (id) => unitLibrary.requireUnit(id),
  };
  expect(
    characterBaseUnarmedStrikeActionOption(
      monkBuild(6),
      libraryWithoutEmpoweredStrikes,
      [{ className: "monk", level: 6 }],
    ),
  ).toMatchObject({
    _tag: "Failure",
    failure: { message: `Unknown Unit id: ${missingUnitId}` },
  });
});

/** Declines the hit's uses and rolls a 4 on the Martial Arts die. */
function ordinaryStrikeFill(hole: BattleHole | undefined): BattleFill {
  if (hole?.kind === "simultaneousEffectOrder")
    return simultaneousEffectOrderFillInListedOrder(hole);
  if (hole?.kind === "triggeredUseDecision")
    return {
      kind: "triggeredUseDecision",
      holeId: hole.holeId,
      value: "decline",
    };
  if (hole?.kind === "rolledDice") return damageRollFillWithGroups(hole, [[4]]);
  if (hole?.kind === "attackDamageDisposition")
    return {
      kind: "attackDamageDisposition",
      holeId: hole.holeId,
      value: { kind: "ordinaryDamage" },
    };
  throw new Error(`Unexpected Unarmed Strike hole: ${hole?.kind}.`);
}

test.each([
  { damageType: "bludgeoning", skeletonHp: 0 },
  { damageType: "force", skeletonHp: 6 },
] as const)(
  "a Monk 6 Unarmed Strike deals $damageType damage to a Skeleton",
  ({ damageType, skeletonHp }) => {
    const { session, monkId, skeletonId } = empoweredStrikesBattle(6);
    const act = requireUnarmedStrikeAct(session, monkId, "action", damageType);
    const target = attackTargetFill(
      requireHoleFromList(act.initialHoles, "targetChoice"),
      monkId,
      skeletonId,
      "Unarmed Strike",
    );
    const aimed = resolveBattleRuntimeSubject({
      session,
      subject: act.subject,
      fills: [target],
    });
    if (aimed.tag !== "needsHoles")
      throw new Error("Expected the Unarmed Strike attack roll.");
    const holes = battleFrontierHoles(aimed.envelope);
    if (holes === null) throw new Error("Expected the attack roll frontier.");
    const roll = requireHoleFromList(holes.holes, "attackRoll");
    let fills: BattleFill[] = [
      target,
      attackRollFill(roll, { total: 20, naturalD20: 15 }),
    ];
    let struck = resolveBattleRuntimeSubject({
      session,
      subject: act.subject,
      fills,
    });
    while (struck.tag === "needsHoles") {
      const [hole] = battleFrontierHoles(struck.envelope)?.holes ?? [];
      fills = [...fills, ordinaryStrikeFill(hole)];
      struck = resolveBattleRuntimeSubject({
        session,
        subject: act.subject,
        fills,
      });
    }
    if (struck.tag !== "resolved")
      throw new Error(`Expected a resolved Unarmed Strike, got ${struck.tag}.`);
    expect(requireCombatant(struck.session.state, skeletonId).hp).toBe(
      skeletonHp,
    );
  },
);

test.each([
  { level: 5, forged: "force" },
  { level: 6, forged: "fire" },
] as const)(
  "a Monk $level Unarmed Strike rejects a forged $forged damage type",
  ({ level, forged }) => {
    const { session, monkId, skeletonId } = empoweredStrikesBattle(level);
    const tags: readonly ("action" | "bonusAction")[] = [
      "action",
      "bonusAction",
    ];
    for (const tag of tags) {
      const act = requireUnarmedStrikeAct(session, monkId, tag, "bludgeoning");
      const hole = requireHoleFromList(act.initialHoles, "targetChoice");
      const forgedStrike = forgedUnarmedStrike(act.subject, forged);
      const result = resolveBattleRuntimeSubject({
        session,
        subject: forgedStrike.subject,
        fills: [
          attackTargetFill(hole, monkId, skeletonId, forgedStrike.selection),
        ],
      });
      expect(result).toMatchObject({ tag: "invalid" });
    }
  },
);

test("a Monk 6 Flurry of Blows Strike chooses Force or Bludgeoning damage", () => {
  const { session, monkId } = empoweredStrikesBattle(6);
  const flurry = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "monkFocusOption" &&
      subject.actorId === monkId &&
      subject.option === "flurryOfBlows",
  );
  if (flurry === undefined) throw new Error("Expected the Flurry act.");
  const active = resolvedFocus(
    resolveBattleRuntimeSubject({
      session,
      subject: flurry.subject,
      fills: [],
    }),
  );
  const strikes = discoverBattleActs(active).flatMap(({ subject }) =>
    subject.tag === "monkFocusFlurryOfBlowsStrike" && subject.actorId === monkId
      ? [subject]
      : [],
  );
  expect(strikes.map(({ attackDamageType }) => attackDamageType)).toEqual([
    "bludgeoning",
    "force",
  ]);
  const [strike] = strikes;
  if (strike === undefined) throw new Error("Expected a Flurry Strike.");
  expect(
    resolveBattleRuntimeSubject({
      session: active,
      subject: { ...strike, attackDamageType: "fire" },
      fills: [],
    }).tag,
  ).toBe("invalid");
});
