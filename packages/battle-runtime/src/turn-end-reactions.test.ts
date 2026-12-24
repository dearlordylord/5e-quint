// The end of a turn beside a Flaming Sphere and the start of the next one, whose
// Cloudkill moves: two failed saves in one boundary, each with a Reaction to it.
// Played question by question through the host's transactions, the battle saved
// and loaded at each. It knows nothing of how the runtime goes on afterwards.
import { describe, expect, test } from "vitest";
import {
  attackRollFill,
  battleFrontierInterruptDecisionForState,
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
  castThroughReactions,
  reopenedCast,
} from "./spell-cast-reactions.test-support.ts";
import {
  cloudkillUnitId,
  flamingSphereUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  readyTargetRayOfFrost,
  spellBattleWithTargetRayOfFrost,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  cloudkillAreaFill,
  flamingSphereAreaFill,
  flamingSphereEndTurnAct,
  singleTargetSavingThrowOutcomeFill,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  endTurn,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

const cloudCasterId = combatantId("cloud-caster");
const SPHERE_DAMAGE = 2;
const CLOUD_DAMAGE = 5;
const RAY_DAMAGE = 4;

type Played = {
  readonly end: BattleState;
  readonly asked: readonly string[];
  readonly offered: readonly CombatantId[];
};

type Scene = {
  /** At which failed save the creature lets go of its Readied ray, and at whom. */
  readonly ray?: { readonly window: 1 | 2; readonly at: CombatantId };
  /** Whether a caster the ray hits keeps Concentration. */
  readonly concentrates?: boolean;
  /** The creature holds no ray at all, so no window can open. */
  readonly noRay?: true;
};

const resolved = (result: ReturnType<typeof endTurn>): BattleState => {
  if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
  return result.state;
};

/** Round 2, the creature's turn: a sphere beside it and a cloud about to move. */
export function boundarySession(noRay = false): BattleRuntimeSession {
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
  return noRay ? at(targetAgain) : readyTargetRayOfFrost(at(targetAgain));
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

function playTurnEnd(scene: Scene): Played {
  const session = boundarySession(scene.noRay);
  const asked: string[] = [];
  let window = 0;
  const { outcome, windows, state } = castThroughReactions({
    session,
    subject: flamingSphereEndTurnAct(session).subject,
    answer: (hole) => {
      asked.push(hole.kind);
      return answerTurnEnd(hole, scene);
    },
    decide: (responderId, pending) => {
      window += 1;
      if (window !== scene.ray?.window) return { kind: "decline", responderId };
      const choice = battleFrontierInterruptDecisionForState(
        pending,
      )?.choices.find((offered) => offered.kind === "nestedProcedure");
      if (
        choice?.kind !== "nestedProcedure" ||
        choice.subject.command !== "releaseReadiedSpell"
      )
        throw new Error("Expected the Readied ray.");
      return {
        kind: "resolve",
        responderId,
        choice: {
          kind: "releaseReadiedSpell",
          procedureRef: choice.subject.procedureRef,
          fills: [],
        },
      };
    },
    reopen: reopenedCast,
  });
  if (outcome !== "settled") throw new Error(`The turn's end is ${outcome}.`);
  return { end: state, asked, offered: windows };
}

const lost = ({ end }: Played, id: CombatantId): number =>
  100 - Number(end.combatants.get(id)?.hp);
const areas = ({ end }: Played): readonly string[] =>
  [...end.combatants.values()].flatMap(({ activeEffects }) =>
    activeEffects.flatMap((effect) =>
      effect.kind === "persistentAreaSaveDamage" ? [effect.lifecycle] : [],
    ),
  );

describe("the end of a turn and the start of the next, with Reactions", () => {
  test("nobody can react: both areas do their work once", () => {
    const play = playTurnEnd({ noRay: true });
    expect(play.offered).toEqual([]);
    expect(lost(play, spellTargetId)).toBe(SPHERE_DAMAGE + CLOUD_DAMAGE);
  });

  test("every Reaction declined: the same end, two windows", () => {
    const play = playTurnEnd({});
    expect(play.offered).toEqual([spellTargetId, spellTargetId]);
    expect(lost(play, spellTargetId)).toBe(SPHERE_DAMAGE + CLOUD_DAMAGE);
  });

  test("a ray at the sphere's failed save: the second effect still happens once", () => {
    const play = playTurnEnd({ ray: { window: 1, at: spellCasterId } });
    expect(play.offered).toEqual([spellTargetId]);
    expect(lost(play, spellCasterId)).toBe(RAY_DAMAGE);
    expect(lost(play, spellTargetId)).toBe(SPHERE_DAMAGE + CLOUD_DAMAGE);
    expect(areas(play)).toHaveLength(2);
  });

  test("a ray that ends the sphere at its failed save: the turn still ends", () => {
    const play = playTurnEnd({
      ray: { window: 1, at: spellCasterId },
      concentrates: false,
    });
    expect(lost(play, spellTargetId)).toBe(CLOUD_DAMAGE);
    expect(areas(play)).toEqual(["sourceTurnTranslation"]);
  });

  test("a ray at the first window that ends the cloud behind the second effect", () => {
    const play = playTurnEnd({
      ray: { window: 1, at: cloudCasterId },
      concentrates: false,
    });
    expect(lost(play, spellTargetId)).toBe(SPHERE_DAMAGE);
    expect(play.asked).not.toContain("persistentAreaSourceTurnTranslation");
    expect(areas(play)).toEqual(["collisionReposition"]);
  });

  test("a ray at the second window that ends the cloud in it", () => {
    const play = playTurnEnd({
      ray: { window: 2, at: cloudCasterId },
      concentrates: false,
    });
    expect(play.offered).toEqual([spellTargetId, spellTargetId]);
    expect(lost(play, spellTargetId)).toBe(SPHERE_DAMAGE);
    expect(lost(play, cloudCasterId)).toBe(RAY_DAMAGE);
  });
});
