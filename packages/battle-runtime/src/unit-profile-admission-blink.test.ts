// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L3-BLINK blink
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-turn-end-ethereal-phase
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.TURN_END_ETHEREAL_PHASE
import { DieRollResult, difficultyClass, Hp, Round } from "@dnd/shared/types";
import {
  resetDeathSaveRuntimeState,
  type DeathSaveRuntimeState,
} from "@dnd/shared-algebras/death-saves-algebra";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { SpellRecord } from "@dnd/surface/surface/types";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import blinkInput from "../../surface/content/blink.json";
import {
  abilityCheckFill,
  assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest,
  battleEffectExecutionRefForTest,
  battleProcedureExecutionRefForTest,
  battleResolutionHolesForTest,
  battleStateWithAllocatedEffectForTest,
  battleStateWithAllocatedEffectOccurrencesForTest,
  characterAttackSubjectForTest,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  curse,
  curseBattle,
  dodgeCurse,
  startCursedTurn,
} from "./bestow-curse.test-support.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import {
  BattleHoleSchema,
  BattleSnapshotSchema,
} from "./battle-reducer/battle-codecs.ts";
import {
  combatantCanSee,
  currentActorId,
} from "./battle-reducer/creature-state-leaves.ts";
import { applyBattleHitPointDamage } from "./battle-reducer/damage-apply.ts";
import {
  frightenedSourceIds,
  frightenedSourceIdsToSight,
} from "./battle-reducer/frightened-source-sight.ts";
import { resolveTurnEndEtherealPhase } from "./battle-reducer/turn-end-ethereal-phase.ts";
import {
  damageRollFillWithGroups,
  statBlockWithCreatureType,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { onlySilence, silencedBy } from "./soundless-area.test-support.ts";
import type {
  BattleFill,
  BattleResolutionResult,
  BattleRuntimeSession,
  BattleState,
  CombatantId,
} from "./index.ts";
import {
  battleAreaId,
  battleSpellEffectOccurrenceId,
  combatantId,
} from "./identity.ts";
import {
  damageTypeChoiceFill,
  directionalPersistentAreaEndTurnSaveAct,
  directionalPersistentAreaSavingThrowOutcomeFill,
  discoverBattleActCandidates,
  elapsedTimeTicks,
  endTurn,
  holeId,
  inspectRegisteredSpellMechanicsForTest,
  knownWillingSpellTargetFill,
  linkedDefenseResistanceDamageShareSpellTargetFill,
  movementFeet,
  notTakenFill,
  requireCombatant,
  requireHole,
  requireResultHole,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  snapshotBattle,
  spellAct,
  spellBattle,
  spellCasterId,
  spellRecord,
  spellTargetFill,
  spellTargetId,
  spellTargetListFill,
} from "./unit-profile-admission.test-support.ts";

const blinkUnitId = "blink";
const allyId = combatantId("blink-ally");
const AWAY_TARGET =
  "A creature that isn't on the battlefield can't be targeted or affected.";
const EMANATION_AWAY = {
  tag: "invalid",
  reason: "staleSubject",
  message: "origin-attached persistent area save is no longer available.",
};
/** Blink lasts 1 minute: the caster ends 10 turns under it. */
const DURATION_ROUNDS = 10;
const STAYS = 3;
const VANISHES = 4;

type SpellBattleInput = Parameters<typeof spellBattle>[0];

function battle(input: Partial<SpellBattleInput> = {}): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [spellRecord(blinkUnitId)],
    spellSlots: [{ spellLevel: 3, count: 2 }],
    targetAttack: null,
    ...input,
  });
}

