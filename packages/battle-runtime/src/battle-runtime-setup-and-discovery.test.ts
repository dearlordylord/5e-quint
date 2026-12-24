// KERNEL-COVERAGE: parity-witness BATTLE.COMPOSITION.SHARED_TURN_START
import { optionalCombatantConditions } from "./condition-ledger.test-support.ts";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import {
  startBattleRight,
  startBattleSessionRight,
  addBattleCombatantRight,
  removeBattleCombatantsRight,
  fighterVsGoblinBattle,
  fighterAttackSubject,
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  attackRollHoleAfterTarget,
  attackTargetFill,
  grappleOutcomeFill,
  shoveOutcomeFill,
  requireHole,
  requireResolved,
  findHole,
  findAct,
  targetFill,
  characterSeed,
  statBlockCreatureInit,
  skeletonCreatureInit,
  resource,
  bardicInspirationUnit,
  wizardSpellcasting,
  spellRecord,
  magicSubject,
  fighterId,
  goblinId,
  skeletonId,
  wizardId,
  BattleHoleSchema,
  battleId,
  BattleSnapshotSchema,
  discoverBattleActCandidates,
  discoverBattleActs,
  initiativeScore,
  movementFeet,
  resolveBattleSubject,
  endTurn,
  Schema,
  snapshotBattle,
  startBattle,
  startTurn,
} from "./battle-runtime.test-support.ts";
import { Result } from "effect";
import { battleCreaturePresentationDisplayName } from "./stat-block-presentation.ts";
import {
  battlePresentedSnapshot,
  BattlePresentedSnapshotSchema,
  battleRuntimeSessionFollows,
  battleRuntimeSessionDescendsFrom,
  isBattleRuntimeSession,
} from "./index.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import {
  battleRuntimeContextForTest,
  battleRuntimeSessionForTest,
} from "./battle-runtime-session.test-support.ts";
import { describe, expect, test } from "vitest";
import fc from "fast-check";
import { battleStateInitIssueMessage } from "./battle-reducer/domain-helpers.ts";
import {
  battleInitializationIssueMessage,
  removeBattleCombatants,
} from "./battle-reducer/api-lifecycle.ts";
import {
  characterBattleLevel,
  parseCharacterBattleClassLevels,
  type CharacterBattleClassLevelInit,
} from "./character-class-level.ts";

