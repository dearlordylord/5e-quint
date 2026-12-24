// The end of a turn beside a Flaming Sphere and the start of the next one, whose
// Cloudkill moves: two failed saves in one boundary, each with a Reaction to it.
// Played question by question through the host's transactions, the battle saved
// and loaded at each. It knows nothing of how the runtime goes on afterwards.
import { describe, expect, test } from "vitest";
import { battleFrontierInterruptDecisionForState } from "./battle-runtime.test-support.ts";
import type { CombatantId } from "./index.ts";
import {
  castThroughReactions,
  reopenedCast,
} from "./spell-cast-reactions.test-support.ts";
import {
  answerTurnEnd,
  boundarySession,
  CLOUD_DAMAGE,
  cloudCasterId,
  RAY_DAMAGE,
  SPHERE_DAMAGE,
  type Played,
  type Scene,
} from "./turn-end-reactions.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { flamingSphereEndTurnAct } from "./unit-profile-admission-spell-fill.test-support.ts";

function playTurnEnd(scene: Scene): Played {
  const session = boundarySession(scene.noRay, scene.waitsFor);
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

  test("damage at the end of a turn opens a Reaction that ends the effect behind it", () => {
    const play = playTurnEnd({
      waitsFor: "afterDamage",
      ray: { window: 1, at: cloudCasterId },
      concentrates: false,
    });
    expect(play.offered).toEqual([spellTargetId]);
    expect(lost(play, spellTargetId)).toBe(SPHERE_DAMAGE);
    expect(lost(play, cloudCasterId)).toBe(RAY_DAMAGE);
    expect(play.asked).not.toContain("persistentAreaSourceTurnTranslation");
  });

  test("damage at the start of a turn opens a Reaction, and both happen once", () => {
    const play = playTurnEnd({
      waitsFor: "afterDamage",
      ray: { window: 2, at: cloudCasterId },
    });
    expect(play.offered).toEqual([spellTargetId, spellTargetId]);
    expect(lost(play, spellTargetId)).toBe(SPHERE_DAMAGE + CLOUD_DAMAGE);
    expect(lost(play, cloudCasterId)).toBe(RAY_DAMAGE);
  });
});
