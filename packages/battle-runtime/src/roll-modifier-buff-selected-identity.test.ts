import { expect } from "vitest";
import { Match } from "effect";
import {
  endTurn,
  resolveBattleSubject,
} from "./battle-runtime.test-support.ts";
import {
  discoverBattleActCandidates,
  snapshotBattle,
  type BattleActiveEffect,
  type BattleResolutionResult,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import { battleActsWithReducerRouteEvents } from "./battle-act-composition.ts";
import {
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  damageTypeChoiceFill,
  requireSpellDamageReductionHole,
  savingThrowOutcomeFill,
  skillChoiceFill,
  spellTargetFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  rollModifierBuffBattle,
  spellRecord,
  actionSpellAct,
  requireHoleFromList,
  casterId,
  primaryTargetId,
  secondaryTargetId,
  requireResultHole,
  requireResolved,
  unarmedStrikeSubject,
  needsReductionHoles,
  type RollModifierBuffSpellId,
} from "./roll-modifier-buff.test-support.ts";

// UNIT-IDENTITY-EVIDENCE: selected-identity-replay roll-modifier-buff bless bane guidance resistance shield_of_faith
// UNIT-IDENTITY-REPLAY: roll-modifier-buff bless doBlessAttackAndSaveModifier
// UNIT-IDENTITY-REPLAY: roll-modifier-buff bane doBaneFailedSavePenalty
// UNIT-IDENTITY-REPLAY: roll-modifier-buff guidance doGuidanceSkillAbilityCheckModifier
// UNIT-IDENTITY-REPLAY: roll-modifier-buff resistance doResistanceReducesMatchingDamage
// UNIT-IDENTITY-REPLAY: roll-modifier-buff shield_of_faith doShieldOfFaithArmorClassBonus
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.passive-damage-resistance
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-damage-reduction
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-chosen-damage-resistance
// KERNEL-COVERAGE: parity-witness BATTLE.DAMAGE.TYPE_CHOICE_AND_REDUCTION

type RollModifierBuffSelectedIdentityProjection = {
  readonly casterConcentrating: boolean;
  readonly casterHp: number;
  readonly casterEffectCount: number;
  readonly primaryTargetEffectCount: number;
  readonly secondaryTargetEffectCount: number;
  readonly primaryTargetArmorClass: number;
  readonly primaryTargetHp: number;
  readonly d20ModifierSign: "+" | "-" | "none";
  readonly d20ModifierAttackRoll: boolean;
  readonly d20ModifierSavingThrow: boolean;
  readonly d20ModifierAbilityCheck: boolean;
  readonly d20ModifierSkill: "stealth" | "none";
  readonly invalidTargetRejected: boolean;
  readonly damageReductionType: "bludgeoning" | "none";
  readonly damageReductionUsed: boolean;
  readonly lastResult:
    | "init"
    | "bless"
    | "bane"
    | "guidance"
    | "resistance"
    | "shieldOfFaith";
};

type BonusActionSpellAct = ReturnType<
  typeof discoverBattleActCandidates
>[number] & {
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "bonusActionSpell" }
  >;
};

type D20RollModifierEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "d20RollModifier" }
>;

type SpellDamageReductionEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "spellDamageReduction" }
>;

