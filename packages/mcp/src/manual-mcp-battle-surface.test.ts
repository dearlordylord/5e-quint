import { asSent } from "./shown-question.test-support.ts";
import { classLevel } from "@dnd/shared/types";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.weapon-mastery-graze
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.WEAPON_MASTERY_GRAZE
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { battleRuntimeSessionForTest } from "@dnd/battle-runtime/test-support";
import { damageSourceFactsAsAsked } from "../../battle-runtime/src/damage-source-facts.test-support.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  characterBattleFeatureInitForTest,
  characterSeed,
  movementFill,
  startBattleSessionRight,
} from "../../battle-runtime/src/battle-runtime.test-support.ts";
import {
  attackSubject,
  monster,
} from "../../battle-runtime/src/stat-block-attack-rider.test-support.ts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { statBlockId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";
import { Result, Schema } from "effect";

import {
  BARDIC_INSPIRATION_GRANT_SUPPORT_PROFILE,
  MARTIAL_ARTS_ATTACK_PROJECTION_SUPPORT_PROFILE,
  PACT_OF_THE_CHAIN_FIND_FAMILIAR_INVOCATION_MODE,
  battleAmmunitionStock,
  battleAdmittedSpellPresentations,
  battleId,
  battleObjectId,
  bindCharacterWeaponAttackExecutionWeapon,
  characterId,
  combatantId,
  initiativeScore,
  startBattle,
  battleInitializationIssueMessage,
  type AuthoredStatBlockBattleInitInput,
  type BattleCreatureInit,
  type BattleHole,
  type BattleRuntimeSession,
  type BattleUnitRef,
  type CharacterBattleCombatantInit,
  type CharacterBattleClassLevelInits,
  type CharacterWeaponAttackActionOption,
} from "@dnd/battle-runtime";
import { admitWeaponDefinition } from "@dnd/battle-runtime/weapon-definition-admission";
import { battleUnitRefWithSupportProfiles } from "../../battle-runtime/src/unit-feature-support.ts";
import {
  Hp,
  abilityModifier,
  attackBonus,
  movementFeet,
  proficiencyBonus,
  resourceCount,
  spellSlotLevel,
} from "@dnd/shared/types";
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import {
  abilityModifier as armorAbilityModifier,
  defaultArmorClassState,
  loadoutHandUses,
} from "@dnd/shared-algebras/armor-class-algebra";
import { createMcpPlaySessionRoot, handleToolCall } from "./server.ts";
import { battleToolWireArgs } from "../test-support/battle-tool-wire-args.ts";
import {
  BattleResolutionOutputSchema,
  BattleSessionOutputSchema,
} from "./battle-tool-output.ts";

import { decodeDiceSeed } from "./dice-sampling-service.ts";
import {
  decodePlaySessionContinuation,
  encodePlaySessionContinuation,
  parseContinuationGraph,
} from "./play-session-continuation-codec.ts";
import { retainPlaySessionContinuation } from "./play-session-continuation.ts";
import { characterIdFromDraftId } from "./session-store.ts";

const fighterId = combatantId("fighter");
const goblinId = combatantId("goblin");
const allyId = combatantId("ally");

