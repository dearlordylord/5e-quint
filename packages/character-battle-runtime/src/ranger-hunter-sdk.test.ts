// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection RANGER-13-RELENTLESS-HUNTER ranger_relentless_hunter
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.spell-concentration-damage-protection
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.SPELL_CONCENTRATION_DAMAGE_PROTECTION
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection RANGER-12-ABILITY-SCORE-IMPROVEMENT ranger_ability_score_improvement_l12
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection BATTLE.FEATURE.MARKED_SECONDARY_DAMAGE ranger_superior_hunters_prey
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-FOLLOWUP-RANGER-FAVORED-ENEMY-FREE-CAST-SCALING ranger_favored_enemy
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection FEATURE-585 ranger_defensive_tactics
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection FEATURE-568 ranger_hunters_lore
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.ATTACK_ROLL_DEFENSE
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.marked-secondary-damage
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.attack-roll-defense
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.MARKED_CREATURE_DISCLOSURE
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test table-caller.marked-creature-defenses
// RAW: .references/srd-5.2.1/classes.md:6813-6816,6825-6832.
import { describe, expect, test } from "vitest";
import {
  characterClassLevel,
  unitId,
  statBlockId,
} from "@dnd/shared/game-facts";
import { Result } from "effect";
import { movementFeet } from "@dnd/shared/types";
import {
  creationChoiceOptionId,
  characterBuildUnitRefs,
  classUnitIdFromUnitId,
  advanceCharacterBuildClassLevel,
} from "@dnd/character-creation-runtime";
import {
  discloseMarkedCreatureDefenses,
  combatantId,
  discoverBattleActs,
  battleActSpellPresentation,
  resolveBattleRuntimeSubject,
  resolveBattleSubject,
  endTurn,
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  type CharacterBattleResourceState,
} from "@dnd/battle-runtime";
import { battleRuntimeSessionForTest } from "@dnd/battle-runtime/test-support";
import {
  characterSheetResources,
  parseCharacterSheet,
  retainCharacterSheet,
  startShortRest,
  finishShortRest,
  completeShortRest,
  startLongRest,
  finishLongRest,
  completeLongRest,
  CHARACTER_SHEET_SHORT_REST_TICKS,
  CHARACTER_SHEET_LONG_REST_BASE_TICKS,
} from "@dnd/character-sheet-runtime";
import {
  attackDamageUsesDecided,
  unitLibrary,
  characterSheet,
  battleSessionFromSheets,
  monsterBattleInput,
  srdStatBlock,
  levelFiveLegalFighterBuild,
  attackSubject,
  attackTargetFill,
  attackRollFill,
  requireHole,
  ordinaryAttackDamageFills,
  knownWillingSpellTargetFill,
  requireHoleFromList,
  spellSlotActForProcedure,
  damageRollFillWithGroups,
  unitFeatureDecisionFill,
} from "./sdk-integration.test-support.ts";

import { settleCharacterSheetFromBattle } from "./index.ts";

import {
  castFavoredEnemyMark,
  discoverFavoredEnemyCast,
  endFavoredEnemyMark,
  favoredEnemyMark,
  favoredEnemyMarkSpellId,
  preyId,
  ranger,
  rangerId,
} from "./ranger-hunter-sdk.test-support.ts";

function castRangerProtectionFromEnergy(
  session: ReturnType<typeof battleSessionFromSheets>,
) {
  const spellId = "protection_from_energy";
  const act = spellSlotActForProcedure(
    session,
    spellId,
    3,
    "chosenDamageResistance",
  );
  const target = requireHoleFromList(act.initialHoles, "targetChoice");
  const choice = requireHoleFromList(act.initialHoles, "damageTypeChoice");
  const resolved = resolveBattleRuntimeSubject({
    session,
    subject: act.subject,
    fills: [
      knownWillingSpellTargetFill(target, spellId, rangerId, rangerId),
      { kind: "damageTypeChoice", holeId: choice.holeId, value: "fire" },
    ],
  });
  if (resolved.tag !== "resolved")
    throw new Error("Expected Protection from Energy to resolve.");
  return resolved.session;
}

