// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L4-BANISHMENT banishment
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-demiplane-transport
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.DEMIPLANE_TRANSPORT
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import type { CreatureType } from "@dnd/shared/game-facts";
import { difficultyClass } from "@dnd/shared/types";
import {
  decodeCreatureImmunityDeclarationSync,
  decodeUnitRecordSync,
} from "@dnd/surface/surface/schema";
import type { SpellRecord } from "@dnd/surface/surface/types";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import banishmentInput from "../../surface/content/banishment.json";
import {
  battleProcedureExecutionRefForTest,
  battleResolutionHolesForTest,
  characterAttackSubjectForTest,
  movementFill,
  supportedBattleUnitRef,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import { BattleSnapshotSchema } from "./battle-reducer/battle-codecs.ts";
import { combatantConditions } from "./battle-reducer/combatant-conditions.ts";
import { soundlessAreaPreventsDamageType } from "./battle-reducer/soundless-area.ts";
import { breakBattleConcentration } from "./battle-reducer/damage-apply.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { onlySilence, silencedBy } from "./soundless-area.test-support.ts";
import { crossesSpaceOf } from "./movement-question-facts.test-support.ts";
import { statBlockWithCreatureType } from "./unit-profile-admission-creature-fixture.test-support.ts";
import type {
  BattleFill,
  BattleResolutionResult,
  BattleRuntimeSession,
  BattleState,
  CombatantId,
} from "./index.ts";
import {
  bonusSpellAct,
  combatantId,
  discoverBattleActCandidates,
  elapsedTimeTicks,
  endTurn,
  inspectRegisteredSpellMechanicsForTest,
  movementFeet,
  requireCombatant,
  requireHole,
  requireResultHole,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  snapshotBattle,
  spellAct,
  spellBattle,
  spellCasterId,
  spellHoleInvocation,
  spellRecord,
  spellTargetId,
  spellTargetListFill,
  unitLibrary,
} from "./unit-profile-admission.test-support.ts";

const banishmentUnitId = "banishment";
const allyId = combatantId("banishment-ally");
const fiendId = combatantId("banishment-fiend");
const AWAY_TARGET =
  "A creature that isn't on the battlefield can't be targeted or affected.";
const AWAY_ACTOR = "A creature that isn't on the battlefield can't act on it.";
/** Banishment lasts 10 rounds: one minute. */
const FULL_DURATION_ROUNDS = 10;

type SpellBattleInput = Parameters<typeof spellBattle>[0];
type SlotLevel = 4 | 5 | 6;

function battle(
  input: Partial<SpellBattleInput> = {},
  slotLevel: SlotLevel = 4,
) {
  return spellBattle({
    preparedSpells: [spellRecord(banishmentUnitId)],
    spellSlots: [{ spellLevel: slotLevel, count: 1 }],
    targetAttack: null,
    ...input,
  });
}

function battleWithFiend(initiative = 5): BattleRuntimeSession {
  return battle({
    statBlockTargets: [
      {
        combatantId: fiendId,
        statBlock: statBlockWithCreatureType("fiend"),
        initiative,
      },
    ],
  });
}

function resolved(result: BattleResolutionResult) {
  if (result.tag !== "resolved") {
    throw new Error(
      result.tag === "invalid"
        ? result.message
        : `Expected resolution, got ${JSON.stringify(battleResolutionHolesForTest(result))}.`,
    );
  }
  return result;
}

/** Casts Banishment at the creatures, each of which makes this save. */
function castResult(
  session: BattleRuntimeSession,
  targetIds: readonly CombatantId[],
  options: {
    readonly slotLevel?: SlotLevel;
    readonly succeeded?: boolean;
  } = {},
): BattleResolutionResult {
  const act = spellAct({
    session,
    spellId: banishmentUnitId,
    slotLevel: options.slotLevel ?? 4,
  });
  const targets = spellTargetListFill(
    requireHole(act.initialHoles, "spellTargetList"),
    spellCasterId,
    banishmentUnitId,
    targetIds,
  );
  const save = requireResultHole(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [targets],
    }),
    "savingThrowOutcome",
  );
  return resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [
      targets,
      savingThrowOutcomeFill(
        save,
        targetIds.map((targetId) => ({
          targetId,
          succeeded: options.succeeded ?? false,
          withoutRoll: true as const,
        })),
      ),
    ],
  });
}

