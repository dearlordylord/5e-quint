import { Result } from "effect";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  battleProcedureExecutionRefForTest,
  battleResolutionHolesForTest,
  characterBattleFeatureInitForTest,
  movementFill,
  triggeredUseDecisionFill,
} from "./battle-runtime.test-support.ts";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-MISSING-MIRROR-IMAGE mirror_image
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-mirror-image-hit-interception
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.MIRROR_IMAGE_HIT_INTERCEPTION
import { abilityModifier } from "@dnd/shared-algebras/armor-class-algebra";
import {
  classLevel,
  movementFeet,
  PositiveInteger,
  proficiencyBonus,
  type Condition,
} from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  unitLibrary,
  fireBoltUnitId,
  iceKnifeUnitId,
  fighterRemarkableAthleteUnitId,
  mirrorImageUnitId,
  scorchingRayUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
  requireCombatant,
  requireResultHole,
  statBlockAttackAct,
  zeroAbilityWeaponAttack,
  statBlockWithCreatureType,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  battleUnitRefWithSupportProfiles,
  applyCondition,
  battleCreatureStateWithKnockOutPreservedConditions,
  combatantId,
  discoverBattleActs,
  elapsedTimeTicks,
  endTurn,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";
import type {
  BattleActiveEffect,
  BattleFill,
  BattleHole,
  BattleRuntimeSession,
  BattleState,
  BattleTargetSpatialFact,
  CombatantId,
} from "./unit-profile-admission.test-support.ts";

type MirrorImageDuplicateRollHole = Extract<
  BattleHole,
  { readonly kind: "rolledDice" }
> & {
  readonly duplicateHitInterceptionRoll: {
    readonly targetId: CombatantId;
    readonly sourceProcedureRef: ReturnType<
      typeof battleProcedureExecutionRefForTest
    >;
    readonly sourceCombatantId: CombatantId;
    readonly remainingDuplicates: 1 | 2 | 3;
    readonly dieSize: 6;
    readonly successAtLeast: 3;
  };
};
type MirrorImageActiveEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "duplicateHitInterception" }
>;