describe("Hunter Ranger public SDK route", () => {
  test("Ranger6 earns exactly one Defensive Tactics choice at7 through public advancement", () => {
    const before = ranger("escape_the_horde", 6);
    const targetBuild = ranger().sheet.build;
    const classUnit = Result.getOrThrow(
      classUnitIdFromUnitId({
        unitLibrary,
        classUnitId: unitId("class_ranger"),
      }),
    );
    const oldPrepared =
      before.sheet.build.spellcasting?.sources.find(
        (source) => source.sourceUnitId === classUnit,
      )?.preparedSpells ?? [];
    const nextPrepared =
      targetBuild.spellcasting?.sources.find(
        (source) => source.sourceUnitId === classUnit,
      )?.preparedSpells ?? [];
    const levelGain = {
      tag: "classLevelGainWithListPreparedSpellcasting",
      classUnitId: classUnit,
      hitPointRule: { tag: "fixedHigherLevelGain" },
      preparedSpellcasting: {
        gainedPreparedSpells: nextPrepared.filter(
          (id) => !oldPrepared.includes(id),
        ),
      },
    } as const;
    const choice = {
      kind: "unitChoice",
      featureUnitId: unitId("ranger_defensive_tactics"),
      choiceKey: "attack_roll_defense_choice",
      optionIds: [creationChoiceOptionId("escape_the_horde")],
    } as const;
    expect(
      Result.isFailure(
        advanceCharacterBuildClassLevel({
          build: before.sheet.build,
          unitLibrary,
          levelGain,
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        advanceCharacterBuildClassLevel({
          build: before.sheet.build,
          unitLibrary,
          levelGain: { ...levelGain, gainedChoices: [choice, choice] },
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        advanceCharacterBuildClassLevel({
          build: before.sheet.build,
          unitLibrary,
          levelGain: {
            ...levelGain,
            gainedChoices: [
              { ...choice, featureUnitId: unitId("ranger_hunters_lore") },
            ],
          },
        }),
      ),
    ).toBe(true);
    const build = Result.getOrThrow(
      advanceCharacterBuildClassLevel({
        build: before.sheet.build,
        unitLibrary,
        levelGain: { ...levelGain, gainedChoices: [choice] },
      }),
    );
    const fixture = characterSheet({
      characterIdText: "character:hunter-gain-sdk",
      combatantId: rangerId,
      build,
      initiative: 20,
    });
    expect(
      characterBuildUnitRefs(fixture.sheet.build, unitLibrary),
    ).toContainEqual({
      unitId: unitId("ranger_defensive_tactics"),
      selectedOption: {
        kind: "attackRollDefense",
        selection: "opportunityAttackDisadvantage",
      },
    });
    const session = battleSessionFromSheets({
      battleIdText: "battle:hunter-gain-sdk",
      characters: [fixture],
      monsters: [],
    });
    expect(session.context.characters.has(rangerId)).toBe(true);
  });
  test.each([
    [4, 2],
    [5, 3],
    [9, 4],
  ])("legal Ranger %i has %i Favored Enemy uses", (level, count) => {
    const { sheet } = ranger("escape_the_horde", level);
    expect(
      Result.getOrThrow(characterSheetResources(sheet, unitLibrary)),
    ).toContainEqual(expect.objectContaining({ ...favoredEnemyMark, count }));
  });

  test("advancing Ranger 4 to 5 opens one Favored Enemy cast with two uses still expended", () => {
    const before = ranger("escape_the_horde", 4, 2);
    const nextBuild = ranger("escape_the_horde", 5).sheet.build;
    const classUnitId = Result.getOrThrow(
      classUnitIdFromUnitId({
        unitLibrary,
        classUnitId: unitId("class_ranger"),
      }),
    );
    const oldPreparation = before.sheet.build.spellcasting?.sources.find(
      (source) => source.sourceUnitId === classUnitId,
    );
    const nextPreparation = nextBuild.spellcasting?.sources.find(
      (source) => source.sourceUnitId === classUnitId,
    );
    if (oldPreparation === undefined || nextPreparation === undefined)
      throw new Error("Expected Ranger spell preparation at both levels.");
    const gainedSpell = nextPreparation.preparedSpells.find(
      (id) => !oldPreparation.preparedSpells.includes(id),
    );
    if (gainedSpell === undefined)
      throw new Error("Expected an additional Ranger preparation choice.");
    const build = Result.getOrThrow(
      advanceCharacterBuildClassLevel({
        build: before.sheet.build,
        unitLibrary,
        levelGain: {
          tag: "classLevelGainWithListPreparedSpellcasting",
          classUnitId,
          hitPointRule: { tag: "fixedHigherLevelGain" },
          preparedSpellcasting: {
            gainedPreparedSpells: [gainedSpell],
          },
        },
      }),
    );
    const advanced = characterSheet({
      characterIdText: before.sheet.characterId,
      combatantId: rangerId,
      build,
      initiative: before.initiative,
      resourceExpenditures: before.sheet.resourceExpenditures,
    });
    const monsters = [
      monsterBattleInput(
        preyId,
        10,
        srdStatBlock(statBlockId("stat_block_skeleton")),
      ),
    ];
    const beforeBattle = battleSessionFromSheets({
      battleIdText: "battle:hunter-before-capacity-gain",
      characters: [before],
      monsters,
    });
    expect(discoverFavoredEnemyCast(beforeBattle)).toBeUndefined();

    const advancedBattle = battleSessionFromSheets({
      battleIdText: "battle:hunter-after-capacity-gain",
      characters: [advanced],
      monsters,
    });
    const settled = Result.getOrThrow(
      settleCharacterSheetFromBattle({
        sheet: advanced.sheet,
        battleSession: endFavoredEnemyMark(
          castFavoredEnemyMark(advancedBattle),
        ),
        combatantId: rangerId,
        unitLibrary,
      }),
    );
    expect(settled.resourceExpenditures).toContainEqual({
      ...favoredEnemyMark,
      expended: 3,
    });
    expect(settled.spellSlotExpenditures).toEqual(
      advanced.sheet.spellSlotExpenditures,
    );
  });

  test.each([
    { level: 12, currentHp: 10, spell: "mark", expected: "save" },
    { level: 13, currentHp: 10, spell: "mark", expected: "maintained" },
    { level: 13, currentHp: 1, spell: "mark", expected: "ended" },
    { level: 13, currentHp: 10, spell: "protection", expected: "save" },
  ] as const)(
    "Ranger $level $spell Concentration at $currentHp HP: $expected",
    ({ level, currentHp, spell, expected }) => {
      const before = ranger("escape_the_horde", 12);
      const classUnitId = Result.getOrThrow(
        classUnitIdFromUnitId({
          unitLibrary,
          classUnitId: unitId("class_ranger"),
        }),
      );
      const protectionSpell = unitId("protection_from_energy");
      const alreadyPrepared = before.sheet.build.spellcasting?.sources.some(
        (source) =>
          source.sourceUnitId === classUnitId &&
          source.preparedSpells.includes(protectionSpell),
      );
      const build =
        level === 12
          ? before.sheet.build
          : Result.getOrThrow(
              advanceCharacterBuildClassLevel({
                build: before.sheet.build,
                unitLibrary,
                levelGain: {
                  tag: "classLevelGainWithListPreparedSpellcasting",
                  classUnitId,
                  hitPointRule: { tag: "fixedHigherLevelGain" },
                  preparedSpellcasting: {
                    gainedPreparedSpells: [
                      alreadyPrepared ? unitId("wind_wall") : protectionSpell,
                    ],
                  },
                },
              }),
            );
      const featureId = unitId("ranger_relentless_hunter");
      const expectedFeature = characterBuildUnitRefs(build, unitLibrary).filter(
        ({ unitId }) => unitId === featureId,
      );
      expect(expectedFeature).toHaveLength(level === 13 ? 1 : 0);
      if (level === 13) {
        expect(
          build.spellcasting?.slotPools.spellcasting?.slots,
        ).toContainEqual({ spellLevel: 4, count: 1 });
      }
      const character = characterSheet({
        characterIdText: before.sheet.characterId,
        combatantId: rangerId,
        build,
        initiative: before.initiative,
        currentHp,
      });
      const session = battleSessionFromSheets({
        battleIdText: "battle:relentless-hunter",
        characters: [character],
        monsters: [
          monsterBattleInput(
            preyId,
            10,
            srdStatBlock(statBlockId("stat_block_skeleton")),
          ),
        ],
      });
      const concentrating =
        spell === "mark"
          ? castFavoredEnemyMark(session)
          : castRangerProtectionFromEnergy(session);
      const restored = Result.getOrThrow(
        restoreBattleRuntimeContinuation(
          Result.getOrThrow(
            retainBattleRuntimeContinuation(concentrating, null),
          ),
        ),
      ).session;
      expect(
        restored.state.combatants.get(rangerId)?.concentration,
      ).toMatchObject({ effectKind: "spellEffect" });
      const ended = endTurn({ state: restored.state, actorId: rangerId });
      if (ended.tag !== "resolved")
        throw new Error("Expected Ranger's turn to end.");
      const skeletonTurn = battleRuntimeSessionForTest({
        state: ended.state,
        context: restored.context,
      });
      const subject = attackSubject(skeletonTurn, preyId, "Shortsword");
      const resolve = (
        fills: Parameters<typeof resolveBattleSubject>[0]["fills"],
      ) => resolveBattleSubject({ state: skeletonTurn.state, subject, fills });
      const target = attackTargetFill(
        requireHole(resolve([]), "targetChoice"),
        preyId,
        rangerId,
        "Shortsword",
      );
      const hit = attackRollFill(requireHole(resolve([target]), "attackRoll"), {
        total: 24,
        naturalD20: 19,
      });
      const damage = ordinaryAttackDamageFills({
        state: skeletonTurn.state,
        subject,
        prefixFills: [target, hit],
        damage: requireHole(resolve([target, hit]), "rolledDice"),
        damageDice: [[2]],
      });
      const outcome = resolve(damage);
      if (expected === "save") {
        expect(requireHole(outcome, "concentrationSavingThrow")).toMatchObject({
          combatantId: rangerId,
          damageAmount: 5,
          dc: 10,
        });
        return;
      }
      if (outcome.tag !== "resolved")
        throw new Error(
          `Expected damage without a Concentration save: ${JSON.stringify(outcome)}`,
        );
      const rangerAfter = outcome.state.combatants.get(rangerId);
      expect(rangerAfter?.hp).toBe(expected === "ended" ? 0 : 5);
      expect(
        rangerAfter?.activeEffects.some(
          (effect) => effect.kind === "spellMarkedDamageRider",
        ),
      ).toBe(expected === "maintained");
      if (expected === "ended") {
        expect(rangerAfter?.concentration).toBeNull();
      } else {
        expect(rangerAfter?.concentration).toEqual(
          restored.state.combatants.get(rangerId)?.concentration,
        );
      }
    },
  );

  test("earned Ranger 12 grants one qualifying feat choice and keeps spellcasting progression", () => {
    const before = ranger("escape_the_horde", 11).sheet.build;
    const classUnitId = Result.getOrThrow(
      classUnitIdFromUnitId({
        unitLibrary,
        classUnitId: unitId("class_ranger"),
      }),
    );
    const featureUnitId = unitId("ranger_ability_score_improvement_l12");
    const selectedFeatUnitId = unitId("feat_ability_score_improvement");
    const levelGain = {
      tag: "classLevelGainWithListPreparedSpellcasting",
      classUnitId,
      hitPointRule: { tag: "fixedHigherLevelGain" },
      preparedSpellcasting: { gainedPreparedSpells: [] },
    } as const;
    expect(
      advanceCharacterBuildClassLevel({
        build: before,
        unitLibrary,
        levelGain,
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: { code: "invalidFeatChoiceGains" },
    });

    const advanced = Result.getOrThrow(
      advanceCharacterBuildClassLevel({
        build: before,
        unitLibrary,
        levelGain: {
          ...levelGain,
          gainedChoices: [
            {
              kind: "feat",
              featureUnitId,
              grantLevel: characterClassLevel(12),
              selectedFeatUnitId,
              abilityScoreIncreaseOptionId: creationChoiceOptionId(
                "ability_score:wis:+2:max20",
              ),
            },
          ],
        },
      }),
    );
    expect(advanced.abilityScores.wis).toBe(before.abilityScores.wis + 2);
    expect(
      advanced.features.filter(
        (feature) =>
          feature.kind === "selectedClassChoice" &&
          feature.selectedFromUnitId === featureUnitId,
      ),
    ).toEqual([
      {
        kind: "selectedClassChoice",
        unitId: selectedFeatUnitId,
        selectedFromUnitId: featureUnitId,
      },
    ]);
    expect(advanced.spellcasting).toEqual(before.spellcasting);
  });

  test("earned Ranger 11 applies Superior Hunter's Prey to damage from its Hunter's Mark", () => {
    const before = ranger("escape_the_horde", 10);
    const nextBuild = ranger("escape_the_horde", 11).sheet.build;
    const classUnitId = Result.getOrThrow(
      classUnitIdFromUnitId({
        unitLibrary,
        classUnitId: unitId("class_ranger"),
      }),
    );
    const levelTenSpells = before.sheet.build.spellcasting?.sources.find(
      (source) => source.sourceUnitId === classUnitId,
    )?.preparedSpells;
    const levelElevenSpells = nextBuild.spellcasting?.sources.find(
      (source) => source.sourceUnitId === classUnitId,
    )?.preparedSpells;
    if (levelTenSpells === undefined || levelElevenSpells === undefined)
      throw new Error("Expected Ranger spell preparation at levels 10 and 11.");
    const levelGain = {
      tag: "classLevelGainWithListPreparedSpellcasting",
      classUnitId,
      hitPointRule: { tag: "fixedHigherLevelGain" },
      preparedSpellcasting: {
        gainedPreparedSpells: levelElevenSpells.filter(
          (id) => !levelTenSpells.includes(id),
        ),
      },
    } as const;
    expect(levelGain.preparedSpellcasting.gainedPreparedSpells).toHaveLength(1);
    const build = Result.getOrThrow(
      advanceCharacterBuildClassLevel({
        build: before.sheet.build,
        unitLibrary,
        levelGain,
      }),
    );
    expect(build.spellcasting?.slotPools.spellcasting?.slots).toEqual([
      { spellLevel: 1, count: 4 },
      { spellLevel: 2, count: 3 },
      { spellLevel: 3, count: 3 },
    ]);
    const featureUnitId = unitId("ranger_superior_hunters_prey");
    expect(
      characterBuildUnitRefs(before.sheet.build, unitLibrary),
    ).not.toContainEqual({ unitId: featureUnitId });
    expect(characterBuildUnitRefs(build, unitLibrary)).toContainEqual({
      unitId: featureUnitId,
    });

    const advanced = characterSheet({
      characterIdText: before.sheet.characterId,
      combatantId: rangerId,
      build,
      initiative: before.initiative,
    });
    const secondaryId = combatantId("secondary:superior-hunters-prey");
    const skeleton = srdStatBlock(statBlockId("stat_block_skeleton"));
    const session = battleSessionFromSheets({
      battleIdText: "battle:superior-hunters-prey",
      characters: [advanced],
      monsters: [
        monsterBattleInput(preyId, 10, skeleton),
        monsterBattleInput(secondaryId, 5, skeleton),
      ],
    });
    const ownership = session.context.characters
      .get(rangerId)
      ?.unitProcedureOwnership.find(({ unitId }) => unitId === featureUnitId);
    if (ownership === undefined)
      throw new Error("Expected the earned feature to own a battle procedure.");

    const marked = castFavoredEnemyMark(session);
    const action = discoverBattleActs(marked).find(
      ({ subject, presentation }) =>
        subject.tag === "action" &&
        subject.action === "attack" &&
        subject.actorId === rangerId &&
        !("weaponDelivery" in subject) &&
        presentation.kind === "attack" &&
        presentation.name === "Longsword",
    );
    if (action === undefined)
      throw new Error("Expected a legal Longsword Attack action.");
    const { subject } = action;
    const resolve = (
      fills: Parameters<typeof resolveBattleSubject>[0]["fills"],
    ) => resolveBattleSubject({ state: marked.state, subject, fills });
    const target = attackTargetFill(
      requireHole(resolve([]), "targetChoice"),
      rangerId,
      preyId,
      "Longsword",
    );
    const hit = attackRollFill(requireHole(resolve([target]), "attackRoll"), {
      total: 25,
      naturalD20: 15,
    });
    const hitDamage = attackDamageUsesDecided({
      state: marked.state,
      subject,
      prefixFills: [target, hit],
    });
    const primary = ordinaryAttackDamageFills({
      state: marked.state,
      subject,
      prefixFills: hitDamage.fills,
      damage: hitDamage.damage,
      damageDice: [[1], [1]],
    });
    const decision = unitFeatureDecisionFill(
      requireHole(resolve(primary), "unitFeatureDecision"),
      "use",
    );
    const targetHole = requireHole(
      resolve([...primary, decision]),
      "targetChoice",
    );
    const secondary = {
      kind: "targetChoice",
      holeId: targetHole.holeId,
      value: secondaryId,
      spatialFacts: [
        {
          kind: "visibleSecondaryDamageTarget",
          observerId: rangerId,
          originalTargetId: preyId,
          targetId: secondaryId,
          sourceProcedureRef: ownership.procedureRef,
          distanceFromOriginalTargetFeet: movementFeet(30),
        },
      ],
    } as const;
    const secondaryDamage = requireHole(
      resolve([...primary, decision, secondary]),
      "rolledDice",
    );
    const settled = resolveBattleRuntimeSubject({
      session: marked,
      subject,
      fills: [
        ...primary,
        decision,
        secondary,
        damageRollFillWithGroups(secondaryDamage, [[4]]),
      ],
    });
    if (settled.tag !== "resolved")
      throw new Error(`Expected resolved secondary damage: ${settled.tag}`);
    const secondaryBefore = marked.state.combatants.get(secondaryId)?.hp;
    if (secondaryBefore === undefined)
      throw new Error("Expected the secondary skeleton in battle.");
    expect(settled.session.state.combatants.get(secondaryId)?.hp).toBe(
      secondaryBefore - 4,
    );
    expect(
      settled.session.state.currentTurnResources
        .markedDamageSecondaryTargetUses,
    ).toEqual([ownership.procedureRef]);
  });

  test("settlement rejects a Favored Enemy pool without a finite remaining use count", () => {
    const fixture = ranger("escape_the_horde", 5);
    const battleSession = battleSessionFromSheets({
      battleIdText: "battle:hunter-free-cast-without-remaining-uses",
      characters: [fixture],
      monsters: [
        monsterBattleInput(
          preyId,
          10,
          srdStatBlock(statBlockId("stat_block_skeleton")),
        ),
      ],
    });
    const handoff = {
      sheet: fixture.sheet,
      combatantId: rangerId,
      unitLibrary,
    };
    const settled = Result.getOrThrow(
      settleCharacterSheetFromBattle({ ...handoff, battleSession }),
    );
    expect(settled.resourceExpenditures).toEqual(
      fixture.sheet.resourceExpenditures,
    );

    const combatant = battleSession.state.combatants.get(rangerId);
    const ownership = battleSession.context.characters
      .get(rangerId)
      ?.resourceOwnership.find(
        ({ unit }) => unit.id === favoredEnemyMark.sourceUnitId,
      );
    if (combatant?.origin.kind !== "character" || ownership === undefined)
      throw new Error("Expected the Ranger and its owned Favored Enemy pool.");
    const resources = combatant.origin.resources.map(
      (resource): CharacterBattleResourceState =>
        resource.resourcePoolRef === ownership.resourcePoolRef
          ? {
              resourcePoolRef: resource.resourcePoolRef,
              resource: { kind: "use_count", cap: { kind: "unlimited" } },
              usedThisTurn: false,
            }
          : resource,
    );
    const invalidBattleSession = battleRuntimeSessionForTest({
      state: {
        ...battleSession.state,
        combatants: new Map(battleSession.state.combatants).set(rangerId, {
          ...combatant,
          origin: { ...combatant.origin, resources },
        }),
      },
      context: battleSession.context,
    });

    expect(
      settleCharacterSheetFromBattle({
        ...handoff,
        battleSession: invalidBattleSession,
      }),
    ).toEqual(
      Result.fail({
        tag: "characterSheetBattleHandoffIssue",
        message:
          "Class feature free casts require a finite battle resource during battle handoff.",
        handoffReason: "validation",
        check: "spellAccessFreeCastCapShapeInvalid",
      }),
    );
  });

  test("legal catalog creation retains one defense and grants marked creature knowledge", () => {
    const fixture = ranger("escape_the_horde", 7, 2);
    const observerId = combatantId("observer:hunter-sdk");
    const storedSheet = Result.getOrThrow(
      parseCharacterSheet(
        JSON.parse(
          JSON.stringify(
            Result.getOrThrow(
              retainCharacterSheet({ sheet: fixture.sheet, unitLibrary }),
            ),
          ),
        ),
        unitLibrary,
      ),
    );
    expect(storedSheet.build).toEqual(fixture.sheet.build);
    const refs = characterBuildUnitRefs(fixture.sheet.build, unitLibrary);
    expect(refs).toContainEqual({
      unitId: unitId("ranger_defensive_tactics"),
      selectedOption: {
        kind: "attackRollDefense",
        selection: "opportunityAttackDisadvantage",
      },
    });
    const session = battleSessionFromSheets({
      battleIdText: "battle:hunter-sdk",
      characters: [
        fixture,
        characterSheet({
          characterIdText: "character:observer-hunter-sdk",
          combatantId: observerId,
          build: storedSheet.build,
          initiative: 15,
        }),
      ],
      monsters: [
        monsterBattleInput(
          preyId,
          10,
          srdStatBlock(statBlockId("stat_block_skeleton")),
        ),
      ],
    });
    expect(
      discloseMarkedCreatureDefenses({
        session,
        actorId: rangerId,
        targetId: preyId,
      }),
    ).toEqual({ kind: "ineligible", reason: "targetNotMarked" });
    const marked = castFavoredEnemyMark(session);
    expect(
      discloseMarkedCreatureDefenses({
        session: marked,
        actorId: observerId,
        targetId: preyId,
      }),
    ).toEqual({ kind: "ineligible", reason: "targetNotMarked" });
    expect(
      discloseMarkedCreatureDefenses({
        session: marked,
        actorId: rangerId,
        targetId: preyId,
      }),
    ).toMatchObject({
      kind: "disclosed",
      defenses: {
        vulnerabilities: ["bludgeoning"],
        immunities: {
          damageTypes: ["poison"],
          conditions: ["exhaustion", "poisoned"],
        },
      },
    });

    const ended = endFavoredEnemyMark(marked);
    expect(
      discloseMarkedCreatureDefenses({
        session: ended,
        actorId: rangerId,
        targetId: preyId,
      }),
    ).toEqual({ kind: "ineligible", reason: "targetNotMarked" });

    const settled = Result.getOrThrow(
      settleCharacterSheetFromBattle({
        sheet: storedSheet,
        battleSession: ended,
        combatantId: rangerId,
        unitLibrary,
      }),
    );
    expect(settled.resourceExpenditures).toContainEqual({
      ...favoredEnemyMark,
      expended: 3,
    });
    expect(settled.spellSlotExpenditures).toEqual(
      storedSheet.spellSlotExpenditures,
    );

    const nextBattle = battleSessionFromSheets({
      battleIdText: "battle:hunter-sdk-after-settlement",
      characters: [{ ...fixture, sheet: settled }],
      monsters: [
        monsterBattleInput(
          preyId,
          10,
          srdStatBlock(statBlockId("stat_block_skeleton")),
        ),
      ],
    });
    const invocations = discoverBattleActs(nextBattle).flatMap((act) => {
      const invocation = battleActSpellPresentation(act)?.invocation;
      return invocation?.spellId === favoredEnemyMarkSpellId
        ? [invocation.tag]
        : [];
    });
    expect(invocations).toContain("spellSlot");
    expect(invocations).not.toContain("spellAccessFreeCast");

    const longStart = Result.getOrThrow(
      startLongRest({ sheet: settled, timing: { tag: "noPriorLongRest" } }),
    );
    const completion = Result.getOrThrow(
      finishLongRest({
        rest: longStart,
        restedTicks: CHARACTER_SHEET_LONG_REST_BASE_TICKS,
      }),
    );
    const rested = Result.getOrThrow(
      completeLongRest({ completion, unitLibrary }),
    );
    expect(
      Result.getOrThrow(characterSheetResources(rested, unitLibrary)),
    ).toContainEqual(
      expect.objectContaining({ ...favoredEnemyMark, count: 3, expended: 0 }),
    );
  });
  test("a legal Fighter attack triggers disadvantage on its next attack against the same Ranger this turn", () => {
    const fighterId = combatantId("fighter:hunter-sdk");
    const session = battleSessionFromSheets({
      battleIdText: "battle:hunter-repeat-attacker-sdk",
      characters: [
        characterSheet({
          characterIdText: "character:hunter-sdk-attacker",
          combatantId: fighterId,
          build: levelFiveLegalFighterBuild(),
          initiative: 30,
        }),
        ranger("multiattack_defense"),
      ],
      monsters: [],
    });
    const subject = attackSubject(session, fighterId, "Longsword");
    const targetHole = requireHole(
      resolveBattleSubject({ state: session.state, subject, fills: [] }),
      "targetChoice",
    );
    const target = attackTargetFill(
      targetHole,
      fighterId,
      rangerId,
      "Longsword",
    );
    const rollHole = requireHole(
      resolveBattleSubject({ state: session.state, subject, fills: [target] }),
      "attackRoll",
    );
    expect(rollHole.rollMode).not.toBe("disadvantage");
    const roll = attackRollFill(rollHole, { total: 25, naturalD20: 15 });
    const hitDamage = attackDamageUsesDecided({
      state: session.state,
      subject,
      prefixFills: [target, roll],
    });
    const fills = ordinaryAttackDamageFills({
      state: session.state,
      subject,
      prefixFills: hitDamage.fills,
      damage: hitDamage.damage,
      damageDice: [[1]],
    });
    const first = resolveBattleRuntimeSubject({ session, subject, fills });
    if (first.tag !== "resolved")
      throw new Error(
        `Expected completed first attack: ${JSON.stringify(first)}`,
      );
    const nextSubject = attackSubject(first.session, fighterId, "Longsword");
    const nextTargetHole = requireHole(
      resolveBattleSubject({
        state: first.session.state,
        subject: nextSubject,
        fills: [],
      }),
      "targetChoice",
    );
    const nextTarget = attackTargetFill(
      nextTargetHole,
      fighterId,
      rangerId,
      "Longsword",
    );
    const nextRollHole = requireHole(
      resolveBattleSubject({
        state: first.session.state,
        subject: nextSubject,
        fills: [nextTarget],
      }),
      "attackRoll",
    );
    expect(nextRollHole.rollMode).toBe("disadvantage");
    expect(
      resolveBattleSubject({
        state: first.session.state,
        subject: nextSubject,
        fills: [
          nextTarget,
          attackRollFill(nextRollHole, {
            total: 25,
            naturalD20: 15,
            rollMode: "normal",
          }),
        ],
      }).tag,
    ).toBe("invalid");
    const ended = endTurn({ state: first.session.state, actorId: fighterId });
    if (ended.tag !== "resolved") throw new Error("Expected turn end.");
    expect(
      ended.state.currentTurnResources.attackRollDefensesTriggeredThisTurn,
    ).toEqual([]);
  });
  test("completed Short and Long Rests replace one retained option and reject an unowned source", () => {
    const fixture = ranger();
    const shortStart = Result.getOrThrow(
      startShortRest({ sheet: fixture.sheet }),
    );
    const shortCompletion = Result.getOrThrow(
      finishShortRest({
        rest: shortStart,
        restedTicks: CHARACTER_SHEET_SHORT_REST_TICKS,
      }),
    );
    const changed = Result.getOrThrow(
      completeShortRest({
        completion: shortCompletion,
        unitLibrary,
        attackRollDefenseReplacement: {
          featureUnitId: unitId("ranger_defensive_tactics"),
          selectedOption: {
            kind: "attackRollDefense",
            selection: "repeatAttackerAfterHitDisadvantage",
          },
        },
      }),
    );
    expect(characterBuildUnitRefs(changed.build, unitLibrary)).toContainEqual({
      unitId: unitId("ranger_defensive_tactics"),
      selectedOption: {
        kind: "attackRollDefense",
        selection: "repeatAttackerAfterHitDisadvantage",
      },
    });
    expect(
      Result.isFailure(
        completeShortRest({
          completion: shortCompletion,
          unitLibrary,
          attackRollDefenseReplacement: {
            featureUnitId: unitId("ranger_hunters_lore"),
            selectedOption: {
              kind: "attackRollDefense",
              selection: "repeatAttackerAfterHitDisadvantage",
            },
          },
        }),
      ),
    ).toBe(true);
    const longStart = Result.getOrThrow(
      startLongRest({ sheet: changed, timing: { tag: "noPriorLongRest" } }),
    );
    const longCompletion = Result.getOrThrow(
      finishLongRest({
        rest: longStart,
        restedTicks: CHARACTER_SHEET_LONG_REST_BASE_TICKS,
      }),
    );
    const restored = Result.getOrThrow(
      completeLongRest({
        completion: longCompletion,
        unitLibrary,
        attackRollDefenseReplacement: {
          featureUnitId: unitId("ranger_defensive_tactics"),
          selectedOption: {
            kind: "attackRollDefense",
            selection: "opportunityAttackDisadvantage",
          },
        },
      }),
    );
    expect(characterBuildUnitRefs(restored.build, unitLibrary)).toContainEqual({
      unitId: unitId("ranger_defensive_tactics"),
      selectedOption: {
        kind: "attackRollDefense",
        selection: "opportunityAttackDisadvantage",
      },
    });
  });
});
