// UNIT-IDENTITY-EVIDENCE: selected-identity-replay SUR-009 vampiric_touch
// UNIT-IDENTITY-REPLAY: SUR-009 vampiric_touch doReplayUpcastSiphoningRepeat
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SUR-009 vampiric_touch
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SIPHONING_ATTACK_REPEAT
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-siphoning-attack-repeat
import { damageSourceFactsAsAsked } from "./damage-source-facts.test-support.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import { unitId } from "@dnd/shared/game-facts";
import {
  classLevel,
  DieRollResult,
  proficiencyBonus,
  resourceCount,
} from "@dnd/shared/types";
import {
  QUICKENED_METAMAGIC_EFFECT_KIND,
  QUICKENED_SPELL_METAMAGIC_SELECTION,
  SEEKING_METAMAGIC_EFFECT_KIND,
} from "./battle-reducer/metamagic.ts";
import { characterBattleResourceIsPointPool } from "./index.ts";
import { resolveBattleRuntimeSubject } from "./battle-session-execution.ts";
import { Result } from "effect";
import { expect, test } from "vitest";
import {
  battlePendingTransactionEnvelopeForSession,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  battleId,
  characterSeed,
  unitLibrary,
  secondWizardId,
  wizardId,
  targetFill,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  discoverBattleActs,
  findAct,
  cantripSpellInvocationRef,
  statBlockCreatureInit,
  startBattleSessionRight,
  fighterId,
  goblinId,
  readyDeclarationFillForTest,
  attackTargetDistanceSpatialFact,
  movementFeet,
  movementFill,
  attackExecutionSelectionForSubjectForTest,
  statBlockAttackSubjectForTest,
  attackDamageDispositionFill,
  attackRollFill,
  damageRollFill,
  interruptDecisionFill,
  battleFrontierInterruptDecisionForState,
  battleObjectId,
  battleTablePositionId,
  characterBattleFeatureInitForTest,
  combatantId,
  findHole,
  reactionModifierChoice,
  reactionModifierUnitRef,
  requireCharacterSpellProcedureRefForTest,
  spellSlotInvocationRef,
  cuttingWordsDamageOnlyUnit,
  cuttingWordsResource,
  longbowWeaponMasterySelections,
  testDaggerAttack,
  testRangedCleaveLongbowAttack,
  testRangedCleaveLongbowUnitRef,
  testShortswordAttack,
  uncannyDodgeUnit,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { optionalProperty } from "./optional-property.ts";
import { battleAmmunitionStock } from "./battle-ammunition.ts";
import { attackFillsForAttackHitReplay } from "./battle-reducer/attack-damage-events.ts";
import { battleContinuationFillEquals } from "./battle-reducer/battle-fill-equality.ts";
import { ATTACK_TARGET_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import type {
  BattleSubject,
  ReadiedAttackWeaponChange,
} from "./battle-subjects.ts";
import type { BattleFill } from "./battle-state-execution.ts";
import { weaponDropPositionHole } from "./battle-reducer/attack-weapon-change.ts";
import { battleGroundObjectState } from "./battle-reducer/object-custody-queries.ts";
import { loadoutWeaponIsStowed } from "./battle-reducer/character-effective-loadout.ts";
import type { CombatantId } from "./identity.ts";
import type { BattleRuntimeSession } from "./index.ts";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { admittedWeaponMasteryUnitRef, testLibraryWeaponAttack, triggeredUseDecisionFill } from "./battle-runtime.test-support.ts";
import { savingThrowOutcomeFill } from "./unit-profile-admission-spell-fill.test-support.ts";

const dropPositionId = battleTablePositionId("dropped-after-readied-attack");
const offHandDaggerId = battleObjectId("off:weapon_dagger");

type TransactionOperation = Parameters<
  typeof settleBattleRuntimeTransaction
>[0]["operation"];

/**
 * Drives one session through `settleBattleRuntimeTransaction`, keeping the
 * session and the open transaction between operations.
 */
function transactionDriver(
  initial: BattleRuntimeSession,
  initialTransaction: Parameters<
    typeof settleBattleRuntimeTransaction
  >[0]["transaction"] = null,
) {
  let session = initial;
  let transaction = initialTransaction;
  const settle = (operation: TransactionOperation) => {
    const result = settleBattleRuntimeTransaction({
      session,
      transaction,
      operation,
    });
    if (result.tag === "needsHoles") {
      session = result.resolution.session;
      transaction = result.transaction;
    } else if (result.tag === "settled") {
      session = result.session;
      transaction = null;
    } else
      throw new Error(
        `Unexpected transaction result: ${
          "message" in result.resolution
            ? result.resolution.message
            : result.tag
        }`,
      );
    return result;
  };
  return {
    settle,
    /** What the operation would ask, leaving the battle as it is. */
    preview: (operation: TransactionOperation) =>
      settleBattleRuntimeTransaction({ session, transaction, operation }),
    subject: (value: BattleSubject, fills: readonly BattleFill[] = []) =>
      settle({ kind: "ordinarySubject", subject: value, fills }),
    session: () => session,
  };
}

function pendingFrontier(result: BattleRuntimeTransactionResult) {
  if (result.tag !== "needsHoles")
    throw new Error("Expected pending transaction");
  return result.resolution.envelope.frontier;
}

function targetSpatialFactsFill(
  targetId: CombatantId,
  selection: Parameters<typeof attackTargetDistanceSpatialFact>[2],
  distance: number,
): Extract<BattleFill, { readonly kind: "targetSpatialFacts" }> {
  return {
    kind: "targetSpatialFacts",
    holeId: ATTACK_TARGET_HOLE_ID,
    spatialFacts: [
      attackTargetDistanceSpatialFact(
        fighterId,
        targetId,
        selection,
        movementFeet(distance),
      ),
    ],
  };
}

function readyAttack(
  driver: ReturnType<typeof transactionDriver>,
  turnsToEnd: readonly CombatantId[],
  ammunitionMagicBonus?: 1 | 2 | 3,
) {
  const ready = { tag: "action", actorId: fighterId, action: "ready" } as const;
  const declarationFrontier = pendingFrontier(driver.subject(ready));
  const declaration =
    declarationFrontier.kind === "holes"
      ? declarationFrontier.holes[0]
      : undefined;
  if (declaration?.kind !== "readyDeclaration")
    throw new Error("Expected Ready declaration");
  const response = declaration.responseChoices.find(
    (choice) =>
      choice.kind === "attack" &&
      choice.selection.statBlockDamageSelection === undefined &&
      choice.selection.ammunitionMagicBonus === ammunitionMagicBonus,
  );
  if (response?.kind !== "attack") throw new Error("Expected attack response");
  driver.subject(ready, [
    readyDeclarationFillForTest(
      declaration,
      "When the opponent moves",
      response,
    ),
  ]);
  for (const actorId of turnsToEnd) {
    driver.subject({ tag: "runtimeCommand", actorId, command: "endTurn" });
  }
  return response;
}

function reportReadyAttackTrigger(
  driver: ReturnType<typeof transactionDriver>,
  triggerActorId: CombatantId,
  response: ReturnType<typeof readyAttack>,
) {
  const trigger = pendingFrontier(
    driver.subject({
      tag: "runtimeCommand",
      actorId: triggerActorId,
      command: "reportReadyTrigger",
      readiedActorId: fighterId,
    }),
  );
  if (trigger.kind !== "interruptDecision")
    throw new Error("Expected Ready trigger decision");
  return { response, triggerHole: trigger.decisionHole };
}

function readyAttackAndReportTrigger(
  driver: ReturnType<typeof transactionDriver>,
  turnsToEnd: readonly CombatantId[],
  triggerActorId: CombatantId,
) {
  return reportReadyAttackTrigger(
    driver,
    triggerActorId,
    readyAttack(driver, turnsToEnd),
  );
}

/** The question the release asks about its target, before anything answers it. */
function releaseTargetQuestion(
  driver: ReturnType<typeof transactionDriver>,
  readied: ReturnType<typeof readyAttackAndReportTrigger>,
  targetId: CombatantId,
) {
  const asked = pendingFrontier(
    driver.preview({
      kind: "interruptDecision",
      fill: interruptDecisionFill(readied.triggerHole, {
        kind: "resolve",
        responderId: fighterId,
        choice: {
          kind: "releaseReadiedAttack",
          targetId,
          procedureRef: readied.response.selection.procedureRef,
          fills: [],
        },
      }),
    }),
  );
  if (asked.kind !== "holes") throw new Error("Expected the target question.");
  return findHole(asked.holes, "targetChoice");
}

function releaseReadiedAttack(
  driver: ReturnType<typeof transactionDriver>,
  readied: ReturnType<typeof readyAttackAndReportTrigger>,
  targetId: CombatantId,
  spatialFill = targetSpatialFactsFill(targetId, readied.response.selection, 5),
  weaponChange?: ReadiedAttackWeaponChange,
) {
  const changeFills: BattleFill[] =
    weaponChange?.change.kind === "drop"
      ? [
          {
            kind: "weaponDropPosition",
            holeId: weaponDropPositionHole(
              fighterId,
              weaponChange.change.objectId,
            ).holeId,
            value: { positionId: dropPositionId },
          },
        ]
      : [];
  const released = pendingFrontier(
    driver.settle({
      kind: "interruptDecision",
      fill: interruptDecisionFill(readied.triggerHole, {
        kind: "resolve",
        responderId: fighterId,
        choice: {
          kind: "releaseReadiedAttack",
          targetId,
          procedureRef: readied.response.selection.procedureRef,
          ...(weaponChange === undefined ? {} : { weaponChange }),
          fills: [...changeFills, spatialFill],
        },
      }),
    }),
  );
  if (released.kind !== "holes") throw new Error("Expected attack roll");
  return released;
}

test("a fatal readied attack closes the dead actor's suspended procedure", () => {
  const reactorId = combatantId("opportunity-reactor");
  const driver = transactionDriver(
    startBattleSessionRight({
      battleId: battleId("fatal-readied-attack-transaction"),
      combatants: [
        characterSeed({ initiative: 30 }),
        statBlockCreatureInit({ combatantId: reactorId, initiative: 20 }),
        statBlockCreatureInit({ initiative: 10, currentHp: 1 }),
      ],
    }),
  );
  const response = readyAttack(driver, [fighterId, reactorId]);
  const move = {
    tag: "runtimeCommand",
    actorId: goblinId,
    command: "move",
  } as const;
  const movement = pendingFrontier(driver.subject(move));
  if (movement.kind !== "holes") throw new Error("Expected movement.");
  const opportunityAttack = statBlockAttackSubjectForTest(
    driver.session().state,
    reactorId,
    "Scimitar",
    "actions",
  );
  const interrupted = driver.subject(move, [
    movementFill(findHole(movement.holes, "movement"), {
      distanceFeet: 5,
      provokedOpportunityAttacks: [
        {
          reactorId,
          distanceFeet: movementFeet(5),
          ...attackExecutionSelectionForSubjectForTest(opportunityAttack),
        },
      ],
    }),
  ]);
  expect(pendingFrontier(interrupted)).toMatchObject({
    kind: "interruptDecision",
    decisionHole: { trigger: "opportunityAttack" },
  });
  if (interrupted.tag !== "needsHoles")
    throw new Error("Expected an owned movement interrupt.");
  const saved = retainBattleRuntimeContinuation(
    interrupted.resolution.session,
    interrupted.transaction,
  );
  if (Result.isFailure(saved)) throw new Error(saved.failure);
  const [link, ...remaining] = saved.success.checkpointLinks;
  if (link === undefined)
    throw new Error("Expected a saved interrupt checkpoint.");
  for (const [checkpointLinks, message] of [
    [
      [{ ...link, identity: -1 }, ...remaining],
      "A saved interrupt identity ordinal is invalid.",
    ],
    [
      [link, link, ...remaining],
      "A saved interrupt checkpoint has duplicate ownership.",
    ],
    [
      [{ ...link, frame: Number.MAX_SAFE_INTEGER }, ...remaining],
      "A saved interrupt checkpoint reference is absent.",
    ],
    [remaining, "Saved interrupt checkpoint identity is missing."],
  ] as const) {
    expect(
      restoreBattleRuntimeContinuation({ ...saved.success, checkpointLinks }),
    ).toEqual(Result.fail(message));
  }
  const readied = reportReadyAttackTrigger(driver, goblinId, response);
  const attack = releaseReadiedAttack(driver, readied, goblinId);
  const damage = pendingFrontier(
    driver.subject(attack.replaySubject, [
      attackRollFill(findHole(attack.holes, "attackRoll"), {
        total: 20,
        naturalD20: 15,
      }),
    ]),
  );
  if (damage.kind !== "holes") throw new Error("Expected damage roll");
  const disposition = pendingFrontier(
    driver.subject(damage.replaySubject, [
      damageRollFill(findHole(damage.holes, "rolledDice"), 6),
    ]),
  );
  if (disposition.kind !== "holes")
    throw new Error("Expected damage disposition");
  // The dead Goblin leaves no one's reach, so its move's own Opportunity Attack
  // is not asked for again.
  const result = driver.subject(disposition.replaySubject, [
    attackDamageDispositionFill(
      findHole(disposition.holes, "attackDamageDisposition"),
      { kind: "ordinaryDamage" },
    ),
  ]);
  expect(result).toMatchObject({
    tag: "settled",
    resolution: {
      envelope: {
        checkpoint: { currentActorId: fighterId, round: 2 },
        frontier: { kind: "acts" },
      },
    },
  });
  expect(driver.session().state.subjectResolutionPhase).toEqual({
    kind: "subjectSelection",
  });
});

test("readied attack transaction retains spatial evidence exactly once across attack and damage", () => {
  const driver = transactionDriver(
    startBattleSessionRight({
      battleId: battleId("readied-attack-transaction"),
      combatants: [
        characterSeed({ initiative: 20 }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    }),
  );
  const readied = readyAttackAndReportTrigger(driver, [fighterId], goblinId);
  const attackFrontier = releaseReadiedAttack(driver, readied, goblinId);
  const attackRollHole = findHole(attackFrontier.holes, "attackRoll");
  const spatial = (distance: number) =>
    targetSpatialFactsFill(goblinId, readied.response.selection, distance);
  const observedRoll = attackRollFill(attackRollHole, {
    total: 30,
    naturalD20: 15,
  });
  // Direct owner callers must not replace an admitted distance. Transaction
  // replay supplies the exact retained fill; both paths share native validation.
  const conflict = resolveBattleRuntimeSubject({
    session: driver.session(),
    subject: attackFrontier.replaySubject,
    fills: [spatial(10), observedRoll],
  });
  expect(conflict.tag).toBe("invalid");
  const duplicate = resolveBattleRuntimeSubject({
    session: driver.session(),
    subject: attackFrontier.replaySubject,
    fills: [spatial(5), spatial(5), observedRoll],
  });
  expect(duplicate.tag).toBe("invalid");
  const exactReplay = resolveBattleRuntimeSubject({
    session: driver.session(),
    subject: attackFrontier.replaySubject,
    fills: [spatial(5), observedRoll],
  });
  expect(exactReplay.tag).toBe("needsHoles");
  const damageFrontier = pendingFrontier(
    driver.subject(attackFrontier.replaySubject, [
      attackRollFill(attackRollHole, { total: 30, naturalD20: 15 }),
    ]),
  );
  if (damageFrontier.kind !== "holes") throw new Error("Expected damage roll");
  const finished = driver.subject(damageFrontier.replaySubject, [
    damageRollFill(findHole(damageFrontier.holes, "rolledDice"), 1),
  ]);
  expect(finished.tag).toBe("settled");
  const session = driver.session();
  expect(session.state.combatants.get(fighterId)?.reactionAvailable).toBe(
    false,
  );
  expect(session.state.readiedResponses.has(fighterId)).toBe(false);
});

test.each([
  ["without a weapon change", undefined],
  [
    "then stows the bow",
    {
      timing: "afterAttack",
      change: { kind: "stow", objectId: battleObjectId("main:weapon_longbow") },
    },
  ],
] as const)(
  "a readied shot fires the last +1 arrow, %s",
  (_label, weaponChange) => {
    const driver = transactionDriver(
      startBattleSessionRight({
        battleId: battleId("readied-magic-arrow"),
        combatants: [
          characterSeed({
            initiative: 20,
            characterUnitRefs: [testRangedCleaveLongbowUnitRef()],
            attack: testRangedCleaveLongbowAttack(),
            weaponMasteries: longbowWeaponMasterySelections(),
            ammunitionStocks: [
              battleAmmunitionStock("arrow", 20),
              battleAmmunitionStock("arrow", 1, {
                kind: "bonusTemplate",
                templateUnitId: unitId("magic_item_ammunition_1_2_or_3"),
                variantId: "magic_item_ammunition_plus_1",
                bonus: 1,
              }),
            ],
            selectedLoadout: {
              weapon: {
                itemId: battleObjectId("main:weapon_longbow"),
                unitId: unitId("weapon_longbow"),
                grip: "two_handed",
              },
            },
          }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      }),
    );
    const arrowsLeft = () =>
      driver
        .session()
        .state.combatants.get(fighterId)
        ?.ammunitionStocks.map(({ remaining }) => Number(remaining));
    const response = readyAttack(driver, [fighterId], 1);
    const readied = reportReadyAttackTrigger(driver, goblinId, response);
    expect(arrowsLeft()).toEqual([20, 1]);
    const spatial = targetSpatialFactsFill(goblinId, response.selection, 30);
    const attack = releaseReadiedAttack(
      driver,
      readied,
      goblinId,
      {
        ...spatial,
        spatialFacts: [
          ...spatial.spatialFacts,
          {
            kind: "rangedAttackEnemyProximity",
            attackerId: fighterId,
            procedureRef: response.selection.procedureRef,
            enemies: [],
          },
        ],
      },
      weaponChange,
    );
    const roll = findHole(attack.holes, "attackRoll");
    const damage = pendingFrontier(
      driver.subject(attack.replaySubject, [
        attackRollFill(roll, {
          total: 20,
          naturalD20: 15,
          ...optionalProperty("rollMode", roll.rollMode),
        }),
      ]),
    );
    if (damage.kind !== "holes") throw new Error("Expected damage roll");
    expect(arrowsLeft()).toEqual([20, 0]);
    const hpBefore = driver.session().state.combatants.get(goblinId)?.hp;
    expect(
      driver.subject(damage.replaySubject, [
        damageRollFill(findHole(damage.holes, "rolledDice"), 1),
      ]).tag,
    ).toBe("settled");
    // 1 on the bow's die, Dexterity +3 and the arrow's +1.
    expect(
      Number(hpBefore) -
        Number(driver.session().state.combatants.get(goblinId)?.hp),
    ).toBe(5);
    expect(arrowsLeft()).toEqual([20, 0]);
  },
);

test("direct readied attack continuation accepts reordered facts but rejects replacements and duplicates", () => {
  const driver = transactionDriver(
    startBattleSessionRight({
      battleId: battleId("readied-attack-spatial-replay"),
      combatants: [
        characterSeed({ initiative: 20 }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    }),
  );
  const readied = readyAttackAndReportTrigger(driver, [fighterId], goblinId);
  const visibility = {
    kind: "attackTargetCannotSeeAttacker",
    attackerId: fighterId,
    targetId: goblinId,
  } as const;
  const spatial = (distance: number) => {
    const fill = targetSpatialFactsFill(
      goblinId,
      readied.response.selection,
      distance,
    );
    return { ...fill, spatialFacts: [...fill.spatialFacts, visibility] };
  };
  const attack = releaseReadiedAttack(driver, readied, goblinId, spatial(5));
  const observedRoll = attackRollFill(findHole(attack.holes, "attackRoll"), {
    total: 20,
    rollMode: "advantage",
    rolledD20s: { first: 15, second: 10 },
  });
  const original = spatial(5);
  const reordered = {
    ...original,
    spatialFacts: [...original.spatialFacts].reverse(),
  };
  for (const fills of [[], [spatial(5)], [reordered]]) {
    const result = resolveBattleRuntimeSubject({
      session: driver.session(),
      subject: attack.replaySubject,
      fills: [...fills, observedRoll],
    });
    expect(result.tag).toBe("needsHoles");
    if (result.tag !== "needsHoles")
      throw new Error("Expected pending damage roll");
    const frontier = result.envelope.frontier;
    if (frontier.kind !== "holes") throw new Error("Expected damage holes");
    expect(findHole(frontier.holes, "rolledDice").kind).toBe("rolledDice");
  }
  for (const fills of [
    [spatial(10)],
    [spatial(5), spatial(5)],
    [original, reordered],
  ]) {
    const result = resolveBattleRuntimeSubject({
      session: driver.session(),
      subject: attack.replaySubject,
      fills: [...fills, observedRoll],
    });
    expect(result.tag).toBe("invalid");
    if (result.tag !== "invalid")
      throw new Error("Expected spatial fill rejection");
    expect(result.message).toBe(
      "Attack target spatial facts were filled twice.",
    );
  }
});

/**
 * A Fighter readies a Dagger attack for when a level 5 Rogue moves, releases
 * it at the Rogue, and hits. The Rogue's Uncanny Dodge Reaction is offered on
 * the hit; `rogueAnswer` uses it or declines it. Returns the Hit Points the
 * Rogue loses to a damage roll of 4.
 */
function readiedDaggerHitOnUncannyDodgeRogue(
  rogueAnswer: "useUncannyDodge" | "decline",
  weaponChange?: ReadiedAttackWeaponChange,
) {
  const rogueId = combatantId("readied-attack-rogue");
  const driver = transactionDriver(
    startBattleSessionRight({
      battleId: battleId("readied-attack-hit-reaction"),
      combatants: [
        characterSeed({
          initiative: 20,
          attack: testDaggerAttack(),
          offHandAttack: {
            ...testDaggerAttack(),
            weaponObjectId: offHandDaggerId,
          },
          selectedLoadout: {
            weapon: {
              itemId: battleObjectId("main:weapon_dagger"),
              unitId: unitId("weapon_dagger"),
              grip: "one_handed",
            },
            offHandWeapon: {
              itemId: offHandDaggerId,
              unitId: unitId("weapon_dagger"),
            },
          },
        }),
        statBlockCreatureInit({ initiative: 15 }),
        characterSeed({
          combatantId: rogueId,
          displayName: "Rogue Target",
          initiative: 10,
          classLevels: [{ className: "rogue", level: 5 }],
          attack: null,
          unitFeatures: [
            characterBattleFeatureInitForTest(uncannyDodgeUnit(), [
              { className: "rogue", level: classLevel(5) },
            ]),
          ],
          characterUnitRefs: [reactionModifierUnitRef("rogue_uncanny_dodge")],
        }),
      ],
    }),
  );
  const readied = readyAttackAndReportTrigger(
    driver,
    [fighterId, goblinId],
    rogueId,
  );
  const attackRoll = releaseReadiedAttack(
    driver,
    readied,
    rogueId,
    targetSpatialFactsFill(rogueId, readied.response.selection, 5),
    weaponChange,
  );
  const hit = pendingFrontier(
    driver.subject(attackRoll.replaySubject, [
      attackRollFill(findHole(attackRoll.holes, "attackRoll"), {
        total: 20,
        naturalD20: 15,
      }),
    ]),
  );
  if (hit.kind !== "interruptDecision")
    throw new Error("Expected the attack-hit Reaction decision");
  const pendingDecision = battleFrontierInterruptDecisionForState(
    driver.session().state,
  );
  if (pendingDecision === null)
    throw new Error("Expected a pending interrupt decision");
  const uncannyDodge = reactionModifierChoice(
    pendingDecision.choices,
    "rogue_uncanny_dodge",
    "attackDamageReduction",
  );
  const damage = pendingFrontier(
    driver.settle({
      kind: "interruptDecision",
      fill: interruptDecisionFill(
        hit.decisionHole,
        rogueAnswer === "useUncannyDodge"
          ? {
              kind: "resolve",
              responderId: rogueId,
              choice: {
                kind: "reactionRollOrDamageReduction",
                procedureRef: uncannyDodge.modifier.procedureRef,
                modifierKind: "attackDamageReduction",
                fills: [],
              },
            }
          : { kind: "decline", responderId: rogueId },
      ),
    }),
  );
  if (damage.kind !== "holes") throw new Error("Expected damage roll");
  const hpBefore = driver.session().state.combatants.get(rogueId)?.hp ?? 0;
  const finished = driver.subject(damage.replaySubject, [
    damageRollFill(findHole(damage.holes, "rolledDice"), 4),
  ]);
  if (finished.tag !== "settled")
    throw new Error("Expected the release to settle");
  const state = driver.session().state;
  expect(state.readiedResponses.has(fighterId)).toBe(false);
  return {
    hpLost: hpBefore - (state.combatants.get(rogueId)?.hp ?? 0),
    state,
    droppedObjects: finished.resolution.droppedObjects,
  };
}

test("a readied attack resumes to its damage after a Reaction to its hit, used or declined", () => {
  const declinedDamage = readiedDaggerHitOnUncannyDodgeRogue("decline").hpLost;
  const dodgedDamage =
    readiedDaggerHitOnUncannyDodgeRogue("useUncannyDodge").hpLost;

  expect(declinedDamage).toBeGreaterThan(0);
  expect(dodgedDamage).toBe(Math.floor(declinedDamage / 2));
});

test("a readied attack resumed after a Reaction to its hit makes its weapon change after it once it's over", () => {
  const daggerId = battleObjectId("main:weapon_dagger");
  const dropped = readiedDaggerHitOnUncannyDodgeRogue("decline", {
    timing: "afterAttack",
    change: { kind: "drop", objectId: daggerId },
  });

  expect(dropped.hpLost).toBeGreaterThan(0);
  expect(battleGroundObjectState(dropped.state, fighterId, daggerId)).toEqual({
    positionId: dropPositionId,
    source: { kind: "attackWeaponChange" },
  });
});

/** A target whose Reaction a readied attack's damage offers. */
type DamageReactionTarget = "hellishRebuke" | "cuttingWords";

function damageReactionTargetInit(
  reaction: DamageReactionTarget,
  targetId: CombatantId,
) {
  return reaction === "hellishRebuke"
    ? characterSeed({
        combatantId: targetId,
        displayName: "Hellish Rebuke caster",
        initiative: 10,
        attack: null,
        spellcasting: wizardSpellcasting({
          cantrips: [],
          preparedSpells: [spellRecord("hellish_rebuke")],
          spellSlots: [{ spellLevel: 2, count: 1 }],
        }),
      })
    : characterSeed({
        combatantId: targetId,
        displayName: "Bard Target",
        initiative: 10,
        classLevels: [{ className: "bard", level: 3 }],
        attack: null,
        resources: [
          cuttingWordsResource({ unit: cuttingWordsDamageOnlyUnit() }),
        ],
        characterUnitRefs: [
          {
            unit: cuttingWordsDamageOnlyUnit(),
            supportProfiles: ["reactionRollOrDamageReduction"],
          },
        ],
      });
}

/**
 * A Fighter with a Shortsword and a Dagger readies an attack for when the
 * target moves, releases it at the target with `weaponChange`, and hits. The
 * target's Reaction to the damage is offered and declined: Hellish Rebuke
 * once the damage is dealt, or Cutting Words on the damage roll. Returns the
 * battle and the drops the release reports once that window closes.
 */
function readiedHitBehindDamageReaction(
  reaction: DamageReactionTarget,
  weaponChange: ReadiedAttackWeaponChange,
) {
  const targetId = combatantId("readied-attack-damage-reactor");
  const mainAttack = testShortswordAttack();
  const session = startBattleSessionRight({
    battleId: battleId("readied-attack-damage-reaction"),
    combatants: [
      characterSeed({
        initiative: 20,
        attack: mainAttack,
        offHandAttack: {
          ...testDaggerAttack(),
          weaponObjectId: offHandDaggerId,
        },
        selectedLoadout: {
          weapon: {
            itemId: mainAttack.weaponObjectId,
            unitId: unitId("weapon_shortsword"),
            grip: "one_handed",
          },
          offHandWeapon: {
            itemId: offHandDaggerId,
            unitId: unitId("weapon_dagger"),
          },
        },
      }),
      statBlockCreatureInit({ initiative: 15 }),
      damageReactionTargetInit(reaction, targetId),
    ],
  });
  const driver = transactionDriver(session);
  const readied = readyAttackAndReportTrigger(
    driver,
    [fighterId, goblinId],
    targetId,
  );
  const distance = targetSpatialFactsFill(
    targetId,
    readied.response.selection,
    5,
  );
  const attackRoll = releaseReadiedAttack(
    driver,
    readied,
    targetId,
    reaction === "hellishRebuke"
      ? {
          ...distance,
          spatialFacts: [
            ...distance.spatialFacts,
            ...damageSourceFactsAsAsked(
              releaseTargetQuestion(driver, readied, targetId),
              {
                nearSourceId: fighterId,
                reactorIds: [targetId],
                reactorSeesSource: true,
              },
            ),
          ],
        }
      : distance,
    weaponChange,
  );
  const damage = pendingFrontier(
    driver.subject(attackRoll.replaySubject, [
      attackRollFill(findHole(attackRoll.holes, "attackRoll"), {
        total: 20,
        naturalD20: 15,
      }),
    ]),
  );
  if (damage.kind !== "holes") throw new Error("Expected damage roll");
  const reactionWindow = pendingFrontier(
    driver.subject(damage.replaySubject, [
      damageRollFill(findHole(damage.holes, "rolledDice"), 4),
    ]),
  );
  if (reactionWindow.kind !== "interruptDecision")
    throw new Error("Expected the damage Reaction window");
  expect(reactionWindow.trigger).toBe(
    reaction === "hellishRebuke" ? "afterDamage" : "attackDamage",
  );
  // Only a change before the attack has been made while the window is open.
  expect(
    battleGroundObjectState(driver.session().state, fighterId, offHandDaggerId)
      ?.source,
  ).toEqual(
    weaponChange.timing === "beforeAttack" &&
      weaponChange.change.kind === "drop"
      ? { kind: "attackWeaponChange" }
      : undefined,
  );
  const declined = driver.settle({
    kind: "interruptDecision",
    fill: interruptDecisionFill(reactionWindow.decisionHole, {
      kind: "decline",
      responderId: targetId,
    }),
  });
  if (declined.tag !== "settled")
    throw new Error("Expected the release to settle");
  return {
    state: driver.session().state,
    droppedObjects: declined.resolution.droppedObjects,
  };
}

test.each(["hellishRebuke", "cuttingWords"] as const)(
  "a readied attack's weapon change after it is made once a Reaction to its damage (%s) is over, and a drop is reported once",
  (reaction) => {
    const daggerId = offHandDaggerId;
    const droppedBefore = readiedHitBehindDamageReaction(reaction, {
      timing: "beforeAttack",
      change: { kind: "drop", objectId: daggerId },
    });
    const droppedAfter = readiedHitBehindDamageReaction(reaction, {
      timing: "afterAttack",
      change: { kind: "drop", objectId: daggerId },
    });
    const stowedAfter = readiedHitBehindDamageReaction(reaction, {
      timing: "afterAttack",
      change: { kind: "stow", objectId: daggerId },
    });
    const drop = {
      kind: "objectDropped",
      actorId: fighterId,
      objectId: daggerId,
      source: { kind: "attackWeaponChange" },
    };

    expect(droppedBefore.droppedObjects).toEqual([drop]);
    expect(droppedAfter.droppedObjects).toEqual([drop]);
    expect(
      battleGroundObjectState(droppedAfter.state, fighterId, daggerId),
    ).toEqual({
      positionId: dropPositionId,
      source: { kind: "attackWeaponChange" },
    });
    expect(stowedAfter.droppedObjects).toBeUndefined();
    expect(loadoutWeaponIsStowed(stowedAfter.state, fighterId, daggerId)).toBe(
      true,
    );
  },
);

test("a readied attack resumed after a Reaction to its hit makes its weapon change before it once", () => {
  const dropped = readiedDaggerHitOnUncannyDodgeRogue("decline", {
    timing: "beforeAttack",
    change: { kind: "drop", objectId: offHandDaggerId },
  });

  expect(dropped.hpLost).toBeGreaterThan(0);
  expect(dropped.droppedObjects).toEqual([
    {
      kind: "objectDropped",
      actorId: fighterId,
      objectId: offHandDaggerId,
      source: { kind: "attackWeaponChange" },
    },
  ]);
  expect(
    battleGroundObjectState(dropped.state, fighterId, offHandDaggerId),
  ).toEqual({
    positionId: dropPositionId,
    source: { kind: "attackWeaponChange" },
  });
});

test("the attack-hit replay keeps a fixed target's spatial facts and compares them by value, in any order", () => {
  const driver = transactionDriver(
    startBattleSessionRight({
      battleId: battleId("readied-attack-replay-fills"),
      combatants: [
        characterSeed({ initiative: 20 }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    }),
  );
  const { selection } = readyAttackAndReportTrigger(
    driver,
    [fighterId],
    goblinId,
  ).response;
  const recorded = targetSpatialFactsFill(goblinId, selection, 5);
  const otherDamageType: BattleFill = {
    kind: "damageTypeChoice",
    holeId: holeId("unrelated-damage-type"),
    value: "fire",
  };

  expect(attackFillsForAttackHitReplay([recorded, otherDamageType])).toEqual([
    recorded,
  ]);
  expect(
    battleContinuationFillEquals(
      recorded,
      targetSpatialFactsFill(goblinId, selection, 5),
    ),
  ).toBe(true);
  expect(
    battleContinuationFillEquals(
      recorded,
      targetSpatialFactsFill(goblinId, selection, 10),
    ),
  ).toBe(false);
  const cannotSee = {
    kind: "attackTargetCannotSeeAttacker" as const,
    attackerId: fighterId,
    targetId: goblinId,
  };
  const withTwoFacts = {
    ...recorded,
    spatialFacts: [...recorded.spatialFacts, cannotSee],
  };
  expect(
    battleContinuationFillEquals(withTwoFacts, {
      ...recorded,
      spatialFacts: [cannotSee, ...recorded.spatialFacts],
    }),
  ).toBe(true);
  expect(battleContinuationFillEquals(withTwoFacts, recorded)).toBe(false);
});

function pendingReadiedSpellHoles(result: BattleRuntimeTransactionResult) {
  const frontier = pendingFrontier(result);
  if (frontier.kind !== "holes")
    throw new Error("Expected spell resolution holes.");
  return frontier;
}

type TouchCastRoute = "Action" | "Seeking" | "Quickened";

function interruptedTouchBattle(route: TouchCastRoute, slotLevel: 3 | 4 = 3) {
  const touchSpellcasting = wizardSpellcasting({
    cantrips: [],
    preparedSpells: [spellRecord("vampiric_touch")],
    spellSlots: [{ spellLevel: slotLevel, count: 1 }],
  });
  return startBattleSessionRight({
    battleId: battleId("readied-ray-interrupts-vampiric-touch"),
    combatants: [
      characterSeed({
        combatantId: secondWizardId,
        displayName: "Ray caster",
        initiative: 20,
        attack: null,
        spellcasting: wizardSpellcasting({
          cantrips: [spellRecord("ray_of_frost")],
          preparedSpells: [],
          spellSlots: [],
        }),
      }),
      characterSeed({
        combatantId: wizardId,
        displayName: "Touch caster",
        initiative: 15,
        maxHp: 24,
        currentHp: 18,
        attack: null,
        ...(route !== "Action"
          ? {
              classLevels: [{ className: "sorcerer", level: 5 }],
              spellcasting: {
                ...touchSpellcasting,
                spellcastingSource: {
                  tag: "classSpellcasting",
                  className: "sorcerer",
                  abilityModifier: 3,
                },
                proficiencyBonus: proficiencyBonus(3),
              },
              resources: [
                {
                  unit: unitLibrary.requireUnit("sorcerer_font_of_magic"),
                  pointsRemaining: resourceCount(route === "Quickened" ? 3 : 1),
                },
              ],
              metamagic: {
                sorceryPointResourceUnitId: unitId("sorcerer_font_of_magic"),
                spellUseLimit: "one_per_spell_unless_option_allows_stacking",
                knownOptions: [
                  route === "Quickened"
                    ? {
                        effectKind: QUICKENED_METAMAGIC_EFFECT_KIND,
                        stackingMode: "one_per_spell",
                        sorceryPointCost: resourceCount(2),
                      }
                    : {
                        effectKind: SEEKING_METAMAGIC_EFFECT_KIND,
                        stackingMode: "can_combine_with_different_metamagic",
                        sorceryPointCost: resourceCount(1),
                      },
                ],
              },
            }
          : {
              classLevels: [{ className: "wizard", level: 5 }],
              spellcasting: touchSpellcasting,
            }),
      }),
      characterSeed({
        combatantId: fighterId,
        displayName: "Touch target",
        initiative: 10,
        maxHp: 30,
        currentHp: 30,
        attack: null,
      }),
    ],
  });
}

function expectTouchResourcesPaid(
  session: BattleRuntimeSession,
  route: TouchCastRoute,
) {
  const origin = session.state.combatants.get(wizardId)?.origin;
  if (origin?.kind !== "character")
    throw new Error("Expected the original caster.");
  expect(origin.spellcasting?.spellSlots).toEqual([
    { slotPool: "spellcasting", spellLevel: 3, count: 1, expended: 1 },
  ]);
  const resources = session.state.currentTurnResources;
  expect(resources.actionTakenThisTurn).toBe(route !== "Quickened");
  expect(resources.currentHasBonusAction).toBe(route !== "Quickened");
  if (route === "Quickened") {
    expect(touchSorceryPoints(session)).toBe(resourceCount(1));
  } else {
    expect(resources.actionResources).toEqual([]);
    if (route === "Seeking")
      expect(touchSorceryPoints(session)).toBe(resourceCount(0));
  }
}

function expectTouchContinuationOwnership(
  session: BattleRuntimeSession,
  maintained: boolean,
) {
  const retained = retainBattleRuntimeContinuation(session, null);
  if (Result.isFailure(retained)) throw new Error(retained.failure);
  expect(
    Result.isSuccess(
      restoreBattleRuntimeContinuation(structuredClone(retained.success)),
    ),
  ).toBe(true);
  if (!maintained) return;

  const sessions = retained.success.sessions.map((entry, index) => {
    if (index !== retained.success.currentSession) return entry;
    const caster = entry.state.combatants.get(wizardId);
    if (caster === undefined) throw new Error("Expected a saved Touch caster.");
    const activeEffects = caster.activeEffects.filter(
      (effect) => effect.kind !== "spellSiphoningAttack",
    );
    expect(activeEffects).toHaveLength(caster.activeEffects.length - 1);
    return {
      ...entry,
      state: {
        ...entry.state,
        combatants: new Map(entry.state.combatants).set(wizardId, {
          ...caster,
          activeEffects,
        }),
      },
    };
  });
  expect(
    restoreBattleRuntimeContinuation({ ...retained.success, sessions }),
  ).toMatchObject({
    _tag: "Failure",
    failure: "A saved concentration is missing its siphoning spell attack.",
  });
}

function touchSorceryPoints(session: BattleRuntimeSession) {
  const origin = session.state.combatants.get(wizardId)?.origin;
  if (origin?.kind !== "character")
    throw new Error("Expected the Touch caster.");
  const pools = origin.resources.filter(characterBattleResourceIsPointPool);
  expect(pools).toHaveLength(1);
  return pools[0]?.pointsRemaining;
}

function acceptTouchHit(
  casting: ReturnType<typeof transactionDriver>,
  attack: ReturnType<typeof pendingReadiedSpellHoles>,
  seeking: boolean,
) {
  const roll = findHole(attack.holes, "attackRoll");
  if (!seeking)
    return casting.subject(attack.replaySubject, [
      attackRollFill(roll, { total: 20, naturalD20: 15 }),
    ]);
  expect(touchSorceryPoints(casting.session())).toBe(resourceCount(1));
  const miss = { total: 8, naturalD20: 2 };
  const afterMiss = pendingReadiedSpellHoles(
    casting.subject(attack.replaySubject, [attackRollFill(roll, miss)]),
  );
  const reroll = findHole(afterMiss.holes, "attackRoll");
  expect(reroll).toMatchObject({
    spellAttackRerolls: [
      expect.objectContaining({
        effectKind: SEEKING_METAMAGIC_EFFECT_KIND,
        sorceryPointCost: resourceCount(1),
      }),
    ],
  });
  expect(touchSorceryPoints(casting.session())).toBe(resourceCount(1));
  return casting.subject(afterMiss.replaySubject, [
    attackRollFill(reroll, {
      ...miss,
      d20TestRerolls: [
        {
          kind: "reroll",
          effectKind: SEEKING_METAMAGIC_EFFECT_KIND,
          replacement: {
            total: 21,
            d20TestRoll: { tag: "single", naturalD20: DieRollResult(15) },
          },
        },
      ],
    }),
  ]);
}

function restorePendingTouch(result: BattleRuntimeTransactionResult) {
  if (
    (result.tag !== "needsHoles" && result.tag !== "invalid") ||
    result.transaction === null
  )
    throw new Error("Expected an interrupted paid hit.");
  const retained = retainBattleRuntimeContinuation(
    result.resolution.session,
    result.transaction,
  );
  if (Result.isFailure(retained)) throw new Error(retained.failure);
  const restored = restoreBattleRuntimeContinuation(
    structuredClone(retained.success),
  );
  if (Result.isFailure(restored)) throw new Error(restored.failure);
  const { session, transaction } = restored.success;
  if (transaction === null) throw new Error("Expected a pending spell.");
  expect(session.state).toEqual(result.resolution.session.state);
  expect(
    battlePendingTransactionEnvelopeForSession(transaction, session),
  ).toEqual({
    tag: "valid",
    envelope: result.resolution.envelope,
  });
  return { session, transaction, archive: retained.success };
}

function restorePaidTouchHit(
  result: Extract<BattleRuntimeTransactionResult, { tag: "needsHoles" }>,
  seeking: boolean,
) {
  const { session, transaction, archive } = restorePendingTouch(result);
  if (seeking) {
    const detached = structuredClone(archive);
    const { currentSession, pendingReplay, sessions } = detached;
    if (pendingReplay === null || pendingReplay.rootSession === currentSession)
      throw new Error("Expected a distinct settled prepayment root.");
    const root = sessions[pendingReplay.rootSession];
    const endpoint = sessions[currentSession];
    if (root === undefined || endpoint === undefined)
      throw new Error("Expected both retained replay sessions.");
    const rootOrigin = root.state.combatants.get(wizardId)?.origin;
    const caster = endpoint.state.combatants.get(wizardId);
    if (rootOrigin?.kind !== "character" || caster?.origin.kind !== "character")
      throw new Error("Expected the same caster in both retained sessions.");
    const [spentPool, ...otherPools] = caster.origin.resources.filter(
      characterBattleResourceIsPointPool,
    );
    if (spentPool === undefined || otherPools.length !== 0)
      throw new Error("Expected a single Sorcery Point pool at the paid hit.");
    expect(spentPool.pointsRemaining).toBe(resourceCount(0));
    expect(
      rootOrigin.resources
        .filter(characterBattleResourceIsPointPool)
        .find((pool) => pool.resourcePoolRef === spentPool.resourcePoolRef)
        ?.pointsRemaining,
    ).toBe(resourceCount(1));

    const refunded = {
      ...endpoint,
      state: {
        ...endpoint.state,
        combatants: new Map(endpoint.state.combatants).set(wizardId, {
          ...caster,
          origin: {
            ...caster.origin,
            resources: caster.origin.resources.map((resource) =>
              resource === spentPool
                ? { ...spentPool, pointsRemaining: resourceCount(1) }
                : resource,
            ),
          },
        }),
      },
    };
    expect(
      restoreBattleRuntimeContinuation({
        ...detached,
        sessions: sessions.map((entry, index) =>
          index === currentSession ? refunded : entry,
        ),
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure:
        "Saved pending Battle transaction differs from its replayed predecessor.",
    });
  }
  const corrupted = structuredClone(archive);
  const stack =
    corrupted.sessions[corrupted.currentSession]?.state.interruptStack;
  expect(stack).toHaveLength(1);
  const frame = stack?.[0];
  if (
    frame?.kind !== "interruptCheckpoint" ||
    frame.frame.trigger !== "attackHit" ||
    frame.frame.continuation.kind !== "replay"
  )
    throw new Error("Expected the paid hit's saved replay.");
  const replay = frame.frame.continuation;
  expect(replay.siphoningSpellCastCommitCheckpoint).toBeDefined();
  expect(
    Reflect.deleteProperty(replay, "siphoningSpellCastCommitCheckpoint"),
  ).toBe(true);
  expect(restoreBattleRuntimeContinuation(corrupted)).toMatchObject({
    _tag: "Failure",
    failure:
      "A saved attack-hit cast is missing its paid siphoning checkpoint.",
  });
  const retainedAgain = retainBattleRuntimeContinuation(
    result.resolution.session,
    result.transaction,
  );
  if (Result.isFailure(retainedAgain)) throw new Error(retainedAgain.failure);
  expect(retainedAgain.success.pending?.checkpointOwnership).toEqual(
    archive.pending?.checkpointOwnership,
  );
  return transactionDriver(session, transaction);
}

test.each(
  (
    [
      { route: "Action", maintained: true, staleSave: false },
      { route: "Action", maintained: false, staleSave: false },
      { route: "Seeking", maintained: true, staleSave: false },
      { route: "Seeking", maintained: false, staleSave: false },
      { route: "Seeking", maintained: false, staleSave: true },
      { route: "Quickened", maintained: true, staleSave: false },
      { route: "Quickened", maintained: false, staleSave: true },
    ] satisfies readonly {
      route: TouchCastRoute;
      maintained: boolean;
      staleSave: boolean;
    }[]
  ).flatMap((row) =>
    [false, true].map((repeatedWithDamage) => ({ ...row, repeatedWithDamage })),
  ),
)(
  "the paid Vampiric Touch hit resumes after a readied Ray ($route, maintained $maintained, stale save $staleSave, repeated with damage $repeatedWithDamage)",
  ({ route, maintained, staleSave, repeatedWithDamage }) => {
    const seeking = route === "Seeking";
    let casting = transactionDriver(interruptedTouchBattle(route));
    const ready = findAct(casting.session(), {
      tag: "actionSpell",
      actorId: secondWizardId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        casting.session(),
        secondWizardId,
        cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
      ),
      mode: { tag: "ready", trigger: "attackHit" },
    });
    expect(casting.subject(ready.subject).tag).toBe("settled");
    casting.subject({
      tag: "runtimeCommand",
      actorId: secondWizardId,
      command: "endTurn",
    });
    const procedureRef = requireCharacterSpellProcedureRefForTest(
      casting.session(),
      wizardId,
      spellSlotInvocationRef("vampiric_touch", 3, "spellAttackDamage"),
    );
    const cast = findAct(
      casting.session(),
      route === "Quickened"
        ? {
            tag: "bonusActionSpell",
            actorId: wizardId,
            procedureRef,
            mode: { tag: "cast" },
            metamagic: QUICKENED_SPELL_METAMAGIC_SELECTION,
          }
        : {
            tag: "actionSpell",
            actorId: wizardId,
            procedureRef,
            mode: { tag: "cast" },
          },
    );
    if (route === "Quickened")
      expect(touchSorceryPoints(casting.session())).toBe(resourceCount(3));
    const target = findHole(cast.initialHoles, "targetChoice");
    const request = target.spellTargetSpatialFactRequest;
    if (!request) throw new Error("Expected the melee spell target request.");
    const attack = pendingReadiedSpellHoles(
      casting.subject(cast.subject, [
        targetFill(target, fighterId, [
          {
            kind: "spellTarget",
            casterId: wizardId,
            targetId: fighterId,
            sourceProcedureRef: request.sourceProcedureRef,
            distanceFeet: movementFeet(5),
          },
        ]),
      ]),
    );
    const paidHit = acceptTouchHit(casting, attack, seeking);
    if (paidHit.tag !== "needsHoles")
      throw new Error("Expected the paid hit to offer a Reaction.");
    const offered = paidHit.resolution.envelope.frontier;
    expectTouchResourcesPaid(casting.session(), route);
    let driver = restorePaidTouchHit(paidHit, seeking);
    function playBoth(operation: TransactionOperation) {
      const live = casting.settle(operation);
      const recovered = driver.settle(operation);
      expect(recovered.tag).toBe(live.tag);
      expect(recovered.resolution.envelope).toEqual(live.resolution.envelope);
      expect(driver.session().state).toEqual(casting.session().state);
      return recovered;
    }
    function answerBoth(subject: BattleSubject, fills: readonly BattleFill[]) {
      return playBoth({ kind: "ordinarySubject", subject, fills });
    }
    if (offered.kind !== "interruptDecision" || offered.trigger !== "attackHit")
      throw new Error("Expected the accepted spell hit to trigger Ready.");
    expectTouchResourcesPaid(driver.session(), route);
    expect(
      driver.session().state.combatants.get(secondWizardId)?.reactionAvailable,
    ).toBe(true);
    expect(
      driver.session().state.combatants.get(wizardId)?.concentration,
    ).toBeTruthy();
    expect(driver.session().state.combatants.get(fighterId)?.hp).toBe(30);
    const choice = offered.choices.find(
      (candidate) =>
        candidate.kind === "nestedProcedure" &&
        candidate.subject.tag === "runtimeCommand" &&
        candidate.subject.command === "releaseReadiedSpell" &&
        candidate.subject.readiedSpellCasterId === secondWizardId,
    );
    if (
      choice?.kind !== "nestedProcedure" ||
      choice.subject.tag !== "runtimeCommand" ||
      choice.subject.command !== "releaseReadiedSpell"
    )
      throw new Error("Expected the second caster's readied spell.");
    const release = pendingReadiedSpellHoles(
      playBoth({
        kind: "interruptDecision",
        fill: interruptDecisionFill(offered.decisionHole, {
          kind: "resolve",
          responderId: secondWizardId,
          choice: {
            kind: "releaseReadiedSpell",
            procedureRef: choice.subject.procedureRef,
            fills: [],
          },
        }),
      }),
    );
    const rayTarget = findHole(release.holes, "targetChoice");
    const rayAttack = pendingReadiedSpellHoles(
      answerBoth(release.replaySubject, [targetFill(rayTarget, wizardId)]),
    );
    const rayDamage = pendingReadiedSpellHoles(
      answerBoth(rayAttack.replaySubject, [
        attackRollFill(findHole(rayAttack.holes, "attackRoll"), {
          total: 20,
          naturalD20: 15,
        }),
      ]),
    );
    const atSave = answerBoth(rayDamage.replaySubject, [
      damageRollFill(findHole(rayDamage.holes, "rolledDice"), 4),
    ]);
    const save = pendingReadiedSpellHoles(atSave);
    expect(save.replaySubject).toEqual(choice.subject);
    const con = findHole(save.holes, "concentrationSavingThrow");
    expect(con).toMatchObject({
      combatantId: wizardId,
      dc: 10,
      damageAmount: 4,
    });
    const restored = restorePendingTouch(atSave);
    driver = transactionDriver(restored.session, restored.transaction);
    if (staleSave) {
      const rejected = driver.preview({
        kind: "ordinarySubject",
        subject: save.replaySubject,
        fills: [
          {
            ...concentrationSavingThrowFill(con, !maintained),
            holeId: holeId("stale-ray-concentration-save"),
          },
        ],
      });
      if (rejected.tag !== "invalid" || rejected.transaction === null)
        throw new Error(
          "Expected the stale Concentration save to be rejected and retryable.",
        );
      expect(rejected.resolution.reason).toBe("invalidFill");
      expect(rejected.resolution.envelope).toEqual(atSave.resolution.envelope);
      expect(rejected.resolution.session.state).toEqual(
        casting.session().state,
      );
      driver = transactionDriver(
        rejected.resolution.session,
        rejected.transaction,
      );
    }
    expectTouchResourcesPaid(driver.session(), route);

    const completedRaySave = concentrationSavingThrowFill(con, maintained);
    const atTouchDamage = answerBoth(save.replaySubject, [completedRaySave]);
    const resumed = pendingReadiedSpellHoles(atTouchDamage);
    const damage = restorePendingTouch(atTouchDamage);
    driver = transactionDriver(damage.session, damage.transaction);
    expect(resumed.replaySubject).toEqual(cast.subject);
    expect(resumed.holes.map(({ kind }) => kind)).toEqual(["rolledDice"]);
    const touchDamage = findHole(resumed.holes, "rolledDice");
    expect(touchDamage.label).toBe("Spell damage (3d6-necrotic)");
    expectTouchResourcesPaid(driver.session(), route);
    const interrupted = driver.session().state.combatants.get(wizardId);
    expect(interrupted?.hp).toBe(14);
    expect(Boolean(interrupted?.concentration)).toBe(maintained);
    expect(
      driver.session().state.combatants.get(secondWizardId)?.reactionAvailable,
    ).toBe(false);
    expect(driver.session().state.readiedSpells.has(secondWizardId)).toBe(
      false,
    );
    expect(driver.session().state.combatants.get(fighterId)?.hp).toBe(30);
    const operation: TransactionOperation = {
      kind: "ordinarySubject",
      subject: resumed.replaySubject,
      fills: [damageRollFillWithGroups(touchDamage, [[1, 2, 3]])],
    };
    const cleanLive = casting.preview(operation);
    const cleanDetached = driver.preview(operation);
    expect(cleanLive.tag).toBe("settled");
    expect(cleanDetached.tag).toBe("settled");
    const repeatedOperation: TransactionOperation = {
      ...operation,
      fills: repeatedWithDamage
        ? [completedRaySave, ...operation.fills]
        : [completedRaySave],
    };
    const repeatedLive = casting.preview(repeatedOperation);
    const repeatedDetached = driver.preview(repeatedOperation);
    for (const repeated of [repeatedLive, repeatedDetached]) {
      expect(repeated.tag).toBe("invalid");
      if (repeated.tag !== "invalid" || repeated.transaction === null)
        throw new Error(
          "Expected the completed save to be refused and retryable.",
        );
      expect(repeated.resolution.reason).toBe("invalidFill");
      expect(repeated.resolution.session.state).toEqual(damage.session.state);
      expect(repeated.resolution.envelope.frontier).toEqual(resumed);
    }
    if (repeatedLive.tag !== "invalid" || repeatedLive.transaction === null)
      throw new Error("Expected the live repeated save to be retryable.");
    casting = transactionDriver(
      repeatedLive.resolution.session,
      repeatedLive.transaction,
    );
    const returned = restorePendingTouch(repeatedDetached);
    driver = transactionDriver(returned.session, returned.transaction);
    const finished = playBoth(operation);
    if (finished.tag === "settled" && cleanLive.tag === "settled") {
      expect(finished.session.state).toEqual(cleanLive.session.state);
      expect(discoverBattleActs(finished.session)).toEqual(
        discoverBattleActs(cleanLive.session),
      );
    }
    if (finished.tag === "settled" && cleanDetached.tag === "settled")
      expect(finished.session.state).toEqual(cleanDetached.session.state);
    expect(finished.tag).toBe("settled");
    expectTouchResourcesPaid(driver.session(), route);
    expect(driver.session().state.combatants.get(wizardId)?.hp).toBe(17);
    expect(driver.session().state.combatants.get(fighterId)?.hp).toBe(24);
    expectTouchContinuationOwnership(driver.session(), maintained);
    for (const actorId of [wizardId, fighterId, secondWizardId])
      answerBoth({ tag: "runtimeCommand", actorId, command: "endTurn" }, []);
    const retained = retainBattleRuntimeContinuation(driver.session(), null);
    if (Result.isFailure(retained)) throw new Error(retained.failure);
    const nextTurn = restoreBattleRuntimeContinuation(
      structuredClone(retained.success),
    );
    if (Result.isFailure(nextTurn)) throw new Error(nextTurn.failure);
    expect(nextTurn.success.transaction).toBeNull();
    expect(nextTurn.success.session.state).toEqual(casting.session().state);
    const next = discoverBattleActs(nextTurn.success.session);
    expect(next).toEqual(discoverBattleActs(casting.session()));
    expect(
      next.some(
        ({ subject }) => subject.tag === "action" && subject.action === "dodge",
      ),
    ).toBe(true);
    expect(
      next.some(
        ({ subject }) =>
          subject.tag === "actionSpell" &&
          subject.actorId === wizardId &&
          subject.mode.tag === "repeatSiphon",
      ),
    ).toBe(maintained);
  },
);

function replayUpcastSiphoningRepeat() {
  const driver = transactionDriver(interruptedTouchBattle("Action", 4));
  driver.subject({
    tag: "runtimeCommand",
    actorId: secondWizardId,
    command: "endTurn",
  });
  const cast = findAct(driver.session(), {
    tag: "actionSpell",
    actorId: wizardId,
    procedureRef: requireCharacterSpellProcedureRefForTest(
      driver.session(),
      wizardId,
      spellSlotInvocationRef("vampiric_touch", 4, "spellAttackDamage"),
    ),
    mode: { tag: "cast" },
  });
  const hit = ({
    subject,
    initialHoles,
  }: Pick<typeof cast, "subject" | "initialHoles">) => {
    const target = findHole(initialHoles, "targetChoice");
    const request = target.spellTargetSpatialFactRequest;
    if (request === undefined)
      throw new Error("Expected a spell target reach request.");
    const attack = pendingReadiedSpellHoles(
      driver.subject(subject, [
        targetFill(target, fighterId, [
          {
            kind: "spellTarget",
            casterId: request.casterId,
            targetId: fighterId,
            sourceProcedureRef: request.sourceProcedureRef,
            distanceFeet: movementFeet(5),
          },
        ]),
      ]),
    );
    const damage = pendingReadiedSpellHoles(
      driver.subject(attack.replaySubject, [
        attackRollFill(findHole(attack.holes, "attackRoll"), {
          total: 20,
          naturalD20: 15,
        }),
      ]),
    );
    const roll = findHole(damage.holes, "rolledDice");
    expect(roll.label).toBe("Spell damage (4d6-necrotic)");
    expect(
      driver.subject(damage.replaySubject, [
        damageRollFillWithGroups(roll, [[1, 1, 1, 1]]),
      ]).tag,
    ).toBe("settled");
  };
  hit(cast);
  for (const actorId of [wizardId, fighterId, secondWizardId])
    driver.subject({ tag: "runtimeCommand", actorId, command: "endTurn" });
  const repeat = discoverBattleActs(driver.session()).find(
    ({ subject }) =>
      subject.tag === "actionSpell" && subject.mode.tag === "repeatSiphon",
  );
  if (repeat === undefined)
    throw new Error("Expected an occurrence-owned Siphoning repeat.");
  hit(repeat);
  const caster = driver.session().state.combatants.get(wizardId);
  expect(caster?.hp).toBe(22);
  expect(caster?.origin).toMatchObject({
    kind: "character",
    spellcasting: {
      spellSlots: [
        { slotPool: "spellcasting", spellLevel: 4, count: 1, expended: 1 },
      ],
    },
  });
  const defender = driver.session().state.combatants.get(fighterId);
  expect(defender?.hp).toBe(22);
  if (caster === undefined || defender === undefined)
    throw new Error("Expected both Siphoning replay participants.");
  return { casterHp: caster.hp, targetHp: defender.hp };
}

defineSelectedIdentityReplayWitness({
  describeLabel: "Vampiric Touch selected identity replay",
  taskId: "SUR-009",
  initialProjection: { casterHp: 18, targetHp: 30 },
  units: [
    {
      unitId: "vampiric_touch",
      procedures: [
        {
          actionName: "doReplayUpcastSiphoningRepeat",
          discover: () => replayUpcastSiphoningRepeat(),
          projectionAfter: { casterHp: 22, targetHp: 22 },
        },
      ],
    },
  ],
});


test.each([
  { rebuke: false, useSlow: false },
  { rebuke: false, useSlow: true },
  { rebuke: true, useSlow: false },
  { rebuke: true, useSlow: true },
])("master native Ready cleanup probe: %j", ({ rebuke, useSlow }) => {
  const targetId = secondWizardId;
  const driver = transactionDriver(startBattleSessionRight({
    battleId: battleId("native-readied-club-cleanup-probe"),
    combatants: [
      characterSeed({
        combatantId: fighterId, initiative: 20, currentHp: 30, maxHp: 30,
        attack: testLibraryWeaponAttack("weapon_club"),
        characterUnitRefs: [admittedWeaponMasteryUnitRef("mastery_slow")],
        weaponMasteries: [{ weaponUnitId: unitId("weapon_club") }],
      }),
      characterSeed({
        combatantId: targetId, initiative: 10, currentHp: 30, maxHp: 30, attack: null,
        spellcasting: wizardSpellcasting({ cantrips: [],
          preparedSpells: [spellRecord("hellish_rebuke")],
          spellSlots: [{ spellLevel: 1, count: 1 }],
        }),
      }),
    ],
  }));
  const response = readyAttack(driver, [fighterId]);
  const move = pendingFrontier(driver.subject({ tag: "runtimeCommand", actorId: targetId, command: "move" }));
  if (move.kind !== "holes") throw new Error("Expected B movement.");
  driver.subject(move.replaySubject, [movementFill(findHole(move.holes, "movement"), {
    distanceFeet: 10, provokedOpportunityAttacks: [],
  })]);
  const readied = reportReadyAttackTrigger(driver, targetId, response);
  const target = releaseTargetQuestion(driver, readied, targetId);
  const distance = targetSpatialFactsFill(targetId, readied.response.selection, 5);
  const roll = releaseReadiedAttack(driver, readied, targetId, {
    ...distance,
    spatialFacts: [...distance.spatialFacts, ...damageSourceFactsAsAsked(target, {
      nearSourceId: fighterId, reactorIds: [targetId], reactorSeesSource: true,
    })],
  });
  const damage = pendingFrontier(driver.subject(roll.replaySubject, [
    attackRollFill(findHole(roll.holes, "attackRoll"), { total: 14, naturalD20: 9 }),
  ]));
  if (damage.kind !== "holes") throw new Error("Expected Club damage.");
  const afterDamage = pendingFrontier(driver.subject(damage.replaySubject, [
    damageRollFillWithGroups(findHole(damage.holes, "rolledDice"), [[2]]),
  ]));
  if (afterDamage.kind !== "interruptDecision" || afterDamage.trigger !== "afterDamage")
    throw new Error("Expected the actual afterDamage offer.");
  const slowResult = (() => {
  if (rebuke) {
    const choice = afterDamage.choices.find((choice) => choice.kind !== "reactionModifier" &&
      choice.subject.command === "castTriggeredReactionSpell");
    if (choice === undefined || choice.kind === "reactionModifier" ||
      choice.subject.command !== "castTriggeredReactionSpell")
      throw new Error("Expected the actual Rebuke choice.");
    const save = pendingFrontier(driver.settle({ kind: "interruptDecision",
      fill: interruptDecisionFill(afterDamage.decisionHole, {
        kind: "resolve", responderId: targetId,
        choice: { kind: "castTriggeredReactionSpell", procedureRef: choice.subject.procedureRef, fills: [] },
      }),
    }));
    if (save.kind !== "holes") throw new Error("Expected Rebuke save.");
    const rebukeDamage = pendingFrontier(driver.subject(save.replaySubject, [
      savingThrowOutcomeFill(findHole(save.holes, "savingThrowOutcome"), [
        { targetId: fighterId, succeeded: false, withoutRoll: true },
      ]),
    ]));
    if (rebukeDamage.kind !== "holes") throw new Error("Expected Rebuke damage.");
    return driver.subject(rebukeDamage.replaySubject, [
      damageRollFillWithGroups(findHole(rebukeDamage.holes, "rolledDice"), [[5, 6]]),
    ]);
  } else {
    return driver.settle({ kind: "interruptDecision",
      fill: interruptDecisionFill(afterDamage.decisionHole, { kind: "decline", responderId: targetId }),
    });
  }
  })();
  const slow = pendingFrontier(slowResult);
  if (slow.kind !== "holes") throw new Error("Expected Slow after the Reaction.");
  const question = findHole(slow.holes, "triggeredUseDecision");
  expect(question.label).toBe("Use Slow");
  const finished = driver.subject(slow.replaySubject, [
    triggeredUseDecisionFill(question, useSlow ? "use" : "decline"),
  ]);
  expect(finished.tag).toBe("settled");
  const state = driver.session().state;
  const a = state.combatants.get(fighterId);
  const b = state.combatants.get(targetId);
  if (a === undefined || b?.origin.kind !== "character") throw new Error("Expected both characters.");
  expect([a.hp, b.hp, a.reactionAvailable, b.reactionAvailable]).toEqual([
    rebuke ? 19 : 30, 25, false, !rebuke,
  ]);
  expect(b.origin.spellcasting?.spellSlots.reduce((n, slot) => n + slot.expended, 0))
    .toBe(rebuke ? 1 : 0);
  expect(b.activeEffects.filter((effect) => effect.kind === "speedModifier" &&
    effect.sourceCombatantId === fighterId)).toHaveLength(useSlow ? 1 : 0);
  expect(state.readiedResponses.has(fighterId)).toBe(false);
  console.info("master native Ready cleanup", { rebuke, useSlow,
    readyRemains: state.readiedResponses.has(fighterId),
    pendingPhase: state.subjectResolutionPhase.kind,
  });
  expect(driver.subject({ tag: "runtimeCommand", actorId: targetId, command: "endTurn" }).tag)
    .toBe("settled");
});