function banish(
  session: BattleRuntimeSession = battle(),
  targetId: CombatantId = spellTargetId,
): BattleState {
  return resolved(castResult(session, [targetId])).state;
}

function awayPlace(state: BattleState, id: CombatantId = spellTargetId) {
  return snapshotBattle(state).combatants.find(
    (combatant) => combatant.combatantId === id,
  )?.awayFromBattlefield;
}

function endCurrentTurn(state: BattleState): BattleState {
  return resolved(endTurn({ state, actorId: currentActorId(state) })).state;
}

function untilTurnOf(state: BattleState, id: CombatantId): BattleState {
  let next = endCurrentTurn(state);
  while (currentActorId(next) !== id) next = endCurrentTurn(next);
  return next;
}

/** The caster's turn when the spell has lasted its full minute. */
function afterFullDuration(state: BattleState): BattleState {
  let next = state;
  for (let round = 0; round < FULL_DURATION_ROUNDS; round += 1) {
    next = untilTurnOf(next, spellCasterId);
  }
  return next;
}

function actNames(state: BattleState): readonly string[] {
  return discoverBattleActCandidates(state).map(({ subject }) =>
    subject.tag === "runtimeCommand" ? subject.command : subject.tag,
  );
}

function attackAct(state: BattleState, actorId: CombatantId) {
  const subject = characterAttackSubjectForTest(
    state,
    actorId,
    "Unarmed Strike",
  );
  const request = resolveBattleSubject({ state, subject, fills: [] });
  return { subject, targets: requireResultHole(request, "targetChoice") };
}

describe("Banishment casting", () => {
  test("is a Charisma save of one creature within 30 feet", () => {
    const session = battle();
    const act = spellAct({
      session,
      spellId: banishmentUnitId,
      slotLevel: 4,
    });
    const targets = requireHole(act.initialHoles, "spellTargetList");

    expect(targets).toMatchObject({ minTargets: 1, maxTargets: 1 });
    expect(spellHoleInvocation(session, [targets])).toMatchObject({
      procedure: "saveGatedCondition",
      ability: "cha",
      rangeFeet: 30,
      targetCreatureTypes: null,
      effect: {
        kind: "fixed",
        condition: "incapacitated",
        expiresAt: {
          kind: "concentration",
          durationTicks: elapsedTimeTicks(FULL_DURATION_ROUNDS),
        },
        repeatSave: null,
        transport: {
          kind: "harmlessDemiplane",
          typesGoneAfterFullDuration: [
            "aberration",
            "celestial",
            "elemental",
            "fey",
            "fiend",
          ],
        },
      },
    });
  });

  test("a failed save takes the target to the demiplane, Incapacitated", () => {
    const { state, snapshot } = resolved(castResult(battle(), [spellTargetId]));

    expect(awayPlace(state)).toBe("harmlessDemiplane");
    expect(
      snapshot.combatants.find(({ combatantId: id }) => id === spellTargetId),
    ).toMatchObject({ conditions: ["incapacitated"] });
    expect(Schema.is(BattleSnapshotSchema)(snapshot)).toBe(true);
    expect(awayPlace(state, spellCasterId)).toBeUndefined();
    expect(requireCombatant(state, spellCasterId).concentration).not.toBeNull();
  });

  test("a successful save leaves the target there and the caster free", () => {
    const { state } = resolved(
      castResult(battle(), [spellTargetId], { succeeded: true }),
    );

    expect(awayPlace(state)).toBeUndefined();
    expect(requireCombatant(state, spellTargetId).activeEffects).toEqual([]);
    expect(requireCombatant(state, spellCasterId).concentration).toBeNull();
  });

  test("a level 5 slot banishes two creatures", () => {
    const session = battle({ extraTargetIds: [allyId] }, 5);
    const { state } = resolved(
      castResult(session, [spellTargetId, allyId], { slotLevel: 5 }),
    );

    expect(awayPlace(state)).toBe("harmlessDemiplane");
    expect(awayPlace(state, allyId)).toBe("harmlessDemiplane");
  });

  test.each([
    { creature: "immune to Incapacitated", immune: true, conditions: [] },
    { creature: "not immune", immune: false, conditions: ["incapacitated"] },
  ])(
    "a concentrating creature $creature goes with $conditions",
    ({ immune, conditions }) => {
      const base = statBlockWithCreatureType("construct");
      const session = battle({
        targetStatBlock: immune
          ? {
              ...base,
              statBlock: {
                ...base.statBlock,
                immunities: decodeCreatureImmunityDeclarationSync({
                  conditions: ["incapacitated"],
                }),
              },
            }
          : base,
      });
      const target = requireCombatant(session.state, spellTargetId);
      const concentrating = battleRuntimeSessionWithState(session, {
        ...session.state,
        combatants: new Map(session.state.combatants).set(spellTargetId, {
          ...target,
          concentration: {
            sourceProcedureRef: battleProcedureExecutionRefForTest(
              "banished-creature-concentration",
            ),
            effectKind: "spellEffect",
          },
        }),
      });
      const banished = banish(concentrating);

      expect(
        snapshotBattle(banished).combatants.find(
          ({ combatantId: id }) => id === spellTargetId,
        ),
      ).toMatchObject({
        awayFromBattlefield: "harmlessDemiplane",
        conditions,
        concentrating: immune,
      });
      const itsTurn = endCurrentTurn(banished);
      expect(currentActorId(itsTurn)).toBe(spellTargetId);
      expect(actNames(itsTurn)).toEqual(
        immune ? ["endConcentration", "endTurn"] : ["endTurn"],
      );
    },
  );
});

