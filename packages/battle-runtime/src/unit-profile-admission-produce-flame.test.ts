import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.HELD_LIGHT_EMITTER_LIFECYCLE
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SRDINV87A produce_flame
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-held-light-emitter
import {
  battleActSpellPresentation,
  battleSubjectPresentation,
} from "./battle-act-composition.ts";
import { describe, expect, test } from "vitest";
import { Result, Schema } from "effect";
import { BattleHoleSchema } from "./index.ts";
import {
  produceFlameUnitId,
  shieldUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
  interruptDecisionFill,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  maybeSpellAct,
  spellAct,
  spellObjectTargetFill,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  battleObjectId,
  canSpendAction,
  cantripSpellInvocationRef,
  classLevel,
  combatantId,
  damageAmount,
  elapsedTimeTicks,
  endTurn,
  Hp,
  movementFeet,
  resolveBattleInterrupt,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";
import type {
  BattleRuntimeSession,
  BattleState,
} from "./unit-profile-admission.test-support.ts";
import {
  assertBattleSnapshotCodecRoundTripForTest,
  battleFrontierInterruptDecisionForState,
  battleProcedureExecutionRefForSpellHoleForTest,
} from "./battle-runtime.test-support.ts";
import { characterSpellProcedureExecution } from "./character-execution-admission.ts";

describe("SRDINV32A deterministic Produce Flame held-light admission", () => {
  test("produce_flame is admitted as a Bonus Action cantrip held light", () => {
    const spell = spellRecord(produceFlameUnitId);
    const state = spellBattle({ cantrips: [spell] });
    const act = bonusSpellAct({ session: state, spellId: produceFlameUnitId });

    expect(act).toEqual(
      expect.objectContaining({
        subject: {
          procedureRef: expect.any(String),
          tag: "bonusActionSpell",
          actorId: spellCasterId,
          mode: { tag: "cast" },
        },
        initialHoles: [],
      }),
    );

    const resolved = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [],
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Produce Flame to resolve.");
    }
    expect(
      resolved.state.combatants.get(spellCasterId)?.activeEffects,
    ).toContainEqual(
      expect.objectContaining({
        kind: "heldLight",
        sourceProcedureRef: act.subject.procedureRef,
        brightRadiusFeet: 20,
        dimAdditionalFeet: 20,
      }),
    );
    expect(resolved.snapshot.lightEmitters).toEqual([
      {
        kind: "spellLightEmitter",
        sourceProcedureRef: act.subject.procedureRef,
        sourceCombatantId: spellCasterId,
        attachment: { kind: "combatant", combatantId: spellCasterId },
        emission: {
          kind: "brightAndDim",
          brightRadiusFeet: movementFeet(20),
          dimAdditionalFeet: movementFeet(20),
        },
        opaqueCoverInteraction: { kind: "doesNotBlockEmission" },
        expiresAt: {
          kind: "duration",
          durationTicks: elapsedTimeTicks(100),
        },
      },
    ]);
    expect(resolved.snapshot.storedLightEmitters).toEqual([]);
    assertBattleSnapshotCodecRoundTripForTest(resolved.snapshot);
    expect(resolved.state.currentTurnResources.currentHasBonusAction).toBe(
      false,
    );
    expect(
      resolved.state.currentTurnResources.spellSlotUsesThisTurn.some(
        (use) => use.kind === "committed",
      ),
    ).toBe(false);
  });
  test("produce_flame held light admission does not depend on operation order", () => {
    const spell = spellRecord(produceFlameUnitId);
    if (spell.mechanics.family !== "ongoing_effect") {
      throw new Error("Expected Produce Flame ongoing effect mechanics.");
    }
    const [firstOperation, secondOperation] = spell.mechanics.operations;
    if (secondOperation === undefined) {
      throw new Error("Expected Produce Flame light and hurl operations.");
    }
    const state = spellBattle({
      cantrips: [
        {
          ...spell,
          mechanics: {
            ...spell.mechanics,
            operations: [secondOperation, firstOperation],
          },
        },
      ],
    });
    const act = bonusSpellAct({ session: state, spellId: produceFlameUnitId });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject(
      expect.objectContaining({
        tag: "bonusActionSpell",
        invocation: cantripSpellInvocationRef(produceFlameUnitId, "heldLight"),
      }),
    );
  });
  test("produce_flame recast replaces the caster's prior held flame", () => {
    const spell = spellRecord(produceFlameUnitId);
    const state = spellBattle({ cantrips: [spell] });
    const initialCaster = state.state.combatants.get(spellCasterId);
    if (initialCaster === undefined) {
      throw new Error("Expected Produce Flame caster.");
    }
    const act = bonusSpellAct({
      session: state,
      spellId: produceFlameUnitId,
    });
    const firstCast = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [],
    });
    if (firstCast.tag !== "resolved") {
      throw new Error("Expected initial Produce Flame cast to resolve.");
    }
    const firstCaster = firstCast.state.combatants.get(spellCasterId);
    const firstHeldLight = firstCaster?.activeEffects.find(
      (effect) => effect.kind === "heldLight",
    );
    if (firstCaster === undefined || firstHeldLight === undefined) {
      throw new Error("Expected initial Produce Flame held-light effect.");
    }
    const targetTurn = endTurn({
      state: firstCast.state,
      actorId: spellCasterId,
    });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected Produce Flame caster turn to end.");
    }
    const nextCasterTurn = endTurn({
      state: targetTurn.state,
      actorId: spellTargetId,
    });
    if (nextCasterTurn.tag !== "resolved") {
      throw new Error("Expected Produce Flame caster's next turn to begin.");
    }
    const recastAct = bonusSpellAct({
      session: battleRuntimeSessionForTest({
        ...state,
        state: nextCasterTurn.state,
      }),
      spellId: produceFlameUnitId,
    });
    const recast = resolveBattleSubject({
      state: nextCasterTurn.state,
      subject: recastAct.subject,
      fills: [],
    });
    if (recast.tag !== "resolved") {
      throw new Error("Expected Produce Flame recast to resolve.");
    }
    const recastCaster = recast.state.combatants.get(spellCasterId);
    if (recastCaster === undefined) {
      throw new Error("Expected Produce Flame caster after recast.");
    }
    const heldLightEffects = recastCaster.activeEffects.filter(
      (effect) => effect.kind === "heldLight",
    );
    expect(heldLightEffects).toHaveLength(1);
    expect(heldLightEffects[0]).toEqual(
      expect.objectContaining({
        sourceCombatantId: spellCasterId,
        expiresAt: expect.objectContaining({
          kind: "duration",
          durationTicks: elapsedTimeTicks(100),
        }),
      }),
    );
    expect(heldLightEffects[0]?.effectRef).not.toBe(firstHeldLight.effectRef);
    expect(Number(recastCaster.nextEffectOrdinal)).toBe(
      Number(initialCaster.nextEffectOrdinal) + 2,
    );
    expect(recast.snapshot.lightEmitters).toHaveLength(1);
    expect(recast.snapshot.lightEmitters[0]).toEqual(
      expect.objectContaining({
        kind: "spellLightEmitter",
        sourceProcedureRef: recastAct.subject.procedureRef,
        sourceCombatantId: spellCasterId,
        attachment: { kind: "combatant", combatantId: spellCasterId },
        emission: {
          kind: "brightAndDim",
          brightRadiusFeet: movementFeet(20),
          dimAdditionalFeet: movementFeet(20),
        },
        opaqueCoverInteraction: { kind: "doesNotBlockEmission" },
        expiresAt: {
          kind: "duration",
          durationTicks: elapsedTimeTicks(100),
        },
      }),
    );
  });
  test("produce_flame held light expires on its timed duration", () => {
    const spell = spellRecord(produceFlameUnitId);
    const state = spellBattle({
      cantrips: [spell],
      extraTargetIds: [combatantId("unit-profile-produce-flame-round-end")],
    });
    const act = bonusSpellAct({ session: state, spellId: produceFlameUnitId });
    const resolved = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [],
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Produce Flame to resolve.");
    }
    const caster = resolved.state.combatants.get(spellCasterId);
    if (caster === undefined) {
      throw new Error("Expected Produce Flame caster.");
    }
    const expiringCaster = {
      ...caster,
      activeEffects: caster.activeEffects.map((effect) =>
        effect.kind === "heldLight"
          ? {
              ...effect,
              expiresAt: {
                kind: "duration" as const,
                durationTicks: elapsedTimeTicks(1),
              },
            }
          : effect,
      ),
    };
    const oneRoundRemaining = {
      ...resolved.state,
      combatants: new Map(resolved.state.combatants).set(
        spellCasterId,
        expiringCaster,
      ),
    };

    const targetTurn = resolveBattleSubject({
      state: oneRoundRemaining,
      subject: {
        tag: "runtimeCommand",
        actorId: spellCasterId,
        command: "endTurn",
      },
      fills: [],
    });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected Produce Flame caster end turn to resolve.");
    }
    const secondTargetId = combatantId("unit-profile-produce-flame-round-end");
    const nextRound = resolveBattleSubject({
      state: targetTurn.state,
      subject: {
        tag: "runtimeCommand",
        actorId: spellTargetId,
        command: "endTurn",
      },
      fills: [],
    });
    if (nextRound.tag !== "resolved") {
      throw new Error("Expected Produce Flame target end turn to resolve.");
    }
    const expired = resolveBattleSubject({
      state: nextRound.state,
      subject: {
        tag: "runtimeCommand",
        actorId: secondTargetId,
        command: "endTurn",
      },
      fills: [],
    });

    expect(expired).toMatchObject({ tag: "resolved" });
    if (expired.tag !== "resolved") {
      throw new Error("Expected Produce Flame duration tick to resolve.");
    }
    expect(
      expired.state.combatants
        .get(spellCasterId)
        ?.activeEffects.some((effect) => effect.kind === "heldLight"),
    ).toBe(false);
    expect(expired.snapshot.lightEmitters).toEqual([]);
  });
  test("produce_flame hurl is admitted only while the caster holds the flame", () => {
    const spell = spellRecord(produceFlameUnitId);
    const unlitState = spellBattle({ cantrips: [spell] });

    expect(
      maybeSpellAct({ session: unlitState, spellId: produceFlameUnitId }),
    ).toBeUndefined();

    const lit = resolveBattleSubject({
      state: unlitState.state,
      subject: bonusSpellAct({
        session: unlitState,
        spellId: produceFlameUnitId,
      }).subject,
      fills: [],
    });
    expect(lit).toMatchObject({ tag: "resolved" });
    if (lit.tag !== "resolved") {
      throw new Error("Expected Produce Flame held light to resolve.");
    }

    const litSession = battleSessionWithState(unlitState, lit.state);
    const hurl = spellAct({
      session: litSession,
      spellId: produceFlameUnitId,
    });

    expect({
      ...hurl.subject,
      invocation: battleActSpellPresentation(hurl)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      procedureRef: hurl.subject.procedureRef,
      mode: { tag: "cast" },
    });
    const litCaster = lit.state.combatants.get(spellCasterId);
    if (litCaster === undefined) {
      throw new Error("Expected Produce Flame caster after lighting.");
    }
    const withoutHeldLight: BattleState = {
      ...lit.state,
      combatants: new Map(lit.state.combatants).set(spellCasterId, {
        ...litCaster,
        activeEffects: litCaster.activeEffects.filter(
          (effect) => effect.kind !== "heldLight",
        ),
      }),
    };
    expect(
      resolveBattleSubject({
        state: withoutHeldLight,
        subject: hurl.subject,
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message: "Action-time spell act requires its active caster spell effect.",
    });
    const attackRoll = requireResultHole(
      resolveBattleSubject({
        state: lit.state,
        subject: hurl.subject,
        fills: [
          spellTargetFill(
            requireHole(hurl.initialHoles, "targetChoice"),
            produceFlameUnitId,
            spellCasterId,
            spellTargetId,
          ),
        ],
      }),
      "attackRoll",
    );
    const caster = lit.state.combatants.get(spellCasterId);
    if (caster?.origin.kind !== "character") {
      throw new Error("Expected a Character spell caster.");
    }
    expect(
      characterSpellProcedureExecution(
        caster.origin.execution,
        battleProcedureExecutionRefForSpellHoleForTest(attackRoll),
      ),
    ).toEqual(
      expect.objectContaining({
        procedure: "heldLightHurl",
        targeting: { kind: "singleCreatureOrObject" },
        damage: {
          expr: { dice: 1, dieSize: 8 },
          damageType: "fire",
        },
        rangeFeet: 60,
        attackKind: "ranged_spell_attack",
      }),
    );
    expect(hurl.initialHoles).toEqual([
      expect.objectContaining({
        kind: "targetChoice",
        choices: [spellCasterId, spellTargetId],
      }),
      expect.objectContaining({
        kind: "objectTargetChoice",
        label: "Spell object target",
      }),
    ]);
  });
  test("produce_flame hurl hole codec requires its stored effect execution ref", () => {
    const spell = spellRecord(produceFlameUnitId);
    const state = spellBattle({ cantrips: [spell] });
    const lit = resolveBattleSubject({
      state: state.state,
      subject: bonusSpellAct({ session: state, spellId: produceFlameUnitId })
        .subject,
      fills: [],
    });
    if (lit.tag !== "resolved") {
      throw new Error("Expected Produce Flame held light to resolve.");
    }
    const hurl = spellAct({
      session: battleSessionWithState(state, lit.state),
      spellId: produceFlameUnitId,
    });
    const targetFill = spellTargetFill(
      requireHole(hurl.initialHoles, "targetChoice"),
      produceFlameUnitId,
      spellCasterId,
      spellTargetId,
    );
    const attackHole = requireResultHole(
      resolveBattleSubject({
        state: lit.state,
        subject: hurl.subject,
        fills: [targetFill],
      }),
      "attackRoll",
    );
    const encoded = Schema.encodeUnknownSync(BattleHoleSchema)(attackHole);
    if (typeof encoded !== "object" || encoded === null) {
      throw new Error("Expected encoded battle hole object.");
    }
    expect(encoded).not.toHaveProperty("spell");
    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(BattleHoleSchema)({
          ...encoded,
          spell: { procedure: "heldLightHurl" },
        }),
      ),
    ).toBe(true);
  });
  test("produce_flame hurl resolves ranged spell attack Fire damage and retains the held flame", () => {
    const spell = spellRecord(produceFlameUnitId);
    const state = spellBattle({
      cantrips: [spell],
      casterClassLevels: [{ className: "druid", level: classLevel(5) }],
      targetHp: 20,
      targetMaxHp: 20,
    });
    const lit = resolveBattleSubject({
      state: state.state,
      subject: bonusSpellAct({ session: state, spellId: produceFlameUnitId })
        .subject,
      fills: [],
    });
    if (lit.tag !== "resolved") {
      throw new Error("Expected Produce Flame held light to resolve.");
    }
    const hurl = spellAct({
      session: battleSessionWithState(state, lit.state),
      spellId: produceFlameUnitId,
    });
    const target = requireHole(hurl.initialHoles, "targetChoice");
    const attack = requireResultHole(
      resolveBattleSubject({
        state: lit.state,
        subject: hurl.subject,
        fills: [
          spellTargetFill(
            target,
            produceFlameUnitId,
            spellCasterId,
            spellTargetId,
          ),
        ],
      }),
      "attackRoll",
    );
    const damage = requireResultHole(
      resolveBattleSubject({
        state: lit.state,
        subject: hurl.subject,
        fills: [
          spellTargetFill(
            target,
            produceFlameUnitId,
            spellCasterId,
            spellTargetId,
          ),
          attackRollFill(attack, { total: 18, naturalD20: 12 }),
        ],
      }),
      "rolledDice",
    );
    expect(damage).toMatchObject({
      label: "Spell damage (2d8-fire)",
    });

    const resolved = resolveBattleSubject({
      state: lit.state,
      subject: hurl.subject,
      fills: [
        spellTargetFill(
          target,
          produceFlameUnitId,
          spellCasterId,
          spellTargetId,
        ),
        attackRollFill(attack, { total: 18, naturalD20: 12 }),
        damageRollFillWithGroups(damage, [[4, 5]]),
      ],
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Produce Flame hurl to resolve.");
    }
    expect(resolved.state.combatants.get(spellTargetId)?.hp).toStrictEqual(
      Hp(11),
    );
    expect(
      resolved.state.combatants
        .get(spellCasterId)
        ?.activeEffects.some((effect) => effect.kind === "heldLight"),
    ).toBe(true);
    expect(resolved.snapshot.lightEmitters).toEqual(lit.snapshot.lightEmitters);
    expect(
      battleSubjectPresentation(
        battleSessionWithState(state, resolved.state),
        hurl.subject,
      ),
    ).toEqual(battleActSpellPresentation(hurl));
    expect(canSpendAction(resolved.state.currentTurnResources, "magic")).toBe(
      false,
    );
    expect(
      resolved.state.currentTurnResources.spellSlotUsesThisTurn.some(
        (use) => use.kind === "committed",
      ),
    ).toBe(false);
    const targetTurn = endTurn({
      state: resolved.state,
      actorId: spellCasterId,
    });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected caster turn to end after hurl.");
    }
    const nextTurn = endTurn({
      state: targetTurn.state,
      actorId: spellTargetId,
    });
    if (nextTurn.tag !== "resolved") {
      throw new Error("Expected target turn to end after hurl.");
    }
    expect(
      maybeSpellAct({
        session: battleSessionWithState(state, nextTurn.state),
        spellId: produceFlameUnitId,
      }),
    ).toBeDefined();
  });
  test("produce_flame hurl hit reaction window retains the held light", () => {
    const spell = spellRecord(produceFlameUnitId);
    const state = spellBattle({
      cantrips: [spell],
      targetPreparedSpells: [spellRecord(shieldUnitId)],
      targetHp: 20,
      targetMaxHp: 20,
    });
    const lit = resolveBattleSubject({
      state: state.state,
      subject: bonusSpellAct({ session: state, spellId: produceFlameUnitId })
        .subject,
      fills: [],
    });
    if (lit.tag !== "resolved") {
      throw new Error("Expected Produce Flame held light to resolve.");
    }
    const hurl = spellAct({
      session: battleSessionWithState(state, lit.state),
      spellId: produceFlameUnitId,
    });
    const target = requireHole(hurl.initialHoles, "targetChoice");
    const targetFill = spellTargetFill(
      target,
      produceFlameUnitId,
      spellCasterId,
      spellTargetId,
    );
    const attack = requireResultHole(
      resolveBattleSubject({
        state: lit.state,
        subject: hurl.subject,
        fills: [targetFill],
      }),
      "attackRoll",
    );

    const awaitingReaction = resolveBattleSubject({
      state: lit.state,
      subject: hurl.subject,
      fills: [
        targetFill,
        attackRollFill(attack, { total: 18, naturalD20: 12 }),
      ],
    });

    expect(awaitingReaction).toMatchObject({
      tag: "needsHoles",
    });
    if (awaitingReaction.tag !== "needsHoles") {
      throw new Error("Expected Produce Flame hurl to open attack-hit window.");
    }
    expect(awaitingReaction.snapshot.lightEmitters).toEqual(
      lit.snapshot.lightEmitters,
    );
    expect(
      awaitingReaction.state.combatants
        .get(spellCasterId)
        ?.activeEffects.some((effect) => effect.kind === "heldLight"),
    ).toBe(true);

    const afterDecline = resolveBattleInterrupt({
      state: awaitingReaction.state,
      fill: interruptDecisionFill(
        battleFrontierInterruptDecisionForState(awaitingReaction.state)!
          .decisionHole,
        { kind: "decline", responderId: spellTargetId },
      ),
    });
    if (afterDecline.tag === "invalid") {
      throw new Error(afterDecline.message);
    }

    expect(afterDecline).toMatchObject({
      tag: "needsHoles",
      frontier: { kind: "holes", holes: [{ kind: "rolledDice" }] },
      snapshot: { lightEmitters: lit.snapshot.lightEmitters },
    });
  });
  test("produce_flame hurl object miss spends the Magic action without object damage", () => {
    const spell = spellRecord(produceFlameUnitId);
    const state = spellBattle({ cantrips: [spell] });
    const lit = resolveBattleSubject({
      state: state.state,
      subject: bonusSpellAct({ session: state, spellId: produceFlameUnitId })
        .subject,
      fills: [],
    });
    if (lit.tag !== "resolved") {
      throw new Error("Expected Produce Flame held light to resolve.");
    }
    const hurl = spellAct({
      session: battleSessionWithState(state, lit.state),
      spellId: produceFlameUnitId,
    });
    const objectTarget = requireHole(hurl.initialHoles, "objectTargetChoice");
    const objectFill = spellObjectTargetFill({
      hole: objectTarget,
      spellId: produceFlameUnitId,
      casterId: spellCasterId,
      distanceFeet: movementFeet(30),
      enemies: [
        {
          enemyId: spellTargetId,
          distanceFeet: movementFeet(30),
          enemyCanSeeAttacker: true,
        },
      ],
    });
    const attack = requireResultHole(
      resolveBattleSubject({
        state: lit.state,
        subject: hurl.subject,
        fills: [objectFill],
      }),
      "attackRoll",
    );

    const resolved = resolveBattleSubject({
      state: lit.state,
      subject: hurl.subject,
      fills: [objectFill, attackRollFill(attack, { total: 12, naturalD20: 7 })],
    });

    expect(resolved).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          { combatantId: spellCasterId },
          { combatantId: spellTargetId },
        ],
        turn: { actionResources: [] },
        lightEmitters: lit.snapshot.lightEmitters,
      },
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Produce Flame object miss to resolve.");
    }
    expect(resolved.objectDamages).toBeUndefined();
  });
  test("produce_flame hurl applies object hit point disposition on a hit", () => {
    const spell = spellRecord(produceFlameUnitId);
    const state = spellBattle({
      cantrips: [spell],
      casterClassLevels: [{ className: "druid", level: classLevel(5) }],
    });
    const lit = resolveBattleSubject({
      state: state.state,
      subject: bonusSpellAct({ session: state, spellId: produceFlameUnitId })
        .subject,
      fills: [],
    });
    if (lit.tag !== "resolved") {
      throw new Error("Expected Produce Flame held light to resolve.");
    }
    const hurl = spellAct({
      session: battleSessionWithState(state, lit.state),
      spellId: produceFlameUnitId,
    });
    const objectTarget = requireHole(hurl.initialHoles, "objectTargetChoice");
    const objectId = battleObjectId("produce-flame-target");
    const objectFill = spellObjectTargetFill({
      hole: objectTarget,
      objectId,
      spellId: produceFlameUnitId,
      casterId: spellCasterId,
      distanceFeet: movementFeet(30),
      enemies: [
        {
          enemyId: spellTargetId,
          distanceFeet: movementFeet(30),
          enemyCanSeeAttacker: true,
        },
      ],
      damageDisposition: { kind: "hitPoints", hitPoints: Hp(5) },
    });
    const attack = requireResultHole(
      resolveBattleSubject({
        state: lit.state,
        subject: hurl.subject,
        fills: [objectFill],
      }),
      "attackRoll",
    );
    const damage = requireResultHole(
      resolveBattleSubject({
        state: lit.state,
        subject: hurl.subject,
        fills: [
          objectFill,
          attackRollFill(attack, { total: 18, naturalD20: 12 }),
        ],
      }),
      "rolledDice",
    );
    expect(damage).toMatchObject({
      label: "Spell damage (2d8-fire)",
    });

    const resolved = resolveBattleSubject({
      state: lit.state,
      subject: hurl.subject,
      fills: [
        objectFill,
        attackRollFill(attack, { total: 18, naturalD20: 12 }),
        damageRollFillWithGroups(damage, [[4, 5]]),
      ],
    });

    expect(resolved).toMatchObject({
      tag: "resolved",
      objectDamages: [
        {
          kind: "hitPoints",
          objectId,
          components: [{ damageType: "fire", rolledDamage: damageAmount(9) }],
          rolledDamage: damageAmount(9),
          damageAfterImmunities: damageAmount(9),
          effectiveDamage: damageAmount(9),
          priorHitPoints: Hp(5),
          nextHitPoints: Hp(0),
          destroyed: true,
        },
      ],
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Produce Flame object hit to resolve.");
    }
    expect(
      resolved.state.combatants
        .get(spellCasterId)
        ?.activeEffects.some((effect) => effect.kind === "heldLight"),
    ).toBe(true);
    expect(resolved.snapshot.lightEmitters).toEqual(lit.snapshot.lightEmitters);
  });
});

function battleSessionWithState(
  session: BattleRuntimeSession,
  state: BattleState,
): BattleRuntimeSession {
  return battleRuntimeSessionForTest({ ...session, state });
}
