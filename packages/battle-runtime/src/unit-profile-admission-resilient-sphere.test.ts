// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L4-RESILIENT-SPHERE resilient_sphere
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-enclosing-barrier
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.ENCLOSING_BARRIER
//
// RAW: .references/srd-5.2.1/spells.md, "Resilient Sphere".
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { difficultyClass, PositiveInteger } from "@dnd/shared/types";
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
import { battleTable } from "./battle-table.test-support.ts";
import { antimagicFieldAreaFill } from "./antimagic-field-ongoing-suppression.test-support.ts";
import { sameBattleSubject } from "./battle-subjects.ts";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { MOVEMENT_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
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
  attackInitialTargetHole,
  attackRollFill,
  attackTargetFill,
  characterAttackSubjectForTest,
  cuttingWordsResource,
  cuttingWordsUnit,
  damageRollFillWithGroups,
  interruptDecisionFill,
  movementFeet,
  movementFill,
  reactionModifierUnitRef,
  readyDeclarationFillForTest,
  rolledDiceGroup,
  supportedBattleUnitRef,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { withGrapple } from "./freedom-of-movement.test-support.ts";
import {
  battleAreaId,
  discoverBattleActCandidates,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  snapshotBattle,
  type BattleFill,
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
  spiritGuardiansAreaFill,
  takes,
  turnEnded,
  withEnclosingBarrier,
  withFreshTurn,
} from "./resilient-sphere.test-support.ts";
import {
  onlySilence,
  reportInside,
  silencedBy,
  silenceSpellId,
  sorceryPointsLeft,
  subtleSorcerer,
} from "./soundless-area.test-support.ts";
import { monster } from "./stat-block-attack-rider.test-support.ts";
import {
  antimagicFieldUnitId,
  dispelMagicUnitId,
  greaseUnitId,
  gustOfWindUnitId,
  hellishRebukeUnitId,
  linkedDefenseResistanceDamageShareUnitId,
  magicMissileUnitId,
  mistyStepUnitId,
  moonbeamUnitId,
  spellCasterId,
  spellTargetId,
  webUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  requireHole,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  accompaniedTeleportationFill,
  bonusSpellAct,
  damageTypeChoiceFill,
  directionalPersistentAreaSavingThrowOutcomeFill,
  linkedDefenseResistanceDamageShareSpellTargetFill,
  knownWillingSpellTargetFill,
  maybeSpellAct,
  moonbeamAreaFill,
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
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

const conditionsOf = (state: BattleState, id: CombatantId) =>
  combatantConditions(state, requireCombatant(state, id));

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

  test("refuses a save for a willing creature, and any other answer", () => {
    const session = sphereBattle();
    const asked = begun(
      openedPlay(session),
      spellAct({ session, spellId: resilientSphereUnitId, slotLevel: 4 }),
    );
    const target = askedHole(asked, "targetChoice");
    const unwilling = answered(
      asked,
      spellTargetFill(
        target,
        resilientSphereUnitId,
        spellCasterId,
        spellTargetId,
      ),
    );
    const save = savingThrowOutcomeFill(
      askedHole(unwilling, "savingThrowOutcome"),
      [{ targetId: spellTargetId, succeeded: true }],
    );
    const casts = (fills: readonly BattleFill[]) =>
      submitToBattle(session, null, {
        kind: "ordinarySubject",
        subject: spellAct({
          session,
          spellId: resilientSphereUnitId,
          slotLevel: 4,
        }).subject,
        fills,
      });
    const willing = knownWillingSpellTargetFill(
      target,
      resilientSphereUnitId,
      spellCasterId,
      spellTargetId,
    );
    expect(casts([willing, save])).toMatchObject({
      tag: "invalid",
      resolution: {
        message:
          "A creature that is willing to be enclosed makes no Saving Throw.",
      },
    });
    expect(
      casts([
        willing,
        {
          kind: "rolledDice",
          holeId: MOVEMENT_HOLE_ID,
          value: [rolledDiceGroup([1])],
        },
      ]),
    ).toMatchObject({
      tag: "invalid",
      resolution: {
        message:
          "An enclosing barrier spell uses one target and, if it is unwilling, its Saving Throw.",
      },
    });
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

  test("takes Subtle Spell inside Silence, which costs its Sorcery Point", () => {
    for (const save of ["failed", "succeeded"] as const) {
      const battle = sphereBattle(subtleSorcerer(1));
      const silenced = sessionWithState(
        battle,
        silencedBy(battle.state, allyId, [spellCasterId]),
      );
      const { state } = resilientSphereCast(silenced, spellTargetId, save);
      expect(isEnclosed(state, spellTargetId)).toBe(save === "failed");
      expect(sorceryPointsLeft(state, spellCasterId)).toBe(0);
    }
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

  test.each([
    { side: "inside", enclosedId: spellTargetId },
    { side: "outside", enclosedId: spellCasterId },
  ])("a Search still finds a creature hidden $side", ({ enclosedId }) => {
    const hidden = new Map(open.state.combatants).set(spellTargetId, {
      ...requireCombatant(open.state, spellTargetId),
      hidden: { discoveryDc: difficultyClass(15) },
    });
    const session = sessionWithState(open, {
      ...open.state,
      combatants: hidden,
    });
    const asked = takes(enclosing(session, enclosedId), isAction("search"));
    const targets = askedHole(asked, "targetChoice");
    expect(targets.choices).toEqual([spellTargetId]);
    const found = answered(asked, {
      kind: "targetChoice",
      holeId: targets.holeId,
      value: spellTargetId,
    });
    expect(askedHole(found, "abilityCheck").dc).toBe(15);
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

  test("a Bard behind it can't use Cutting Words on an attack outside", () => {
    const session = sphereBattle({
      ...armed,
      targetClassLevels: [{ className: "bard", level: 3 }],
      targetResources: [cuttingWordsResource()],
      targetUnitRefs: [reactionModifierUnitRef(cuttingWordsUnit().id)],
    });
    const windowAfterHit = (battle: BattleRuntimeSession) => {
      const table = battleTable(battle);
      const asked = table.answer(
        longsword,
        attackTargetFill(
          attackInitialTargetHole(battle.state, longsword),
          spellCasterId,
          allyId,
        ),
      );
      return table.answer(
        longsword,
        attackRollFill(table.hole(asked, "attackRoll"), {
          total: 20,
          naturalD20: 15,
        }),
      ).kind;
    };
    expect(windowAfterHit(session)).toBe("interruptDecision");
    expect(windowAfterHit(enclosing(session, spellTargetId))).toBe("holes");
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

describe("a spell that leaves an area behind", () => {
  const casting = (spellId: string, slotLevel: 1 | 2 | 3 | 4 | 5 | 8) => {
    const session = sphereBattle({
      preparedSpells: [spellRecord(spellId)],
      spellSlots: [{ spellLevel: slotLevel, count: 2 }],
    });
    return {
      session,
      act: spellAct({ session, spellId, slotLevel }),
      enclosedSession: enclosing(session, spellCasterId),
    };
  };

  test.each([
    ["black_tentacles", 4],
    ["call_lightning", 3],
    ["darkness", 2],
    ["fog_cloud", 1],
    ["plant_growth", 3],
    [greaseUnitId, 1],
    [gustOfWindUnitId, 2],
    [moonbeamUnitId, 2],
    [silenceSpellId, 2],
    ["sleet_storm", 3],
    ["spike_growth", 2],
    ["wall_of_fire", 4],
    [webUnitId, 2],
  ] as const)("%s can't be cast out of the barrier", (spellId, slotLevel) => {
    const { act, enclosedSession } = casting(spellId, slotLevel);
    expect(
      maybeSpellAct({ session: enclosedSession, spellId, slotLevel }),
    ).toBeUndefined();
    expect(submits(enclosedSession, act.subject)).toMatchObject({
      tag: "invalid",
      resolution: {
        reason: "staleSubject",
        message: "The spell's area can't pass the barrier around its caster.",
      },
    });
  });

  test("Daylight can, since light passes the barrier as sight does", () => {
    const { enclosedSession } = casting("daylight", 3);
    const asked = begun(
      openedPlay(enclosedSession),
      spellAct({ session: enclosedSession, spellId: "daylight", slotLevel: 3 }),
    );
    const { state } = settledSession(
      answered(asked, {
        kind: "spellAreaChoice",
        holeId: askedHole(asked, "spellAreaChoice").holeId,
        value: {
          kind: "sunlightArea",
          origin: { kind: "point", areaId: battleAreaId("daylight-area") },
          spellCreatedDarknessOverlaps: [],
        },
      }),
    );
    expect(state.lightEmitters).toHaveLength(1);
  });

  test("an Emanation can, and stays in the barrier with its caster", () => {
    const { session, enclosedSession } = casting("spirit_guardians", 3);
    const cast = (battle: BattleRuntimeSession) => {
      const asked = begun(
        openedPlay(battle),
        spellAct({
          session: battle,
          spellId: "spirit_guardians",
          slotLevel: 3,
        }),
      );
      const placed = answered(
        asked,
        spiritGuardiansAreaFill(askedHole(asked, "spellAreaChoice")),
      );
      return turnEnded(
        settledSession(
          answered(
            placed,
            damageTypeChoiceFill(
              askedHole(placed, "damageTypeChoice"),
              "radiant",
            ),
          ),
        ),
      );
    };
    const saves = (battle: BattleRuntimeSession) =>
      subjectNames(battle.state).includes("persistentAreaSaveDamageSave");
    expect(saves(cast(session))).toBe(true);
    expect(saves(cast(enclosedSession))).toBe(false);
  });

  test("Gust of Wind stays in it too, since the Line comes from its caster", () => {
    const { session, act } = casting(gustOfWindUnitId, 2);
    const asked = begun(openedPlay(session), act);
    const itsTurn = turnEnded(
      settledSession(
        answered(
          asked,
          directionalPersistentAreaSavingThrowOutcomeFill(
            askedHole(asked, "savingThrowOutcome"),
            [],
          ),
        ),
      ),
    );
    const names = (enclosedId: CombatantId) =>
      subjectNames(enclosing(itsTurn, enclosedId).state);
    expect(subjectNames(itsTurn.state)).toContain(
      "directionalPersistentAreaSave",
    );
    expect(names(allyId)).toContain("directionalPersistentAreaSave");
    expect(names(spellCasterId)).not.toContain("directionalPersistentAreaSave");
  });

  test("Antimagic Field doesn't reach through the barrier either way", () => {
    const { session } = casting(antimagicFieldUnitId, 8);
    const naming = (battle: BattleRuntimeSession) => {
      const asked = begun(
        openedPlay(battle),
        spellAct({
          session: battle,
          spellId: antimagicFieldUnitId,
          slotLevel: 8,
        }),
      );
      return tryAnswer(
        asked,
        antimagicFieldAreaFill({
          hole: askedHole(asked, "spellAreaChoice"),
          affectedOngoingSpellEffects: [],
          otherMemberIds: [allyId],
        }),
      );
    };
    const refused = { tag: "refused", message: NOTHING_REACHES };
    expect(naming(enclosing(session, spellTargetId))).toMatchObject({
      tag: "accepted",
    });
    expect(naming(enclosing(session, allyId))).toMatchObject(refused);
    expect(naming(enclosing(session, spellCasterId))).toMatchObject(refused);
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

  test("damages a creature that can't answer its enclosed caster", () => {
    const session = sphereBattle({
      preparedSpells: [spellRecord(moonbeamUnitId)],
      targetSpellcasting: wizardSpellcasting({
        preparedSpells: [spellRecord(hellishRebukeUnitId)],
        spellSlots: [{ spellLevel: 1, count: 1 }],
      }),
    });
    const cast = begun(
      openedPlay(session),
      spellAct({ session, spellId: moonbeamUnitId, slotLevel: 2 }),
    );
    const itsTurn = turnEnded(
      settledSession(
        answered(cast, moonbeamAreaFill(askedHole(cast, "spellAreaChoice"))),
      ),
    );
    const saves = takes(
      enclosing(itsTurn, spellCasterId),
      isCommand("movableZoneSave"),
    );
    const damaged = answered(
      saves,
      savingThrowOutcomeFill(askedHole(saves, "savingThrowOutcome"), [
        { targetId: spellTargetId, succeeded: false },
      ]),
    );
    const dice = askedHole(damaged, "rolledDice");
    const { state } = settledSession(
      answered(damaged, damageRollFillWithGroups(dice, [[1, 1]])),
    );
    expect(Number(requireCombatant(state, spellTargetId).hp)).toBe(
      Number(requireCombatant(session.state, spellTargetId).hp) - 2,
    );
  });

  test("isn't there for an enclosed creature, if it stops sound", () => {
    const inside = [spellCasterId, spellTargetId];
    const battle = sphereBattle();
    const silenced = sessionWithState(
      battle,
      silencedBy(battle.state, allyId, inside),
    );
    expect(
      hasCondition(conditionsOf(silenced.state, spellTargetId), "deafened"),
    ).toBe(true);

    const enclosed = enclosing(silenced, spellTargetId);
    expect(reportInside(enclosed, inside)).toMatchObject({
      tag: "invalid",
      resolution: {
        message: "A soundless area doesn't pass the barrier around a creature.",
      },
    });
    expect(reportInside(enclosed, [spellCasterId])).toMatchObject({
      tag: "settled",
    });
  });

  test("loses a creature that stood in it once the sphere encloses it", () => {
    const battle = sphereBattle();
    const { state } = castResilientSphere(
      sessionWithState(
        battle,
        silencedBy(battle.state, allyId, [allyId, spellTargetId]),
      ),
    );
    expect(onlySilence(state).insideIds).toEqual([allyId]);
    expect(hasCondition(conditionsOf(state, spellTargetId), "deafened")).toBe(
      false,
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
        message:
          "Rolling the barrier takes one movement with the creature's Speed, which provokes no Opportunity Attacks, drags nobody and changes no altitude.",
      });
  });

  test("not by a path of no distance", () => {
    expect(rolls(enclosed, { distanceFeet: 0 })).toMatchObject({
      tag: "refused",
      message: "Movement path segment distance must be a positive integer.",
    });
  });

  test("once for its action", () => {
    const rolled = settledSession(rolls(enclosed, {}).play);
    expect(submits(rolled, roll(spellCasterId))).toMatchObject({
      tag: "invalid",
      resolution: { message: "Rolling the barrier is no longer available." },
    });
  });

  test("the full distance while Prone", () => {
    const prone = enclosing(
      sphereBattle({ casterConditions: ["prone"] }),
      spellCasterId,
    );
    const { state } = settledSession(rolls(prone, {}).play);
    expect(subjectNames(state)).not.toContain("rollEnclosingBarrier");
  });

  test("not at Speed 0", () => {
    const restrained = enclosing(
      sphereBattle({ casterConditions: ["restrained"] }),
      spellCasterId,
    );
    expect(names(restrained)).not.toContain("rollEnclosingBarrier");
  });

  test("the roll asks about no space or surface that a barrier can't cross", () => {
    // A Monk 9 runs along walls, and the target's space can be crossed.
    const open = sphereBattle({
      casterClassLevels: [{ className: "monk", level: 9 }],
      casterUnitRefs: [
        supportedBattleUnitRef(
          unitLibrary.requireUnit("monk_acrobatic_movement"),
        ),
      ],
      targetConditions: ["incapacitated"],
    });
    const session = battleRuntimeSessionForTest({
      ...open,
      state: {
        ...open.state,
        movementCostAreas: [
          { areaId: battleAreaId("thicket"), feetPerFoot: PositiveInteger(4) },
        ],
      },
    });
    const asks = (play: BattlePlay) =>
      askedHole(play, "movement").factRequests.map(({ kind }) => kind);
    expect(asks(takes(session, isCommand("move")))).toEqual([
      "creatureSpaceTraversal",
      "acrobaticMovement",
      "movementCostArea",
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

  test("and rolls it on another creature's turn, when its trigger occurs", () => {
    const session = enclosing(sphereBattle(), spellCasterId);
    const asked = takes(session, isAction("ready"));
    const itsTurn = turnEnded(
      settledSession(
        answered(
          asked,
          readyDeclarationFillForTest(
            askedHole(asked, "readyDeclaration"),
            "somebody comes close",
            { kind: "action", subject: roll(spellCasterId) },
          ),
        ),
      ),
    );
    const table = battleTable(itsTurn);
    const reported = table.answer({
      tag: "runtimeCommand",
      actorId: spellTargetId,
      command: "reportReadyTrigger",
      readiedActorId: spellCasterId,
    });
    if (reported.kind !== "interruptDecision")
      throw new Error("Expected the readied creature's window.");
    const released = table.decide(
      interruptDecisionFill(reported.decisionHole, {
        kind: "resolve",
        responderId: spellCasterId,
        choice: { kind: "releaseReadiedAction", fills: [] },
      }),
    );
    if (released.kind !== "holes") throw new Error("Expected the roll.");
    const hole = table.hole(released, "movement");
    expect(Number(hole.movementBudgetFeet)).toBe(15);
    const settled = table.tryAnswer(
      released.replaySubject,
      movementFill(hole, {
        distanceFeet: 15,
        speedKind: "walk",
        provokedOpportunityAttacks: [],
      }),
    );
    if (settled.tag !== "settled") throw new Error("Expected the roll to end.");
    const { state } = settled.session;
    expect(state.readiedResponses.has(spellCasterId)).toBe(false);
    expect(requireCombatant(state, spellCasterId).reactionAvailable).toBe(
      false,
    );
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

  test("when the caster casts the spell again, even on a target that resists", () => {
    const enclosed = withFreshTurn(castResilientSphere(sphereBattle()));
    const { state } = resilientSphereCast(enclosed, allyId, "succeeded");
    expect(isEnclosed(state, spellTargetId)).toBe(false);
    expect(isEnclosed(state, allyId)).toBe(false);
    expect(requireCombatant(state, spellCasterId).concentration).toBeNull();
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

  test.each([mistyStepUnitId, "dimension_door"] as const)(
    "when the creature teleports out with %s",
    (spellId) => {
      const slotLevel = spellId === "misty_step" ? 2 : 4;
      const session = sphereBattle({
        targetSpellcasting: wizardSpellcasting({
          preparedSpells: [spellRecord(spellId)],
          spellSlots: [{ spellLevel: slotLevel, count: 1 }],
        }),
      });
      const enclosed = turnEnded(castResilientSphere(session));
      const act =
        spellId === "misty_step"
          ? bonusSpellAct({ session: enclosed, spellId })
          : spellAct({ session: enclosed, spellId, slotLevel });
      const asked = begun(openedPlay(enclosed), act);
      const fill =
        spellId === "misty_step"
          ? teleportDestinationFill({
              hole: askedHole(asked, "teleportDestination"),
            })
          : accompaniedTeleportationFill(
              askedHole(asked, "accompaniedTeleportation"),
            );
      const { state } = settledSession(answered(asked, fill));
      expect(isEnclosed(state, spellTargetId)).toBe(false);
      expect(requireCombatant(state, spellCasterId).concentration).toBeNull();
      expect(requireCombatant(state, allyId)).toEqual(
        requireCombatant(enclosed.state, allyId),
      );
    },
  );

  test("keeps the sphere when Dimension Door's arrival is blocked", () => {
    const session = sphereBattle({
      targetSpellcasting: wizardSpellcasting({
        preparedSpells: [spellRecord("dimension_door")],
        spellSlots: [{ spellLevel: 4, count: 1 }],
      }),
    });
    const enclosed = turnEnded(castResilientSphere(session));
    const asked = begun(
      openedPlay(enclosed),
      spellAct({ session: enclosed, spellId: "dimension_door", slotLevel: 4 }),
    );
    const blocked = answered(
      asked,
      accompaniedTeleportationFill(
        askedHole(asked, "accompaniedTeleportation"),
        { arrival: "blocked" },
      ),
    );
    const { state } = settledSession(
      answered(
        blocked,
        damageRollFillWithGroups(askedHole(blocked, "rolledDice"), [
          [1, 2, 3, 4],
        ]),
      ),
    );
    expect(isEnclosed(state, spellTargetId)).toBe(true);
    expect(requireCombatant(state, spellCasterId).concentration).toEqual(
      requireCombatant(enclosed.state, spellCasterId).concentration,
    );
    expect(requireCombatant(state, allyId)).toEqual(
      requireCombatant(enclosed.state, allyId),
    );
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

test("Dispel Magic from inside one sphere doesn't end another", () => {
  const session = enclosing(
    sphereBattle({ preparedSpells: [spellRecord(dispelMagicUnitId)] }),
    spellTargetId,
  );
  const dispels = (battle: BattleRuntimeSession) =>
    begun(
      openedPlay(battle),
      spellAct({ session: battle, spellId: dispelMagicUnitId, slotLevel: 4 }),
    );
  const hole = askedHole(dispels(session), "ongoingSpellTargetChoice");
  const sphere = hole.choices.find(({ kind }) => kind === "magicalEffect");
  if (sphere === undefined) throw new Error("Expected the sphere.");
  const inside = dispels(enclosing(session, spellCasterId));
  expect(
    askedHole(inside, "ongoingSpellTargetChoice").choices,
  ).not.toContainEqual(sphere);
  expect(
    tryAnswer(inside, {
      kind: hole.kind,
      holeId: hole.holeId,
      value: sphere,
      spatialFacts: [{ ...hole.targetSpatialFactRequest, target: sphere }],
    }),
  ).toMatchObject({
    tag: "refused",
    message: "Ongoing spell target must be one of the offered targets.",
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