describe("L12G-MISSING-MIRROR-IMAGE deterministic Mirror Image admission", () => {
  test("mirror_image casts as a self timed duplicate pool without Concentration", () => {
    const attackerId = combatantId("unit-profile-mirror-image-attacker");
    const state = mirrorImageBattle(attackerId);
    const cast = castMirrorImage(state);
    const caster = requireCombatant(cast.state, spellCasterId);
    const mirrorImage = activeMirrorImage(caster.activeEffects);
    if (mirrorImage === null) {
      throw new Error("Expected an active Mirror Image effect.");
    }

    expect(caster.concentration).toBeNull();
    expect(mirrorImage).toMatchObject({
      kind: "duplicateHitInterception",
      sourceProcedureRef: mirrorImage.sourceProcedureRef,
      sourceCombatantId: spellCasterId,
      remainingDuplicates: 3,
      expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
    });
  });

  test("incoming attack-roll hit asks for a Mirror Image duplicate roll before damage", () => {
    const attackerId = combatantId("unit-profile-mirror-image-hole-attacker");
    const cast = castMirrorImage(mirrorImageBattle(attackerId));
    const attack = attackThroughRoll({
      session: cast,
      attackerId,
      targetId: spellCasterId,
    });
    const mirrorImage = activeMirrorImage(
      requireCombatant(cast.state, spellCasterId).activeEffects,
    );
    if (mirrorImage === null) {
      throw new Error("Expected an active Mirror Image effect.");
    }
    const sourceProcedureRef = mirrorImage.sourceProcedureRef;

    expect(attack.mirrorHole).toMatchObject({
      duplicateHitInterceptionRoll: {
        targetId: spellCasterId,
        sourceProcedureRef,
        sourceCombatantId: spellCasterId,
        remainingDuplicates: 3,
        dieSize: 6,
        successAtLeast: 3,
      },
    });
  });

  test("successful duplicate roll redirects the hit and destroys one duplicate without damaging the caster", () => {
    const attackerId = combatantId(
      "unit-profile-mirror-image-success-attacker",
    );
    const cast = castMirrorImage(mirrorImageBattle(attackerId));
    const attack = attackThroughRoll({
      session: cast,
      attackerId,
      targetId: spellCasterId,
    });
    const priorHp = Number(requireCombatant(attack.state, spellCasterId).hp);
    const result = resolveBattleSubject({
      state: attack.state,
      subject: attack.subject,
      fills: [
        attack.targetFill,
        attack.attackFill,
        damageRollFillWithGroups(attack.mirrorHole, [[1, 2, 3]]),
      ],
    });

    expect(result).toMatchObject({ tag: "resolved" });
    if (result.tag !== "resolved") {
      throw new Error("Expected Mirror Image duplicate hit to resolve.");
    }
    const caster = requireCombatant(result.state, spellCasterId);
    expect(Number(caster.hp)).toBe(priorHp);
    expect(activeMirrorImage(caster.activeEffects)?.remainingDuplicates).toBe(
      2,
    );
  });

  test("failed duplicate roll keeps the caster as the hit target and proceeds to damage", () => {
    const attackerId = combatantId("unit-profile-mirror-image-fail-attacker");
    const cast = castMirrorImage(mirrorImageBattle(attackerId));
    const attack = attackThroughRoll({
      session: cast,
      attackerId,
      targetId: spellCasterId,
    });
    const damageHole = requireNonMirrorRolledDiceHole(
      resolveBattleSubject({
        state: attack.state,
        subject: attack.subject,
        fills: [
          attack.targetFill,
          attack.attackFill,
          damageRollFillWithGroups(attack.mirrorHole, [[1, 2, 2]]),
        ],
      }),
    );
    const priorHp = Number(requireCombatant(attack.state, spellCasterId).hp);
    const damaged = resolveBattleSubject({
      state: attack.state,
      subject: attack.subject,
      fills: [
        attack.targetFill,
        attack.attackFill,
        damageRollFillWithGroups(attack.mirrorHole, [[1, 2, 2]]),
        damageRollFillWithGroups(damageHole, [[1]]),
      ],
    });

    expect(damaged).toMatchObject({ tag: "resolved" });
    if (damaged.tag !== "resolved") {
      throw new Error(
        "Expected failed Mirror Image duplicate roll to damage caster.",
      );
    }
    const caster = requireCombatant(damaged.state, spellCasterId);
    expect(Number(caster.hp)).toBeLessThan(priorHp);
    expect(activeMirrorImage(caster.activeEffects)?.remainingDuplicates).toBe(
      3,
    );
  });

  test.each([
    { spellId: scorchingRayUnitId, naturalD20: 15, remainingAttacks: 2 },
    { spellId: scorchingRayUnitId, naturalD20: 20, remainingAttacks: 2 },
    { spellId: fireBoltUnitId, naturalD20: 20, remainingAttacks: 0 },
  ])(
    "Mirror Image redirects a natural $naturalD20 on $spellId and preserves critical-hit movement",
    ({ spellId, naturalD20, remainingAttacks }) => {
      const session = mirrorImageBattleWithRemarkableAthleteAttacker();
      const cast = castMirrorImage(session);
      const attackerTurn = attackerTurnState(cast.state);
      const attackerSession = battleRuntimeSessionForTest({
        ...cast,
        state: attackerTurn.state,
      });
      const act = spellAct({
        session: attackerSession,
        spellId,
      });
      const targetFills = act.initialHoles
        .filter(
          (
            hole,
          ): hole is Extract<
            (typeof act.initialHoles)[number],
            {
              readonly kind: "targetChoice";
            }
          > => hole.kind === "targetChoice",
        )
        .map((target) =>
          spellTargetFill(target, spellId, spellTargetId, spellCasterId),
        );
      const attack = requireResultHole(
        resolveBattleSubject({
          state: attackerTurn.state,
          subject: act.subject,
          fills: targetFills,
        }),
        "attackRoll",
      );
      const attackFill = attackRollFill(attack, {
        total: naturalD20 + 5,
        naturalD20,
        ...(attack.rollMode === undefined ? {} : { rollMode: attack.rollMode }),
      });
      const duplicateRoll = requireMirrorImageDuplicateRollHole(
        resolveBattleSubject({
          state: attackerTurn.state,
          subject: act.subject,
          fills: [...targetFills, attackFill],
        }),
      );
      const firstAttackFills: BattleFill[] = [
        ...targetFills,
        attackFill,
        damageRollFillWithGroups(duplicateRoll, [[1, 2, 3]]),
      ];
      if (naturalD20 === 20) {
        const pending = resolveBattleSubject({
          state: attackerTurn.state,
          subject: act.subject,
          fills: firstAttackFills,
        });
        if (pending.tag !== "needsHoles") {
          throw new Error("Expected the critical hit to offer movement.");
        }
        const decision = requireResultHole(pending, "triggeredUseDecision");
        expect(
          activeMirrorImage(
            requireCombatant(pending.state, spellCasterId).activeEffects,
          )?.remainingDuplicates,
        ).toBe(3);
        expect(decision.label).toBe("Remarkable Athlete");
        firstAttackFills.push(triggeredUseDecisionFill(decision, "use"));
        const movement = requireResultHole(
          resolveBattleSubject({
            state: attackerTurn.state,
            subject: act.subject,
            fills: firstAttackFills,
          }),
          "movement",
        );
        firstAttackFills.push(
          movementFill(movement, {
            distanceFeet: 10,
            provokedOpportunityAttacks: [],
          }),
        );
      }
      const fills = [...firstAttackFills];
      for (let index = 0; index < remainingAttacks; index++) {
        const nextAttack = requireResultHole(
          resolveBattleSubject({
            state: attackerTurn.state,
            subject: act.subject,
            fills,
          }),
          "attackRoll",
        );
        expect(nextAttack.holeId).not.toBe(attack.holeId);
        fills.push(
          attackRollFill(nextAttack, {
            total: 6,
            naturalD20: 1,
            ...(nextAttack.rollMode === undefined
              ? {}
              : { rollMode: nextAttack.rollMode }),
          }),
        );
      }
      const resolved = resolveBattleSubject({
        state: attackerTurn.state,
        subject: act.subject,
        fills,
      });

      expect(resolved).toMatchObject({ tag: "resolved" });
      if (resolved.tag !== "resolved") {
        throw new Error("Expected the redirected spell to resolve.");
      }
      expect(
        activeMirrorImage(
          requireCombatant(resolved.state, spellCasterId).activeEffects,
        )?.remainingDuplicates,
      ).toBe(2);
    },
  );

  test.each([
    { attack: fireBoltUnitId, naturalD20: 15, next: [] },
    { attack: scorchingRayUnitId, naturalD20: 15, next: ["attackRoll"] },
    { attack: iceKnifeUnitId, naturalD20: 15, next: ["savingThrowOutcome"] },
    { attack: "weapon", naturalD20: 15, next: [] },
    ...[fireBoltUnitId, scorchingRayUnitId, iceKnifeUnitId, "weapon"].map(
      (attack) => ({ attack, naturalD20: 20, next: ["triggeredUseDecision"] }),
    ),
  ])(
    "a natural $naturalD20 on $attack redirected from an adjacent Paralyzed caster offers critical-hit movement only on the 20: next $next",
    ({ attack, naturalD20, next }) => {
      const cast = castMirrorImage(
        mirrorImageBattleWithRemarkableAthleteAttacker(),
      );
      const state = withCondition(
        attackerTurnState(cast.state).state,
        spellCasterId,
        "paralyzed",
      );
      const session = battleRuntimeSessionForTest({ ...cast, state });
      const act =
        attack === "weapon"
          ? weaponAttackAct(session)
          : spellAct({ session, spellId: attack });
      const { subject } = act;
      const targetFills = act.initialHoles
        .filter((hole) => hole.kind === "targetChoice")
        .map((hole) => adjacentTargetFill(hole, attack));
      const roll = requireResultHole(
        resolveBattleSubject({ state, subject, fills: targetFills }),
        "attackRoll",
      );
      const fills: BattleFill[] = [
        ...targetFills,
        attackRollFill(roll, {
          total: 25,
          naturalD20,
          rollMode: "advantage",
        }),
      ];
      const duplicateRoll = requireMirrorImageDuplicateRollHole(
        resolveBattleSubject({ state, subject, fills }),
      );
      fills.push(damageRollFillWithGroups(duplicateRoll, [[1, 2, 3]]));
      const redirected = resolveBattleSubject({ state, subject, fills });

      expect(redirected.tag).toBe(
        next.length === 0 ? "resolved" : "needsHoles",
      );
      expect(
        redirected.tag === "needsHoles"
          ? battleResolutionHolesForTest(redirected).map((hole) => hole.kind)
          : [],
      ).toEqual(next);
    },
  );

  test("successful roll with the final duplicate removes the active effect", () => {
    const attackerId = combatantId("unit-profile-mirror-image-final-attacker");
    const cast = castMirrorImage(mirrorImageBattle(attackerId));
    const oneDuplicate = withDuplicateHitInterceptionDuplicateCount(
      cast.state,
      1,
    );
    const attack = attackThroughRoll({
      session: battleRuntimeSessionForTest({ ...cast, state: oneDuplicate }),
      attackerId,
      targetId: spellCasterId,
    });
    const result = resolveBattleSubject({
      state: attack.state,
      subject: attack.subject,
      fills: [
        attack.targetFill,
        attack.attackFill,
        damageRollFillWithGroups(attack.mirrorHole, [[3]]),
      ],
    });

    expect(result).toMatchObject({ tag: "resolved" });
    if (result.tag !== "resolved") {
      throw new Error("Expected final Mirror Image duplicate hit to resolve.");
    }
    expect(
      activeMirrorImage(
        requireCombatant(result.state, spellCasterId).activeEffects,
      ),
    ).toBeNull();
  });

  // "Unaffected by this spell if it has the Blinded condition, Blindsight, or
  // Truesight": the spell names no range, so having the sense is enough.
  test.each([
    { kind: "blindsight", distanceFeet: 30 },
    { kind: "blindsight", distanceFeet: 80 },
    { kind: "truesight", distanceFeet: 30 },
    { kind: "truesight", distanceFeet: 80 },
  ] as const)(
    "Mirror Image is bypassed at $distanceFeet feet by an attacker that has $kind 30 feet",
    ({ kind, distanceFeet }) => {
      const attackerId = combatantId(`unit-profile-mirror-image-${kind}`);
      const cast = castMirrorImage(
        mirrorImageBattle(attackerId, [
          { kind, rangeFeet: PositiveInteger(30) },
        ]),
      );
      const damageHole = attackDamageHole({
        session: cast,
        attackerId,
        attackName: "Shortbow",
        distanceFeet,
      });

      expect("duplicateHitInterceptionRoll" in damageHole).toBe(false);
    },
  );

  test("Mirror Image still intercepts an attacker that has Darkvision", () => {
    const attackerId = combatantId("unit-profile-mirror-image-darkvision");
    const { mirrorHole } = attackThroughRoll({
      session: castMirrorImage(
        mirrorImageBattle(attackerId, [
          { kind: "darkvision", rangeFeet: PositiveInteger(60) },
        ]),
      ),
      attackerId,
      targetId: spellCasterId,
    });

    expect(mirrorHole.duplicateHitInterceptionRoll.targetId).toBe(
      spellCasterId,
    );
  });

  test("Mirror Image is bypassed when the attacker has Blinded", () => {
    const attackerId = combatantId(
      "unit-profile-mirror-image-blinded-attacker",
    );
    const cast = castMirrorImage(mirrorImageBattle(attackerId));
    const blinded = withCondition(cast.state, attackerId, "blinded");
    const damageHole = attackDamageHole({
      session: battleRuntimeSessionForTest({ ...cast, state: blinded }),
      attackerId,
    });

    expect("duplicateHitInterceptionRoll" in damageHole).toBe(false);
  });
});

