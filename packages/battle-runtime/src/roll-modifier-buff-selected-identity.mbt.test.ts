import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay roll-modifier-buff bless bane guidance resistance shield_of_faith
// UNIT-IDENTITY-REPLAY: roll-modifier-buff bless doBlessAttackAndSaveModifier
// UNIT-IDENTITY-REPLAY: roll-modifier-buff bane doBaneFailedSavePenalty
// UNIT-IDENTITY-REPLAY: roll-modifier-buff guidance doGuidanceSkillAbilityCheckModifier
// UNIT-IDENTITY-REPLAY: roll-modifier-buff resistance doResistanceReducesMatchingDamage
// UNIT-IDENTITY-REPLAY: roll-modifier-buff shield_of_faith doShieldOfFaithArmorClassBonus
// KERNEL-COVERAGE: parity-witness BATTLE.DAMAGE.TYPE_CHOICE_AND_REDUCTION
import { describe, expect, it } from "vitest";
import { Match, Result } from "effect";
import {
  resolveBattleSubject,
  characterAttackSubjectForTest,
} from "./battle-runtime.test-support.ts";

import { defaultArmorClassState } from "@dnd/shared-algebras/armor-class-algebra";
import {
  Hp,
  abilityModifier,
  attackBonus,
  movementFeet,
  proficiencyBonus,
} from "@dnd/shared/types";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import type { SpellRecord } from "@dnd/surface/surface/types";