function only<Item>(items: readonly Item[]): Item {
  const [item, ...others] = items;
  if (item === undefined || others.length > 0)
    throw new Error(`Expected one, got ${items.length}.`);
  return item;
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

function castBlink(
  session: BattleRuntimeSession = battle(),
  slotLevel = 3,
): BattleState {
  const { subject } = spellAct({ session, spellId: blinkUnitId, slotLevel });
  return resolved(
    resolveBattleSubject({ state: session.state, subject, fills: [] }),
  ).state;
}

/** Ends the current turn, which asks for the caster's roll. */
function requestRoll(state: BattleState, fills: readonly BattleFill[] = []) {
  return requireResultHole(
    endTurn({ state, actorId: currentActorId(state), fills }),
    "rolledDice",
  );
}

function rollFill(
  hole: ReturnType<typeof requestRoll>,
  face: number,
): BattleFill {
  return {
    kind: "rolledDice",
    holeId: hole.holeId,
    value: [{ results: [DieRollResult(face)] }],
  };
}

function endCastersTurn(state: BattleState, face: number): BattleState {
  return resolved(
    endTurn({
      state,
      actorId: spellCasterId,
      fills: [rollFill(requestRoll(state), face)],
    }),
  ).state;
}

function endOtherTurn(state: BattleState): BattleState {
  return resolved(endTurn({ state, actorId: currentActorId(state) })).state;
}

/** Ends the turns of the others, up to the caster's next. */
function untilCastersTurn(state: BattleState): BattleState {
  let next = state;
  while (currentActorId(next) !== spellCasterId) next = endOtherTurn(next);
  return next;
}

function awayPlace(state: BattleState, id: CombatantId = spellCasterId) {
  return snapshotBattle(state).combatants.find(
    (combatant) => combatant.combatantId === id,
  )?.awayFromBattlefield;
}

function effectKinds(state: BattleState): readonly string[] {
  return requireCombatant(state, spellCasterId).activeEffects.map(
    ({ kind }) => kind,
  );
}

function attackTargets(state: BattleState, actorId: CombatantId) {
  const subject = characterAttackSubjectForTest(
    state,
    actorId,
    "Unarmed Strike",
  );
  const request = resolveBattleSubject({ state, subject, fills: [] });
  return { subject, targets: requireResultHole(request, "targetChoice") };
}

describe("Blink casting", () => {
  test("puts a one-minute spell on the caster and asks nothing", () => {
    const session = battle();
    const act = spellAct({ session, spellId: blinkUnitId, slotLevel: 3 });
    expect(act.initialHoles).toEqual([]);

    const state = castBlink(session);
    expect(requireCombatant(state, spellCasterId)).toMatchObject({
      concentration: null,
      activeEffects: [
        {
          kind: "turnEndEtherealPhase",
          phaseRoll: { expr: { dice: 1, dieSize: 6 }, phasesOnAtLeast: 4 },
          expiresAt: {
            kind: "duration",
            durationTicks: elapsedTimeTicks(DURATION_ROUNDS),
          },
        },
      ],
    });
    expect(awayPlace(state)).toBeUndefined();
  });

  test("takes no fill", () => {
    const session = battle();
    const { subject } = spellAct({
      session,
      spellId: blinkUnitId,
      slotLevel: 3,
    });
    const roll = rollFill(requestRoll(castBlink(session)), VANISHES);

    expect(
      resolveBattleSubject({ state: session.state, subject, fills: [roll] }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("a second casting replaces the first", () => {
    const session = battle();
    const nextTurn = untilCastersTurn(
      endCastersTurn(castBlink(session), STAYS),
    );
    const state = castBlink(battleRuntimeSessionWithState(session, nextTurn));

    expect(requireCombatant(state, spellCasterId).activeEffects).toMatchObject([
      {
        kind: "turnEndEtherealPhase",
        expiresAt: { durationTicks: elapsedTimeTicks(DURATION_ROUNDS) },
      },
    ]);
  });
});

const firstInOrder = combatantId("blink-first-in-order");

/**
 * The caster's turn number `turn` under the spell, with somebody ahead of it in
 * the round, where the minute runs out before the caster's turn.
 */
function castsBehindAnother(
  turn: number,
  input: Partial<SpellBattleInput> = {},
): BattleRuntimeSession {
  const ahead = battle({
    ...input,
    statBlockTargets: [
      {
        combatantId: firstInOrder,
        statBlock: statBlockWithCreatureType("humanoid"),
        initiative: 25,
      },
    ],
  });
  expect(currentActorId(ahead.state)).toBe(firstInOrder);
  let state = castBlink(
    battleRuntimeSessionWithState(ahead, untilCastersTurn(ahead.state)),
  );
  for (let ended = 1; ended < turn; ended += 1)
    state = untilCastersTurn(endCastersTurn(state, STAYS));
  return battleRuntimeSessionWithState(ahead, state);
}

function untilFirstTurn(state: BattleState): BattleState {
  let next = state;
  while (currentActorId(next) !== firstInOrder) next = endOtherTurn(next);
  return next;
}

describe("The roll at the end of the caster's turn", () => {
  test("is a d6 that belongs to the spell", () => {
    const hole = requestRoll(castBlink());

    expect(hole).toMatchObject({
      label: "Vanish to the Ethereal Plane on 4 or higher (1d6)",
      turnEndEtherealPhase: {
        targetId: spellCasterId,
        sourceCombatantId: spellCasterId,
        roll: { expr: { dice: 1, dieSize: 6 }, phasesOnAtLeast: 4 },
      },
    });
    expect(Schema.is(BattleHoleSchema)(hole)).toBe(true);
  });

  test.each([
    [1, undefined],
    [STAYS, undefined],
    [VANISHES, "etherealPlane"],
    [6, "etherealPlane"],
  ])("on a %i leaves the caster %s", (face, place) => {
    const state = endCastersTurn(castBlink(), face);

    expect(currentActorId(state)).toBe(spellTargetId);
    expect(awayPlace(state)).toBe(place);
    expect(Schema.is(BattleSnapshotSchema)(snapshotBattle(state))).toBe(true);
  });

  test("isn't made at the end of anyone else's turn", () => {
    const state = endCastersTurn(castBlink(), STAYS);

    expect(currentActorId(endOtherTurn(state))).toBe(spellCasterId);
  });

  test("is refused off the die, twice, or beside a fill of nothing", () => {
    const state = castBlink();
    const hole = requestRoll(state);
    const end = (...fills: readonly BattleFill[]) =>
      endTurn({ state, actorId: spellCasterId, fills });
    const good = rollFill(hole, VANISHES);
    const twoDice: BattleFill = {
      kind: "rolledDice",
      holeId: hole.holeId,
      value: [{ results: [DieRollResult(2), DieRollResult(3)] }],
    };

    expect(end(twoDice)).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });
    expect(end(good, good)).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "The roll at the end of the turn is made once.",
    });
    expect(
      end(good, { ...good, holeId: holeId("blink-unrelated") }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("comes after the turn's other saves", () => {
    const session = battle({
      targetSpellcasting: wizardSpellcasting({
        cantrips: [],
        preparedSpells: [spellRecord("hold_person")],
        spellSlots: [{ spellLevel: 2, count: 1 }],
      }),
    });
    const targetsTurn = endCastersTurn(castBlink(session), STAYS);
    const held = untilCastersTurn(
      castAtCaster(
        battleRuntimeSessionWithState(session, targetsTurn),
        "hold_person",
        2,
      ),
    );

    const saveHole = requireResultHole(
      endTurn({ state: held, actorId: spellCasterId }),
      "savingThrowOutcome",
    );
    const save = savingThrowOutcomeFill(saveHole, [
      { targetId: spellCasterId, succeeded: false, withoutRoll: true },
    ]);
    const roll = rollFill(requestRoll(held, [save]), VANISHES);
    const state = resolved(
      endTurn({ state: held, actorId: spellCasterId, fills: [save, roll] }),
    ).state;

    expect(awayPlace(state)).toBe("etherealPlane");
    // A spell on the caster goes on while it is away.
    expect(
      snapshotBattle(state).combatants.find(
        ({ combatantId: id }) => id === spellCasterId,
      )?.conditions,
    ).toContain("paralyzed");
  });

  test("comes after the damage that ends with the turn", () => {
    const burning = burningCastersTurn(40);
    const damage = laterAcidDamage(burning);
    const roll = rollFill(requestRoll(burning, [damage]), VANISHES);
    const state = resolved(
      endTurn({
        state: burning,
        actorId: spellCasterId,
        fills: [damage, roll],
      }),
    ).state;

    // 10 when the acid hit, 5 as the turn ends.
    expect(Number(requireCombatant(state, spellCasterId).hp)).toBe(25);
    expect(awayPlace(state)).toBe("etherealPlane");
  });

  test.each([
    { others: "a living foe", foeIsDead: false, next: spellTargetId },
    { others: "nobody else alive", foeIsDead: true, next: spellCasterId },
  ])(
    "isn't made by a caster that damage kills, with $others",
    ({ foeIsDead, next }) => {
      const burning = burningCastersTurn(12);
      const state = foeIsDead
        ? atZeroHitPoints(burning, spellTargetId, { tag: "dead" })
        : burning;
      const damage = laterAcidDamage(state, 4);
      const ended = resolved(
        endTurn({ state, actorId: spellCasterId, fills: [damage] }),
      ).state;

      expect(requireCombatant(ended, spellCasterId)).toMatchObject({
        hp: 0,
        zeroHpLifecycle: { deathSaves: { tag: "dead" } },
      });
      expect(awayPlace(ended)).toBeUndefined();
      expect(currentActorId(ended)).toBe(next);
    },
  );

  test("is made by a dying caster, and not by a dead one", () => {
    const state = castBlink();
    const turn = { actorId: spellCasterId, round: state.initiative.round };

    expect(
      resolveTurnEndEtherealPhase(
        atZeroHitPoints(state, spellCasterId, resetDeathSaveRuntimeState()),
        turn,
        [],
      ).tag,
    ).toBe("needsRoll");
    expect(
      resolveTurnEndEtherealPhase(
        atZeroHitPoints(state, spellCasterId, { tag: "dead" }),
        turn,
        [],
      ).tag,
    ).toBe("notDue");
  });

  test("is made ten times, and the last can still take the caster away", () => {
    // The caster is first in the round, so its turn and the minute's end meet.
    let state = castBlink();
    for (let turn = 1; turn < DURATION_ROUNDS; turn += 1) {
      state = untilCastersTurn(endCastersTurn(state, STAYS));
      expect(effectKinds(state)).toEqual(["turnEndEtherealPhase"]);
    }
    const lastAway = endCastersTurn(state, VANISHES);
    expect(awayPlace(lastAway)).toBe("etherealPlane");

    const after = untilCastersTurn(lastAway);
    expect(awayPlace(after)).toBeUndefined();
    expect(effectKinds(after)).toEqual([]);
    expect(currentActorId(endOtherTurn(after))).toBe(spellTargetId);
  });

  test("keeps the caster away past a round's end while the spell lasts", () => {
    const state = untilFirstTurn(
      endCastersTurn(castsBehindAnother(DURATION_ROUNDS - 1).state, VANISHES),
    );
    expect(effectKinds(state)).toEqual(["turnEndEtherealPhase"]);
    expect(awayPlace(state)).toBe("etherealPlane");

    const back = endOtherTurn(state);
    expect(currentActorId(back)).toBe(spellCasterId);
    expect(awayPlace(back)).toBeUndefined();
    expect(effectKinds(back)).toEqual(["turnEndEtherealPhase"]);
  });

  test("brings the caster back as the minute ends, before its turn", () => {
    const away = endCastersTurn(
      castsBehindAnother(DURATION_ROUNDS).state,
      VANISHES,
    );
    expect(currentActorId(away)).toBe(spellTargetId);
    expect(awayPlace(away)).toBe("etherealPlane");
    expect(attackTargets(away, spellTargetId).targets.choices).toEqual([
      firstInOrder,
    ]);

    const back = untilFirstTurn(away);
    expect(awayPlace(back)).toBeUndefined();
    expect(effectKinds(back)).toEqual([]);
    expect(combatantCanSee(back, spellTargetId, spellCasterId)).toBe(true);
    // The caster's turn asks no roll any more.
    const targetsTurn = endOtherTurn(endOtherTurn(back));
    expect(currentActorId(targetsTurn)).toBe(spellTargetId);
    expect(attackTargets(targetsTurn, spellTargetId).targets.choices).toEqual([
      spellCasterId,
      firstInOrder,
    ]);
  });
  test("brings a caster that ends the round back at once", () => {
    const lastTurnOfRound = (turn: number) =>
      atZeroHitPoints(castsBehindAnother(turn).state, spellTargetId, {
        tag: "dead",
      });
    const away = endCastersTurn(lastTurnOfRound(DURATION_ROUNDS - 1), VANISHES);
    expect(currentActorId(away)).toBe(firstInOrder);
    expect(awayPlace(away)).toBe("etherealPlane");

    // The last turn of the minute and the last round of the spell end together.
    const back = endCastersTurn(lastTurnOfRound(DURATION_ROUNDS), VANISHES);
    expect(currentActorId(back)).toBe(firstInOrder);
    expect(awayPlace(back)).toBeUndefined();
    expect(effectKinds(back)).toEqual([]);
  });
});

function atZeroHitPoints(
  state: BattleState,
  id: CombatantId,
  deathSaves: DeathSaveRuntimeState,
): BattleState {
  const combatant = requireCombatant(state, id);
  return {
    ...state,
    combatants: new Map(state.combatants).set(id, {
      ...combatant,
      hp: Hp(0),
      zeroHpLifecycle: { policy: "usesDeathSavingThrows", deathSaves },
    } as typeof combatant),
  };
}

/**
 * The turn of a blinking caster that Vitriolic Sphere has burned for 10, and
 * will burn again as this turn ends.
 */
function burningCastersTurn(casterHp: number): BattleState {
  const session = battle({
    casterHp,
    casterMaxHp: casterHp,
    targetSpellcasting: wizardSpellcasting({
      cantrips: [],
      preparedSpells: [spellRecord("vitriolic_sphere")],
      spellSlots: [{ spellLevel: 4, count: 1 }],
    }),
  });
  const state = endCastersTurn(castBlink(session), STAYS);
  const { subject, initialHoles } = spellAct({
    session: battleRuntimeSessionWithState(session, state),
    spellId: "vitriolic_sphere",
    slotLevel: 4,
  });
  const save = savingThrowOutcomeFill(
    requireHole(initialHoles, "savingThrowOutcome"),
    [{ targetId: spellCasterId, succeeded: false, withoutRoll: true }],
  );
  const damage = damageRollFillWithGroups(
    requireResultHole(
      resolveBattleSubject({ state, subject, fills: [save] }),
      "rolledDice",
    ),
    [[1, 1, 1, 1, 1, 1, 1, 1, 1, 1]],
  );
  return untilCastersTurn(
    resolved(resolveBattleSubject({ state, subject, fills: [save, damage] }))
      .state,
  );
}

/** The 5d4 as the caster's turn ends, each die showing `face`. */
function laterAcidDamage(state: BattleState, face = 1): BattleFill {
  const hole = requestRoll(state);
  expect(hole).toHaveProperty("spellTurnEndDamage");
  return damageRollFillWithGroups(hole, [Array(5).fill(face)]);
}

/** The creature whose turn it is casts a one-save spell at the caster. */
function castAtCaster(
  session: BattleRuntimeSession,
  spellId: string,
  slotLevel: number,
): BattleState {
  const act = spellAct({ session, spellId, slotLevel });
  const targets = spellTargetListFill(
    requireHole(act.initialHoles, "spellTargetList"),
    spellTargetId,
    spellId,
    [spellCasterId],
  );
  const pending = resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [targets],
  });
  return resolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        targets,
        savingThrowOutcomeFill(
          requireResultHole(pending, "savingThrowOutcome"),
          [{ targetId: spellCasterId, succeeded: false, withoutRoll: true }],
        ),
      ],
    }),
  ).state;
}