function mirrorImageBattle(
  attackerId: CombatantId,
  senses?: Parameters<typeof statBlockWithCreatureType>[1],
): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [spellRecord(mirrorImageUnitId)],
    spellSlots: [{ spellLevel: 2, count: 1 }],
    statBlockTargets: [
      {
        combatantId: attackerId,
        statBlock: statBlockWithCreatureType("humanoid", senses),
        initiative: 19,
      },
    ],
  });
}

function mirrorImageBattleWithRemarkableAthleteAttacker(): BattleRuntimeSession {
  const mirrorImage = spellRecord(mirrorImageUnitId);
  const scorchingRay = spellRecord(scorchingRayUnitId);
  const unit = unitLibrary.requireUnit(fighterRemarkableAthleteUnitId);
  const unitRef = Result.getOrThrow(
    battleUnitRefWithSupportProfiles({
      unitRef: { unitId: unit.id },
      unit,
    }),
  );
  return spellBattle({
    preparedSpells: [mirrorImage],
    targetAttack: zeroAbilityWeaponAttack("weapon_longsword"),
    spellSlots: [{ spellLevel: 2, count: 1 }],
    targetClassLevels: [
      { className: "wizard", level: 3 },
      { className: "fighter", level: 3 },
    ],
    targetUnitRefs: [unitRef],
    targetUnitFeatures: [
      characterBattleFeatureInitForTest(unit, [
        { className: "fighter", level: classLevel(3) },
      ]),
    ],
    targetSpellcasting: {
      spellcastingSource: {
        tag: "classSpellcasting",
        className: "wizard",
        abilityModifier: abilityModifier(3),
      },
      proficiencyBonus: proficiencyBonus(2),
      canCastSpells: true,
      cantrips: [spellRecord(fireBoltUnitId)],
      preparedSpells: [scorchingRay, spellRecord(iceKnifeUnitId)],
      featurePreparedSpells: [],
      spellAccesses: [],
      spellbookRitualSpellAccesses: [],
      invocationSpellAccesses: [],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    },
  });
}

