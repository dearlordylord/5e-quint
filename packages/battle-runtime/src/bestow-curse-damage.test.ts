// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-bestow-curse
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CURSE_EFFECTS
// RAW: .references/srd-5.2.1/spells.md, "Bestow Curse": "If you deal damage to
// the target with an attack roll or a spell, the target takes an extra 1d8
// Necrotic damage." How it reads for saves, Critical Hits and immune creatures
// is ASSUMPTIONS.md A130.
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import type { RolledDiceGroup } from "@dnd/shared-algebras/runtime-hole-algebra";
import { DieRollResult, Round, type DamageType } from "@dnd/shared/types";
import { decodeCreatureImmunityDeclarationSync } from "@dnd/surface/surface/schema";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import {
  curseBattle,
  curseBystanderId,
  targetCurses,
  withDamageCurse,
} from "./bestow-curse.test-support.ts";
import {
  CURSE_DIE,
  CURSED_HP,
  curseRidersOf,
  cursedBattle,
  hpOf,
  magicMissileAnswers,
  playScene,
  type Darts,
  type PlayedScene,
  type RolledDiceFill,
  type SceneAnswers,
} from "./bestow-curse-damage.test-support.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  battleStateWithAllocatedEffectForTest,
  requireResolved,
  testMovementPath,
} from "./battle-runtime.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import type { BattleHole, BattleState } from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import { battleAreaId, battleObjectId, type CombatantId } from "./identity.ts";
import { BattleHoleSchema } from "./index.ts";
import {
  acidArrowUnitId,
  chromaticOrbUnitId,
  cloudkillUnitId,
  dragonsBreathUnitId,
  flameStrikeUnitId,
  flamingSphereUnitId,
  guidingBoltUnitId,
  heatMetalUnitId,
  iceKnifeUnitId,
  magicMissileUnitId,
  moonbeamUnitId,
  sacredFlameUnitId,
  scorchingRayUnitId,
  spellCasterId,
  spellTargetId,
  spikeGrowthAreaId,
  spikeGrowthUnitId,
  spiritualWeaponUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  movementFill,
  requireCombatant,
  statBlockWithCreatureType,
  weaponAttackSubject,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  bonusSpellAct,
  cloudkillAreaFill,
  cloudkillAreaHazardSaveAct,
  damageTypeChoiceFill,
  flamingSphereAreaFill,
  flamingSphereEndTurnAct,
  flamingSphereRamAct,
  flamingSphereRamMovementFill,
  knownWillingSpellTargetListFill,
  moonbeamAreaFill,
  moonbeamEndTurnSaveAct,
  spatialMeleeSpellAttackProxyPositionFill,
  spatialMeleeSpellAttackProxyTargetFill,
  spellAct,
  spellManufacturedMetalObjectTargetFill,
  spellObjectContactTargetsFill,
  spikeGrowthAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  discoverBattleActCandidates,
  discoverBattleActs,
  endTurn,
  movementFeet,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

type BattleInput = NonNullable<Parameters<typeof cursedBattle>[1]>;
type Scene = {
  readonly battle?: BattleInput;
  readonly play: (session: BattleRuntimeSession) => PlayedScene;
};

function endedTurn(state: BattleState): BattleState {
  return requireResolved(endTurn({ state, actorId: currentActorId(state) }))
    .state;
}

function at(
  session: BattleRuntimeSession,
  state: BattleState,
): BattleRuntimeSession {
  return battleRuntimeSessionForTest({ ...session, state });
}

function endTurnSubject(actorId: CombatantId): BattleSubject {
  return { tag: "runtimeCommand", actorId, command: "endTurn" };
}

/** A spell the caster casts as an action. */
function cast(
  spellId: string,
  slotLevel: number | undefined,
  answers: SceneAnswers,
  battle: BattleInput = {},
): Scene {
  const record = spellRecord(spellId);
  return {
    battle: {
      ...battle,
      ...(slotLevel === undefined
        ? { cantrips: [record] }
        : { preparedSpells: [record] }),
    },
    play: (session) => {
      const act = spellAct({
        session,
        spellId,
        ...(slotLevel === undefined ? {} : { slotLevel }),
      });
      return playScene(session.state, act.subject, answers);
    },
  };
}

function longswordAttack(answers: Partial<SceneAnswers> = {}): Scene {
  return {
    play: (session) =>
      playScene(session.state, weaponAttackSubject(session, "Longsword"), {
        ownDice: [answers.attack === "critical" ? [[2, 2]] : [[4]]],
        ...answers,
      }),
  };
}

function immuneTo(damageType: DamageType) {
  const target = statBlockWithCreatureType("humanoid");
  return {
    ...target,
    statBlock: {
      ...target.statBlock,
      immunities: decodeCreatureImmunityDeclarationSync({
        damageTypes: [damageType],
      }),
    },
  };
}

/** The scene on the damage curse, and on another curse. */
function compare({ battle, play }: Scene) {
  return {
    cursed: play(cursedBattle("damage", battle)),
    plain: play(cursedBattle("wisdom", battle)),
  };
}

function riders({ damageHoles }: PlayedScene): readonly number[] {
  return damageHoles.map((hole) => curseRidersOf(hole).length);
}

const SAVED = [{ targetId: spellTargetId, succeeded: true }];
const FAILED = [{ targetId: spellTargetId, succeeded: false }];
const BOTH_FAIL = [spellTargetId, curseBystanderId].map((targetId) => ({
  targetId,
  succeeded: false,
}));
const WITH_BYSTANDER: BattleInput = { extraTargetIds: [curseBystanderId] };

function flameStrikeOn(saves: SceneAnswers["saves"]): Scene {
  return cast(
    flameStrikeUnitId,
    5,
    {
      ...(saves === undefined ? {} : { saves }),
      ownDice: [
        [
          [2, 2, 2, 2, 2],
          [2, 2, 2, 2, 2],
        ],
      ],
    },
    WITH_BYSTANDER,
  );
}

function magicMissile(allocations: Darts): Scene {
  return cast(
    magicMissileUnitId,
    1,
    magicMissileAnswers(allocations),
    WITH_BYSTANDER,
  );
}

function answerHeatMetal(hole: BattleHole) {
  if (hole.kind === "objectTargetChoice") {
    return spellManufacturedMetalObjectTargetFill({
      hole,
      objectId: battleObjectId("cursed-heated-armor"),
      spellId: heatMetalUnitId,
      casterId: spellCasterId,
    });
  }
  return hole.kind === "objectContactTargets"
    ? spellObjectContactTargetsFill({ hole, targetIds: [spellTargetId] })
    : undefined;
}

const heatMetal = cast(heatMetalUnitId, 2, {
  ownDice: [[[1, 1]]],
  answer: answerHeatMetal,
});

/** Heat Metal's damage again, with the caster's Bonus Action a turn later. */
const heatMetalAgain: Scene = {
  ...heatMetal,
  play: (session) => {
    const nextTurn = endedTurn(endedTurn(heatMetal.play(session).state));
    return playScene(
      nextTurn,
      bonusSpellAct({
        session: at(session, nextTurn),
        spellId: heatMetalUnitId,
      }).subject,
      { ownDice: [[[1, 1]]], answer: answerHeatMetal },
    );
  },
};

const spiritualWeaponAnswers: SceneAnswers = {
  ownDice: [[[4]]],
  answer: (hole) => {
    if (hole.kind === "spatialMeleeSpellAttackProxyPosition") {
      return spatialMeleeSpellAttackProxyPositionFill({ hole });
    }
    return hole.kind === "targetChoice"
      ? spatialMeleeSpellAttackProxyTargetFill(
          hole,
          spiritualWeaponUnitId,
          spellCasterId,
          spellTargetId,
        )
      : undefined;
  },
};

const spiritualWeapon: Scene = {
  battle: { preparedSpells: [spellRecord(spiritualWeaponUnitId)] },
  play: (session) =>
    playScene(
      session.state,
      bonusSpellAct({ session, spellId: spiritualWeaponUnitId, slotLevel: 2 })
        .subject,
      spiritualWeaponAnswers,
    ),
};

/** Spiritual Weapon's attack again, a turn later. */
const spiritualWeaponAgain: Scene = {
  ...spiritualWeapon,
  play: (session) => {
    const nextTurn = endedTurn(endedTurn(spiritualWeapon.play(session).state));
    return playScene(
      nextTurn,
      bonusSpellAct({
        session: at(session, nextTurn),
        spellId: spiritualWeaponUnitId,
      }).subject,
      spiritualWeaponAnswers,
    );
  },
};

const chromaticOrb = (
  attack: "hit" | "critical",
  own: readonly number[],
): Scene =>
  cast(chromaticOrbUnitId, 1, {
    attack,
    ownDice: [[own]],
    answer: (hole) =>
      hole.kind === "damageTypeChoice"
        ? damageTypeChoiceFill(hole, "fire")
        : undefined,
  });

function areaFill(spellId: string, hole: BattleHole) {
  if (hole.kind !== "spellAreaChoice") return undefined;
  if (spellId === cloudkillUnitId) return cloudkillAreaFill(hole);
  if (spellId === moonbeamUnitId) return moonbeamAreaFill(hole);
  if (spellId === flamingSphereUnitId) return flamingSphereAreaFill(hole);
  if (spellId === spikeGrowthUnitId) return spikeGrowthAreaFill(hole);
  return {
    kind: "spellAreaChoice" as const,
    holeId: hole.holeId,
    value: {
      kind: "casterDesignatedSelfEmanationArea" as const,
      areaId: battleAreaId("cursed-spirit-guardians"),
      unaffectedCreatureIds: [],
    },
  };
}

/** A lasting area the caster creates, then its later damage. */
function lastingArea(
  spellId: string,
  slotLevel: number,
  later: (session: BattleRuntimeSession, cast: BattleState) => PlayedScene,
): Scene {
  return {
    battle: { preparedSpells: [spellRecord(spellId)] },
    play: (session) => {
      const { state } = playScene(
        session.state,
        spellAct({ session, spellId, slotLevel }).subject,
        {
          ownDice: [],
          answer: (hole) =>
            hole.kind === "damageTypeChoice"
              ? damageTypeChoiceFill(hole, "radiant")
              : areaFill(spellId, hole),
        },
      );
      return later(session, state);
    },
  };
}

function cloudkill(saves: SceneAnswers["saves"] = FAILED): Scene {
  return lastingArea(cloudkillUnitId, 5, (session, state) =>
    playScene(
      state,
      cloudkillAreaHazardSaveAct(
        at(session, state),
        spellTargetId,
        "appearsInArea",
      ).subject,
      { saves, ownDice: [[[2, 2, 2, 2, 2]]] },
    ),
  );
}

const moonbeam = lastingArea(moonbeamUnitId, 2, (session, state) => {
  const targetTurn = endedTurn(state);
  return playScene(
    targetTurn,
    moonbeamEndTurnSaveAct(at(session, targetTurn)).subject,
    { ownDice: [[[3, 4]]] },
  );
});

const flamingSphereEndTurn = lastingArea(
  flamingSphereUnitId,
  2,
  (session, state) => {
    const targetTurn = endedTurn(state);
    return playScene(
      targetTurn,
      flamingSphereEndTurnAct(at(session, targetTurn)).subject,
      { ownDice: [[[3, 4]]] },
    );
  },
);

const flamingSphereRam = lastingArea(flamingSphereUnitId, 2, (session, state) =>
  playScene(state, flamingSphereRamAct(at(session, state)).subject, {
    saves: SAVED,
    ownDice: [[[3, 4]]],
    answer: (hole) =>
      hole.kind === "movableZoneRamMovement"
        ? flamingSphereRamMovementFill(hole)
        : undefined,
  }),
);

const spiritGuardians = lastingArea("spirit_guardians", 3, (_, state) => {
  const targetTurn = endedTurn(state);
  const area = requireCombatant(targetTurn, spellCasterId).activeEffects.find(
    (effect) => effect.kind === "persistentAreaSaveDamage",
  );
  if (area === undefined) throw new Error("Expected Spirit Guardians.");
  return playScene(
    targetTurn,
    {
      tag: "runtimeCommand",
      actorId: spellTargetId,
      command: "persistentAreaSaveDamageSave",
      areaMembershipTrigger: {
        kind: "turnEndInArea",
        areaId: area.areaId,
        effectRef: area.effectRef,
      },
    },
    { ownDice: [[[2, 2, 2]]] },
  );
});

const spikeGrowth = lastingArea(spikeGrowthUnitId, 2, (_, state) => {
  const targetTurn = endedTurn(state);
  const hazard = requireCombatant(targetTurn, spellCasterId).activeEffects.find(
    (effect) => effect.kind === "areaMovementDistanceDamage",
  );
  if (hazard === undefined) throw new Error("Expected Spike Growth.");
  return playScene(
    targetTurn,
    { tag: "runtimeCommand", actorId: spellTargetId, command: "move" },
    {
      ownDice: [[[1, 1]]],
      answer: (hole) =>
        hole.kind === "movement"
          ? movementFill(hole, {
              path: testMovementPath({
                distanceFeet: 5,
                difficultTerrain: "areaDifficultTerrain",
              }),
              provokedOpportunityAttacks: [],
              areaDifficultTerrain: {
                kind: "areaDifficultTerrain",
                sources: [
                  {
                    kind: "areaMovementDistanceDamage",
                    effectRef: hazard.effectRef,
                    sourceCombatantId: spellCasterId,
                    sourceProcedureRef: hazard.sourceProcedureRef,
                    areaId: spikeGrowthAreaId,
                    damageDistanceFeet: movementFeet(5),
                  },
                ],
              },
            })
          : undefined,
    },
  );
});

/** Acid Arrow's later roll, as the target's turn ends. */
const acidArrowTurnEnd: Scene = {
  battle: { preparedSpells: [spellRecord(acidArrowUnitId)] },
  play: (session) => {
    const hit = playScene(
      session.state,
      spellAct({ session, spellId: acidArrowUnitId, slotLevel: 2 }).subject,
      { ownDice: [[[1, 1, 1, 1]]] },
    );
    return playScene(endedTurn(hit.state), endTurnSubject(spellTargetId), {
      ownDice: [[[1, 1]]],
    });
  },
};

/** Fire Shield's damage back to the target, whose Longsword hit the caster. */
const fireShield: Scene = {
  battle: { preparedSpells: [spellRecord("fire_shield")] },
  play: (session) => {
    const shielded = playScene(
      session.state,
      spellAct({ session, spellId: "fire_shield", slotLevel: 4 }).subject,
      {
        ownDice: [],
        answer: (hole) =>
          hole.kind === "damageTypeChoice"
            ? damageTypeChoiceFill(hole, "fire")
            : undefined,
      },
    );
    const targetTurn = endedTurn(shielded.state);
    const attack = discoverBattleActs(at(session, targetTurn)).find(
      ({ subject, presentation }) =>
        subject.tag === "action" &&
        subject.action === "attack" &&
        presentation.kind === "attack" &&
        presentation.name === "Longsword",
    );
    if (attack === undefined) throw new Error("Expected the target's attack.");
    const hit = playScene(targetTurn, attack.subject, {
      actorId: spellTargetId,
      targetId: spellCasterId,
      ownDice: [[[1]]],
    });
    return playScene(
      hit.state,
      {
        tag: "runtimeCommand",
        actorId: spellTargetId,
        command: "resolveMeleeHitRetaliatoryDamage",
        targetId: spellTargetId,
        retaliatorId: spellCasterId,
      },
      { ownDice: [[[3, 3]]] },
    );
  },
};

/** The burning that a smite left, as the target's turn starts. */
const smiteTurnStart: Scene = {
  battle: { preparedSpells: [spellRecord(acidArrowUnitId)] },
  play: (session) => {
    const { procedureRef } = spellAct({
      session,
      spellId: acidArrowUnitId,
      slotLevel: 2,
    }).subject;
    const state = battleStateWithAllocatedEffectForTest({
      state: session.state,
      ownerId: spellTargetId,
      effect: {
        kind: "spellTurnStartDamageAndSave",
        source: "afterHitTimedDamageAndSave",
        sourceProcedureRef: procedureRef,
        sourceCombatantId: spellCasterId,
        damage: { expr: { dice: 1, dieSize: 6 }, damageType: "fire" },
        save: {
          ability: "con",
          dc: { kind: "caster_spell_save_dc" },
          successEnds: "spell",
        },
        castOn: { actorId: spellCasterId, round: Round(1) },
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
      },
    });
    return playScene(state, endTurnSubject(spellCasterId), {
      ownDice: [[[3]]],
    });
  },
};

/** A spell the caster readies, released on the target's turn. */
function readied(
  spellId: string,
  slotLevel: number | undefined,
  scene: Scene,
  answers: SceneAnswers,
): Scene {
  return {
    ...scene,
    play: (session) => {
      const { subject } = spellAct({
        session,
        spellId,
        ...(slotLevel === undefined ? {} : { slotLevel }),
      });
      const held = requireResolved(
        resolveBattleSubject({
          state: session.state,
          subject: {
            ...subject,
            mode: { tag: "ready", trigger: "saveFailed" },
          },
          fills: [],
        }),
      ).state;
      return playScene(
        endedTurn(held),
        {
          tag: "runtimeCommand",
          actorId: spellTargetId,
          command: "releaseReadiedSpell",
          readiedSpellCasterId: spellCasterId,
          procedureRef: subject.procedureRef,
        },
        answers,
      );
    },
  };
}

/** The bystander, willing, exhales Dragon's Breath on the target. */
function dragonsBreath(saves: SceneAnswers["saves"]): Scene {
  return {
    battle: {
      ...WITH_BYSTANDER,
      preparedSpells: [spellRecord(dragonsBreathUnitId)],
    },
    play: (session) => {
      const { state } = playScene(
        session.state,
        bonusSpellAct({ session, spellId: dragonsBreathUnitId, slotLevel: 2 })
          .subject,
        {
          ownDice: [],
          answer: (hole) =>
            hole.kind === "spellTargetList"
              ? knownWillingSpellTargetListFill(
                  hole,
                  spellCasterId,
                  dragonsBreathUnitId,
                  [curseBystanderId],
                )
              : hole.kind === "damageTypeChoice"
                ? damageTypeChoiceFill(hole, "fire")
                : undefined,
        },
      );
      let turn = endedTurn(state);
      while (currentActorId(turn) !== curseBystanderId) turn = endedTurn(turn);
      const exhale = discoverBattleActCandidates(turn).find(
        ({ subject }) =>
          subject.tag === "runtimeCommand" &&
          subject.command === "grantedAreaSaveDamageAction",
      );
      if (exhale === undefined) throw new Error("Expected the exhalation.");
      return playScene(turn, exhale.subject, {
        ownDice: [[[3, 3, 3]]],
        answer: (hole) =>
          hole.kind === "savingThrowOutcome"
            ? {
                kind: "savingThrowOutcome",
                holeId: hole.holeId,
                value: {
                  area: {
                    originAnchorId: curseBystanderId,
                    affectedTargetIds: (saves ?? FAILED).map(
                      ({ targetId }) => targetId,
                    ),
                  },
                  outcomes: (saves ?? FAILED).map((save) => ({
                    ...save,
                    withoutRoll: true as const,
                  })),
                },
              }
            : undefined,
      });
    },
  };
}

describe("Bestow Curse's extra damage", () => {
  test("is a 1d8 Necrotic rider of the caster's on the damage roll", () => {
    const { cursed } = compare(
      cast("fire_bolt", undefined, { ownDice: [[[4]]] }),
    );
    expect(cursed.damageHoles.flatMap(curseRidersOf)).toEqual([
      {
        kind: "spellCurseDamageRider",
        sourceProcedureRef: expect.anything(),
        sourceCombatantId: spellCasterId,
        targetCombatantId: spellTargetId,
        damage: { expr: { dice: 1, dieSize: 8 }, damageType: "necrotic" },
      },
    ]);
  });

  // `rolls` counts the curse's dice groups in each damage roll.
  test.each<{
    readonly name: string;
    readonly scene: Scene;
    readonly rolls: readonly number[];
    readonly dice?: number;
  }>([
    { name: "a weapon attack's hit", scene: longswordAttack(), rolls: [1] },
    {
      name: "a weapon attack's Critical Hit, doubled",
      scene: longswordAttack({ attack: "critical" }),
      rolls: [1],
      dice: 2,
    },
    {
      name: "a spell attack's hit",
      scene: cast(guidingBoltUnitId, 1, { ownDice: [[[1, 1, 1, 1]]] }),
      rolls: [1],
    },
    {
      name: "a spell attack's Critical Hit, doubled",
      scene: cast("fire_bolt", undefined, {
        attack: "critical",
        ownDice: [[[2, 2]]],
      }),
      rolls: [1],
      dice: 2,
    },
    {
      name: "a spell attack's miss that still deals damage, in full",
      scene: cast(acidArrowUnitId, 2, {
        attack: "miss",
        ownDice: [[[2, 2, 2, 2]]],
      }),
      rolls: [1],
    },
    {
      name: "each ray of a spell that makes several attack rolls",
      scene: cast(scorchingRayUnitId, 2, {
        ownDice: [[[1, 1]], [[1, 1]], [[1, 1]]],
      }),
      rolls: [1, 1, 1],
      dice: 3,
    },
    {
      name: "a failed save against a spell",
      scene: cast(sacredFlameUnitId, undefined, { ownDice: [[[4]]] }),
      rolls: [1],
    },
    {
      name: "a successful save that halves the spell's own damage",
      scene: flameStrikeOn(SAVED),
      rolls: [1],
    },
    {
      name: "one creature of an area spell's",
      scene: flameStrikeOn(BOTH_FAIL),
      rolls: [1],
    },
    {
      name: "Magic Missile's darts, once",
      scene: magicMissile([
        { targetId: curseBystanderId, count: 1 },
        { targetId: spellTargetId, count: 2 },
      ]),
      rolls: [1],
    },
    {
      name: "both of Ice Knife's damage rolls",
      scene: cast(iceKnifeUnitId, 1, {
        ownDice: [[[5]], [[3, 3]]],
        answer: (hole) =>
          hole.kind === "savingThrowOutcome"
            ? {
                kind: "savingThrowOutcome",
                holeId: hole.holeId,
                value: {
                  area: {
                    originAnchorId: spellTargetId,
                    affectedTargetIds: [spellTargetId],
                  },
                  outcomes: FAILED.map((save) => ({
                    ...save,
                    withoutRoll: true as const,
                  })),
                },
              }
            : undefined,
      }),
      rolls: [1, 1],
      dice: 2,
    },
    { name: "Heat Metal's damage", scene: heatMetal, rolls: [1] },
    {
      name: "Heat Metal's damage on a later turn",
      scene: heatMetalAgain,
      rolls: [1],
      // The curse added to the casting's damage too.
      dice: 2,
    },
    {
      name: "Spiritual Weapon's hit",
      scene: spiritualWeapon,
      rolls: [1],
    },
    {
      name: "Spiritual Weapon's hit on a later turn",
      scene: spiritualWeaponAgain,
      rolls: [1],
      // The curse added to the casting's damage too.
      dice: 2,
    },
    {
      name: "a readied spell attack's damage",
      scene: readied(
        "fire_bolt",
        undefined,
        { ...cast("fire_bolt", undefined, { ownDice: [] }) },
        { ownDice: [[[4]]] },
      ),
      rolls: [1],
    },
    {
      name: "a readied Magic Missile's darts, once",
      scene: readied(
        magicMissileUnitId,
        1,
        magicMissile([]),
        magicMissileAnswers([{ targetId: spellTargetId, count: 3 }]),
      ),
      rolls: [1],
    },
    {
      name: "a spell's damage as the turn starts",
      scene: smiteTurnStart,
      rolls: [1],
    },
    {
      name: "Chromatic Orb's hit, whose d8 doesn't make it leap",
      scene: chromaticOrb("hit", [1, CURSE_DIE, 3]),
      rolls: [1],
    },
    {
      name: "Chromatic Orb's Critical Hit, doubled",
      scene: chromaticOrb("critical", [1, 2, 3, 4, 6, 7]),
      rolls: [1],
      dice: 2,
    },
    { name: "a lasting area's damage", scene: cloudkill(), rolls: [1] },
    {
      name: "a lasting area's damage halved by a save",
      scene: cloudkill(SAVED),
      rolls: [1],
    },
    { name: "a moving area's damage", scene: moonbeam, rolls: [1] },
    {
      name: "a rolling sphere's damage",
      scene: flamingSphereEndTurn,
      rolls: [1],
    },
    {
      name: "a ram's damage halved by a save",
      scene: flamingSphereRam,
      rolls: [1],
    },
    { name: "an Emanation's damage", scene: spiritGuardians, rolls: [1] },
    {
      name: "damage for moving in a spell's area",
      scene: spikeGrowth,
      rolls: [1],
    },
    {
      name: "a spell's damage as the turn ends",
      scene: acidArrowTurnEnd,
      rolls: [1],
      // The curse adds to the hit and to the later roll.
      dice: 2,
    },
    {
      name: "Fire Shield's damage back to a creature that hits its caster",
      scene: fireShield,
      rolls: [1],
    },
    {
      name: "the caster's spell that another creature breathes out",
      scene: dragonsBreath(SAVED),
      rolls: [1],
    },
  ])("joins $name", ({ scene, rolls, dice = 1 }) => {
    const { cursed, plain } = compare(scene);
    expect(riders(cursed)).toEqual(rolls);
    expect(riders(plain)).toEqual(rolls.map(() => 0));
    expect(hpOf(plain.state)).toBeLessThan(CURSED_HP);
    expect(hpOf(plain.state) - hpOf(cursed.state)).toBe(dice * CURSE_DIE);
    if (plain.state.combatants.has(curseBystanderId)) {
      expect(hpOf(cursed.state, curseBystanderId)).toBe(
        hpOf(plain.state, curseBystanderId),
      );
    }
    for (const hole of cursed.damageHoles) {
      expect(
        Schema.decodeUnknownSync(BattleHoleSchema)(
          Schema.encodeSync(BattleHoleSchema)(hole),
        ),
      ).toEqual(hole);
    }
  });

  test("names the doubled dice of a Critical Hit in the damage roll's label", () => {
    const labels = (attack: "hit" | "critical", own: readonly number[]) =>
      compare(chromaticOrb(attack, own)).cursed.damageHoles.map(
        ({ label }) => label,
      );
    expect(labels("hit", [1, 2, 3])).toEqual([
      expect.stringContaining("(1d8-necrotic)"),
    ]);
    expect(labels("critical", [1, 2, 3, 4, 6, 7])).toEqual([
      expect.stringContaining("(2d8-necrotic)"),
    ]);
  });

  test("doesn't join the caster's damage to another creature", () => {
    const { cursed, plain } = compare({
      battle: { ...WITH_BYSTANDER, cantrips: [spellRecord("fire_bolt")] },
      play: (session) =>
        playScene(
          session.state,
          spellAct({ session, spellId: "fire_bolt" }).subject,
          { targetId: curseBystanderId, ownDice: [[[4]]] },
        ),
    });
    expect(riders(cursed)).toEqual([0]);
    expect(hpOf(cursed.state, curseBystanderId)).toBe(
      hpOf(plain.state, curseBystanderId),
    );
  });

  test("doesn't join another creature's damage to the target", () => {
    const session = curseBattle({
      ...WITH_BYSTANDER,
      cantrips: [spellRecord("fire_bolt")],
    });
    const { subject } = spellAct({ session, spellId: "fire_bolt" });
    const hitWithCurseOf = (casterId: CombatantId) =>
      playScene(
        withDamageCurse(session.state, {
          casterId,
          targetId: spellTargetId,
          sourceProcedureRef: subject.procedureRef,
        }),
        subject,
        { ownDice: [[[4]]] },
      );
    expect(riders(hitWithCurseOf(spellCasterId))).toEqual([1]);
    expect(riders(hitWithCurseOf(curseBystanderId))).toEqual([0]);
  });

  test("isn't rolled for a weapon attack that misses", () => {
    const { cursed } = compare(
      longswordAttack({ attack: "miss", ownDice: [] }),
    );
    expect(hpOf(cursed.state)).toBe(CURSED_HP);
  });

  test("is part of the damage the target's Concentration save answers", () => {
    const saves: (readonly [damageAmount: number, dc: number])[] = [];
    compare({
      ...longswordAttack(),
      play: (session) => {
        const target = requireCombatant(session.state, spellTargetId);
        const subject = weaponAttackSubject(session, "Longsword");
        return playScene(
          {
            ...session.state,
            combatants: new Map(session.state.combatants).set(spellTargetId, {
              ...target,
              concentration: {
                sourceProcedureRef: subject.procedureRef,
                effectKind: "spellEffect",
              },
            }),
          },
          subject,
          {
            attack: "critical",
            ownDice: [[[8, 8]]],
            answer: (hole) => {
              if (hole.kind !== "concentrationSavingThrow") return undefined;
              saves.push([hole.damageAmount, hole.dc]);
              return {
                kind: "concentrationSavingThrow",
                holeId: hole.holeId,
                value: { succeeded: true, withoutRoll: true },
              };
            },
          },
        );
      },
    });
    // One save for each creature: two 8s with the curse's two 5s, then without.
    expect(saves).toEqual([
      [26, 13],
      [16, 10],
    ]);
  });

  test.each([
    ["Heat Metal", heatMetal],
    ["Spiritual Weapon", spiritualWeapon],
  ])(
    "isn't added by a casting of %s whose Concentration ends the curse",
    (_name, { battle, play }) => {
      const cursed = play(cursedBattle("damage", battle, 3));
      const plain = play(cursedBattle("wisdom", battle, 3));
      expect(riders(cursed)).toEqual([0]);
      expect(hpOf(cursed.state)).toBe(hpOf(plain.state));
      expect(targetCurses(cursed.state)).toEqual([]);
    },
  );

  const fireBolt = cast("fire_bolt", undefined, { ownDice: [[[4]]] });

  test("isn't taken by a creature immune to the rest of the damage", () => {
    const { cursed } = compare({
      ...fireBolt,
      battle: { ...fireBolt.battle, targetStatBlock: immuneTo("fire") },
    });
    expect(riders(cursed)).toEqual([1]);
    expect(hpOf(cursed.state)).toBe(
      hpOf(cursedBattle("damage", { targetStatBlock: immuneTo("fire") }).state),
    );
  });

  test("takes the creature's Immunity to Necrotic damage", () => {
    const { cursed, plain } = compare({
      ...fireBolt,
      battle: { ...fireBolt.battle, targetStatBlock: immuneTo("necrotic") },
    });
    expect(hpOf(cursed.state)).toBe(hpOf(plain.state));
  });

  test.each<{ readonly name: string; readonly scene: Scene }>([
    { name: "an attack", scene: longswordAttack() },
    { name: "a spell attack", scene: fireBolt },
    { name: "a save spell", scene: flameStrikeOn(FAILED) },
    {
      name: "Magic Missile",
      scene: magicMissile([{ targetId: spellTargetId, count: 3 }]),
    },
    { name: "Heat Metal", scene: heatMetal },
    { name: "Chromatic Orb", scene: chromaticOrb("hit", [1, 2, 3]) },
    { name: "a lasting area", scene: cloudkill() },
    { name: "a moving area", scene: moonbeam },
    { name: "a rolling sphere", scene: flamingSphereEndTurn },
    { name: "movement in an area", scene: spikeGrowth },
    { name: "the turn's start", scene: smiteTurnStart },
    { name: "the turn's end", scene: acidArrowTurnEnd },
    { name: "damage back for a melee hit", scene: fireShield },
    { name: "an exhalation", scene: dragonsBreath(FAILED) },
  ])("refuses dice that aren't the curse's 1d8 on $name", ({ scene }) => {
    const { fills, resolve } = scene.play(cursedBattle("damage", scene.battle));
    const refused = (
      change: (groups: RolledDiceFill["value"]) => readonly RolledDiceGroup[],
    ) =>
      resolve(
        fills.map((fill) => {
          if (fill.kind !== "rolledDice") return fill;
          const [first, ...rest] = change(fill.value);
          return first === undefined
            ? fill
            : { ...fill, value: [first, ...rest] };
        }),
      );
    const curseDie = (groups: RolledDiceFill["value"]) => groups.slice(-1);
    for (const changed of [
      refused((groups) => groups.slice(0, -1)),
      refused((groups) => [...groups, ...curseDie(groups)]),
      refused((groups) => [
        ...groups.slice(0, -1),
        { results: [DieRollResult(9)] },
      ]),
      refused((groups) => [
        ...groups.slice(0, -1),
        { results: [DieRollResult(1), DieRollResult(1)] },
      ]),
    ]) {
      expect(changed).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    }
  });
});