describe("A caster on the Ethereal Plane", () => {
  test("can't be attacked until it is back", () => {
    const session = battle({ extraTargetIds: [allyId] });
    const state = endCastersTurn(castBlink(session), VANISHES);
    const attack = attackTargets(state, spellTargetId);

    expect(attack.targets.choices).toEqual([allyId]);
    expect(
      resolveBattleSubject({
        state,
        subject: attack.subject,
        fills: [
          {
            kind: "targetChoice",
            holeId: attack.targets.holeId,
            value: spellCasterId,
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: AWAY_TARGET,
    });
    const back = untilCastersTurn(state);
    expect(awayPlace(back)).toBeUndefined();
    expect(attackTargets(back, spellCasterId).targets.choices).toEqual([
      spellTargetId,
      allyId,
    ]);
    expect(
      discoverBattleActCandidates(back).map(({ subject }) =>
        subject.tag === "runtimeCommand" ? subject.command : subject.tag,
      ),
    ).toContain("move");
  });

  test("is no longer grappled, nor grapples", () => {
    const session = battle({ extraTargetIds: [allyId] });
    const cast = castBlink(session);
    const grapple = (grapplerId: CombatantId, targetId: CombatantId) => ({
      grapplerId,
      targetId,
      escapeDc: difficultyClass(12),
      reachFeet: movementFeet(5),
      hand: "left" as const,
    });
    const state = {
      ...cast,
      grapples: [
        grapple(spellTargetId, spellCasterId),
        grapple(spellCasterId, allyId),
      ],
    };

    expect(endCastersTurn(state, STAYS).grapples).toHaveLength(2);
    expect(endCastersTurn(state, VANISHES).grapples).toEqual([]);
  });

  test("is seen by nobody but a creature that sees the Ethereal Plane", () => {
    const session = battle({
      extraTargetIds: [allyId],
      targetSpellcasting: wizardSpellcasting({
        cantrips: [],
        preparedSpells: [spellRecord("see_invisibility")],
        spellSlots: [{ spellLevel: 2, count: 1 }],
      }),
    });
    const targetsTurn = endCastersTurn(castBlink(session), STAYS);
    const seeing = resolved(
      resolveBattleSubject({
        state: targetsTurn,
        subject: spellAct({
          session: battleRuntimeSessionWithState(session, targetsTurn),
          spellId: "see_invisibility",
          slotLevel: 2,
        }).subject,
        fills: [],
      }),
    ).state;
    const castersTurn = untilCastersTurn(seeing);
    expect(combatantCanSee(castersTurn, allyId, spellCasterId)).toBe(true);

    const state = endCastersTurn(castersTurn, VANISHES);
    expect(combatantCanSee(state, allyId, spellCasterId)).toBe(false);
    expect(combatantCanSee(state, spellTargetId, spellCasterId)).toBe(true);
    // Seen, but still out of reach.
    expect(attackTargets(state, spellTargetId).targets.choices).toEqual([
      allyId,
    ]);
  });

  test("is no longer inside a Silence", () => {
    const state = silencedBy(castBlink(), spellTargetId, [
      spellCasterId,
      spellTargetId,
    ]);
    const inside = (after: BattleState) => onlySilence(after).insideIds;

    expect(inside(endCastersTurn(state, STAYS))).toEqual([
      spellCasterId,
      spellTargetId,
    ]);
    expect(inside(endCastersTurn(state, VANISHES))).toEqual([spellTargetId]);
  });

  test("takes its own Emanation along", () => {
    const session = battle({
      preparedSpells: [
        spellRecord(blinkUnitId),
        spellRecord("spirit_guardians"),
      ],
    });
    const guarded = castSpiritGuardians(session);
    const castersTurn = untilCastersTurn(endOtherTurn(guarded));
    const blinking = castBlink(
      battleRuntimeSessionWithState(session, castersTurn),
    );

    expect(turnEndInArea(endCastersTurn(blinking, STAYS)).tag).toBe(
      "needsHoles",
    );
    const away = endCastersTurn(blinking, VANISHES);
    expect(turnEndInArea(away)).toMatchObject(EMANATION_AWAY);
    // The caster still concentrates on it, and it is there again on its return.
    expect(
      requireCombatant(untilCastersTurn(away), spellCasterId).concentration,
    ).not.toBeNull();
    const stays = endCastersTurn(untilCastersTurn(away), STAYS);
    expect(turnEndInArea(stays).tag).toBe("needsHoles");
  });

  test("leaves a Wall of Fire burning", () => {
    const session = battle({
      preparedSpells: [spellRecord(blinkUnitId), spellRecord("wall_of_fire")],
      spellSlots: [
        { spellLevel: 3, count: 1 },
        { spellLevel: 4, count: 1 },
      ],
    });
    const act = spellAct({ session, spellId: "wall_of_fire", slotLevel: 4 });
    const walled = resolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          {
            kind: "spellAreaChoice",
            holeId: requireHole(act.initialHoles, "spellAreaChoice").holeId,
            value: {
              kind: "anchoredPointOriginWallArea",
              areaId: battleAreaId("blink-wall-of-fire"),
              originAnchor: { kind: "tableSelectedPoint" },
            },
          },
        ],
      }),
    ).state;
    const castersTurn = untilCastersTurn(endOtherTurn(walled));
    const blinking = castBlink(
      battleRuntimeSessionWithState(session, castersTurn),
    );
    const away = endCastersTurn(blinking, VANISHES);

    expect(awayPlace(away)).toBe("etherealPlane");
    expect(turnEndInArea(away).tag).toBe("needsHoles");
  });

  test("takes its Gust of Wind along", () => {
    const gust = spellBattle({
      preparedSpells: [spellRecord(blinkUnitId), spellRecord("gust_of_wind")],
      spellSlots: [
        { spellLevel: 2, count: 1 },
        { spellLevel: 3, count: 1 },
      ],
      targetAttack: null,
    });
    const { subject, initialHoles } = spellAct({
      session: gust,
      spellId: "gust_of_wind",
      slotLevel: 2,
    });
    const line = directionalPersistentAreaSavingThrowOutcomeFill(
      requireHole(initialHoles, "savingThrowOutcome"),
      [],
    );
    const blowing = resolved(
      resolveBattleSubject({ state: gust.state, subject, fills: [line] }),
    ).state;
    const blinking = blinksNext(gust, endOtherTurn(blowing));

    // The target ends its turn in the Line, if there is one.
    const { subject: lineSave } = directionalPersistentAreaEndTurnSaveAct(
      endCastersTurn(blinking, STAYS),
    );
    const away = endCastersTurn(blinking, VANISHES);
    expect(
      resolveBattleSubject({ state: away, subject: lineSave, fills: [] }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
    expect(() => directionalPersistentAreaEndTurnSaveAct(away)).toThrow();
    // The caster still concentrates on it, and it blows again on its return.
    const stays = endCastersTurn(untilCastersTurn(away), STAYS);
    expect(directionalPersistentAreaEndTurnSaveAct(stays).subject).toEqual(
      lineSave,
    );
  });

  test("takes no share of the damage its Warding Bond is for", () => {
    const session = battle({
      preparedSpells: [spellRecord(blinkUnitId), spellRecord("warding_bond")],
      spellSlots: [
        { spellLevel: 2, count: 1 },
        { spellLevel: 3, count: 1 },
      ],
    });
    const { subject, initialHoles } = spellAct({
      session,
      spellId: "warding_bond",
      slotLevel: 2,
    });
    const target = linkedDefenseResistanceDamageShareSpellTargetFill(
      requireHole(initialHoles, "targetChoice"),
      "warding_bond",
      spellCasterId,
      spellTargetId,
    );
    const bonded = resolved(
      resolveBattleSubject({ state: session.state, subject, fills: [target] }),
    ).state;
    const blinking = blinksNext(session, endOtherTurn(bonded));
    const hitPointsLost = (state: BattleState) => {
      const damaged = applyBattleHitPointDamage({
        saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
        state,
        target: requireCombatant(state, spellTargetId),
        damageAmount: 4,
        damageTypes: ["slashing"],
        deathFailuresAtZeroHp: 1,
      });
      return [spellTargetId, spellCasterId].map(
        (id) =>
          Number(requireCombatant(state, id).hp) -
          Number(requireCombatant(damaged, id).hp),
      );
    };

    expect(hitPointsLost(endCastersTurn(blinking, STAYS))).toEqual([4, 4]);
    const away = endCastersTurn(blinking, VANISHES);
    expect(hitPointsLost(away)).toEqual([4, 0]);
    expect(hitPointsLost(untilCastersTurn(away))).toEqual([4, 4]);
  });

  test("is out of sight of a creature that its Fear frightens", () => {
    const session = battle({
      preparedSpells: [spellRecord(blinkUnitId), spellRecord("fear")],
      targetHp: 50,
      targetMaxHp: 50,
    });
    const castersTurn = untilCastersTurn(
      endCastersTurn(castBlink(session), STAYS),
    );
    const { subject, initialHoles } = spellAct({
      session: battleRuntimeSessionWithState(session, castersTurn),
      spellId: "fear",
      slotLevel: 3,
    });
    const failed = savingThrowOutcomeFill(
      requireHole(initialHoles, "savingThrowOutcome"),
      [{ targetId: spellTargetId, succeeded: false, withoutRoll: true }],
    );
    const feared = resolved(
      resolveBattleSubject({ state: castersTurn, subject, fills: [failed] }),
    ).state;
    const here = endCastersTurn(feared, STAYS);
    const away = endCastersTurn(feared, VANISHES);
    const saveAtTurnEnd = (state: BattleState) =>
      requireResultHole(
        endTurn({ state: standsStill(state), actorId: spellTargetId }),
        "savingThrowOutcome",
      );
    const RULING = {
      conditionEndTurnSave: { onlyWithoutLineOfSightToSource: true },
    };

    expect(frightenedSourceIdsToSight(here, spellTargetId)).toEqual([
      spellCasterId,
    ]);
    expect(saveAtTurnEnd(here)).toMatchObject(RULING);
    expect(frightenedSourceIdsToSight(away, spellTargetId)).toEqual([]);
    expect(saveAtTurnEnd(away)).not.toMatchObject(RULING);
    // Its save needs no ruling: a success ends the fear.
    const free = resolved(
      endTurn({
        state: standsStill(away),
        actorId: spellTargetId,
        fills: [
          savingThrowOutcomeFill(saveAtTurnEnd(away), [
            { targetId: spellTargetId, succeeded: true, withoutRoll: true },
          ]),
        ],
      }),
    ).state;
    expect(frightenedSourceIds(free, spellTargetId)).toEqual([]);

    // The table still rules for a creature that sees the Ethereal Plane.
    const seeing = seesInvisible(away, spellTargetId);
    expect(frightenedSourceIdsToSight(seeing, spellTargetId)).toEqual([
      spellCasterId,
    ]);
    expect(saveAtTurnEnd(seeing)).toMatchObject(RULING);
  });

  test("leaves an ally's aura, and is not in it on its return", () => {
    const session = battle({
      extraTargetIds: [allyId],
      extraTargetSpellcasting: wizardSpellcasting({
        cantrips: [],
        preparedSpells: [spellRecord("aura_of_life")],
        spellSlots: [{ spellLevel: 4, count: 1 }],
      }),
    });
    const alliesTurn = endOtherTurn(endCastersTurn(castBlink(session), STAYS));
    expect(currentActorId(alliesTurn)).toBe(allyId);
    const aura = resolved(
      resolveBattleSubject({
        state: alliesTurn,
        subject: spellAct({
          session: battleRuntimeSessionWithState(session, alliesTurn),
          spellId: "aura_of_life",
          slotLevel: 4,
        }).subject,
        fills: [],
      }),
    ).state;
    const auraRef = snapshotBattle(aura).emanationAuras[0]?.auraRef;
    if (auraRef === undefined) throw new Error("Expected the ally's aura.");
    const joined = resolved(
      resolveBattleSubject({
        state: aura,
        subject: {
          tag: "runtimeCommand",
          actorId: allyId,
          command: "reportEmanationAuraMembers",
          originId: allyId,
          auraRef,
          memberIds: [spellCasterId],
        },
        fills: [],
      }),
    ).state;
    const castersTurn = untilCastersTurn(joined);

    expect(
      endCastersTurn(castersTurn, STAYS).emanationAuraMembers,
    ).toMatchObject([{ originId: allyId, memberIds: [spellCasterId] }]);
    const away = endCastersTurn(castersTurn, VANISHES);
    expect(away.emanationAuraMembers).toEqual([]);
    // The table says so again if the caster comes back inside it.
    expect(untilCastersTurn(away).emanationAuraMembers).toEqual([]);
  });

  test("makes the save that its next turn starts with", () => {
    const session = curseBattle({
      targetSpellcasting: wizardSpellcasting({
        cantrips: [],
        preparedSpells: [spellRecord(blinkUnitId)],
        spellSlots: [{ spellLevel: 3, count: 1 }],
      }),
    });
    const cursed = startCursedTurn(curse(session, dodgeCurse).state, true);
    const blinking = castBlink(battleRuntimeSessionWithState(session, cursed));
    const away = resolved(
      endTurn({
        state: blinking,
        actorId: spellTargetId,
        fills: [rollFill(requestRoll(blinking), VANISHES)],
      }),
    ).state;
    expect(awayPlace(away, spellTargetId)).toBe("etherealPlane");

    const nextTurn = startCursedTurn(away, false);
    expect(currentActorId(nextTurn)).toBe(spellTargetId);
    expect(requireCombatant(nextTurn, spellTargetId).dodging).toBe(true);
  });

  test("is no enemy near a creature that shoots", () => {
    const session = battle({
      extraTargetIds: [allyId],
      targetSpellcasting: wizardSpellcasting({
        cantrips: [spellRecord("ray_of_frost")],
        preparedSpells: [],
        spellSlots: [],
      }),
    });
    const shotRollMode = (state: BattleState) => {
      const { subject, initialHoles } = spellAct({
        session: battleRuntimeSessionWithState(session, state),
        spellId: "ray_of_frost",
      });
      const fill = spellTargetFill(
        requireHole(initialHoles, "targetChoice"),
        "ray_of_frost",
        spellTargetId,
        allyId,
      );
      const besideTheCaster = {
        ...fill,
        spatialFacts: fill.spatialFacts?.map((fact) =>
          fact.kind === "rangedAttackEnemyProximity"
            ? {
                ...fact,
                enemies: [
                  {
                    enemyId: spellCasterId,
                    distanceFeet: movementFeet(5),
                    enemyCanSeeAttacker: true,
                  },
                ],
              }
            : fact,
        ),
      } as typeof fill;
      return requireResultHole(
        resolveBattleSubject({ state, subject, fills: [besideTheCaster] }),
        "attackRoll",
      ).rollMode;
    };
    const cast = castBlink(session);

    expect(shotRollMode(endCastersTurn(cast, STAYS))).toBe("disadvantage");
    expect(shotRollMode(endCastersTurn(cast, VANISHES))).toBeUndefined();
  });

  test("isn't moved by the one who levitates it", () => {
    const session = battle({
      targetSpellcasting: wizardSpellcasting({
        cantrips: [],
        preparedSpells: [spellRecord("levitate")],
        spellSlots: [{ spellLevel: 2, count: 1 }],
      }),
    });
    const levitated = untilCastersTurn(
      levitateCaster(
        battleRuntimeSessionWithState(
          session,
          endCastersTurn(castBlink(session), STAYS),
        ),
      ),
    );
    const altitudeControl = (state: BattleState) =>
      discoverBattleActCandidates(state).find(
        ({ subject }) =>
          subject.tag === "runtimeCommand" &&
          subject.command === "controlledVerticalSuspensionAltitudeControl",
      );

    const control = altitudeControl(endCastersTurn(levitated, STAYS));
    if (control === undefined) throw new Error("Expected the altitude act.");
    const away = endCastersTurn(levitated, VANISHES);
    expect(altitudeControl(away)).toBeUndefined();
    expect(
      resolveBattleSubject({
        state: away,
        subject: control.subject,
        fills: [],
      }).tag,
    ).toBe("invalid");
  });

  const againstBanishment = {
    targetSpellcasting: wizardSpellcasting({
      cantrips: [],
      preparedSpells: [spellRecord("banishment")],
      spellSlots: [{ spellLevel: 4, count: 1 }],
    }),
  };

  test("that is banished too goes back to the demiplane, not the fight", () => {
    const session = battle(againstBanishment);
    const targetsTurn = endCastersTurn(castBlink(session), STAYS);
    const banished = castAtCaster(
      battleRuntimeSessionWithState(session, targetsTurn),
      "banishment",
      4,
    );
    expect(awayPlace(banished)).toBe("harmlessDemiplane");

    const phased = endCastersTurn(untilCastersTurn(banished), VANISHES);
    expect(awayPlace(phased)).toBe("etherealPlane");
    expect(awayPlace(untilCastersTurn(phased))).toBe("harmlessDemiplane");
  });

  test("that is banished too is in the demiplane when the minute ends", () => {
    const session = castsBehindAnother(DURATION_ROUNDS - 1, againstBanishment);
    const banished = castAtCaster(
      battleRuntimeSessionWithState(
        session,
        endCastersTurn(session.state, STAYS),
      ),
      "banishment",
      4,
    );
    const phased = endCastersTurn(untilCastersTurn(banished), VANISHES);
    expect(awayPlace(phased)).toBe("etherealPlane");
    expect(awayPlace(untilFirstTurn(phased))).toBe("harmlessDemiplane");
  });
});

/** The target lifts the caster 10 feet with Levitate. */
function levitateCaster(session: BattleRuntimeSession): BattleState {
  const { state } = session;
  const { subject, initialHoles } = spellAct({
    session,
    spellId: "levitate",
    slotLevel: 2,
  });
  const target = spellTargetFill(
    requireHole(initialHoles, "targetChoice"),
    "levitate",
    spellTargetId,
    spellCasterId,
  );
  const save = savingThrowOutcomeFill(
    requireResultHole(
      resolveBattleSubject({ state, subject, fills: [target] }),
      "savingThrowOutcome",
    ),
    [{ targetId: spellCasterId, succeeded: false, withoutRoll: true }],
  );
  const rise = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [target, save] }),
    "controlledVerticalSuspensionInitialRise",
  );
  return resolved(
    resolveBattleSubject({
      state,
      subject,
      fills: [
        target,
        save,
        {
          kind: rise.kind,
          holeId: rise.holeId,
          value: { distanceFeet: movementFeet(10) },
        },
      ],
    }),
  ).state;
}