function castMirrorImage(session: BattleRuntimeSession): BattleRuntimeSession {
  const act = spellAct({
    session,
    spellId: mirrorImageUnitId,
    slotLevel: 2,
  });
  expect(act.initialHoles).toEqual([]);
  expect(battleActSpellPresentation(act)?.invocation).toMatchObject({
    tag: "spellSlot",
    spellId: mirrorImageUnitId,
    slotLevel: 2,
    procedure: "duplicateHitInterception",
  });
  const result = resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [],
  });
  expect(result).toMatchObject({ tag: "resolved" });
  if (result.tag !== "resolved") {
    throw new Error("Expected Mirror Image to resolve.");
  }
  return battleRuntimeSessionForTest({ ...session, state: result.state });
}

function attackerTurnState(
  state: BattleState,
): Extract<ReturnType<typeof endTurn>, { readonly tag: "resolved" }> {
  const attackerTurn = endTurn({ state, actorId: spellCasterId });
  expect(attackerTurn).toMatchObject({ tag: "resolved" });
  if (attackerTurn.tag !== "resolved") {
    throw new Error("Expected to advance to Mirror Image attacker turn.");
  }
  return attackerTurn;
}

function attackThroughRoll(input: {
  readonly session: BattleRuntimeSession;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly targetFacts?: readonly BattleTargetSpatialFact[];
}): {
  readonly state: BattleState;
  readonly subject: ReturnType<typeof statBlockAttackAct>["subject"];
  readonly targetFill: Extract<BattleFill, { readonly kind: "targetChoice" }>;
  readonly attackFill: Extract<BattleFill, { readonly kind: "attackRoll" }>;
  readonly mirrorHole: MirrorImageDuplicateRollHole;
} {
  const attackerTurn = attackerTurnState(input.session.state);
  const attackerSession = battleRuntimeSessionForTest({
    ...input.session,
    state: attackerTurn.state,
  });
  const attack = statBlockAttackAct(
    attackerSession,
    input.attackerId,
    "Scimitar",
  );
  const target = requireResultHole(
    resolveBattleSubject({
      state: attackerTurn.state,
      subject: attack.subject,
      fills: [],
    }),
    "targetChoice",
  );
  const targetFill = attackTargetFill(
    target,
    input.attackerId,
    input.targetId,
    input.targetFacts ?? [],
  );
  const attackRoll = requireResultHole(
    resolveBattleSubject({
      state: attackerTurn.state,
      subject: attack.subject,
      fills: [targetFill],
    }),
    "attackRoll",
  );
  const attackFill = attackRollFill(attackRoll, {
    total: 20,
    naturalD20: 15,
    ...(attackRoll.rollMode === undefined
      ? {}
      : { rollMode: attackRoll.rollMode }),
  });
  const mirrorHole = requireMirrorImageDuplicateRollHole(
    resolveBattleSubject({
      state: attackerTurn.state,
      subject: attack.subject,
      fills: [targetFill, attackFill],
    }),
  );
  return {
    state: attackerTurn.state,
    subject: attack.subject,
    targetFill,
    attackFill,
    mirrorHole,
  };
}

