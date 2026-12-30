import {
  characterLevel,
  proficiencyBonusForCharacterLevel,
} from "@dnd/shared/types";
import { Result } from "effect";
import { expect, test, vi } from "vitest";
import {
  battleActSpellPresentation,
  battleActUnitPresentation,
  discoverBattleActs,
} from "./battle-act-composition.ts";
import * as battleActs from "./battle-act-composition.ts";
import type { BattleProcedureRoute } from "./battle-procedure-route.ts";
import { currentInterruptCheckpoint } from "./battle-reducer/battle-snapshot.ts";
import { combatantConditions } from "./battle-reducer/combatant-conditions.ts";
import * as damageRelationships from "./battle-reducer/damage-relationship-decisions.ts";
import { effectiveWalkSpeed } from "./battle-reducer/movement-speed.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  battlePendingTransactionEnvelopeForSession,
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  settleBattleRuntimeTransactionWithProcedure,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  attackRollFill,
  battleAreaId,
  battleId,
  concentrationSavingThrowFill,
  cantripSpellInvocationRef,
  characterSeed,
  characterSpellInvocationRefForProcedureRefForTest,
  damageRollFill,
  damageRollFillWithGroups,
  findAct,
  findHole,
  interruptDecisionFill,
  movementFill,
  resource,
  savingThrowOutcomeFill,
  startBattleSessionRight,
  supportedBattleUnitRef,
  testCharacterD20Statistics,
  testMovementPath,
  transactionHoleForTest,
  transactionNextAnswerForTest,
  unitFeatureDecisionFill,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { battleFrontierInterruptDecisionForState } from "./battle-session-execution.ts";
import type {
  BattleCreatureState,
  BattleFill,
  BattleState,
} from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import { damageSourceFactsAsAsked } from "./damage-source-facts.test-support.ts";
import { combatantId } from "./identity.ts";
import {
  battleObscurementZones,
  snapshotBattle,
  type BattleActiveEffect,
} from "./index.ts";
import * as attackExecution from "./lab1349-paid-owner/candidate-attack-execution.ts";
import { resolveCoreReadiedSpell } from "./lab1349-paid-owner/candidate-ray.ts";
import {
  darknessUnitId,
  hellishRebukeUnitId,
  spikeGrowthUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  movementHazardTerrainAsAsked,
  spellAct,
  spellTargetFill,
  spikeGrowthAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { magicInitiateShieldForTest } from "./magic-initiate-shield.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const druidId = combatantId("shift-spike-druid");
const wizardId = combatantId("shift-ray-wizard");
const secondWizardId = combatantId("shift-second-ray-wizard");
const fighterId = combatantId("shift-fighter");
const rayImplementationId = "lab1349/tactical-shift-core-ray";

const coreRay: BattleProcedureRoute["resolve"] = ({
  input,
  interruptRouteOptions,
}) => {
  const { subject } = input;
  if (
    subject.tag !== "runtimeCommand" ||
    subject.command !== "releaseReadiedSpell"
  ) {
    throw new Error("Expected the admitted Ready Ray.");
  }
  return resolveCoreReadiedSpell({ ...input, subject }, interruptRouteOptions);
};

function ordinary(subject: BattleSubject, ...fills: BattleFill[]) {
  return { kind: "ordinarySubject" as const, subject, fills };
}

function requireSettled(result: BattleRuntimeTransactionResult) {
  if (result.tag !== "settled") {
    throw new Error(
      `Expected the act to settle, got ${result.tag}: ${result.resolution.tag === "invalid" ? result.resolution.message : ""}`,
    );
  }
  return result;
}

function act(
  session: BattleRuntimeSession,
  subject: BattleSubject,
  ...fills: BattleFill[]
) {
  return settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: ordinary(subject, ...fills),
  });
}

function answer(
  pending: BattleRuntimeTransactionResult,
  subject: BattleSubject,
  ...fills: BattleFill[]
) {
  return settleBattleRuntimeTransaction({
    ...transactionNextAnswerForTest(pending),
    operation: ordinary(subject, ...fills),
  });
}

function endTurn(session: BattleRuntimeSession, actorId: typeof fighterId) {
  const end = findAct(session, {
    tag: "runtimeCommand",
    command: "endTurn",
    actorId,
  });
  return requireSettled(act(session, end.subject)).session;
}

function secondWindUses(session: BattleRuntimeSession) {
  const fighter = requireCombatant(session.state, fighterId);
  const pool = session.context.characters
    .get(fighterId)
    ?.resourceOwnership.find(({ unit }) => unit.id === "fighter_second_wind");
  if (fighter.origin.kind !== "character" || pool === undefined) {
    throw new Error("Expected the Fighter's Second Wind.");
  }
  return fighter.origin.resources.find(
    ({ resourcePoolRef }) => resourcePoolRef === pool.resourcePoolRef,
  )?.usesRemaining;
}

function infernalFighterSpells() {
  const legacy = unitLibrary.requireUnit("species_tiefling_fiendish_legacy");
  if (legacy.kind !== "species_trait")
    throw new Error("Expected the Infernal Fiendish Legacy.");
  const spells = [
    spellRecord(hellishRebukeUnitId),
    spellRecord(darknessUnitId),
  ];
  return {
    characterUnitRef: { unit: legacy, supportProfiles: [] },
    resources: spells.map(({ id }) => ({
      unit: legacy,
      spellAccessFreeCast: { spellId: id, count: 1 },
      usesRemaining: 1,
    })),
    spellcasting: {
      spellcastingSource: { tag: "spellAccessOnly" as const },
      proficiencyBonus: proficiencyBonusForCharacterLevel(characterLevel(5)),
      canCastSpells: true,
      cantrips: [],
      preparedSpells: [],
      featurePreparedSpells: [],
      spellAccesses: [
        {
          source: {
            tag: "speciesTrait" as const,
            sourceUnit: legacy,
            grantSelection: {
              tag: "lineageOption" as const,
              lineageOptionId: "infernal" as const,
            },
          },
          spellcastingAbilityModifier: 3,
          cantrips: [spellRecord("fire_bolt")],
          alwaysPreparedSpells: spells,
        },
      ],
      spellbookRitualSpellAccesses: [],
      invocationSpellAccesses: [],
      spellSlots: [],
    },
  };
}

function startFighterTurn(
  withDamageReaction = false,
  withSecondReadyRay = false,
  concentratingFighter = false,
  withShield = false,
) {
  const infernal = concentratingFighter ? infernalFighterSpells() : undefined;
  const shield = withShield ? magicInitiateShieldForTest() : undefined;
  const initial = startBattleSessionRight({
    battleId: battleId("tactical-shift-spike-core-ray"),
    combatants: [
      characterSeed({
        combatantId: druidId,
        displayName: "Druid",
        initiative: 20,
        attack: null,
        classLevels: [{ className: "druid", level: 3 }],
        d20Statistics: testCharacterD20Statistics({ wis: 16 }),
        spellcasting: wizardSpellcasting({
          className: "druid",
          cantrips: [],
          preparedSpells: [spellRecord(spikeGrowthUnitId)],
          spellSlots: [
            { spellLevel: 1, count: 4 },
            { spellLevel: 2, count: 2 },
          ],
        }),
      }),
      characterSeed({
        combatantId: wizardId,
        displayName: "Wizard",
        initiative: 15,
        attack: null,
        classLevels: [{ className: "wizard", level: 1 }],
        d20Statistics: testCharacterD20Statistics({ int: 16 }),
        spellcasting: wizardSpellcasting({
          cantrips: [spellRecord("ray_of_frost")],
          preparedSpells: [],
          spellSlots: [{ spellLevel: 1, count: 2 }],
        }),
      }),
      ...(withSecondReadyRay
        ? [
            characterSeed({
              combatantId: secondWizardId,
              displayName: "Second Wizard",
              initiative: 12,
              attack: null,
              classLevels: [{ className: "wizard", level: 1 }],
              d20Statistics: testCharacterD20Statistics({ int: 16 }),
              spellcasting: wizardSpellcasting({
                cantrips: [spellRecord("ray_of_frost")],
                preparedSpells: [],
                spellSlots: [{ spellLevel: 1, count: 2 }],
              }),
            }),
          ]
        : []),
      characterSeed({
        combatantId: fighterId,
        displayName: "Fighter",
        initiative: 10,
        attack: null,
        classLevels: [
          { className: "fighter", level: 5 },
          ...(withDamageReaction
            ? [{ className: "warlock" as const, level: 1 }]
            : []),
        ],
        ...(withDamageReaction
          ? {
              d20Statistics: testCharacterD20Statistics({ str: 16, cha: 16 }),
              spellcasting: {
                ...wizardSpellcasting({
                  className: "warlock",
                  cantrips: [],
                  preparedSpells: [spellRecord("hellish_rebuke")],
                  spellSlots: [
                    { slotPool: "pactMagic", spellLevel: 1, count: 1 },
                  ],
                }),
                proficiencyBonus: proficiencyBonusForCharacterLevel(
                  characterLevel(6),
                ),
              },
            }
          : {}),
        ...(shield === undefined
          ? {}
          : {
              d20Statistics: shield.d20Statistics,
              spellcasting: shield.spellcasting,
            }),
        ...(infernal === undefined
          ? {}
          : {
              spellcasting: infernal.spellcasting,
              d20Statistics: testCharacterD20Statistics({ str: 16, int: 16 }),
            }),
        currentHp: 22,
        maxHp: 40,
        resources: [
          resource(),
          ...(infernal?.resources ?? []),
          ...(shield?.resources ?? []),
        ],
        characterUnitRefs: [
          ...(infernal === undefined ? [] : [infernal.characterUnitRef]),
          ...(shield?.characterUnitRefs ?? []),
          supportedBattleUnitRef(
            unitLibrary.requireUnit("fighter_tactical_shift"),
          ),
        ],
      }),
    ],
  });
  const cast = spellAct({
    session: initial,
    spellId: spikeGrowthUnitId,
    slotLevel: 2,
  });
  const grown = requireSettled(
    act(
      initial,
      cast.subject,
      spikeGrowthAreaFill(findHole(cast.initialHoles, "spellAreaChoice")),
    ),
  );
  const wizardTurn = endTurn(grown.session, druidId);
  const afterFirstReady = readyRayAndEndWizardTurn(wizardTurn);
  const session = withSecondReadyRay
    ? readyRayAndEndWizardTurn(afterFirstReady, secondWizardId)
    : afterFirstReady;
  expect(snapshotBattle(session.state).currentActorId).toBe(fighterId);
  expect(secondWindUses(session)).toBe(3);
  expect(
    requireCombatant(session.state, wizardId).concentration,
  ).not.toBeNull();
  const druid = requireCombatant(session.state, druidId);
  const spike = druid.activeEffects.find(
    (effect) =>
      effect.kind === "areaMovementDistanceDamage" &&
      effect.sourceProcedureRef === cast.subject.procedureRef,
  );
  if (spike?.kind !== "areaMovementDistanceDamage") {
    throw new Error("Expected the area from the Druid's actual cast.");
  }
  expect(druid.concentration).not.toBeNull();
  return { session, spike, wizardTurn };
}