test("a banished creature makes the save that its next turn starts with", () => {
  const session = battle({
    targetSpellcasting: wizardSpellcasting({
      cantrips: [],
      preparedSpells: [spellRecord("banishment")],
      spellSlots: [{ spellLevel: 4, count: 1 }],
    }),
  });
  const banished = castAtCaster(
    battleRuntimeSessionWithState(
      session,
      endCastersTurn(castBlink(session), STAYS),
    ),
    "banishment",
    4,
  );
  const transport = requireCombatant(
    banished,
    spellCasterId,
  ).activeEffects.find((effect) => effect.kind === "condition");
  if (transport?.kind !== "condition" || transport.transport === undefined)
    throw new Error("Expected Banishment's transport.");
  const state = battleStateWithAllocatedEffectForTest({
    state: banished,
    ownerId: spellCasterId,
    effect: {
      kind: "spellTurnStartDamageAndSave",
      source: "turnBoundaryEffectLifecycle",
      sourceProcedureRef: transport.sourceProcedureRef,
      sourceCombatantId: spellTargetId,
      damage: { expr: { dice: 1, dieSize: 6 }, damageType: "fire" },
      save: {
        ability: "con",
        dc: { kind: "caster_spell_save_dc" },
        successEnds: "spell",
      },
      castOn: { actorId: spellTargetId, round: Round(1) },
      expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
    },
  });
  const end = (...fills: readonly BattleFill[]) =>
    endTurn({ state, actorId: spellTargetId, fills });
  const damage = damageRollFillWithGroups(
    requireResultHole(end(), "rolledDice"),
    [[1]],
  );
  const save = savingThrowOutcomeFill(
    requireResultHole(end(damage), "savingThrowOutcome"),
    [{ targetId: spellCasterId, succeeded: false, withoutRoll: true }],
  );

  const nextTurn = resolved(end(damage, save)).state;
  expect(currentActorId(nextTurn)).toBe(spellCasterId);
  expect(awayPlace(nextTurn)).toBe("harmlessDemiplane");
});