function attackDamageHole(input: {
  readonly session: BattleRuntimeSession;
  readonly attackerId: CombatantId;
  readonly attackName?: "Scimitar" | "Shortbow";
  readonly distanceFeet?: number;
}): Extract<BattleHole, { readonly kind: "rolledDice" }> {
  const attackerTurn = attackerTurnState(input.session.state);
  const attackerSession = battleRuntimeSessionForTest({
    ...input.session,
    state: attackerTurn.state,
  });
  const attack = statBlockAttackAct(
    attackerSession,
    input.attackerId,
    input.attackName ?? "Scimitar",
  );
  const target = requireResultHole(
    resolveBattleSubject({
      state: attackerTurn.state,
      subject: attack.subject,
      fills: [],
    }),
    "targetChoice",
  );
  const targetFill = attackTargetFill(
    target,
    input.attackerId,
    spellCasterId,
    [],
    input.distanceFeet,
  );
  const attackRoll = requireResultHole(
    resolveBattleSubject({
      state: attackerTurn.state,
      subject: attack.subject,
      fills: [targetFill],
    }),
    "attackRoll",
  );
  const attackFill = attackRollFill(attackRoll, {
    total: 20,
    naturalD20: 15,
    ...(attackRoll.rollMode === undefined
      ? {}
      : { rollMode: attackRoll.rollMode }),
  });
  return requireNonMirrorRolledDiceHole(
    resolveBattleSubject({
      state: attackerTurn.state,
      subject: attack.subject,
      fills: [targetFill, attackFill],
    }),
  );
}