function readyRayAndEndWizardTurn(
  wizardTurn: BattleRuntimeSession,
  casterId = wizardId,
) {
  // The Wizard sees the thorns injure the Fighter.
  const ready = findAct(wizardTurn, {
    tag: "actionSpell",
    actorId: casterId,
    invocation: cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
    mode: { tag: "ready", trigger: "afterDamage" },
  });
  const readied = requireSettled(act(wizardTurn, ready.subject));
  return endTurn(readied.session, casterId);
}

function fighterState(state: BattleState) {
  const fighter = requireCombatant(state, fighterId);
  return {
    hp: fighter.hp,
    movementSpentFeet: fighter.movementSpentFeet,
    speed: effectiveWalkSpeed(state, fighter),
  };
}

function openSpikeRoll({
  session,
  spike,
}: Pick<ReturnType<typeof startFighterTurn>, "session" | "spike">) {
  const secondWind = discoverBattleActs(session).find(
    (candidate) =>
      candidate.subject.tag === "unitFeature" &&
      battleActUnitPresentation(candidate)?.unitId === "fighter_second_wind",
  );
  if (secondWind === undefined)
    throw new Error("Expected offered Second Wind.");
  const { subject, initialHoles } = secondWind;
  const healing = act(
    session,
    subject,
    damageRollFill(findHole(initialHoles, "rolledDice"), 3),
  );
  const use = answer(
    healing,
    subject,
    unitFeatureDecisionFill(
      transactionHoleForTest(healing, "unitFeatureDecision"),
      "use",
    ),
  );
  const order = answer(
    use,
    subject,
    unitFeatureDecisionFill(
      transactionHoleForTest(use, "unitFeatureDecision"),
      "moveFirst",
    ),
  );
  const movement = transactionHoleForTest(order, "movement");
  expect(movement.movementBudgetFeet).toBe(15);
  const moved = answer(
    order,
    subject,
    movementFill(movement, {
      path: testMovementPath({
        distanceFeet: 5,
        difficultTerrain: "areaDifficultTerrain",
      }),
      provokedOpportunityAttacks: [],
      areaDifficultTerrain: movementHazardTerrainAsAsked(movement, {
        areaId: spike.areaId,
        damageDistanceFeet: 5,
      }),
    }),
  );
  const spikeRoll = transactionHoleForTest(moved, "rolledDice");
  expect(spikeRoll).toMatchObject({
    critical: false,
    areaMovementDistanceDamage: {
      targetId: fighterId,
      sourceCombatantId: druidId,
      areaId: spike.areaId,
      distanceFeet: 5,
      damage: { expr: { dice: 2, dieSize: 4 }, damageType: "piercing" },
    },
  });
  expect(fighterState(moved.resolution.session.state)).toEqual({
    hp: 22,
    movementSpentFeet: 0,
    speed: 30,
  });
  return answer(moved, subject, damageRollFillWithGroups(spikeRoll, [[2, 2]]));
}

function releaseRay(
  spikeDamage: BattleRuntimeTransactionResult,
  resolve: BattleProcedureRoute["resolve"] | null,
) {
  const decision = battleFrontierInterruptDecisionForState(
    spikeDamage.resolution.session.state,
  );
  const choice = decision?.choices.find(
    (candidate) =>
      candidate.kind === "nestedProcedure" &&
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === "releaseReadiedSpell" &&
      candidate.subject.readiedSpellCasterId === wizardId,
  );
  if (
    decision?.trigger !== "afterDamage" ||
    choice?.kind !== "nestedProcedure"
  ) {
    throw new Error(
      "Expected the Wizard's admitted damage-triggered Ready Ray.",
    );
  }
  const ray = choice.subject;
  if (ray.tag !== "runtimeCommand" || ray.command !== "releaseReadiedSpell") {
    throw new Error("Expected the offered Ready Ray subject.");
  }
  const pending = transactionNextAnswerForTest(spikeDamage);
  const operation = {
    kind: "interruptDecision" as const,
    fill: interruptDecisionFill(decision.decisionHole, {
      kind: "resolve",
      responderId: wizardId,
      choice: {
        kind: "releaseReadiedSpell",
        procedureRef: ray.procedureRef,
        fills: [],
      },
    }),
  };
  const release =
    resolve === null
      ? settleBattleRuntimeTransaction({ ...pending, operation })
      : settleBattleRuntimeTransactionWithProcedure({
          ...pending,
          operation,
          procedure: {
            subject: ray,
            implementationId: rayImplementationId,
            resolve,
          },
        });
  return { ray, release };
}

function shieldFighter(session: BattleRuntimeSession) {
  const fighter = snapshotBattle(session.state).combatants.find(
    ({ combatantId }) => combatantId === fighterId,
  );
  const owner = session.context.characters
    .get(fighterId)
    ?.resourceOwnership.find(
      ({ purpose }) =>
        purpose.tag === "spellAccessFreeCast" && purpose.spellId === "shield",
    );
  if (fighter?.origin.kind !== "character")
    throw new Error("Expected a Fighter character in the battle snapshot.");
  if (owner === undefined)
    throw new Error("Expected the Fighter's Magic Initiate Shield resource.");
  const freeCast = fighter.origin.resources.find(
    ({ resourcePoolRef }) => resourcePoolRef === owner.resourcePoolRef,
  );
  if (freeCast?.usage !== "limited")
    throw new Error(
      "Expected a limited use count for the Fighter's free Shield.",
    );
  return {
    ...fighterState(session.state),
    armorClass: fighter.armorClass,
    reactionAvailable: fighter.reactionAvailable,
    spellSlots: fighter.origin.spellcasting?.spellSlots,
    shieldUses: freeCast.usesRemaining,
  };
}

function rayAgainstShield(
  release: BattleRuntimeTransactionResult,
  ray: BattleSubject,
  hp: number,
  total = 14,
) {
  const target = transactionHoleForTest(release, "targetChoice");
  const targeted = answer(
    release,
    ray,
    spellTargetFill(target, "ray_of_frost", wizardId, fighterId),
  );
  const attack = transactionHoleForTest(targeted, "attackRoll");
  expect(attack.attackBonus).toBe(5);
  const before = {
    hp,
    movementSpentFeet: 0,
    speed: 30,
    armorClass: 10,
    reactionAvailable: true,
    spellSlots: [],
    shieldUses: 1,
  };
  expect(shieldFighter(targeted.resolution.session)).toEqual(before);
  const attackFill = attackRollFill(attack, {
    total,
    naturalD20: total - Number(attack.attackBonus),
  });
  const routeId = currentInterruptCheckpoint(targeted.resolution.session.state)
    ?.activeInterrupt?.procedureRouteId;
  const rolled = answer(targeted, ray, attackFill);
  expect(shieldFighter(rolled.resolution.session)).toEqual(before);
  const frontier = rolled.resolution.envelope.frontier;
  expect(
    frontier.kind === "holes"
      ? {
          kind: frontier.kind,
          holes: frontier.holes.map(({ kind }) => kind),
        }
      : frontier.kind === "interruptDecision"
        ? {
            kind: frontier.kind,
            trigger: frontier.trigger,
          }
        : { kind: frontier.kind },
  ).toEqual({ kind: "interruptDecision", trigger: "attackHit" });
  if (frontier.kind !== "interruptDecision")
    throw new Error("Expected the Ray's attack-hit decision.");
  const shield = frontier.choices.find(
    (choice) =>
      choice.kind === "nestedProcedure" &&
      choice.subject.command === "castTriggeredReactionSpell",
  );
  if (
    shield?.kind !== "nestedProcedure" ||
    shield.subject.command !== "castTriggeredReactionSpell"
  )
    throw new Error("Expected the Fighter's offered Shield.");
  expect(shield.subject.reactorId).toBe(fighterId);
  expect(
    characterSpellInvocationRefForProcedureRefForTest(
      rolled.resolution.session,
      fighterId,
      shield.subject.procedureRef,
    ),
  ).toMatchObject({
    tag: "spellAccessFreeCast",
    spellId: "shield",
    procedure: "triggeredArmorDefense",
  });
  return {
    before,
    rolled,
    frontier,
    shield: shield.subject,
    attackFill,
    routeId,
  };
}

type OfferedRayShield = ReturnType<typeof rayAgainstShield>;

function rayShieldOperation(
  { frontier, shield }: OfferedRayShield,
  reply: "accept" | "decline",
  fills: readonly BattleFill[] = [],
) {
  return {
    kind: "interruptDecision" as const,
    fill: interruptDecisionFill(
      frontier.decisionHole,
      reply === "decline"
        ? { kind: "decline", responderId: fighterId }
        : {
            kind: "resolve",
            responderId: fighterId,
            choice: {
              kind: "castTriggeredReactionSpell",
              procedureRef: shield.procedureRef,
              fills,
            },
          },
    ),
  };
}

function acceptRayShield(
  defended: OfferedRayShield,
  hp = defended.before.hp,
  pending = transactionNextAnswerForTest(defended.rolled),
) {
  const finished = requireSettled(
    settleBattleRuntimeTransaction({
      ...pending,
      operation: rayShieldOperation(defended, "accept"),
    }),
  );
  expect(shieldFighter(finished.session)).toEqual({
    ...defended.before,
    hp,
    armorClass: 15,
    reactionAvailable: false,
    shieldUses: 0,
  });
  return finished;
}

function expectFinishedShieldTacticalShift(
  finished: ReturnType<typeof requireSettled>,
) {
  expect(secondWindUses(finished.session)).toBe(2);
  expect(finished.resolution.movements).toEqual([
    expect.objectContaining({ moverId: fighterId, movementCostFeet: 10 }),
  ]);
  expect(finished.session.state.interruptStack).toEqual([]);
  expect(finished.session.state.readiedSpells.has(wizardId)).toBe(false);
  expect(requireCombatant(finished.session.state, wizardId)).toMatchObject({
    reactionAvailable: false,
    concentration: null,
  });
  expect(
    requireCombatant(finished.session.state, druidId).concentration,
  ).not.toBeNull();
  expect(
    finished.session.state.currentTurnResources.spellSlotUsesThisTurn,
  ).toEqual([]);
  expect(
    snapshotBattle(endTurn(finished.session, fighterId).state).currentActorId,
  ).toBe(druidId);
}

test("native action Ray offers Shield and the same 14 misses AC 15", () => {
  const { wizardTurn } = startFighterTurn(false, false, false, true);
  const ray = findAct(wizardTurn, {
    tag: "actionSpell",
    actorId: wizardId,
    invocation: cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
    mode: { tag: "cast" },
  });
  acceptRayShield(
    rayAgainstShield(act(wizardTurn, ray.subject), ray.subject, 22),
  );
});