/** The caster's next turn, on which it casts Blink. */
function blinksNext(
  session: BattleRuntimeSession,
  state: BattleState,
): BattleState {
  return castBlink(
    battleRuntimeSessionWithState(session, untilCastersTurn(state)),
  );
}

/** The frightened creature has nowhere to run to. */
function standsStill(state: BattleState): BattleState {
  const flight = discoverBattleActCandidates(state).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "executeCompelledFlee",
  );
  if (flight === undefined) throw new Error("Expected a flight.");
  const { subject, initialHoles } = flight;
  const stays = notTakenFill(requireHole(initialHoles, "movement"));
  return resolved(resolveBattleSubject({ state, subject, fills: [stays] }))
    .state;
}

function seesInvisible(state: BattleState, id: CombatantId): BattleState {
  const creature = requireCombatant(state, id);
  return {
    ...state,
    combatants: new Map(state.combatants).set(id, {
      ...creature,
      activeEffects: [
        ...creature.activeEffects,
        {
          kind: "seeInvisibleAndEthereal",
          effectRef: battleEffectExecutionRefForTest("blink-sees"),
          sourceProcedureRef: battleProcedureExecutionRefForTest("blink-sees"),
          sourceCombatantId: id,
          expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(600) },
        },
      ],
    }),
  };
}

