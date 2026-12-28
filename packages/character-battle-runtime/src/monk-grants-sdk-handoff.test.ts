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
  presentBattleInterruptChoices,
  readyTriggerDescription,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  snapshotBattle,
  type BattleFill,
  type BattleHole,
  type BattleInterruptProcedureSelection,
  type BattleRuntimeSession,
  type BattleRuntimeTransactionResult,
  type CombatantId,
} from "@dnd/battle-runtime";
import {
  battleTablePositionId,
  opportunityAttackExecutionCandidates,
  ordinaryMovementPath,
  resolveBattleRuntimeSubject,
  type BattleSubject,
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
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
import { Option } from "effect";
import { expect, test } from "vitest";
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
  requireCharacterCombatant,
  requireCombatant,
  requireHoleFromList,
  resolvedRuntimeSubject,
  srdStatBlock,
  unitFeatureDecisionFill,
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

/** The question of `kind` that a resolution asks. */
function askedHole<Kind extends BattleHole["kind"]>(
  result: ReturnType<typeof resolveBattleRuntimeSubject>,
  kind: Kind,
) {
  if (result.tag !== "needsHoles")
    throw new Error(`Expected a ${kind} question, got ${result.tag}.`);
  return requireHoleFromList(
    battleFrontierHoles(result.envelope)?.holes ?? [],
    kind,
  );
}

/** Says "use" to the carry decision, then names `carriedId` with the fact its question names. */
function carriedBy(
  resolve: (
    fills: readonly BattleFill[],
  ) => ReturnType<typeof resolveBattleRuntimeSubject>,
  decisionHole: Extract<BattleHole, { readonly kind: "unitFeatureDecision" }>,
  carriedId: CombatantId,
) {
  const decision = unitFeatureDecisionFill(decisionHole, "use");
  const carry = askedHole(resolve([decision]), "targetChoice");
  expect(carry.choices).toEqual([carriedId]);
  const request = carry.targetSpatialFactRequest;
  if (request?.kind !== "heightenedStepOfTheWindCarryEligible")
    throw new Error("Expected the carry's fact request.");
  return resolve([
    decision,
    {
      kind: "targetChoice",
      holeId: carry.holeId,
      value: carriedId,
      spatialFacts: [{ ...request, carriedCreatureId: carriedId }],
    },
  ]);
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
    expect(step.initialHoles).toEqual([]);
    const fills = (prior: readonly BattleFill[]) =>
      resolveBattleRuntimeSubject({
        session,
        subject: step.subject,
        fills: prior,
      });
    const asked = fills([]);
    const stepped =
      level === 9
        ? resolvedFocus(asked)
        : resolvedFocus(
            carriedBy(
              fills,
              askedHole(asked, "unitFeatureDecision"),
              opponentId,
            ),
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

/** The Unarmed Strikes the Monk is offered, without those after a weapon change. */
function unarmedStrikeActs(
  session: BattleRuntimeSession,
  monkId: ReturnType<typeof combatantId>,
) {
  const { procedureRef } = requireCharacterCombatant(session.state, monkId)
    .origin.unarmedStrike;
  return discoverBattleActs(session).flatMap((act) => {
    const { subject } = act;
    return ((subject.tag === "action" &&
      subject.action === "attack" &&
      subject.attackAbility !== undefined &&
      !("weaponChange" in subject)) ||
      (subject.tag === "bonusAction" &&
        subject.action === "martialArtsUnarmedStrike") ||
      subject.tag === "monkFocusFlurryOfBlowsStrike") &&
      subject.procedureRef === procedureRef
      ? [{ ...act, subject }]
      : [];
  });
}

type UnarmedStrikeAct = ReturnType<typeof unarmedStrikeActs>[number];
type UnarmedStrikeRoute = UnarmedStrikeAct["subject"]["tag"];

/** What the player reads for a strike of this name on each route. */
const UNARMED_STRIKE_TEXT: Record<
  UnarmedStrikeRoute,
  (name: string) => readonly [label: string, summary: string]
> = {
  action: (name) => ["Attack", `Take the Attack action with ${name}.`],
  bonusAction: (name) => [
    `Martial Arts Bonus ${name}`,
    `Use Martial Arts Bonus ${name}.`,
  ],
  monkFocusFlurryOfBlowsStrike: (name) => [
    `Flurry of Blows ${name}`,
    `Use Flurry of Blows ${name}.`,
  ],
};
const UNARMED_STRIKE_ROUTES = [
  "action",
  "bonusAction",
  "monkFocusFlurryOfBlowsStrike",
] as const satisfies readonly UnarmedStrikeRoute[];

/** The battle once the route's strikes are offered: Flurry of Blows is begun. */
function empoweredStrikesRouteBattle(level: 5 | 6, route: UnarmedStrikeRoute) {
  const battle = empoweredStrikesBattle(level);
  if (route !== "monkFocusFlurryOfBlowsStrike") return battle;
  const flurry = discoverBattleActs(battle.session).find(
    ({ subject }) =>
      subject.tag === "monkFocusOption" &&
      subject.actorId === battle.monkId &&
      subject.option === "flurryOfBlows",
  );
  if (flurry === undefined) throw new Error("Expected the Flurry act.");
  return {
    ...battle,
    session: resolvedFocus(
      resolveBattleRuntimeSubject({
        session: battle.session,
        subject: flurry.subject,
        fills: [],
      }),
    ),
  };
}

function strikesOnRoute(level: 5 | 6, route: UnarmedStrikeRoute) {
  const battle = empoweredStrikesRouteBattle(level, route);
  return {
    ...battle,
    strikes: unarmedStrikeActs(battle.session, battle.monkId).filter(
      ({ subject }) => subject.tag === route,
    ),
  };
}

function strikeOfType(
  strikes: readonly UnarmedStrikeAct[],
  damageType: UnarmedStrikeAct["subject"]["attackDamageType"],
): UnarmedStrikeAct {
  const strike = strikes.find(
    ({ subject }) => subject.attackDamageType === damageType,
  );
  if (strike === undefined)
    throw new Error(`Expected a ${damageType} Unarmed Strike.`);
  return strike;
}

test.each(UNARMED_STRIKE_ROUTES)(
  "names the damage type of an Unarmed Strike only when a Monk can choose it: %s",
  (route) => {
    const text = UNARMED_STRIKE_TEXT[route];
    const texts = (level: 5 | 6) =>
      strikesOnRoute(level, route).strikes.map(({ label, summary }) => [
        label,
        summary,
      ]);
    expect(texts(5)).toEqual([text("Unarmed Strike")]);
    expect(texts(6)).toEqual([
      text("Unarmed Strike (bludgeoning)"),
      text("Unarmed Strike (force)"),
    ]);
  },
);

/** Saves the battle with its open question as JSON, and restores it. */
function savedAndRestored(
  asked: Extract<BattleRuntimeTransactionResult, { tag: "needsHoles" }>,
) {
  const saved = requireResultSuccess(
    retainBattleRuntimeContinuation(
      asked.resolution.session,
      asked.transaction,
    ),
  );
  const loaded: typeof saved = JSON.parse(
    JSON.stringify(saved, (_key, value: unknown) =>
      value instanceof Map
        ? { testMapEntries: [...value] }
        : value instanceof Set
          ? { testSetValues: [...value] }
          : value,
    ),
    (_key, value) =>
      value?.testMapEntries !== undefined
        ? new Map(value.testMapEntries)
        : value?.testSetValues !== undefined
          ? new Set(value.testSetValues)
          : value,
  );
  return requireResultSuccess(restoreBattleRuntimeContinuation(loaded));
}

function openHoles(asked: BattleRuntimeTransactionResult) {
  if (
    asked.tag !== "needsHoles" ||
    asked.resolution.envelope.frontier.kind !== "holes"
  )
    throw new Error(`Expected an open question, got ${asked.tag}.`);
  return { asked, frontier: asked.resolution.envelope.frontier };
}

function openReactions(asked: BattleRuntimeTransactionResult) {
  if (
    asked.tag !== "needsHoles" ||
    asked.resolution.envelope.frontier.kind !== "interruptDecision"
  )
    throw new Error(`Expected a Reaction window, got ${asked.tag}.`);
  return { asked, frontier: asked.resolution.envelope.frontier };
}

function begin(
  session: BattleRuntimeSession,
  subject: BattleSubject,
): BattleRuntimeTransactionResult {
  return settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: { kind: "ordinarySubject", subject, fills: [] },
  });
}

function answer(
  open: ReturnType<typeof openHoles>,
  fill: BattleFill,
): BattleRuntimeTransactionResult {
  return settleBattleRuntimeTransaction({
    ...savedAndRestored(open.asked),
    operation: {
      kind: "ordinarySubject",
      subject: open.frontier.replaySubject,
      fills: [fill],
    },
  });
}

/** A hit that declines its other uses and rolls a 4 on the Martial Arts die. */
function ordinaryStrikeFill(
  hole: BattleHole,
  monkId: ReturnType<typeof combatantId>,
  targetId: ReturnType<typeof combatantId>,
): BattleFill {
  if (hole.kind === "targetChoice")
    return attackTargetFill(hole, monkId, targetId, "Unarmed Strike");
  if (hole.kind === "attackRoll")
    return attackRollFill(hole, { total: 20, naturalD20: 15 });
  if (hole.kind === "simultaneousEffectOrder")
    return simultaneousEffectOrderFillInListedOrder(hole);
  if (hole.kind === "triggeredUseDecision")
    return {
      kind: "triggeredUseDecision",
      holeId: hole.holeId,
      value: "decline",
    };
  if (hole.kind === "rolledDice") return damageRollFillWithGroups(hole, [[4]]);
  if (hole.kind === "attackDamageDisposition")
    return {
      kind: "attackDamageDisposition",
      holeId: hole.holeId,
      value: { kind: "ordinaryDamage" },
    };
  throw new Error(`Unexpected Unarmed Strike hole: ${hole.kind}.`);
}

/** Answers a strike's questions, saving and restoring the battle at each one. */
function finishStrike(
  begun: BattleRuntimeTransactionResult,
  monkId: ReturnType<typeof combatantId>,
  targetId: ReturnType<typeof combatantId>,
): BattleRuntimeSession {
  let latest = begun;
  while (latest.tag === "needsHoles") {
    const open = openHoles(latest);
    latest = answer(
      open,
      ordinaryStrikeFill(open.frontier.holes[0], monkId, targetId),
    );
  }
  if (latest.tag !== "settled")
    throw new Error(`Expected a settled Unarmed Strike, got ${latest.tag}.`);
  return latest.session;
}

// A Skeleton has 13 Hit Points and Vulnerability to Bludgeoning damage, and the
// strike deals 4 + 3.
const SKELETON_HP_AFTER_STRIKE = { bludgeoning: 0, force: 6 } as const;
const STRIKE_DAMAGE_TYPES = ["bludgeoning", "force"] as const;

test.each(
  UNARMED_STRIKE_ROUTES.flatMap((route) =>
    STRIKE_DAMAGE_TYPES.map((damageType) => ({ route, damageType })),
  ),
)(
  "a Monk 6 strike keeps its $damageType damage through a save and restore: $route",
  ({ route, damageType }) => {
    const { session, monkId, skeletonId, strikes } = strikesOnRoute(6, route);
    const { subject } = strikeOfType(strikes, damageType);
    const struck = finishStrike(begin(session, subject), monkId, skeletonId);
    expect(requireCombatant(struck.state, skeletonId).hp).toBe(
      SKELETON_HP_AFTER_STRIKE[damageType],
    );
  },
);

test.each(UNARMED_STRIKE_ROUTES)(
  "a restored Force strike cannot be finished as a Bludgeoning one: %s",
  (route) => {
    const { session, monkId, skeletonId, strikes } = strikesOnRoute(6, route);
    const chosen = openHoles(
      begin(session, strikeOfType(strikes, "force").subject),
    );
    const aimed = openHoles(
      answer(
        chosen,
        ordinaryStrikeFill(chosen.frontier.holes[0], monkId, skeletonId),
      ),
    );
    const restored = savedAndRestored(aimed.asked);
    expect(aimed.frontier.replaySubject).toMatchObject({
      attackDamageType: "force",
    });
    expect(
      settleBattleRuntimeTransaction({
        ...restored,
        operation: {
          kind: "ordinarySubject",
          subject: strikeOfType(strikes, "bludgeoning").subject,
          fills: [
            ordinaryStrikeFill(aimed.frontier.holes[0], monkId, skeletonId),
          ],
        },
      }).tag,
    ).toBe("invalid");
  },
);

test.each([
  { level: 5, route: "action", damageType: "force" },
  { level: 5, route: "bonusAction", damageType: "force" },
  { level: 6, route: "action", damageType: "fire" },
  { level: 6, route: "bonusAction", damageType: "fire" },
] as const)(
  "a Monk $level strike rejects $damageType damage it was not offered: $route",
  ({ level, route, damageType }) => {
    const { session, monkId, skeletonId, strikes } = strikesOnRoute(
      level,
      route,
    );
    const strike = strikeOfType(strikes, "bludgeoning");
    const hole = requireHoleFromList(strike.initialHoles, "targetChoice");
    const selection = hole.attack?.selection;
    if (selection?.attackAbility === undefined)
      throw new Error("Expected the Unarmed Strike selection.");
    expect(
      resolveBattleRuntimeSubject({
        session,
        subject: { ...strike.subject, attackDamageType: damageType },
        fills: [
          attackTargetFill(hole, monkId, skeletonId, {
            ...selection,
            attackDamageType: damageType,
          }),
        ],
      }).tag,
    ).toBe("invalid");
  },
);

// Discovery names the type only when there is one to choose, and the resolver
// accepts exactly the strikes discovery offers.
test.each([
  {
    level: 5,
    offered: [undefined],
    refused: ["bludgeoning", "force"],
    message:
      "This Flurry of Blows strike has no choice of damage type: leave out attackDamageType.",
  },
  {
    level: 6,
    offered: ["bludgeoning", "force"],
    refused: [undefined, "fire"],
    message:
      "This Flurry of Blows strike needs its attackDamageType: bludgeoning or force.",
  },
] as const)(
  "a Monk $level Flurry of Blows strike takes only the damage types it is offered",
  ({ level, offered, refused, message }) => {
    const { session, strikes } = strikesOnRoute(
      level,
      "monkFocusFlurryOfBlowsStrike",
    );
    expect(strikes.map(({ subject }) => subject.attackDamageType)).toEqual(
      offered,
    );
    const strike = strikeOfType(strikes, offered[0]).subject;
    if (strike.tag !== "monkFocusFlurryOfBlowsStrike")
      throw new Error("Expected a Flurry of Blows strike.");
    const { attackDamageType: _offered, ...subject } = strike;
    for (const damageType of refused) {
      expect(
        resolveBattleRuntimeSubject({
          session,
          subject:
            damageType === undefined
              ? subject
              : { ...subject, attackDamageType: damageType },
          fills: [],
        }),
      ).toMatchObject({
        tag: "invalid",
        reason: "unsupportedActOption",
        message,
      });
    }
  },
);

function skeletonTurn(
  session: BattleRuntimeSession,
  monkId: ReturnType<typeof combatantId>,
): BattleRuntimeSession {
  return resolvedRuntimeSubject(
    session,
    { tag: "runtimeCommand", command: "endTurn", actorId: monkId },
    [],
  );
}

function strikeAsReaction(
  window: ReturnType<typeof openReactions>,
  monkId: ReturnType<typeof combatantId>,
  targetId: ReturnType<typeof combatantId>,
  choice: BattleInterruptProcedureSelection,
): BattleRuntimeSession {
  return finishStrike(
    settleBattleRuntimeTransaction({
      ...savedAndRestored(window.asked),
      operation: {
        kind: "interruptDecision",
        fill: {
          kind: "interruptDecision",
          holeId: window.frontier.decisionHole.holeId,
          value: { kind: "resolve", responderId: monkId, choice },
        },
      },
    }),
    monkId,
    targetId,
  );
}

test.each(STRIKE_DAMAGE_TYPES)(
  "a Monk 6 Opportunity Attack is named for and deals its %s damage",
  (damageType) => {
    const { session, monkId, skeletonId } = empoweredStrikesBattle(6);
    const turn = skeletonTurn(session, monkId);
    const threat = opportunityAttackExecutionCandidates(
      turn.state,
      monkId,
      skeletonId,
    ).find(({ selection }) => selection.attackDamageType === damageType);
    if (threat === undefined)
      throw new Error(`Expected a ${damageType} Opportunity Attack.`);
    const move = openHoles(
      begin(turn, {
        tag: "runtimeCommand",
        command: "move",
        actorId: skeletonId,
      }),
    );
    const window = openReactions(
      answer(move, {
        kind: "movement",
        holeId: requireHoleFromList(move.frontier.holes, "movement").holeId,
        value: {
          speedKind: "walk",
          path: ordinaryMovementPath(movementFeet(10)),
          provokedOpportunityAttacks: [
            {
              reactorId: monkId,
              distanceFeet: movementFeet(5),
              ...threat.selection,
            },
          ],
        },
      }),
    );
    expect(
      requireResultSuccess(
        presentBattleInterruptChoices(
          window.asked.resolution.session,
          window.frontier.choices,
        ),
      ),
    ).toEqual([
      expect.objectContaining({
        presentation: expect.objectContaining({
          kind: "attack",
          name: `Unarmed Strike (${damageType})`,
        }),
      }),
    ]);
    const struck = strikeAsReaction(window, monkId, skeletonId, {
      kind: "opportunityAttack",
      selection: threat.selection,
      fills: [],
    });
    expect(requireCombatant(struck.state, skeletonId).hp).toBe(
      SKELETON_HP_AFTER_STRIKE[damageType],
    );
  },
);

test.each(STRIKE_DAMAGE_TYPES)(
  "a Monk 6 readied strike deals the %s damage chosen when it was readied",
  (damageType) => {
    const { session, monkId, skeletonId } = empoweredStrikesBattle(6);
    const { procedureRef } = requireCharacterCombatant(session.state, monkId)
      .origin.unarmedStrike;
    const ready = openHoles(
      begin(session, { tag: "action", action: "ready", actorId: monkId }),
    );
    const declaration = requireHoleFromList(
      ready.frontier.holes,
      "readyDeclaration",
    );
    const response = declaration.responseChoices.find(
      (choice) =>
        choice.kind === "attack" &&
        choice.selection.procedureRef === procedureRef &&
        choice.selection.attackDamageType === damageType,
    );
    if (response === undefined)
      throw new Error(`Expected a readied ${damageType} Unarmed Strike.`);
    const readied = answer(ready, {
      kind: "readyDeclaration",
      holeId: declaration.holeId,
      value: {
        trigger: readyTriggerDescription("The Skeleton comes within reach"),
        response,
      },
    });
    if (readied.tag !== "settled")
      throw new Error(`Expected a readied strike, got ${readied.tag}.`);
    const window = openReactions(
      begin(skeletonTurn(readied.session, monkId), {
        tag: "runtimeCommand",
        command: "reportReadyTrigger",
        actorId: skeletonId,
        readiedActorId: monkId,
      }),
    );
    const struck = strikeAsReaction(window, monkId, skeletonId, {
      kind: "releaseReadiedAttack",
      targetId: skeletonId,
      procedureRef,
      fills: [],
    });
    expect(requireCombatant(struck.state, skeletonId).hp).toBe(
      SKELETON_HP_AFTER_STRIKE[damageType],
    );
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
