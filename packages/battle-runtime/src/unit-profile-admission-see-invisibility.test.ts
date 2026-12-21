import { movementFeet } from "@dnd/shared/types";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-FOLLOWUP-SEE-INVISIBILITY-RUNTIME-SUPPORT see_invisibility
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-see-invisible-observer-sight
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SEE_INVISIBILITY_OBSERVER_SIGHT
import { describe, expect, test } from "vitest";
import {
  combatantCanSee,
  combatantSightOfTarget,
  seeInvisibleRevealsEtherealWitness,
  seeInvisibleRevealsInvisibleObject,
  type BattleResolutionResult,
  type BattleRuntimeSession,
  type BattleState,
  combatantId,
} from "./index.ts";
import {
  requireCombatant,
  statBlockWithCreatureType,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  seeInvisibilityDurationTicks,
  seeInvisibilityUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellAct } from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  applyCondition,
  battleCreatureStateWithKnockOutPreservedConditions,
  canSpendAction,
  difficultyClass,
  elapsedTimeTicks,
  hasCondition,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";
import { tickDurationEffects } from "./battle-reducer/turn-boundary-lifecycle.ts";

const observerId = combatantId("unit-profile-see-invisibility-observer");

describe("L12G-FOLLOWUP-SEE-INVISIBILITY-RUNTIME-SUPPORT deterministic See Invisibility admission", () => {
  test("see_invisibility admits as a self timed observer-sight spell", () => {
    const spell = spellRecord(seeInvisibilityUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const act = spellAct({
      session,
      spellId: seeInvisibilityUnitId,
      slotLevel: 2,
    });

    expect(act.initialHoles).toEqual([]);
    const presentation = battleActSpellPresentation(act);
    if (presentation === undefined) {
      throw new Error("Expected See Invisibility spell presentation.");
    }
    expect(presentation.invocation).toMatchObject({
      tag: "spellSlot",
      spellId: seeInvisibilityUnitId,
      slotLevel: 2,
      procedure: "seeInvisibleObserverSight",
    });

    const cast = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [],
      }),
    );

    expect(requireCombatant(cast.state, spellCasterId)).toEqual(
      expect.objectContaining({
        concentration: null,
        activeEffects: [
          expect.objectContaining({
            kind: "seeInvisibleAndEthereal",
            sourceProcedureRef: presentation.procedureRef,
            sourceCombatantId: spellCasterId,
            expiresAt: {
              kind: "duration",
              durationTicks: seeInvisibilityDurationTicks,
            },
          }),
        ],
      }),
    );
    expect(canSpendAction(cast.state.currentTurnResources, "magic")).toBe(
      false,
    );
    expect(
      cast.state.currentTurnResources.spellSlotUsesThisTurn.some(
        (use) => use.kind === "committed",
      ),
    ).toBe(true);
  });

  test("see_invisibility is observer-scoped and does not remove the target's Invisible condition", () => {
    const session = withInvisibleTarget(
      spellBattle({
        preparedSpells: [spellRecord(seeInvisibilityUnitId)],
        spellSlots: [{ spellLevel: 2, count: 1 }],
        statBlockTargets: [
          {
            combatantId: observerId,
            statBlock: statBlockWithCreatureType("humanoid"),
            initiative: 9,
          },
        ],
      }),
    );

    expect(combatantCanSee(session.state, spellCasterId, spellTargetId)).toBe(
      false,
    );
    expect(combatantCanSee(session.state, observerId, spellTargetId)).toBe(
      false,
    );

    const cast = castSeeInvisibility(session);

    expect(combatantCanSee(cast.state, spellCasterId, spellTargetId)).toBe(
      true,
    );
    expect(combatantCanSee(cast.state, observerId, spellTargetId)).toBe(false);
    expect(
      hasCondition(
        combatantConditions(
          BATTLE_WITHOUT_AURAS,
          requireCombatant(cast.state, spellTargetId),
        ),
        "invisible",
      ),
    ).toBe(true);
    expect(requireCombatant(cast.state, spellTargetId).activeEffects).toEqual(
      [],
    );
    expect(
      seeInvisibleRevealsInvisibleObject(cast.state, {
        observerId: spellCasterId,
        objectHasInvisibleCondition: true,
        hasSightLine: true,
        blockedByOpaqueCover: false,
      }),
    ).toBe(true);
    expect(
      seeInvisibleRevealsInvisibleObject(cast.state, {
        observerId,
        objectHasInvisibleCondition: true,
        hasSightLine: true,
        blockedByOpaqueCover: false,
      }),
    ).toBe(false);
  });

  test("see_invisibility object witnesses still require Invisible plus a clear sight line", () => {
    const cast = castSeeInvisibility(
      spellBattle({
        preparedSpells: [spellRecord(seeInvisibilityUnitId)],
        spellSlots: [{ spellLevel: 2, count: 1 }],
      }),
    );

    expect(
      seeInvisibleRevealsInvisibleObject(cast.state, {
        observerId: spellCasterId,
        objectHasInvisibleCondition: false,
        hasSightLine: true,
        blockedByOpaqueCover: false,
      }),
    ).toBe(false);
    expect(
      seeInvisibleRevealsInvisibleObject(cast.state, {
        observerId: spellCasterId,
        objectHasInvisibleCondition: true,
        hasSightLine: false,
        blockedByOpaqueCover: false,
      }),
    ).toBe(false);
    expect(
      seeInvisibleRevealsInvisibleObject(cast.state, {
        observerId: spellCasterId,
        objectHasInvisibleCondition: true,
        hasSightLine: true,
        blockedByOpaqueCover: true,
      }),
    ).toBe(false);
  });

  test("see_invisibility condition sight is observer-specific for a Hidden Invisible target", () => {
    const session = withHiddenInvisibleTarget();
    const cast = castSeeInvisibility(session);

    expect(combatantCanSee(cast.state, spellCasterId, spellTargetId)).toBe(
      true,
    );
    expect(combatantCanSee(cast.state, observerId, spellTargetId)).toBe(false);
    expect(
      combatantSightOfTarget({
        session: battleRuntimeSessionForTest({
          state: cast.state,
          context: session.context,
        }),
        observerId: spellCasterId,
        targetId: spellTargetId,
        spatial: {
          distanceFeet: movementFeet(5),
          cover: "none",
          hasSightLine: true,
          illumination: "brightLight",
          obscuredBy: "heavyObscurement",
        },
      }),
    ).toEqual({ tag: "notLocated" });
    expect(requireCombatant(cast.state, spellTargetId).hidden).toEqual({
      discoveryDc: difficultyClass(16),
    });
    expect(
      hasCondition(
        combatantConditions(
          BATTLE_WITHOUT_AURAS,
          requireCombatant(cast.state, spellTargetId),
        ),
        "invisible",
      ),
    ).toBe(true);
  });

  test("see_invisibility expires on duration tick and keeps Ethereal visibility observer-scoped", () => {
    const cast = castSeeInvisibility(
      spellBattle({
        preparedSpells: [spellRecord(seeInvisibilityUnitId)],
        spellSlots: [{ spellLevel: 2, count: 1 }],
        statBlockTargets: [
          {
            combatantId: observerId,
            statBlock: statBlockWithCreatureType("humanoid"),
            initiative: 9,
          },
        ],
      }),
    );

    expect(
      seeInvisibleRevealsEtherealWitness(cast.state, {
        observerId: spellCasterId,
        targetPlane: "ethereal",
        hasSightLine: true,
        blockedByOpaqueCover: false,
      }),
    ).toBe(true);
    expect(
      seeInvisibleRevealsEtherealWitness(cast.state, {
        observerId,
        targetPlane: "ethereal",
        hasSightLine: true,
        blockedByOpaqueCover: false,
      }),
    ).toBe(false);

    expect(
      seeInvisibleRevealsEtherealWitness(cast.state, {
        observerId: spellCasterId,
        targetPlane: "material",
        hasSightLine: true,
        blockedByOpaqueCover: false,
      }),
    ).toBe(false);
    expect(
      seeInvisibleRevealsEtherealWitness(cast.state, {
        observerId: spellCasterId,
        targetPlane: "ethereal",
        hasSightLine: false,
        blockedByOpaqueCover: false,
      }),
    ).toBe(false);
    expect(
      seeInvisibleRevealsEtherealWitness(cast.state, {
        observerId: spellCasterId,
        targetPlane: "ethereal",
        hasSightLine: true,
        blockedByOpaqueCover: true,
      }),
    ).toBe(false);

    const nearlyExpired: BattleState = {
      ...cast.state,
      combatants: new Map(
        Array.from(cast.state.combatants.entries()).map(([id, combatant]) => [
          id,
          id !== spellCasterId
            ? combatant
            : {
                ...combatant,
                activeEffects: combatant.activeEffects.map((effect) =>
                  effect.kind === "seeInvisibleAndEthereal"
                    ? {
                        ...effect,
                        expiresAt: {
                          kind: "duration",
                          durationTicks: elapsedTimeTicks(1),
                        },
                      }
                    : effect,
                ),
              },
        ]),
      ),
    };
    const expired = {
      ...nearlyExpired,
      combatants: tickDurationEffects(nearlyExpired.combatants).value,
    };

    expect(requireCombatant(expired, spellCasterId).activeEffects).toEqual(
      expect.not.arrayContaining([
        expect.objectContaining({ kind: "seeInvisibleAndEthereal" }),
      ]),
    );
    expect(
      seeInvisibleRevealsEtherealWitness(expired, {
        observerId: spellCasterId,
        targetPlane: "ethereal",
        hasSightLine: true,
        blockedByOpaqueCover: false,
      }),
    ).toBe(false);
  });
});

