import { withDerivedConditions } from "./condition-ledger.test-support.ts";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import type {
  BattleState,
  BattleSubject,
} from "./battle-runtime.test-support.ts";
import {
  castRevivify,
  revivifyAllyId,
  revivifyBattle,
  revivifyUnitId,
  withKilledCreature,
  withState,
} from "./revivify.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellAct } from "./unit-profile-admission-spell-fill.test-support.ts";
import { discoverBattleActCandidates } from "./index.ts";
import { describe, expect, test } from "vitest";
import {
  applyBattleHitPointDamage,
  armorClass,
  assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest,
  attackRollFill,
  attackTargetFill,
  battleAfterFailedSleepInitialSave,
  battleAfterGoblinFailedSleepRepeatSave,
  battleId,
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
  breakBattleConcentration,
  characterSeed,
  damageRollFill,
  damageRollFillWithGroups,
  endTurn,
  expendedLevelOneSlots,
  fighterAttackSubject,
  fighterId,
  findAct,
  findHole,
  goblinAttackSubject,
  goblinId,
  Hp,
  magicSubject,
  removeCondition,
  requireCharacterSpellProcedureRefForTest,
  requireElapsedHours,
  requireHole,
  requireOrdinaryFrontier,
  requireResolved,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  shakeAwakeGoblinFromSleep,
  skeletonCreatureInit,
  skeletonId,
  sleepShakeAwakeSubject,
  sleepShakeAwakeTargetFill,
  spellRecord,
  spellSlotInvocationRef,
  spellTargetAllocationFill,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";

describe("battle runtime: Sleep", () => {
  test("Sleep failed initial saves apply pending Incapacitated and spend cast resources", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-sleep-admission"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("sleep")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        statBlockCreatureInit({ initiative: 10 }),
        skeletonCreatureInit({ initiative: 8 }),
      ],
    });
    const state = session.state;
    const subject = findAct(session, magicSubject("sleep")).subject;
    const savingThrows = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "savingThrowOutcome",
    );
    expect(savingThrows).toMatchObject({
      label: "Spell point-origin Sphere Saving Throw outcomes",
      ability: "wis",
    });

    const result = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          {
            kind: "savingThrowOutcome",
            holeId: savingThrows.holeId,
            value: {
              area: {
                originAnchorId: wizardId,
                affectedTargetIds: [goblinId, skeletonId],
              },
              outcomes: [
                {
                  targetId: goblinId,
                  succeeded: false,
                  withoutRoll: true as const,
                },
              ],
            },
          },
        ],
      }),
    );

    expect(result).toMatchObject({
      snapshot: {
        combatants: [
          { combatantId: wizardId, concentrating: true },
          { combatantId: goblinId },
          { combatantId: skeletonId },
        ],
        turn: { actionResources: [] },
      },
    });
    expect(result.routeEvents).toEqual([
      {
        kind: "resolveBattleSubject",
        subject: "repeatSaveConditionEffect",
        fill: "savingThrowOutcome",
        holes: [],
        owner: "battleConditionLifecycle",
      },
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "repeatSaveConditionEffect",
        holes: [],
        owner: "battleActiveEffect",
      },
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "repeatSaveConditionEffect",
        holes: [],
        owner: "battleConcentration",
      },
    ]);
    expect(
      withDerivedConditions(result.state.combatants.get(goblinId)),
    ).toMatchObject({
      conditions: expect.objectContaining({ directIncapacitated: true }),
      activeEffects: [
        expect.objectContaining({
          kind: "condition",
          conditions: ["incapacitated"],
          sourceProcedureRef: expect.any(String),
          sourceCombatantId: wizardId,
          end: expect.objectContaining({
            kind: "shake",
            shakerReach: "within5Feet",
            followUpSave: expect.objectContaining({
              at: { kind: "endOfTurn", combatantId: goblinId, round: 1 },
            }),
          }),
          expiresAt: {
            kind: "concentration",
            combatantId: wizardId,
            durationTicks: 10,
          },
        }),
      ],
    });
    expect(expendedLevelOneSlots(result, wizardId)).toBe(1);
  });

  test("Sleep failed initial save breaks affected target Concentration", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-sleep-admission-breaks-target-concentration"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("sleep")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        characterSeed({
          combatantId: goblinId,
          displayName: "Target",
          initiative: 10,
        }),
      ],
    });
    const base = session.state;
    const goblin = base.combatants.get(goblinId)!;
    const concentratingState = {
      ...base,
      combatants: new Map(base.combatants).set(goblinId, {
        ...goblin,
        concentration: {
          sourceProcedureRef: battleProcedureExecutionRefForTest(
            String("mage_armor"),
          ),
          effectKind: "spellEffect",
        },
      }),
    } satisfies BattleState;
    const state = battleStateWithAllocatedEffectForTest({
      state: concentratingState,
      ownerId: goblinId,
      effect: {
        kind: "spellBaseArmorClass",
        sourceProcedureRef: battleProcedureExecutionRefForTest(
          String("mage_armor"),
        ),
        sourceCombatantId: goblinId,
        base: armorClass(13),
        ability: "dex",
        expiresAt: {
          kind: "concentration",
          combatantId: goblinId,
          durationTicks: requireElapsedHours(8),
        },
        earlyEnds: [{ kind: "concentrationBroken" }],
      },
    });
    const subject = findAct(session, magicSubject("sleep")).subject;
    const savingThrows = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "savingThrowOutcome",
    );

    const result = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          savingThrowOutcomeFill(savingThrows, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    );

    expect(
      withDerivedConditions(result.state.combatants.get(goblinId)),
    ).toMatchObject({
      concentration: null,
      conditions: expect.objectContaining({ directIncapacitated: true }),
      activeEffects: [
        expect.objectContaining({
          kind: "condition",
          conditions: ["incapacitated"],
          end: expect.objectContaining({
            kind: "shake",
            followUpSave: expect.anything(),
          }),
          sourceProcedureRef: expect.any(String),
          sourceCombatantId: wizardId,
        }),
      ],
    });
  });

  test("Sleep self-target failed initial save immediately ends its own Concentration", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-sleep-self-target-breaks-concentration"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("sleep")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        characterSeed({
          combatantId: goblinId,
          displayName: "Observer",
          initiative: 10,
        }),
      ],
    });
    const state = session.state;
    const subject = findAct(session, magicSubject("sleep")).subject;
    const savingThrows = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "savingThrowOutcome",
    );

    const result = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          {
            kind: "savingThrowOutcome",
            holeId: savingThrows.holeId,
            value: {
              area: {
                originAnchorId: wizardId,
                affectedTargetIds: [wizardId],
              },
              outcomes: [
                {
                  targetId: wizardId,
                  succeeded: false,
                  withoutRoll: true as const,
                },
              ],
            },
          },
        ],
      }),
    );

    expect(
      withDerivedConditions(result.state.combatants.get(wizardId)),
    ).toMatchObject({
      concentration: null,
      conditions: expect.not.objectContaining({ directIncapacitated: true }),
      activeEffects: [],
    });
    expect(expendedLevelOneSlots(result, wizardId)).toBe(1);
  });

  test("Sleep concentration break removes pending repeat saves before they can escalate", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-sleep-repeat-concentration-break"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("sleep")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        characterSeed({
          combatantId: goblinId,
          displayName: "Target",
          initiative: 10,
        }),
      ],
    });
    const state = session.state;
    const sleepSubject = findAct(session, magicSubject("sleep")).subject;
    const savingThrows = requireHole(
      resolveBattleSubject({
        state,
        subject: sleepSubject,
        fills: [],
      }),
      "savingThrowOutcome",
    );
    const slept = requireResolved(
      resolveBattleSubject({
        state,
        subject: sleepSubject,
        fills: [
          savingThrowOutcomeFill(savingThrows, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).state;

    const endConcentrationSubject: Extract<
      BattleSubject,
      { readonly tag: "runtimeCommand"; readonly command: "endConcentration" }
    > = {
      tag: "runtimeCommand",
      actorId: wizardId,
      command: "endConcentration",
    };
    const endConcentration = findAct(slept, endConcentrationSubject);
    const broken = requireResolved(
      resolveBattleSubject({
        state: slept,
        subject: endConcentration.subject,
        fills: [],
      }),
    );
    expect(
      resolveBattleSubject({
        state: broken.state,
        subject: endConcentration.subject,
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message: "End Concentration is no longer available.",
    });

    expect(broken.routeEvents).toEqual([
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "repeatSaveConditionEffect",
        holes: [],
        owner: "battleConcentration",
      },
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "repeatSaveConditionEffect",
        holes: [],
        owner: "battleActiveEffect",
      },
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "repeatSaveConditionEffect",
        holes: [],
        owner: "battleConditionLifecycle",
      },
    ]);
    expect(broken.state.combatants.get(wizardId)?.concentration).toBeNull();
    expect(
      withDerivedConditions(broken.state.combatants.get(goblinId)),
    ).toMatchObject({
      conditions: expect.not.objectContaining({ directIncapacitated: true }),
      activeEffects: [],
    });
    const goblinTurn = requireResolved(
      endTurn({ state: broken.state, actorId: wizardId }),
    ).state;
    expect(endTurn({ state: goblinTurn, actorId: goblinId })).toMatchObject({
      tag: "resolved",
      state: {
        combatants: expect.any(Map),
      },
    });
  });

  test("Sleep repeat save is requested at the failed target's next end turn and success ends that target's effect", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-sleep-repeat-success"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("sleep")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        characterSeed({
          combatantId: goblinId,
          displayName: "Target",
          initiative: 10,
        }),
        skeletonCreatureInit({ initiative: 8 }),
      ],
    });
    const state = session.state;
    const sleepSubject = findAct(session, magicSubject("sleep")).subject;
    const savingThrows = requireHole(
      resolveBattleSubject({
        state,
        subject: sleepSubject,
        fills: [],
      }),
      "savingThrowOutcome",
    );
    const slept = requireResolved(
      resolveBattleSubject({
        state,
        subject: sleepSubject,
        fills: [
          savingThrowOutcomeFill(savingThrows, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).state;

    const goblinTurn = requireResolved(
      endTurn({ state: slept, actorId: wizardId }),
    ).state;
    expect(
      withDerivedConditions(goblinTurn.combatants.get(goblinId)),
    ).toMatchObject({
      conditions: expect.objectContaining({ directIncapacitated: true }),
    });
    expect(goblinTurn.combatants.get(wizardId)?.concentration).not.toBeNull();
    const repeatSaveRequest = endTurn({
      state: goblinTurn,
      actorId: goblinId,
    });
    if (repeatSaveRequest.tag !== "needsHoles") {
      throw new Error("Expected Sleep repeat save.");
    }
    assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
      snapshot: repeatSaveRequest.snapshot,
      subject: requireOrdinaryFrontier(repeatSaveRequest).replaySubject,
      holes: battleResolutionHolesForTest(repeatSaveRequest),
    });
    const repeatSave = requireHole(repeatSaveRequest, "savingThrowOutcome");
    expect(repeatSave).toMatchObject({
      label: "Repeat WIS save",
      ability: "wis",
      stagedConditionRepeatSave: {
        targetId: goblinId,
        sourceProcedureRef: expect.any(String),
        sourceCombatantId: wizardId,
        save: { ability: "wis", dc: { kind: "caster_spell_save_dc" } },
      },
    });

    const repeated = requireResolved(
      endTurn({
        state: goblinTurn,
        actorId: goblinId,
        fills: [
          savingThrowOutcomeFill(repeatSave, [
            { targetId: goblinId, succeeded: true, withoutRoll: true as const },
          ]),
        ],
      }),
    );

    expect(
      withDerivedConditions(repeated.state.combatants.get(goblinId)),
    ).toMatchObject({
      conditions: expect.not.objectContaining({ directIncapacitated: true }),
      activeEffects: [],
    });
    expect(repeated.state.combatants.get(wizardId)?.concentration).toBeNull();
  });

  test("Sleep failed repeat save escalates pending Incapacitated to spell-owned Unconscious", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-sleep-repeat-failure"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("sleep")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        characterSeed({
          combatantId: goblinId,
          displayName: "Target",
          initiative: 10,
        }),
      ],
    });
    const state = session.state;
    const sleepSubject = findAct(session, magicSubject("sleep")).subject;
    const savingThrows = requireHole(
      resolveBattleSubject({
        state,
        subject: sleepSubject,
        fills: [],
      }),
      "savingThrowOutcome",
    );
    const slept = requireResolved(
      resolveBattleSubject({
        state,
        subject: sleepSubject,
        fills: [
          savingThrowOutcomeFill(savingThrows, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).state;
    const goblinTurn = requireResolved(
      endTurn({ state: slept, actorId: wizardId }),
    ).state;
    const repeatSave = requireHole(
      endTurn({ state: goblinTurn, actorId: goblinId }),
      "savingThrowOutcome",
    );

    const repeated = requireResolved(
      endTurn({
        state: goblinTurn,
        actorId: goblinId,
        fills: [
          savingThrowOutcomeFill(repeatSave, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    );

    expect(
      withDerivedConditions(repeated.state.combatants.get(goblinId)),
    ).toMatchObject({
      conditions: expect.objectContaining({
        unconscious: true,
        prone: true,
        directIncapacitated: false,
      }),
      activeEffects: [
        expect.objectContaining({
          kind: "condition",
          conditions: ["unconscious"],
          end: {
            kind: "shake",
            shakerReach: "within5Feet",
            followUpSave: null,
          },
          sourceProcedureRef: expect.any(String),
          sourceCombatantId: wizardId,
          expiresAt: {
            kind: "concentration",
            combatantId: wizardId,
            durationTicks: 9,
          },
        }),
      ],
    });
  });

  test("Sleep concentration break removes escalated Unconscious effects", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-sleep-unconscious-concentration-break"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("sleep")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        characterSeed({
          combatantId: goblinId,
          displayName: "Target",
          initiative: 10,
        }),
      ],
    });
    const state = session.state;
    const subject = findAct(session, magicSubject("sleep")).subject;
    const savingThrows = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [],
      }),
      "savingThrowOutcome",
    );
    const slept = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          savingThrowOutcomeFill(savingThrows, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).state;
    const goblinTurn = requireResolved(
      endTurn({ state: slept, actorId: wizardId }),
    ).state;
    const repeatSave = requireHole(
      endTurn({ state: goblinTurn, actorId: goblinId }),
      "savingThrowOutcome",
    );
    const repeated = requireResolved(
      endTurn({
        state: goblinTurn,
        actorId: goblinId,
        fills: [
          savingThrowOutcomeFill(repeatSave, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).state;

    const broken = breakBattleConcentration(repeated, wizardId);

    expect(
      withDerivedConditions(broken.combatants.get(goblinId)),
    ).toMatchObject({
      conditions: expect.objectContaining({
        unconscious: false,
        prone: true,
      }),
      activeEffects: [],
    });
  });

  test("Sleep failed repeat save breaks affected target Concentration", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-sleep-repeat-failure-breaks-concentration"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("sleep")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        characterSeed({
          combatantId: goblinId,
          displayName: "Target",
          initiative: 10,
        }),
      ],
    });
    const state = session.state;
    const subject = findAct(session, magicSubject("sleep")).subject;
    const savingThrows = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [],
      }),
      "savingThrowOutcome",
    );
    const slept = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          savingThrowOutcomeFill(savingThrows, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).state;
    const goblinTurnBase = requireResolved(
      endTurn({ state: slept, actorId: wizardId }),
    ).state;
    const goblin = goblinTurnBase.combatants.get(goblinId)!;
    const concentratingGoblinTurn = {
      ...goblinTurnBase,
      combatants: new Map(goblinTurnBase.combatants).set(goblinId, {
        ...goblin,
        concentration: {
          sourceProcedureRef: battleProcedureExecutionRefForTest(
            String("mage_armor"),
          ),
          effectKind: "spellEffect",
        },
      }),
    } satisfies BattleState;
    const goblinTurn = battleStateWithAllocatedEffectForTest({
      state: concentratingGoblinTurn,
      ownerId: goblinId,
      effect: {
        kind: "spellBaseArmorClass",
        sourceProcedureRef: battleProcedureExecutionRefForTest(
          String("mage_armor"),
        ),
        sourceCombatantId: goblinId,
        base: armorClass(13),
        ability: "dex",
        expiresAt: {
          kind: "concentration",
          combatantId: goblinId,
          durationTicks: requireElapsedHours(8),
        },
        earlyEnds: [{ kind: "concentrationBroken" }],
      },
    });
    const repeatSave = requireHole(
      endTurn({ state: goblinTurn, actorId: goblinId }),
      "savingThrowOutcome",
    );

    const repeated = requireResolved(
      endTurn({
        state: goblinTurn,
        actorId: goblinId,
        fills: [
          savingThrowOutcomeFill(repeatSave, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    );

    expect(
      withDerivedConditions(repeated.state.combatants.get(goblinId)),
    ).toMatchObject({
      concentration: null,
      conditions: expect.objectContaining({ unconscious: true }),
      activeEffects: [
        expect.objectContaining({
          kind: "condition",
          conditions: ["unconscious"],
          end: {
            kind: "shake",
            shakerReach: "within5Feet",
            followUpSave: null,
          },
          sourceProcedureRef: expect.any(String),
          sourceCombatantId: wizardId,
        }),
      ],
    });
  });

  test("Sleep pending effect ends when the target takes damage from a non-caster", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-sleep-pending-damage-cleanup"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("sleep")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        statBlockCreatureInit({ initiative: 15 }),
        characterSeed({
          combatantId: fighterId,
          displayName: "Target",
          initiative: 10,
          currentHp: 20,
          maxHp: 20,
        }),
      ],
    });
    const state = session.state;
    const sleepSubject = findAct(session, magicSubject("sleep")).subject;
    const savingThrows = requireHole(
      resolveBattleSubject({
        state,
        subject: sleepSubject,
        fills: [],
      }),
      "savingThrowOutcome",
    );
    const slept = requireResolved(
      resolveBattleSubject({
        state,
        subject: sleepSubject,
        fills: [
          savingThrowOutcomeFill(savingThrows, [
            {
              targetId: fighterId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).state;
    const goblinTurn = requireResolved(
      endTurn({ state: slept, actorId: wizardId }),
    ).state;
    const subject = goblinAttackSubject(goblinTurn, "Scimitar");
    const target = requireHole(
      resolveBattleSubject({ state: goblinTurn, subject, fills: [] }),
      "targetChoice",
    );
    const attack = requireHole(
      resolveBattleSubject({
        state: goblinTurn,
        subject,
        fills: [attackTargetFill(target, goblinId, fighterId)],
      }),
      "attackRoll",
    );
    const damage = requireHole(
      resolveBattleSubject({
        state: goblinTurn,
        subject,
        fills: [
          attackTargetFill(target, goblinId, fighterId),
          attackRollFill(attack, { total: 15, naturalD20: 10 }),
        ],
      }),
      "rolledDice",
    );

    const damaged = requireResolved(
      resolveBattleSubject({
        state: goblinTurn,
        subject,
        fills: [
          attackTargetFill(target, goblinId, fighterId),
          attackRollFill(attack, { total: 15, naturalD20: 10 }),
          damageRollFill(damage, 1),
        ],
      }),
    ).state;

    expect(
      withDerivedConditions(damaged.combatants.get(fighterId)),
    ).toMatchObject({
      conditions: expect.objectContaining({ directIncapacitated: false }),
      activeEffects: [],
    });
  });

  test("Sleep Unconscious ends on damage and leaves Prone", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-sleep-unconscious-damage-cleanup"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("sleep")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        characterSeed({
          combatantId: goblinId,
          displayName: "Target",
          initiative: 15,
          currentHp: 20,
          maxHp: 20,
        }),
        characterSeed({
          combatantId: fighterId,
          displayName: "Helper",
          initiative: 10,
        }),
      ],
    });
    const state = session.state;
    const sleepSubject = findAct(session, magicSubject("sleep")).subject;
    const savingThrows = requireHole(
      resolveBattleSubject({
        state,
        subject: sleepSubject,
        fills: [],
      }),
      "savingThrowOutcome",
    );
    const slept = requireResolved(
      resolveBattleSubject({
        state,
        subject: sleepSubject,
        fills: [
          savingThrowOutcomeFill(savingThrows, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).state;
    const goblinTurn = requireResolved(
      endTurn({ state: slept, actorId: wizardId }),
    ).state;
    const repeatSave = requireHole(
      endTurn({ state: goblinTurn, actorId: goblinId }),
      "savingThrowOutcome",
    );
    const fighterTurn = requireResolved(
      endTurn({
        state: goblinTurn,
        actorId: goblinId,
        fills: [
          savingThrowOutcomeFill(repeatSave, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).state;
    const subject = fighterAttackSubject(state);
    const target = requireHole(
      resolveBattleSubject({ state: fighterTurn, subject, fills: [] }),
      "targetChoice",
    );
    const attack = requireHole(
      resolveBattleSubject({
        state: fighterTurn,
        subject,
        fills: [attackTargetFill(target, fighterId, goblinId)],
      }),
      "attackRoll",
    );
    const damage = requireHole(
      resolveBattleSubject({
        state: fighterTurn,
        subject,
        fills: [
          attackTargetFill(target, fighterId, goblinId),
          attackRollFill(attack, {
            total: 15,
            naturalD20: 10,
            rollMode: "advantage",
          }),
        ],
      }),
      "rolledDice",
    );
    expect(damage).toMatchObject({ critical: true });

    const damaged = requireResolved(
      resolveBattleSubject({
        state: fighterTurn,
        subject,
        fills: [
          attackTargetFill(target, fighterId, goblinId),
          attackRollFill(attack, {
            total: 15,
            naturalD20: 10,
            rollMode: "advantage",
          }),
          damageRollFillWithGroups(damage, [[1, 1]]),
        ],
      }),
    ).state;

    expect(
      withDerivedConditions(damaged.combatants.get(goblinId)),
    ).toMatchObject({
      conditions: expect.objectContaining({
        unconscious: false,
        prone: true,
      }),
      activeEffects: [],
    });
  });

  test("Sleep pending effect ends when the target takes spell damage", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-sleep-spell-damage-cleanup"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("sleep")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        characterSeed({
          combatantId: fighterId,
          displayName: "Magic Missile Caster",
          initiative: 15,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("magic_missile")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        characterSeed({
          combatantId: goblinId,
          displayName: "Target",
          initiative: 10,
          currentHp: 20,
          maxHp: 20,
        }),
      ],
    });
    const state = session.state;
    const subject = findAct(session, magicSubject("sleep")).subject;
    const savingThrows = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [],
      }),
      "savingThrowOutcome",
    );
    const slept = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          savingThrowOutcomeFill(savingThrows, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).state;
    const fighterTurn = requireResolved(
      endTurn({ state: slept, actorId: wizardId }),
    ).state;
    const damageSubject: BattleSubject = {
      tag: "actionSpell",
      actorId: fighterId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        fighterId,
        spellSlotInvocationRef("magic_missile", 1, "repeatedDamageAllocation"),
      ),
      mode: { tag: "cast" },
    };
    const targetAllocation = requireHole(
      resolveBattleSubject({
        state: fighterTurn,
        subject: damageSubject,
        fills: [],
      }),
      "spellTargetAllocation",
    );
    const damage = requireHole(
      resolveBattleSubject({
        state: fighterTurn,
        subject: damageSubject,
        fills: [
          spellTargetAllocationFill(
            targetAllocation,
            [{ targetId: goblinId, count: 3 }],
            fighterId,
          ),
        ],
      }),
      "rolledDice",
    );

    const damaged = requireResolved(
      resolveBattleSubject({
        state: fighterTurn,
        subject: damageSubject,
        fills: [
          spellTargetAllocationFill(
            targetAllocation,
            [{ targetId: goblinId, count: 3 }],
            fighterId,
          ),
          damageRollFillWithGroups(damage, [[1, 1, 1]]),
        ],
      }),
    ).state;

    expect(
      withDerivedConditions(damaged.combatants.get(goblinId)),
    ).toMatchObject({
      conditions: expect.objectContaining({ directIncapacitated: false }),
      activeEffects: [],
    });
  });

  test("Sleep damage cleanup ignores no-damage events and is idempotent", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-sleep-damage-cleanup-idempotent"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("sleep")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        characterSeed({
          combatantId: goblinId,
          displayName: "Target",
          initiative: 10,
          currentHp: 20,
          maxHp: 20,
        }),
      ],
    });
    const state = session.state;
    const subject = findAct(session, magicSubject("sleep")).subject;
    const savingThrows = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [],
      }),
      "savingThrowOutcome",
    );
    const sleeping = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          savingThrowOutcomeFill(savingThrows, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).state;
    const sleepingTarget = sleeping.combatants.get(goblinId)!;

    const noDamage = applyBattleHitPointDamage({
      saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
      state: sleeping,
      target: sleepingTarget,
      damageAmount: 0,
      damageTypes: ["slashing"],
      deathFailuresAtZeroHp: 1,
      damageSourceId: fighterId,
    });
    expect(
      withDerivedConditions(noDamage.combatants.get(goblinId)),
    ).toMatchObject({
      conditions: expect.objectContaining({ directIncapacitated: true }),
      activeEffects: [
        expect.objectContaining({
          kind: "condition",
          conditions: ["incapacitated"],
          end: expect.objectContaining({
            kind: "shake",
            followUpSave: expect.anything(),
          }),
        }),
      ],
    });

    const damaged = applyBattleHitPointDamage({
      saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
      state: sleeping,
      target: sleepingTarget,
      damageAmount: 1,
      damageTypes: ["slashing"],
      deathFailuresAtZeroHp: 1,
      damageSourceId: fighterId,
    });
    const damagedAgain = applyBattleHitPointDamage({
      saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
      state: damaged,
      target: damaged.combatants.get(goblinId)!,
      damageAmount: 1,
      damageTypes: ["slashing"],
      deathFailuresAtZeroHp: 1,
      damageSourceId: fighterId,
    });

    expect(
      withDerivedConditions(damagedAgain.combatants.get(goblinId)),
    ).toMatchObject({
      hp: Hp(18),
      conditions: expect.objectContaining({ directIncapacitated: false }),
      activeEffects: [],
    });
  });

  test("Sleep damage cleanup preserves unrelated Incapacitated and Unconscious sources", () => {
    const incapacitatedSession = startBattleSessionRight({
      battleId: battleId("battle-sleep-damage-cleanup-preserves-incapacitated"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("sleep")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        characterSeed({
          combatantId: goblinId,
          displayName: "Target",
          initiative: 10,
          currentHp: 20,
          maxHp: 20,
          conditions: ["incapacitated"],
        }),
      ],
    });
    const incapacitatedState = incapacitatedSession.state;
    const incapacitatedSubject = findAct(
      incapacitatedSession,
      magicSubject("sleep"),
    ).subject;
    const incapacitatedSavingThrows = requireHole(
      resolveBattleSubject({
        state: incapacitatedState,
        subject: incapacitatedSubject,
        fills: [],
      }),
      "savingThrowOutcome",
    );
    const sleptIncapacitated = requireResolved(
      resolveBattleSubject({
        state: incapacitatedState,
        subject: incapacitatedSubject,
        fills: [
          savingThrowOutcomeFill(incapacitatedSavingThrows, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).state;
    const incapacitatedTarget = sleptIncapacitated.combatants.get(goblinId)!;
    const afterIncapacitatedDamage = applyBattleHitPointDamage({
      saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
      state: sleptIncapacitated,
      target: incapacitatedTarget,
      damageAmount: 1,
      damageTypes: ["slashing"],
      deathFailuresAtZeroHp: 1,
      damageSourceId: fighterId,
    });

    expect(
      withDerivedConditions(afterIncapacitatedDamage.combatants.get(goblinId)),
    ).toMatchObject({
      conditions: expect.objectContaining({ directIncapacitated: true }),
      activeEffects: [],
    });

    const unconsciousSession = startBattleSessionRight({
      battleId: battleId("battle-sleep-damage-cleanup-preserves-unconscious"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("sleep")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        characterSeed({
          combatantId: goblinId,
          displayName: "Target",
          initiative: 10,
          currentHp: 20,
          maxHp: 20,
          conditions: ["unconscious"],
        }),
      ],
    });
    const unconsciousState = unconsciousSession.state;
    const unconsciousSubject = findAct(
      unconsciousSession,
      magicSubject("sleep"),
    ).subject;
    const unconsciousSavingThrows = requireHole(
      resolveBattleSubject({
        state: unconsciousState,
        subject: unconsciousSubject,
        fills: [],
      }),
      "savingThrowOutcome",
    );
    const sleptUnconscious = requireResolved(
      resolveBattleSubject({
        state: unconsciousState,
        subject: unconsciousSubject,
        fills: [
          savingThrowOutcomeFill(unconsciousSavingThrows, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).state;
    const goblinTurn = requireResolved(
      endTurn({ state: sleptUnconscious, actorId: wizardId }),
    ).state;
    const repeatSave = requireHole(
      endTurn({ state: goblinTurn, actorId: goblinId }),
      "savingThrowOutcome",
    );
    const repeated = requireResolved(
      endTurn({
        state: goblinTurn,
        actorId: goblinId,
        fills: [
          savingThrowOutcomeFill(repeatSave, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).state;
    const unconsciousTarget = repeated.combatants.get(goblinId)!;
    const afterUnconsciousDamage = applyBattleHitPointDamage({
      saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
      state: repeated,
      target: unconsciousTarget,
      damageAmount: 1,
      damageTypes: ["slashing"],
      deathFailuresAtZeroHp: 1,
      damageSourceId: fighterId,
    });

    expect(
      withDerivedConditions(afterUnconsciousDamage.combatants.get(goblinId)),
    ).toMatchObject({
      conditions: expect.objectContaining({ unconscious: true }),
      activeEffects: [],
    });
  });

  test("Sleep shake-awake spends an action and requires an adjacent target fact", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-sleep-shake-awake"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("sleep")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        characterSeed({
          combatantId: fighterId,
          displayName: "Helper",
          initiative: 15,
        }),
        characterSeed({
          combatantId: goblinId,
          displayName: "Target",
          initiative: 10,
        }),
      ],
    });
    const state = session.state;
    const sleepSubject = findAct(session, magicSubject("sleep")).subject;
    const savingThrows = requireHole(
      resolveBattleSubject({
        state,
        subject: sleepSubject,
        fills: [],
      }),
      "savingThrowOutcome",
    );
    const slept = requireResolved(
      resolveBattleSubject({
        state,
        subject: sleepSubject,
        fills: [
          savingThrowOutcomeFill(savingThrows, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).state;
    const fighterTurn = requireResolved(
      endTurn({ state: slept, actorId: wizardId }),
    ).state;
    const subject: Extract<
      BattleSubject,
      {
        readonly tag: "action";
        readonly action: "shakeAwakeFromStagedCondition";
      }
    > = {
      tag: "action",
      actorId: fighterId,
      action: "shakeAwakeFromStagedCondition",
    };
    const act = findAct(fighterTurn, subject);
    const target = findHole(act.initialHoles, "targetChoice");
    const replayTarget = requireHole(
      resolveBattleSubject({ state: fighterTurn, subject, fills: [] }),
      "targetChoice",
    );
    expect(replayTarget).toEqual(target);

    expect(
      resolveBattleSubject({
        state: fighterTurn,
        subject,
        fills: [targetFill(target, goblinId, [])],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "Hit-point-budget condition shake-awake target must be within 5 feet of the actor by table-supplied fact.",
    });

    const shaken = requireResolved(
      resolveBattleSubject({
        state: fighterTurn,
        subject,
        fills: [
          targetFill(target, goblinId, [
            {
              kind: "stagedConditionShakeAwakeActorWithin5Feet",
              actorId: fighterId,
              targetId: goblinId,
            },
          ]),
        ],
      }),
    ).state;

    expect(shaken.currentTurnResources.actionResources).toHaveLength(0);
    expect(
      withDerivedConditions(shaken.combatants.get(goblinId)),
    ).toMatchObject({
      conditions: expect.objectContaining({ directIncapacitated: false }),
      activeEffects: [],
    });
  });

  test("Sleep shake-awake preserves unrelated Incapacitated and Unconscious sources", () => {
    const shakenIncapacitated = shakeAwakeGoblinFromSleep(
      battleAfterFailedSleepInitialSave({
        battle: "battle-sleep-shake-awake-preserves-incapacitated",
        targetConditions: ["incapacitated"],
      }),
    );

    expect(
      withDerivedConditions(shakenIncapacitated.combatants.get(goblinId)),
    ).toMatchObject({
      conditions: expect.objectContaining({ directIncapacitated: true }),
      activeEffects: [],
    });

    const shakenUnconscious = shakeAwakeGoblinFromSleep(
      battleAfterGoblinFailedSleepRepeatSave({
        battle: "battle-sleep-shake-awake-preserves-unconscious",
        helperInitiative: 5,
        targetConditions: ["unconscious"],
      }),
    );

    expect(
      withDerivedConditions(shakenUnconscious.combatants.get(goblinId)),
    ).toMatchObject({
      conditions: expect.objectContaining({ unconscious: true }),
      activeEffects: [],
    });
  });

  test("Sleep shake-awake rejects a discovered action after the helper spends it", () => {
    const state = battleAfterFailedSleepInitialSave({
      battle: "battle-sleep-shake-awake-stale-action",
    });
    const subject = sleepShakeAwakeSubject();
    const target = findHole(
      findAct(state, subject).initialHoles,
      "targetChoice",
    );
    const dashed = requireResolved(
      resolveBattleSubject({
        state,
        subject: {
          tag: "action",
          actorId: fighterId,
          action: "dash",
          speedKind: "walk",
        },
        fills: [],
      }),
    ).state;

    expect(
      resolveBattleSubject({
        state: dashed,
        subject,
        fills: [sleepShakeAwakeTargetFill(target)],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message: "Hit-point-budget condition shake-awake is no longer available.",
    });
  });

  test("Sleep shake-awake cannot be repeated after the target is awake", () => {
    const fighterTurn = battleAfterFailedSleepInitialSave({
      battle: "battle-sleep-shake-awake-repeat",
    });
    const subject = sleepShakeAwakeSubject();
    const target = findAct(fighterTurn, subject).initialHoles[0]!;
    const fill = sleepShakeAwakeTargetFill(target);

    const shaken = requireResolved(
      resolveBattleSubject({
        state: fighterTurn,
        subject,
        fills: [fill],
      }),
    ).state;

    expect(discoverBattleActCandidates(shaken)).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ subject })]),
    );
    expect(
      resolveBattleSubject({
        state: shaken,
        subject,
        fills: [fill],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "Hit-point-budget condition shake-awake target must be within 5 feet of the actor by table-supplied fact.",
    });
  });

  test("Sleep repeat success preserves unrelated Incapacitated sources", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-sleep-repeat-preserve-incapacitated"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("sleep")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        characterSeed({
          combatantId: goblinId,
          displayName: "Target",
          initiative: 10,
          conditions: ["incapacitated"],
        }),
      ],
    });
    const state = session.state;
    const subject = findAct(session, magicSubject("sleep")).subject;
    const savingThrows = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [],
      }),
      "savingThrowOutcome",
    );
    const slept = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          savingThrowOutcomeFill(savingThrows, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).state;
    const goblinTurn = requireResolved(
      endTurn({ state: slept, actorId: wizardId }),
    ).state;
    const repeatSave = requireHole(
      endTurn({ state: goblinTurn, actorId: goblinId }),
      "savingThrowOutcome",
    );

    const repeated = requireResolved(
      endTurn({
        state: goblinTurn,
        actorId: goblinId,
        fills: [
          savingThrowOutcomeFill(repeatSave, [
            { targetId: goblinId, succeeded: true, withoutRoll: true as const },
          ]),
        ],
      }),
    );

    expect(
      withDerivedConditions(repeated.state.combatants.get(goblinId)),
    ).toMatchObject({
      conditions: expect.objectContaining({ directIncapacitated: true }),
      activeEffects: [],
    });
  });

  test("Sleep repeat success removes direct Sleep Incapacitated while preserving stronger conditions", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-sleep-repeat-preserve-paralyzed"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("sleep")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        characterSeed({
          combatantId: goblinId,
          displayName: "Target",
          initiative: 10,
          conditions: ["paralyzed"],
        }),
      ],
    });
    const state = session.state;
    const subject = findAct(session, magicSubject("sleep")).subject;
    const savingThrows = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [],
      }),
      "savingThrowOutcome",
    );
    const slept = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          savingThrowOutcomeFill(savingThrows, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).state;
    const goblinTurn = requireResolved(
      endTurn({ state: slept, actorId: wizardId }),
    ).state;
    const repeatSave = requireHole(
      endTurn({ state: goblinTurn, actorId: goblinId }),
      "savingThrowOutcome",
    );

    const repeated = requireResolved(
      endTurn({
        state: goblinTurn,
        actorId: goblinId,
        fills: [
          savingThrowOutcomeFill(repeatSave, [
            { targetId: goblinId, succeeded: true, withoutRoll: true as const },
          ]),
        ],
      }),
    );

    const target = repeated.state.combatants.get(goblinId)!;
    expect(withDerivedConditions(target)).toMatchObject({
      conditions: expect.objectContaining({
        paralyzed: true,
        directIncapacitated: false,
      }),
      activeEffects: [],
    });
    expect(
      removeCondition(target.standaloneConditions, "paralyzed"),
    ).toMatchObject({
      directIncapacitated: false,
      paralyzed: false,
    });
  });

  test("Sleep rejects rolled outcomes for automatic-success targets", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-sleep-auto-success"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("sleep")],
            spellSlots: [{ spellLevel: 1, count: 2 }],
          }),
        }),
        skeletonCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    const subject = findAct(session, magicSubject("sleep")).subject;

    const savingThrows = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "savingThrowOutcome",
    );

    expect(savingThrows).toMatchObject({
      targetAutomaticSuccesses: [skeletonId],
    });

    // Its refusal of a roll names the answer that is taken: to leave it out.
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          savingThrowOutcomeFill(savingThrows, [
            { targetId: skeletonId, succeeded: true, naturalD20: 15 },
          ]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: expect.stringMatching(
        /leave it out of the outcomes instead\.$/u,
      ),
    });

    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          {
            kind: "savingThrowOutcome",
            holeId: savingThrows.holeId,
            value: {
              area: {
                originAnchorId: wizardId,
                affectedTargetIds: [skeletonId],
              },
              outcomes: [
                {
                  targetId: skeletonId,
                  succeeded: true,
                  withoutRoll: true as const,
                },
              ],
            },
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "hit-point-budget condition targets that do not sleep or have Exhaustion Immunity automatically succeed and must not receive a rolled Saving Throw outcome.",
    });
  });

  test("Sleep non-sleeper facts automatically succeed without a save outcome", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-sleep-non-sleeper-auto-success"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("sleep")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        characterSeed({
          combatantId: goblinId,
          displayName: "Target",
          initiative: 10,
        }),
      ],
    });
    const state = session.state;
    const subject = findAct(session, magicSubject("sleep")).subject;

    const savingThrows = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "savingThrowOutcome",
    );

    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          {
            kind: "savingThrowOutcome",
            holeId: savingThrows.holeId,
            value: {
              area: {
                originAnchorId: wizardId,
                affectedTargetIds: [goblinId],
                stagedConditionAutomaticSuccessFacts: [
                  { kind: "doesNotSleep", targetId: goblinId },
                ],
              },
              outcomes: [
                {
                  targetId: goblinId,
                  succeeded: true,
                  withoutRoll: true as const,
                },
              ],
            },
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "hit-point-budget condition targets that do not sleep or have Exhaustion Immunity automatically succeed and must not receive a rolled Saving Throw outcome.",
    });

    const resolved = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          {
            kind: "savingThrowOutcome",
            holeId: savingThrows.holeId,
            value: {
              area: {
                originAnchorId: wizardId,
                affectedTargetIds: [goblinId],
                stagedConditionAutomaticSuccessFacts: [
                  { kind: "doesNotSleep", targetId: goblinId },
                ],
              },
              outcomes: [],
            },
          },
        ],
      }),
    );

    const target = resolved.state.combatants.get(goblinId)!;
    expect(
      combatantConditions(BATTLE_WITHOUT_AURAS, target).directIncapacitated,
    ).toBe(false);
    expect(target.activeEffects).toEqual([]);
    expect(
      resolved.state.currentTurnResources.actionResources.some(
        (resource) => resource.source === "turn",
      ),
    ).toBe(false);
    expect(
      resolved.state.currentTurnResources.spellSlotUsesThisTurn.some(
        (use) => use.kind === "committed",
      ),
    ).toBe(true);
  });

  test("Sleep rejects incomplete or contradictory Sphere outcome evidence", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-sleep-non-sleeper-validation"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("sleep")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        characterSeed({
          combatantId: goblinId,
          displayName: "Target",
          initiative: 10,
        }),
      ],
    });
    const state = session.state;
    const subject = findAct(session, magicSubject("sleep")).subject;

    const savingThrows = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "savingThrowOutcome",
    );

    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          {
            kind: "savingThrowOutcome",
            holeId: savingThrows.holeId,
            value: {
              area: {
                originAnchorId: wizardId,
                affectedTargetIds: [goblinId],
                stagedConditionAutomaticSuccessFacts: [
                  { kind: "doesNotSleep", targetId: fighterId },
                ],
              },
              outcomes: [
                {
                  targetId: goblinId,
                  succeeded: true,
                  withoutRoll: true as const,
                },
              ],
            },
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "hit-point-budget condition non-sleeper facts must match selected Sphere targets.",
    });

    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          {
            kind: "savingThrowOutcome",
            holeId: savingThrows.holeId,
            value: {
              area: {
                originAnchorId: wizardId,
                affectedTargetIds: [goblinId],
                stagedConditionAutomaticSuccessFacts: [
                  { kind: "doesNotSleep", targetId: goblinId },
                  { kind: "doesNotSleep", targetId: goblinId },
                ],
              },
              outcomes: [],
            },
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "hit-point-budget condition non-sleeper facts must not duplicate targets.",
    });
    const outcome = {
      targetId: goblinId,
      succeeded: false,
      withoutRoll: true as const,
    };
    for (const [outcomes, message] of [
      [
        [],
        "hit-point-budget condition Saving Throw outcomes must cover every selected target except those that do not sleep or have Exhaustion Immunity.",
      ],
      [
        [outcome, outcome],
        "hit-point-budget condition Saving Throw outcomes must not duplicate targets.",
      ],
    ] as const) {
      expect(
        resolveBattleSubject({
          state,
          subject,
          fills: [
            {
              kind: "savingThrowOutcome",
              holeId: savingThrows.holeId,
              value: {
                area: {
                  originAnchorId: wizardId,
                  affectedTargetIds: [goblinId],
                },
                outcomes,
              },
            },
          ],
        }),
      ).toMatchObject({ tag: "invalid", message });
    }
  });

  test("Sleep shake-awake can take the action Action Surge gives", () => {
    const state = battleAfterFailedSleepInitialSave({
      battle: "battle-sleep-shake-awake-action-surge",
    });
    const surged: BattleState = {
      ...state,
      currentTurnResources: {
        ...state.currentTurnResources,
        actionResources: [
          {
            kind: "action",
            source: "unit",
            sourceOwnerId: fighterId,
            sourceProcedureRef:
              battleProcedureExecutionRefForTest("action-surge"),
            restriction: { kind: "exclude", actions: ["magic"] },
          },
        ],
      },
    };
    const shaken = shakeAwakeGoblinFromSleep(surged);

    expect(shaken.combatants.get(goblinId)?.activeEffects).toEqual([]);
    expect(shaken.currentTurnResources.actionResources).toEqual([]);
  });

  test("a creature that was dead at the end of its next turn repeats the save once it takes a turn", () => {
    const session = revivifyBattle({
      preparedSpells: [spellRecord("sleep"), spellRecord(revivifyUnitId)],
      spellSlots: [
        { spellLevel: 1, count: 1 },
        { spellLevel: 3, count: 1 },
      ],
    });
    const { subject } = spellAct({ session, spellId: "sleep" });
    const failed = [
      { targetId: spellTargetId, succeeded: false, withoutRoll: true as const },
    ];
    const slept = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject,
        fills: [
          {
            kind: "savingThrowOutcome",
            holeId: requireHole(
              resolveBattleSubject({
                state: session.state,
                subject,
                fills: [],
              }),
              "savingThrowOutcome",
            ).holeId,
            value: {
              area: {
                originAnchorId: spellCasterId,
                affectedTargetIds: [spellTargetId],
              },
              outcomes: failed,
            },
          },
        ],
      }),
    ).state;
    // Something other than damage kills it, which wouldn't wake it.
    const dead = withKilledCreature(withState(session, slept), spellTargetId);
    const nextRound = [spellCasterId, revivifyAllyId].reduce(
      (state, actorId) => requireResolved(endTurn({ state, actorId })).state,
      dead.state,
    );
    const revived = castRevivify(withState(session, nextRound), spellTargetId);
    const targetsTurn = requireResolved(
      endTurn({ state: revived.state, actorId: spellCasterId }),
    ).state;
    const asked = requireHole(
      endTurn({ state: targetsTurn, actorId: spellTargetId }),
      "savingThrowOutcome",
    );

    expect(asked).toMatchObject({
      ability: "wis",
      stagedConditionRepeatSave: { targetId: spellTargetId },
    });
    const asleep = requireResolved(
      endTurn({
        state: targetsTurn,
        actorId: spellTargetId,
        fills: [savingThrowOutcomeFill(asked, failed)],
      }),
    ).state;
    expect(
      withDerivedConditions(asleep.combatants.get(spellTargetId)),
    ).toMatchObject({
      conditions: expect.objectContaining({ unconscious: true }),
    });
  });

  test("Sleep cannot be readied through direct reducer input", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-sleep-ready-rejected"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("sleep")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    const castSubject = findAct(session, magicSubject("sleep")).subject;
    if (castSubject.tag !== "actionSpell") {
      throw new Error("Expected Sleep action spell subject.");
    }
    expect(
      resolveBattleSubject({
        state,
        subject: {
          ...castSubject,
          mode: { tag: "ready", trigger: "spellCast" },
        },
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "unsupportedSubject",
      message: "This spell procedure cannot be readied by this runtime lane.",
    });
    expect(state.readiedSpells.has(wizardId)).toBe(false);
  });
});