test.for(["live", "restored"] as const)(
  "%s direct Ready Ray pays to release and offers Shield",
  (mode) => {
    const { session } = startFighterTurn(false, false, false, true);
    const ray = discoverBattleActs(session).find(
      ({ subject }) =>
        subject.tag === "runtimeCommand" &&
        subject.command === "releaseReadiedSpell" &&
        subject.readiedSpellCasterId === wizardId,
    );
    if (ray === undefined)
      throw new Error("Expected a discoverable direct Ready Ray.");
    const release = act(session, ray.subject);
    expect(
      requireCombatant(release.resolution.session.state, wizardId)
        .reactionAvailable,
    ).toBe(true);
    const defended = rayAgainstShield(release, ray.subject, 22);
    expect(defended.frontier.choices).toEqual([
      expect.objectContaining({
        kind: "nestedProcedure",
        subject: defended.shield,
      }),
    ]);
    const offeredShield = transactionNextAnswerForTest(defended.rolled);
    expect(
      requireCombatant(offeredShield.session.state, wizardId).reactionAvailable,
    ).toBe(false);
    let pendingShield = offeredShield;
    if (mode === "restored") {
      const restored = restoreShieldAnswer(offeredShield);
      pendingShield = refusedShieldAnswer(
        restored,
        settleBattleRuntimeTransaction({
          ...restored,
          operation: ordinary(ray.subject, defended.attackFill),
        }),
      );
    }
    const finished = acceptRayShield(defended, 22, pendingShield);
    expect(finished.session.state.readiedSpells.has(wizardId)).toBe(false);
    expect(requireCombatant(finished.session.state, wizardId)).toMatchObject({
      concentration: null,
      reactionAvailable: false,
    });
    expect(
      snapshotBattle(endTurn(finished.session, fighterId).state).currentActorId,
    ).toBe(druidId);
  },
);

test.for(["native", "selected Core"] as const)(
  "%s Ready Ray offers the Fighter Shield before Cold damage",
  (route) => {
    const spike = openSpikeRoll(startFighterTurn(false, false, false, true));
    expect(
      spike.resolution.session.state.currentTurnResources.spellSlotUsesThisTurn,
    ).toEqual([]);
    const resolve = vi.fn(coreRay);
    const { ray, release } = releaseRay(
      spike,
      route === "native" ? null : resolve,
    );
    if (route === "selected Core") expect(resolve).toHaveBeenCalled();
    const defended = rayAgainstShield(release, ray, 18);
    const finished = acceptRayShield(defended, 26);
    expectFinishedShieldTacticalShift(finished);
  },
);

type PendingShieldAnswer = ReturnType<typeof transactionNextAnswerForTest>;

function restoreShieldAnswer(
  pending: PendingShieldAnswer,
  resolve?: BattleProcedureRoute["resolve"],
) {
  const retained = Result.getOrThrow(
    retainBattleRuntimeContinuation(pending.session, pending.transaction),
  );
  const restored = Result.getOrThrow(
    restoreBattleRuntimeContinuation(
      structuredClone(retained),
      undefined,
      resolve === undefined
        ? undefined
        : new Map([[rayImplementationId, resolve]]),
    ),
  );
  if (restored.transaction === null)
    throw new Error("Expected a restored Ready Ray answer.");
  expect(restored.session.state).toEqual(pending.session.state);
  expect(
    battlePendingTransactionEnvelopeForSession(
      restored.transaction,
      restored.session,
    ),
  ).toEqual(
    battlePendingTransactionEnvelopeForSession(
      pending.transaction,
      pending.session,
    ),
  );
  return { session: restored.session, transaction: restored.transaction };
}

function refusedShieldAnswer(
  input: PendingShieldAnswer,
  result: BattleRuntimeTransactionResult,
): PendingShieldAnswer {
  if (result.tag !== "invalid" || result.transaction === null)
    throw new Error(
      `Expected the rejected answer to retain its frontier, got ${result.tag}: ${result.resolution.tag === "invalid" ? result.resolution.message : ""}`,
    );
  expect(result.resolution.session.state).toEqual(input.session.state);
  expect(
    battlePendingTransactionEnvelopeForSession(
      result.transaction,
      result.resolution.session,
    ),
  ).toEqual(
    battlePendingTransactionEnvelopeForSession(
      input.transaction,
      input.session,
    ),
  );
  return {
    session: result.resolution.session,
    transaction: result.transaction,
  };
}

test.for([
  { route: "native", reply: "accept", total: 15 },
  { route: "Core", reply: "accept", total: 15 },
  { route: "Core", reply: "decline", total: 14 },
] as const)(
  "$route Ready Ray keeps a $total hit after Shield response $reply",
  ({ route, reply, total }) => {
    const spike = openSpikeRoll(startFighterTurn(false, false, false, true));
    const resolve = vi.fn(coreRay);
    const { ray, release } = releaseRay(
      spike,
      route === "native" ? null : resolve,
    );
    const defended = rayAgainstShield(release, ray, 18, total);
    const shieldQuestion = transactionNextAnswerForTest(defended.rolled);
    const isRestoredCore = route === "Core" && reply === "accept";
    const admittedShield = isRestoredCore
      ? restoreShieldAnswer(shieldQuestion, resolve)
      : shieldQuestion;
    const shieldResponse = rayShieldOperation(defended, reply);
    const retryShield = isRestoredCore
      ? refusedShieldAnswer(
          admittedShield,
          settleBattleRuntimeTransaction({
            ...admittedShield,
            operation: rayShieldOperation(defended, "accept", [
              defended.attackFill,
            ]),
          }),
        )
      : admittedShield;

    const damageQuestion = settleBattleRuntimeTransaction({
      ...retryShield,
      operation: shieldResponse,
    });
    const cold = transactionHoleForTest(damageQuestion, "rolledDice");
    expect(cold).toMatchObject({ critical: false });
    const paidShield = reply === "accept";
    const defending = {
      ...defended.before,
      armorClass: paidShield ? 15 : 10,
      reactionAvailable: !paidShield,
      shieldUses: paidShield ? 0 : 1,
    };
    expect(shieldFighter(damageQuestion.resolution.session)).toEqual(defending);
    expect(secondWindUses(damageQuestion.resolution.session)).toBe(2);
    const pendingCold = transactionNextAnswerForTest(damageQuestion);
    if (route === "Core") {
      expect(defended.routeId).toMatch(/^[0-9a-f-]{36}$/);
      expect(
        currentInterruptCheckpoint(pendingCold.session.state)?.activeInterrupt,
      ).toMatchObject({ subject: ray, procedureRouteId: defended.routeId });
      resolve.mockClear();
      expect(
        settleBattleRuntimeTransaction({
          ...retryShield,
          operation: shieldResponse,
        }),
      ).toMatchObject({ tag: "defect", issue: { tag: "foreignTransaction" } });
      expect(resolve).not.toHaveBeenCalled();
    }

    let readyToRoll = pendingCold;
    if (isRestoredCore) {
      const restoredCold = restoreShieldAnswer(pendingCold, resolve);
      const badDamage = damageRollFill(cold, 9);
      readyToRoll = refusedShieldAnswer(
        restoredCold,
        settleBattleRuntimeTransaction({
          ...restoredCold,
          operation: ordinary(ray, badDamage),
        }),
      );
      expect(shieldFighter(readyToRoll.session)).toEqual(defending);
    }
    const damageOperation = ordinary(ray, damageRollFill(cold, 4));
    const finished = requireSettled(
      settleBattleRuntimeTransaction({
        ...readyToRoll,
        operation: damageOperation,
      }),
    );
    if (route === "Core") {
      expect(
        settleBattleRuntimeTransaction({
          ...readyToRoll,
          operation: damageOperation,
        }),
      ).toMatchObject({ tag: "defect", issue: { tag: "foreignTransaction" } });
    }
    expect(shieldFighter(finished.session)).toEqual({
      ...defending,
      hp: 22,
      speed: 20,
    });
    expectFinishedShieldTacticalShift(finished);
  },
);

test("a restored Core Ray returns to the pending Tactical Shift healing after Spike Growth damage", () => {
  const spikeDamage = openSpikeRoll(startFighterTurn());
  const state = spikeDamage.resolution.session.state;
  const frame = currentInterruptCheckpoint(state);
  expect({
    tag: spikeDamage.tag,
    frontier: spikeDamage.resolution.envelope.frontier.kind,
    trigger: frame?.trigger ?? null,
    ...fighterState(state),
  }).toEqual({
    tag: "needsHoles",
    frontier: "interruptDecision",
    trigger: "afterDamage",
    hp: 18,
    movementSpentFeet: 0,
    speed: 30,
  });
  expect(frame).toMatchObject({
    damageResult: {
      sourceId: druidId,
      targetId: fighterId,
      amount: 4,
      hpLoss: 4,
    },
  });
  expect(frame).not.toHaveProperty("damageResult.hit");
  expect(snapshotBattle(state).turn.bonusActionQuotaAvailable).toBe(false);
  expect(secondWindUses(spikeDamage.resolution.session)).toBe(2);
  const resolve = vi.fn(coreRay);
  const { ray, release } = releaseRay(spikeDamage, resolve);
  const target = transactionHoleForTest(release, "targetChoice");
  const targeted = answer(
    release,
    ray,
    spellTargetFill(target, "ray_of_frost", wizardId, fighterId),
  );
  const attack = transactionHoleForTest(targeted, "attackRoll");
  expect(resolve).toHaveBeenCalled();
  const pending = transactionNextAnswerForTest(targeted);
  const retained = Result.getOrThrow(
    retainBattleRuntimeContinuation(pending.session, pending.transaction),
  );
  const restored = Result.getOrThrow(
    restoreBattleRuntimeContinuation(
      structuredClone(retained),
      undefined,
      new Map([[rayImplementationId, resolve]]),
    ),
  );
  if (restored.transaction === null)
    throw new Error("Expected a pending Ray after restore.");
  expect(restored.session.state).toEqual(pending.session.state);
  expect(
    battlePendingTransactionEnvelopeForSession(
      restored.transaction,
      restored.session,
    ),
  ).toEqual({ tag: "valid", envelope: targeted.resolution.envelope });
  const refused = settleBattleRuntimeTransaction({
    ...restored,
    operation: ordinary(
      ray,
      attackRollFill(attack, { total: 15.5, naturalD20: 15 }),
    ),
  });
  if (refused.tag !== "invalid" || refused.transaction === null) {
    throw new Error(
      `Expected the bad Ray roll to leave a retry, got ${refused.tag}.`,
    );
  }
  expect(refused.resolution.session.state).toEqual(restored.session.state);
  expect(
    battlePendingTransactionEnvelopeForSession(
      refused.transaction,
      refused.resolution.session,
    ),
  ).toEqual({ tag: "valid", envelope: targeted.resolution.envelope });
  resolve.mockClear();
  const rolled = settleBattleRuntimeTransaction({
    session: refused.resolution.session,
    transaction: refused.transaction,
    operation: ordinary(
      ray,
      attackRollFill(attack, {
        total: 15 + Number(attack.attackBonus),
        naturalD20: 15,
      }),
    ),
  });
  expect(resolve).toHaveBeenCalled();
  expect({
    tag: rolled.tag,
    frontier: rolled.resolution.envelope.frontier.kind,
    ...fighterState(rolled.resolution.session.state),
  }).toEqual({
    tag: "needsHoles",
    frontier: "holes",
    hp: 18,
    movementSpentFeet: 0,
    speed: 30,
  });
  const rayDamage = transactionHoleForTest(rolled, "rolledDice");
  const settled = requireSettled(
    answer(rolled, ray, damageRollFill(rayDamage, 3)),
  );
  const final = settled.session;
  expect(fighterState(final.state)).toEqual({
    hp: 23,
    movementSpentFeet: 0,
    speed: 20,
  });
  expect(settled.resolution.movements).toEqual([
    expect.objectContaining({ moverId: fighterId, movementCostFeet: 10 }),
  ]);
  expect(snapshotBattle(final.state).turn.bonusActionQuotaAvailable).toBe(
    false,
  );
  expect(secondWindUses(final)).toBe(2);
  expect(final.state.interruptStack).toEqual([]);
  const wizard = requireCombatant(final.state, wizardId);
  expect(wizard).toMatchObject({
    reactionAvailable: false,
    concentration: null,
  });
  expect(final.state.readiedSpells.has(wizardId)).toBe(false);
  expect(requireCombatant(final.state, druidId).concentration).not.toBeNull();
  expect(
    findAct(final, {
      tag: "runtimeCommand",
      command: "move",
      actorId: fighterId,
    }).initialHoles,
  ).toContainEqual(
    expect.objectContaining({ kind: "movement", movementBudgetFeet: 20 }),
  );
  const ended = endTurn(final, fighterId);
  expect(snapshotBattle(ended.state).currentActorId).toBe(druidId);
  expect(fighterState(ended.state)).toMatchObject({ hp: 23, speed: 20 });
  expect(secondWindUses(ended)).toBe(2);
});