defineSelectedIdentityReplayWitness({
  describeLabel: "Roll modifier buff selected identity replay",
  taskId: "roll-modifier-buff",
  initialProjection: projectRollModifierBuffSelectedIdentityState(
    rollModifierBuffBattle({ includeSecondaryTarget: true }),
    false,
    "init",
  ),
  expectedInitialProjection: {
    casterConcentrating: false,
    casterHp: 12,
    casterEffectCount: 0,
    primaryTargetEffectCount: 0,
    secondaryTargetEffectCount: 0,
    primaryTargetArmorClass: 10,
    primaryTargetHp: 12,
    d20ModifierSign: "none",
    d20ModifierAttackRoll: false,
    d20ModifierSavingThrow: false,
    d20ModifierAbilityCheck: false,
    d20ModifierSkill: "none",
    invalidTargetRejected: false,
    damageReductionType: "none",
    damageReductionUsed: false,
    lastResult: "init",
  },
  units: [
    {
      unitId: "bless",
      procedures: [
        {
          projectionAfter: {
            casterConcentrating: true,
            casterHp: 12,
            casterEffectCount: 0,
            primaryTargetEffectCount: 1,
            secondaryTargetEffectCount: 1,
            primaryTargetArmorClass: 10,
            primaryTargetHp: 12,
            d20ModifierSign: "+",
            d20ModifierAttackRoll: true,
            d20ModifierSavingThrow: true,
            d20ModifierAbilityCheck: false,
            d20ModifierSkill: "none",
            invalidTargetRejected: false,
            damageReductionType: "none",
            damageReductionUsed: false,
            lastResult: "bless",
          },
          actionName: "doBlessAttackAndSaveModifier",
          discover: blessAttackAndSaveModifier,
        },
      ],
    },
    {
      unitId: "bane",
      procedures: [
        {
          projectionAfter: {
            casterConcentrating: true,
            casterHp: 12,
            casterEffectCount: 0,
            primaryTargetEffectCount: 1,
            secondaryTargetEffectCount: 0,
            primaryTargetArmorClass: 10,
            primaryTargetHp: 12,
            d20ModifierSign: "-",
            d20ModifierAttackRoll: true,
            d20ModifierSavingThrow: true,
            d20ModifierAbilityCheck: false,
            d20ModifierSkill: "none",
            invalidTargetRejected: false,
            damageReductionType: "none",
            damageReductionUsed: false,
            lastResult: "bane",
          },
          actionName: "doBaneFailedSavePenalty",
          discover: baneFailedSavePenalty,
        },
      ],
    },
    {
      unitId: "guidance",
      procedures: [
        {
          projectionAfter: {
            casterConcentrating: true,
            casterHp: 12,
            casterEffectCount: 1,
            primaryTargetEffectCount: 0,
            secondaryTargetEffectCount: 0,
            primaryTargetArmorClass: 10,
            primaryTargetHp: 12,
            d20ModifierSign: "+",
            d20ModifierAttackRoll: false,
            d20ModifierSavingThrow: false,
            d20ModifierAbilityCheck: true,
            d20ModifierSkill: "stealth",
            invalidTargetRejected: true,
            damageReductionType: "none",
            damageReductionUsed: false,
            lastResult: "guidance",
          },
          actionName: "doGuidanceSkillAbilityCheckModifier",
          discover: guidanceSkillAbilityCheckModifier,
        },
      ],
    },
    {
      unitId: "resistance",
      procedures: [
        {
          projectionAfter: {
            casterConcentrating: true,
            casterHp: 12,
            casterEffectCount: 1,
            primaryTargetEffectCount: 0,
            secondaryTargetEffectCount: 0,
            primaryTargetArmorClass: 10,
            primaryTargetHp: 12,
            d20ModifierSign: "none",
            d20ModifierAttackRoll: false,
            d20ModifierSavingThrow: false,
            d20ModifierAbilityCheck: false,
            d20ModifierSkill: "none",
            invalidTargetRejected: false,
            damageReductionType: "bludgeoning",
            damageReductionUsed: true,
            lastResult: "resistance",
          },
          actionName: "doResistanceReducesMatchingDamage",
          discover: resistanceReducesMatchingDamage,
        },
      ],
    },
    {
      unitId: "shield_of_faith",
      procedures: [
        {
          projectionAfter: {
            casterConcentrating: true,
            casterHp: 12,
            casterEffectCount: 0,
            primaryTargetEffectCount: 1,
            secondaryTargetEffectCount: 0,
            primaryTargetArmorClass: 12,
            primaryTargetHp: 12,
            d20ModifierSign: "none",
            d20ModifierAttackRoll: false,
            d20ModifierSavingThrow: false,
            d20ModifierAbilityCheck: false,
            d20ModifierSkill: "none",
            invalidTargetRejected: false,
            damageReductionType: "none",
            damageReductionUsed: false,
            lastResult: "shieldOfFaith",
          },
          actionName: "doShieldOfFaithArmorClassBonus",
          discover: shieldOfFaithArmorClassBonus,
        },
      ],
    },
  ],
});

function blessAttackAndSaveModifier(): RollModifierBuffSelectedIdentityProjection {
  const state = rollModifierBuffBattle({
    preparedSpells: [spellRecord("bless")],
    includeSecondaryTarget: true,
  });
  const act = actionSpellAct(state, "bless");
  const targetList = requireHoleFromList(act.initialHoles, "spellTargetList");
  return resolvedProjection(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        spellTargetListFill(targetList, casterId, "bless", [
          primaryTargetId,
          secondaryTargetId,
        ]),
      ],
    }),
    false,
    "bless",
  );
}

function baneFailedSavePenalty(): RollModifierBuffSelectedIdentityProjection {
  const state = rollModifierBuffBattle({
    preparedSpells: [spellRecord("bane")],
    includeSecondaryTarget: true,
  });
  const act = actionSpellAct(state, "bane");
  const targetList = requireHoleFromList(act.initialHoles, "spellTargetList");
  const targetFill = spellTargetListFill(targetList, casterId, "bane", [
    primaryTargetId,
    secondaryTargetId,
  ]);
  const save = requireResultHole(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [targetFill],
    }),
    "savingThrowOutcome",
  );
  return resolvedProjection(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        targetFill,
        savingThrowOutcomeFill(save, [
          {
            targetId: primaryTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
          {
            targetId: secondaryTargetId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
      ],
    }),
    false,
    "bane",
  );
}

