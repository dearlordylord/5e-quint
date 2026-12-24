// A battle at the end of a turn beside a Flaming Sphere, with a Cloudkill that
// moves at the start of the next one, and the table's answers to it.
import {
  attackRollFill,
  combatantId,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  targetFill,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleRuntimeSession,
  BattleState,
  CombatantId,
} from "./index.ts";
import {
  cloudkillUnitId,
  flamingSphereUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  readyTargetRayOfFrost,
  spellBattleWithTargetRayOfFrost,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  cloudkillAreaFill,
  flamingSphereAreaFill,
  singleTargetSavingThrowOutcomeFill,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  endTurn,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

export const cloudCasterId = combatantId("cloud-caster");
export const SPHERE_DAMAGE = 2;
export const CLOUD_DAMAGE = 5;
export const RAY_DAMAGE = 4;

export type Played = {
  readonly end: BattleState;
  readonly asked: readonly string[];
  readonly offered: readonly CombatantId[];
};

export type Scene = {
  /** At which failed save the creature lets go of its Readied ray, and at whom. */
  readonly ray?: { readonly window: 1 | 2; readonly at: CombatantId };
  /** Whether a caster the ray hits keeps Concentration. */
  readonly concentrates?: boolean;
  /** The creature holds no ray at all, so no window can open. */
  readonly noRay?: true;
  /** What the ray waits for, a failed save when nothing is said. */
  readonly waitsFor?: "afterDamage";
};

const resolved = (result: ReturnType<typeof endTurn>): BattleState => {
  if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
  return result.state;
};

/** Round 2, the creature's turn: a sphere beside it and a cloud about to move. */
export function boundarySession(
  noRay = false,
  trigger: Parameters<typeof readyTargetRayOfFrost>[1] = "saveFailed",
): BattleRuntimeSession {
  const session = spellBattleWithTargetRayOfFrost({
    preparedSpells: [spellRecord(flamingSphereUnitId)],
    spellSlots: [{ spellLevel: 2, count: 1 }],
    casterHp: 100,
    casterMaxHp: 100,
    targetHp: 100,
    targetMaxHp: 100,
    extraTargetIds: [cloudCasterId],
    extraTargetHp: 100,
    extraTargetMaxHp: 100,
    extraTargetSpellcasting: wizardSpellcasting({
      cantrips: [],
      preparedSpells: [spellRecord(cloudkillUnitId)],
      spellSlots: [{ spellLevel: 5, count: 1 }],
    }),
  });
  const at = (state: BattleState) =>
    battleRuntimeSessionForTest({ ...session, state });
  const sphere = spellAct({
    session,
    spellId: flamingSphereUnitId,
    slotLevel: 2,
  });
  const withSphere = resolved(
    resolveBattleSubject({
      state: session.state,
      subject: sphere.subject,
      fills: [
        flamingSphereAreaFill(
          requireHole(sphere.initialHoles, "spellAreaChoice"),
        ),
      ],
    }),
  );
  const targetsTurn = resolved(
    endTurn({ state: withSphere, actorId: spellCasterId }),
  );
  const cloudsTurn = resolved(
    endTurn({ state: targetsTurn, actorId: spellTargetId }),
  );
  const cloud = spellAct({
    session: at(cloudsTurn),
    spellId: cloudkillUnitId,
    slotLevel: 5,
  });
  const withCloud = resolved(
    resolveBattleSubject({
      state: cloudsTurn,
      subject: cloud.subject,
      fills: [
        cloudkillAreaFill(requireHole(cloud.initialHoles, "spellAreaChoice")),
      ],
    }),
  );
  const casterAgain = resolved(
    endTurn({ state: withCloud, actorId: cloudCasterId }),
  );
  const targetAgain = resolved(
    endTurn({ state: casterAgain, actorId: spellCasterId }),
  );
  return noRay ? at(targetAgain) : readyTargetRayOfFrost(at(targetAgain), trigger);
}

export function answerTurnEnd(
  hole: BattleHole,
  scene: Scene,
  cloudReaches: readonly CombatantId[] = [spellTargetId],
): BattleFill {
  switch (hole.kind) {
    case "savingThrowOutcome": {
      const saver =
        "movableZone" in hole
          ? hole.movableZone?.targetId
          : "persistentAreaSaveDamage" in hole
            ? hole.persistentAreaSaveDamage?.targetId
            : undefined;
      if (saver === undefined) throw new Error(`Whose save? ${hole.label}`);
      return singleTargetSavingThrowOutcomeFill(hole, saver, false);
    }
    case "persistentAreaSourceTurnTranslation":
      return {
        kind: "persistentAreaSourceTurnTranslation",
        holeId: hole.holeId,
        value: { affectedCombatantIdsInResolutionOrder: cloudReaches },
      };
    case "rolledDice":
      return damageRollFillWithGroups(
        hole,
        "movableZone" in hole
          ? [[1, 1]]
          : "persistentAreaSaveDamage" in hole
            ? [[1, 1, 1, 1, 1]]
            : [[RAY_DAMAGE]],
      );
    case "concentrationSavingThrow":
      // The creature concentrates on its Readied ray too, and keeps it.
      return concentrationSavingThrowFill(
        hole,
        scene.concentrates !== false || hole.combatantId !== scene.ray?.at,
      );
    case "targetChoice":
      return targetFill(hole, scene.ray?.at ?? spellCasterId);
    case "attackRoll":
      return attackRollFill(hole, { total: 20, naturalD20: 15 });
    default:
      throw new Error(`Unexpected question ${hole.kind} ${hole.label}.`);
  }
}