function targetReadyRay(
  spikeDamage: BattleRuntimeTransactionResult,
  resolve: BattleProcedureRoute["resolve"] | null = coreRay,
) {
  const { ray, release } = releaseRay(spikeDamage, resolve);
  const targetHole = transactionHoleForTest(release, "targetChoice");
  const target = spellTargetFill(
    targetHole,
    "ray_of_frost",
    wizardId,
    fighterId,
  );
  const targeted = answer(release, ray, {
    ...target,
    spatialFacts: [
      ...(target.spatialFacts ?? []),
      ...damageSourceFactsAsAsked(targetHole, {
        nearSourceId: wizardId,
        reactorIds: [fighterId],
        reactorSeesSource: true,
      }),
    ],
  });
  const attack = transactionHoleForTest(targeted, "attackRoll");
  return { ray, targeted, attack };
}

function readyRayDamageRoll(
  spikeDamage: BattleRuntimeTransactionResult,
  resolve: BattleProcedureRoute["resolve"] | null = coreRay,
) {
  const { ray, targeted, attack } = targetReadyRay(spikeDamage, resolve);
  const rolled = answer(
    targeted,
    ray,
    attackRollFill(attack, {
      total: 15 + Number(attack.attackBonus),
      naturalD20: 15,
    }),
  );
  return {
    ray,
    rolled,
    damage: damageRollFill(transactionHoleForTest(rolled, "rolledDice"), 4),
  };
}

function openSecondRay(withRebuke = false) {
  const spikeDamage = openSpikeRoll(startFighterTurn(withRebuke, true));
  expect(fighterState(spikeDamage.resolution.session.state).hp).toBe(18);
  const resolveRay = vi.fn(coreRay);
  const { ray: firstRay, release } = releaseRay(spikeDamage, resolveRay);
  const target = transactionHoleForTest(release, "targetChoice");
  const targeted = answer(
    release,
    firstRay,
    nestedRayTarget(target, wizardId, withRebuke),
  );
  const attack = transactionHoleForTest(targeted, "attackRoll");
  const rolled = answer(
    targeted,
    firstRay,
    attackRollFill(attack, {
      total: 15 + Number(attack.attackBonus),
      naturalD20: 15,
    }),
  );
  const damage = damageRollFill(
    transactionHoleForTest(rolled, "rolledDice"),
    4,
  );
  const waiting = answer(rolled, firstRay, damage);
  const pending = transactionNextAnswerForTest(waiting);
  const { state } = pending.session;
  const checkpoint = currentInterruptCheckpoint(state);
  expect(checkpoint).toMatchObject({
    trigger: "afterDamage",
    damageResult: {
      sourceId: wizardId,
      targetId: fighterId,
      amount: 4,
      hpLoss: 4,
    },
  });
  expect(fighterState(state)).toEqual({
    hp: 14,
    speed: 20,
    movementSpentFeet: 0,
  });
  expect(secondWindUses(pending.session)).toBe(2);
  expect(requireCombatant(state, wizardId)).toMatchObject({
    reactionAvailable: false,
    concentration: null,
  });
  expect(state.readiedSpells.has(wizardId)).toBe(false);
  expect(requireCombatant(state, secondWizardId).reactionAvailable).toBe(true);
  const decision = battleFrontierInterruptDecisionForState(state);
  const offer = decision?.choices.find(
    (choice) =>
      choice.kind === "nestedProcedure" &&
      choice.subject.tag === "runtimeCommand" &&
      choice.subject.command === "releaseReadiedSpell" &&
      choice.subject.readiedSpellCasterId === secondWizardId,
  );
  if (decision?.trigger !== "afterDamage" || offer?.kind !== "nestedProcedure")
    throw new Error(
      "Expected the second Wizard's Ready release after the first Ray.",
    );
  const secondRay = offer.subject;
  if (
    secondRay.tag !== "runtimeCommand" ||
    secondRay.command !== "releaseReadiedSpell"
  )
    throw new Error("Expected the second Wizard's offered Ready Ray subject.");
  expect(decision.decisionHole.eligibleResponders).toContain(secondWizardId);
  expect(secondRay.procedureRef).not.toBe(firstRay.procedureRef);
  expect(state.readiedSpells.get(secondWizardId)?.procedureRef).toBe(
    secondRay.procedureRef,
  );
  expect(requireCombatant(state, secondWizardId).concentration).toMatchObject({
    sourceProcedureRef: secondRay.procedureRef,
    effectKind: "readiedSpell",
  });

  expect(resolveRay).toHaveBeenCalled();
  resolveRay.mockClear();
  const selectOfferedInterruptProcedure = vi.fn(() => rayImplementationId);
  const selected = settleBattleRuntimeTransaction({
    ...pending,
    operation: {
      kind: "interruptDecision",
      fill: interruptDecisionFill(decision.decisionHole, {
        kind: "resolve",
        responderId: secondWizardId,
        choice: {
          kind: "releaseReadiedSpell",
          procedureRef: secondRay.procedureRef,
          fills: [],
        },
      }),
    },
    interruptProcedureDeployment: {
      selectOfferedInterruptProcedure,
      dependencies: new Map([[rayImplementationId, resolveRay]]),
    },
  });
  expect(selectOfferedInterruptProcedure).toHaveBeenCalledExactlyOnceWith(
    secondRay,
  );
  if (selected.tag === "defect") {
    expect(selected.resolution.session).toBe(pending.session);
    expect(
      battlePendingTransactionEnvelopeForSession(
        pending.transaction,
        pending.session,
      ),
    ).toEqual({
      tag: "valid",
      envelope: waiting.resolution.envelope,
    });
    expect(resolveRay).not.toHaveBeenCalled();
  }
  const { frontier } = selected.resolution.envelope;
  expect({
    tag: selected.tag,
    ...(frontier.kind === "holes"
      ? {
          subject: frontier.replaySubject,
          questions: frontier.holes.map(({ kind }) => kind),
        }
      : { frontier: frontier.kind }),
    ...(selected.tag === "defect" ? { issue: selected.issue } : {}),
    ...(selected.resolution.tag === "invalid"
      ? { message: selected.resolution.message }
      : {}),
  }).toEqual({
    tag: "needsHoles",
    subject: secondRay,
    questions: ["targetChoice"],
  });
  return { firstResponse: pending, secondRay, selected, resolveRay };
}

test("a second selected Ready Ray can begin while the first Core Ray waits", () => {
  openSecondRay();
});

function nestedRayTarget(
  hole: Parameters<typeof spellTargetFill>[0],
  caster: typeof wizardId,
  withRebuke: boolean,
) {
  const target = spellTargetFill(hole, "ray_of_frost", caster, fighterId);
  if (!withRebuke) return target;
  return {
    ...target,
    spatialFacts: [
      ...(target.spatialFacts ?? []),
      ...damageSourceFactsAsAsked(hole, {
        nearSourceId: caster,
        reactorIds: [fighterId],
        reactorSeesSource: true,
      }),
    ],
  };
}

function restoreNestedRay(
  pending: ReturnType<typeof transactionNextAnswerForTest>,
  resolve: BattleProcedureRoute["resolve"],
) {
  const retained = Result.getOrThrow(
    retainBattleRuntimeContinuation(pending.session, pending.transaction),
  );
  return restoreNestedRayFrom(retained, resolve);
}

function restoreNestedRayFrom(
  retained: Parameters<typeof restoreBattleRuntimeContinuation>[0],
  resolve: BattleProcedureRoute["resolve"],
) {
  const restored = Result.getOrThrow(
    restoreBattleRuntimeContinuation(
      structuredClone(retained),
      undefined,
      new Map([[rayImplementationId, resolve]]),
    ),
  );
  if (restored.transaction === null)
    throw new Error("Expected the restored Ray question.");
  return { session: restored.session, transaction: restored.transaction };
}

function observeNestedReturns() {
  const execute = attackExecution.executeCandidateAttack;
  type Program = Parameters<typeof execute>[0];
  type World = {
    caster: typeof wizardId;
    fighterHp: number;
    speed: number;
    wizardBHp: number;
  };
  const returns: World[] = [];
  let throwInFirst = false;

  function* caller(child: Program, caster: typeof wizardId): Program {
    const completion = yield* child;
    const world = yield {
      kind: "read",
      query: (state) => {
        if (caster === wizardId && throwInFirst)
          throw new Error("Injected outer Core read failure.");
        const fighter = fighterState(state);
        return {
          caster,
          fighterHp: Number(fighter.hp),
          speed: fighter.speed,
          wizardBHp: Number(requireCombatant(state, secondWizardId).hp),
        };
      },
    };
    returns.push(world as World);
    return completion;
  }

  const host = vi
    .spyOn(attackExecution, "executeCandidateAttack")
    .mockImplementation((program, state, settle) => {
      const subject =
        currentInterruptCheckpoint(state)?.activeInterrupt?.subject;
      return execute(
        subject?.command === "releaseReadiedSpell"
          ? caller(program, subject.readiedSpellCasterId)
          : program,
        state,
        settle,
      );
    });
  return {
    host,
    returns,
    throwDuringFirstReturn: () => {
      throwInFirst = true;
    },
    allowFirstReturn: () => {
      throwInFirst = false;
    },
  };
}

function nestedRayFinished(result: BattleRuntimeTransactionResult, hp: number) {
  const finished = requireSettled(result);
  expect(fighterState(finished.session.state)).toMatchObject({ hp, speed: 20 });
  expect(secondWindUses(finished.session)).toBe(2);
  expect(finished.resolution.movements).toEqual([
    expect.objectContaining({ moverId: fighterId, movementCostFeet: 10 }),
  ]);
  for (const caster of [wizardId, secondWizardId]) {
    expect(finished.session.state.readiedSpells.has(caster)).toBe(false);
    expect(requireCombatant(finished.session.state, caster)).toMatchObject({
      reactionAvailable: false,
      concentration: null,
    });
  }
  expect(
    requireCombatant(finished.session.state, druidId).concentration,
  ).not.toBeNull();
  expect(
    snapshotBattle(endTurn(finished.session, fighterId).state).currentActorId,
  ).toBe(druidId);
  return finished;
}