function castSpiritGuardians(session: BattleRuntimeSession): BattleState {
  const { state } = session;
  const { subject, initialHoles } = spellAct({
    session,
    spellId: "spirit_guardians",
    slotLevel: 3,
  });
  const area: BattleFill = {
    kind: "spellAreaChoice",
    holeId: requireHole(initialHoles, "spellAreaChoice").holeId,
    value: {
      kind: "casterDesignatedSelfEmanationArea",
      areaId: battleAreaId("blink-spirit-guardians"),
      unaffectedCreatureIds: [],
    },
  };
  const pending = resolveBattleSubject({ state, subject, fills: [area] });
  return resolved(
    resolveBattleSubject({
      state,
      subject,
      fills: [
        area,
        damageTypeChoiceFill(
          requireResultHole(pending, "damageTypeChoice"),
          "radiant",
        ),
      ],
    }),
  ).state;
}

/** The table reports that the target ends its turn in the caster's area. */
function turnEndInArea(state: BattleState): BattleResolutionResult {
  const effect = requireCombatant(state, spellCasterId).activeEffects.find(
    (candidate) => candidate.kind === "persistentAreaSaveDamage",
  );
  if (effect === undefined) throw new Error("Expected the caster's area.");
  return resolveBattleSubject({
    state,
    subject: {
      tag: "runtimeCommand",
      actorId: spellTargetId,
      command: "persistentAreaSaveDamageSave",
      areaMembershipTrigger: {
        kind: "turnEndInArea",
        areaId: effect.areaId,
        effectRef: effect.effectRef,
      },
    },
    fills: [],
  });
}

