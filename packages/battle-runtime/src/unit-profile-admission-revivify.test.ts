// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L3-REVIVIFY revivify
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-revive-dead-creature
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.REVIVE_DEAD_CREATURE
//
// RAW: .references/srd-5.2.1/spells.md, "Revivify": "You touch a creature that
// has died within the last minute. That creature revives with 1 Hit Point."
// rules-glossary.md, "Dead", has what returning to life does.
import { Hp } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  addBattleCombatantRight,
  battleEffectExecutionRefForTest,
  battleId,
  battleProcedureExecutionRefForTest,
  characterSeed,
  characterWithDeathSaveCounters,
  deathSavingThrowFill,
  fighterId,
  goblinId,
  removeBattleCombatantsRight,
  requireResolved,
  startBattleRight,
  statBlockCreatureInit,
} from "./battle-runtime.test-support.ts";
import { SPELL_CAST_REACTION_FACTS_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import {
  battleStateWithRecordedDeaths,
  creatureDiedWithin,
} from "./battle-reducer/creature-death.ts";
import { applyHitPointMaximumIncreaseExpiration } from "./battle-reducer/damage-apply.ts";
import { combatantConditions } from "./battle-reducer/combatant-conditions.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { reviveDeadCreatureProfile } from "./battle-reducer/spell-procedure-profiles/revive-dead-creature.ts";
import {
  battleFrontierInterruptDecisionForState,
  endTurn,
  resolveBattleInterrupt,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  type BattleFill,
  type BattleRuntimeSession,
  type CombatantId,
} from "./index.ts";
import { SpellCombiningKeySchema } from "./procedure-execution/spell-combining-key.ts";
import {
  castRevivify,
  revivableCreatures,
  revivifyAllyId as allyId,
  revivifyBattle,
  revivifyTargetFill,
  revivifyUnitId,
  withCreature,
  withKilledCreature,
  withState,
} from "./revivify.test-support.ts";
import {
  fireBoltUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
  interruptDecisionFill,
  requireCombatant,
  requireHole,
  requireResultHole,
  statBlockWithCreatureType,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  counterspellSeesCasterFact,
  counterspellTargetSpellcasting,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  decodeSpellRecordForTest,
  spellAdmissionSource,
  spellRecord,
} from "./unit-profile-admission-spell-record.test-support.ts";
import {
  combatantId,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

const foeId = combatantId("unit-profile-revivify-foe");

/** The battle once this creature starts its turn in this round. */
function advancedTo(
  session: BattleRuntimeSession,
  actorId: CombatantId,
  round: number,
): BattleRuntimeSession {
  let { state } = session;
  while (
    currentActorId(state) !== actorId ||
    Number(state.initiative.round) !== round
  ) {
    if (Number(state.initiative.round) > round)
      throw new Error("The battle went past the turn asked for.");
    state = requireResolved(
      endTurn({ state, actorId: currentActorId(state) }),
    ).state;
  }
  return withState(session, state);
}

function creature(session: BattleRuntimeSession, id: CombatantId) {
  return requireCombatant(session.state, id);
}

function spentSpellSlots(session: BattleRuntimeSession, spellLevel: number) {
  const { origin } = creature(session, spellCasterId);
  if (origin.kind !== "character") throw new Error("Expected a character.");
  return origin.spellcasting?.spellSlots.find(
    (slot) => Number(slot.spellLevel) === spellLevel,
  )?.expended;
}

const monster = statBlockWithCreatureType("undead");

describe("Revivify", () => {
  test("returns a creature that just died to life with 1 Hit Point", () => {
    const dead = withKilledCreature(revivifyBattle(), spellTargetId);
    expect(creature(dead, spellTargetId)).toMatchObject({
      hp: 0,
      deathTime: {
        kind: "onTurn",
        actorId: spellCasterId,
        round: 1,
      },
    });
    const act = spellAct({ session: dead, spellId: revivifyUnitId });
    expect(battleActSpellPresentation(act)?.invocation).toMatchObject({
      procedure: "reviveDeadCreature",
    });
    expect(requireHole(act.initialHoles, "targetChoice")).toMatchObject({
      choices: [spellTargetId],
      spellTargetSpatialFactRequest: {
        rangeFeet: 5,
        requiresSpiritDecision: true,
      },
    });

    const revived = castRevivify(dead, spellTargetId);
    const target = creature(revived, spellTargetId);
    expect(target).toMatchObject({
      hp: 1,
      deathTime: null,
      zeroHpLifecycle: {
        policy: "usesDeathSavingThrows",
        deathSaves: {
          tag: "dying",
          deathSaves: { successes: 0, failures: 0 },
        },
      },
    });
    // Only a creature that doesn't die outright falls Unconscious, and with that
    // Prone (playing-the-game.md, "Falling Unconscious").
    expect(combatantConditions(revived.state, target)).toMatchObject({
      prone: false,
      unconscious: false,
    });
    expect(revived.state.currentTurnResources.actionResources).toHaveLength(0);
    expect(spentSpellSlots(revived, 3)).toBe(1);
  });

  test("returns a monster to life, whatever its creature type", () => {
    const dead = withKilledCreature(
      revivifyBattle({ targetStatBlock: monster }),
      spellTargetId,
    );
    expect(
      creature(castRevivify(dead, spellTargetId), spellTargetId),
    ).toMatchObject({
      hp: 1,
      deathTime: null,
      zeroHpLifecycle: { policy: "diesAtZeroHp" },
    });
  });

  test("a higher level Spell Slot gives no more Hit Points", () => {
    const revived = castRevivify(
      withKilledCreature(revivifyBattle(), spellTargetId),
      spellTargetId,
      { slotLevel: 4 },
    );
    expect(creature(revived, spellTargetId).hp).toBe(Hp(1));
    expect(spentSpellSlots(revived, 4)).toBe(1);
    expect(spentSpellSlots(revived, 3)).toBe(0);
  });

  test("the revived creature takes its turn again", () => {
    const revived = castRevivify(
      withKilledCreature(revivifyBattle(), spellTargetId),
      spellTargetId,
    );
    expect(
      requireResolved(endTurn({ state: revived.state, actorId: spellCasterId }))
        .snapshot.currentActorId,
    ).toBe(spellTargetId);
  });

  test.each([
    [0, 0],
    [1, 0],
    [5, 4],
  ] as const)("Exhaustion level %i becomes %i", (exhaustionLevel, expected) => {
    const tired = withCreature(revivifyBattle(), spellTargetId, (target) => ({
      ...target,
      exhaustionLevel,
    }));
    const revived = castRevivify(
      withKilledCreature(tired, spellTargetId),
      spellTargetId,
    );
    expect(creature(revived, spellTargetId).exhaustionLevel).toBe(expected);
  });

  test("effects that are still ongoing stay, and one that stops Hit Points being regained doesn't stop the revival", () => {
    const effect = {
      kind: "hitPointRegainPrevented",
      effectRef: battleEffectExecutionRefForTest("regain-prevented"),
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        "regain-prevented-source",
      ),
      sourceCombatantId: allyId,
      expiresAt: { kind: "concentration", combatantId: allyId },
    } as const;
    const revived = castRevivify(
      withKilledCreature(
        withCreature(revivifyBattle(), spellTargetId, (target) => ({
          ...target,
          activeEffects: [effect],
        })),
        spellTargetId,
      ),
      spellTargetId,
    );
    expect(creature(revived, spellTargetId)).toMatchObject({
      hp: 1,
      activeEffects: [effect],
    });
  });

  test("a spirit that refuses leaves the creature dead and the spell spent", () => {
    const dead = withKilledCreature(revivifyBattle(), spellTargetId);
    const refused = castRevivify(dead, spellTargetId, { decision: "refuses" });
    expect(creature(refused, spellTargetId)).toEqual(
      creature(dead, spellTargetId),
    );
    expect(refused.state.currentTurnResources.actionResources).toHaveLength(0);
    expect(spentSpellSlots(refused, 3)).toBe(1);
  });

  test("the casting needs the spirit's decision about this caster and target", () => {
    const dead = withKilledCreature(revivifyBattle(), spellTargetId);
    const act = spellAct({ session: dead, spellId: revivifyUnitId });
    const hole = requireHole(act.initialHoles, "targetChoice");
    const withoutDecision = spellTargetFill(
      hole,
      revivifyUnitId,
      spellCasterId,
      spellTargetId,
    );
    const [spellTarget] = withoutDecision.spatialFacts ?? [];
    if (spellTarget === undefined) throw new Error("Expected the target fact.");
    const aboutTheAlly = {
      ...withoutDecision,
      spatialFacts: [
        spellTarget,
        ...(
          revivifyTargetFill(hole, allyId, "returns").spatialFacts ?? []
        ).slice(1),
      ],
    };
    for (const fill of [withoutDecision, aboutTheAlly])
      expect(
        resolveBattleSubject({
          state: dead.state,
          subject: act.subject,
          fills: [fill],
        }),
      ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("only a dead creature can be the target", () => {
    const session = revivifyBattle({ extraTargetHp: 0 });
    expect(revivableCreatures(session)).toEqual([]);
    expect(
      revivableCreatures(withKilledCreature(session, spellTargetId)),
    ).toEqual([spellTargetId]);
  });

  test("a creature whose Hit Point maximum is 0 can't be the target", () => {
    const dead = withKilledCreature(revivifyBattle(), spellTargetId);
    const drained = withCreature(dead, spellTargetId, (target) => ({
      ...target,
      hitPointMaximumReduction: target.maxHp,
    }));
    expect(revivableCreatures(drained)).toEqual([]);
  });

  test("a creature that was dead before the battle can't be the target", () => {
    const state = startBattleRight({
      battleId: battleId("unit-profile-revivify-corpse"),
      combatants: [
        characterSeed({ initiative: 20 }),
        statBlockCreatureInit({ initiative: 10, currentHp: 0 }),
      ],
    });
    const entered = requireCombatant(state, goblinId);
    expect(entered.deathTime).toEqual({ kind: "beforeBattle" });
    const session = withCreature(revivifyBattle(), spellTargetId, () => ({
      ...entered,
      combatantId: spellTargetId,
    }));
    expect(revivableCreatures(session)).toEqual([]);
  });
});

describe("the minute Revivify has", () => {
  test("lasts through the same turn ten rounds later", () => {
    const dead = withKilledCreature(revivifyBattle(), spellTargetId);
    expect(revivableCreatures(advancedTo(dead, spellCasterId, 11))).toEqual([
      spellTargetId,
    ]);
    expect(revivableCreatures(advancedTo(dead, spellCasterId, 12))).toEqual([]);
  });

  test("is over on a later turn of that round", () => {
    const dead = withKilledCreature(
      revivifyBattle({
        statBlockTargets: [
          { combatantId: foeId, statBlock: monster, initiative: 25 },
        ],
      }),
      spellTargetId,
    );
    expect(creature(dead, spellTargetId).deathTime).toMatchObject({
      actorId: foeId,
      round: 1,
    });
    expect(revivableCreatures(advancedTo(dead, spellCasterId, 10))).toEqual([
      spellTargetId,
    ]);
    expect(revivableCreatures(advancedTo(dead, spellCasterId, 11))).toEqual([]);
  });

  test.each([
    { place: "after the caster's", initiative: 5, lastRound: 11 },
    { place: "before the caster's", initiative: 25, lastRound: 10 },
  ])(
    "is the same once the creature whose turn it was has left, $place turn",
    ({ initiative, lastRound }) => {
      const battle = advancedTo(
        revivifyBattle({
          statBlockTargets: [
            { combatantId: foeId, statBlock: monster, initiative },
          ],
        }),
        foeId,
        1,
      );
      const dead = withKilledCreature(battle, spellTargetId);
      const left = withState(
        dead,
        removeBattleCombatantsRight({
          state: dead.state,
          combatantIds: [foeId],
        }),
      );
      for (const session of [dead, left]) {
        expect(
          revivableCreatures(advancedTo(session, spellCasterId, lastRound)),
        ).toEqual([spellTargetId]);
        expect(
          revivableCreatures(advancedTo(session, spellCasterId, lastRound + 1)),
        ).toEqual([]);
      }
    },
  );

  test.each([
    { place: "just before", joinerInitiative: 6, lastRound: 11 },
    { place: "just after", joinerInitiative: 4, lastRound: 10 },
  ])(
    "counts a creature that joins $place the place of one that left",
    ({ joinerInitiative, lastRound }) => {
      const joinerId = combatantId("unit-profile-revivify-joiner");
      const battle = advancedTo(
        revivifyBattle({
          statBlockTargets: [
            { combatantId: foeId, statBlock: monster, initiative: 5 },
          ],
        }),
        foeId,
        1,
      );
      const dead = withKilledCreature(battle, spellTargetId);
      const joined = withState(
        dead,
        addBattleCombatantRight({
          state: removeBattleCombatantsRight({
            state: dead.state,
            combatantIds: [foeId],
          }),
          combatant: statBlockCreatureInit({
            combatantId: joinerId,
            initiative: joinerInitiative,
          }),
        }),
      );
      const diedWithinAMinute = (round: number) => {
        const { state } = advancedTo(joined, joinerId, round);
        return creatureDiedWithin(
          state,
          requireCombatant(state, spellTargetId),
          elapsedTimeTicks(10),
        );
      };
      expect(diedWithinAMinute(lastRound)).toBe(true);
      expect(diedWithinAMinute(lastRound + 1)).toBe(false);
    },
  );

  test("starts again when a revived creature dies again", () => {
    const revived = castRevivify(
      withKilledCreature(revivifyBattle(), spellTargetId),
      spellTargetId,
    );
    const deadAgain = withKilledCreature(
      advancedTo(revived, spellCasterId, 9),
      spellTargetId,
    );
    expect(
      revivableCreatures(advancedTo(deadAgain, spellCasterId, 19)),
    ).toEqual([spellTargetId]);
  });

  test("is still known after saving and restoring the battle", () => {
    const dead = withKilledCreature(revivifyBattle(), spellTargetId);
    const saved = Result.getOrThrow(
      retainBattleRuntimeContinuation(dead, null),
    );
    const { session } = Result.getOrThrow(
      restoreBattleRuntimeContinuation(saved),
    );
    expect(creature(session, spellTargetId).deathTime).toEqual(
      creature(dead, spellTargetId).deathTime,
    );
  });
});

describe("when a creature died", () => {
  test("is the turn of the damage that killed it", () => {
    const session = revivifyBattle({
      cantrips: [spellRecord(fireBoltUnitId)],
      statBlockTargets: [
        { combatantId: foeId, statBlock: monster, initiative: 5 },
      ],
    });
    const act = spellAct({ session, spellId: fireBoltUnitId });
    const resolve = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills,
      });
    const target = spellTargetFill(
      requireHole(act.initialHoles, "targetChoice"),
      fireBoltUnitId,
      spellCasterId,
      foeId,
    );
    const attack = attackRollFill(
      requireResultHole(resolve([target]), "attackRoll"),
      { total: 25, naturalD20: 20 },
    );
    const damage = damageRollFillWithGroups(
      requireResultHole(resolve([target, attack]), "rolledDice"),
      [[10, 10]],
    );
    const { state } = requireResolved(resolve([target, attack, damage]));
    expect(requireCombatant(state, foeId)).toMatchObject({
      hp: 0,
      deathTime: {
        kind: "onTurn",
        actorId: spellCasterId,
        round: 1,
      },
    });
  });

  test("is the turn a Hit Point maximum increase ended on, when that killed it", () => {
    const effect = {
      kind: "hitPointMaximumIncrease",
      spellCombiningKey: SpellCombiningKeySchema.make("aid"),
      amount: 100,
      effectRef: battleEffectExecutionRefForTest("maximum-increase"),
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        "maximum-increase-source",
      ),
      sourceCombatantId: spellCasterId,
      expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(1) },
    } as const;
    const dead = withCreature(
      revivifyBattle({ targetStatBlock: monster }),
      spellTargetId,
      (target) => applyHitPointMaximumIncreaseExpiration(target, [effect]),
    );
    expect(
      requireCombatant(
        battleStateWithRecordedDeaths(dead.state),
        spellTargetId,
      ),
    ).toMatchObject({
      hp: 0,
      deathTime: {
        kind: "onTurn",
        actorId: spellCasterId,
        round: 1,
      },
    });
  });

  test("is its own turn for a third failed Death Saving Throw, though that turn then passes", () => {
    const state = characterWithDeathSaveCounters({
      combatantId: allyId,
      successes: 0,
      failures: 2,
    });
    const roll = requireResultHole(
      endTurn({ state, actorId: fighterId }),
      "deathSavingThrow",
    );
    const died = requireResolved(
      endTurn({
        state,
        actorId: fighterId,
        fills: [deathSavingThrowFill(roll, 5)],
      }),
    ).state;
    expect(requireCombatant(died, allyId).deathTime).toMatchObject({
      kind: "onTurn",
      actorId: allyId,
      round: 1,
    });
    expect(currentActorId(died)).toBe(fighterId);
  });
});