import {
  battleId,
  battleReducerStartRouteEvent,
  characterId,
  combatantId,
  discoverBattleActCandidates,
  endTurn,
  initiativeScore,
  snapshotBattle,
  startBattle,
  type BattleActiveEffect,
  type BattleCreatureInit,
  type CharacterBattleCreatureInit,
  type BattleHole,
  type BattleReducerRouteEvent,
  type BattleResolutionResult,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import {
  MBT_TEST_TIMEOUT_MS,
  decodeReducerRoute,
  defineDriver,
  focusedMbtMaxSteps,
  mbtSpecPath,
  mbtTraceCount,
  quintField,
  quintStateRecord,
  run,
  stateCheck,
  type ReducerRouteEvent,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { defineSelectedIdentityReplayAndQntReplay } from "./selected-identity-witness.test-support.ts";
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
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";

type RollModifierBuffSpellId =
  | "bless"
  | "bane"
  | "guidance"
  | "resistance"
  | "shield_of_faith";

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

type ActionSpellAct = ReturnType<typeof discoverBattleActCandidates>[number] & {
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "actionSpell"; readonly invocation: unknown }
  >;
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

const casterId = combatantId("roll-modifier-buff-caster");
const primaryTargetId = combatantId("roll-modifier-buff-target");
const secondaryTargetId = combatantId("roll-modifier-buff-second-target");

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
if (unitCatalogResult.tag !== "ok") {
  throw new Error(
    "Roll modifier buff selected identity Unit catalog must build.",
  );
}
const unitLibrary = unitCatalogResult.catalog;

defineSelectedIdentityReplayAndQntReplay({
  describeLabel: "Roll modifier buff selected identity replay",
  taskId: "roll-modifier-buff",
  specFile: mbtSpecPath(
    import.meta.dirname,
    "battle-runtime-roll-modifier-buff-selected-identity.mbt.qnt",
  ),
  quintStateField: "qState",
  quintStateFieldPrefix: "q",
  witnessProtocolField: "protocol",
  quintFieldNames: { lastResult: "qScenarioOutcome" },
  quintVariantFieldTags: {
    lastResult: {
      Init: "init",
      Bless: "bless",
      Bane: "bane",
      Guidance: "guidance",
      Resistance: "resistance",
      ShieldOfFaith: "shieldOfFaith",
    },
  },
  projectionSchema: {
    casterConcentrating: "bool",
    casterHp: "int",
    casterEffectCount: "int",
    primaryTargetEffectCount: "int",
    secondaryTargetEffectCount: "int",
    primaryTargetArmorClass: "int",
    primaryTargetHp: "int",
    d20ModifierSign: "str",
    d20ModifierAttackRoll: "bool",
    d20ModifierSavingThrow: "bool",
    d20ModifierAbilityCheck: "bool",
    d20ModifierSkill: "str",
    invalidTargetRejected: "bool",
    damageReductionType: "str",
    damageReductionUsed: "bool",
    lastResult: "variant",
  },
  initialProjection: projectRollModifierBuffSelectedIdentityState(
    rollModifierBuffBattle({ includeSecondaryTarget: true }),
    false,
    "init",
  ),
  units: [
    {
      unitId: "bless",
      procedures: [
        {
          actionName: "doBlessAttackAndSaveModifier",
          discover: blessAttackAndSaveModifier,
        },
      ],
    },
    {
      unitId: "bane",
      procedures: [
        {
          actionName: "doBaneFailedSavePenalty",
          discover: baneFailedSavePenalty,
        },
      ],
    },
    {
      unitId: "guidance",
      procedures: [
        {
          actionName: "doGuidanceSkillAbilityCheckModifier",
          discover: guidanceSkillAbilityCheckModifier,
        },
      ],
    },
    {
      unitId: "resistance",
      procedures: [
        {
          actionName: "doResistanceReducesMatchingDamage",
          discover: resistanceReducesMatchingDamage,
        },
      ],
    },
    {
      unitId: "shield_of_faith",
      procedures: [
        {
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

function rollModifierBuffBattle(
  input: {
    readonly cantrips?: readonly SpellRecord[];
    readonly preparedSpells?: readonly SpellRecord[];
    readonly spellSlots?: readonly {
      readonly spellLevel: 1;
      readonly count: number;
    }[];
    readonly includeSecondaryTarget?: boolean;
  } = {},
): BattleState {
  const result = startBattle({
    battleId: battleId("roll-modifier-buff-selected-identity"),
    combatants: [
      rollModifierBuffCreature({
        combatantId: casterId,
        displayName: "Roll modifier caster",
        initiative: 20,
        spellcasting: {
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "cleric",
            abilityModifier: abilityModifier(3),
          },
          proficiencyBonus: proficiencyBonus(2),
          canCastSpells: true,
          cantrips: input.cantrips ?? [],
          preparedSpells: input.preparedSpells ?? [],
          featurePreparedSpells: [],
          spellAccesses: [],
          invocationSpellAccesses: [],
          spellbookRitualSpellAccesses: [],
          spellSlots: input.spellSlots ?? [{ spellLevel: 1, count: 2 }],
        },
      }),
      rollModifierBuffCreature({
        combatantId: primaryTargetId,
        displayName: "Roll modifier target",
        initiative: 10,
      }),
      ...(input.includeSecondaryTarget === true
        ? [
            rollModifierBuffCreature({
              combatantId: secondaryTargetId,
              displayName: "Roll modifier second target",
              initiative: 9,
            }),
          ]
        : []),
    ],
  });
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success.state;
}

function rollModifierBuffCreature(input: {
  readonly combatantId: CombatantId;
  readonly displayName: string;
  readonly initiative: number;
  readonly spellcasting?: Extract<
    CharacterBattleCreatureInit,
    { readonly kind: "character" }
  >["spellcasting"];
}): BattleCreatureInit {
  return {
    combatantId: input.combatantId,
    displayName: input.displayName,
    initiative: initiativeScore(input.initiative),
    creatureInit: {
      kind: "character",
      ammunitionStocks: [],
      characterId: characterId(`${input.combatantId}-character`),
      characterUnitRefs: [],
      classLevels: [{ className: "cleric", level: 1 }],
      knownLanguages: ["Common"],
      d20Statistics: testCharacterD20Statistics(),
      weaponMasteries: [],
      armorClass: defaultArmorClassState(),
      size: "medium",
      speed: { walkFeet: movementFeet(30) },
      currentHp: Hp(12),
      maxHp: Hp(12),
      tempHp: Hp(0),
      selectedLoadout: {},
      attack: null,
      unarmedStrike: {
        kind: "unarmedStrike",
        effect: {
          kind: "damage",
          damage: { kind: "base", damageType: "bludgeoning", flat: 1 },
        },
        attackAbility: "str",
        attackAbilityModifier: abilityModifier(0),
        attackBonus: attackBonus(2),
        damageAbilityModifier: abilityModifier(0),
      },
      ...(input.spellcasting === undefined
        ? {}
        : { spellcasting: input.spellcasting }),
    },
  };
}

function spellRecord(spellId: RollModifierBuffSpellId): SpellRecord {
  const unit = unitLibrary.requireUnit(spellId);
  if (unit.kind !== "spell") {
    throw new Error(`Expected SRD catalog unit ${spellId} to be a Spell.`);
  }
  return unit;
}

function actionSpellAct(
  state: BattleState,
  spellId: RollModifierBuffSpellId,
): ActionSpellAct {
  const act = battleActsWithReducerRouteEvents(
    state,
    discoverBattleActCandidates(state),
  ).find(
    (candidate): candidate is ActionSpellAct =>
      candidate.subject.tag === "actionSpell",
  );
  if (act === undefined) {
    throw new Error(`Expected ${spellId} action Spell act.`);
  }
  return act;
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

function unarmedStrikeSubject(
  state: BattleState,
  actorId: CombatantId,
): Extract<BattleSubject, { readonly tag: "action" }> {
  return characterAttackSubjectForTest(state, actorId, "Unarmed Strike");
}

function requireResolved(
  result: BattleResolutionResult,
): Extract<BattleResolutionResult, { readonly tag: "resolved" }> {
  if (result.tag !== "resolved") {
    throw new Error(`Expected resolved result, got ${result.tag}.`);
  }
  return result;
}

function needsReductionHoles(
  result: BattleResolutionResult,
): readonly BattleHole[] {
  if (result.tag !== "needsHoles") {
    throw new Error(`Expected needsHoles result, got ${result.tag}.`);
  }
  return battleResolutionHolesForTest(result);
}

function requireResultHole<K extends BattleHole["kind"]>(
  result: BattleResolutionResult,
  kind: K,
): Extract<BattleHole, { readonly kind: K }> {
  if (result.tag !== "needsHoles") {
    throw new Error(`Expected needsHoles result, got ${result.tag}.`);
  }
  return requireHoleFromList(battleResolutionHolesForTest(result), kind);
}

function requireHoleFromList<K extends BattleHole["kind"]>(
  holes: readonly BattleHole[],
  kind: K,
): Extract<BattleHole, { readonly kind: K }> {
  const hole = holes.find(
    (candidate): candidate is Extract<BattleHole, { readonly kind: K }> =>
      candidate.kind === kind,
  );
  if (hole === undefined) {
    throw new Error(`Expected ${kind} hole.`);
  }
  return hole;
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

type SpellDamageReductionRouteProjection = {
  readonly route: readonly ReducerRouteEvent[];
};
type SpellDamageReductionRouteRuntimeState = {
  readonly battle: BattleState;
  readonly holes: readonly BattleHole[];
  readonly route: readonly ReducerRouteEvent[];
};

const spellDamageReductionRouteDriverSchema = {
  init: {},
  doDiscoverResistanceTargetChoice: {},
  doFillResistanceTarget: {},
  doChooseResistanceDamageType: {},
  doApplyResistanceReductionRoll: {},
  step: {},
} as const;

describe("Spell damage-reduction route MBT", () => {
  it(
    "routes Resistance through target, damage-type, active-effect, and reduction-roll owners",
    async () => {
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-spell-damage-reduction.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createSpellDamageReductionRouteDriver(),
        backend: "typescript",
        nTraces: mbtTraceCount(),
        maxSteps: focusedMbtMaxSteps(4),
        stateCheck: spellDamageReductionRouteStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function createSpellDamageReductionRouteDriver() {
  return defineDriver<
    typeof spellDamageReductionRouteDriverSchema,
    SpellDamageReductionRouteProjection
  >(spellDamageReductionRouteDriverSchema, () => {
    let state = initialSpellDamageReductionRouteState();

    function reset(): void {
      state = initialSpellDamageReductionRouteState();
    }

    reset();

    return {
      init: reset,
      doDiscoverResistanceTargetChoice: () => {
        state = discoverResistanceTargetChoiceRoute(state);
      },
      doFillResistanceTarget: () => {
        state = fillResistanceTargetRoute(state);
      },
      doChooseResistanceDamageType: () => {
        state = chooseResistanceDamageTypeRoute(state);
      },
      doApplyResistanceReductionRoll: () => {
        state = applyResistanceReductionRollRoute(state);
      },
      step: () => {},
      getState: () => ({ route: state.route }),
    };
  });
}

function initialSpellDamageReductionRouteState(): SpellDamageReductionRouteRuntimeState {
  return {
    battle: rollModifierBuffBattle({
      cantrips: [spellRecord("resistance")],
      spellSlots: [],
    }),
    holes: [],
    route: [battleReducerStartRouteEvent()],
  };
}

function discoverResistanceTargetChoiceRoute(
  state: SpellDamageReductionRouteRuntimeState,
): SpellDamageReductionRouteRuntimeState {
  const act = actionSpellAct(state.battle, "resistance");
  return spellDamageReductionRouteState({
    state,
    holes: [requireHoleFromList(act.initialHoles, "targetChoice")],
    routeEvents: requirePublicRouteEvents(
      act.routeEvents,
      "Expected Resistance discovery route events.",
    ),
  });
}

function fillResistanceTargetRoute(
  state: SpellDamageReductionRouteRuntimeState,
): SpellDamageReductionRouteRuntimeState {
  const act = actionSpellAct(state.battle, "resistance");
  const target = requireHoleFromList(act.initialHoles, "targetChoice");
  const result = resolveBattleSubject({
    state: state.battle,
    subject: act.subject,
    fills: [spellTargetFill(target, "resistance", casterId, casterId)],
  });
  if (result.tag !== "needsHoles") {
    throw new Error(
      `Expected Resistance damage-type frontier, got ${result.tag}.`,
    );
  }
  // The cast is still open, so the battle stays where it was.
  return spellDamageReductionRouteState({
    state,
    holes: battleResolutionHolesForTest(result),
    routeEvents: requirePublicRouteEvents(
      result.routeEvents,
      "Expected Resistance target-choice route events.",
    ),
  });
}

function chooseResistanceDamageTypeRoute(
  state: SpellDamageReductionRouteRuntimeState,
): SpellDamageReductionRouteRuntimeState {
  const act = actionSpellAct(state.battle, "resistance");
  const target = requireHoleFromList(act.initialHoles, "targetChoice");
  const damageType = requireHoleFromList(state.holes, "damageTypeChoice");
  const resolved = requireResolved(
    resolveBattleSubject({
      state: state.battle,
      subject: act.subject,
      fills: [
        spellTargetFill(target, "resistance", casterId, casterId),
        damageTypeChoiceFill(damageType, "bludgeoning"),
      ],
    }),
  );
  return spellDamageReductionRouteState({
    state,
    battle: resolved.state,
    holes: [],
    routeEvents: requirePublicRouteEvents(
      resolved.routeEvents,
      "Expected Resistance damage-type route events.",
    ),
  });
}

function applyResistanceReductionRollRoute(
  state: SpellDamageReductionRouteRuntimeState,
): SpellDamageReductionRouteRuntimeState {
  const nextTurn = requireResolved(
    endTurn({ state: state.battle, actorId: casterId }),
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
  const resolved = requireResolved(
    resolveBattleSubject({
      state: postTurnState,
      subject,
      fills: [
        targetFill,
        attackFill,
        damageRollFillWithGroups(reduction, [[1]]),
      ],
    }),
  );
  return spellDamageReductionRouteState({
    state,
    battle: resolved.state,
    holes: [],
    routeEvents: [
      ...requirePublicRouteEvents(
        needsReduction.routeEvents,
        "Expected Resistance reduction-roll discovery route events.",
      ),
      ...requirePublicRouteEvents(
        resolved.routeEvents,
        "Expected Resistance reduction-roll resolution route events.",
      ),
    ],
  });
}

function spellDamageReductionRouteState(input: {
  readonly state: SpellDamageReductionRouteRuntimeState;
  readonly battle?: BattleState;
  readonly holes: readonly BattleHole[];
  readonly routeEvents: readonly BattleReducerRouteEvent[];
}): SpellDamageReductionRouteRuntimeState {
  return {
    battle: input.battle ?? input.state.battle,
    holes: input.holes,
    route: [...input.state.route, ...input.routeEvents],
  };
}

function requirePublicRouteEvents(
  routeEvents: readonly BattleReducerRouteEvent[] | undefined,
  message: string,
): readonly BattleReducerRouteEvent[] {
  if (routeEvents !== undefined && routeEvents.length > 0) {
    return routeEvents;
  }
  throw new Error(message);
}

const spellDamageReductionRouteStateCheck = stateCheck(
  normalizeSpellDamageReductionRouteQuintState,
  compareSpellDamageReductionRouteStates,
);

function normalizeSpellDamageReductionRouteQuintState(
  raw: unknown,
): SpellDamageReductionRouteProjection {
  const state = quintStateRecord(raw);
  return {
    route: decodeReducerRoute(quintField(state, "qRoute")),
  };
}

function compareSpellDamageReductionRouteStates(
  spec: SpellDamageReductionRouteProjection,
  impl: SpellDamageReductionRouteProjection,
): boolean {
  expect(impl).toEqual(spec);
  return true;
}
