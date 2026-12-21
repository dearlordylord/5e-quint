import { describe, expect, test } from "vitest";
import { Result, Schema } from "effect";
import {
  classLevel,
  damageAmount,
  difficultyClass,
  Hp,
} from "@dnd/shared/types";
import { armorClass } from "@dnd/shared-algebras/armor-class-algebra";
import {
  actionSurgeResource,
  attackInitialTargetHole,
  attackTargetFill,
  attackRollFill,
  attackRollHoleAfterTarget,
  battleId,
  battleProcedureExecutionRefForTest,
  characterBattleFeatureInitForTest,
  characterSeed,
  combatantId,
  damageRollFill,
  damageRollFillWithGroups,
  discoverBattleActCandidates,
  endTurn,
  fighterAttackSubject,
  fighterId,
  fighterVsGoblinBattle,
  goblinAttackSubject,
  goblinId,
  goblinTurnBattle,
  longswordWeaponMasterySelections,
  rageResource,
  recklessAttackFeature,
  requireCharacterUnitProcedureRefForTest,
  requireHole,
  requireNeedsHoles,
  requireOrdinaryFrontier,
  requireResolved,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  spellRecord,
  startBattleSessionRight,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  testLongswordAttack,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import {
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
} from "./battle-runtime-transaction.ts";
import { battleObjectId } from "./identity.ts";
import type { BattleFill } from "./battle-state-execution.ts";
import {
  BattleFillSchema,
  BattleHoleSchema,
  BattleObjectDamageOutcomeSchema,
} from "./index.ts";
import { attackActionOptionsForActor } from "./battle-reducer/attack-damage-apply.ts";
import { attackTargetHole } from "./battle-reducer/hole-helpers.ts";
import {
  objectDamageComponentsFromMap,
  objectDamageOutcomeFromComponents,
} from "./battle-reducer/object-damage.ts";
import {
  spellAct,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";

const objectAttackRayCasterId = combatantId("object-attack-ray-caster");

function fighterTurnAfterRayOfEnfeeblementSuccess() {
  const rayOfEnfeeblement = spellRecord("ray_of_enfeeblement");
  const session = startBattleSessionRight({
    battleId: battleId("battle-object-attack-ray-of-enfeeblement"),
    combatants: [
      characterSeed({
        combatantId: objectAttackRayCasterId,
        displayName: "Ray caster",
        initiative: 30,
        attack: null,
        classLevels: [{ className: "wizard", level: 3 }],
        spellcasting: wizardSpellcasting({
          preparedSpells: [rayOfEnfeeblement],
          spellSlots: [{ spellLevel: 2, count: 1 }],
        }),
      }),
      characterSeed({ combatantId: fighterId, initiative: 20 }),
    ],
  });
  const act = spellAct({
    session,
    spellId: "ray_of_enfeeblement",
    slotLevel: 2,
  });
  const targetHole = act.initialHoles.find(
    (hole) => hole.kind === "spellTargetList",
  );
  if (targetHole === undefined) {
    throw new Error("Expected Ray of Enfeeblement target selection.");
  }
  const targetFill = spellTargetListFill(
    targetHole,
    objectAttackRayCasterId,
    "ray_of_enfeeblement",
    [fighterId],
  );
  const needsSave = resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [targetFill],
  });
  const save = requireHole(needsSave, "savingThrowOutcome");
  const cast = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        targetFill,
        savingThrowOutcomeFill(save, [
          { targetId: fighterId, succeeded: true, withoutRoll: true as const },
        ]),
      ],
    }),
  );
  const fighterTurn = requireResolved(
    endTurn({ state: cast.state, actorId: objectAttackRayCasterId }),
  );
  const oneShot = fighterTurn.state.combatants
    .get(fighterId)
    ?.activeEffects.find((effect) => effect.kind === "nextAttackRollBySelf");
  if (oneShot === undefined) {
    throw new Error("Expected Ray of Enfeeblement one-shot Disadvantage.");
  }
  return { state: fighterTurn.state, oneShot };
}