describe("Revivify's casting", () => {
  test("can be answered with Counterspell before the creature revives", () => {
    const dead = withKilledCreature(
      revivifyBattle({ targetSpellcasting: counterspellTargetSpellcasting() }),
      allyId,
    );
    const act = spellAct({ session: dead, spellId: revivifyUnitId });
    const target = revivifyTargetFill(
      requireHole(act.initialHoles, "targetChoice"),
      allyId,
      "returns",
    );
    const window = resolveBattleSubject({
      state: dead.state,
      subject: act.subject,
      fills: [
        target,
        {
          kind: "targetSpatialFacts",
          holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID,
          spatialFacts: [counterspellSeesCasterFact(dead)],
        },
      ],
    });
    if (window.tag !== "needsHoles")
      throw new Error("Expected Counterspell's window.");
    expect(requireCombatant(window.state, allyId).hp).toBe(Hp(0));
    const decision = battleFrontierInterruptDecisionForState(window.state);
    if (decision === null) throw new Error("Expected Counterspell's window.");
    expect(decision).toMatchObject({ trigger: "spellCast" });
    const declined = requireResolved(
      resolveBattleInterrupt({
        state: window.state,
        fill: interruptDecisionFill(decision.decisionHole, {
          kind: "decline",
          responderId: spellTargetId,
        }),
      }),
    );
    expect(requireCombatant(declined.state, allyId).hp).toBe(Hp(1));
  });
});