describe("Dispel Magic", () => {
  /** Blink on its caster, on the turn of a creature that can dispel it. */
  function blinkBeforeDispeller(slotLevel: 3 | 4, face: number): BattleState {
    const session = battle({
      spellSlots: [{ spellLevel: slotLevel, count: 1 }],
      targetSpellcasting: wizardSpellcasting({
        cantrips: [],
        preparedSpells: [spellRecord("dispel_magic")],
        spellSlots: [{ spellLevel: 3, count: 1 }],
      }),
    });
    return endCastersTurn(castBlink(session, slotLevel), face);
  }

  /** The target's Dispel Magic, a step at a time. */
  function dispelling(state: BattleState) {
    const { subject } = only(
      discoverBattleActCandidates(state).filter(
        ({ initialHoles }) =>
          initialHoles?.[0]?.kind === "ongoingSpellTargetChoice",
      ),
    );
    const hole = requireResultHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "ongoingSpellTargetChoice",
    );
    const resolve = (
      target: (typeof hole.choices)[number],
      ...fills: readonly BattleFill[]
    ) =>
      resolveBattleSubject({
        state,
        subject,
        fills: [
          {
            kind: "ongoingSpellTargetChoice",
            holeId: hole.holeId,
            value: target,
            spatialFacts: [{ ...hole.targetSpatialFactRequest, target }],
          },
          ...fills,
        ],
      });
    return { hole, resolve };
  }

  /** The kinds of spell effect it can name, beside creatures and objects. */
  function effectsOffered(state: BattleState) {
    return dispelling(state).hole.choices.flatMap((choice) =>
      choice.kind === "magicalEffect" &&
      choice.effect.kind === "spellActiveEffect"
        ? [choice.effect.activeEffectKind]
        : [],
    );
  }

  const BLINKING_CREATURE = {
    kind: "combatant",
    combatantId: spellCasterId,
  } as const;
  const DISPELLER = { kind: "combatant", combatantId: spellTargetId } as const;

  function blinkOf(state: BattleState) {
    const effect = only(
      requireCombatant(state, spellCasterId).activeEffects.filter(
        ({ kind }) => kind === "turnEndEtherealPhase",
      ),
    );
    return {
      kind: "magicalEffect",
      effect: {
        kind: "spellActiveEffect",
        activeEffectKind: "turnEndEtherealPhase",
        effectRef: effect.effectRef,
      },
    } as const;
  }

  test("is offered the spell beside the creatures, and either choice ends it", () => {
    const state = blinkBeforeDispeller(3, STAYS);
    const { hole, resolve } = dispelling(state);
    expect(hole.choices).toEqual([
      BLINKING_CREATURE,
      DISPELLER,
      blinkOf(state),
    ]);
    for (const target of [BLINKING_CREATURE, blinkOf(state)]) {
      const ended = resolved(resolve(target)).state;
      expect(effectKinds(ended)).toEqual([]);
      // The caster's turn ends without a roll.
      expect(currentActorId(endOtherTurn(untilCastersTurn(ended)))).toBe(
        spellTargetId,
      );
    }
    expect(effectKinds(resolved(resolve(DISPELLER)).state)).toEqual([
      "turnEndEtherealPhase",
    ]);
  });

  test("can't reach the spell while its caster is away", () => {
    const state = blinkBeforeDispeller(3, VANISHES);
    const { hole, resolve } = dispelling(state);
    expect(hole.choices).toEqual([DISPELLER]);
    for (const target of [BLINKING_CREATURE, blinkOf(state)]) {
      expect(resolve(target)).toMatchObject({
        tag: "invalid",
        reason: "invalidFill",
      });
    }
  });

  test("reaches the Silence that a caster that is away left behind", () => {
    const state = silencedBy(
      blinkBeforeDispeller(3, VANISHES),
      spellCasterId,
      [],
    );
    expect(effectsOffered(state)).toEqual(["soundlessArea"]);
  });

  test("can't reach another's Haste on a caster that is away", () => {
    const session = battle({
      extraTargetIds: [allyId],
      targetSpellcasting: wizardSpellcasting({
        cantrips: [],
        preparedSpells: [spellRecord("haste"), spellRecord("dispel_magic")],
        spellSlots: [
          { spellLevel: 3, count: 1 },
          { spellLevel: 4, count: 1 },
        ],
      }),
    });
    const blinking = endCastersTurn(castBlink(session), STAYS);
    const haste = spellAct({
      session: battleRuntimeSessionWithState(session, blinking),
      spellId: "haste",
      slotLevel: 4,
    });
    const hastened = untilCastersTurn(
      resolved(
        resolveBattleSubject({
          state: blinking,
          subject: haste.subject,
          fills: [
            knownWillingSpellTargetFill(
              requireHole(haste.initialHoles, "targetChoice"),
              "haste",
              spellTargetId,
              spellCasterId,
            ),
          ],
        }),
      ).state,
    );

    expect(effectsOffered(endCastersTurn(hastened, STAYS))).toEqual([
      "turnEndEtherealPhase",
      "spellEndTargetState",
    ]);
    expect(effectsOffered(endCastersTurn(hastened, VANISHES))).toEqual([]);
  });

  test("can't reach a charm on a caster that is away", () => {
    const session = battle({
      targetSpellcasting: wizardSpellcasting({
        cantrips: [],
        preparedSpells: [
          spellRecord("charm_person"),
          spellRecord("dispel_magic"),
        ],
        spellSlots: [
          { spellLevel: 1, count: 1 },
          { spellLevel: 3, count: 1 },
        ],
      }),
    });
    const blinking = endCastersTurn(castBlink(session), STAYS);
    const charmed = untilCastersTurn(
      castAtCaster(
        battleRuntimeSessionWithState(session, blinking),
        "charm_person",
        1,
      ),
    );

    expect(effectsOffered(endCastersTurn(charmed, STAYS))).toEqual([
      "turnEndEtherealPhase",
      "condition",
    ]);
    expect(effectsOffered(endCastersTurn(charmed, VANISHES))).toEqual([]);
  });

  test("can't reach a light on a caster that is away", () => {
    const lit = (face: number) => {
      const state = blinkBeforeDispeller(3, face);
      const blink = requireCombatant(state, spellCasterId).activeEffects.find(
        (effect) => effect.kind === "turnEndEtherealPhase",
      );
      if (blink === undefined) throw new Error("Expected Blink.");
      return battleStateWithAllocatedEffectOccurrencesForTest({
        state,
        occurrences: [
          {
            kind: "storedLightEmitter",
            ownerId: spellTargetId,
            emitter: {
              kind: "spellLightEmitter",
              sourceProcedureRef: blink.sourceProcedureRef,
              sourceCombatantId: spellTargetId,
              sourceSpellLevel: blink.sourceSpellLevel,
              sourceEffectId: battleSpellEffectOccurrenceId("light"),
              attachment: { kind: "combatant", combatantId: spellCasterId },
              emission: {
                kind: "brightAndDim",
                brightRadiusFeet: movementFeet(20),
                dimAdditionalFeet: movementFeet(20),
              },
              opaqueCoverInteraction: { kind: "blocksEmission" },
              expiresAt: { kind: "untilDispelled" },
            },
          },
        ],
      }).state;
    };
    const lightsOffered = (state: BattleState) =>
      dispelling(state).hole.choices.filter(
        (choice) =>
          choice.kind === "magicalEffect" &&
          choice.effect.kind === "spellLightEmitter",
      );

    expect(lightsOffered(lit(STAYS))).toHaveLength(1);
    expect(lightsOffered(lit(VANISHES))).toEqual([]);
  });

  test.each([
    { total: 14, left: [] },
    { total: 13, left: ["turnEndEtherealPhase"] },
  ])(
    "from a level 3 slot needs a check of 14 against a level 4 casting: $total leaves $left",
    ({ total, left }) => {
      const { resolve } = dispelling(blinkBeforeDispeller(4, STAYS));
      const asked = resolve(BLINKING_CREATURE);
      if (asked.tag !== "needsHoles" || asked.frontier.kind !== "holes")
        throw new Error("Expected the spellcasting ability check.");
      const check = requireResultHole(asked, "spellcastingAbilityCheck");
      expect(check).toMatchObject({
        dc: 14,
        spellcastingAbilityCheck: { contestedSpellLevel: 4 },
      });
      assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
        snapshot: asked.snapshot,
        subject: asked.frontier.replaySubject,
        holes: asked.frontier.holes,
      });
      const after = resolved(
        resolve(
          BLINKING_CREATURE,
          abilityCheckFill(check, { total, naturalD20: 10 }),
        ),
      ).state;
      expect(effectKinds(after)).toEqual(left);
    },
  );
});