function requireMirrorImageDuplicateRollHole(
  result: ReturnType<typeof resolveBattleSubject>,
): MirrorImageDuplicateRollHole {
  const hole = requireResultHole(result, "rolledDice");
  if (
    !("duplicateHitInterceptionRoll" in hole) ||
    hole.duplicateHitInterceptionRoll.sourceProcedureRef === undefined
  ) {
    throw new Error("Expected Mirror Image duplicate roll hole.");
  }
  return {
    ...hole,
    duplicateHitInterceptionRoll: {
      ...hole.duplicateHitInterceptionRoll,
      sourceProcedureRef: hole.duplicateHitInterceptionRoll.sourceProcedureRef,
    },
  };
}

function requireNonMirrorRolledDiceHole(
  result: ReturnType<typeof resolveBattleSubject>,
): Extract<BattleHole, { readonly kind: "rolledDice" }> {
  const hole = requireResultHole(result, "rolledDice");
  if ("duplicateHitInterceptionRoll" in hole) {
    throw new Error("Expected ordinary damage roll hole.");
  }
  return hole;
}

function activeMirrorImage(
  effects: readonly BattleActiveEffect[],
): MirrorImageActiveEffect | null {
  return (
    effects.find(
      (effect): effect is MirrorImageActiveEffect =>
        effect.kind === "duplicateHitInterception",
    ) ?? null
  );
}

function withDuplicateHitInterceptionDuplicateCount(
  state: BattleState,
  remainingDuplicates: 1 | 2 | 3,
): BattleState {
  const caster = requireCombatant(state, spellCasterId);
  return {
    ...state,
    combatants: new Map(state.combatants).set(spellCasterId, {
      ...caster,
      activeEffects: caster.activeEffects.map((effect) =>
        effect.kind === "duplicateHitInterception"
          ? { ...effect, remainingDuplicates }
          : effect,
      ),
    }),
  };
}

function withCondition(
  state: BattleState,
  id: CombatantId,
  condition: Condition,
): BattleState {
  const creature = requireCombatant(state, id);
  return {
    ...state,
    combatants: new Map(state.combatants).set(
      id,
      battleCreatureStateWithKnockOutPreservedConditions(
        creature,
        applyCondition(creature.standaloneConditions, condition),
      ),
    ),
  };
}

function weaponAttackAct(session: BattleRuntimeSession) {
  const act = discoverBattleActs(session).find(
    ({ subject }) => subject.tag === "action" && subject.action === "attack",
  );
  if (act === undefined) throw new Error("Expected a weapon attack act.");
  return act;
}

function adjacentTargetFill(
  hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
  attack: string,
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  if (attack === "weapon")
    return attackTargetFill(hole, spellTargetId, spellCasterId);
  const fill = spellTargetFill(hole, attack, spellTargetId, spellCasterId);
  return {
    ...fill,
    spatialFacts: (fill.spatialFacts ?? []).map((fact) =>
      fact.kind === "spellTarget"
        ? { ...fact, distanceFeet: movementFeet(5) }
        : fact,
    ),
  };
}