type ActivationMechanics = Extract<
  ReturnType<typeof spellRecord>["mechanics"],
  { readonly family: "activation" }
>;

function admissionOf(
  change: (mechanics: ActivationMechanics) => unknown,
  spellId = revivifyUnitId,
) {
  const base = spellRecord(spellId);
  if (base.mechanics.family !== "activation")
    throw new Error("Expected activation mechanics.");
  const { mechanics, spellDefinitionRuleFacts } = spellAdmissionSource(
    decodeSpellRecordForTest({
      ...base,
      id: "synthetic_revival",
      name: "Synthetic Revival",
      provenance: { kind: "synthetic-test", section: "synthetic_revival" },
      mechanics: change(base.mechanics),
    }),
  );
  return reviveDeadCreatureProfile.admitMechanics({
    mechanics,
    spellDefinitionRuleFacts,
  });
}

function withPhase(
  mechanics: ActivationMechanics,
  change: (phase: object) => object,
) {
  const [phase, ...others] = mechanics.phases;
  return { ...mechanics, phases: [change(phase), ...others] };
}

describe("reviveDeadCreature admission", () => {
  test("admits the mechanics whatever the spell is called", () => {
    expect(admissionOf((mechanics) => mechanics)).toMatchObject({
      tag: "supported",
      admitted: {
        facts: {
          revival: {
            deathWindowTicks: 10,
            hitPoints: 1,
            exhaustionReduction: 1,
          },
        },
      },
    });
  });

  test("leaves a casting time of an hour, and spells that revive nobody, to others", () => {
    expect(admissionOf((mechanics) => mechanics, "raise_dead").tag).toBe(
      "notRepresented",
    );
    expect(admissionOf((mechanics) => mechanics, "cure_wounds").tag).toBe(
      "notRepresented",
    );
  });

  test.each([
    [
      "range",
      (mechanics: ActivationMechanics) => ({
        ...mechanics,
        range: { kind: "point", feet: 30 },
      }),
    ],
    [
      "duration",
      (mechanics: ActivationMechanics) => ({
        ...mechanics,
        duration: { kind: "timed", value: { amount: 1, unit: "minute" } },
      }),
    ],
    [
      "phases",
      (mechanics: ActivationMechanics) => ({
        ...mechanics,
        phases: [...mechanics.phases, ...mechanics.phases],
      }),
    ],
    [
      "attachment",
      (mechanics: ActivationMechanics) =>
        withPhase(mechanics, (phase) => ({
          ...phase,
          attachment: { kind: "self" },
        })),
    ],
    [
      "effects",
      (mechanics: ActivationMechanics) =>
        withPhase(mechanics, (phase) => ({
          ...phase,
          effects: [
            ...("effects" in phase && Array.isArray(phase.effects)
              ? phase.effects
              : []),
            { kind: "none" },
          ],
        })),
    ],
  ])("rejects another %s", (failedFact, change) => {
    expect(admissionOf(change)).toMatchObject({
      tag: "unsupported",
      issues: [{ failedFact }],
    });
  });
});