describe("The mechanics Blink is admitted by", () => {
  const { mechanics } = blinkInput;
  const [operation] = mechanics.operations;
  if (operation === undefined) throw new Error("Expected Blink's roll.");
  const { effect } = operation;
  const [stays, vanishes] = effect.outcomes;

  function spellWith(changes: Record<string, unknown>): SpellRecord {
    const unit = decodeUnitRecordSync({
      ...blinkInput,
      mechanics: { ...mechanics, ...changes },
    });
    if (unit.kind !== "spell") throw new Error("Expected a Spell record.");
    return unit;
  }

  function tableOf(...outcomes: readonly unknown[]) {
    return { operations: [{ ...operation, effect: { ...effect, outcomes } }] };
  }

  test("accepts the record as written", () => {
    expect(inspectRegisteredSpellMechanicsForTest(spellWith({})).tag).toBe(
      "admitted",
    );
  });

  test.each<[string, string, Record<string, unknown>]>([
    [
      "a Bonus Action",
      "castingTime",
      { castingTime: { kind: "bonus_action" } },
    ],
    ["a range of touch", "range", { range: { kind: "touch" } }],
    [
      "Concentration",
      "duration",
      { duration: { kind: "concentration", upTo: mechanics.duration.value } },
    ],
    ["a second operation", "operation", { operations: [operation, operation] }],
    [
      "a roll at the turn's start",
      "operation",
      {
        operations: [
          { ...operation, trigger: { kind: "on_caster_turn_start" } },
        ],
      },
    ],
    [
      "a modified roll",
      "operation",
      {
        operations: [
          {
            ...operation,
            effect: { ...effect, roll: { die: 6, modifier: 1 } },
          },
        ],
      },
    ],
    ["only the row that vanishes", "operation", tableOf(vanishes)],
    ["a third row", "operation", tableOf(stays, vanishes, vanishes)],
    ["a gap", "operation", tableOf(stays, { ...vanishes, min: 5 })],
    ["a missing top row", "operation", tableOf(stays, { ...vanishes, max: 5 })],
    ["the rows swapped", "operation", tableOf(vanishes, stays)],
  ])("refuses a record with %s", (_, failedFact, changes) => {
    const inspection = inspectRegisteredSpellMechanicsForTest(
      spellWith(changes),
    );

    expect(inspection.tag).toBe("rejected");
    if (inspection.tag !== "rejected") return;
    expect(inspection.issues).toContainEqual(
      expect.objectContaining({
        procedure: "turnEndEtherealPhase",
        failedFact,
      }),
    );
  });
});
