// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L4-RESILIENT-SPHERE resilient_sphere
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-enclosing-barrier
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.ENCLOSING_BARRIER
//
// RAW: .references/srd-5.2.1/spells.md, "Resilient Sphere".
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  answered,
  askedHole,
  begun,
  openedPlay,
  submitToBattle,
  tryAnswer,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { sameBattleSubject } from "./battle-subjects.ts";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { combatantConditions } from "./battle-reducer/combatant-conditions.ts";
import {
  applyBattleHitPointDamage,
  breakBattleConcentration,
} from "./battle-reducer/damage-apply.ts";
import { damageTakenReactionRequestsField } from "./battle-reducer/damage-taken-reaction-requests.ts";
import { battleMovementBudgetForActor } from "./battle-reducer/movement-speed.ts";
import { tickBattleStateDurationEffects } from "./battle-reducer/turn-boundary-lifecycle.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  characterAttackSubjectForTest,
  movementFeet,
  movementFill,
  supportedBattleUnitRef,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { withGrapple } from "./freedom-of-movement.test-support.ts";
import {
  discoverBattleActCandidates,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  snapshotBattle,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import {
  acted,
  castResilientSphere,
  enclosing,
  resilientSphereCast,
  resilientSphereUnitId,
  sessionWithState,
  settledSession,
  sphereAllyId as allyId,
  sphereBattle,
  takes,
  turnEnded,
  withEnclosingBarrier,
  withFreshTurn,
} from "./resilient-sphere.test-support.ts";
import { monster } from "./stat-block-attack-rider.test-support.ts";
import {
  dispelMagicUnitId,
  hellishRebukeUnitId,
  linkedDefenseResistanceDamageShareUnitId,
  magicMissileUnitId,
  mistyStepUnitId,
  moonbeamUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  requireHole,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  bonusSpellAct,
  linkedDefenseResistanceDamageShareSpellTargetFill,
  moonbeamAreaFill,
  spellAct,
  teleportDestinationFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { combatantId } from "./unit-profile-admission.test-support.ts";

const NOTHING_PASSES = "Nothing passes the barrier around a creature.";
const NOTHING_REACHES =
  "Nothing passes the barrier around a creature to target or affect another.";

const roll = (actorId: CombatantId) =>
  ({
    tag: "action",
    actorId,
    action: "rollEnclosingBarrier",
  }) as const satisfies BattleSubject;

const isAction = (action: string) => (subject: BattleSubject) =>
  "action" in subject && subject.action === action;
const isCommand = (command: string) => (subject: BattleSubject) =>
  "command" in subject && subject.command === command;

function isEnclosed(state: BattleState, id: CombatantId) {
  return requireCombatant(state, id).activeEffects.some(
    ({ kind }) => kind === "enclosingBarrier",
  );
}

function subjectNames(state: BattleState): readonly string[] {
  return discoverBattleActCandidates(state).map(({ subject }) =>
    subject.tag === "action"
      ? subject.action
      : subject.tag === "runtimeCommand"
        ? subject.command
        : subject.tag,
  );
}

/** What the battle says to an act that it may not offer. */
const submits = (session: BattleRuntimeSession, subject: BattleSubject) =>
  submitToBattle(session, null, {
    kind: "ordinarySubject",
    subject,
    fills: [],
  });

/** Longsword attacks for the caster and the target. */
const armed = {
  attack: zeroAbilityWeaponAttack("weapon_longsword"),
  targetAttack: zeroAbilityWeaponAttack("weapon_longsword"),
};

describe("casting Resilient Sphere", () => {
  test("encloses a creature that fails a Dexterity save, for 1 minute", () => {
    const session = sphereBattle();
    const act = spellAct({
      session,
      spellId: resilientSphereUnitId,
      slotLevel: 4,
    });
    expect(battleActSpellPresentation(act)?.invocation).toMatchObject({
      procedure: "enclosingBarrier",
    });
    expect(requireHole(act.initialHoles, "targetChoice")).toMatchObject({
      choices: [spellCasterId, spellTargetId, allyId],
      spellTargetSpatialFactRequest: { rangeFeet: 30 },
    });

    const { state } = castResilientSphere(session);
    expect(requireCombatant(state, spellTargetId).activeEffects).toEqual([
      expect.objectContaining({
        kind: "enclosingBarrier",
        sourceCombatantId: spellCasterId,
        sourceSpellLevel: 4,
        expiresAt: {
          kind: "concentration",
          combatantId: spellCasterId,
          durationTicks: 10,
        },
      }),
    ]);
    expect(requireCombatant(state, spellCasterId).concentration).not.toBeNull();
    expect(state.currentTurnResources.actionResources).toEqual([]);
  });

  test("doesn't enclose a creature that succeeds, but takes the action", () => {
    const { state } = resilientSphereCast(
      sphereBattle(),
      spellTargetId,
      "succeeded",
    );
    expect(isEnclosed(state, spellTargetId)).toBe(false);
    expect(requireCombatant(state, spellCasterId).concentration).toBeNull();
    expect(state.currentTurnResources.actionResources).toEqual([]);
  });

  test("asks a willing creature, the caster included, for no save", () => {
    for (const id of [spellTargetId, spellCasterId]) {
      const { state } = resilientSphereCast(sphereBattle(), id, "willing");
      expect(isEnclosed(state, id)).toBe(true);
    }
  });

  test("encloses a Large creature but not a Huge one", () => {
    const ogreId = combatantId("resilient-sphere-ogre");
    const giantId = combatantId("resilient-sphere-stone-giant");
    const act = spellAct({
      session: sphereBattle({
        statBlockTargets: [
          { ...monster("ogre", ogreId, 5), initiative: 5 },
          { ...monster("stone_giant", giantId, 4), initiative: 4 },
        ],
      }),
      spellId: resilientSphereUnitId,
      slotLevel: 4,
    });
    const { choices } = requireHole(act.initialHoles, "targetChoice");
    expect(choices).toContain(ogreId);
    expect(choices).not.toContain(giantId);
  });

  test("an enclosed creature's own sphere takes the place of the first", () => {
    const session = sphereBattle({
      targetSpellcasting: wizardSpellcasting({
        preparedSpells: [spellRecord(resilientSphereUnitId)],
        spellSlots: [{ spellLevel: 4, count: 1 }],
      }),
    });
    const { state } = resilientSphereCast(
      turnEnded(castResilientSphere(session)),
      spellTargetId,
      "willing",
      spellTargetId,
    );
    expect(requireCombatant(state, spellTargetId).activeEffects).toEqual([
      expect.objectContaining({ sourceCombatantId: spellTargetId }),
    ]);
    expect(requireCombatant(state, spellCasterId).concentration).toBeNull();
    expect(requireCombatant(state, spellTargetId).concentration).not.toBeNull();
  });

  test("the barrier survives saving and restoring the battle", () => {
    const session = castResilientSphere(sphereBattle());
    const saved = Result.getOrThrow(
      retainBattleRuntimeContinuation(session, null),
    );
    const restored = Result.getOrThrow(restoreBattleRuntimeContinuation(saved));
    expect(
      requireCombatant(restored.session.state, spellTargetId).activeEffects,
    ).toEqual(requireCombatant(session.state, spellTargetId).activeEffects);
  });
});

describe("nothing passes the barrier", () => {
  const open = sphereBattle(armed);
  const targetEnclosed = enclosing(open, spellTargetId);
  const casterEnclosed = enclosing(open, spellCasterId);
  const longsword = characterAttackSubjectForTest(
    open.state,
    spellCasterId,
    "Longsword",
  );
  const attacks = (session: BattleRuntimeSession) =>
    takes(session, (subject) => sameBattleSubject(subject, longsword));

  test("an attack can't be made at the enclosed creature", () => {
    const targets = askedHole(attacks(open), "targetChoice");
    expect(targets.choices).toEqual([spellTargetId, allyId]);
    const asked = attacks(targetEnclosed);
    expect(askedHole(asked, "targetChoice").choices).toEqual([allyId]);
    expect(
      tryAnswer(asked, {
        kind: "targetChoice",
        holeId: targets.holeId,
        value: spellTargetId,
      }),
    ).toMatchObject({
      tag: "refused",
      reason: "invalidFill",
      message: NOTHING_REACHES,
    });
  });

  test("the enclosed creature can't attack, Grapple, Shove or Help anyone", () => {
    // An attack on an object in the sphere with it is still possible.
    expect(askedHole(attacks(casterEnclosed), "targetChoice").choices).toEqual(
      [],
    );
    for (const act of ["grapple", "shove", "helpAttack"]) {
      expect(subjectNames(open.state)).toContain(act);
      expect(subjectNames(casterEnclosed.state)).not.toContain(act);
    }
  });

  test("a spell reaches only the creatures on the caster's side", () => {
    const targets = (enclosedId: CombatantId) =>
      requireHole(
        spellAct({
          session: enclosing(sphereBattle(), enclosedId),
          spellId: resilientSphereUnitId,
          slotLevel: 4,
        }).initialHoles,
        "targetChoice",
      ).choices;
    expect(targets(spellTargetId)).toEqual([spellCasterId, allyId]);
    expect(targets(spellCasterId)).toEqual([spellCasterId]);
  });

  test("an Opportunity Attack can't be made through it", () => {
    const reactorsTo = (session: BattleRuntimeSession) =>
      askedHole(
        takes(session, isCommand("move")),
        "movement",
      ).opportunityAttackReactors.map(({ reactorId }) => reactorId);
    expect(reactorsTo(sphereBattle(armed))).toEqual([spellTargetId, allyId]);
    expect(reactorsTo(enclosing(sphereBattle(armed), spellTargetId))).toEqual([
      allyId,
    ]);
  });

  test("a Reaction to damage asks nothing about an attacker outside", () => {
    const { state } = sphereBattle({
      targetSpellcasting: wizardSpellcasting({
        preparedSpells: [spellRecord(hellishRebukeUnitId)],
        spellSlots: [{ spellLevel: 1, count: 1 }],
      }),
    });
    const requests = (battle: BattleState) =>
      damageTakenReactionRequestsField(battle, {
        damageSourceId: spellCasterId,
        damagedIds: [spellTargetId],
        distanceIsAsked: false,
      }).damageTakenReactionRequests ?? [];
    expect(requests(state)).toHaveLength(1);
    expect(requests(withEnclosingBarrier(state, spellTargetId))).toEqual([]);
  });

  test("the damage that Warding Bond shares stays with the target", () => {
    const session = sphereBattle({
      preparedSpells: [spellRecord(linkedDefenseResistanceDamageShareUnitId)],
    });
    const bond = spellAct({
      session,
      spellId: linkedDefenseResistanceDamageShareUnitId,
      slotLevel: 2,
    });
    const asked = begun(openedPlay(session), bond);
    const { state } = settledSession(
      answered(
        asked,
        linkedDefenseResistanceDamageShareSpellTargetFill(
          askedHole(asked, "targetChoice"),
          linkedDefenseResistanceDamageShareUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ),
    );
    const damageToCaster = (battle: BattleState) => {
      const hp = (at: BattleState) =>
        Number(requireCombatant(at, spellCasterId).hp);
      const damaged = applyBattleHitPointDamage({
        state: battle,
        target: requireCombatant(battle, spellTargetId),
        damageAmount: 4,
        damageTypes: ["fire"],
        deathFailuresAtZeroHp: 1,
        saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
      });
      return hp(battle) - hp(damaged);
    };
    expect(damageToCaster(state)).toBe(4);
    expect(damageToCaster(withEnclosingBarrier(state, spellTargetId))).toBe(0);
  });

  test("a grapple across it ends when it appears", () => {
    const session = sphereBattle();
    const held = withGrapple(
      withGrapple(session.state, allyId, spellTargetId),
      allyId,
      spellCasterId,
    );
    const { state } = castResilientSphere(sessionWithState(session, held));
    expect(state.grapples.map(({ targetId }) => targetId)).toEqual([
      spellCasterId,
    ]);
  });

  test("a creature's aura doesn't reach through it", () => {
    const session = sphereBattle({
      targetClassLevels: [{ className: "paladin", level: 6 }],
      targetUnitRefs: [
        supportedBattleUnitRef(
          unitLibrary.requireUnit("paladin_aura_of_protection"),
        ),
      ],
    });
    const report = (
      battle: BattleRuntimeSession,
      memberIds: readonly CombatantId[],
    ) => {
      const [aura] = snapshotBattle(battle.state).emanationAuras;
      if (aura === undefined) throw new Error("Expected the Paladin's aura.");
      return submits(battle, {
        tag: "runtimeCommand",
        actorId: spellCasterId,
        command: "reportEmanationAuraMembers",
        originId: spellTargetId,
        auraRef: aura.auraRef,
        memberIds,
      });
    };
    const inAura = report(session, [spellCasterId, allyId]);
    if (inAura.tag !== "settled") throw new Error("Expected the report.");
    const enclosed = castResilientSphere(inAura.session, allyId);
    expect(enclosed.state.emanationAuraMembers).toEqual([
      expect.objectContaining({ memberIds: [spellCasterId] }),
    ]);
    expect(report(enclosed, [allyId])).toMatchObject({
      tag: "invalid",
      resolution: { reason: "unsupportedActOption" },
    });
  });
});

describe("an area that its caster left outside the barrier", () => {
  const session = sphereBattle({
    preparedSpells: [spellRecord(moonbeamUnitId)],
  });
  const asked = begun(
    openedPlay(session),
    spellAct({ session, spellId: moonbeamUnitId, slotLevel: 2 }),
  );
  const lit = settledSession(
    answered(asked, moonbeamAreaFill(askedHole(asked, "spellAreaChoice"))),
  );

  test("doesn't affect an enclosed creature", () => {
    const itsTurn = turnEnded(lit);
    const save = discoverBattleActCandidates(itsTurn.state).find(
      ({ subject }) =>
        "command" in subject && subject.command === "movableZoneSave",
    );
    if (save === undefined) throw new Error("Expected Moonbeam's save.");
    const enclosed = enclosing(itsTurn, spellTargetId);
    expect(subjectNames(enclosed.state)).not.toContain("movableZoneSave");
    expect(submits(enclosed, save.subject)).toMatchObject({
      tag: "invalid",
      resolution: { message: NOTHING_PASSES },
    });
    // It goes on for the others while its caster is enclosed.
    expect(subjectNames(enclosing(itsTurn, spellCasterId).state)).toContain(
      "movableZoneSave",
    );
  });

  test("can't be moved by its enclosed caster", () => {
    const { state } = withFreshTurn(lit);
    expect(subjectNames(state)).toContain("movableZoneReposition");
    expect(
      subjectNames(withEnclosingBarrier(state, spellCasterId)),
    ).not.toContain("movableZoneReposition");
  });
});

describe("how an enclosed creature moves", () => {
  const open = sphereBattle();
  const enclosed = enclosing(open, spellCasterId);
  const names = (session: BattleRuntimeSession) => subjectNames(session.state);
  type Roll = {
    readonly distanceFeet?: number;
    readonly speedKind?: "walk" | "fly";
    readonly provokedOpportunityAttacks?: Parameters<
      typeof movementFill
    >[1]["provokedOpportunityAttacks"];
  };
  const rolls = (session: BattleRuntimeSession, how: Roll) => {
    const asked = takes(
      sessionWithState(session, session.state),
      isAction("rollEnclosingBarrier"),
    );
    return tryAnswer(
      asked,
      movementFill(askedHole(asked, "movement"), {
        distanceFeet: 15,
        speedKind: "walk",
        provokedOpportunityAttacks: [],
        ...how,
      }),
    );
  };

  test("not on its own, not even with a Dash", () => {
    expect(names(open)).toContain("move");
    expect(names(enclosed)).not.toContain("move");
    const dashed = acted(enclosed, isAction("dash"));
    expect(
      Number(
        battleMovementBudgetForActor(dashed.state, spellCasterId).remainingFeet,
      ),
    ).toBe(0);
    expect(names(dashed)).not.toContain("move");
  });

  test("by rolling the sphere up to half its Speed with an action", () => {
    expect(names(open)).not.toContain("rollEnclosingBarrier");
    expect(names(enclosed)).toContain("rollEnclosingBarrier");
    const { state } = settledSession(rolls(enclosed, {}).play);
    expect(state.currentTurnResources.actionResources).toEqual([]);
    expect(subjectNames(state)).not.toContain("rollEnclosingBarrier");
    // The roll isn't the creature's own movement.
    expect(
      Number(requireCombatant(state, spellCasterId).movementSpentFeet),
    ).toBe(0);
  });

  test("no farther, no other way, and past no Opportunity Attack", () => {
    expect(rolls(enclosed, { distanceFeet: 20 })).toMatchObject({
      tag: "refused",
      message: "Movement cost exceeds the combatant's remaining Movement.",
    });
    const session = enclosing(sphereBattle(armed), spellCasterId);
    const threat = {
      reactorId: spellTargetId,
      distanceFeet: movementFeet(5),
      ...attackExecutionSelectionForSubjectForTest(
        characterAttackSubjectForTest(
          session.state,
          spellTargetId,
          "Longsword",
        ),
      ),
    };
    for (const how of [
      { speedKind: "fly" },
      { provokedOpportunityAttacks: [threat] },
    ] as const)
      expect(rolls(session, how)).toMatchObject({
        tag: "refused",
        reason: "invalidFill",
      });
  });

  test("the roll asks about no space or surface that a barrier can't cross", () => {
    // A Monk 9 runs along walls, and the target's space can be crossed.
    const session = sphereBattle({
      casterClassLevels: [{ className: "monk", level: 9 }],
      casterUnitRefs: [
        supportedBattleUnitRef(
          unitLibrary.requireUnit("monk_acrobatic_movement"),
        ),
      ],
      targetConditions: ["incapacitated"],
    });
    const asks = (play: BattlePlay) =>
      askedHole(play, "movement").factRequests.map(({ kind }) => kind);
    expect(asks(takes(session, isCommand("move")))).toEqual([
      "creatureSpaceTraversal",
      "acrobaticMovement",
    ]);
    expect(
      asks(
        takes(
          enclosing(session, spellCasterId),
          isAction("rollEnclosingBarrier"),
        ),
      ),
    ).toEqual([]);
  });

  test("only a creature in a barrier can roll one", () => {
    expect(submits(open, roll(spellCasterId))).toMatchObject({
      tag: "invalid",
      resolution: { reason: "staleSubject" },
    });
  });

  test("it can Ready the roll, but no movement", () => {
    const ready = discoverBattleActCandidates(enclosed.state).find(
      ({ subject }) => "action" in subject && subject.action === "ready",
    );
    const { responseChoices } = requireHole(
      ready?.initialHoles ?? [],
      "readyDeclaration",
    );
    expect(responseChoices).toContainEqual({
      kind: "action",
      subject: roll(spellCasterId),
    });
    expect(responseChoices).not.toContainEqual({ kind: "movement" });
  });

  test("it can still stand up", () => {
    const { state: up } = acted(
      enclosing(sphereBattle({ casterConditions: ["prone"] }), spellCasterId),
      isCommand("standFromProne"),
    );
    const caster = requireCombatant(up, spellCasterId);
    expect(hasCondition(combatantConditions(up, caster), "prone")).toBe(false);
    expect(Number(caster.movementSpentFeet)).toBe(15);
  });
});

describe("how the enclosure ends", () => {
  test("with the caster's Concentration", () => {
    const { state } = castResilientSphere(sphereBattle());
    const ended = breakBattleConcentration(state, spellCasterId);
    expect(isEnclosed(ended, spellTargetId)).toBe(false);
  });

  test("after 1 minute", () => {
    let { state } = castResilientSphere(sphereBattle());
    for (let round = 1; round < 10; round += 1)
      state = tickBattleStateDurationEffects(state).value;
    expect(isEnclosed(state, spellTargetId)).toBe(true);
    state = tickBattleStateDurationEffects(state).value;
    expect(isEnclosed(state, spellTargetId)).toBe(false);
    expect(requireCombatant(state, spellCasterId).concentration).toBeNull();
  });

  test("when the creature teleports out", () => {
    const session = sphereBattle({
      targetSpellcasting: wizardSpellcasting({
        preparedSpells: [spellRecord(mistyStepUnitId)],
        spellSlots: [{ spellLevel: 2, count: 1 }],
      }),
    });
    const enclosed = turnEnded(castResilientSphere(session));
    const asked = begun(
      openedPlay(enclosed),
      bonusSpellAct({ session: enclosed, spellId: mistyStepUnitId }),
    );
    const { state } = settledSession(
      answered(
        asked,
        teleportDestinationFill({
          hole: askedHole(asked, "teleportDestination"),
        }),
      ),
    );
    expect(isEnclosed(state, spellTargetId)).toBe(false);
    expect(requireCombatant(state, spellCasterId).concentration).toBeNull();
  });

  test("when Dispel Magic targets the sphere, not the creature in it", () => {
    const session = sphereBattle({
      preparedSpells: [spellRecord(dispelMagicUnitId)],
    });
    const enclosed = castResilientSphere(session);
    const dispel = (slotLevel: 3 | 4) => {
      const cast = withFreshTurn(enclosed);
      const asked = begun(
        openedPlay(cast),
        spellAct({ session: cast, spellId: dispelMagicUnitId, slotLevel }),
      );
      const hole = askedHole(asked, "ongoingSpellTargetChoice");
      const sphere = hole.choices.find(({ kind }) => kind === "magicalEffect");
      if (sphere === undefined) throw new Error("Expected the sphere.");
      expect(hole.choices).not.toContainEqual({
        kind: "combatant",
        combatantId: spellTargetId,
      });
      return answered(asked, {
        kind: hole.kind,
        holeId: hole.holeId,
        value: sphere,
        spatialFacts: [{ ...hole.targetSpatialFactRequest, target: sphere }],
      });
    };
    const { state } = settledSession(dispel(4));
    expect(isEnclosed(state, spellTargetId)).toBe(false);
    expect(requireCombatant(state, spellCasterId).concentration).toBeNull();
    // The sphere is a level 4 spell, so a lower slot asks for a check.
    expect(askedHole(dispel(3), "spellcastingAbilityCheck").dc).toBe(14);
  });
});

test("Magic Missile gives an enclosed creature none of its darts", () => {
  const session = sphereBattle({
    preparedSpells: [spellRecord(magicMissileUnitId)],
    spellSlots: [{ spellLevel: 1, count: 1 }],
  });
  const darts = (state: BattleState) =>
    requireHole(
      spellAct({
        session: sessionWithState(session, state),
        spellId: magicMissileUnitId,
        slotLevel: 1,
      }).initialHoles,
      "spellTargetAllocation",
    ).choices;
  expect(darts(session.state)).toContain(spellTargetId);
  expect(
    darts(withEnclosingBarrier(session.state, spellTargetId)),
  ).not.toContain(spellTargetId);
});