function guidanceSkillAbilityCheckModifier(): RollModifierBuffSelectedIdentityProjection {
  const state = rollModifierBuffBattle({
    cantrips: [spellRecord("guidance")],
    spellSlots: [],
  });
  const act = actionSpellAct(state, "guidance");
  const target = requireHoleFromList(act.initialHoles, "targetChoice");
  const skill = requireHoleFromList(act.initialHoles, "skillChoice");
  const invalidTarget = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [
      spellTargetFill(target, "guidance", casterId, primaryTargetId),
      skillChoiceFill(skill, "stealth"),
    ],
  });
  expect(invalidTarget).toMatchObject({
    tag: "invalid",
    reason: "invalidFill",
    message:
      "Spell target must be willing: its answer needs a spellTargetKnownWilling fact.",
  });
  return resolvedProjection(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        spellTargetFill(target, "guidance", casterId, casterId),
        skillChoiceFill(skill, "stealth"),
      ],
    }),
    true,
    "guidance",
  );
}

function resistanceReducesMatchingDamage(): RollModifierBuffSelectedIdentityProjection {
  const state = rollModifierBuffBattle({
    cantrips: [spellRecord("resistance")],
    spellSlots: [],
  });
  const act = actionSpellAct(state, "resistance");
  const target = requireHoleFromList(act.initialHoles, "targetChoice");
  const damageType = requireHoleFromList(act.initialHoles, "damageTypeChoice");
  const cast = requireResolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        spellTargetFill(target, "resistance", casterId, casterId),
        damageTypeChoiceFill(damageType, "bludgeoning"),
      ],
    }),
  );
  const nextTurn = requireResolved(
    endTurn({ state: cast.state, actorId: casterId }),
  );
  const postTurnState = nextTurn.state;
  const subject = unarmedStrikeSubject(postTurnState, primaryTargetId);
  const attackTarget = requireResultHole(
    resolveBattleSubject({ state: postTurnState, subject, fills: [] }),
    "targetChoice",
  );
  const targetFill = attackTargetFill(attackTarget, primaryTargetId, casterId);
  const attack = requireResultHole(
    resolveBattleSubject({
      state: postTurnState,
      subject,
      fills: [targetFill],
    }),
    "attackRoll",
  );
  const attackFill = attackRollFill(attack, {
    total: 18,
    naturalD20: 12,
  });
  const needsReduction = resolveBattleSubject({
    state: postTurnState,
    subject,
    fills: [targetFill, attackFill],
  });
  const reduction = requireSpellDamageReductionHole(
    needsReductionHoles(needsReduction),
  );
  return resolvedProjection(
    resolveBattleSubject({
      state: postTurnState,
      subject,
      fills: [
        targetFill,
        attackFill,
        damageRollFillWithGroups(reduction, [[1]]),
      ],
    }),
    false,
    "resistance",
  );
}

function shieldOfFaithArmorClassBonus(): RollModifierBuffSelectedIdentityProjection {
  const state = rollModifierBuffBattle({
    preparedSpells: [spellRecord("shield_of_faith")],
  });
  const act = bonusActionSpellAct(state, "shield_of_faith");
  const target = requireHoleFromList(act.initialHoles, "targetChoice");
  return resolvedProjection(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        spellTargetFill(target, "shield_of_faith", casterId, primaryTargetId),
      ],
    }),
    false,
    "shieldOfFaith",
  );
}

function resolvedProjection(
  result: BattleResolutionResult,
  invalidTargetRejected: boolean,
  lastResult: Exclude<
    RollModifierBuffSelectedIdentityProjection["lastResult"],
    "init"
  >,
): RollModifierBuffSelectedIdentityProjection {
  if (result.tag !== "resolved") {
    throw new Error(
      `Expected roll modifier buff action to resolve, got ${result.tag}.`,
    );
  }
  return projectRollModifierBuffSelectedIdentityState(
    result.state,
    invalidTargetRejected,
    lastResult,
  );
}

function bonusActionSpellAct(
  state: BattleState,
  spellId: RollModifierBuffSpellId,
): BonusActionSpellAct {
  const act = battleActsWithReducerRouteEvents(
    state,
    discoverBattleActCandidates(state),
  ).find(
    (candidate): candidate is BonusActionSpellAct =>
      candidate.subject.tag === "bonusActionSpell",
  );
  if (act === undefined) {
    throw new Error(`Expected ${spellId} Bonus Action Spell act.`);
  }
  return act;
}