describe("battle runtime: ordinary object attacks", () => {
  test("damage-map adaptation preserves only actual components and reports emptiness", () => {
    expect(objectDamageComponentsFromMap(new Map([["slashing", 7]]))).toEqual({
      tag: "components",
      components: [{ damageType: "slashing", amount: 7 }],
    });
    expect(objectDamageComponentsFromMap(new Map())).toEqual({
      tag: "emptyDamageByType",
    });
  });

  test("discovers a supported Attack action when the roster has no creature target", () => {
    const base = fighterVsGoblinBattle();
    const state = {
      ...base,
      combatants: new Map([[fighterId, base.combatants.get(fighterId)!]]),
    };

    const attack = discoverBattleActCandidates(state).find(
      (candidate) =>
        candidate.subject.tag === "action" &&
        candidate.subject.action === "attack" &&
        candidate.initialHoles.some(
          (hole) =>
            hole.kind === "targetChoice" &&
            hole.attack?.acceptsObjectTarget === true,
        ),
    );

    expect(attack).toBeDefined();
  });

  test("plain attack target holes do not advertise object support to adjacent procedures", () => {
    const state = fighterVsGoblinBattle();
    const weapon = attackActionOptionsForActor(state, fighterId).find(
      (attack) => attack.kind === "weapon",
    );
    if (weapon === undefined) throw new Error("Expected weapon attack option.");

    expect(
      attackTargetHole(state, fighterId, weapon).attack?.acceptsObjectTarget,
    ).toBeUndefined();
  });

  test("does not advertise object support when a character attack has an unsupported mastery rider", () => {
    const state = fighterVsGoblinBattle({
      weaponMasteries: longswordWeaponMasterySelections(),
    });
    const subject = fighterAttackSubject(state, "Longsword");
    const targetHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    );

    expect(targetHole.attack?.acceptsObjectTarget).toBeUndefined();
  });

  test("weapon attacks use table object facts, preserve roll-before-damage ordering, and emit HP outcomes", () => {
    const state = fighterVsGoblinBattle();
    const subject = fighterAttackSubject(state, "Longsword");
    const targetHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    );
    expect(targetHole.attack?.acceptsObjectTarget).toBe(true);

    const objectId = battleObjectId("synthetic_beacon");
    const targetFill = {
      kind: "objectTargetChoice",
      holeId: targetHole.holeId,
      value: objectId,
      spatialFacts: [
        {
          kind: "attackObjectTarget",
          actorId: fighterId,
          objectId,
          range: { kind: "meleeReach" },
          attackerCanSeeObject: true,
          cover: "none",
          armorClass: armorClass(15),
          damageDisposition: { kind: "hitPoints", hitPoints: Hp(30) },
        },
      ],
    } as const satisfies BattleFill;
    const rollHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [targetFill] }),
      "attackRoll",
    );
    const hitFill = attackRollFill(rollHole, {
      total: 18,
      naturalD20: 13,
    });
    const damageHole = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [targetFill, hitFill],
      }),
      "rolledDice",
    );
    const result = resolveBattleSubject({
      state,
      subject,
      fills: [targetFill, hitFill, damageRollFill(damageHole, 4)],
    });

    expect(result).toMatchObject({
      tag: "resolved",
      objectDamages: [
        {
          kind: "hitPoints",
          objectId,
          components: [{ damageType: "slashing", rolledDamage: 7 }],
          rolledDamage: 7,
          damageAfterImmunities: 7,
          effectiveDamage: 7,
          priorHitPoints: 30,
          nextHitPoints: 23,
          destroyed: false,
        },
      ],
      snapshot: { turn: { actionResources: [] } },
    });
  });

  test("rejects contradictory object target, roll, and damage protocol facts", () => {
    const state = fighterVsGoblinBattle();
    const subject = fighterAttackSubject(state, "Longsword");
    const targetHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    );
    const objectId = battleObjectId("synthetic_protocol_target");
    const baseFact = {
      kind: "attackObjectTarget" as const,
      actorId: fighterId,
      objectId,
      range: { kind: "meleeReach" as const },
      attackerCanSeeObject: true,
      cover: "none" as const,
      armorClass: armorClass(15),
      damageDisposition: { kind: "hitPoints" as const, hitPoints: Hp(30) },
    };
    const targetFill = {
      kind: "objectTargetChoice",
      holeId: targetHole.holeId,
      value: objectId,
      spatialFacts: [baseFact],
    } as const satisfies BattleFill;

    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [{ ...targetFill, spatialFacts: [] }],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: expect.stringContaining(
        "exactly one object attack table fact is required",
      ),
    });

    const contradictoryFact = {
      ...baseFact,
      actorId: goblinId,
      objectId: battleObjectId("synthetic_other_target"),
      range: {
        kind: "rangedRange" as const,
        band: "normal" as const,
        enemyWithin5FeetCanSeeAttacker: false,
      },
      cover: "total" as const,
    };
    const contradictoryTarget = resolveBattleSubject({
      state,
      subject,
      fills: [{ ...targetFill, spatialFacts: [contradictoryFact] }],
    });
    expect(contradictoryTarget).toMatchObject({
      tag: "invalid",
      message: expect.stringContaining(
        "the table fact actor does not match the attacker",
      ),
    });
    expect(contradictoryTarget).toMatchObject({
      message: expect.stringContaining(
        "the table fact object does not match the selected object",
      ),
    });
    expect(contradictoryTarget).toMatchObject({
      message: expect.stringContaining("Total Cover prevents direct targeting"),
    });
    expect(contradictoryTarget).toMatchObject({
      message: expect.stringContaining(
        "the table range fact does not satisfy the selected attack",
      ),
    });

    const rollHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [targetFill] }),
      "attackRoll",
    );
    const hitFill = attackRollFill(rollHole, {
      total: 18,
      naturalD20: 13,
    });
    const damageHole = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [targetFill, hitFill],
      }),
      "rolledDice",
    );
    const damageFill = damageRollFill(damageHole, 4);
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [targetFill, damageFill],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: "Attack roll must be filled before attack damage.",
    });

    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          targetFill,
          attackRollFill(rollHole, {
            total: 18,
            naturalD20: 13,
            activatedOngoingFeatureProcedureRef:
              battleProcedureExecutionRefForTest("forged-object-roll-feature"),
          }),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Attack-roll ongoing feature activation is not available for this attack roll.",
    });

    const disadvantagedState = fighterTurnAfterRayOfEnfeeblementSuccess().state;
    const disadvantagedSubject = fighterAttackSubject(
      disadvantagedState,
      "Longsword",
    );
    const disadvantagedTargetHole = requireHole(
      resolveBattleSubject({
        state: disadvantagedState,
        subject: disadvantagedSubject,
        fills: [],
      }),
      "targetChoice",
    );
    const disadvantagedTargetFill = {
      ...targetFill,
      holeId: disadvantagedTargetHole.holeId,
    };
    const disadvantagedRollHole = requireHole(
      resolveBattleSubject({
        state: disadvantagedState,
        subject: disadvantagedSubject,
        fills: [disadvantagedTargetFill],
      }),
      "attackRoll",
    );
    expect(
      resolveBattleSubject({
        state: disadvantagedState,
        subject: disadvantagedSubject,
        fills: [
          disadvantagedTargetFill,
          attackRollFill(disadvantagedRollHole, {
            total: 18,
            naturalD20: 13,
          }),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "Attack roll mode does not match the current object attack rule.",
    });

    const missFill = attackRollFill(rollHole, {
      total: 8,
      naturalD20: 3,
    });
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [targetFill, missFill, damageFill],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: "Attack damage can only be filled after a hit.",
    });
  });

  test("a staged object attack preserves its admitted one-shot roll mode until damage is supplied", () => {
    const { state, oneShot: stagedEffect } =
      fighterTurnAfterRayOfEnfeeblementSuccess();
    const subject = fighterAttackSubject(state, "Longsword");
    const targetHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    );
    const objectId = battleObjectId("synthetic_staged_target");
    const targetFill = {
      kind: "objectTargetChoice",
      holeId: targetHole.holeId,
      value: objectId,
      spatialFacts: [
        {
          kind: "attackObjectTarget",
          actorId: fighterId,
          objectId,
          range: { kind: "meleeReach" },
          attackerCanSeeObject: true,
          cover: "none",
          armorClass: armorClass(15),
          damageDisposition: { kind: "hitPoints", hitPoints: Hp(30) },
        },
      ],
    } as const satisfies BattleFill;
    const rollHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [targetFill] }),
      "attackRoll",
    );
    expect(rollHole.rollMode).toBe("disadvantage");
    const rollFill = attackRollFill(rollHole, {
      total: 18,
      naturalD20: 13,
      rollMode: "disadvantage",
    });
    const damageStage = requireNeedsHoles(
      resolveBattleSubject({ state, subject, fills: [targetFill, rollFill] }),
    );
    expect(
      damageStage.state.combatants
        .get(fighterId)
        ?.activeEffects.some(
          (effect) => effect.effectRef === stagedEffect.effectRef,
        ),
    ).toBe(false);
    const damageHole = requireHole(damageStage, "rolledDice");
    const completed = requireResolved(
      resolveBattleSubject({
        state: damageStage.state,
        subject: requireOrdinaryFrontier(damageStage).replaySubject,
        fills: [targetFill, rollFill, damageRollFill(damageHole, 4)],
      }),
    );

    expect(
      completed.state.combatants
        .get(fighterId)
        ?.activeEffects.some(
          (effect) => effect.effectRef === stagedEffect.effectRef,
        ),
    ).toBe(false);
  });

  test.each([true, false])(
    "the first weapon attack against an object spends the Reckless Attack opportunity (activate: %s)",
    (activate) => {
      const session = startBattleSessionRight({
        battleId: battleId("battle-reckless-object-attack"),
        combatants: [
          characterSeed({
            initiative: 20,
            classLevels: [
              { className: "barbarian", level: 2 },
              { className: "fighter", level: 2 },
            ],
            unitFeatures: [recklessAttackFeature()],
            resources: [actionSurgeResource()],
          }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      });
      const { state } = session;
      const subject = fighterAttackSubject(state, "Longsword");
      const targetHole = attackInitialTargetHole(state, subject);
      const objectId = battleObjectId("synthetic_reckless_target");
      const targetFill = {
        kind: "objectTargetChoice",
        holeId: targetHole.holeId,
        value: objectId,
        spatialFacts: [
          {
            kind: "attackObjectTarget",
            actorId: fighterId,
            objectId,
            range: { kind: "meleeReach" },
            attackerCanSeeObject: true,
            cover: "none",
            armorClass: armorClass(15),
            damageDisposition: { kind: "hitPoints", hitPoints: Hp(30) },
          },
        ],
      } as const satisfies BattleFill;
      const roll = requireHole(
        resolveBattleSubject({ state, subject, fills: [targetFill] }),
        "attackRoll",
      );
      const reckless = requireCharacterUnitProcedureRefForTest(
        session,
        fighterId,
        "barbarian_reckless_attack",
      );
      if (!("attack" in roll)) {
        throw new Error("Expected an ordinary weapon attack roll hole.");
      }
      expect(roll.ongoingFeatureActivations).toEqual([
        { procedureRef: reckless, rollMode: "advantage" },
      ]);
      const withReckless = attackRollFill(roll, {
        total: 18,
        naturalD20: 13,
        rollMode: "advantage",
        activatedOngoingFeatureProcedureRef: reckless,
      });
      const rollFill = activate
        ? withReckless
        : attackRollFill(roll, { total: 18, naturalD20: 13 });
      const pending = requireNeedsHoles(
        resolveBattleSubject({ state, subject, fills: [targetFill, rollFill] }),
      );
      const occurrence = (battle: typeof state) =>
        battle.combatants
          .get(fighterId)
          ?.activeOngoingFeatureOccurrences.get(reckless);
      expect(pending.state.currentTurnResources.attackRollMadeThisTurn).toBe(
        true,
      );
      if (activate) {
        expect(occurrence(pending.state)).toMatchObject({
          kind: "turnBoundary",
        });
      } else {
        expect(occurrence(pending.state)).toBeUndefined();
      }
      const damage = damageRollFill(requireHole(pending, "rolledDice"), 4);
      const staged = settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject,
          fills: [targetFill, rollFill],
        },
      });
      if (staged.tag !== "needsHoles")
        throw new Error("Expected the pending object damage transaction.");
      const retained = Result.getOrThrow(
        retainBattleRuntimeContinuation(
          staged.resolution.session,
          staged.transaction,
        ),
      );
      const savedSession = retained.sessions[retained.currentSession];
      if (savedSession === undefined || retained.pending === null)
        throw new Error("Expected the pending object attack archive.");
      expect(savedSession.state.subjectResolutionPhase).toEqual({
        kind: "subjectSelection",
      });
      const acceptedPhase = pending.state.subjectResolutionPhase;
      if (
        acceptedPhase.kind !== "subjectContinuation" ||
        acceptedPhase.acceptedOrdinaryObjectAttackRoll === undefined
      )
        throw new Error("Expected the admitted object attack roll phase.");
      const forgedPhase = {
        ...acceptedPhase,
        acceptedOrdinaryObjectAttackRoll: {
          ...acceptedPhase.acceptedOrdinaryObjectAttackRoll,
          effectiveRoll: attackRollFill(roll, { total: 25, naturalD20: 20 })
            .value,
        },
      };
      const forgedCurrentSession = retained.sessions.length;
      const forgedArchive = {
        ...retained,
        currentSession: forgedCurrentSession,
        pending: { ...retained.pending, currentSession: forgedCurrentSession },
        sessions: [
          ...retained.sessions,
          {
            ...savedSession,
            state: {
              ...savedSession.state,
              subjectResolutionPhase: forgedPhase,
            },
          },
        ],
      };
      const forgedRestore = restoreBattleRuntimeContinuation(
        structuredClone(forgedArchive),
      );
      if (!Result.isFailure(forgedRestore))
        throw new Error("Expected the forged object attack archive to fail.");
      expect(forgedRestore.failure).toBe(
        "Saved pending Battle transaction differs from its replayed predecessor.",
      );
      const reopened = Result.getOrThrow(
        restoreBattleRuntimeContinuation(structuredClone(retained)),
      );
      const resumed = settleBattleRuntimeTransaction({
        session: reopened.session,
        transaction: reopened.transaction,
        operation: { kind: "ordinarySubject", subject, fills: [damage] },
      });
      expect(resumed).toMatchObject({
        tag: "settled",
        resolution: {
          objectDamages: [
            expect.objectContaining({ objectId, nextHitPoints: Hp(23) }),
          ],
        },
      });
      expect(
        resolveBattleSubject({
          state: pending.state,
          subject: requireOrdinaryFrontier(pending).replaySubject,
          fills: [
            targetFill,
            { ...rollFill, value: { ...rollFill.value, total: 19 } },
            damage,
          ],
        }),
      ).toMatchObject({
        tag: "invalid",
        reason: "invalidFill",
        message:
          "The accepted object attack target and roll cannot change while it resumes.",
      });
      const completed = requireResolved(
        resolveBattleSubject({
          state: pending.state,
          subject: requireOrdinaryFrontier(pending).replaySubject,
          fills: [targetFill, rollFill, damage],
        }),
      );
      expect(completed.objectDamages).toEqual([
        expect.objectContaining({ objectId, nextHitPoints: Hp(23) }),
      ]);
      expect(occurrence(completed.state)).toBe(occurrence(pending.state));
      const completedFromClone = requireResolved(
        resolveBattleSubject({
          state: structuredClone(pending.state),
          subject: requireOrdinaryFrontier(pending).replaySubject,
          fills: [targetFill, rollFill, damage],
        }),
      );
      expect(completedFromClone.objectDamages).toEqual(completed.objectDamages);
      expect(completedFromClone.state.currentTurnResources).toEqual(
        completed.state.currentTurnResources,
      );
      expect(occurrence(completedFromClone.state)).toEqual(
        occurrence(completed.state),
      );

      const surged = requireResolved(
        resolveBattleSubject({
          state: completed.state,
          subject: {
            tag: "unitFeature",
            actorId: fighterId,
            procedureRef: requireCharacterUnitProcedureRefForTest(
              session,
              fighterId,
              "fighter_action_surge",
            ),
          },
          fills: [],
        }),
      );
      const nextTarget = {
        ...targetFill,
        spatialFacts: targetFill.spatialFacts.map((fact) => ({
          ...fact,
          damageDisposition: { kind: "hitPoints" as const, hitPoints: Hp(23) },
        })),
      };
      const nextAttack = requireHole(
        resolveBattleSubject({
          state: surged.state,
          subject,
          fills: [nextTarget],
        }),
        "attackRoll",
      );
      if (!("attack" in nextAttack)) {
        throw new Error("Expected an ordinary weapon attack roll hole.");
      }
      expect(nextAttack.ongoingFeatureActivations).toBeUndefined();
      if (activate) expect(nextAttack.rollMode).toBe("advantage");
      expect(
        settleBattleRuntimeTransaction({
          session: battleRuntimeSessionWithState(session, surged.state),
          transaction: null,
          operation: {
            kind: "ordinarySubject",
            subject,
            fills: [nextTarget, withReckless, damage],
          },
        }),
      ).toMatchObject({
        tag: "invalid",
        resolution: { reason: "invalidFill" },
      });
      const goblinTurn = requireResolved(
        endTurn({ state: surged.state, actorId: fighterId }),
      ).state;
      const scimitar = goblinAttackSubject(goblinTurn, "Scimitar");
      const incoming = attackRollHoleAfterTarget(
        goblinTurn,
        attackInitialTargetHole(goblinTurn, scimitar),
        scimitar,
        fighterId,
      );
      if (incoming.kind !== "attackRoll") {
        throw new Error("Expected the incoming attack roll hole.");
      }
      expect(incoming.rollMode === "advantage").toBe(activate);
    },
  );

  test.each([true, false])(
    "an object attack shares the first Frenzy hit with a later creature attack (object hit: %s)",
    (objectHit) => {
      const frenzy = unitLibrary.requireUnit("barbarian_frenzy");
      const session = startBattleSessionRight({
        battleId: battleId("battle-frenzy-first-object-hit"),
        combatants: [
          characterSeed({
            initiative: 20,
            classLevels: [
              { className: "barbarian", level: 3 },
              { className: "fighter", level: 2 },
            ],
            unitFeatures: [
              recklessAttackFeature(),
              characterBattleFeatureInitForTest(frenzy, [
                { className: "barbarian", level: classLevel(3) },
              ]),
            ],
            characterUnitRefs: [supportedBattleUnitRef(frenzy)],
            resources: [rageResource(), actionSurgeResource()],
          }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      });
      const activate = (state: typeof session.state, id: string) =>
        requireResolved(
          resolveBattleSubject({
            state,
            subject: {
              tag: "unitFeature",
              actorId: fighterId,
              procedureRef: requireCharacterUnitProcedureRefForTest(
                session,
                fighterId,
                id,
              ),
            },
            fills: [],
          }),
        ).state;
      const raging = activate(session.state, "barbarian_rage");
      const subject = fighterAttackSubject(raging, "Longsword");
      const targetHole = attackInitialTargetHole(raging, subject);
      const objectId = battleObjectId("synthetic_frenzy_target");
      const target = {
        kind: "objectTargetChoice",
        holeId: targetHole.holeId,
        value: objectId,
        spatialFacts: [
          {
            kind: "attackObjectTarget",
            actorId: fighterId,
            objectId,
            range: { kind: "meleeReach" },
            attackerCanSeeObject: true,
            cover: "none",
            armorClass: armorClass(15),
            damageDisposition: { kind: "hitPoints", hitPoints: Hp(30) },
          },
        ],
      } as const satisfies BattleFill;
      const roll = requireHole(
        resolveBattleSubject({ state: raging, subject, fills: [target] }),
        "attackRoll",
      );
      const reckless = requireCharacterUnitProcedureRefForTest(
        session,
        fighterId,
        "barbarian_reckless_attack",
      );
      const rollFill = attackRollFill(roll, {
        total: objectHit ? 18 : 6,
        naturalD20: objectHit ? 13 : 1,
        rollMode: "advantage",
        activatedOngoingFeatureProcedureRef: reckless,
      });
      const attack = resolveBattleSubject({
        state: raging,
        subject,
        fills: [target, rollFill],
      });
      const frenzyUse = {
        attackerId: fighterId,
        procedureRef: requireCharacterUnitProcedureRefForTest(
          session,
          fighterId,
          frenzy.id,
        ),
      };
      let afterObject;
      if (objectHit) {
        const pending = requireNeedsHoles(attack);
        expect(
          pending.state.currentTurnResources.attackDamageRidersUsedThisTurn,
        ).toEqual([]);
        const damage = requireHole(pending, "rolledDice");
        expect(damage).toMatchObject({
          attackDamageRiders: [
            expect.objectContaining({
              ...frenzyUse,
              damage: { dice: 2, dieSize: 6, damageType: "slashing" },
            }),
          ],
        });
        afterObject = requireResolved(
          resolveBattleSubject({
            state: pending.state,
            subject: requireOrdinaryFrontier(pending).replaySubject,
            fills: [
              target,
              rollFill,
              damageRollFillWithGroups(damage, [[4], [1, 2]]),
            ],
          }),
        );
        expect(afterObject.objectDamages).toEqual([
          expect.objectContaining({ objectId, nextHitPoints: Hp(18) }),
        ]);
      } else {
        afterObject = requireResolved(attack);
        expect(afterObject.objectDamages).toBeUndefined();
      }
      expect(
        afterObject.state.currentTurnResources.attackDamageRidersUsedThisTurn,
      ).toEqual(objectHit ? [frenzyUse] : []);

      const surged = activate(afterObject.state, "fighter_action_surge");
      const creatureTarget = attackInitialTargetHole(surged, subject);
      const creatureRoll = attackRollHoleAfterTarget(
        surged,
        creatureTarget,
        subject,
      );
      const creatureDamage = requireHole(
        resolveBattleSubject({
          state: surged,
          subject,
          fills: [
            attackTargetFill(creatureTarget, fighterId, goblinId),
            attackRollFill(creatureRoll, {
              total: 18,
              naturalD20: 13,
              rollMode: "advantage",
            }),
          ],
        }),
        "rolledDice",
      );
      expect(
        "attackDamageRiders" in creatureDamage
          ? (creatureDamage.attackDamageRiders ?? [])
          : [],
      ).toEqual(objectHit ? [] : [expect.objectContaining(frenzyUse)]);
    },
  );

  // A flat-damage weapon (like the SRD Blowgun's "1 Piercing") rolls no dice
  // of its own, but a rider still rolls its dice on top, on an object too.
  test("Frenzy rolls its dice on a flat-damage weapon's object hit", () => {
    const frenzy = unitLibrary.requireUnit("barbarian_frenzy");
    const longsword = testLongswordAttack();
    const session = startBattleSessionRight({
      battleId: battleId("battle-frenzy-flat-object-hit"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "barbarian", level: 3 }],
          unitFeatures: [
            recklessAttackFeature(),
            characterBattleFeatureInitForTest(frenzy, [
              { className: "barbarian", level: classLevel(3) },
            ]),
          ],
          characterUnitRefs: [supportedBattleUnitRef(frenzy)],
          resources: [rageResource()],
          attack: {
            ...longsword,
            weapon: {
              ...longsword.weapon,
              damage: { kind: "flat", amount: 1, damageType: "slashing" },
            },
          },
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const raging = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: {
          tag: "unitFeature",
          actorId: fighterId,
          procedureRef: requireCharacterUnitProcedureRefForTest(
            session,
            fighterId,
            "barbarian_rage",
          ),
        },
        fills: [],
      }),
    ).state;
    const subject = fighterAttackSubject(raging, "Longsword");
    const targetHole = attackInitialTargetHole(raging, subject);
    const objectId = battleObjectId("synthetic_frenzy_flat_target");
    const target = {
      kind: "objectTargetChoice",
      holeId: targetHole.holeId,
      value: objectId,
      spatialFacts: [
        {
          kind: "attackObjectTarget",
          actorId: fighterId,
          objectId,
          range: { kind: "meleeReach" },
          attackerCanSeeObject: true,
          cover: "none",
          armorClass: armorClass(15),
          damageDisposition: { kind: "hitPoints", hitPoints: Hp(30) },
        },
      ],
    } as const satisfies BattleFill;
    const roll = requireHole(
      resolveBattleSubject({ state: raging, subject, fills: [target] }),
      "attackRoll",
    );
    const rollFill = attackRollFill(roll, {
      total: 18,
      naturalD20: 13,
      rollMode: "advantage",
      activatedOngoingFeatureProcedureRef:
        requireCharacterUnitProcedureRefForTest(
          session,
          fighterId,
          "barbarian_reckless_attack",
        ),
    });
    const pending = requireNeedsHoles(
      resolveBattleSubject({
        state: raging,
        subject,
        fills: [target, rollFill],
      }),
    );
    const damage = requireHole(pending, "rolledDice");
    expect(damage).toMatchObject({
      attackDamageRiders: [
        expect.objectContaining({
          damage: { dice: 2, dieSize: 6, damageType: "slashing" },
        }),
      ],
    });
    const resolved = requireResolved(
      resolveBattleSubject({
        state: pending.state,
        subject: requireOrdinaryFrontier(pending).replaySubject,
        fills: [target, rollFill, damageRollFillWithGroups(damage, [[1, 2]])],
      }),
    );
    // 1 flat + the damage modifier (5 with Rage) + Frenzy's 3.
    expect(resolved.objectDamages).toEqual([
      expect.objectContaining({ objectId, nextHitPoints: Hp(21) }),
    ]);
  });

  test("object target holes and fills round-trip through strict public codecs", () => {
    const state = fighterVsGoblinBattle();
    const subject = fighterAttackSubject(state, "Longsword");
    const targetHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    );
    const encodedHole = Schema.encodeSync(BattleHoleSchema)(targetHole);
    expect(Schema.decodeUnknownSync(BattleHoleSchema)(encodedHole)).toEqual(
      targetHole,
    );
    expect(targetHole.attack).toMatchObject({
      targetConstraint: { kind: "meleeReach" },
      acceptsObjectTarget: true,
    });

    const objectId = battleObjectId("synthetic_codec_target");
    const fill = {
      kind: "objectTargetChoice",
      holeId: targetHole.holeId,
      value: objectId,
      spatialFacts: [
        {
          kind: "attackObjectTarget",
          actorId: fighterId,
          objectId,
          range: { kind: "meleeReach" },
          attackerCanSeeObject: true,
          cover: "half",
          armorClass: armorClass(15),
          damageDisposition: { kind: "hitPoints", hitPoints: Hp(30) },
        },
      ],
    } as const satisfies BattleFill;
    const encodedFill = Schema.encodeSync(BattleFillSchema)(fill);
    expect(Schema.decodeUnknownSync(BattleFillSchema)(encodedFill)).toEqual(
      fill,
    );

    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(BattleHoleSchema)({
          ...targetHole,
          attack: { ...targetHole.attack, acceptsObjectTarget: false },
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(BattleHoleSchema)({
          ...targetHole,
          attack: { ...targetHole.attack, targetConstraint: "meleeReach" },
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(BattleFillSchema)({
          ...fill,
          spatialFacts: [{ ...fill.spatialFacts[0], kind: "attackObject" }],
        }),
      ),
    ).toBe(true);
  });

  test("total cover rejects direct object targeting before spending the action", () => {
    const state = fighterVsGoblinBattle();
    const subject = fighterAttackSubject(state, "Longsword");
    const targetHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    );
    const objectId = battleObjectId("synthetic_beacon");
    const result = resolveBattleSubject({
      state,
      subject,
      fills: [
        {
          kind: "objectTargetChoice",
          holeId: targetHole.holeId,
          value: objectId,
          spatialFacts: [
            {
              kind: "attackObjectTarget",
              actorId: fighterId,
              objectId,
              range: { kind: "meleeReach" },
              attackerCanSeeObject: true,
              cover: "total",
              armorClass: armorClass(15),
              damageDisposition: { kind: "hitPoints", hitPoints: Hp(30) },
            },
          ],
        },
      ],
    });

    expect(result).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      snapshot: { turn: { actionResources: [{ source: "turn" }] } },
    });
  });

  test("Half Cover can turn an object hit into a miss and still spends the Attack", () => {
    const state = fighterVsGoblinBattle();
    const subject = fighterAttackSubject(state, "Longsword");
    const targetHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    );
    const objectId = battleObjectId("synthetic_half_cover_target");
    const targetFill = {
      kind: "objectTargetChoice",
      holeId: targetHole.holeId,
      value: objectId,
      spatialFacts: [
        {
          kind: "attackObjectTarget",
          actorId: fighterId,
          objectId,
          range: { kind: "meleeReach" },
          attackerCanSeeObject: true,
          cover: "half",
          armorClass: armorClass(15),
          damageDisposition: { kind: "hitPoints", hitPoints: Hp(30) },
        },
      ],
    } as const satisfies BattleFill;
    const rollHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [targetFill] }),
      "attackRoll",
    );
    const result = resolveBattleSubject({
      state,
      subject,
      fills: [
        targetFill,
        attackRollFill(rollHole, { total: 16, naturalD20: 11 }),
      ],
    });

    expect(result).toMatchObject({
      tag: "resolved",
      snapshot: { turn: { actionResources: [] } },
    });
    expect("objectDamages" in result).toBe(false);

    const threeQuartersTargetFill = {
      ...targetFill,
      spatialFacts: [
        { ...targetFill.spatialFacts[0], cover: "threeQuarters" as const },
      ],
    };
    const threeQuartersRollHole = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [threeQuartersTargetFill],
      }),
      "attackRoll",
    );
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          threeQuartersTargetFill,
          attackRollFill(threeQuartersRollHole, {
            total: 19,
            naturalD20: 14,
          }),
        ],
      }),
    ).toMatchObject({ tag: "resolved" });
  });

  // RAW: rules-glossary.md, Hide [Action]: "you have the Invisible condition
  // while hidden"; Invisible: "your attack rolls have Advantage. If a creature
  // can somehow see you, you don't gain this benefit against that creature."
  // An object can't see the attacker, so the Advantage cancels long range.
  test("long range gives Disadvantage, and being hidden gives Advantage that cancels it against an object", () => {
    const base = goblinTurnBattle();
    const goblin = base.combatants.get(goblinId)!;
    const hidden = {
      ...base,
      combatants: new Map(base.combatants).set(goblinId, {
        ...goblin,
        hidden: { discoveryDc: difficultyClass(16) },
      }),
    };
    expect(longRangeObjectRollMode(base)).toBe("disadvantage");
    expect(longRangeObjectRollMode(hidden)).toBe("normal");
  });

  function longRangeObjectRollMode(state: ReturnType<typeof goblinTurnBattle>) {
    const subject = goblinAttackSubject(state, "Shortbow");
    const targetHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    );
    const objectId = battleObjectId("synthetic_long_range_target");
    const rollHole = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          {
            kind: "objectTargetChoice",
            holeId: targetHole.holeId,
            value: objectId,
            spatialFacts: [
              {
                kind: "attackObjectTarget",
                actorId: goblinId,
                objectId,
                range: {
                  kind: "rangedRange",
                  band: "long",
                  enemyWithin5FeetCanSeeAttacker: false,
                },
                attackerCanSeeObject: true,
                cover: "none",
                armorClass: armorClass(15),
                damageDisposition: { kind: "hitPoints", hitPoints: Hp(30) },
              },
            ],
          },
        ],
      }),
      "attackRoll",
    );
    return rollHole.rollMode;
  }

  test("filters each immune damage component before applying one attack's threshold", () => {
    const objectId = battleObjectId("synthetic_mixed_damage_target");
    const outcome = objectDamageOutcomeFromComponents({
      objectId,
      components: [
        { damageType: "poison", amount: 9 },
        { damageType: "slashing", amount: 7 },
      ],
      disposition: {
        kind: "hitPointsWithDamageThreshold",
        hitPoints: Hp(30),
        damageThreshold: damageAmount(8),
      },
    });
    expect(outcome).toMatchObject({
      components: [
        { damageType: "poison", rolledDamage: 9 },
        { damageType: "slashing", rolledDamage: 7 },
      ],
      rolledDamage: 16,
      damageAfterImmunities: 7,
      damageThreshold: 8,
      effectiveDamage: 0,
      priorHitPoints: 30,
      nextHitPoints: 30,
    });
    expect(
      Schema.decodeUnknownSync(BattleObjectDamageOutcomeSchema)(
        Schema.encodeSync(BattleObjectDamageOutcomeSchema)(outcome),
      ),
    ).toEqual(outcome);
    const inconsistentTotal = Schema.decodeUnknownResult(
      BattleObjectDamageOutcomeSchema,
    )({
      ...outcome,
      rolledDamage: 15,
    });
    expect(Result.isFailure(inconsistentTotal)).toBe(true);
    if (!Result.isFailure(inconsistentTotal)) {
      throw new Error("Expected inconsistent object damage to be rejected.");
    }
    expect(inconsistentTotal.failure.message).toContain(
      "Object damage components, totals, Hit Point transition, and destruction state must agree.",
    );
    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(BattleObjectDamageOutcomeSchema)({
          ...outcome,
          damageAfterImmunities: 16,
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(BattleObjectDamageOutcomeSchema)({
          ...outcome,
          damageThreshold: null,
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(BattleObjectDamageOutcomeSchema)({
          ...outcome,
          effectiveDamage: 7,
          nextHitPoints: 30,
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(BattleObjectDamageOutcomeSchema)({
          ...outcome,
          destroyed: true,
        }),
      ),
    ).toBe(true);
  });

  test("Unarmed Strike does not advertise the ordinary object target frontier", () => {
    const state = fighterVsGoblinBattle();
    const subject = fighterAttackSubject(state, "Unarmed Strike");
    const targetHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    );

    expect(targetHole.attack?.acceptsObjectTarget).toBeUndefined();
    const objectId = battleObjectId("synthetic_unarmed_object");
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          {
            kind: "objectTargetChoice",
            holeId: targetHole.holeId,
            value: objectId,
            spatialFacts: [
              {
                kind: "attackObjectTarget",
                actorId: fighterId,
                objectId,
                range: { kind: "meleeReach" },
                attackerCanSeeObject: true,
                cover: "none",
                armorClass: armorClass(15),
                damageDisposition: {
                  kind: "hitPoints",
                  hitPoints: Hp(30),
                },
              },
            ],
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "unsupportedActOption",
      message:
        "This attack procedure does not support an ordinary object target.",
    });
  });

  test("Stat Block attacks use the same object target and damage outcome path", () => {
    const state = goblinTurnBattle();
    const subject = goblinAttackSubject(state, "Scimitar");
    const targetHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    );
    const objectId = battleObjectId("synthetic_beacon");
    const targetFill = {
      kind: "objectTargetChoice",
      holeId: targetHole.holeId,
      value: objectId,
      spatialFacts: [
        {
          kind: "attackObjectTarget",
          actorId: goblinId,
          objectId,
          range: { kind: "meleeReach" },
          attackerCanSeeObject: true,
          cover: "none",
          armorClass: armorClass(15),
          damageDisposition: { kind: "hitPoints", hitPoints: Hp(30) },
        },
      ],
    } as const satisfies BattleFill;
    const rollHole = requireHole(
      resolveBattleSubject({ state, subject, fills: [targetFill] }),
      "attackRoll",
    );
    const rollFill = attackRollFill(rollHole, {
      total: 18,
      naturalD20: 14,
    });
    const damageHole = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [targetFill, rollFill],
      }),
      "rolledDice",
    );
    const result = resolveBattleSubject({
      state,
      subject,
      fills: [targetFill, rollFill, damageRollFill(damageHole, 4)],
    });

    expect(result).toMatchObject({
      tag: "resolved",
      objectDamages: [
        {
          objectId,
          components: [{ damageType: "slashing", rolledDamage: 6 }],
          rolledDamage: 6,
          damageAfterImmunities: 6,
          priorHitPoints: 30,
          nextHitPoints: 24,
        },
      ],
      snapshot: { turn: { actionResources: [] } },
    });
  });
});