describe("manual MCP battle surface coverage", () => {
  test("rejects a weapon attack without its authored presentation source", () => {
    const root = createMcpPlaySessionRoot();
    const result = startBattle({
      battleId: battleId("battle-missing-weapon-presentation"),
      combatants: [
        character(root, {
          combatantId: fighterId,
          initiative: 20,
          omitWeaponPresentationSources: true,
        }),
        statBlock(root, { combatantId: goblinId, initiative: 10 }),
      ],
    });

    expect(Result.isFailure(result)).toBe(true);
    if (Result.isSuccess(result)) return;
    expect(battleInitializationIssueMessage(result.failure)).toBe(
      "Character fighter weapon weapon_longsword has missing authored presentation source.",
    );
  });

  test("uses Bardic Inspiration grant through MCP battle tools", () => {
    const root = createMcpPlaySessionRoot();
    root.sessionStore.storeActiveBattle(
      startBattleRight(root, [
        character(root, {
          combatantId: fighterId,
          displayName: "Bard",
          initiative: 20,
          classLevels: [{ className: "bard", level: 1 }],
          attack: null,
          resources: [
            {
              unit: root.unitLibrary.requireUnit("bard_bardic_inspiration"),
              capAbilityModifier: abilityModifier(3),
            },
          ],
          characterUnitRefs: [
            {
              unit: root.unitLibrary.requireUnit("bard_bardic_inspiration"),
              supportProfiles: [BARDIC_INSPIRATION_GRANT_SUPPORT_PROFILE],
            },
          ],
        }),
        statBlock(root, { combatantId: goblinId, initiative: 10 }),
      ]),
    );

    const act = requireUnitAct(root, "bard_bardic_inspiration");
    const target = requireHole(act.initialHoles, "targetChoice");
    const afterGrant = call(root, "fill_battle_hole", {
      subject: act.subject,
      fill: asSent(root, {
        kind: "targetChoice",
        holeId: target.holeId,
        value: "goblin",
        spatialFacts: [
          {
            kind: "bardicInspirationTargetWithinRange",
            bardId: "fighter",
            targetId: "goblin",
            sourceProcedureRef: act.subject.procedureRef,
            rangeFeet: 60,
          },
        ],
      }),
    });

    expect(afterGrant).toMatchObject({
      result: { tag: "resolved" },
      envelope: {
        checkpoint: { turn: { bonusActionQuotaAvailable: false } },
      },
    });
    expect(afterGrant.envelope.checkpoint.combatants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          combatantId: "fighter",
          origin: expect.objectContaining({
            kind: "character",
            resources: expect.arrayContaining([
              expect.objectContaining({
                resourcePoolRef: resourcePoolRefForUnit(
                  root,
                  fighterId,
                  "bard_bardic_inspiration",
                ),
                usesRemaining: 2,
              }),
            ]),
          }),
        }),
      ]),
    );
    expect(
      root.sessionStore.battleSession?.state.combatants
        .get(goblinId)
        ?.activeEffects.some(
          (effect) => effect.kind === "bardicInspirationDie",
        ),
    ).toBe(true);
  });

  test("uses Innate Sorcery activation and projected spell attack Advantage through MCP battle tools", () => {
    const root = createMcpPlaySessionRoot();
    root.sessionStore.storeActiveBattle(
      startBattleRight(root, [
        character(root, {
          combatantId: fighterId,
          displayName: "Sorcerer",
          initiative: 20,
          classLevels: [{ className: "sorcerer", level: 1 }],
          attack: null,
          resources: [
            { unit: root.unitLibrary.requireUnit("sorcerer_innate_sorcery") },
          ],
          characterUnitRefs: [
            {
              unit: root.unitLibrary.requireUnit("sorcerer_innate_sorcery"),
              supportProfiles: [],
            },
          ],
          spellcasting: spellcasting(root, {
            sourceClassName: "sorcerer",
            abilityModifier: 3,
            cantrips: ["sorcerous_burst"],
          }),
        }),
        statBlock(root, { combatantId: goblinId, initiative: 10 }),
      ]),
    );

    const innate = requireUnitAct(root, "sorcerer_innate_sorcery");
    const afterInnate = call(root, "resolve_battle_act", {
      subject: innate.subject,
    });
    expect(afterInnate).toMatchObject({
      result: { tag: "resolved" },
      envelope: {
        checkpoint: { turn: { bonusActionQuotaAvailable: false } },
      },
    });

    const burst = requireSpellAct(root, "sorcerous_burst");
    const damageType = requireHole(burst.initialHoles, "damageTypeChoice");
    const target = requireHole(burst.initialHoles, "targetChoice");
    call(root, "fill_battle_hole", {
      subject: burst.subject,
      fill: asSent(root, {
        kind: "damageTypeChoice",
        holeId: damageType.holeId,
        value: "fire",
      }),
    });
    const afterTarget = call(root, "fill_battle_hole", {
      subject: burst.subject,
      fill: asSent(
        root,
        spellTargetFill(
          target.holeId,
          "fighter",
          "goblin",
          burst.subject.procedureRef,
          30,
        ),
      ),
    });

    expect(afterTarget).toMatchObject({
      result: { tag: "needsHoles" },
      envelope: {
        frontier: {
          kind: "holes",
          holes: [
            expect.objectContaining({
              kind: "attackRoll",
              rollMode: "advantage",
            }),
          ],
        },
      },
    });
  });

  test("uses Monk Martial Arts bonus Unarmed Strike through MCP battle tools", () => {
    const root = createMcpPlaySessionRoot();
    root.sessionStore.storeActiveBattle(
      startBattleRight(root, [
        character(root, {
          combatantId: fighterId,
          displayName: "Monk",
          initiative: 20,
          classLevels: [{ className: "monk", level: 1 }],
          attack: weaponAttack(root, "weapon_club", "dex", 3),
          selectedLoadout: {
            weapon: {
              itemId: battleObjectId("main:weapon_club"),
              unitId: authoredUnitId("weapon_club"),
              grip: "one_handed",
            },
          },
          unitFeatures: [
            characterBattleFeatureInitForTest(
              root.unitLibrary.requireUnit("monk_martial_arts"),
              [{ className: "monk", level: classLevel(1) }],
            ),
          ],
          characterUnitRefs: [
            {
              unit: root.unitLibrary.requireUnit("monk_martial_arts"),
              supportProfiles: [MARTIAL_ARTS_ATTACK_PROJECTION_SUPPORT_PROFILE],
            },
          ],
        }),
        statBlock(root, { combatantId: goblinId, initiative: 10 }),
      ]),
    );

    const act = requireMechanicalAct(
      root,
      "bonusAction",
      "martialArtsUnarmedStrike",
    );
    const afterTarget = call(root, "fill_battle_hole", {
      subject: act.subject,
      fill: asSent(
        root,
        attackTargetFill(
          "battle:attack:target",
          "fighter",
          "goblin",
          act.subject,
        ),
      ),
    });
    const attackRoll = requireHole(
      requireBattleHoles(afterTarget).holes,
      "attackRoll",
    );
    const afterRoll = call(root, "fill_battle_hole", {
      subject: act.subject,
      fill: asSent(
        root,
        attackRollFill(attackRoll.holeId, 18, 12, attackRoll.rollMode),
      ),
    });
    const damage = requireHole(
      requireBattleHoles(afterRoll).holes,
      "rolledDice",
    );
    const afterDamage = call(root, "fill_battle_hole", {
      subject: act.subject,
      fill: asSent(root, rolledDiceFill(damage.holeId, [[4]])),
    });

    expect(afterDamage).toMatchObject({
      result: { tag: "resolved" },
      envelope: {
        checkpoint: {
          combatants: [
            expect.objectContaining({ combatantId: "fighter" }),
            expect.objectContaining({ combatantId: "goblin", hp: 3 }),
          ],
          turn: { bonusActionQuotaAvailable: false },
        },
      },
    });
  });

  test("uses Weapon Mastery Sap and Topple holes through MCP battle tools", () => {
    const sapRoot = createMcpPlaySessionRoot();
    sapRoot.sessionStore.storeActiveBattle(
      startBattleRight(sapRoot, [
        character(sapRoot, {
          combatantId: fighterId,
          initiative: 20,
          characterUnitRefs: [admittedMasteryUnitRef(sapRoot, "mastery_sap")],
          weaponMasteries: [
            { weaponUnitId: authoredUnitId("weapon_longsword") },
          ],
        }),
        statBlock(sapRoot, { combatantId: goblinId, initiative: 10 }),
      ]),
    );
    resolveAttack(sapRoot, "Longsword", "goblin", 18, 12, [[5]]);
    call(sapRoot, "end_turn", { actorId: "fighter" });
    const goblinAttack = requireAct(
      sapRoot,
      "Attack",
      "Scimitar",
      "Take the Attack action with Scimitar (roll damage, roll damage).",
    );
    const afterGoblinTarget = call(sapRoot, "fill_battle_hole", {
      subject: goblinAttack.subject,
      fill: asSent(
        sapRoot,
        attackTargetFill(
          "battle:attack:target",
          "goblin",
          "fighter",
          goblinAttack.subject,
        ),
      ),
    });
    expect(afterGoblinTarget).toMatchObject({
      result: { tag: "needsHoles" },
      envelope: {
        frontier: {
          kind: "holes",
          holes: [
            expect.objectContaining({
              kind: "attackRoll",
              rollMode: "disadvantage",
            }),
          ],
        },
      },
    });

    const toppleRoot = createMcpPlaySessionRoot();
    toppleRoot.sessionStore.storeActiveBattle(
      startBattleRight(toppleRoot, [
        character(toppleRoot, {
          combatantId: fighterId,
          initiative: 20,
          attack: weaponAttack(toppleRoot, "weapon_quarterstaff", "str", 3),
          selectedLoadout: {
            weapon: {
              itemId: battleObjectId("main:weapon_quarterstaff"),
              unitId: authoredUnitId("weapon_quarterstaff"),
              grip: "one_handed",
            },
          },
          characterUnitRefs: [
            admittedMasteryUnitRef(toppleRoot, "mastery_topple"),
          ],
          weaponMasteries: [
            { weaponUnitId: authoredUnitId("weapon_quarterstaff") },
          ],
        }),
        statBlock(toppleRoot, { combatantId: goblinId, initiative: 10 }),
      ]),
    );
    const afterToppleRoll = resolveAttackThroughRoll(
      toppleRoot,
      "Quarterstaff",
      "goblin",
      18,
      12,
    );
    // Topple and the attack's damage happen at the same time: the fighter
    // orders them, here Topple first.
    const toppleOrder = requireHole(
      requireBattleHoles(afterToppleRoll).holes,
      "simultaneousEffectOrder",
    );
    expect(toppleOrder.effects).toMatchObject([
      { kind: "triggeredUse", label: "Use Topple" },
      { kind: "attackDamage" },
    ]);
    const afterToppleOrder = call(toppleRoot, "fill_battle_hole", {
      subject: requireBattleHoles(afterToppleRoll).replaySubject,
      fill: asSent(toppleRoot, {
        kind: "simultaneousEffectOrder",
        holeId: toppleOrder.holeId,
        value: {
          effects: toppleOrder.effects.map((effect) =>
            effect.kind === "triggeredUse"
              ? { kind: "triggeredUse" as const, useRef: effect.useRef }
              : { kind: "attackDamage" as const },
          ),
        },
      }),
    });
    const toppleDecision = requireHole(
      requireBattleHoles(afterToppleOrder).holes,
      "triggeredUseDecision",
    );
    expect(toppleDecision).toMatchObject({
      label: "Use Topple",
      choices: ["use", "decline"],
    });
    const afterToppleDecision = call(toppleRoot, "fill_battle_hole", {
      subject: requireBattleHoles(afterToppleOrder).replaySubject,
      fill: asSent(toppleRoot, {
        kind: "triggeredUseDecision",
        holeId: toppleDecision.holeId,
        value: "use",
      }),
    });
    expect(afterToppleDecision).toMatchObject({
      result: { tag: "needsHoles" },
      envelope: {
        frontier: {
          kind: "holes",
          holes: [expect.objectContaining({ kind: "savingThrowOutcome" })],
        },
      },
    });
  });

  test("uses Weapon Mastery Cleave decision through MCP battle tools", () => {
    const root = createMcpPlaySessionRoot();
    root.sessionStore.storeActiveBattle(
      startBattleRight(root, [
        character(root, {
          combatantId: fighterId,
          initiative: 20,
          attack: weaponAttack(root, "weapon_greataxe", "str", 3),
          selectedLoadout: {
            weapon: {
              itemId: battleObjectId("main:weapon_greataxe"),
              unitId: authoredUnitId("weapon_greataxe"),
              grip: "two_handed",
            },
          },
          characterUnitRefs: [admittedMasteryUnitRef(root, "mastery_cleave")],
          weaponMasteries: [
            { weaponUnitId: authoredUnitId("weapon_greataxe") },
          ],
        }),
        statBlock(root, { combatantId: goblinId, initiative: 10 }),
        statBlock(root, {
          combatantId: allyId,
          displayName: "Second Goblin",
          initiative: 9,
        }),
      ]),
    );

    const afterDamage = resolveAttack(root, "Greataxe", "goblin", 18, 12, [
      [6],
    ]);
    const cleaveDecision = requireHole(
      requireBattleHoles(afterDamage).holes,
      "unitFeatureDecision",
    );
    const afterCleaveDecision = call(root, "fill_battle_hole", {
      subject: requireBattleHoles(afterDamage).replaySubject,
      fill: asSent(root, {
        kind: "unitFeatureDecision",
        holeId: cleaveDecision.holeId,
        value: "use",
      }),
    });
    if (afterCleaveDecision.result.tag === "invalid") {
      throw new Error(JSON.stringify(afterCleaveDecision.result));
    }
    expect(afterCleaveDecision.result).toMatchObject({ tag: "needsHoles" });
    const secondTarget = requireHole(
      requireBattleHoles(afterCleaveDecision).holes,
      "targetChoice",
    );
    const afterSecondTarget = call(root, "fill_battle_hole", {
      subject: requireBattleHoles(afterDamage).replaySubject,
      fill: asSent(
        root,
        attackTargetFill(
          secondTarget.holeId,
          "fighter",
          "ally",
          requireProcedureSubject(
            requireBattleHoles(afterDamage).replaySubject,
          ),
          { firstTargetId: "goblin" },
        ),
      ),
    });
    expect(afterSecondTarget).toMatchObject({
      result: { tag: "needsHoles" },
      envelope: {
        frontier: {
          kind: "holes",
          holes: [
            expect.objectContaining({
              kind: "attackRoll",
              label: "Cleave attack roll",
            }),
          ],
        },
      },
    });
  });

  test("uses Weapon Mastery Graze decision through MCP battle tools", () => {
    const root = createMcpPlaySessionRoot();
    const grazeWeapon = syntheticGrazeWeaponUnit(root);
    root.sessionStore.storeActiveBattle(
      startBattleRight(root, [
        grazeCharacter(root, grazeWeapon, { initiative: 20 }),
        statBlock(root, { combatantId: goblinId, initiative: 10 }),
      ]),
    );

    const afterMiss = resolveAttackThroughRoll(
      root,
      SYNTHETIC_GRAZE_WEAPON_NAME,
      "goblin",
      10,
      8,
    );
    const grazeDecision = requireHole(
      requireBattleHoles(afterMiss).holes,
      "triggeredUseDecision",
    );
    expect(grazeDecision).toMatchObject({
      label: "Use Graze",
      choices: ["use", "decline"],
    });
    const afterGrazeDecision = call(root, "fill_battle_hole", {
      subject: requireBattleHoles(afterMiss).replaySubject,
      fill: asSent(root, {
        kind: "triggeredUseDecision",
        holeId: grazeDecision.holeId,
        value: "use",
      }),
    });
    if (afterGrazeDecision.result.tag === "invalid") {
      throw new Error(JSON.stringify(afterGrazeDecision.result));
    }

    expect(afterGrazeDecision).toMatchObject({
      result: { tag: "resolved" },
      envelope: {
        checkpoint: {
          combatants: [
            expect.objectContaining({ combatantId: "fighter" }),
            expect.objectContaining({ combatantId: "goblin", hp: 7 }),
          ],
        },
      },
    });
  });

  test("resolves Opportunity Attack Graze and resumes movement through MCP", () => {
    const root = createMcpPlaySessionRoot();
    const grazeWeapon = syntheticGrazeWeaponUnit(root);
    root.sessionStore.storeActiveBattle(
      startBattleRight(root, [
        grazeCharacter(root, grazeWeapon, { initiative: 20 }),
        statBlock(root, { combatantId: goblinId, initiative: 10 }),
      ]),
    );
    const attack = requireAct(root, "Attack", SYNTHETIC_GRAZE_WEAPON_NAME);
    const subject = attack.subject;
    if (
      !("attackAbility" in subject) ||
      subject.attackAbility === undefined ||
      !("attackDamageType" in subject) ||
      subject.attackDamageType === undefined
    ) {
      throw new Error("Expected the discovered character weapon selection.");
    }
    const selection = {
      procedureRef: subject.procedureRef,
      attackAbility: subject.attackAbility,
      attackDamageType: subject.attackDamageType,
    };
    expect(call(root, "end_turn", { actorId: "fighter" }).result.tag).toBe(
      "resolved",
    );
    const move = requireBattleActFrontier(
      call(root, "discover_battle_acts", {}),
    ).acts.find(
      ({ subject }) =>
        subject.tag === "runtimeCommand" && subject.command === "move",
    );
    if (move === undefined) throw new Error("Expected the goblin's Move act.");
    const movement = requireHole(move.initialHoles, "movement");
    const walking = movement.speedKinds.find(({ kind }) => kind === "walk");
    if (walking === undefined || walking.movementBudgetFeet < 5) {
      throw new Error(
        "Expected at least 5 feet of available walking movement.",
      );
    }
    const interrupted = call(root, "fill_battle_hole", {
      subject: move.subject,
      fill: asSent(root, {
        kind: "movement",
        holeId: movement.holeId,
        value: {
          speedKind: walking.kind,
          path: [
            {
              distanceFeet: 5,
              activity: "ordinary",
              difficultTerrain: "none",
              movesCloserThroughDirectionalArea: false,
              draggedGrappledTargetIds: [],
            },
          ],
          provokedOpportunityAttacks: [
            { reactorId: "fighter", distanceFeet: 5, ...selection },
          ],
        },
      }),
    });
    const frontier = requireBattleInterruptFrontier(interrupted);
    const opportunity = frontier.choices.find(
      ({ choice }) =>
        choice.kind === "nestedProcedure" &&
        choice.subject.command === "opportunityAttack",
    )?.choice;
    if (
      opportunity?.kind !== "nestedProcedure" ||
      opportunity.subject.command !== "opportunityAttack"
    ) {
      throw new Error("Expected the surfaced Opportunity Attack choice.");
    }
    const startedAttack = call(root, "fill_battle_hole", {
      subject: move.subject,
      fill: asSent(root, {
        kind: "interruptDecision",
        holeId: frontier.decisionHole.holeId,
        value: {
          kind: "resolve",
          responderId: "fighter",
          choice: {
            kind: "opportunityAttack",
            selection,
            fills: [],
          },
        },
      }),
    });
    const roll = requireHole(
      requireBattleHoles(startedAttack).holes,
      "attackRoll",
    );
    const missed = call(root, "fill_battle_hole", {
      subject: requireBattleHoles(startedAttack).replaySubject,
      fill: asSent(root, attackRollFill(roll.holeId, 10, 8, roll.rollMode)),
    });
    const graze = requireHole(
      requireBattleHoles(missed).holes,
      "triggeredUseDecision",
    );
    expect(graze).toMatchObject({
      label: "Use Graze",
      choices: ["use", "decline"],
    });
    const resolved = call(root, "fill_battle_hole", {
      subject: requireBattleHoles(missed).replaySubject,
      fill: asSent(root, {
        kind: "triggeredUseDecision",
        holeId: graze.holeId,
        value: "use",
      }),
    });
    expect(resolved.result.tag).toBe("resolved");
    expect(resolved.envelope.checkpoint.combatants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          combatantId: "fighter",
          reactionAvailable: false,
        }),
        expect.objectContaining({
          combatantId: "goblin",
          hp: 7,
          movement: expect.objectContaining({ spentFeet: 5 }),
        }),
      ]),
    );
  });

  test("an Opportunity Attack counts a straight move stated with its choice, and its hit stops the walk", () => {
    const root = createMcpPlaySessionRoot();
    const session = startBattleSessionRight({
      battleId: battleId("synthetic-stopped-walk"),
      combatants: [
        characterSeed({ initiative: 20 }),
        monster("elk", goblinId, 10),
      ],
    });
    root.sessionStore.storeActiveBattle(session);
    const selection = attackExecutionSelectionForSubjectForTest(
      attackSubject(session.state, "Ram"),
    );
    const move = requireBattleActFrontier(
      call(root, "discover_battle_acts", {}),
    ).acts.find(
      ({ subject }) =>
        subject.tag === "runtimeCommand" && subject.command === "move",
    );
    if (move === undefined) throw new Error("Expected the fighter's Move act.");
    const interrupted = call(root, "fill_battle_hole", {
      subject: move.subject,
      fill: asSent(
        root,
        movementFill(requireHole(move.initialHoles, "movement"), {
          distanceFeet: 30,
          provokedOpportunityAttacks: [
            {
              reactorId: goblinId,
              distanceFeet: movementFeet(5),
              ...selection,
            },
          ],
        }),
      ),
    });
    const { decisionHole } = requireBattleInterruptFrontier(interrupted);
    const attacked = call(root, "fill_battle_hole", {
      subject: move.subject,
      fill: asSent(root, {
        kind: "interruptDecision",
        holeId: decisionHole.holeId,
        value: {
          kind: "resolve",
          responderId: goblinId,
          choice: {
            kind: "opportunityAttack",
            selection,
            fills: [
              {
                kind: "targetSpatialFacts",
                holeId: "battle:attack:target",
                spatialFacts: [
                  {
                    kind: "attackerMovedStraightTowardTarget",
                    attackerId: goblinId,
                    targetId: "fighter",
                    movedFeet: 20,
                  },
                ],
              },
            ],
          },
        },
      }),
    });
    const { holes, replaySubject } = requireBattleHoles(attacked);
    const resolved = call(root, "fill_battle_hole", {
      subject: replaySubject,
      fill: asSent(
        root,
        attackRollFill(requireHole(holes, "attackRoll").holeId, 25, 15),
      ),
    });

    expect(resolved.result.tag).toBe("resolved");
    expect(resolved.envelope.checkpoint.combatants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          combatantId: "fighter",
          conditions: ["prone"],
          movement: expect.objectContaining({ spentFeet: 0 }),
        }),
      ]),
    );
  });

  test("reopens a Horde Breaker damage frontier with earned Vex and spends it on the next attack against its target", () => {
    const seed = Result.getOrThrow(
      decodeDiceSeed(["12345678", "87654321", "11223344", "55667788"]),
    );
    const root = createMcpPlaySessionRoot(undefined, undefined, seed);
    const fighterSheet = finalizeBattleFixtureSheet(root, "ranger", 3);
    const goblinSheet = finalizeBattleFixtureSheet(root, "warlock", 1);
    const huntersPrey = root.unitLibrary.requireUnit("ranger_hunters_prey");
    const classLevels: CharacterBattleClassLevelInits = [
      { className: "ranger", level: 3 },
    ];
    const hordeRef = Result.getOrThrow(
      battleUnitRefWithSupportProfiles({
        unit: huntersPrey,
        classLevels,
        unitRef: {
          unitId: huntersPrey.id,
          selectedOption: {
            kind: "huntersPrey",
            selection: "nearbyDifferentTargetSameWeaponAttack",
          },
        },
      }),
    );
    const session = startBattleRight(root, [
      character(root, {
        combatantId: fighterId,
        characterId: fighterSheet.characterId,
        initiative: 20,
        classLevels,
        attack: weaponAttack(root, "weapon_shortsword", "dex", 3),
        characterUnitRefs: [
          admittedMasteryUnitRef(root, "mastery_vex"),
          hordeRef,
        ],
        weaponMasteries: [
          { weaponUnitId: authoredUnitId("weapon_shortsword") },
        ],
      }),
      character(root, {
        combatantId: goblinId,
        characterId: goblinSheet.characterId,
        initiative: 10,
        attack: null,
        spellcasting: spellcasting(root, {
          sourceClassName: "warlock",
          abilityModifier: 3,
          preparedSpells: ["hellish_rebuke"],
          slots: [{ spellLevel: 1, count: 1 }],
        }),
      }),
      statBlock(root, { combatantId: allyId, initiative: 9 }),
    ]);
    Result.getOrThrow(
      root.sessionStore.commitBattleStart({
        nextBattleState: { tag: "activeBattle", session },
        characterSessions: [fighterSheet, goblinSheet],
      }),
    );

    const attack = requireAct(root, "Attack", "Shortsword");
    const selectedPrimary = attackTargetFill(
      "battle:attack:target",
      "fighter",
      "goblin",
      attack.subject,
    );
    const targetedPrimary = call(root, "fill_battle_hole", {
      subject: attack.subject,
      fill: asSent(root, {
        ...selectedPrimary,
        spatialFacts: [
          ...selectedPrimary.spatialFacts,
          ...damageSourceFactsAsAsked(
            requireHole(attack.initialHoles, "targetChoice"),
            {
              nearSourceId: fighterId,
              reactorIds: [goblinId],
              reactorSeesSource: true,
            },
          ),
        ],
      }),
    });
    const primaryRoll = requireHole(
      requireBattleHoles(targetedPrimary).holes,
      "attackRoll",
    );
    const rolledPrimary = call(root, "fill_battle_hole", {
      subject: requireBattleHoles(targetedPrimary).replaySubject,
      fill: asSent(
        root,
        attackRollFill(primaryRoll.holeId, 18, 12, primaryRoll.rollMode),
      ),
    });
    const primaryDamage = requireHole(
      requireBattleHoles(rolledPrimary).holes,
      "rolledDice",
    );
    const afterDamage = call(root, "fill_battle_hole", {
      subject: requireBattleHoles(rolledPrimary).replaySubject,
      fill: asSent(root, rolledDiceFill(primaryDamage.holeId, [[1]])),
    });
    requireTriggeredSpellChoice(afterDamage, "goblin", "hellish_rebuke", 1);
    const reaction = requireBattleInterruptFrontier(afterDamage);
    const earnedMark = retainedVexHordeAttack(root).mark;
    expect(earnedMark).toMatchObject({
      sourceCombatantId: fighterId,
      targetId: goblinId,
      sourceProcedureRef: expect.any(String),
      effectRef: expect.any(String),
    });
    const afterReaction = call(root, "fill_battle_hole", {
      subject: attack.subject,
      fill: asSent(root, {
        kind: "interruptDecision",
        holeId: reaction.decisionHole.holeId,
        value: { kind: "decline", responderId: "goblin" },
      }),
    });
    const horde = requireHole(
      requireBattleHoles(afterReaction).holes,
      "unitFeatureDecision",
    );
    expect(horde.label).toBe("Use Horde Breaker");
    const afterHorde = call(root, "fill_battle_hole", {
      subject: requireBattleHoles(afterReaction).replaySubject,
      fill: asSent(root, {
        kind: "unitFeatureDecision",
        holeId: horde.holeId,
        value: "use",
      }),
    });
    const target = requireHole(
      requireBattleHoles(afterHorde).holes,
      "targetChoice",
    );
    if (!("procedureRef" in target) || target.procedureRef === undefined) {
      throw new Error(
        "Expected the Horde Breaker target's procedure reference.",
      );
    }
    const selected = attackTargetFill(
      target.holeId,
      "fighter",
      "ally",
      requireProcedureSubject(requireBattleHoles(afterHorde).replaySubject),
    );
    const targeted = call(root, "fill_battle_hole", {
      subject: requireBattleHoles(afterHorde).replaySubject,
      fill: asSent(root, {
        ...selected,
        spatialFacts: [
          ...selected.spatialFacts,
          {
            kind: "hordeBreakerSecondTargetEligible",
            attackerId: "fighter",
            sourceProcedureRef: target.procedureRef,
            originalTargetId: "goblin",
            secondTargetId: "ally",
          },
        ],
      }),
    });
    const roll = requireHole(requireBattleHoles(targeted).holes, "attackRoll");
    expect(roll.rollMode).toBeUndefined();
    const pending = call(root, "fill_battle_hole", {
      subject: requireBattleHoles(targeted).replaySubject,
      fill: asSent(root, attackRollFill(roll.holeId, 18, 12, roll.rollMode)),
    });
    const damage = requireHole(requireBattleHoles(pending).holes, "rolledDice");
    const before = retainedVexHordeAttack(root);
    expect(before.mark).toEqual(earnedMark);

    const graph = Result.getOrThrow(encodePlaySessionContinuation(root));
    const reopened = Result.getOrThrow(
      decodePlaySessionContinuation(
        root,
        seed,
        Result.getOrThrow(
          parseContinuationGraph(JSON.parse(JSON.stringify(graph))),
        ),
      ),
    );
    expect(retainedVexHordeAttack(reopened)).toEqual(before);
    for (const { characterId } of [fighterSheet, goblinSheet]) {
      expect(reopened.sessionStore.characters.get(characterId)).toMatchObject({
        tag: "inBattle",
        battleId: session.state.battleId,
      });
    }
    const resolved = call(reopened, "fill_battle_hole", {
      subject: requireBattleHoles(pending).replaySubject,
      fill: asSent(reopened, rolledDiceFill(damage.holeId, [[1]])),
    });
    expect(resolved.result.tag).toBe("resolved");
    expect(resolved.envelope.checkpoint.combatants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ combatantId: "goblin", hp: 8 }),
        expect.objectContaining({ combatantId: "ally", hp: 6 }),
      ]),
    );
    expect(vexAgainst(reopened, goblinId)).toEqual(before.mark);
    expect(vexAgainst(reopened, allyId)).toBeDefined();

    for (const actorId of [fighterId, goblinId, allyId]) {
      expect(call(reopened, "end_turn", { actorId }).result.tag).toBe(
        "resolved",
      );
    }
    const next = requireAct(reopened, "Attack", "Shortsword");
    const nextTargeted = call(reopened, "fill_battle_hole", {
      subject: next.subject,
      fill: asSent(
        reopened,
        attackTargetFill(
          "battle:attack:target",
          "fighter",
          "goblin",
          next.subject,
        ),
      ),
    });
    const nextRoll = requireHole(
      requireBattleHoles(nextTargeted).holes,
      "attackRoll",
    );
    expect(nextRoll.rollMode).toBe("advantage");
    const missed = call(reopened, "fill_battle_hole", {
      subject: next.subject,
      fill: asSent(
        reopened,
        attackRollFill(nextRoll.holeId, 6, 1, nextRoll.rollMode),
      ),
    });
    const nextHorde = requireHole(
      requireBattleHoles(missed).holes,
      "unitFeatureDecision",
    );
    expect(
      call(reopened, "fill_battle_hole", {
        subject: requireBattleHoles(missed).replaySubject,
        fill: asSent(reopened, {
          kind: "unitFeatureDecision",
          holeId: nextHorde.holeId,
          value: "decline",
        }),
      }).result.tag,
    ).toBe("resolved");
    expect(vexAgainst(reopened, goblinId)).toBeUndefined();
    expect(vexAgainst(reopened, allyId)).toBeDefined();
  });

  test.each([
    ["use", "decline"],
    ["decline", "use"],
  ] as const)(
    "keeps primary Graze %s and Horde Breaker Graze %s independent through MCP",
    (primaryChoice, followupChoice) => {
      const root = createMcpPlaySessionRoot();
      const grazeWeapon = syntheticGrazeWeaponUnit(root);
      const huntersPrey = root.unitLibrary.requireUnit("ranger_hunters_prey");
      const classLevels: CharacterBattleClassLevelInits = [
        { className: "ranger", level: 3 },
      ];
      const hordeRef = battleUnitRefWithSupportProfiles({
        unit: huntersPrey,
        classLevels,
        unitRef: {
          unitId: huntersPrey.id,
          selectedOption: {
            kind: "huntersPrey",
            selection: "nearbyDifferentTargetSameWeaponAttack",
          },
        },
      });
      if (Result.isFailure(hordeRef)) throw new Error(hordeRef.failure.message);
      root.sessionStore.storeActiveBattle(
        startBattleRight(root, [
          grazeCharacter(root, grazeWeapon, {
            initiative: 20,
            classLevels,
            unitRefs: [hordeRef.success],
          }),
          statBlock(root, { combatantId: goblinId, initiative: 10 }),
          statBlock(root, { combatantId: allyId, initiative: 9 }),
        ]),
      );
      const missed = resolveAttackThroughRoll(
        root,
        SYNTHETIC_GRAZE_WEAPON_NAME,
        "goblin",
        10,
        8,
      );
      const primary = requireHole(
        requireBattleHoles(missed).holes,
        "triggeredUseDecision",
      );
      const afterPrimary = call(root, "fill_battle_hole", {
        subject: requireBattleHoles(missed).replaySubject,
        fill: asSent(root, {
          kind: "triggeredUseDecision",
          holeId: primary.holeId,
          value: primaryChoice,
        }),
      });
      const horde = requireHole(
        requireBattleHoles(afterPrimary).holes,
        "unitFeatureDecision",
      );
      expect(horde.label).toBe("Use Horde Breaker");
      const afterHorde = call(root, "fill_battle_hole", {
        subject: requireBattleHoles(afterPrimary).replaySubject,
        fill: asSent(root, {
          kind: "unitFeatureDecision",
          holeId: horde.holeId,
          value: "use",
        }),
      });
      const target = requireHole(
        requireBattleHoles(afterHorde).holes,
        "targetChoice",
      );
      if (!("procedureRef" in target) || target.procedureRef === undefined) {
        throw new Error(
          "Expected the Horde Breaker target's procedure reference.",
        );
      }
      const selected = attackTargetFill(
        target.holeId,
        "fighter",
        "ally",
        requireProcedureSubject(requireBattleHoles(afterHorde).replaySubject),
      );
      const targeted = call(root, "fill_battle_hole", {
        subject: requireBattleHoles(afterHorde).replaySubject,
        fill: asSent(root, {
          ...selected,
          spatialFacts: [
            ...selected.spatialFacts,
            {
              kind: "hordeBreakerSecondTargetEligible",
              attackerId: "fighter",
              sourceProcedureRef: target.procedureRef,
              originalTargetId: "goblin",
              secondTargetId: "ally",
            },
          ],
        }),
      });
      const roll = requireHole(
        requireBattleHoles(targeted).holes,
        "attackRoll",
      );
      const secondMiss = call(root, "fill_battle_hole", {
        subject: requireBattleHoles(targeted).replaySubject,
        fill: asSent(root, attackRollFill(roll.holeId, 10, 8, roll.rollMode)),
      });
      const followup = requireHole(
        requireBattleHoles(secondMiss).holes,
        "triggeredUseDecision",
      );
      expect(followup).toMatchObject({
        label: "Use Graze",
        choices: ["use", "decline"],
      });
      expect(followup.holeId).not.toBe(primary.holeId);
      const resolved = call(root, "fill_battle_hole", {
        subject: requireBattleHoles(secondMiss).replaySubject,
        fill: asSent(root, {
          kind: "triggeredUseDecision",
          holeId: followup.holeId,
          value: followupChoice,
        }),
      });
      expect(resolved.result.tag).toBe("resolved");
      expect(resolved.envelope.checkpoint.combatants).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            combatantId: "goblin",
            hp: primaryChoice === "use" ? 7 : 10,
          }),
          expect.objectContaining({
            combatantId: "ally",
            hp: followupChoice === "use" ? 7 : 10,
          }),
        ]),
      );
      expect(resolved.envelope.checkpoint.turn.actionResources).toEqual([]);
    },
  );

  test("uses Armor of Shadows Mage Armor through MCP battle tools", () => {
    const root = createMcpPlaySessionRoot();
    root.sessionStore.storeActiveBattle(
      startBattleRight(root, [
        character(root, {
          combatantId: fighterId,
          displayName: "Warlock",
          initiative: 20,
          attack: null,
          armorClass: {
            ...defaultArmorClassState(),
            abilityModifiers: {
              ...defaultArmorClassState().abilityModifiers,
              dex: armorAbilityModifier(2),
            },
          },
          spellcasting: spellcasting(root, {
            sourceClassName: "warlock",
            abilityModifier: 3,
            invocationSpellAccesses: [
              { tag: "armorOfShadowsMageArmor", spellId: "mage_armor" },
            ],
            slots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        statBlock(root, { combatantId: goblinId, initiative: 10 }),
      ]),
    );

    const act = requireSpellAct(root, "mage_armor");
    expect(act.summary).toBe("Use Mage Armor.");
    const target = requireHole(act.initialHoles, "targetChoice");
    const afterTarget = call(root, "fill_battle_hole", {
      subject: act.subject,
      fill: asSent(
        root,
        spellTargetFill(
          target.holeId,
          "fighter",
          "fighter",
          act.subject.procedureRef,
        ),
      ),
    });

    expect(afterTarget).toMatchObject({
      result: { tag: "resolved" },
      envelope: {
        checkpoint: { turn: { spellSlotUsesThisTurn: [] } },
      },
    });
    expect(afterTarget.envelope.checkpoint.combatants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ combatantId: "fighter", armorClass: 15 }),
      ]),
    );
    const warlock =
      root.sessionStore.battleSession?.state.combatants.get(fighterId);
    expect(warlock?.origin.kind).toBe("character");
    if (warlock?.origin.kind !== "character") return;
    expect(warlock.origin.spellcasting?.spellSlots).toEqual([
      { slotPool: "spellcasting", spellLevel: 1, count: 1, expended: 0 },
    ]);
  });

  test("uses Shield triggered reaction through MCP battle tools", () => {
    const root = createMcpPlaySessionRoot();
    root.sessionStore.storeActiveBattle(
      startBattleRight(root, [
        statBlock(root, { combatantId: goblinId, initiative: 20 }),
        character(root, {
          combatantId: fighterId,
          displayName: "Shield Caster",
          initiative: 10,
          attack: null,
          spellcasting: spellcasting(root, {
            sourceClassName: "wizard",
            abilityModifier: 3,
            preparedSpells: ["shield"],
            slots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
      ]),
    );

    const goblinAttack = requireAct(
      root,
      "Attack",
      "Scimitar",
      "Take the Attack action with Scimitar (roll damage, roll damage).",
    );
    const afterTarget = call(root, "fill_battle_hole", {
      subject: goblinAttack.subject,
      fill: asSent(
        root,
        attackTargetFill(
          "battle:attack:target",
          "goblin",
          "fighter",
          goblinAttack.subject,
        ),
      ),
    });
    const attackRoll = requireHole(
      requireBattleHoles(afterTarget).holes,
      "attackRoll",
    );
    const afterAttackRoll = call(root, "fill_battle_hole", {
      subject: goblinAttack.subject,
      fill: asSent(
        root,
        attackRollFill(attackRoll.holeId, 14, 10, attackRoll.rollMode),
      ),
    });

    expect(afterAttackRoll).toMatchObject({
      result: { tag: "needsHoles" },
      envelope: {
        frontier: {
          kind: "interruptDecision",
          trigger: "attackHit",
        },
      },
    });
    const reactionHole =
      requireBattleInterruptFrontier(afterAttackRoll).decisionHole;
    const shieldChoice = requireTriggeredSpellChoice(
      afterAttackRoll,
      "fighter",
      "shield",
    );

    const afterShield = call(root, "fill_battle_hole", {
      subject: goblinAttack.subject,
      fill: asSent(root, {
        kind: "interruptDecision",
        holeId: reactionHole.holeId,
        value: {
          kind: "resolve",
          responderId: "fighter",
          choice: {
            kind: "castTriggeredReactionSpell",
            procedureRef: shieldChoice.subject.procedureRef,
            fills: [],
          },
        },
      }),
    });

    expect(afterShield).toMatchObject({
      result: { tag: "resolved" },
      envelope: {
        checkpoint: {
          combatants: [
            expect.objectContaining({ combatantId: "goblin" }),
            expect.objectContaining({
              combatantId: "fighter",
              armorClass: 15,
              hp: 12,
              reactionAvailable: false,
              origin: expect.objectContaining({
                kind: "character",
                spellcasting: expect.objectContaining({
                  spellSlots: [
                    {
                      slotPool: "spellcasting",
                      spellLevel: 1,
                      count: 1,
                      expended: 1,
                    },
                  ],
                }),
              }),
            }),
          ],
        },
      },
    });
  });

  test("uses Hellish Rebuke after-damage reaction through MCP battle tools", () => {
    const root = createMcpPlaySessionRoot();
    root.sessionStore.storeActiveBattle(
      startBattleRight(root, [
        statBlock(root, { combatantId: goblinId, initiative: 20 }),
        character(root, {
          combatantId: fighterId,
          displayName: "Hellish Rebuke Caster",
          initiative: 10,
          attack: null,
          spellcasting: spellcasting(root, {
            sourceClassName: "warlock",
            abilityModifier: 3,
            preparedSpells: ["hellish_rebuke"],
            slots: [
              { spellLevel: 1, count: 1 },
              { spellLevel: 2, count: 1 },
            ],
          }),
        }),
      ]),
    );

    const goblinAttack = requireAct(
      root,
      "Attack",
      "Scimitar",
      "Take the Attack action with Scimitar (roll damage, roll damage).",
    );
    const attackTarget = attackTargetFill(
      "battle:attack:target",
      "goblin",
      "fighter",
      goblinAttack.subject,
    );
    const afterTarget = call(root, "fill_battle_hole", {
      subject: goblinAttack.subject,
      fill: asSent(root, {
        ...attackTarget,
        spatialFacts: [
          ...attackTarget.spatialFacts,
          ...damageSourceFactsAsAsked(
            requireHole(goblinAttack.initialHoles, "targetChoice"),
            {
              nearSourceId: goblinId,
              reactorIds: [fighterId],
              reactorSeesSource: true,
            },
          ),
        ],
      }),
    });
    const attackRoll = requireHole(
      requireBattleHoles(afterTarget).holes,
      "attackRoll",
    );
    const afterAttackRoll = call(root, "fill_battle_hole", {
      subject: goblinAttack.subject,
      fill: asSent(
        root,
        attackRollFill(attackRoll.holeId, 18, 12, attackRoll.rollMode),
      ),
    });
    const attackDamage = requireHole(
      requireBattleHoles(afterAttackRoll).holes,
      "rolledDice",
    );
    const afterDamage = call(root, "fill_battle_hole", {
      subject: goblinAttack.subject,
      fill: asSent(root, rolledDiceFill(attackDamage.holeId, [[1]])),
    });

    expect(afterDamage).toMatchObject({
      result: { tag: "needsHoles" },
      envelope: {
        frontier: {
          kind: "interruptDecision",
          trigger: "afterDamage",
        },
      },
    });
    const hellishChoice = requireTriggeredSpellChoice(
      afterDamage,
      "fighter",
      "hellish_rebuke",
      2,
    );
    const save = requireHole(hellishChoice.initialHoles, "savingThrowOutcome");
    const damage = requireHole(hellishChoice.initialHoles, "rolledDice");
    const reactionHole =
      requireBattleInterruptFrontier(afterDamage).decisionHole;
    const afterHellishRebuke = call(root, "fill_battle_hole", {
      subject: goblinAttack.subject,
      fill: asSent(root, {
        kind: "interruptDecision",
        holeId: reactionHole.holeId,
        value: {
          kind: "resolve",
          responderId: "fighter",
          choice: {
            kind: "castTriggeredReactionSpell",
            procedureRef: hellishChoice.subject.procedureRef,
            fills: [
              {
                kind: "savingThrowOutcome",
                holeId: save.holeId,
                value: {
                  outcomes: [
                    {
                      targetId: "goblin",
                      succeeded: false,
                      withoutRoll: true,
                    },
                  ],
                },
              },
              rolledDiceFill(damage.holeId, [[1, 1, 1]]),
            ],
          },
        },
      }),
    });
    if (afterHellishRebuke.result.tag === "invalid") {
      throw new Error(JSON.stringify(afterHellishRebuke.result));
    }

    expect(afterHellishRebuke).toMatchObject({
      result: { tag: "resolved" },
      envelope: {
        checkpoint: {
          combatants: [
            expect.objectContaining({ combatantId: "goblin", hp: 7 }),
            expect.objectContaining({
              combatantId: "fighter",
              hp: 9,
              reactionAvailable: false,
            }),
          ],
        },
      },
    });
  });

  test("uses Feather Fall falling-trigger reaction through MCP battle tools", () => {
    const root = createMcpPlaySessionRoot();
    root.sessionStore.storeActiveBattle(
      startBattleRight(root, [
        character(root, {
          combatantId: fighterId,
          displayName: "Feather Fall Caster",
          initiative: 20,
          attack: null,
          spellcasting: spellcasting(root, {
            sourceClassName: "wizard",
            abilityModifier: 3,
            preparedSpells: ["feather_fall"],
            slots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        statBlock(root, {
          combatantId: allyId,
          displayName: "Falling Ally",
          initiative: 10,
        }),
      ]),
    );

    const featherFallProcedureRef = spellProcedureRef(
      root,
      fighterId,
      "feather_fall",
    );
    const fallingSubject = {
      tag: "runtimeCommand",
      actorId: "fighter",
      command: "creatureFalls",
      fallingCreatureId: "ally",
    } as const;
    const falling = call(root, "resolve_battle_act", {
      subject: fallingSubject,
      reactionSpellTargetFacts: [
        {
          kind: "fallingCreatureMitigationTrigger",
          reactorId: "fighter",
          sourceProcedureRef: featherFallProcedureRef,
          witness: {
            kind: "visibleCreatureFalls",
            fallingCreatureId: "ally",
            distanceFeet: 60,
          },
        },
      ],
    });

    expect(falling).toMatchObject({
      result: { tag: "needsHoles" },
      envelope: {
        frontier: {
          kind: "interruptDecision",
          trigger: "creatureFalls",
        },
      },
    });
    const featherFallChoice = requireTriggeredSpellChoice(
      falling,
      "fighter",
      "feather_fall",
    );
    const targetList = requireHole(
      featherFallChoice.initialHoles,
      "spellTargetList",
    );
    const reactionHole = requireBattleInterruptFrontier(falling).decisionHole;
    const resolved = call(root, "fill_battle_hole", {
      subject: fallingSubject,
      fill: asSent(root, {
        kind: "interruptDecision",
        holeId: reactionHole.holeId,
        value: {
          kind: "resolve",
          responderId: "fighter",
          choice: {
            kind: "castTriggeredReactionSpell",
            procedureRef: featherFallChoice.subject.procedureRef,
            fills: [
              {
                kind: "spellTargetList",
                holeId: targetList.holeId,
                value: { targetIds: ["ally"] },
                spatialFacts: [
                  {
                    kind: "fallingCreatureTargetWithinRange",
                    casterId: "fighter",
                    targetId: "ally",
                    sourceProcedureRef: featherFallProcedureRef,
                    rangeFeet: 60,
                  },
                ],
              },
            ],
          },
        },
      }),
    });
    expect(resolved).toMatchObject({
      result: { tag: "resolved" },
      envelope: {
        checkpoint: {
          combatants: [
            expect.objectContaining({
              combatantId: "fighter",
              reactionAvailable: false,
            }),
            expect.objectContaining({ combatantId: "ally" }),
          ],
        },
      },
    });
    expect(
      root.sessionStore.battleSession?.state.combatants
        .get(allyId)
        ?.activeEffects.some(
          (effect) => effect.kind === "fallingCreatureMitigationReaction",
        ),
    ).toBe(true);
  });

  test("retains Pact of the Chain and uses Pact of the Tome cantrips through MCP battle tools", () => {
    const chainRoot = createMcpPlaySessionRoot();
    chainRoot.sessionStore.storeActiveBattle(
      startBattleRight(chainRoot, [
        character(chainRoot, {
          combatantId: fighterId,
          displayName: "Pact of the Chain Warlock",
          initiative: 20,
          attack: null,
          spellcasting: spellcasting(chainRoot, {
            sourceClassName: "warlock",
            abilityModifier: 3,
            invocationSpellAccesses: [
              {
                tag: "pactOfTheChainSpawnedCompanion",
                spellId: "find_familiar",
              },
            ],
            slots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
      ]),
    );
    const chainSession = chainRoot.sessionStore.battleSession;
    const chainWarlock = chainSession?.state.combatants.get(fighterId);
    const chainSpellcasting =
      chainSession?.context.characters.get(
        fighterId,
      )?.spellcastingPresentationSource;
    expect(chainWarlock?.origin.kind).toBe("character");
    if (chainWarlock?.origin.kind !== "character") return;
    const chainAccess = chainSpellcasting?.invocationSpellAccesses[0];
    expect(chainAccess).toMatchObject({
      tag: "pactOfTheChainSpawnedCompanion",
      invocationMode: PACT_OF_THE_CHAIN_FIND_FAMILIAR_INVOCATION_MODE,
      mechanics: {
        eligibleForms: expect.objectContaining({
          normalForms: expect.any(Array),
          additionalNormalFormEligibility: {
            kind: "challengeRatingZeroBeast",
          },
          creatureTypeOverrideChoices: expect.any(Array),
          specialForms: expect.any(Array),
        }),
        execution: expect.objectContaining({
          procedure: "spawnedCompanionLifecycle",
        }),
      },
    });
    if (chainAccess?.tag !== "pactOfTheChainSpawnedCompanion") return;
    expect(chainAccess.mechanics.execution).toEqual(
      chainWarlock.origin.spellcasting?.spawnedCompanionLifecycle,
    );
    expect(
      requireBattleActFrontier(
        call(chainRoot, "discover_battle_acts", {}),
      ).acts.some((act) => act.summary.includes("Find Familiar")),
    ).toBe(false);

    const tomeRoot = createMcpPlaySessionRoot();
    tomeRoot.sessionStore.storeActiveBattle(
      startBattleRight(tomeRoot, [
        character(tomeRoot, {
          combatantId: fighterId,
          displayName: "Pact of the Tome Warlock",
          initiative: 20,
          attack: null,
          spellcasting: spellcasting(tomeRoot, {
            sourceClassName: "warlock",
            abilityModifier: 3,
            bookOfShadowsSpellAccesses: [
              {
                tag: "bookOfShadows",
                bookPresence: { tag: "onPerson" },
                cantrips: ["fire_bolt", "chill_touch", "starry_wisp"],
                ritualSpells: ["detect_magic", "detect_poison_and_disease"],
                spellcastingFocus: "book_of_shadows",
              },
            ],
            slots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        statBlock(tomeRoot, { combatantId: goblinId, initiative: 10 }),
      ]),
    );

    const fireBolt = requireSpellAct(tomeRoot, "fire_bolt");
    const target = requireHole(fireBolt.initialHoles, "targetChoice");
    const afterTarget = call(tomeRoot, "fill_battle_hole", {
      subject: fireBolt.subject,
      fill: asSent(
        tomeRoot,
        spellTargetFill(
          target.holeId,
          "fighter",
          "goblin",
          fireBolt.subject.procedureRef,
          30,
        ),
      ),
    });
    expect(afterTarget).toMatchObject({
      result: { tag: "needsHoles" },
      envelope: {
        frontier: {
          kind: "holes",
          holes: [expect.objectContaining({ kind: "attackRoll" })],
        },
      },
    });
  });

  test("applies ranged spell close-combat disadvantage from the public distance fact", () => {
    const adjacentRoot = createMcpPlaySessionRoot();
    adjacentRoot.sessionStore.storeActiveBattle(
      startBattleRight(adjacentRoot, [
        character(adjacentRoot, {
          combatantId: fighterId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: spellcasting(adjacentRoot, {
            sourceClassName: "wizard",
            abilityModifier: 3,
            cantrips: ["fire_bolt"],
          }),
        }),
        statBlock(adjacentRoot, { combatantId: goblinId, initiative: 10 }),
      ]),
    );
    const adjacentAct = requireSpellAct(adjacentRoot, "fire_bolt");
    const adjacentTarget = requireHole(
      adjacentAct.initialHoles,
      "targetChoice",
    );
    expect(adjacentTarget.spellTargetSpatialFactRequest).toMatchObject({
      requiresExactDistance: true,
      requiresEnemyProximityQualification: true,
      rangeFeet: 120,
    });
    const adjacentAfterTarget = call(adjacentRoot, "fill_battle_hole", {
      subject: adjacentAct.subject,
      fill: asSent(
        adjacentRoot,
        spellTargetFill(
          adjacentTarget.holeId,
          "fighter",
          "goblin",
          adjacentAct.subject.procedureRef,
          5,
          [
            {
              kind: "rangedAttackEnemyProximity",
              attackerId: "fighter",
              procedureRef: adjacentAct.subject.procedureRef,
              enemies: [
                {
                  enemyId: "goblin",
                  distanceFeet: 5,
                  enemyCanSeeAttacker: true,
                },
              ],
            },
          ],
        ),
      ),
    });
    expect(adjacentAfterTarget).toMatchObject({
      result: { tag: "needsHoles" },
      envelope: {
        frontier: {
          kind: "holes",
          holes: [
            expect.objectContaining({
              kind: "attackRoll",
              rollMode: "disadvantage",
            }),
          ],
        },
      },
    });

    const nonAdjacentRoot = createMcpPlaySessionRoot();
    nonAdjacentRoot.sessionStore.storeActiveBattle(
      startBattleRight(nonAdjacentRoot, [
        character(nonAdjacentRoot, {
          combatantId: fighterId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: spellcasting(nonAdjacentRoot, {
            sourceClassName: "wizard",
            abilityModifier: 3,
            cantrips: ["fire_bolt"],
          }),
        }),
        statBlock(nonAdjacentRoot, {
          combatantId: goblinId,
          initiative: 10,
        }),
      ]),
    );
    const nonAdjacentAct = requireSpellAct(nonAdjacentRoot, "fire_bolt");
    const nonAdjacentTarget = requireHole(
      nonAdjacentAct.initialHoles,
      "targetChoice",
    );
    const nonAdjacentAfterTarget = call(nonAdjacentRoot, "fill_battle_hole", {
      subject: nonAdjacentAct.subject,
      fill: asSent(
        nonAdjacentRoot,
        spellTargetFill(
          nonAdjacentTarget.holeId,
          "fighter",
          "goblin",
          nonAdjacentAct.subject.procedureRef,
          30,
        ),
      ),
    });
    expect(nonAdjacentAfterTarget.envelope.frontier.kind).toBe("holes");
    if (nonAdjacentAfterTarget.envelope.frontier.kind !== "holes") return;
    const nonAdjacentAttackRoll = requireHole(
      nonAdjacentAfterTarget.envelope.frontier.holes,
      "attackRoll",
    );
    expect(nonAdjacentAttackRoll.rollMode).toBeUndefined();
  });

  test.each([
    {
      scenario: "visible adjacent enemy",
      distanceFeet: 5,
      enemyCanSeeAttacker: true,
      enemyIncapacitated: false,
      targetCannotSeeCaster: false,
      expectedRollMode: "disadvantage",
    },
    {
      scenario: "distant enemy",
      distanceFeet: 10,
      enemyCanSeeAttacker: true,
      enemyIncapacitated: false,
      targetCannotSeeCaster: false,
      expectedRollMode: undefined,
    },
    {
      scenario: "enemy cannot see caster",
      distanceFeet: 5,
      enemyCanSeeAttacker: false,
      enemyIncapacitated: false,
      targetCannotSeeCaster: false,
      expectedRollMode: undefined,
    },
    {
      scenario: "Incapacitated enemy",
      distanceFeet: 5,
      enemyCanSeeAttacker: true,
      enemyIncapacitated: true,
      targetCannotSeeCaster: false,
      expectedRollMode: undefined,
    },
    {
      scenario: "Advantage cancels proximity Disadvantage",
      distanceFeet: 5,
      enemyCanSeeAttacker: true,
      enemyIncapacitated: false,
      targetCannotSeeCaster: true,
      expectedRollMode: "normal",
    },
  ])(
    "qualifies enemies independently of the selected target: $scenario",
    ({
      distanceFeet,
      enemyCanSeeAttacker,
      enemyIncapacitated,
      targetCannotSeeCaster,
      expectedRollMode,
    }) => {
      const selectedAllyRoot = createMcpPlaySessionRoot();
      selectedAllyRoot.sessionStore.storeActiveBattle(
        startBattleRight(selectedAllyRoot, [
          character(selectedAllyRoot, {
            combatantId: fighterId,
            displayName: "Wizard",
            initiative: 20,
            attack: null,
            spellcasting: spellcasting(selectedAllyRoot, {
              sourceClassName: "wizard",
              abilityModifier: 3,
              cantrips: ["fire_bolt", "ray_of_frost"],
            }),
          }),
          statBlock(selectedAllyRoot, { combatantId: allyId, initiative: 15 }),
          statBlock(selectedAllyRoot, {
            combatantId: goblinId,
            initiative: 10,
          }),
        ]),
      );
      const allyAct = requireSpellAct(selectedAllyRoot, "fire_bolt");
      const allyTarget = requireHole(allyAct.initialHoles, "targetChoice");
      const omittedQualification = spellTargetFill(
        allyTarget.holeId,
        "fighter",
        "ally",
        allyAct.subject.procedureRef,
        5,
      );
      const qualification = {
        kind: "rangedAttackEnemyProximity",
        attackerId: "fighter",
        procedureRef: allyAct.subject.procedureRef,
        enemies: [],
      };
      const nearbyEnemy = {
        enemyId: "goblin",
        distanceFeet: 5,
        enemyCanSeeAttacker: true,
      };
      const targetFacts = omittedQualification.spatialFacts.filter(
        (fact) =>
          !("kind" in fact) || fact.kind !== "rangedAttackEnemyProximity",
      );
      for (const invalidQualifications of [
        [],
        [qualification, qualification],
        [{ ...qualification, attackerId: "ally" }],
        [
          {
            ...qualification,
            procedureRef: requireSpellAct(selectedAllyRoot, "ray_of_frost")
              .subject.procedureRef,
          },
        ],
        [{ ...qualification, enemies: [nearbyEnemy, nearbyEnemy] }],
        [
          {
            ...qualification,
            enemies: [{ ...nearbyEnemy, enemyId: "fighter" }],
          },
        ],
        [
          {
            ...qualification,
            enemies: [{ ...nearbyEnemy, enemyId: "absent-enemy" }],
          },
        ],
      ]) {
        expect(
          call(selectedAllyRoot, "fill_battle_hole", {
            subject: allyAct.subject,
            fill: asSent(selectedAllyRoot, {
              ...omittedQualification,
              spatialFacts: [...targetFacts, ...invalidQualifications],
            }),
          }),
        ).toMatchObject({ result: { tag: "invalid" } });
      }
      const allyAfterTarget = call(selectedAllyRoot, "fill_battle_hole", {
        subject: allyAct.subject,
        fill: asSent(
          selectedAllyRoot,
          spellTargetFill(
            allyTarget.holeId,
            "fighter",
            "ally",
            allyAct.subject.procedureRef,
            5,
          ),
        ),
      });
      expect(allyAfterTarget).toMatchObject({
        envelope: {
          frontier: {
            kind: "holes",
            holes: [expect.objectContaining({ kind: "attackRoll" })],
          },
        },
      });
      if (allyAfterTarget.envelope.frontier.kind !== "holes") return;
      expect(
        requireHole(allyAfterTarget.envelope.frontier.holes, "attackRoll")
          .rollMode,
      ).toBeUndefined();

      const distantTargetRoot = createMcpPlaySessionRoot();
      distantTargetRoot.sessionStore.storeActiveBattle(
        startBattleRight(distantTargetRoot, [
          character(distantTargetRoot, {
            combatantId: fighterId,
            displayName: "Wizard",
            initiative: 20,
            attack: null,
            spellcasting: spellcasting(distantTargetRoot, {
              sourceClassName: "wizard",
              abilityModifier: 3,
              cantrips: ["fire_bolt"],
            }),
          }),
          statBlock(distantTargetRoot, {
            combatantId: allyId,
            initiative: 15,
          }),
          statBlock(distantTargetRoot, {
            combatantId: goblinId,
            initiative: 10,
          }),
        ]),
      );
      if (enemyIncapacitated) {
        const session = distantTargetRoot.sessionStore.battleSession;
        const enemy = session?.state.combatants.get(allyId);
        if (
          session === null ||
          enemy === undefined ||
          enemy.positiveHpUnconscious !== null
        )
          throw new Error("Expected the nearby enemy fixture.");
        distantTargetRoot.sessionStore.storeActiveBattle(
          battleRuntimeSessionForTest({
            context: session.context,
            state: {
              ...session.state,
              combatants: new Map(session.state.combatants).set(allyId, {
                ...enemy,
                standaloneConditions: applyCondition(
                  enemy.standaloneConditions,
                  "incapacitated",
                ),
              }),
            },
          }),
        );
      }
      const distantAct = requireSpellAct(distantTargetRoot, "fire_bolt");
      const distantTarget = requireHole(
        distantAct.initialHoles,
        "targetChoice",
      );
      const distantAfterTarget = call(distantTargetRoot, "fill_battle_hole", {
        subject: distantAct.subject,
        fill: asSent(
          distantTargetRoot,
          spellTargetFill(
            distantTarget.holeId,
            "fighter",
            "goblin",
            distantAct.subject.procedureRef,
            30,
            [
              {
                kind: "rangedAttackEnemyProximity",
                attackerId: "fighter",
                procedureRef: distantAct.subject.procedureRef,
                enemies: [
                  { enemyId: "ally", distanceFeet, enemyCanSeeAttacker },
                ],
              },
              ...(targetCannotSeeCaster
                ? [
                    {
                      kind: "attackTargetCannotSeeAttacker",
                      attackerId: "fighter",
                      targetId: "goblin",
                    },
                  ]
                : []),
            ],
          ),
        ),
      });
      expect(distantAfterTarget).toMatchObject({
        envelope: {
          frontier: {
            kind: "holes",
            holes: [
              expect.objectContaining({
                kind: "attackRoll",
              }),
            ],
          },
        },
      });
      if (distantAfterTarget.envelope.frontier.kind !== "holes") return;
      expect(
        requireHole(distantAfterTarget.envelope.frontier.holes, "attackRoll")
          .rollMode,
      ).toBe(expectedRollMode);
    },
  );

  test("uses the canonical single spell range without a long-range spell band", () => {
    const inRangeRoot = createMcpPlaySessionRoot();
    inRangeRoot.sessionStore.storeActiveBattle(
      startBattleRight(inRangeRoot, [
        character(inRangeRoot, {
          combatantId: fighterId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: spellcasting(inRangeRoot, {
            sourceClassName: "wizard",
            abilityModifier: 3,
            cantrips: ["fire_bolt"],
          }),
        }),
        statBlock(inRangeRoot, { combatantId: goblinId, initiative: 10 }),
      ]),
    );
    const inRangeAct = requireSpellAct(inRangeRoot, "fire_bolt");
    const inRangeTarget = requireHole(inRangeAct.initialHoles, "targetChoice");
    expect(inRangeTarget.spellTargetSpatialFactRequest).toMatchObject({
      rangeFeet: 120,
      requiresExactDistance: true,
    });
    expect(
      call(inRangeRoot, "fill_battle_hole", {
        subject: inRangeAct.subject,
        fill: asSent(
          inRangeRoot,
          spellTargetFill(
            inRangeTarget.holeId,
            "fighter",
            "goblin",
            inRangeAct.subject.procedureRef,
            120,
          ),
        ),
      }),
    ).toMatchObject({
      result: { tag: "needsHoles" },
      envelope: {
        frontier: {
          kind: "holes",
          holes: [expect.objectContaining({ kind: "attackRoll" })],
        },
      },
    });

    const outOfRangeRoot = createMcpPlaySessionRoot();
    outOfRangeRoot.sessionStore.storeActiveBattle(
      startBattleRight(outOfRangeRoot, [
        character(outOfRangeRoot, {
          combatantId: fighterId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: spellcasting(outOfRangeRoot, {
            sourceClassName: "wizard",
            abilityModifier: 3,
            cantrips: ["fire_bolt"],
          }),
        }),
        statBlock(outOfRangeRoot, {
          combatantId: goblinId,
          initiative: 10,
        }),
      ]),
    );
    const outOfRangeAct = requireSpellAct(outOfRangeRoot, "fire_bolt");
    const outOfRangeTarget = requireHole(
      outOfRangeAct.initialHoles,
      "targetChoice",
    );
    expect(
      call(outOfRangeRoot, "fill_battle_hole", {
        subject: outOfRangeAct.subject,
        fill: asSent(
          outOfRangeRoot,
          spellTargetFill(
            outOfRangeTarget.holeId,
            "fighter",
            "goblin",
            outOfRangeAct.subject.procedureRef,
            121,
          ),
        ),
      }),
    ).toMatchObject({ result: { tag: "invalid" } });
  });

  test("uses Favored Enemy Hunter's Mark free cast through MCP battle tools", () => {
    const root = createMcpPlaySessionRoot();
    root.sessionStore.storeActiveBattle(
      startBattleRight(root, [
        character(root, {
          combatantId: fighterId,
          displayName: "Ranger",
          initiative: 20,
          classLevels: [{ className: "ranger", level: 1 }],
          resources: [
            {
              unit: root.unitLibrary.requireUnit("ranger_favored_enemy"),
              usesRemaining: resourceCount(2),
            },
          ],
          spellcasting: spellcasting(root, {
            sourceClassName: "ranger",
            abilityModifier: 3,
            featurePreparedSpells: [
              { sourceUnitId: "ranger_favored_enemy", spellId: "hunters_mark" },
            ],
            slots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        statBlock(root, { combatantId: goblinId, initiative: 10 }),
      ]),
    );

    const huntersMark = requireSpellActWithInvocationTag(
      root,
      "hunters_mark",
      "spellAccessFreeCast",
    );
    expect(huntersMark.subject.tag).toBe("bonusActionSpell");
    expect(huntersMark.presentation.invocation.tag).toBe("spellAccessFreeCast");
    const target = requireHole(huntersMark.initialHoles, "targetChoice");
    const afterTarget = call(root, "fill_battle_hole", {
      subject: huntersMark.subject,
      fill: asSent(
        root,
        spellTargetFill(
          target.holeId,
          "fighter",
          "goblin",
          huntersMark.subject.procedureRef,
        ),
      ),
    });

    expect(afterTarget).toMatchObject({
      result: { tag: "resolved" },
      envelope: {
        checkpoint: { turn: { spellSlotUsesThisTurn: [] } },
      },
    });
    const ranger =
      root.sessionStore.battleSession?.state.combatants.get(fighterId);
    expect(ranger?.concentration).toEqual({
      sourceProcedureRef: huntersMark.subject.procedureRef,
      effectKind: "spellEffect",
    });
    expect(ranger?.origin.kind).toBe("character");
    if (ranger?.origin.kind !== "character") return;
    const [favoredEnemyResource] = ranger.origin.resources;
    if (favoredEnemyResource === undefined) {
      throw new Error("Expected Favored Enemy execution resource.");
    }
    const favoredEnemyOwnership =
      root.sessionStore.battleSession?.context.characters
        .get(fighterId)
        ?.resourceOwnership.find(
          (candidate) =>
            candidate.resourcePoolRef === favoredEnemyResource.resourcePoolRef,
        );
    expect(favoredEnemyOwnership?.unit.id).toBe("ranger_favored_enemy");
    expect(favoredEnemyResource.usesRemaining).toBe(1);
    expect(ranger.origin.spellcasting?.spellSlots).toEqual([
      { slotPool: "spellcasting", spellLevel: 1, count: 1, expended: 0 },
    ]);
  });

  test("discovers promoted action-time spell procedures through MCP battle tools", () => {
    const root = createMcpPlaySessionRoot();
    const cantrips = [
      "acid_splash",
      "chill_touch",
      "eldritch_blast",
      "fire_bolt",
      "guidance",
      "light",
      "poison_spray",
      "produce_flame",
      "ray_of_frost",
      "resistance",
      "sacred_flame",
      "sorcerous_burst",
      "starry_wisp",
    ] as const;
    const preparedSpells = [
      "animal_friendship",
      "bane",
      "bless",
      "burning_hands",
      "chromatic_orb",
      "color_spray",
      "command",
      "cure_wounds",
      "dissonant_whispers",
      "entangle",
      "expeditious_retreat",
      "faerie_fire",
      "grease",
      "healing_word",
      "hunters_mark",
      "ice_knife",
      "inflict_wounds",
      "jump",
      "mage_armor",
      "magic_missile",
      "mass_cure_wounds",
      "mass_healing_word",
      "protection_from_evil_and_good",
      "shield_of_faith",
      "sleep",
      "thunderwave",
    ] as const;
    root.sessionStore.storeActiveBattle(
      startBattleRight(root, [
        character(root, {
          combatantId: fighterId,
          displayName: "Prepared Caster",
          initiative: 20,
          attack: null,
          spellcasting: spellcasting(root, {
            sourceClassName: "wizard",
            abilityModifier: 3,
            cantrips,
            preparedSpells,
            slots: [
              { spellLevel: 1, count: 12 },
              { spellLevel: 2, count: 3 },
              { spellLevel: 3, count: 3 },
              { spellLevel: 5, count: 2 },
            ],
          }),
        }),
        statBlock(root, {
          combatantId: goblinId,
          initiative: 10,
          creatureType: "beast",
        }),
      ]),
    );

    const discovered = call(root, "discover_battle_acts", {});
    const discoveredSpellIds = new Set(
      requireBattleActFrontier(discovered).acts.flatMap((candidate) => {
        const spellId =
          candidate.presentation?.kind === "spell"
            ? candidate.presentation.invocation?.spellId
            : undefined;
        return typeof spellId === "string" ? [spellId] : [];
      }),
    );

    for (const spellId of [...cantrips, ...preparedSpells]) {
      expect(discoveredSpellIds).toContain(spellId);
    }
  });
});

type Root = ReturnType<typeof createMcpPlaySessionRoot>;
type CharacterCreatureInit = CharacterBattleCombatantInit["creatureInit"];
type BattleResolutionOutput = Schema.Schema.Type<
  typeof BattleResolutionOutputSchema
>;
type BattleSessionOutput = Schema.Schema.Type<typeof BattleSessionOutputSchema>;
type BattleToolOutputByName = {
  readonly discover_battle_acts: BattleSessionOutput;
  readonly end_turn: BattleResolutionOutput;
  readonly fill_battle_hole: BattleResolutionOutput;
  readonly resolve_battle_act: BattleResolutionOutput;
};
type BattleFrontier = NonNullable<BattleSessionOutput["envelope"]>["frontier"];
type BattleHolesFrontier = Extract<BattleFrontier, { readonly kind: "holes" }>;
type BattleInterruptFrontier = Extract<
  BattleFrontier,
  { readonly kind: "interruptDecision" }
>;
type PresentedInterruptChoice = BattleInterruptFrontier["choices"][number];
type TriggeredSpellChoiceBase = Extract<
  PresentedInterruptChoice["choice"],
  { readonly kind: "nestedProcedure" }
>;
type TriggeredSpellChoice = Omit<TriggeredSpellChoiceBase, "subject"> & {
  readonly subject: Extract<
    TriggeredSpellChoiceBase["subject"],
    {
      readonly command: "castTriggeredReactionSpell";
    }
  >;
};

type NeedsHolesResult = Extract<
  BattleResolutionOutput["result"],
  { readonly tag: "needsHoles" }
>;
type AvailableBattleAct = Extract<
  BattleFrontier,
  { readonly kind: "acts" }
>["acts"][number];
type ProcedureSubject = Extract<
  AvailableBattleAct["subject"],
  { readonly procedureRef: unknown }
>;
type ExecutableBattleAct = Omit<AvailableBattleAct, "subject"> & {
  readonly subject: ProcedureSubject;
};
type SpellBattleAct = ExecutableBattleAct & {
  readonly presentation: Extract<
    NonNullable<AvailableBattleAct["presentation"]>,
    { readonly kind: "spell" }
  >;
};
type BattleSpell = NonNullable<
  CharacterCreatureInit["spellcasting"]
>["cantrips"][number];

function requireTriggeredSpellChoice(
  response: BattleResolutionOutput,
  reactorId: string,
  spellId: string,
  slotLevel?: number,
): TriggeredSpellChoice {
  const matchingChoices = requireBattleInterruptFrontier(
    response,
  ).choices.filter((presented) => {
    const choice = presented.choice;
    if (
      choice.kind !== "nestedProcedure" ||
      choice.subject.command !== "castTriggeredReactionSpell" ||
      choice.subject.reactorId !== reactorId
    ) {
      return false;
    }
    if (
      !("presentation" in presented) ||
      presented.presentation.kind !== "spell"
    ) {
      return false;
    }
    const invocation = presented.presentation.invocation;
    return (
      invocation?.spellId === spellId &&
      (slotLevel === undefined ||
        (invocation.tag === "spellSlot" &&
          Number(invocation.slotLevel) === slotLevel))
    );
  });
  const [presented] = matchingChoices;
  if (matchingChoices.length !== 1 || presented === undefined) {
    throw new Error(`Expected one ${spellId} triggered spell choice.`);
  }
  if (
    presented.choice.kind !== "nestedProcedure" ||
    presented.choice.subject.command !== "castTriggeredReactionSpell"
  ) {
    throw new Error(`Expected one ${spellId} triggered spell choice.`);
  }
  return { ...presented.choice, subject: presented.choice.subject };
}

function requireNeedsHoles(response: BattleResolutionOutput): NeedsHolesResult {
  if (response.result.tag !== "needsHoles") {
    throw new Error(
      `Expected unresolved battle holes, got ${response.result.tag}.`,
    );
  }
  return response.result;
}

function requireBattleHoles(
  response: BattleResolutionOutput,
): BattleHolesFrontier {
  requireNeedsHoles(response);
  if (response.envelope.frontier.kind !== "holes") {
    throw new Error(
      `Expected unresolved battle holes, got ${response.envelope.frontier.kind}.`,
    );
  }
  return response.envelope.frontier;
}

function requireBattleInterruptFrontier(
  response: BattleResolutionOutput,
): BattleInterruptFrontier {
  requireNeedsHoles(response);
  if (response.envelope.frontier.kind !== "interruptDecision") {
    throw new Error(
      `Expected an interrupt decision frontier, got ${response.envelope.frontier.kind}.`,
    );
  }
  return response.envelope.frontier;
}

function requireBattleActFrontier(
  response: BattleSessionOutput,
): Extract<BattleFrontier, { readonly kind: "acts" }> {
  if (
    response.envelope === null ||
    response.envelope.frontier.kind !== "acts"
  ) {
    throw new Error("Expected an active battle act frontier.");
  }
  return response.envelope.frontier;
}

function call<const Name extends keyof BattleToolOutputByName>(
  root: Root,
  toolName: Name,
  args: unknown,
): BattleToolOutputByName[Name] {
  const result = handleToolCall(
    root,
    toolName,
    battleToolWireArgs(toolName, args),
  );
  if (result === undefined) {
    throw new Error(`Expected ${toolName} to return a tool result.`);
  }
  const parsed: unknown = JSON.parse(result.content[0]?.text ?? "null");
  if ("isError" in result && result.isError) {
    throw new Error(
      `${toolName} failed: ${JSON.stringify({ request: args, response: parsed })}`,
    );
  }
  const decoded =
    toolName === "discover_battle_acts"
      ? Schema.decodeUnknownSync(BattleSessionOutputSchema)(parsed)
      : Schema.decodeUnknownSync(BattleResolutionOutputSchema)(parsed);
  // The tool-name branch above selects the same output schema encoded by
  // BattleToolOutputByName; TypeScript cannot preserve that generic correlation.
  return decoded as BattleToolOutputByName[Name];
}

function startBattleRight(
  _root: Root,
  combatants: readonly BattleCreatureInit[],
): BattleRuntimeSession {
  const result = startBattle({
    battleId: battleId(`battle:${crypto.randomUUID()}`),
    combatants,
  });
  if (Result.isFailure(result))
    throw new Error(battleInitializationIssueMessage(result.failure));
  return result.success;
}

function statBlock(
  root: Root,
  input: {
    readonly combatantId: ReturnType<typeof combatantId>;
    readonly displayName?: string;
    readonly initiative: number;
    readonly creatureType?: "beast";
  },
): AuthoredStatBlockBattleInitInput {
  const statBlock = assertStatBlockForTest(
    root.statBlockCatalog,
    statBlockId("stat_block_goblin_warrior"),
  );
  const battleStatBlock =
    input.creatureType === undefined
      ? statBlock
      : {
          ...statBlock,
          statBlock: {
            ...statBlock.statBlock,
            creatureType: input.creatureType,
          },
        };
  return {
    combatantId: input.combatantId,
    unitCatalog: root.unitLibrary,
    statBlock:
      input.displayName === undefined
        ? battleStatBlock
        : { ...battleStatBlock, name: input.displayName },
    initiative: initiativeScore(input.initiative),
    currentHp: Hp(10),
    tempHp: Hp(0),
    ammunitionStocks: [battleAmmunitionStock("arrow", 20)],
    conditions: [],
  };
}

function finalizeBattleFixtureSheet(
  root: Root,
  className: "ranger" | "warlock",
  level: number,
) {
  const draft = completeSupportedProgressionDraft({
    draftId: `draft:vex-continuation-${className}`,
    unitLibrary: root.unitLibrary,
    progression: testProgression(
      root.unitLibrary,
      authoredUnitId(`class_${className}`),
      level,
    ),
  });
  root.sessionStore.drafts.set(draft.draftId, draft);
  const finalized = handleToolCall(root, "finalize_character", {
    draftId: draft.draftId,
  });
  expect(finalized).not.toHaveProperty("isError", true);
  const sheet = root.sessionStore.characters.get(
    characterIdFromDraftId(draft.draftId),
  );
  if (sheet?.tag !== "available") {
    throw new Error(`Expected a finalized ${className} Sheet.`);
  }
  return sheet;
}

function character(
  root: Root,
  input: {
    readonly combatantId: ReturnType<typeof combatantId>;
    readonly characterId?: CharacterCreatureInit["characterId"];
    readonly displayName?: string;
    readonly initiative: number;
    readonly classLevels?: CharacterBattleClassLevelInits;
    readonly characterUnitRefs?: readonly BattleUnitRef[];
    readonly unitFeatures?: CharacterCreatureInit["unitFeatures"];
    readonly weaponMasteries?: CharacterCreatureInit["weaponMasteries"];
    readonly selectedLoadout?: CharacterCreatureInit["selectedLoadout"];
    readonly armorClass?: ReturnType<typeof defaultArmorClassState>;
    readonly attack?: CharacterWeaponAttackActionOption | null;
    readonly resources?: CharacterCreatureInit["resources"];
    readonly spellcasting?: CharacterCreatureInit["spellcasting"];
    readonly invocationFeatures?: CharacterCreatureInit["invocationFeatures"];
    readonly omitWeaponPresentationSources?: boolean;
  },
): BattleCreatureInit {
  const attack =
    input.attack === undefined
      ? weaponAttack(root, "weapon_longsword", "str", 3)
      : input.attack;
  const selectedLoadout: CharacterCreatureInit["selectedLoadout"] =
    input.selectedLoadout ??
    (attack === null
      ? {}
      : {
          weapon: {
            itemId: battleObjectId(`main:${attack.weapon.weaponUnitId}`),
            unitId: attack.weapon.weaponUnitId,
            grip: "one_handed",
          },
        });
  const reconciledAttack =
    attack === null
      ? attack
      : reconcileMcpCharacterWeaponAttack(
          root,
          attack,
          selectedLoadout.weapon,
          input.weaponMasteries,
        );
  const ac = {
    ...(input.armorClass ?? defaultArmorClassState()),
    ...loadoutHandUses({
      holdsShield: selectedLoadout.shield !== undefined,
      holdsOffHandWeapon: selectedLoadout.offHandWeapon !== undefined,
      mainWeaponGrip: selectedLoadout.weapon?.grip,
    }),
  };
  const characterUnitRefs = [...(input.characterUnitRefs ?? [])];
  if (input.omitWeaponPresentationSources !== true) {
    for (const weaponUnitId of [attack?.weapon.weaponUnitId].filter(
      (id) => id !== undefined,
    )) {
      if (characterUnitRefs.some((ref) => ref.unit.id === weaponUnitId)) {
        continue;
      }
      const unit = root.unitLibrary.requireUnit(weaponUnitId);
      if (unit.kind !== "weapon") {
        throw new Error(`Expected weapon Unit: ${weaponUnitId}`);
      }
      characterUnitRefs.push({ unit, supportProfiles: [] });
    }
  }
  return {
    combatantId: input.combatantId,
    displayName: input.displayName ?? "Fighter",
    initiative: initiativeScore(input.initiative),
    creatureInit: {
      kind: "character",
      ammunitionStocks: [],
      characterId:
        input.characterId ?? characterId(`${input.combatantId}-character`),
      characterUnitRefs,
      unitFeatures: input.unitFeatures ?? [],
      invocationFeatures: input.invocationFeatures ?? [],
      classLevels: input.classLevels ?? [
        {
          className:
            input.spellcasting?.spellcastingSource.tag === "classSpellcasting"
              ? input.spellcasting.spellcastingSource.className
              : "fighter",
          level: 1,
        },
      ],
      knownLanguages: ["Common"],
      d20Statistics: {
        abilityScores: {
          str: 16,
          dex: 14,
          con: 14,
          int: 10,
          wis: 12,
          cha: 10,
        },
        savingThrowProficiencies: ["str", "con"],
        skillProficiencies: [],
        skillExpertise: [],
      },
      armorClass: ac,
      size: "medium",
      speed: { walkFeet: movementFeet(30) },
      currentHp: Hp(12),
      maxHp: Hp(12),
      tempHp: Hp(0),
      selectedLoadout,
      weaponMasteries: input.weaponMasteries ?? [],
      attack: reconciledAttack,
      unarmedStrike: {
        kind: "unarmedStrike",
        effect: {
          kind: "damage",
          damage: {
            kind: "mechanicalReplacement",
            dice: 1,
            dieSize: 6,
            damageType: "bludgeoning",
          },
        },
        attackAbility: "dex",
        attackAbilityModifier: abilityModifier(3),
        attackBonus: attackBonus(5),
        damageAbilityModifier: abilityModifier(3),
      },
      ...(input.resources === undefined ? {} : { resources: input.resources }),
      ...(input.spellcasting === undefined
        ? {}
        : { spellcasting: input.spellcasting }),
    },
  };
}

function weaponAttack(
  root: Root,
  weaponId: string,
  ability: "str" | "dex" | "cha",
  mod: number,
): CharacterWeaponAttackActionOption {
  const weapon = root.unitLibrary.requireUnit(weaponId);
  if (weapon.kind !== "weapon")
    throw new Error(`Expected weapon Unit: ${weaponId}`);
  const definition = admitWeaponDefinition({
    weapon,
    unitCatalog: root.unitLibrary,
  });
  if (definition.tag === "rejected") {
    throw new Error(definition.issues.map(({ message }) => message).join(" "));
  }
  const bound = bindCharacterWeaponAttackExecutionWeapon({
    weaponUnitId: weapon.id,
    definition,
    objectId: battleObjectId(`main:${weapon.id}`),
    weaponMasteries: [],
  });
  if (Result.isFailure(bound)) {
    throw new Error(bound.failure.map(({ message }) => message).join(" "));
  }
  return {
    kind: "weapon",
    ...bound.success,
    ability,
    abilityModifier: abilityModifier(mod),
    attackBonus: attackBonus(mod + 2),
    damageAbilityModifier: abilityModifier(mod),
  };
}

function retainedVexHordeAttack(root: Root) {
  const { battle } = Result.getOrThrow(retainPlaySessionContinuation(root));
  if (battle.tag !== "activeBattle" || battle.battle.pending === null) {
    throw new Error("Expected a pending Horde Breaker attack.");
  }
  const { pending, sessions } = battle.battle;
  const mark = sessions[pending.currentSession]?.state.combatants
    .get(fighterId)
    ?.activeEffects.find(
      (effect) =>
        effect.kind === "vexNextAttackRoll" && effect.targetId === goblinId,
    );
  return { mark, pending };
}

function vexAgainst(root: Root, targetId: ReturnType<typeof combatantId>) {
  return root.sessionStore.battleSession?.state.combatants
    .get(fighterId)
    ?.activeEffects.find(
      (effect) =>
        effect.kind === "vexNextAttackRoll" && effect.targetId === targetId,
    );
}

const SYNTHETIC_GRAZE_WEAPON_NAME = "Synthetic Graze Weapon";

/** A mastery record with the support profiles Battle admits for it. */
function admittedMasteryUnitRef(
  root: ReturnType<typeof createMcpPlaySessionRoot>,
  unitId: string,
): BattleUnitRef {
  const unit = root.unitLibrary.requireUnit(unitId);
  const ref = battleUnitRefWithSupportProfiles({
    unit,
    unitRef: { unitId: unit.id },
  });
  if (Result.isFailure(ref)) throw new Error(ref.failure.message);
  return ref.success;
}

function syntheticGrazeWeaponUnit(
  root: Root,
): Extract<UnitRecord, { readonly kind: "weapon" }> {
  const greataxe = root.unitLibrary.requireUnit("weapon_greataxe");
  const weapon = decodeUnitRecordSync({
    ...greataxe,
    id: authoredUnitId("synthetic:mcp-graze-weapon"),
    name: SYNTHETIC_GRAZE_WEAPON_NAME,
    masteryUnitId: authoredUnitId("mastery_graze"),
    provenance: {
      kind: "synthetic-test",
      section: "MCP Graze weapon fixture",
    },
  });
  if (weapon.kind !== "weapon") {
    throw new Error("Expected the synthetic Graze weapon Unit.");
  }
  return weapon;
}

function grazeCharacter(
  root: Root,
  weapon: Extract<UnitRecord, { readonly kind: "weapon" }>,
  input: {
    readonly initiative: number;
    readonly classLevels?: CharacterBattleClassLevelInits;
    readonly unitRefs?: readonly BattleUnitRef[];
  },
): BattleCreatureInit {
  return character(root, {
    combatantId: fighterId,
    initiative: input.initiative,
    ...(input.classLevels === undefined
      ? {}
      : { classLevels: input.classLevels }),
    attack: syntheticGrazeWeaponAttack(root, weapon),
    selectedLoadout: {
      weapon: {
        itemId: battleObjectId(`main:${weapon.id}`),
        unitId: weapon.id,
        grip: "two_handed",
      },
    },
    characterUnitRefs: [
      { unit: weapon, supportProfiles: [] },
      admittedMasteryUnitRef(root, "mastery_graze"),
      ...(input.unitRefs ?? []),
    ],
    weaponMasteries: [{ weaponUnitId: weapon.id }],
  });
}

function syntheticGrazeWeaponAttack(
  root: Root,
  weapon: Extract<UnitRecord, { readonly kind: "weapon" }>,
): CharacterWeaponAttackActionOption {
  const definition = admitWeaponDefinition({
    weapon,
    unitCatalog: root.unitLibrary,
  });
  if (definition.tag === "rejected") {
    throw new Error(definition.issues.map(({ message }) => message).join(" "));
  }
  const bound = bindCharacterWeaponAttackExecutionWeapon({
    weaponUnitId: weapon.id,
    definition,
    objectId: battleObjectId(`main:${weapon.id}`),
    weaponMasteries: [{ weaponUnitId: weapon.id }],
  });
  if (Result.isFailure(bound)) {
    throw new Error(bound.failure.map(({ message }) => message).join(" "));
  }
  return {
    kind: "weapon",
    ...bound.success,
    ability: "str",
    abilityModifier: abilityModifier(3),
    attackBonus: attackBonus(5),
    damageAbilityModifier: abilityModifier(3),
  };
}

function reconcileMcpCharacterWeaponAttack(
  root: Root,
  attack: CharacterWeaponAttackActionOption,
  loadoutWeapon:
    | NonNullable<CharacterCreatureInit["selectedLoadout"]["weapon"]>
    | undefined,
  weaponMasteries: CharacterCreatureInit["weaponMasteries"] | undefined,
): CharacterWeaponAttackActionOption {
  const loadoutObjectId =
    loadoutWeapon === undefined
      ? attack.weaponObjectId
      : battleObjectId(loadoutWeapon.itemId);
  const masteryIsSelected =
    weaponMasteries === undefined
      ? "masteryProperty" in attack.weapon
      : weaponMasteries.some(
          (mastery) => mastery.weaponUnitId === attack.weapon.weaponUnitId,
        );
  if (!masteryIsSelected) {
    const weapon =
      "masteryProperty" in attack.weapon
        ? (({ masteryProperty: _property, ...withoutMastery }) =>
            withoutMastery)(attack.weapon)
        : attack.weapon;
    return { ...attack, weapon, weaponObjectId: loadoutObjectId };
  }
  if ("masteryProperty" in attack.weapon) {
    return { ...attack, weaponObjectId: loadoutObjectId };
  }
  const weapon = root.unitLibrary.requireUnit(attack.weapon.weaponUnitId);
  if (weapon.kind !== "weapon") {
    throw new Error(`Expected weapon Unit: ${attack.weapon.weaponUnitId}`);
  }
  const definition = admitWeaponDefinition({
    weapon,
    unitCatalog: root.unitLibrary,
  });
  if (definition.tag === "rejected") {
    throw new Error(definition.issues.map(({ message }) => message).join(" "));
  }
  const bound = bindCharacterWeaponAttackExecutionWeapon({
    weaponUnitId: weapon.id,
    definition,
    objectId: loadoutObjectId,
    weaponMasteries: [{ weaponUnitId: weapon.id }],
  });
  if (Result.isFailure(bound)) {
    throw new Error(bound.failure.map(({ message }) => message).join(" "));
  }
  const admitted = bound.success;
  return {
    ...attack,
    weapon: admitted.weapon,
    weaponObjectId: loadoutObjectId,
  };
}

function spellcasting(
  root: Root,
  input: {
    readonly sourceClassName: "sorcerer" | "ranger" | "warlock" | "wizard";
    readonly abilityModifier: number;
    readonly cantrips?: readonly string[];
    readonly preparedSpells?: readonly string[];
    readonly featurePreparedSpells?: readonly {
      readonly sourceUnitId: string;
      readonly spellId: string;
    }[];
    readonly spellbookRitualSpellAccesses?: readonly {
      readonly tag: "spellbookRitual";
      readonly spellId: string;
      readonly featureUnitId: string;
    }[];
    readonly bookOfShadowsSpellAccesses?: readonly {
      readonly tag: "bookOfShadows";
      readonly bookPresence: { readonly tag: "onPerson" | "notOnPerson" };
      readonly cantrips: readonly [string, string, string];
      readonly ritualSpells: readonly [string, string];
      readonly spellcastingFocus: "book_of_shadows";
    }[];
    readonly invocationSpellAccesses?: readonly {
      readonly tag:
        | "armorOfShadowsMageArmor"
        | "pactOfTheChainSpawnedCompanion";
      readonly spellId: string;
    }[];
    readonly slots?: readonly {
      readonly spellLevel: number;
      readonly count: number;
    }[];
  },
): NonNullable<CharacterCreatureInit["spellcasting"]> {
  return {
    spellcastingSource: {
      tag: "classSpellcasting",
      className: input.sourceClassName,
      abilityModifier: input.abilityModifier,
    },
    proficiencyBonus: proficiencyBonus(2),
    canCastSpells: true,
    cantrips: (input.cantrips ?? []).map((id) => requireSpell(root, id)),
    preparedSpells: (input.preparedSpells ?? []).map((id) =>
      requireSpell(root, id),
    ),
    spellAccesses: [],
    featurePreparedSpells: (input.featurePreparedSpells ?? []).map((entry) => ({
      sourceUnitId: authoredUnitId(entry.sourceUnitId),
      spell: requireSpell(root, entry.spellId),
    })),
    spellbookRitualSpellAccesses: (
      input.spellbookRitualSpellAccesses ?? []
    ).map((entry) => ({
      tag: entry.tag,
      spell: requireSpell(root, entry.spellId),
      featureUnitId: authoredUnitId(entry.featureUnitId),
    })),
    bookOfShadowsSpellAccesses: (input.bookOfShadowsSpellAccesses ?? []).map(
      (entry) => ({
        tag: entry.tag,
        bookPresence: entry.bookPresence,
        cantrips: [
          requireSpell(root, entry.cantrips[0]),
          requireSpell(root, entry.cantrips[1]),
          requireSpell(root, entry.cantrips[2]),
        ],
        ritualSpells: [
          requireSpell(root, entry.ritualSpells[0]),
          requireSpell(root, entry.ritualSpells[1]),
        ],
        spellcastingFocus: entry.spellcastingFocus,
      }),
    ),
    invocationSpellAccesses: (input.invocationSpellAccesses ?? []).map(
      (entry) => ({
        tag: entry.tag,
        spell: requireSpell(root, entry.spellId),
      }),
    ),
    spellSlots: (input.slots ?? []).map((slot) => ({
      spellLevel: spellSlotLevel(slot.spellLevel),
      count: resourceCount(slot.count),
    })),
  };
}

function requireSpell(root: Root, spellId: string): BattleSpell {
  const unit = root.unitLibrary.requireUnit(spellId);
  if (unit.kind !== "spell") {
    throw new Error(`Expected spell Unit: ${spellId}`);
  }
  return unit;
}

function requireAct(
  root: Root,
  label: string,
  attackName?: string,
  expectedSummary = `Take the Attack action with ${attackName}.`,
): ExecutableBattleAct {
  const discovered = call(root, "discover_battle_acts", {});
  const matchingActs = requireBattleActFrontier(discovered).acts.filter(
    (candidate) =>
      candidate.label === label &&
      (attackName === undefined ||
        (candidate.subject.tag === "action" &&
          "action" in candidate.subject &&
          candidate.subject.action === "attack" &&
          (!("statBlockDamageSelection" in candidate.subject) ||
            candidate.subject.statBlockDamageSelection === undefined ||
            (candidate.subject.statBlockDamageSelection.length > 0 &&
              candidate.subject.statBlockDamageSelection.every(
                ({ notation }) => notation === "rolled",
              ))) &&
          candidate.summary === expectedSummary)),
  );
  const [act] = matchingActs;
  if (
    matchingActs.length !== 1 ||
    act === undefined ||
    !hasProcedureRef(act.subject)
  ) {
    throw new Error(`Expected one MCP battle act: ${label}`);
  }
  return { ...act, subject: act.subject };
}

function requireSpellAct(root: Root, spellId: string): SpellBattleAct {
  const discovered = call(root, "discover_battle_acts", {});
  const act = requireBattleActFrontier(discovered).acts.find(
    (candidate) =>
      candidate.presentation?.kind === "spell" &&
      candidate.presentation.invocation?.spellId === spellId,
  );
  if (
    act === undefined ||
    act.presentation?.kind !== "spell" ||
    !hasProcedureRef(act.subject)
  ) {
    throw new Error(`Expected MCP spell act: ${spellId}`);
  }
  return { ...act, presentation: act.presentation, subject: act.subject };
}

function requireSpellActWithInvocationTag(
  root: Root,
  spellId: string,
  invocationTag: SpellBattleAct["presentation"]["invocation"]["tag"],
): SpellBattleAct {
  const discovered = call(root, "discover_battle_acts", {});
  const act = requireBattleActFrontier(discovered).acts.find(
    (candidate) =>
      candidate.presentation?.kind === "spell" &&
      candidate.presentation.invocation?.spellId === spellId &&
      candidate.presentation.invocation.tag === invocationTag,
  );
  if (
    act === undefined ||
    act.presentation?.kind !== "spell" ||
    !hasProcedureRef(act.subject)
  ) {
    throw new Error(
      `Expected MCP spell act ${spellId} with invocation ${invocationTag}.`,
    );
  }
  return { ...act, presentation: act.presentation, subject: act.subject };
}

function requireUnitAct(root: Root, unitId: string): ExecutableBattleAct {
  const discovered = call(root, "discover_battle_acts", {});
  const act = requireBattleActFrontier(discovered).acts.find(
    (candidate) =>
      candidate.presentation?.kind === "unit" &&
      candidate.presentation.unitId === unitId,
  );
  if (act === undefined || !hasProcedureRef(act.subject)) {
    throw new Error(`Expected MCP unit act: ${unitId}`);
  }
  return { ...act, subject: act.subject };
}

function requireMechanicalAct(
  root: Root,
  tag: string,
  action: string,
): ExecutableBattleAct {
  const discovered = call(root, "discover_battle_acts", {});
  const act = requireBattleActFrontier(discovered).acts.find(
    (candidate) =>
      candidate.subject?.tag === tag &&
      "action" in candidate.subject &&
      candidate.subject.action === action,
  );
  if (act === undefined || !hasProcedureRef(act.subject)) {
    throw new Error(`Expected MCP ${tag}.${action} act.`);
  }
  return { ...act, subject: act.subject };
}

function hasProcedureRef(
  subject: AvailableBattleAct["subject"],
): subject is ProcedureSubject {
  return "procedureRef" in subject;
}

function requireProcedureSubject(
  subject: AvailableBattleAct["subject"],
): ProcedureSubject {
  if (!hasProcedureRef(subject)) {
    throw new Error(`Expected executable battle subject: ${subject.tag}`);
  }
  return subject;
}

function spellProcedureRef(
  root: Root,
  actorId: ReturnType<typeof combatantId>,
  spellId: string,
  slotLevel?: number,
): string {
  const session = root.sessionStore.battleSession;
  if (session === null) {
    throw new Error("Expected an active battle session.");
  }
  const actor = session.state.combatants.get(actorId);
  if (actor?.origin.kind !== "character") {
    throw new Error(`Expected character spell owner: ${actorId}`);
  }
  const presentation = battleAdmittedSpellPresentations(session).find(
    (candidate) =>
      candidate.invocation.spellId === spellId &&
      (slotLevel === undefined ||
        (candidate.invocation.tag === "spellSlot" &&
          Number(candidate.invocation.slotLevel) === slotLevel)),
  );
  if (presentation === undefined) {
    throw new Error(`Expected admitted spell procedure: ${spellId}`);
  }
  return presentation.procedureRef;
}

function resourcePoolRefForUnit(
  root: Root,
  actorId: ReturnType<typeof combatantId>,
  unitId: string,
): string {
  const session = root.sessionStore.battleSession;
  if (session === null) {
    throw new Error("Expected active battle session.");
  }
  const actor = session.state.combatants.get(actorId);
  if (actor?.origin.kind !== "character") {
    throw new Error(`Expected character resource owner: ${actorId}`);
  }
  const matchingOwnership = session.context.characters
    .get(actorId)
    ?.resourceOwnership.filter((candidate) => candidate.unit.id === unitId);
  const [ownership] = matchingOwnership ?? [];
  if (matchingOwnership?.length !== 1 || ownership === undefined) {
    throw new Error(`Expected one admitted unit resource owner: ${unitId}`);
  }
  const resource = actor.origin.resources.find(
    (candidate) => candidate.resourcePoolRef === ownership.resourcePoolRef,
  );
  if (resource === undefined) {
    throw new Error(`Expected mechanical resource owned by unit: ${unitId}`);
  }
  return resource.resourcePoolRef;
}

function requireHole<
  const Holes extends readonly BattleHole[],
  const Kind extends Holes[number]["kind"],
>(holes: Holes, kind: Kind): Extract<Holes[number], { readonly kind: Kind }> {
  const hole = holes.find(
    (candidate): candidate is Extract<Holes[number], { readonly kind: Kind }> =>
      candidate.kind === kind,
  );
  if (hole === undefined) throw new Error(`Expected MCP hole: ${kind}`);
  return hole;
}

function attackTargetFill(
  holeId: string,
  actorId: string,
  targetId: string,
  attack: ProcedureSubject,
  cleaveTargetFact?: { readonly firstTargetId: string },
) {
  const statBlockDamageSelection =
    "statBlockDamageSelection" in attack
      ? attack.statBlockDamageSelection
      : undefined;
  const selection = {
    procedureRef: attack.procedureRef,
    ...(!("attackAbility" in attack) || attack.attackAbility === undefined
      ? {}
      : { attackAbility: attack.attackAbility }),
    ...(!("attackDamageType" in attack) || attack.attackDamageType === undefined
      ? {}
      : { attackDamageType: attack.attackDamageType }),
    ...(statBlockDamageSelection === undefined
      ? {}
      : { statBlockDamageSelection }),
  };
  return {
    kind: "targetChoice",
    holeId,
    value: targetId,
    spatialFacts: [
      {
        kind: "attackTargetDistance",
        actorId,
        targetId,
        distanceFeet: movementFeet(5),
        ...selection,
      },
      ...(cleaveTargetFact === undefined
        ? []
        : [
            {
              kind: "cleaveSecondTargetWithin5FeetOfFirstTarget",
              attackerId: actorId,
              firstTargetId: cleaveTargetFact.firstTargetId,
              secondTargetId: targetId,
            },
          ]),
    ],
  };
}

function spellTargetFill(
  holeId: string,
  casterId: string,
  targetId: string,
  sourceProcedureRef: string,
  distanceFeet?: number,
  additionalSpatialFacts: readonly object[] = [],
) {
  return {
    kind: "targetChoice",
    holeId,
    value: targetId,
    spatialFacts: [
      {
        kind: "spellTarget",
        casterId,
        targetId,
        sourceProcedureRef,
        ...(distanceFeet === undefined ? {} : { distanceFeet }),
      },
      ...(additionalSpatialFacts.length === 0 && distanceFeet !== undefined
        ? [
            {
              kind: "rangedAttackEnemyProximity",
              attackerId: casterId,
              procedureRef: sourceProcedureRef,
              enemies: [],
            },
          ]
        : []),
      ...additionalSpatialFacts,
    ],
  };
}

function attackRollFill(
  holeId: string,
  total: number,
  naturalD20: number,
  rollMode?: string,
) {
  const d20TestRoll =
    rollMode === "advantage" || rollMode === "disadvantage"
      ? {
          tag: "multiple" as const,
          first: naturalD20,
          second: naturalD20,
          rollMode,
        }
      : {
          tag: "single" as const,
          naturalD20,
        };
  return {
    kind: "attackRoll",
    holeId,
    value: {
      total,
      d20TestRoll,
    },
  };
}

function rolledDiceFill(
  holeId: string,
  groups: readonly (readonly number[])[],
) {
  return {
    kind: "rolledDice",
    holeId,
    value: groups.map((results) => ({ results })),
  };
}

function resolveAttackThroughRoll(
  root: Root,
  attackName: string,
  targetId: string,
  total: number,
  naturalD20: number,
): BattleResolutionOutput {
  const act = requireAct(root, "Attack", attackName);
  const afterTarget = call(root, "fill_battle_hole", {
    subject: act.subject,
    fill: asSent(
      root,
      attackTargetFill(
        "battle:attack:target",
        "fighter",
        targetId,
        act.subject,
      ),
    ),
  });
  const attackRoll = requireHole(
    requireBattleHoles(afterTarget).holes,
    "attackRoll",
  );
  return call(root, "fill_battle_hole", {
    subject: act.subject,
    fill: asSent(
      root,
      attackRollFill(attackRoll.holeId, total, naturalD20, attackRoll.rollMode),
    ),
  });
}

function resolveAttack(
  root: Root,
  attackName: string,
  targetId: string,
  total: number,
  naturalD20: number,
  damageGroups: readonly (readonly number[])[],
): BattleResolutionOutput {
  const afterRoll = resolveAttackThroughRoll(
    root,
    attackName,
    targetId,
    total,
    naturalD20,
  );
  const damage = requireHole(requireBattleHoles(afterRoll).holes, "rolledDice");
  return call(root, "fill_battle_hole", {
    subject: requireBattleHoles(afterRoll).replaySubject,
    fill: asSent(root, rolledDiceFill(damage.holeId, damageGroups)),
  });
}