function nestedRayResponse(
  session: BattleRuntimeSession,
  caster: typeof wizardId,
) {
  const decision = battleFrontierInterruptDecisionForState(session.state);
  if (decision?.trigger !== "afterDamage")
    throw new Error("Expected a native after-damage reply to the Ray.");
  expect(currentInterruptCheckpoint(session.state)).toMatchObject({
    damageResult: {
      sourceId: caster,
      targetId: fighterId,
      amount: 4,
      hpLoss: 4,
    },
  });
  expect(decision.decisionHole.eligibleResponders).toContain(fighterId);
  return decision;
}

function chooseNestedRebuke(
  pending: ReturnType<typeof transactionNextAnswerForTest>,
  decision: ReturnType<typeof nestedRayResponse>,
) {
  const rebuke = decision.choices.find(
    (choice) =>
      choice.kind === "nestedProcedure" &&
      choice.subject.command === "castTriggeredReactionSpell",
  );
  if (
    rebuke?.kind !== "nestedProcedure" ||
    rebuke.subject.command !== "castTriggeredReactionSpell"
  )
    throw new Error("Expected the Fighter's offered Rebuke.");
  const result = settleBattleRuntimeTransaction({
    ...pending,
    operation: {
      kind: "interruptDecision",
      fill: interruptDecisionFill(decision.decisionHole, {
        kind: "resolve",
        responderId: fighterId,
        choice: {
          kind: "castTriggeredReactionSpell",
          procedureRef: rebuke.subject.procedureRef,
          fills: [],
        },
      }),
    },
  });
  return { rebuke, result };
}

test.for([false, true])(
  "a selected inner Ready Ray misses with outer Rebuke %s",
  (outerRebuke, { onTestFinished }) => {
    const { host, returns } = observeNestedReturns();
    onTestFinished(() => host.mockRestore());
    const { secondRay, selected, resolveRay } = openSecondRay(outerRebuke);
    const target = transactionHoleForTest(selected, "targetChoice");
    const atTarget = restoreNestedRay(
      transactionNextAnswerForTest(selected),
      resolveRay,
    );
    const targeted = settleBattleRuntimeTransaction({
      ...atTarget,
      operation: ordinary(
        secondRay,
        nestedRayTarget(target, secondWizardId, outerRebuke),
      ),
    });
    const attack = transactionHoleForTest(targeted, "attackRoll");
    const rolled = transactionNextAnswerForTest(targeted);
    expect(returns).toEqual([]);
    const miss = attackRollFill(attack, {
      total: 1 + Number(attack.attackBonus),
      naturalD20: 1,
    });
    if (!outerRebuke) {
      const comparison = restoreNestedRay(rolled, resolveRay);
      const rolledHit = settleBattleRuntimeTransaction({
        ...comparison,
        operation: ordinary(
          secondRay,
          attackRollFill(attack, {
            total: 15 + Number(attack.attackBonus),
            naturalD20: 15,
          }),
        ),
      });
      const unasked = damageRollFill(
        transactionHoleForTest(rolledHit, "rolledDice"),
        4,
      );
      const refused = settleBattleRuntimeTransaction({
        ...rolled,
        operation: ordinary(secondRay, miss, unasked),
      });
      if (refused.tag !== "invalid")
        throw new Error("Expected retry for unasked Ray damage.");
      expect(refused.resolution.session).toBe(rolled.session);
      expect(refused.transaction).toBe(rolled.transaction);
      expect(returns.filter(({ caster }) => caster === wizardId)).toEqual([]);
      returns.length = 0;
    }
    const missed = settleBattleRuntimeTransaction({
      ...rolled,
      operation: ordinary(secondRay, miss),
    });
    if (outerRebuke) {
      const pending = transactionNextAnswerForTest(missed);
      expect(returns.map(({ caster }) => caster)).toEqual([secondWizardId]);
      const decision = nestedRayResponse(pending.session, wizardId);
      expect(missed.resolution.envelope.frontier).toEqual(decision);
      const comparison = restoreNestedRay(pending, resolveRay);
      const { rebuke, result } = chooseNestedRebuke(comparison, decision);
      const save = transactionHoleForTest(result, "savingThrowOutcome");
      const wrongCaster = answer(
        result,
        rebuke.subject,
        savingThrowOutcomeFill(save, [
          { targetId: secondWizardId, succeeded: true, withoutRoll: true },
        ]),
      );
      if (wrongCaster.tag !== "invalid" || wrongCaster.transaction === null)
        throw new Error("Expected Rebuke to refuse the second Wizard's save.");
      const rightCaster = settleBattleRuntimeTransaction({
        session: wrongCaster.resolution.session,
        transaction: wrongCaster.transaction,
        operation: ordinary(
          rebuke.subject,
          savingThrowOutcomeFill(save, [
            { targetId: wizardId, succeeded: true, withoutRoll: true },
          ]),
        ),
      });
      transactionHoleForTest(rightCaster, "rolledDice");
      expect(returns.slice(1).map(({ caster }) => caster)).toEqual([
        secondWizardId,
      ]);
      returns.length = 1;
      const old = settleBattleRuntimeTransaction({
        ...rolled,
        operation: ordinary(secondRay, miss),
      });
      expect(old).toMatchObject({
        tag: "defect",
        issue: { tag: "foreignTransaction" },
      });
      nestedRayFinished(
        settleBattleRuntimeTransaction({
          ...pending,
          operation: declineRayOperation(decision),
        }),
        22,
      );
    } else {
      nestedRayFinished(missed, 22);
    }
    expect(
      returns.map(({ caster, fighterHp, speed }) => ({
        caster,
        fighterHp,
        speed,
      })),
    ).toEqual(
      [secondWizardId, wizardId].map((caster) => ({
        caster,
        fighterHp: 14,
        speed: 20,
      })),
    );
  },
);

test.for(["decline", "rollback"] as const)(
  "two selected Ready Rays wait through native reactions (%s)",
  (reply, { onTestFinished }) => {
    const observation = observeNestedReturns();
    const { host, returns } = observation;
    onTestFinished(() => host.mockRestore());
    const { firstResponse, secondRay, selected, resolveRay } =
      openSecondRay(true);
    const target = transactionHoleForTest(selected, "targetChoice");
    const targeted = answer(
      selected,
      secondRay,
      nestedRayTarget(target, secondWizardId, true),
    );
    const attack = transactionHoleForTest(targeted, "attackRoll");
    const rolled = answer(
      targeted,
      secondRay,
      attackRollFill(attack, {
        total: 15 + Number(attack.attackBonus),
        naturalD20: 15,
      }),
    );
    const damage = damageRollFill(
      transactionHoleForTest(rolled, "rolledDice"),
      4,
    );
    const pending = transactionNextAnswerForTest(
      answer(rolled, secondRay, damage),
    );
    expect(fighterState(pending.session.state)).toMatchObject({
      hp: 10,
      speed: 20,
    });
    const source = nestedRayResponse(pending.session, secondWizardId);
    expect(returns).toEqual([]);

    const stale = settleBattleRuntimeTransaction({
      ...firstResponse,
      operation: declineRayOperation(
        nestedRayResponse(firstResponse.session, wizardId),
      ),
    });
    expect(stale).toMatchObject({
      tag: "defect",
      issue: { tag: "foreignTransaction" },
    });
    const restored = restoreNestedRay(pending, resolveRay);
    const refused = settleBattleRuntimeTransaction({
      ...restored,
      operation: ordinary(secondRay, damage),
    });
    if (refused.tag !== "invalid" || refused.transaction === null)
      throw new Error(
        "Expected the old Ray damage answer to leave the native reply open.",
      );
    const retry = {
      session: refused.resolution.session,
      transaction: refused.transaction,
    };
    expect(nestedRayResponse(retry.session, secondWizardId)).toEqual(source);
    expect(returns).toEqual([]);

    const wizardBHp = Number(
      requireCombatant(retry.session.state, secondWizardId).hp,
    );
    if (reply === "decline") {
      const returned = settleBattleRuntimeTransaction({
        ...retry,
        operation: declineRayOperation(source),
      });
      const pastB = transactionNextAnswerForTest(returned);
      const decision = nestedRayResponse(pastB.session, wizardId);
      expect(returned.resolution.envelope.frontier).toEqual(decision);
      expect(returns.map(({ caster }) => caster)).toEqual([secondWizardId]);
      nestedRayFinished(
        settleBattleRuntimeTransaction({
          ...pastB,
          operation: declineRayOperation(decision),
        }),
        18,
      );
    } else {
      const { rebuke, result: rebukePending } = chooseNestedRebuke(
        retry,
        source,
      );
      const save = savingThrowOutcomeFill(
        transactionHoleForTest(rebukePending, "savingThrowOutcome"),
        [{ targetId: secondWizardId, succeeded: true, withoutRoll: true }],
      );
      const fire = findHole(rebuke.initialHoles, "rolledDice");
      const refusal = answer(
        rebukePending,
        rebuke.subject,
        save,
        damageRollFillWithGroups(fire, [[4, 11]]),
      );
      if (refusal.tag !== "invalid" || refusal.transaction === null)
        throw new Error("Expected a retry at Rebuke damage on Wizard B.");
      const fireRetry = {
        session: refusal.resolution.session,
        transaction: refusal.transaction,
      };
      const before = battlePendingTransactionEnvelopeForSession(
        fireRetry.transaction,
        fireRetry.session,
      );
      if (before.tag !== "valid" || before.envelope.frontier.kind !== "holes")
        throw new Error("Expected the admitted Rebuke damage envelope.");
      expect(before.envelope.frontier.holes.map(({ kind }) => kind)).toEqual([
        "rolledDice",
      ]);
      const operation = ordinary(
        rebuke.subject,
        damageRollFillWithGroups(
          findHole(before.envelope.frontier.holes, "rolledDice"),
          [[4, 6]],
        ),
      );
      const retained = Result.getOrThrow(
        retainBattleRuntimeContinuation(
          fireRetry.session,
          fireRetry.transaction,
        ),
      );
      expect(returns).toEqual([]);
      observation.throwDuringFirstReturn();
      const failed = settleBattleRuntimeTransaction({
        ...fireRetry,
        operation,
      });
      expect(failed).toMatchObject({
        tag: "defect",
        resolution: {
          message: expect.stringContaining("Injected outer Core read failure."),
        },
      });
      expect(failed.resolution.session).toBe(fireRetry.session);
      expect(failed.resolution.envelope).toEqual(before.envelope);
      expect(returns).toEqual([
        {
          caster: secondWizardId,
          fighterHp: 10,
          speed: 20,
          wizardBHp: wizardBHp - 5,
        },
      ]);
      expect(
        settleBattleRuntimeTransaction({ ...fireRetry, operation }),
      ).toMatchObject({
        tag: "defect",
        issue: { tag: "foreignTransaction" },
      });
      expect(returns).toHaveLength(1);
      returns.length = 0;
      observation.allowFirstReturn();
      const fresh = restoreNestedRayFrom(retained, resolveRay);
      expect(returns).toEqual([]);
      const finished = nestedRayFinished(
        settleBattleRuntimeTransaction({ ...fresh, operation }),
        18,
      );
      const fighter = requireCombatant(finished.session.state, fighterId);
      expect(fighter.reactionAvailable).toBe(false);
      expect(
        fighter.origin.kind === "character" &&
          fighter.origin.spellcasting?.spellSlots.find(
            ({ slotPool }) => slotPool === "pactMagic",
          )?.expended,
      ).toBe(1);
    }
    expect(returns).toEqual(
      [secondWizardId, wizardId].map((caster) => ({
        caster,
        fighterHp: 10,
        speed: 20,
        wizardBHp: reply === "rollback" ? wizardBHp - 5 : wizardBHp,
      })),
    );
  },
);