function castSeeInvisibility(
  session: BattleRuntimeSession,
): Extract<BattleResolutionResult, { readonly tag: "resolved" }> {
  const act = spellAct({
    session,
    spellId: seeInvisibilityUnitId,
    slotLevel: 2,
  });
  return requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [],
    }),
  );
}

function withInvisibleTarget(
  session: BattleRuntimeSession,
): BattleRuntimeSession {
  const target = requireCombatant(session.state, spellTargetId);
  return battleRuntimeSessionForTest({
    ...session,
    state: {
      ...session.state,
      combatants: new Map(session.state.combatants).set(spellTargetId, {
        ...battleCreatureStateWithKnockOutPreservedConditions(
          target,
          applyCondition(target.standaloneConditions, "invisible"),
        ),
      }),
    },
  });
}

function withHiddenInvisibleTarget(): BattleRuntimeSession {
  const session = withInvisibleTarget(
    spellBattle({
      preparedSpells: [spellRecord(seeInvisibilityUnitId)],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      statBlockTargets: [
        {
          combatantId: observerId,
          statBlock: statBlockWithCreatureType("humanoid"),
          initiative: 5,
        },
      ],
    }),
  );
  const target = requireCombatant(session.state, spellTargetId);
  return battleRuntimeSessionForTest({
    ...session,
    state: {
      ...session.state,
      combatants: new Map(session.state.combatants).set(spellTargetId, {
        ...target,
        hidden: { discoveryDc: difficultyClass(16) },
      }),
    },
  });
}

function requireResolved(
  result: BattleResolutionResult,
): Extract<BattleResolutionResult, { readonly tag: "resolved" }> {
  expect(result).toMatchObject({ tag: "resolved" });
  if (result.tag !== "resolved") {
    throw new Error("Expected battle subject to resolve.");
  }
  return result;
}