describe("battle runtime: setup and discovery", () => {
  test("recognizes only nominal battle runtime sessions", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-runtime-session-guard"),
      combatants: [characterSeed({ initiative: 10 })],
    });

    expect(isBattleRuntimeSession(session)).toBe(true);
    expect(isBattleRuntimeSession(session.state)).toBe(false);
    expect(isBattleRuntimeSession(null)).toBe(false);
  });

  test("recognizes only identity and direct runtime session successors", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-runtime-session-lineage"),
      combatants: [characterSeed({ initiative: 10 })],
    });
    const successor = battleRuntimeSessionWithState(session, session.state);
    const laterSuccessor = battleRuntimeSessionWithState(
      successor,
      successor.state,
    );
    const unrelated = battleRuntimeSessionForTest({
      state: session.state,
      context: session.context,
    });

    expect(battleRuntimeSessionFollows(session, session)).toBe(true);
    expect(battleRuntimeSessionFollows(successor, session)).toBe(true);
    expect(successor.context).toBe(session.context);
    expect(battleRuntimeSessionFollows(session, successor)).toBe(false);
    expect(battleRuntimeSessionFollows(laterSuccessor, session)).toBe(false);
    expect(battleRuntimeSessionFollows(unrelated, session)).toBe(false);

    expect(battleRuntimeSessionDescendsFrom(session, session)).toBe(true);
    expect(battleRuntimeSessionDescendsFrom(successor, session)).toBe(true);
    expect(battleRuntimeSessionDescendsFrom(laterSuccessor, session)).toBe(
      true,
    );
    expect(battleRuntimeSessionDescendsFrom(session, successor)).toBe(false);
    expect(battleRuntimeSessionDescendsFrom(unrelated, session)).toBe(false);
  });

  test("battle ids must be non-empty trimmed strings", () => {
    expect(() => battleId("")).toThrow();
    expect(() => battleId("   ")).toThrow();
    expect(() => battleId(" battle-1 ")).toThrow();
    expect(battleId("battle-1")).toBe("battle-1");
  });

  test("initiative scores must be integers", () => {
    expect(() => initiativeScore(12.5)).toThrow();
  });

  test("startBattle offers a Death Saving Throw when the first living participant is Dying", () => {
    const session = startBattleSessionRight({
      battleId: battleId("opening-turn-dying"),
      combatants: [
        statBlockCreatureInit({ initiative: 20, currentHp: 0 }),
        characterSeed({ initiative: 10, currentHp: 0 }),
      ],
    });

    expect(discoverBattleActs(session)).toEqual([
      expect.objectContaining({
        subject: {
          tag: "runtimeCommand",
          actorId: fighterId,
          command: "startTurn",
        },
      }),
    ]);
    expect(session.state.currentTurnStart).toBe("pending");
    expect(
      requireHole(
        startTurn({ state: session.state, actorId: fighterId }),
        "deathSavingThrow",
      ),
    ).toMatchObject({ combatantId: fighterId });
  });

  test("startBattle with only a dead participant keeps Initiative in round one", () => {
    const session = startBattleSessionRight({
      battleId: battleId("opening-turn-nobody-alive"),
      combatants: [statBlockCreatureInit({ initiative: 20, currentHp: 0 })],
    });

    const { state } = session;
    expect(snapshotBattle(state)).toMatchObject({
      currentActorId: goblinId,
      round: 1,
      turnOrder: [goblinId],
    });
    expect(discoverBattleActs(session)).toEqual([]);
    expect(endTurn({ state, actorId: goblinId })).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
    });
  });

  test("startBattle keeps a dead participant in Initiative and opens on the first living turn", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-1"),
      combatants: [
        characterSeed({ initiative: 12 }),
        statBlockCreatureInit({ initiative: 16, currentHp: 0 }),
      ],
    });
    const state = session.state;

    expect(snapshotBattle(state)).toMatchObject({
      battleId: battleId("battle-1"),
      round: 1,
      currentActorId: fighterId,
      turnOrder: [goblinId, fighterId],
      combatants: [
        {
          combatantId: goblinId,
          hp: 0,
          maxHp: 10,
          tempHp: 0,
          armorClass: 15,
          zeroHpLifecycle: { policy: "diesAtZeroHp", dead: true },
          conditions: [],
        },
        {
          combatantId: fighterId,
          hp: 12,
          maxHp: 12,
          tempHp: 0,
          armorClass: 10,
          zeroHpLifecycle: {
            policy: "usesDeathSavingThrows",
            deathSaves: {
              tag: "dying",
              deathSaves: { successes: 0, failures: 0 },
            },
          },
          conditions: [],
        },
      ],
      turn: {
        actionResources: [{ kind: "action", source: "turn" }],
        bonusActionQuotaAvailable: true,
        spellSlotUsesThisTurn: [],
        levelOnePlusSpellCastsThisTurn: [],
        quickenedLevelOnePlusSpellCastsThisTurn: [],
        attackRollMadeThisTurn: false,
        brutalStrikeChosenThisTurn: false,
        attackDamageRidersUsedThisTurn: [],
        recklessAttackWhileRagingUsedThisTurn: [],
        weaponDamageDiceRollChoicesUsedThisTurn: [],
        weaponMasteryCleaveAttackersUsedThisTurn: [],
        dashMovementBonusFeet: movementFeet(0),
        disengaged: false,
      },
    });
    expect(snapshotBattle(state).combatants[0]).not.toHaveProperty(
      "displayName",
    );
    const presented = battlePresentedSnapshot(session);
    expect(Result.isSuccess(presented)).toBe(true);
    if (Result.isFailure(presented)) return;
    expect(presented.success.combatants[0]?.displayName).toBe("Goblin Warrior");
    expect(presented.success.combatants[1]?.displayName).toBe("Fighter");
    expect(Schema.is(BattlePresentedSnapshotSchema)(presented.success)).toBe(
      true,
    );
    const missingPresentedName = {
      ...presented.success,
      combatants: presented.success.combatants.map((combatant) => {
        const { displayName: _displayName, ...combatantWithoutDisplayName } =
          combatant;
        return combatantWithoutDisplayName;
      }),
    };
    expect(Schema.is(BattlePresentedSnapshotSchema)(missingPresentedName)).toBe(
      false,
    );
    expect(
      Schema.is(BattlePresentedSnapshotSchema)({
        ...presented.success,
        combatants: [
          presented.success.combatants[0],
          ...presented.success.combatants,
        ],
      }),
    ).toBe(false);
    const missingContext = battlePresentedSnapshot(
      battleRuntimeSessionForTest({
        state,
        context: battleRuntimeContextForTest(session.context.characters),
      }),
    );
    expect(missingContext).toEqual(
      Result.fail([
        {
          tag: "battleSnapshotPresentationIssue",
          reason: "missingStatBlockPresentation",
          combatantId: goblinId,
        },
      ]),
    );
    const goblinPresentation = session.context.statBlocks.get(goblinId);
    expect(goblinPresentation).toBeDefined();
    if (goblinPresentation === undefined) return;
    const invalidDisplayName = battlePresentedSnapshot(
      battleRuntimeSessionForTest({
        state,
        context: battleRuntimeContextForTest(
          session.context.characters,
          new Map([[goblinId, { ...goblinPresentation, displayName: "   " }]]),
        ),
      }),
    );
    expect(invalidDisplayName).toEqual(
      Result.fail([
        {
          tag: "battleSnapshotPresentationIssue",
          reason: "invalidDisplayName",
          combatantId: goblinId,
        },
      ]),
    );

    expect(
      battleCreaturePresentationDisplayName(state, session.context, goblinId),
    ).toBe("Goblin Warrior");

    expect(
      Schema.encodeSync(BattleSnapshotSchema)(snapshotBattle(state)),
    ).toMatchObject({
      battleId: "battle-1",
      combatants: [
        {
          combatantId: "goblin",
          movement: { speedFeet: 30, spentFeet: 0, remainingFeet: 30 },
        },
        {
          combatantId: "fighter",
        },
      ],
      readiedResponses: { spells: [], actionsOrMovements: [] },
      obscurementZones: [],
      helpAttackMarkers: [],
    });
  });

  // rules-glossary.md — Bonus Action: the turn reset restores the per-turn
  // Bonus Action quota for every creature. That quota is an economy resource,
  // not evidence that Act discovery found a usable Bonus Action; a creature
  // can have an unspent quota while its surfaced Bonus Action grants are empty.
  test("snapshot Bonus Action quota is distinct from surfaced Bonus Action grants", () => {
    const skeletonBattle = startBattleSessionRight({
      battleId: battleId("battle-skeleton-bonus-action-availability"),
      combatants: [
        skeletonCreatureInit({ initiative: 20 }),
        characterSeed({ initiative: 10 }),
      ],
    });
    const skeletonSnapshot = snapshotBattle(skeletonBattle.state);
    const skeletonActs = discoverBattleActs(skeletonBattle);

    expect(skeletonSnapshot.turn.bonusActionQuotaAvailable).toBe(true);
    expect(
      skeletonActs.some(({ subject }) => subject.tag === "bonusAction"),
    ).toBe(false);

    const goblinBattle = startBattleSessionRight({
      battleId: battleId("battle-goblin-bonus-action-availability"),
      combatants: [
        statBlockCreatureInit({ initiative: 20 }),
        characterSeed({ initiative: 10 }),
      ],
    });
    const goblinSnapshot = snapshotBattle(goblinBattle.state);
    const goblinActs = discoverBattleActs(goblinBattle);

    expect(goblinSnapshot.turn.bonusActionQuotaAvailable).toBe(true);
    expect(
      goblinActs.some(({ subject }) => subject.tag === "bonusAction"),
    ).toBe(true);
  });

  // A needsHoles result is one in-progress subject, not a new action-selection
  // point. The caller must finish that subject before choosing another act.
  test("pending subject continuation exposes no fresh acts and rejects a cached peer act", () => {
    const state = fighterVsGoblinBattle();
    const cachedEndTurn = findAct(state, {
      tag: "runtimeCommand",
      actorId: fighterId,
      command: "endTurn",
    });
    const attack = resolveBattleSubject({
      state,
      subject: fighterAttackSubject(state),
      fills: [],
    });
    if (attack.tag !== "needsHoles") {
      throw new Error("Expected the Attack target frontier.");
    }

    expect(battleResolutionHolesForTest(attack)[0]?.kind).toBe("targetChoice");
    expect(
      resolveBattleSubject({
        state: attack.state,
        subject: cachedEndTurn.subject,
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
    });
    expect(endTurn({ state: attack.state, actorId: fighterId })).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message:
        "The pending subject continuation must resolve before the turn can end.",
    });
  });

  // rules-glossary.md — Unarmed Strike: instead of using a weapon for a melee
  // attack, a creature can deal damage, grapple, or shove. monsters.md
  // says monsters also have the actions available to all creatures.
  test("stat blocks execute every universal Unarmed Strike choice", () => {
    const makeSession = (suffix: string) =>
      startBattleSessionRight({
        battleId: battleId(`battle-stat-block-unarmed-strike-${suffix}`),
        combatants: [
          skeletonCreatureInit({ initiative: 20 }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      });
    const session = makeSession("damage");
    const skeleton = session.state.combatants.get(skeletonId);
    if (skeleton?.origin.kind !== "statBlock") {
      throw new Error("Expected the Skeleton Stat Block origin.");
    }
    const unarmedStrike = skeleton.origin.execution.procedureBindings.find(
      (binding) => binding.procedure.kind === "unarmedStrike",
    );

    expect(unarmedStrike).toBeDefined();
    const attackAct = discoverBattleActs(session).find(
      ({ subject }) =>
        subject.tag === "action" &&
        subject.action === "attack" &&
        subject.procedureRef === unarmedStrike?.procedureRef,
    );
    if (
      attackAct?.subject.tag !== "action" ||
      attackAct.subject.action !== "attack"
    ) {
      throw new Error("Expected the intrinsic Unarmed Strike attack act.");
    }
    const attackTarget = requireHole(
      resolveBattleSubject({
        state: session.state,
        subject: attackAct.subject,
        fills: [],
      }),
      "targetChoice",
    );
    const attackTargetSelection = attackTargetFill(
      attackTarget,
      skeletonId,
      goblinId,
      attackExecutionSelectionForSubjectForTest(attackAct.subject),
    );
    const attackRoll = attackRollHoleAfterTarget(
      session.state,
      attackTarget,
      attackAct.subject,
      goblinId,
    );
    const damaged = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: attackAct.subject,
        fills: [
          attackTargetSelection,
          attackRollFill(attackRoll, { total: 15, naturalD20: 12 }),
        ],
      }),
    );
    expect(damaged.state.combatants.get(goblinId)?.hp).toBe(9);

    const grappleSession = makeSession("grapple");
    const grappleAct = discoverBattleActs(grappleSession).find(
      ({ subject }) => subject.tag === "action" && subject.action === "grapple",
    );
    if (
      grappleAct?.subject.tag !== "action" ||
      grappleAct.subject.action !== "grapple"
    ) {
      throw new Error("Expected the universal Grapple act.");
    }
    const grappleTarget = requireHole(
      resolveBattleSubject({
        state: grappleSession.state,
        subject: grappleAct.subject,
        fills: [],
      }),
      "targetChoice",
    );
    const grappleOutcome = requireHole(
      resolveBattleSubject({
        state: grappleSession.state,
        subject: grappleAct.subject,
        fills: [
          targetFill(grappleTarget, goblinId, [
            {
              kind: "grappleTargetWithinReach",
              grapplerId: skeletonId,
              targetId: goblinId,
            },
          ]),
        ],
      }),
      "grappleOutcome",
    );
    const grappled = requireResolved(
      resolveBattleSubject({
        state: grappleSession.state,
        subject: grappleAct.subject,
        fills: [
          targetFill(grappleTarget, goblinId, [
            {
              kind: "grappleTargetWithinReach",
              grapplerId: skeletonId,
              targetId: goblinId,
            },
          ]),
          grappleOutcomeFill(grappleOutcome, false),
        ],
      }),
    );
    expect(grappled.state.grapples).toEqual([
      expect.objectContaining({ grapplerId: skeletonId, targetId: goblinId }),
    ]);

    const shoveSession = makeSession("shove");
    const shoveAct = discoverBattleActs(shoveSession).find(
      ({ subject }) => subject.tag === "action" && subject.action === "shove",
    );
    if (
      shoveAct?.subject.tag !== "action" ||
      shoveAct.subject.action !== "shove"
    ) {
      throw new Error("Expected the universal Shove act.");
    }
    const shoveTarget = requireHole(
      resolveBattleSubject({
        state: shoveSession.state,
        subject: shoveAct.subject,
        fills: [],
      }),
      "targetChoice",
    );
    const shoveOutcome = requireHole(
      resolveBattleSubject({
        state: shoveSession.state,
        subject: shoveAct.subject,
        fills: [
          targetFill(shoveTarget, goblinId, [
            {
              kind: "shoveTargetWithinReach",
              shoverId: skeletonId,
              targetId: goblinId,
            },
          ]),
        ],
      }),
      "shoveOutcome",
    );
    const shoved = requireResolved(
      resolveBattleSubject({
        state: shoveSession.state,
        subject: shoveAct.subject,
        fills: [
          targetFill(shoveTarget, goblinId, [
            {
              kind: "shoveTargetWithinReach",
              shoverId: skeletonId,
              targetId: goblinId,
            },
          ]),
          shoveOutcomeFill(shoveOutcome, {
            succeeded: false,
            withoutRoll: true,
            failedEffect: { kind: "prone" },
          }),
        ],
      }),
    );
    expect(
      optionalCombatantConditions(shoved.state.combatants.get(goblinId))?.prone,
    ).toBe(true);
  });

  test("presented snapshots collect every independent roster issue regardless of Initiative order", () => {
    for (const [index, initiatives] of [
      { goblin: 18, skeleton: 8 },
      { goblin: 8, skeleton: 18 },
    ].entries()) {
      const session = startBattleSessionRight({
        battleId: battleId(`battle-presentation-issues-${index}`),
        combatants: [
          statBlockCreatureInit({ initiative: initiatives.goblin }),
          statBlockCreatureInit({
            combatantId: skeletonId,
            initiative: initiatives.skeleton,
          }),
        ],
      });
      const skeletonPresentation = session.context.statBlocks.get(skeletonId);
      expect(skeletonPresentation).toBeDefined();
      if (skeletonPresentation === undefined) return;

      const result = battlePresentedSnapshot(
        battleRuntimeSessionForTest({
          state: session.state,
          context: battleRuntimeContextForTest(
            session.context.characters,
            new Map([
              [skeletonId, { ...skeletonPresentation, displayName: "   " }],
            ]),
          ),
        }),
      );
      expect(Result.isFailure(result)).toBe(true);
      if (Result.isSuccess(result)) return;
      expect(result.failure).toHaveLength(2);
      expect(
        new Set(
          result.failure.map((issue) => `${issue.combatantId}:${issue.reason}`),
        ),
      ).toEqual(
        new Set([
          `${goblinId}:missingStatBlockPresentation`,
          `${skeletonId}:invalidDisplayName`,
        ]),
      );
    }
  });

  test("prepared spell attack hole codec preserves discriminated spell damage payload", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-prepared-spell-attack-codec"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            preparedSpells: [spellRecord("guiding_bolt")],
            cantrips: [],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    const subject = findAct(session, magicSubject("guiding_bolt")).subject;
    const target = findHole(
      findAct(session, subject).initialHoles,
      "targetChoice",
    );
    const attackRoll = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [targetFill(target, goblinId)],
      }),
      "attackRoll",
    );
    expect("spell" in attackRoll).toBe(false);

    const encoded = Schema.encodeSync(BattleHoleSchema)(attackRoll);
    expect(encoded).toMatchObject({
      kind: "attackRoll",
    });
    expect(encoded).not.toHaveProperty("spell");

    const decoded = Schema.decodeUnknownSync(BattleHoleSchema)(encoded);
    expect("spell" in decoded).toBe(false);
  });

  test("startBattle preserves caller-supplied order among tied Initiative scores", () => {
    const state = startBattleRight({
      battleId: battleId("battle-tied-initiative"),
      combatants: [
        statBlockCreatureInit({ initiative: 12 }),
        characterSeed({ initiative: 12 }),
      ],
    });

    expect(snapshotBattle(state)).toMatchObject({
      currentActorId: goblinId,
      turnOrder: [goblinId, fighterId],
    });
  });

  test("startBattle rejects current HP above max HP", () => {
    expect(() =>
      startBattleRight({
        battleId: battleId("battle-overmax-hp"),
        combatants: [
          characterSeed({ initiative: 12, currentHp: 13 }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      }),
    ).toThrow("Battle initialization current HP exceeds max HP.");

    expect(() =>
      startBattleRight({
        battleId: battleId("battle-statblock-overmax-hp"),
        combatants: [
          characterSeed({ initiative: 12 }),
          statBlockCreatureInit({ initiative: 10, currentHp: 11 }),
        ],
      }),
    ).toThrow("Battle initialization current HP exceeds max HP.");
  });

  test("startBattle rejects fractional expended Spell Slots", () => {
    expect(() =>
      startBattleRight({
        battleId: battleId("battle-fractional-spell-slot"),
        combatants: [
          characterSeed({
            initiative: 12,
            spellcasting: {
              ...wizardSpellcasting(),
              spellSlotExpenditures: [{ spellLevel: 1, expended: 0.5 }],
            },
          }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      }),
    ).toThrow(
      "Spell Slot expenditure must be an integer between zero and count.",
    );
  });

  test("startBattle rejects invalid Spell Slot level and count", () => {
    expect(() =>
      startBattleRight({
        battleId: battleId("battle-fractional-spell-slot-count"),
        combatants: [
          characterSeed({
            initiative: 12,
            spellcasting: {
              ...wizardSpellcasting(),
              spellSlots: [{ spellLevel: 1, count: 1.5 }],
            },
          }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      }),
    ).toThrow(
      "Spell Slot level must be 1-9 and count must be a non-negative integer.",
    );

    expect(() =>
      startBattleRight({
        battleId: battleId("battle-invalid-spell-slot-level"),
        combatants: [
          characterSeed({
            initiative: 12,
            spellcasting: {
              ...wizardSpellcasting(),
              spellSlots: [{ spellLevel: 10, count: 1 }],
            },
          }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      }),
    ).toThrow(
      "Spell Slot level must be 1-9 and count must be a non-negative integer.",
    );
  });

  test("startBattle rejects duplicate Spell Slot levels", () => {
    expect(() =>
      startBattleRight({
        battleId: battleId("battle-duplicate-spell-slot-level"),
        combatants: [
          characterSeed({
            initiative: 12,
            spellcasting: {
              ...wizardSpellcasting(),
              spellSlots: [
                { spellLevel: 1, count: 2 },
                { spellLevel: 1, count: 1 },
              ],
            },
          }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      }),
    ).toThrow("Spell Slot levels must be unique within a slot pool.");
  });

  test("startBattle rejects class levels outside the character class-level domain", () => {
    for (const [battle, classLevel] of [
      ["battle-zero-class-level", 0],
      ["battle-fractional-class-level", 1.5],
      ["battle-above-class-level-cap", 21],
    ] as const) {
      const result = startBattle({
        battleId: battleId(battle),
        combatants: [
          characterSeed({ initiative: 12, classLevel }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      });
      expect(
        Result.isFailure(result)
          ? battleInitializationIssueMessage(result.failure)
          : "admitted",
      ).toBe("fighter class level must be an integer from 1 to 20.");
    }
  });

  test("startBattle rejects duplicate character class levels", () => {
    const result = startBattle({
      battleId: battleId("battle-duplicate-character-class-level"),
      combatants: [
        characterSeed({
          initiative: 12,
          classLevels: [
            { className: "fighter", level: 1 },
            { className: "fighter", level: 2 },
          ],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    expect(
      Result.isFailure(result)
        ? battleInitializationIssueMessage(result.failure)
        : "admitted",
    ).toBe("Character class levels duplicate fighter.");
  });

  test("startBattle rejects multiclass totals above level 20", () => {
    const result = startBattle({
      battleId: battleId("battle-above-total-character-level-cap"),
      combatants: [
        characterSeed({
          initiative: 12,
          classLevels: [
            { className: "fighter", level: 20 },
            { className: "wizard", level: 1 },
          ],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    expect(
      Result.isFailure(result)
        ? battleInitializationIssueMessage(result.failure)
        : "admitted",
    ).toBe("Total character level must not exceed 20.");
  });

  test("startBattle reports independent class-level parse issues together", () => {
    const result = startBattle({
      battleId: battleId("battle-multiple-character-class-level-issues"),
      combatants: [
        characterSeed({
          initiative: 12,
          classLevels: [
            { className: "fighter", level: 0 },
            { className: "fighter", level: 2 },
            { className: "wizard", level: 21 },
          ],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    expect(
      Result.isFailure(result)
        ? battleInitializationIssueMessage(result.failure)
        : "admitted",
    ).toBe(
      "fighter class level must be an integer from 1 to 20. Character class levels duplicate fighter. wizard class level must be an integer from 1 to 20.",
    );
  });

  test("class-level parsing preserves exactly the valid multiclass aggregate", () => {
    const classLevelEntry: fc.Arbitrary<CharacterBattleClassLevelInit> =
      fc.record({
        className: fc.constantFrom("fighter", "wizard", "druid", "rogue"),
        level: fc.integer({ min: 1, max: 20 }),
      });
    const nonemptyClassLevels = fc
      .tuple(classLevelEntry, fc.array(classLevelEntry, { maxLength: 5 }))
      .map(([first, rest]) => [first, ...rest] as const);

    fc.assert(
      fc.property(nonemptyClassLevels, (classLevels) => {
        const result = parseCharacterBattleClassLevels(classLevels);
        const uniqueClassCount = new Set(
          classLevels.map((classLevel) => classLevel.className),
        ).size;
        const totalLevel = classLevels.reduce(
          (total, classLevel) => total + classLevel.level,
          0,
        );
        const validAggregate =
          uniqueClassCount === classLevels.length && totalLevel <= 20;

        expect(Result.isSuccess(result)).toBe(validAggregate);
        if (Result.isSuccess(result)) {
          expect(
            result.success.map(({ className, level }) => ({
              className,
              level: Number(level),
            })),
          ).toEqual(classLevels);
          expect(Number(characterBattleLevel(result.success))).toBe(totalLevel);
        }
      }),
      { numRuns: 100 },
    );
  });

  test("startBattle rejects class-feature resources without an owning class level", () => {
    expect(() =>
      startBattleRight({
        battleId: battleId("battle-second-wind-without-fighter-level"),
        combatants: [
          characterSeed({
            initiative: 12,
            classLevels: [{ className: "wizard", level: 1 }],
            resources: [resource()],
          }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      }),
    ).toThrow(
      "Character class feature resource requires a fighter class level.",
    );
  });

  test("startBattle returns typed issue when an ability-modifier resource lacks its projected modifier", () => {
    const result = startBattle({
      battleId: battleId("battle-bardic-resource-missing-ability-modifier"),
      combatants: [
        characterSeed({
          initiative: 12,
          classLevels: [{ className: "bard", level: 1 }],
          resources: [{ unit: bardicInspirationUnit() }],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });

    expect(Result.isFailure(result)).toBe(true);
    if (Result.isSuccess(result)) return;
    expect(result.failure).toEqual({
      tag: "battleStateInitIssue",
      kind: "characterAdmissionInvalid",
      combatantId: fighterId,
      phase: "executionBindings",
      issueIndex: 0,
      ownerPath: ["initialCombatants", 0],
      message:
        "Ability-modifier resource cap requires the projected ability modifier.",
    });
  });

  test("discoverBattleActs exposes attack, movement, and endTurn for the current actor", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-1"),
      combatants: [
        characterSeed({ initiative: 20 }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    const acts = discoverBattleActs(session);

    expect(acts.map((act) => act.subject)).toEqual(
      expect.arrayContaining([
        fighterAttackSubject(state, "Longsword"),
        { tag: "action", actorId: fighterId, action: "grapple" },
        { tag: "action", actorId: fighterId, action: "shove" },
        { tag: "runtimeCommand", actorId: fighterId, command: "move" },
        { tag: "runtimeCommand", actorId: fighterId, command: "endTurn" },
      ]),
    );
    expect(acts[0]?.initialHoles).toMatchObject([
      {
        kind: "targetChoice",
        label: "Attack target",
        choices: [goblinId],
      },
    ]);
  });

  test("discoverBattleActs retains object-capable attack when there is no creature target", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-no-target"),
      combatants: [characterSeed({ initiative: 20 })],
    });
    const acts = discoverBattleActs(session);

    expect(acts).toContainEqual(
      expect.objectContaining({
        subject: expect.objectContaining({ tag: "action", action: "attack" }),
        initialHoles: [
          expect.objectContaining({
            kind: "targetChoice",
            choices: [],
            attack: expect.objectContaining({ acceptsObjectTarget: true }),
            requiresTableSpatialFact: true,
          }),
        ],
      }),
    );
    expect(acts.map((act) => act.subject)).toContainEqual({
      tag: "runtimeCommand",
      actorId: fighterId,
      command: "endTurn",
    });
  });

  test("mid-battle roster mutation preserves Initiative and current turn state", () => {
    const state = fighterVsGoblinBattle();
    const added = addBattleCombatantRight({
      state,
      combatant: statBlockCreatureInit({
        combatantId: skeletonId,
        statBlockName: "Skeleton",
        initiative: 15,
      }),
    });

    expect(snapshotBattle(added)).toMatchObject({
      currentActorId: fighterId,
      turnOrder: [fighterId, skeletonId, goblinId],
    });

    const removedCurrent = removeBattleCombatantsRight({
      state: added,
      combatantIds: [fighterId],
    });

    expect(snapshotBattle(removedCurrent)).toMatchObject({
      currentActorId: skeletonId,
      turnOrder: [skeletonId, goblinId],
    });
  });

  test("combatant removal rejects absent combatants and an empty resulting roster", () => {
    const state = fighterVsGoblinBattle();

    const absent = removeBattleCombatants({
      state,
      combatantIds: [skeletonId],
    });
    expect(Result.mapError(absent, battleStateInitIssueMessage)).toEqual(
      Result.fail("Cannot remove a combatant that is not in this battle."),
    );

    const all = removeBattleCombatants({
      state,
      combatantIds: [fighterId, goblinId],
    });
    expect(Result.mapError(all, battleStateInitIssueMessage)).toEqual(
      Result.fail("Cannot remove every combatant from a battle."),
    );
  });

  test("combatant removal clears a continuation whose accumulated fills can reference the changed roster", () => {
    const state = fighterVsGoblinBattle();
    const attack = fighterAttackSubject(state);
    const target = requireHole(
      resolveBattleSubject({ state, subject: attack, fills: [] }),
      "targetChoice",
    );
    const pending = resolveBattleSubject({
      state,
      subject: attack,
      fills: [targetFill(target, goblinId)],
    });
    if (pending.tag !== "needsHoles") {
      throw new Error("Expected the Fighter attack-roll continuation.");
    }

    const removed = removeBattleCombatantsRight({
      state: pending.state,
      combatantIds: [goblinId],
    });

    expect(removed.subjectResolutionPhase).toEqual({
      kind: "subjectSelection",
    });
    expect(discoverBattleActCandidates(removed).length).toBeGreaterThan(0);
  });
});