function readyRayResponse(session: BattleRuntimeSession) {
  const decision = battleFrontierInterruptDecisionForState(session.state);
  if (decision?.trigger !== "afterDamage")
    throw new Error("Expected Ray's after-damage response.");
  expect(decision.decisionHole.eligibleResponders).toEqual([fighterId]);
  expect(decision.choices).toContainEqual(
    expect.objectContaining({ kind: "nestedProcedure" }),
  );
  expect(currentInterruptCheckpoint(session.state)).toMatchObject({
    damageResult: {
      sourceId: wizardId,
      targetId: fighterId,
      amount: 4,
      hpLoss: 4,
      hit: { total: 20, d20TestRoll: { tag: "single", naturalD20: 15 } },
    },
  });
  return decision;
}

function declineRayOperation(decision: ReturnType<typeof readyRayResponse>) {
  return {
    kind: "interruptDecision" as const,
    fill: interruptDecisionFill(decision.decisionHole, {
      kind: "decline",
      responderId: fighterId,
    }),
  };
}

function declineRayResponse(
  pending: ReturnType<typeof transactionNextAnswerForTest>,
  decision: ReturnType<typeof readyRayResponse>,
) {
  return requireSettled(
    settleBattleRuntimeTransaction({
      ...pending,
      operation: declineRayOperation(decision),
    }),
  );
}

test("selected Ready Ray can read the Fighter's HP after applying damage", ({
  onTestFinished,
}) => {
  const execute = attackExecution.executeCandidateAttack;
  const observedHp: unknown[] = [];

  function* observeDamage(
    program: Parameters<typeof execute>[0],
  ): Parameters<typeof execute>[0] {
    let step = program.next();
    while (!step.done) {
      const request = step.value;
      const response = yield request;
      if (request.kind === "applyDamage") {
        observedHp.push(
          yield {
            kind: "read",
            query: (state) => requireCombatant(state, request.targetId).hp,
          },
        );
      }
      step = program.next(response);
    }
    return step.value;
  }

  const host = vi
    .spyOn(attackExecution, "executeCandidateAttack")
    .mockImplementation((program, state, settle) =>
      execute(observeDamage(program), state, settle),
    );
  onTestFinished(() => host.mockRestore());

  const spikeDamage = openSpikeRoll(startFighterTurn(true));
  const { ray, rolled, damage } = readyRayDamageRoll(spikeDamage);
  expect(fighterState(rolled.resolution.session.state).hp).toBe(18);
  const pending = transactionNextAnswerForTest(answer(rolled, ray, damage));
  readyRayResponse(pending.session);
  expect(fighterState(pending.session.state).hp).toBe(14);
  expect(observedHp).toEqual([14]);
});

test.for(["miss", "unasked damage"] as const)(
  "a selected Ready Ray returns only after an accepted miss (%s)",
  (scenario, { onTestFinished }) => {
    const { ray, targeted, attack } = targetReadyRay(
      openSpikeRoll(startFighterTurn(true)),
    );
    const hit = answer(
      targeted,
      ray,
      attackRollFill(attack, {
        total: 15 + Number(attack.attackBonus),
        naturalD20: 15,
      }),
    );
    const unaskedDamage = damageRollFill(
      transactionHoleForTest(hit, "rolledDice"),
      4,
    );
    const execute = attackExecution.executeCandidateAttack;
    type Program = Parameters<typeof execute>[0];
    const attempts: {
      child: Program;
      reads: unknown[];
      result: ReturnType<typeof execute>["tag"];
    }[] = [];
    const released = { ready: false, concentrating: false, reaction: false };
    function* caller(child: Program, reads: unknown[]): Program {
      const completion = yield* child;
      reads.push(
        yield {
          kind: "read",
          query: (state) => {
            const wizard = requireCombatant(state, wizardId);
            return {
              ready: state.readiedSpells.has(wizardId),
              concentrating: wizard.concentration !== null,
              reaction: wizard.reactionAvailable,
            };
          },
        },
      );
      return completion;
    }
    const host = vi
      .spyOn(attackExecution, "executeCandidateAttack")
      .mockImplementation((child, state, settle) => {
        const reads: unknown[] = [];
        const result = execute(caller(child, reads), state, settle);
        attempts.push({ child, reads, result: result.tag });
        return result;
      });
    onTestFinished(() => host.mockRestore());
    const miss = attackRollFill(attack, {
      total: 1 + Number(attack.attackBonus),
      naturalD20: 1,
    });
    let owner = transactionNextAnswerForTest(targeted);
    if (scenario === "unasked damage") {
      const retained = Result.getOrThrow(
        retainBattleRuntimeContinuation(owner.session, owner.transaction),
      );
      expect(owner.session.state.readiedSpells.has(wizardId)).toBe(true);
      expect(
        requireCombatant(owner.session.state, wizardId).concentration,
      ).not.toBeNull();
      expect(fighterState(owner.session.state)).toMatchObject({
        hp: 18,
        speed: 30,
      });
      const refused = settleBattleRuntimeTransaction({
        ...owner,
        operation: ordinary(ray, miss, unaskedDamage),
      });
      if (refused.tag !== "invalid" || refused.transaction === null)
        throw new Error("Expected the unasked Ray damage to leave a retry.");
      expect(refused.resolution.session).toBe(owner.session);
      expect(refused.transaction).toBe(owner.transaction);
      expect(
        Result.getOrThrow(
          retainBattleRuntimeContinuation(
            refused.resolution.session,
            refused.transaction,
          ),
        ),
      ).toEqual(retained);
      const invalid = attempts.filter(({ result }) => result === "invalid");
      expect(invalid.length).toBeGreaterThan(0);
      expect(invalid.flatMap(({ reads }) => reads)).toEqual([]);
      const probesThatReturned = attempts.filter(
        ({ reads }) => reads.length > 0,
      );
      expect(new Set(attempts.map(({ child }) => child)).size).toBe(
        attempts.length,
      );
      for (const { result, reads } of probesThatReturned) {
        expect(result).toBe("resolved");
        expect(reads).toEqual([released]);
      }
      owner = {
        session: refused.resolution.session,
        transaction: refused.transaction,
      };
      attempts.length = 0;
    }
    const finished = requireSettled(
      settleBattleRuntimeTransaction({
        ...owner,
        operation: ordinary(ray, miss),
      }),
    );
    expect(fighterState(finished.session.state)).toMatchObject({
      hp: 26,
      speed: 30,
    });
    expect(secondWindUses(finished.session)).toBe(2);
    expect(finished.resolution.movements).toEqual([
      expect.objectContaining({ moverId: fighterId, movementCostFeet: 10 }),
    ]);
    expect(finished.session.state.readiedSpells.has(wizardId)).toBe(false);
    expect(requireCombatant(finished.session.state, wizardId)).toMatchObject({
      reactionAvailable: false,
      concentration: null,
    });
    expect(
      requireCombatant(finished.session.state, fighterId).reactionAvailable,
    ).toBe(true);
    expect(attempts.flatMap(({ reads }) => reads)).toEqual([released]);
    expect(
      snapshotBattle(endTurn(finished.session, fighterId).state).currentActorId,
    ).toBe(druidId);
  },
);

test("a selected Core return cannot publish a session that failed final settlement", ({
  onTestFinished,
}) => {
  const { ray, rolled, damage } = readyRayDamageRoll(
    openSpikeRoll(startFighterTurn(true)),
  );
  const pending = transactionNextAnswerForTest(answer(rolled, ray, damage));
  const response = readyRayResponse(pending.session);
  const retained = Result.getOrThrow(
    retainBattleRuntimeContinuation(pending.session, pending.transaction),
  );
  const discover = battleActs.discoverBattleActs;
  const finalDiscovery = vi
    .spyOn(battleActs, "discoverBattleActs")
    .mockImplementation((session) =>
      fighterState(session.state).hp === 22 &&
      session.state.interruptStack.length === 0
        ? []
        : discover(session),
    );
  onTestFinished(() => finalDiscovery.mockRestore());
  const operation = declineRayOperation(response);
  const failed = settleBattleRuntimeTransaction({ ...pending, operation });
  expect(failed).toMatchObject({
    tag: "defect",
    issue: { tag: "emptyActsAtSettledPoint" },
  });
  expect(fighterState(failed.resolution.session.state)).toMatchObject({
    hp: 14,
    speed: 20,
  });
  expect(failed.resolution.session).toBe(pending.session);
  const used = settleBattleRuntimeTransaction({ ...pending, operation });
  expect(used).toMatchObject({
    tag: "defect",
    issue: { tag: "foreignTransaction" },
  });
  finalDiscovery.mockRestore();
  const recovered = Result.getOrThrow(
    restoreBattleRuntimeContinuation(
      structuredClone(retained),
      undefined,
      new Map([[rayImplementationId, coreRay]]),
    ),
  );
  if (recovered.transaction === null)
    throw new Error("Expected a fresh native response.");
  const finished = declineRayResponse(
    { session: recovered.session, transaction: recovered.transaction },
    readyRayResponse(recovered.session),
  );
  expect(fighterState(finished.session.state)).toMatchObject({
    hp: 22,
    speed: 20,
  });
});