describe("A creature in the demiplane", () => {
  test("can't be attacked", () => {
    const session = battle({ extraTargetIds: [allyId] });
    const ally = untilTurnOf(session.state, allyId);
    const here = attackAct(ally, allyId);
    expect(here.targets.choices).toEqual([spellCasterId, spellTargetId]);

    const away = untilTurnOf(banish(session), allyId);
    const attack = attackAct(away, allyId);
    expect(attack.targets.choices).toEqual([spellCasterId]);
    const fill: BattleFill = {
      kind: "targetChoice",
      holeId: attack.targets.holeId,
      value: spellTargetId,
    };
    expect(
      resolveBattleSubject({
        state: away,
        subject: attack.subject,
        fills: [fill],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: AWAY_TARGET,
    });
  });

  test("leaves no space behind that another creature could cross", () => {
    const state = banish();
    const subject = {
      tag: "runtimeCommand",
      actorId: spellCasterId,
      command: "move",
    } as const;
    const walk = requireResultHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "movement",
    );
    expect(walk.factRequests).toEqual([]);
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [movementFill(walk, crossesSpaceOf(spellTargetId))],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("has a turn, on which it can only end the turn", () => {
    const state = endCurrentTurn(banish());

    expect(currentActorId(state)).toBe(spellTargetId);
    expect(actNames(state)).toEqual(["endTurn"]);
    expect(
      resolveBattleSubject({
        state,
        subject: {
          tag: "runtimeCommand",
          actorId: spellTargetId,
          command: "dropProne",
        },
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message: AWAY_ACTOR,
    });
    expect(currentActorId(endCurrentTurn(state))).toBe(spellCasterId);
  });

  test("is no longer grappled", () => {
    const session = battle({ extraTargetIds: [allyId] });
    const state = {
      ...session.state,
      grapples: [
        {
          grapplerId: allyId,
          targetId: spellTargetId,
          escapeDc: difficultyClass(12),
          reachFeet: movementFeet(5),
          hand: "left" as const,
        },
      ],
    };

    expect(
      banish(battleRuntimeSessionWithState(session, state)).grapples,
    ).toEqual([]);
  });
});

describe("What a banished creature has around it", () => {
  function auraBattle() {
    const session = battle({
      extraTargetIds: [allyId],
      targetClassLevels: [{ className: "paladin", level: 6 }],
      targetUnitRefs: [
        supportedBattleUnitRef(
          unitLibrary.requireUnit("paladin_aura_of_protection"),
        ),
      ],
    });
    return battleRuntimeSessionWithState(
      session,
      resolved(reportAuraMembers(session.state, [spellCasterId, allyId])).state,
    );
  }

  function reportAuraMembers(
    state: BattleState,
    memberIds: readonly CombatantId[],
  ) {
    const [aura] = snapshotBattle(state).emanationAuras;
    if (aura === undefined) throw new Error("Expected the Paladin's aura.");
    return resolveBattleSubject({
      state,
      subject: {
        tag: "runtimeCommand",
        actorId: spellCasterId,
        command: "reportEmanationAuraMembers",
        originId: spellTargetId,
        auraRef: aura.auraRef,
        memberIds,
      },
      fills: [],
    });
  }

  test("a creature leaves the aura it was in", () => {
    const session = auraBattle();
    const state = banish(session, allyId);

    expect(state.emanationAuraMembers).toEqual([
      expect.objectContaining({
        originId: spellTargetId,
        memberIds: [spellCasterId],
      }),
    ]);
    expect(reportAuraMembers(state, [allyId])).toMatchObject({
      tag: "invalid",
      reason: "unsupportedActOption",
      message: "An aura's members must be on the battlefield.",
    });
  });

  // Silence: the creature is Deafened "while entirely inside".
  test("a creature leaves the soundless area it was in", () => {
    const session = battle({ extraTargetIds: [allyId] });
    const silenced = silencedBy(session.state, allyId, [spellTargetId, allyId]);
    const isDeafened = (state: BattleState) =>
      hasCondition(
        combatantConditions(state, requireCombatant(state, spellTargetId)),
        "deafened",
      );
    expect(isDeafened(silenced)).toBe(true);

    const state = banish(battleRuntimeSessionWithState(session, silenced));

    expect(onlySilence(state).insideIds).toEqual([allyId]);
    expect(isDeafened(state)).toBe(false);
    expect(
      soundlessAreaPreventsDamageType(state, spellTargetId, "thunder"),
    ).toBe(false);
  });

  test("its own aura goes with it", () => {
    const state = banish(auraBattle());

    expect(state.emanationAuraMembers).toEqual([]);
    expect(snapshotBattle(state).emanationAuras).toEqual([
      expect.objectContaining({ originId: spellTargetId, active: false }),
    ]);
  });

  test("the light it holds goes with it and comes back with it", () => {
    const session = battle({
      targetSpellcasting: wizardSpellcasting({
        cantrips: [spellRecord("produce_flame")],
        preparedSpells: [],
      }),
    });
    const itsTurn = battleRuntimeSessionWithState(
      session,
      untilTurnOf(session.state, spellTargetId),
    );
    const lit = resolved(
      resolveBattleSubject({
        state: itsTurn.state,
        subject: bonusSpellAct({ session: itsTurn, spellId: "produce_flame" })
          .subject,
        fills: [],
      }),
    ).state;
    const castersTurn = untilTurnOf(lit, spellCasterId);
    const lights = snapshotBattle(castersTurn).lightEmitters;
    expect(lights).toHaveLength(1);

    const state = banish(battleRuntimeSessionWithState(session, castersTurn));
    expect(snapshotBattle(state).lightEmitters).toEqual([]);
    expect(
      snapshotBattle(breakBattleConcentration(state, spellCasterId))
        .lightEmitters,
    ).toEqual(lights);
  });
});

describe("The end of Banishment", () => {
  test.each<CreatureType>(["humanoid", "fiend"])(
    "brings a %s back when the caster stops concentrating",
    (creatureType) => {
      const session = battle({
        targetStatBlock: statBlockWithCreatureType(creatureType),
      });
      const state = breakBattleConcentration(banish(session), spellCasterId);

      expect(awayPlace(state)).toBeUndefined();
      expect(requireCombatant(state, spellTargetId).activeEffects).toEqual([]);
      expect(actNames(endCurrentTurn(state))).toContain("move");
    },
  );

  test("brings most creatures back after the full minute", () => {
    const state = afterFullDuration(banish());

    expect(awayPlace(state)).toBeUndefined();
    expect(requireCombatant(state, spellCasterId).concentration).toBeNull();
    expect(actNames(endCurrentTurn(state))).toContain("move");
  });

  test.each<CreatureType>([
    "aberration",
    "celestial",
    "elemental",
    "fey",
    "fiend",
  ])(
    "leaves a creature of type %s on another plane after the full minute",
    (creatureType) => {
      const session = battle({
        targetStatBlock: statBlockWithCreatureType(creatureType),
        extraTargetIds: [allyId],
      });
      const banished = banish(session);
      const lastRound = untilTurnOf(banished, allyId);
      expect(awayPlace(lastRound)).toBe("harmlessDemiplane");

      const state = afterFullDuration(banished);
      expect(awayPlace(state)).toBe("anotherPlane");
      expect(requireCombatant(state, spellCasterId).concentration).toBeNull();
      // Its turns pass from now on.
      expect(currentActorId(endCurrentTurn(state))).toBe(allyId);
      expect(attackAct(endCurrentTurn(state), allyId).targets.choices).toEqual([
        spellCasterId,
      ]);
    },
  );

  test("passes the turn of a creature that leaves as its turn starts", () => {
    const session = battleWithFiend(25);
    const started = untilTurnOf(session.state, spellCasterId);
    let state = banish(
      battleRuntimeSessionWithState(session, started),
      fiendId,
    );
    for (let round = 0; round < FULL_DURATION_ROUNDS - 1; round += 1) {
      state = untilTurnOf(state, fiendId);
      expect(awayPlace(state, fiendId)).toBe("harmlessDemiplane");
    }
    state = untilTurnOf(state, spellTargetId);
    const next = endCurrentTurn(state);

    expect(awayPlace(next, fiendId)).toBe("anotherPlane");
    expect(currentActorId(next)).toBe(spellCasterId);
  });
});

describe("The mechanics Banishment is admitted by", () => {
  const phase = banishmentInput.mechanics.phases[0];
  if (phase === undefined) throw new Error("Expected Banishment's save.");
  const [transport, condition] = phase.onFail.effects;

  function spellFailingTo(...effects: readonly unknown[]): SpellRecord {
    const unit = decodeUnitRecordSync({
      ...banishmentInput,
      mechanics: {
        ...banishmentInput.mechanics,
        phases: [{ ...phase, onFail: { kind: "composite", effects } }],
      },
    });
    if (unit.kind !== "spell") throw new Error("Expected a Spell record.");
    return unit;
  }

  test("accepts the record as written", () => {
    expect(
      inspectRegisteredSpellMechanicsForTest(
        spellFailingTo(transport, condition),
      ).tag,
    ).toBe("admitted");
  });

  test.each([
    [
      "no creature types that stay away",
      [{ kind: "transport_exile", destination: "demiplane" }, condition],
    ],
    ["another condition", [transport, { ...condition, condition: "charmed" }]],
    ["no condition", [transport]],
    ["a third effect", [transport, condition, transport]],
  ])("refuses a record with %s", (_, effects) => {
    const inspection = inspectRegisteredSpellMechanicsForTest(
      spellFailingTo(...effects),
    );

    expect(inspection.tag).toBe("rejected");
    if (inspection.tag !== "rejected") return;
    expect(inspection.issues).toContainEqual(
      expect.objectContaining({
        procedure: "saveGatedCondition",
        failedFact: "failedSaveEffect",
      }),
    );
  });
});