function projectRollModifierBuffSelectedIdentityState(
  state: BattleState,
  invalidTargetRejected: boolean,
  lastResult: RollModifierBuffSelectedIdentityProjection["lastResult"],
): RollModifierBuffSelectedIdentityProjection {
  const snapshot = snapshotBattle(state);
  const caster = requiredSnapshotCombatant(snapshot.combatants, casterId);
  const primaryTarget = requiredSnapshotCombatant(
    snapshot.combatants,
    primaryTargetId,
  );
  const d20Modifier = firstTrackedD20Modifier(state);
  const damageReduction = firstTrackedDamageReduction(state);
  const d20ModifierSkill =
    d20Modifier === undefined
      ? "none"
      : Match.value(d20Modifier.skillFilter).pipe(
          Match.when({ kind: "none" }, () => "none" as const),
          Match.when({ kind: "choice" }, () => "none" as const),
          Match.when({ kind: "fixed" }, ({ skill }) =>
            skill === "stealth" ? ("stealth" as const) : ("none" as const),
          ),
          Match.exhaustive,
        );
  return {
    casterConcentrating: caster.concentrating,
    casterHp: caster.hp,
    casterEffectCount: trackedEffectCount(state, casterId),
    primaryTargetEffectCount: trackedEffectCount(state, primaryTargetId),
    secondaryTargetEffectCount: trackedEffectCount(state, secondaryTargetId),
    primaryTargetArmorClass: primaryTarget.armorClass,
    primaryTargetHp: primaryTarget.hp,
    d20ModifierSign: d20Modifier?.delta.sign ?? "none",
    d20ModifierAttackRoll: d20Modifier?.on.includes("attack_roll") ?? false,
    d20ModifierSavingThrow: d20Modifier?.on.includes("saving_throw") ?? false,
    d20ModifierAbilityCheck: d20Modifier?.on.includes("ability_check") ?? false,
    d20ModifierSkill,
    invalidTargetRejected,
    damageReductionType:
      damageReduction?.damageType === "bludgeoning" ? "bludgeoning" : "none",
    damageReductionUsed: damageReduction?.usedThisTurn ?? false,
    lastResult,
  };
}

function requiredSnapshotCombatant(
  combatants: ReturnType<typeof snapshotBattle>["combatants"],
  id: CombatantId,
): ReturnType<typeof snapshotBattle>["combatants"][number] {
  const combatant = combatants.find(
    (candidate) => candidate.combatantId === id,
  );
  if (combatant === undefined) {
    throw new Error(`Expected combatant ${id}.`);
  }
  return combatant;
}

function trackedEffectCount(
  state: BattleState,
  combatantId: CombatantId,
): number {
  return activeEffectsFor(state, combatantId).filter((effect) =>
    isCasterSpellEffect(state, effect),
  ).length;
}

function firstTrackedD20Modifier(
  state: BattleState,
): D20RollModifierEffect | undefined {
  return activeEffectsForTrackedCombatants(state).find(
    (effect): effect is D20RollModifierEffect =>
      effect.kind === "d20RollModifier" && isCasterSpellEffect(state, effect),
  );
}

function firstTrackedDamageReduction(
  state: BattleState,
): SpellDamageReductionEffect | undefined {
  return activeEffectsForTrackedCombatants(state).find(
    (effect): effect is SpellDamageReductionEffect =>
      effect.kind === "spellDamageReduction" &&
      isCasterSpellEffect(state, effect),
  );
}

function activeEffectsForTrackedCombatants(
  state: BattleState,
): readonly BattleActiveEffect[] {
  return [casterId, primaryTargetId, secondaryTargetId].flatMap((combatantId) =>
    activeEffectsFor(state, combatantId),
  );
}

function activeEffectsFor(
  state: BattleState,
  combatantId: CombatantId,
): readonly BattleActiveEffect[] {
  return state.combatants.get(combatantId)?.activeEffects ?? [];
}

// Each battle gives the caster one spell, so its procedure is the only source.
function isCasterSpellEffect(
  state: BattleState,
  effect: BattleActiveEffect,
): boolean {
  const caster = state.combatants.get(casterId);
  return (
    caster?.origin.kind === "character" &&
    "sourceProcedureRef" in effect &&
    caster.origin.execution.procedureBindings.some(
      ({ procedure, procedureRef }) =>
        procedure.kind === "spellInvocation" &&
        procedureRef === effect.sourceProcedureRef,
    )
  );
}