test.for(["decline", "rebuke", "throw"] as const)(
  "a Core caller of selected Ready Ray waits for the Fighter's response (%s)",
  (reply, { onTestFinished }) => {
    const execute = attackExecution.executeCandidateAttack;
    type Program = Parameters<typeof execute>[0];
    type Stage = "damage" | "restore" | "refusal" | "response";
    let stage: Stage = "damage";
    let throwOnRead = false;
    const attempts: Stage[] = [];
    const parentSteps: { stage: Stage; world: unknown }[] = [];
    const damageApplications: Stage[] = [];

    function* caller(child: Program): Program {
      const completion = yield* child;
      const world = yield {
        kind: "read",
        query: (state) => {
          attempts.push(stage);
          if (throwOnRead) throw new Error("Injected Core read failure.");
          return {
            ...fighterState(state),
            wizardHp: requireCombatant(state, wizardId).hp,
          };
        },
      };
      parentSteps.push({ stage, world });
      return completion;
    }

    const host = vi
      .spyOn(attackExecution, "executeCandidateAttack")
      .mockImplementation((child, state, settle) =>
        execute(caller(child), state, (request) => {
          damageApplications.push(stage);
          return settle(request);
        }),
      );
    onTestFinished(() => host.mockRestore());

    const { ray, rolled, damage } = readyRayDamageRoll(
      openSpikeRoll(startFighterTurn(true)),
    );
    const pending = transactionNextAnswerForTest(answer(rolled, ray, damage));
    const response = readyRayResponse(pending.session);
    const wizardBefore = Number(
      requireCombatant(pending.session.state, wizardId).hp,
    );
    expect(response.choices).toContainEqual(
      expect.objectContaining({
        kind: "nestedProcedure",
        subject: expect.objectContaining({
          command: "castTriggeredReactionSpell",
          reactorId: fighterId,
        }),
      }),
    );
    expect(fighterState(pending.session.state)).toMatchObject({
      hp: 14,
      speed: 20,
    });
    expect(secondWindUses(pending.session)).toBe(2);
    expect(damageApplications).toEqual(["damage"]);
    expect(parentSteps.map((step) => step.stage)).toEqual([]);

    const retained = Result.getOrThrow(
      retainBattleRuntimeContinuation(pending.session, pending.transaction),
    );
    stage = "restore";
    const restored = Result.getOrThrow(
      restoreBattleRuntimeContinuation(
        structuredClone(retained),
        undefined,
        new Map([[rayImplementationId, coreRay]]),
      ),
    );
    expect(readyRayResponse(restored.session)).toEqual(response);
    expect(fighterState(restored.session.state)).toMatchObject({
      hp: 14,
      speed: 20,
    });
    expect(damageApplications).toEqual(["damage", "restore"]);
    expect(parentSteps.map((step) => step.stage)).toEqual([]);

    stage = "refusal";
    const refused = settleBattleRuntimeTransaction({
      ...restored,
      operation: ordinary(ray, damage),
    });
    if (refused.tag !== "invalid" || refused.transaction === null)
      throw new Error("Expected the stale Ray dice to leave a retry.");
    const retrySession = refused.resolution.session;
    expect(readyRayResponse(retrySession)).toEqual(response);
    expect(retrySession.state).toEqual(restored.session.state);
    expect(parentSteps.map((step) => step.stage)).toEqual([]);

    const retry = { session: retrySession, transaction: refused.transaction };
    stage = "response";
    const finished = ((): ReturnType<typeof requireSettled> => {
      if (reply === "rebuke") {
        const rebuke = response.choices.find(
          (choice) =>
            choice.kind === "nestedProcedure" &&
            choice.subject.command === "castTriggeredReactionSpell",
        );
        if (
          rebuke?.kind !== "nestedProcedure" ||
          rebuke.subject.command !== "castTriggeredReactionSpell"
        )
          throw new Error("Expected the Fighter's offered Hellish Rebuke.");
        const selection = {
          kind: "interruptDecision" as const,
          fill: interruptDecisionFill(response.decisionHole, {
            kind: "resolve",
            responderId: fighterId,
            choice: {
              kind: "castTriggeredReactionSpell",
              procedureRef: rebuke.subject.procedureRef,
              fills: [],
            },
          }),
        };
        const secondSelected = vi.fn<BattleProcedureRoute["resolve"]>(() => {
          throw new Error("The second selected procedure must not execute.");
        });
        const unsupported = settleBattleRuntimeTransaction({
          ...retry,
          operation: selection,
          interruptProcedureDeployment: {
            selectOfferedInterruptProcedure: () => "lab1349/second-selected",
            dependencies: new Map([
              ["lab1349/second-selected", secondSelected],
            ]),
          },
        });
        expect(unsupported).toMatchObject({
          tag: "defect",
          resolution: {
            message: expect.stringContaining(
              "A second selected procedure cannot begin",
            ),
          },
        });
        expect(unsupported.resolution.session).toBe(retrySession);
        expect(secondSelected).not.toHaveBeenCalled();
        const rebukePending = settleBattleRuntimeTransaction({
          ...retry,
          operation: selection,
        });
        const rebukeOwner = transactionNextAnswerForTest(rebukePending);
        expect(rebukeOwner.transaction).not.toBe(retry.transaction);
        expect(parentSteps).toEqual([]);
        const stale = settleBattleRuntimeTransaction({
          ...retry,
          operation: selection,
        });
        expect(stale).toMatchObject({
          tag: "defect",
          issue: { tag: "foreignTransaction" },
        });
        expect(stale.resolution.session).toBe(retrySession);
        expect(attempts).toEqual([]);
        const savingThrow = transactionHoleForTest(
          rebukePending,
          "savingThrowOutcome",
        );
        const save = savingThrowOutcomeFill(savingThrow, [
          { targetId: wizardId, succeeded: true, withoutRoll: true },
        ]);
        const fire = findHole(rebuke.initialHoles, "rolledDice");
        const refusedFire = answer(
          rebukePending,
          rebuke.subject,
          save,
          damageRollFillWithGroups(fire, [[4, 11]]),
        );
        if (refusedFire.tag !== "invalid" || refusedFire.transaction === null)
          throw new Error(
            `Expected invalid Rebuke damage with a retry, got ${refusedFire.tag}`,
          );
        const retryFire = {
          session: refusedFire.resolution.session,
          transaction: refusedFire.transaction,
        };
        expect(retryFire.transaction).not.toBe(rebukeOwner.transaction);
        const staleSave = answer(rebukePending, rebuke.subject, save);
        expect(staleSave).toMatchObject({
          tag: "defect",
          issue: { tag: "foreignTransaction" },
        });
        expect(attempts).toEqual([]);
        expect(
          Number(requireCombatant(retryFire.session.state, wizardId).hp),
        ).toBe(wizardBefore);
        const retainedFire = Result.getOrThrow(
          retainBattleRuntimeContinuation(
            retryFire.session,
            retryFire.transaction,
          ),
        );
        stage = "restore";
        const restoredFire = Result.getOrThrow(
          restoreBattleRuntimeContinuation(
            structuredClone(retainedFire),
            undefined,
            new Map([[rayImplementationId, coreRay]]),
          ),
        );
        if (restoredFire.transaction === null)
          throw new Error("Expected the restored Rebuke roll.");
        const offeredFire = battlePendingTransactionEnvelopeForSession(
          restoredFire.transaction,
          restoredFire.session,
        );
        if (
          offeredFire.tag !== "valid" ||
          offeredFire.envelope.frontier.kind !== "holes"
        )
          throw new Error("Expected only the rest of Hellish Rebuke.");
        expect(offeredFire.envelope.frontier.replaySubject).toEqual(
          rebuke.subject,
        );
        expect(
          offeredFire.envelope.frontier.holes.map(({ kind }) => kind),
        ).toEqual(["rolledDice"]);
        expect(attempts).toEqual([]);
        stage = "response";
        return requireSettled(
          settleBattleRuntimeTransaction({
            ...restoredFire,
            operation: ordinary(
              rebuke.subject,
              damageRollFillWithGroups(
                findHole(offeredFire.envelope.frontier.holes, "rolledDice"),
                [[4, 6]],
              ),
            ),
          }),
        );
      } else {
        if (reply === "throw") {
          const beforeFailure = Result.getOrThrow(
            retainBattleRuntimeContinuation(retry.session, retry.transaction),
          );
          throwOnRead = true;
          const failure = settleBattleRuntimeTransaction({
            ...retry,
            operation: declineRayOperation(response),
          });
          expect(failure).toMatchObject({
            tag: "defect",
            resolution: {
              message: expect.stringContaining("Injected Core read failure"),
            },
          });
          expect(failure.resolution.session).toBe(retrySession);
          expect(parentSteps).toEqual([]);
          expect(attempts).toEqual(["response"]);
          const used = settleBattleRuntimeTransaction({
            ...retry,
            operation: declineRayOperation(response),
          });
          expect(used).toMatchObject({
            tag: "defect",
            issue: { tag: "foreignTransaction" },
          });
          expect(used.resolution.session).toBe(retrySession);
          expect(attempts).toEqual(["response"]);
          stage = "restore";
          const recovered = Result.getOrThrow(
            restoreBattleRuntimeContinuation(
              structuredClone(beforeFailure),
              undefined,
              new Map([[rayImplementationId, coreRay]]),
            ),
          );
          if (recovered.transaction === null)
            throw new Error("Expected a fresh native-response owner.");
          expect(readyRayResponse(recovered.session)).toEqual(response);
          expect(parentSteps).toEqual([]);
          expect(attempts).toEqual(["response"]);
          stage = "response";
          throwOnRead = false;
          return declineRayResponse(
            { session: recovered.session, transaction: recovered.transaction },
            response,
          );
        } else {
          return declineRayResponse(retry, response);
        }
      }
    })();
    expect(parentSteps).toEqual([
      {
        stage: "response",
        world: {
          hp: 14,
          movementSpentFeet: 0,
          speed: 20,
          wizardHp: reply === "rebuke" ? wizardBefore - 5 : wizardBefore,
        },
      },
    ]);
    expect(attempts).toEqual(
      reply === "throw" ? ["response", "response"] : ["response"],
    );
    expect(damageApplications).toEqual(
      reply === "decline"
        ? ["damage", "restore"]
        : ["damage", "restore", "restore"],
    );
    expect(fighterState(finished.session.state)).toMatchObject({
      hp: 22,
      speed: 20,
    });
    expect(secondWindUses(finished.session)).toBe(2);
    expect(
      snapshotBattle(finished.session.state).turn.bonusActionQuotaAvailable,
    ).toBe(false);
    expect(finished.resolution.movements).toEqual([
      expect.objectContaining({ moverId: fighterId, movementCostFeet: 10 }),
    ]);
    expect(finished.session.state.readiedSpells.has(wizardId)).toBe(false);
    expect(requireCombatant(finished.session.state, wizardId)).toMatchObject({
      reactionAvailable: false,
      concentration: null,
    });
    expect(
      requireCombatant(finished.session.state, fighterId).reactionAvailable,
    ).toBe(reply !== "rebuke");
    if (reply === "rebuke") {
      const fighter = requireCombatant(finished.session.state, fighterId);
      expect(
        fighter.origin.kind === "character" &&
          fighter.origin.spellcasting?.spellSlots.find(
            ({ slotPool }) => slotPool === "pactMagic",
          )?.expended,
      ).toBe(1);
    }
    expect(
      snapshotBattle(endTurn(finished.session, fighterId).state).currentActorId,
    ).toBe(druidId);
  },
);

test("restored Ready Ray asks for its response once and another Ready Ray applies independently", ({
  onTestFinished,
}) => {
  const execute = attackExecution.executeCandidateAttack;
  const apply = damageRelationships.resolveDamageRelationshipApplication;
  const requests: (attackExecution.DamageApplicationRequest & {
    routeId: string | undefined;
    beforeHp: number;
  })[] = [];
  let applicationControl: "none" | "alterAmount" | "submitTwice" = "none";
  let appliedHp:
    | Extract<
        BattleCreatureState,
        { readonly positiveHpUnconscious: null }
      >["hp"]
    | undefined;
  let damagedFromPostApplicationHp: number | undefined;
  const host = vi
    .spyOn(attackExecution, "executeCandidateAttack")
    .mockImplementation((program, state, settle) =>
      execute(program, state, (request) => {
        requests.push({
          ...request,
          routeId:
            currentInterruptCheckpoint(state)?.activeInterrupt
              ?.procedureRouteId,
          beforeHp: requireCombatant(state, fighterId).hp,
        });
        const result = settle(
          applicationControl === "alterAmount"
            ? { ...request, amount: request.amount + 1 }
            : request,
        );
        if (applicationControl === "submitTwice")
          expect(() => settle(request)).toThrow(
            "No damage was prepared for this attack request.",
          );
        return result;
      }),
    );
  const damage = vi
    .spyOn(damageRelationships, "resolveDamageRelationshipApplication")
    .mockImplementation((input) => {
      if (
        appliedHp === undefined ||
        input.application.damageSourceId !== wizardId
      )
        return apply(input);
      const { application } = input;
      if (application.target.positiveHpUnconscious !== null)
        throw new Error(
          "Expected a conscious Ray target for the recovery control.",
        );
      const target = { ...application.target, hp: appliedHp };
      const combatants = new Map(application.state.combatants).set(
        target.combatantId,
        target,
      );
      const result = apply({
        ...input,
        application: {
          ...application,
          state: { ...application.state, combatants },
          target,
        },
      });
      if (result.tag === "ok")
        damagedFromPostApplicationHp = requireCombatant(
          result.state,
          fighterId,
        ).hp;
      return result;
    });
  onTestFinished(() => {
    host.mockRestore();
    damage.mockRestore();
  });

  const { session, spike } = startFighterTurn(true);
  const first = readyRayDamageRoll(openSpikeRoll({ session, spike }));
  applicationControl = "alterAmount";
  expect(() => answer(first.rolled, first.ray, first.damage)).toThrow(
    "Damage request does not match the prepared attack.",
  );
  applicationControl = "submitTwice";
  requests.length = 0;
  const firstDamage = answer(first.rolled, first.ray, first.damage);
  applicationControl = "none";
  const pending = transactionNextAnswerForTest(firstDamage);
  const firstResponse = readyRayResponse(pending.session);
  expect(fighterState(pending.session.state)).toMatchObject({
    hp: 14,
    speed: 20,
  });
  const firstRequest = requests.at(-1);
  expect(firstRequest).toEqual({
    kind: "applyDamage",
    sourceId: wizardId,
    targetId: fighterId,
    amount: 4,
    routeId: expect.any(String),
    beforeHp: 18,
  });
  const retained = Result.getOrThrow(
    retainBattleRuntimeContinuation(pending.session, pending.transaction),
  );
  const restore = () =>
    restoreBattleRuntimeContinuation(
      structuredClone(retained),
      undefined,
      new Map([[rayImplementationId, coreRay]]),
    );
  const alreadyDamaged = requireCombatant(pending.session.state, fighterId);
  if (alreadyDamaged.positiveHpUnconscious !== null)
    throw new Error("Expected the Fighter to remain conscious after the Ray.");
  appliedHp = alreadyDamaged.hp;
  expect(Result.isFailure(restore())).toBe(true);
  expect(damagedFromPostApplicationHp).toBe(10);
  appliedHp = undefined;
  requests.length = 0;
  const restored = Result.getOrThrow(restore());
  if (restored.transaction === null)
    throw new Error("Expected the restored response transaction.");
  expect(requests).toEqual([firstRequest]);
  expect(readyRayResponse(restored.session)).toEqual(firstResponse);
  expect(fighterState(restored.session.state)).toMatchObject({
    hp: 14,
    speed: 20,
  });
  expect(secondWindUses(restored.session)).toBe(2);

  const refused = settleBattleRuntimeTransaction({
    ...restored,
    operation: ordinary(first.ray, first.damage),
  });
  if (refused.tag !== "invalid" || refused.transaction === null)
    throw new Error("Expected to retry at the still open Ray response.");
  const retrySession = refused.resolution.session;
  expect(readyRayResponse(retrySession)).toEqual(firstResponse);
  const finished = declineRayResponse(
    { session: retrySession, transaction: refused.transaction },
    firstResponse,
  );
  expect(requests).toHaveLength(1);
  expect(fighterState(finished.session.state)).toMatchObject({
    hp: 22,
    speed: 20,
  });
  expect(secondWindUses(finished.session)).toBe(2);
  expect(
    snapshotBattle(finished.session.state).turn.bonusActionQuotaAvailable,
  ).toBe(false);
  expect(finished.resolution.movements).toEqual([
    expect.objectContaining({ moverId: fighterId, movementCostFeet: 10 }),
  ]);

  const druidTurn = endTurn(finished.session, fighterId);
  expect(snapshotBattle(druidTurn.state).currentActorId).toBe(druidId);
  const wizardTurn = endTurn(druidTurn, druidId);
  expect(fighterState(wizardTurn.state)).toMatchObject({ hp: 22, speed: 30 });
  expect(requireCombatant(wizardTurn.state, wizardId).reactionAvailable).toBe(
    true,
  );
  const nextFighterTurn = readyRayAndEndWizardTurn(wizardTurn);
  const second = readyRayDamageRoll(
    openSpikeRoll({ session: nextFighterTurn, spike }),
  );
  const next = transactionNextAnswerForTest(
    answer(second.rolled, second.ray, second.damage),
  );
  expect(requests.at(-1)).toEqual({
    ...firstRequest,
    routeId: expect.any(String),
  });
  expect(requests.at(-1)?.routeId).not.toBe(firstRequest?.routeId);
  expect(fighterState(next.session.state)).toMatchObject({ hp: 14, speed: 20 });
  expect(secondWindUses(next.session)).toBe(1);
  expect(requireCombatant(next.session.state, wizardId).reactionAvailable).toBe(
    false,
  );
  const ended = declineRayResponse(next, readyRayResponse(next.session));
  expect(fighterState(ended.session.state)).toMatchObject({
    hp: 22,
    speed: 20,
  });
  expect(
    snapshotBattle(endTurn(ended.session, fighterId).state).currentActorId,
  ).toBe(druidId);
});

function castFighterDarkness(session: BattleRuntimeSession) {
  const cast = discoverBattleActs(session).find((candidate) => {
    const invocation = battleActSpellPresentation(candidate)?.invocation;
    return (
      invocation?.spellId === darknessUnitId &&
      invocation.tag === "spellAccessFreeCast"
    );
  });
  if (cast === undefined)
    throw new Error("Expected the Infernal Tiefling's free Darkness cast.");
  const area = findHole(cast.initialHoles, "spellAreaChoice");
  return requireSettled(
    act(session, cast.subject, {
      kind: "spellAreaChoice",
      holeId: area.holeId,
      value: {
        kind: "magicalDarknessArea",
        areaId: battleAreaId("shift-remote-darkness"),
        originAnchor: { kind: "tableSelectedPoint" },
        spellCreatedLightOverlaps: [],
      },
    }),
  ).session;
}

function fighterDarkness(state: BattleState) {
  const fighter = requireCombatant(state, fighterId);
  return {
    concentration: fighter.concentration,
    effect: fighter.activeEffects.find(
      (
        effect,
      ): effect is Extract<
        BattleActiveEffect,
        { kind: "magicalDarknessPointOrigin" }
      > => effect.kind === "magicalDarknessPointOrigin",
    ),
    zones: battleObscurementZones(state).filter(
      ({ kind }) => kind === "spellMagicalDarknessZone",
    ),
  };
}

function answerFighterConcentration(
  pending: BattleRuntimeTransactionResult,
  succeeded: boolean,
) {
  const { session, transaction } = transactionNextAnswerForTest(pending);
  const current = battlePendingTransactionEnvelopeForSession(
    transaction,
    session,
  );
  if (current.tag !== "valid" || current.envelope.frontier.kind !== "holes")
    throw new Error("Expected the current Concentration save questions.");
  const { replaySubject, holes } = current.envelope.frontier;
  const save = findHole(holes, "concentrationSavingThrow");
  expect(save).toMatchObject({
    combatantId: fighterId,
    dc: 10,
    damageAmount: 4,
  });
  return answer(
    pending,
    replaySubject,
    concentrationSavingThrowFill(save, {
      succeeded,
      naturalD20: succeeded ? 15 : 2,
    }),
  );
}

test("native and selected Ready Ray remove actual Darkness before Tactical Shift heals", () => {
  const routes = [
    { name: "native", resolve: null },
    { name: "selected Core", resolve: coreRay },
  ];
  for (const { name, resolve } of routes) {
    const setup = startFighterTurn(false, false, true);
    // The Darkness sphere is off the path and off both combatants' sight line.
    // The Druid is beyond Rebuke range, while the Ray caster is visible within 60 feet.
    const session = castFighterDarkness(setup.session);
    const darkness = fighterDarkness(session.state);
    expect(darkness, name).toMatchObject({
      concentration: { effectKind: "spellEffect" },
      effect: { areaId: battleAreaId("shift-remote-darkness") },
      zones: [
        expect.objectContaining({
          area: {
            kind: "pointOriginSphere",
            areaId: battleAreaId("shift-remote-darkness"),
            radiusFeet: 15,
          },
        }),
      ],
    });

    expect(darkness.concentration?.sourceProcedureRef, name).toBe(
      darkness.effect?.sourceProcedureRef,
    );
    const initialConditions = combatantConditions(
      session.state,
      requireCombatant(session.state, fighterId),
    );

    const spikeDamage = answerFighterConcentration(
      openSpikeRoll({ ...setup, session }),
      true,
    );
    expect(
      fighterState(spikeDamage.resolution.session.state),
      name,
    ).toMatchObject({ hp: 18 });
    expect(fighterDarkness(spikeDamage.resolution.session.state), name).toEqual(
      darkness,
    );

    const { ray, rolled, damage } = readyRayDamageRoll(spikeDamage, resolve);
    const rayDamage = answer(rolled, ray, damage);
    const response = answerFighterConcentration(rayDamage, false);
    const waiting = response.resolution.session.state;
    const decision = response.resolution.envelope.frontier;
    if (
      decision.kind !== "interruptDecision" ||
      decision.trigger !== "afterDamage"
    )
      throw new Error(
        `Expected ${name} Ray to offer the Fighter a response before healing.`,
      );
    expect(decision.decisionHole.eligibleResponders, name).toEqual([fighterId]);
    expect(decision.choices, name).toMatchObject([
      {
        kind: "nestedProcedure",
        subject: {
          command: "castTriggeredReactionSpell",
          reactorId: fighterId,
        },
      },
    ]);
    expect(currentInterruptCheckpoint(waiting), name).toMatchObject({
      trigger: "afterDamage",
      damageSourceId: wizardId,
      damagedId: fighterId,
      damageAmount: 4,
    });
    expect(fighterState(waiting), name).toEqual({
      hp: 14,
      speed: 20,
      movementSpentFeet: 0,
    });
    const ended = { concentration: null, effect: undefined, zones: [] };
    expect(fighterDarkness(waiting), name).toEqual(ended);
    expect(
      combatantConditions(waiting, requireCombatant(waiting, fighterId)),
      name,
    ).toEqual(initialConditions);

    const healed = declineRayResponse(
      transactionNextAnswerForTest(response),
      decision,
    );
    expect(fighterState(healed.session.state), name).toEqual({
      hp: 22,
      speed: 20,
      movementSpentFeet: 0,
    });
    expect(fighterDarkness(healed.session.state), name).toEqual(ended);
    expect(secondWindUses(healed.session), name).toBe(2);
    expect(healed.resolution.movements, name).toMatchObject([
      { moverId: fighterId, movementCostFeet: 10, spendsTurnMovement: false },
    ]);
    expect(
      requireCombatant(healed.session.state, druidId).concentration,
      name,
    ).not.toBeNull();
    expect(
      snapshotBattle(endTurn(healed.session, fighterId).state).currentActorId,
      name,
    ).toBe(druidId);
  }
});
