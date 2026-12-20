import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  battleEffectExecutionRefForTest,
  battleProcedureExecutionRefForTest,
} from "./battle-runtime.test-support.ts";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { resolveBattleSubject } from "./battle-runtime.test-support.ts";
import { Match } from "effect";
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-roll-modifier spell.invocation-self-ability-check-advantage
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.ROLL_MODIFIER_ACTIVE_EFFECTS
// RAW trace:
// - .references/srd-5.2.1/spells.md#Bane:
//   failed Charisma Saving Throws subtract 1d4 from attack rolls and
//   Saving Throws while the spell lasts.
// - .references/srd-5.2.1/spells.md#Bless:
//   targets add 1d4 to attack rolls and Saving Throws while the spell lasts.
// - .references/srd-5.2.1/spells.md#Enhance Ability:
//   chosen targets have Advantage on Ability Checks using a chosen ability,
//   and higher-level slots can choose a different ability for each target.
// - .references/srd-5.2.1/spells.md#Enthrall:
//   failed Wisdom Saving Throws impose a -10 penalty to Wisdom (Perception)
//   checks and Passive Perception.
// - .references/srd-5.2.1/spells.md#Guidance:
//   a willing target adds 1d4 to Ability Checks using the chosen skill.
// - .references/srd-5.2.1/spells.md#Pass without Trace:
//   chosen creatures in the aura get +10 to Dexterity (Stealth) checks.
// - .references/srd-5.2.1/spells.md#Thaumaturgy:
//   Booming Voice grants Advantage on Charisma (Intimidation) checks and
//   shares the three active 1-minute effect cap.
// - .references/srd-5.2.1/playing-the-game.md#Advantage/Disadvantage:
//   Advantage and Disadvantage cancel to a normal d20 roll.
// - UBIQUITOUS_LANGUAGE.md: D20 Rolls, Advantage and Disadvantage, Spell
//   Invocation, and Spell Effect.
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { difficultyClass, Round } from "@dnd/shared/types";
import { describe, expect, it } from "vitest";

import { passivePerceptionModifierDelta } from "./battle-reducer/hole-helpers.ts";
import { collectedAbilityCheckRollMode } from "./battle-reducer/ability-check-roll-mode-collector.ts";
import {
  MBT_TEST_TIMEOUT_MS,
  assertWitnessProtocolConsistentWithScenario,
  booleanField,
  decodeReducerRoute,
  decodeWitnessProtocolState,
  defineDriver,
  focusedMbtMaxSteps,
  mbtSpecPath,
  mbtTraceCount,
  numberFromQuintInt,
  quintField,
  quintRecordField,
  quintStateRecord,
  quintVariantMappedValue,
  run,
  stateCheck,
  type ReducerRouteEvent,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  battleReducerStartRouteEvent,
  breakBattleConcentration,
  combatantId,
  discoverBattleActs,
  temporaryAbilityCheckRollModeInfluenceSkillCheck,
  type AvailableBattleAct,
  type BattleActiveEffect,
  type BattleFill,
  type BattleHole,
  type BattleReducerRouteEvent,
  type BattleResolutionResult,
  type BattleRuntimeSession,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import {
  baneUnitId,
  blessUnitId,
  enhanceAbilityUnitId,
  enthrallUnitId,
  guidanceUnitId,
  passWithoutTraceUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  abilityChoiceFill,
  maybeSpellAct,
  savingThrowOutcomeFill,
  skillChoiceFill,
  spellTargetFill,
  spellTargetListFill,
  targetAbilityChoicesFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const thaumaturgyUnitId = "thaumaturgy";
const secondTargetId = combatantId("roll-modifier-active-effects-target-2");

const MODIFIERS = ["none", "+1d4", "-1d4", "+10", "-10"] as const;
type Modifier = (typeof MODIFIERS)[number];
const MODIFIER_SET: ReadonlySet<string> = new Set(MODIFIERS);

const CHOICES = ["none", "dex", "wis", "stealth", "perception"] as const;
type Choice = (typeof CHOICES)[number];
const CHOICE_SET: ReadonlySet<string> = new Set(CHOICES);

const ROLL_MODES = ["normal", "advantage", "disadvantage"] as const;
type RollMode = (typeof ROLL_MODES)[number];
const ROLL_MODE_SET: ReadonlySet<string> = new Set(ROLL_MODES);

const ROLL_MODIFIER_HOLES = [
  "AbilityChoice",
  "SavingThrowOutcome",
  "SkillChoice",
  "TargetAbilityChoices",
  "ThaumaturgyActiveOneMinuteEffectCount",
] as const;
type RollModifierHole = (typeof ROLL_MODIFIER_HOLES)[number];
const ROLL_MODIFIER_HOLE_SET: ReadonlySet<string> = new Set(
  ROLL_MODIFIER_HOLES,
);

type LastResult =
  | "init"
  | "needsBaneSave"
  | "baneFailedTarget"
  | "blessTarget"
  | "needsGuidanceSkill"
  | "guidanceStealth"
  | "passWithoutTraceStealth"
  | "needsEnhanceAbility"
  | "enhanceDex"
  | "needsEnhanceTargetAbilities"
  | "enhancePerTarget"
  | "enthrallPerception"
  | "needsThaumaturgyCount"
  | "temporaryAbilityCheckRollMode"
  | "thaumaturgyCancelled"
  | "concentrationBroken";
const LAST_RESULT_BY_SCENARIO_OUTCOME_TAG = {
  Init: "init",
  NeedsBaneSave: "needsBaneSave",
  BaneFailedTarget: "baneFailedTarget",
  BlessTarget: "blessTarget",
  NeedsGuidanceSkill: "needsGuidanceSkill",
  GuidanceStealth: "guidanceStealth",
  PassWithoutTraceStealth: "passWithoutTraceStealth",
  NeedsEnhanceAbility: "needsEnhanceAbility",
  EnhanceDex: "enhanceDex",
  NeedsEnhanceTargetAbilities: "needsEnhanceTargetAbilities",
  EnhancePerTarget: "enhancePerTarget",
  EnthrallPerception: "enthrallPerception",
  NeedsThaumaturgyCount: "needsThaumaturgyCount",
  ThaumaturgyBoomingVoice: "temporaryAbilityCheckRollMode",
  ThaumaturgyCancelled: "thaumaturgyCancelled",
  ConcentrationBroken: "concentrationBroken",
} as const satisfies Readonly<Record<string, LastResult>>;

type RollModifierActiveEffectsProjection = {
  readonly actionAvailable: boolean;
  readonly spellAvailable: boolean;
  readonly casterConcentrating: boolean;
  readonly targetAttackModifier: Modifier;
  readonly targetSavingThrowModifier: Modifier;
  readonly casterAbilityCheckModifier: Modifier;
  readonly targetAbilityCheckModifier: Modifier;
  readonly casterSkill: Choice;
  readonly targetSkill: Choice;
  readonly targetAbilityChoice: Choice;
  readonly secondTargetAbilityChoice: Choice;
  readonly targetAbilityCheckRollMode: RollMode;
  readonly secondTargetAbilityCheckRollMode: RollMode;
  readonly thaumaturgyIntimidationRollMode: RollMode;
  readonly thaumaturgyEffectActive: boolean;
  readonly holes: readonly RollModifierHole[];
  readonly passivePerceptionDelta: number;
  readonly lastResult: LastResult;
};

type RollModifierActiveEffectsRuntimeState = {
  readonly battle: BattleRuntimeSession;
  readonly holes: readonly BattleHole[];
  readonly lastResult: LastResult;
};

const ROLL_MODIFIER_ROUTE_SURFACE_BY_TAG = {
  FreshRouteSurface: "fresh",
  BaneSaveFrontierRouteSurface: "baneSaveFrontier",
  BaneFailedActiveEffectRouteSurface: "baneFailedActiveEffect",
  DirectConcentrationRollModifierRouteSurface:
    "directConcentrationRollModifier",
  SkillChoiceFrontierRouteSurface: "skillChoiceFrontier",
  GuidanceActiveEffectRouteSurface: "guidanceActiveEffect",
  PassWithoutTraceActiveEffectRouteSurface: "passWithoutTraceActiveEffect",
  AbilityChoiceFrontierRouteSurface: "abilityChoiceFrontier",
  EnhanceAbilityActiveEffectRouteSurface: "enhanceAbilityActiveEffect",
  TargetAbilityChoicesFrontierRouteSurface: "targetAbilityChoicesFrontier",
  EnhancePerTargetActiveEffectRouteSurface: "enhancePerTargetActiveEffect",
  EnthrallActiveEffectRouteSurface: "enthrallActiveEffect",
  ActiveOneMinuteEffectCountFrontierRouteSurface:
    "activeOneMinuteEffectCountFrontier",
  ThaumaturgyActiveEffectRouteSurface: "thaumaturgyActiveEffect",
  ThaumaturgyCancelledRouteSurface: "thaumaturgyCancelled",
  ConcentrationBreakCleanupRouteSurface: "concentrationBreakCleanup",
} as const satisfies Readonly<Record<string, string>>;
type RollModifierRouteSurface =
  (typeof ROLL_MODIFIER_ROUTE_SURFACE_BY_TAG)[keyof typeof ROLL_MODIFIER_ROUTE_SURFACE_BY_TAG];

type RollModifierRouteRuntimeState = RollModifierActiveEffectsRuntimeState & {
  readonly surface: RollModifierRouteSurface;
  readonly route: readonly ReducerRouteEvent[];
};

type RollModifierRouteProjection = {
  readonly surface: RollModifierRouteSurface;
  readonly route: readonly ReducerRouteEvent[];
};

const driverSchema = {
  init: {},
  doDiscoverBaneSave: {},
  doCastBaneFailed: {},
  doCastBless: {},
  doDiscoverGuidanceSkillChoice: {},
  doCastGuidanceStealth: {},
  doCastPassWithoutTrace: {},
  doDiscoverEnhanceAbilityChoice: {},
  doCastEnhanceDex: {},
  doDiscoverEnhanceTargetAbilityChoices: {},
  doCastEnhancePerTarget: {},
  doCastEnthrall: {},
  doDiscoverThaumaturgyCount: {},
  doCastThaumaturgyBoomingVoice: {},
  doCastThaumaturgyCancelled: {},
  doBreakConcentration: {},
  doStutter: {},
  step: {},
} as const;

function createRollModifierActiveEffectsDriver() {
  return defineDriver(driverSchema, () => {
    let state = initialRuntimeState();
    return {
      init: () => {
        state = initialRuntimeState();
      },
      doDiscoverBaneSave: () => {
        state = discoverBaneSave(state);
      },
      doCastBaneFailed: () => {
        state = castBaneFailed(state);
      },
      doCastBless: () => {
        state = castBless(state);
      },
      doDiscoverGuidanceSkillChoice: () => {
        state = discoverGuidanceSkillChoice(state);
      },
      doCastGuidanceStealth: () => {
        state = castGuidanceStealth(state);
      },
      doCastPassWithoutTrace: () => {
        state = castPassWithoutTrace(state);
      },
      doDiscoverEnhanceAbilityChoice: () => {
        state = discoverEnhanceAbilityChoice(state);
      },
      doCastEnhanceDex: () => {
        state = castEnhanceDex(state);
      },
      doDiscoverEnhanceTargetAbilityChoices: () => {
        state = discoverEnhanceTargetAbilityChoices(state);
      },
      doCastEnhancePerTarget: () => {
        state = castEnhancePerTarget(state);
      },
      doCastEnthrall: () => {
        state = castEnthrall(state);
      },
      doDiscoverThaumaturgyCount: () => {
        state = discoverThaumaturgyCount(state);
      },
      doCastThaumaturgyBoomingVoice: () => {
        state = castThaumaturgyBoomingVoice(state, false);
      },
      doCastThaumaturgyCancelled: () => {
        state = castThaumaturgyBoomingVoice(state, true);
      },
      doBreakConcentration: () => {
        state = breakRollModifierConcentration(state);
      },
      doStutter: () => {},
      step: () => {},
      getState: () => rollModifierActiveEffectsProjection(state),
    };
  });
}

function createRollModifierRouteReplayDriver() {
  return defineDriver(driverSchema, () => {
    let state = initialRouteRuntimeState();
    return {
      init: () => {
        state = initialRouteRuntimeState();
      },
      doDiscoverBaneSave: () => {
        state = routeDiscoverBaneSave(state);
      },
      doCastBaneFailed: () => {
        state = routeCastBaneFailed(state);
      },
      doCastBless: () => {
        state = routeCastBless(state);
      },
      doDiscoverGuidanceSkillChoice: () => {
        state = routeDiscoverGuidanceSkillChoice(state);
      },
      doCastGuidanceStealth: () => {
        state = routeCastGuidanceStealth(state);
      },
      doCastPassWithoutTrace: () => {
        state = routeCastPassWithoutTrace(state);
      },
      doDiscoverEnhanceAbilityChoice: () => {
        state = routeDiscoverEnhanceAbilityChoice(state);
      },
      doCastEnhanceDex: () => {
        state = routeCastEnhanceDex(state);
      },
      doDiscoverEnhanceTargetAbilityChoices: () => {
        state = routeDiscoverEnhanceTargetAbilityChoices(state);
      },
      doCastEnhancePerTarget: () => {
        state = routeCastEnhancePerTarget(state);
      },
      doCastEnthrall: () => {
        state = routeCastEnthrall(state);
      },
      doDiscoverThaumaturgyCount: () => {
        state = routeDiscoverThaumaturgyCount(state);
      },
      doCastThaumaturgyBoomingVoice: () => {
        state = routeCastThaumaturgyBoomingVoice(state, false);
      },
      doCastThaumaturgyCancelled: () => {
        state = routeCastThaumaturgyBoomingVoice(state, true);
      },
      doBreakConcentration: () => {
        state = routeBreakConcentration(state);
      },
      doStutter: () => {},
      step: () => {},
      getState: () => rollModifierRouteProjection(state),
    };
  });
}

const rollModifierActiveEffectsStateCheck = stateCheck(
  normalizeRollModifierActiveEffectsQuintState,
  compareRollModifierActiveEffectsStates,
);

const rollModifierRouteStateCheck = stateCheck(
  normalizeRollModifierRouteQuintState,
  compareRollModifierRouteStates,
);

describe("roll-modifier active effects MBT parity", () => {
  it("projects d20 modifiers for Attack Rolls, Saving Throws, and Ability Checks", () => {
    expect(
      rollModifierActiveEffectsProjection(castBless(initialRuntimeState())),
    ).toMatchObject({
      targetAttackModifier: "+1d4",
      targetSavingThrowModifier: "+1d4",
      casterConcentrating: true,
      lastResult: "blessTarget",
    });
    expect(
      rollModifierActiveEffectsProjection(
        castBaneFailed(discoverBaneSave(initialRuntimeState())),
      ),
    ).toMatchObject({
      targetAttackModifier: "-1d4",
      targetSavingThrowModifier: "-1d4",
      casterConcentrating: true,
      lastResult: "baneFailedTarget",
    });
    expect(
      rollModifierActiveEffectsProjection(
        castGuidanceStealth(initialRuntimeState()),
      ),
    ).toMatchObject({
      casterAbilityCheckModifier: "+1d4",
      casterSkill: "stealth",
      casterConcentrating: true,
      lastResult: "guidanceStealth",
    });
    expect(
      rollModifierActiveEffectsProjection(
        castPassWithoutTrace(initialRuntimeState()),
      ),
    ).toMatchObject({
      casterAbilityCheckModifier: "+10",
      targetAbilityCheckModifier: "+10",
      casterSkill: "stealth",
      targetSkill: "stealth",
      casterConcentrating: true,
      lastResult: "passWithoutTraceStealth",
    });
  });

  it("stores selected Ability and per-target Ability choices for Ability Check Advantage", () => {
    expect(
      rollModifierActiveEffectsProjection(
        castEnhanceDex(initialRuntimeState()),
      ),
    ).toMatchObject({
      targetAbilityChoice: "dex",
      secondTargetAbilityChoice: "none",
      targetAbilityCheckRollMode: "advantage",
      secondTargetAbilityCheckRollMode: "normal",
      lastResult: "enhanceDex",
    });
    expect(
      rollModifierActiveEffectsProjection(
        castEnhancePerTarget(initialRuntimeState()),
      ),
    ).toMatchObject({
      targetAbilityChoice: "dex",
      secondTargetAbilityChoice: "wis",
      targetAbilityCheckRollMode: "advantage",
      secondTargetAbilityCheckRollMode: "advantage",
      lastResult: "enhancePerTarget",
    });
  });

  it("projects fixed skill modifiers and Thaumaturgy Booming Voice Advantage", () => {
    expect(
      rollModifierActiveEffectsProjection(castEnthrall(initialRuntimeState())),
    ).toMatchObject({
      targetAbilityCheckModifier: "-10",
      targetSkill: "perception",
      passivePerceptionDelta: -10,
      lastResult: "enthrallPerception",
    });
    expect(
      rollModifierActiveEffectsProjection(
        castThaumaturgyBoomingVoice(initialRuntimeState(), false),
      ),
    ).toMatchObject({
      thaumaturgyEffectActive: true,
      thaumaturgyIntimidationRollMode: "advantage",
      casterConcentrating: false,
      lastResult: "temporaryAbilityCheckRollMode",
    });
    expect(
      rollModifierActiveEffectsProjection(
        castThaumaturgyBoomingVoice(initialRuntimeState(), true),
      ),
    ).toMatchObject({
      thaumaturgyEffectActive: true,
      thaumaturgyIntimidationRollMode: "normal",
      lastResult: "thaumaturgyCancelled",
    });
  });

  it(
    "matches the TS reducer slice against bounded random MBT traces",
    async () => {
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-roll-modifier-active-effects.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createRollModifierActiveEffectsDriver(),
        backend: "typescript",
        nTraces: mbtTraceCount(),
        maxSteps: focusedMbtMaxSteps(4),
        stateCheck: rollModifierActiveEffectsStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "replays roll-modifier active-effect qRoute through public reducer entrypoints",
    async () => {
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-roll-modifier-active-effects.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createRollModifierRouteReplayDriver(),
        backend: "typescript",
        nTraces: mbtTraceCount(),
        maxSteps: focusedMbtMaxSteps(16),
        stateCheck: rollModifierRouteStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function initialRuntimeState(): RollModifierActiveEffectsRuntimeState {
  return {
    battle: spellBattle({
      cantrips: [spellRecord(guidanceUnitId), spellRecord(thaumaturgyUnitId)],
      preparedSpells: [
        spellRecord(baneUnitId),
        spellRecord(blessUnitId),
        spellRecord(enhanceAbilityUnitId),
        spellRecord(enthrallUnitId),
        spellRecord(passWithoutTraceUnitId),
      ],
      spellSlots: [
        { spellLevel: 1, count: 1 },
        { spellLevel: 2, count: 1 },
        { spellLevel: 3, count: 1 },
      ],
      extraTargetIds: [secondTargetId],
    }),
    holes: [],
    lastResult: "init",
  };
}

function initialRouteRuntimeState(): RollModifierRouteRuntimeState {
  const state = initialRuntimeState();
  return {
    ...state,
    surface: "fresh",
    route: [battleReducerStartRouteEvent()],
  };
}

function routeDiscoverBaneSave(
  state: RollModifierRouteRuntimeState,
): RollModifierRouteRuntimeState {
  const act = publicSpellActInState(state.battle, baneUnitId, 1);
  const targetList = requireHole(act.initialHoles, "spellTargetList");
  const result = resolveBattleSubject({
    state: state.battle.state,
    subject: act.subject,
    fills: [
      spellTargetListFill(targetList, spellCasterId, baneUnitId, [
        spellTargetId,
        secondTargetId,
      ]),
    ],
  });
  expect(result).toMatchObject({ tag: "needsHoles" });
  if (result.tag !== "needsHoles") {
    throw new Error("Expected Bane Saving Throw route frontier.");
  }
  return routeState({
    state,
    battle: result.state,
    holes: battleResolutionHolesForTest(result),
    lastResult: "needsBaneSave",
    surface: "baneSaveFrontier",
    routeEvents: result.routeEvents,
  });
}

function routeCastBaneFailed(
  state: RollModifierRouteRuntimeState,
): RollModifierRouteRuntimeState {
  const act = publicSpellActInState(state.battle, baneUnitId, 1);
  const targetList = requireHole(act.initialHoles, "spellTargetList");
  const save = requireHole(state.holes, "savingThrowOutcome");
  const resolved = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [
        spellTargetListFill(targetList, spellCasterId, baneUnitId, [
          spellTargetId,
          secondTargetId,
        ]),
        savingThrowOutcomeFill(save, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
          {
            targetId: secondTargetId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
      ],
    }),
    "Expected Bane failed target route to resolve.",
  );
  return routeState({
    state,
    battle: resolved.state,
    holes: [],
    lastResult: "baneFailedTarget",
    surface: "baneFailedActiveEffect",
    routeEvents: resolved.routeEvents,
  });
}

function routeCastBless(
  state: RollModifierRouteRuntimeState,
): RollModifierRouteRuntimeState {
  const act = publicSpellActInState(state.battle, blessUnitId, 1);
  const targetList = requireHole(act.initialHoles, "spellTargetList");
  const resolved = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [
        spellTargetListFill(targetList, spellCasterId, blessUnitId, [
          spellTargetId,
        ]),
      ],
    }),
    "Expected Bless route to resolve.",
  );
  return routeState({
    state,
    battle: resolved.state,
    holes: [],
    lastResult: "blessTarget",
    surface: "directConcentrationRollModifier",
    routeEvents: [...(act.routeEvents ?? []), ...(resolved.routeEvents ?? [])],
  });
}

function routeDiscoverGuidanceSkillChoice(
  state: RollModifierRouteRuntimeState,
): RollModifierRouteRuntimeState {
  const act = publicSpellActInState(state.battle, guidanceUnitId);
  return routeState({
    state,
    holes: [requireHole(act.initialHoles, "skillChoice")],
    lastResult: "needsGuidanceSkill",
    surface: "skillChoiceFrontier",
    routeEvents: act.routeEvents,
  });
}

function routeCastGuidanceStealth(
  state: RollModifierRouteRuntimeState,
): RollModifierRouteRuntimeState {
  const act = publicSpellActInState(state.battle, guidanceUnitId);
  const target = requireHole(act.initialHoles, "targetChoice");
  const skill = requireHole(act.initialHoles, "skillChoice");
  const resolved = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [
        spellTargetFill(target, guidanceUnitId, spellCasterId, spellCasterId),
        skillChoiceFill(skill, "stealth"),
      ],
    }),
    "Expected Guidance Stealth route to resolve.",
  );
  return routeState({
    state,
    battle: resolved.state,
    holes: [],
    lastResult: "guidanceStealth",
    surface: "guidanceActiveEffect",
    routeEvents: [
      ...(state.surface === "fresh" ? (act.routeEvents ?? []) : []),
      ...(resolved.routeEvents ?? []),
    ],
  });
}

function routeCastPassWithoutTrace(
  state: RollModifierRouteRuntimeState,
): RollModifierRouteRuntimeState {
  const act = publicSpellActInState(state.battle, passWithoutTraceUnitId, 2);
  const targetList = requireHole(act.initialHoles, "spellTargetList");
  const resolved = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [
        spellTargetListFill(targetList, spellCasterId, passWithoutTraceUnitId, [
          spellCasterId,
          spellTargetId,
        ]),
      ],
    }),
    "Expected Pass without Trace route to resolve.",
  );
  return routeState({
    state,
    battle: resolved.state,
    holes: [],
    lastResult: "passWithoutTraceStealth",
    surface: "passWithoutTraceActiveEffect",
    routeEvents: [...(act.routeEvents ?? []), ...(resolved.routeEvents ?? [])],
  });
}

function routeDiscoverEnhanceAbilityChoice(
  state: RollModifierRouteRuntimeState,
): RollModifierRouteRuntimeState {
  const act = publicSpellActInState(state.battle, enhanceAbilityUnitId, 2);
  return routeState({
    state,
    holes: [requireHole(act.initialHoles, "abilityChoice")],
    lastResult: "needsEnhanceAbility",
    surface: "abilityChoiceFrontier",
    routeEvents: act.routeEvents,
  });
}

function routeCastEnhanceDex(
  state: RollModifierRouteRuntimeState,
): RollModifierRouteRuntimeState {
  const act = publicSpellActInState(state.battle, enhanceAbilityUnitId, 2);
  const target = requireHole(act.initialHoles, "targetChoice");
  const ability = requireHole(act.initialHoles, "abilityChoice");
  const resolved = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [
        spellTargetFill(
          target,
          enhanceAbilityUnitId,
          spellCasterId,
          spellTargetId,
        ),
        abilityChoiceFill(ability, "dex"),
      ],
    }),
    "Expected Enhance Ability Dexterity route to resolve.",
  );
  return routeState({
    state,
    battle: resolved.state,
    holes: [],
    lastResult: "enhanceDex",
    surface: "enhanceAbilityActiveEffect",
    routeEvents: [
      ...(state.surface === "fresh" ? (act.routeEvents ?? []) : []),
      ...(resolved.routeEvents ?? []),
    ],
  });
}

function routeDiscoverEnhanceTargetAbilityChoices(
  state: RollModifierRouteRuntimeState,
): RollModifierRouteRuntimeState {
  const act = publicSpellActInState(state.battle, enhanceAbilityUnitId, 3);
  return routeState({
    state,
    holes: [requireHole(act.initialHoles, "targetAbilityChoices")],
    lastResult: "needsEnhanceTargetAbilities",
    surface: "targetAbilityChoicesFrontier",
    routeEvents: act.routeEvents,
  });
}

function routeCastEnhancePerTarget(
  state: RollModifierRouteRuntimeState,
): RollModifierRouteRuntimeState {
  const act = publicSpellActInState(state.battle, enhanceAbilityUnitId, 3);
  const targetList = requireHole(act.initialHoles, "spellTargetList");
  const abilityByTarget = requireHole(act.initialHoles, "targetAbilityChoices");
  const resolved = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [
        spellTargetListFill(targetList, spellCasterId, enhanceAbilityUnitId, [
          spellTargetId,
          secondTargetId,
        ]),
        targetAbilityChoicesFill(abilityByTarget, [
          { targetId: spellTargetId, ability: "dex" },
          { targetId: secondTargetId, ability: "wis" },
        ]),
      ],
    }),
    "Expected upcast Enhance Ability route to resolve.",
  );
  return routeState({
    state,
    battle: resolved.state,
    holes: [],
    lastResult: "enhancePerTarget",
    surface: "enhancePerTargetActiveEffect",
    routeEvents: [
      ...(state.surface === "fresh" ? (act.routeEvents ?? []) : []),
      ...(resolved.routeEvents ?? []),
    ],
  });
}

function routeCastEnthrall(
  state: RollModifierRouteRuntimeState,
): RollModifierRouteRuntimeState {
  const act = publicSpellActInState(state.battle, enthrallUnitId, 2);
  const targetList = requireHole(act.initialHoles, "spellTargetList");
  const targetFill = spellTargetListFill(
    targetList,
    spellCasterId,
    enthrallUnitId,
    [spellTargetId, secondTargetId],
  );
  const saveResult = resolveBattleSubject({
    state: state.battle.state,
    subject: act.subject,
    fills: [targetFill],
  });
  const save = requireResultHole(saveResult, "savingThrowOutcome");
  const resolved = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [
        targetFill,
        savingThrowOutcomeFill(save, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
          {
            targetId: secondTargetId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
      ],
    }),
    "Expected Enthrall route to resolve.",
  );
  return routeState({
    state,
    battle: resolved.state,
    holes: [],
    lastResult: "enthrallPerception",
    surface: "enthrallActiveEffect",
    routeEvents: [
      ...(saveResult.routeEvents ?? []),
      ...(resolved.routeEvents ?? []),
    ],
  });
}

function routeDiscoverThaumaturgyCount(
  state: RollModifierRouteRuntimeState,
): RollModifierRouteRuntimeState {
  const act = publicSpellActInState(state.battle, thaumaturgyUnitId);
  return routeState({
    state,
    holes: [findThaumaturgyCountHole(act.initialHoles)],
    lastResult: "needsThaumaturgyCount",
    surface: "activeOneMinuteEffectCountFrontier",
    routeEvents: act.routeEvents,
  });
}

function routeCastThaumaturgyBoomingVoice(
  state: RollModifierRouteRuntimeState,
  cancelWithDisadvantage: boolean,
): RollModifierRouteRuntimeState {
  const act = publicSpellActInState(state.battle, thaumaturgyUnitId);
  const count = findThaumaturgyCountHole(act.initialHoles);
  const resolved = requireResolved(
    resolveBattleSubject({
      state: cancelWithDisadvantage
        ? withCharismaDisadvantageAgainstCaster(state.battle.state)
        : state.battle.state,
      subject: act.subject,
      fills: [thaumaturgyCountFill(count, 0)],
    }),
    "Expected Thaumaturgy route to resolve.",
  );
  return routeState({
    state,
    battle: resolved.state,
    holes: [],
    lastResult: cancelWithDisadvantage
      ? "thaumaturgyCancelled"
      : "temporaryAbilityCheckRollMode",
    surface: cancelWithDisadvantage
      ? "thaumaturgyCancelled"
      : "thaumaturgyActiveEffect",
    routeEvents: [
      ...(state.surface === "fresh" ? (act.routeEvents ?? []) : []),
      ...(resolved.routeEvents ?? []),
    ],
  });
}

function routeBreakConcentration(
  state: RollModifierRouteRuntimeState,
): RollModifierRouteRuntimeState {
  const act = endConcentrationAct(state.battle);
  const resolved = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [],
    }),
    "Expected roll-modifier Concentration break route to resolve.",
  );
  return routeState({
    state,
    battle: resolved.state,
    holes: [],
    lastResult: "concentrationBroken",
    surface: "concentrationBreakCleanup",
    routeEvents: resolved.routeEvents,
  });
}

function routeState(input: {
  readonly state: RollModifierRouteRuntimeState;
  readonly battle?: BattleState;
  readonly holes: readonly BattleHole[];
  readonly lastResult: LastResult;
  readonly surface: RollModifierRouteSurface;
  readonly routeEvents: readonly BattleReducerRouteEvent[] | undefined;
}): RollModifierRouteRuntimeState {
  return {
    battle:
      input.battle === undefined
        ? input.state.battle
        : battleRuntimeSessionForTest({
            ...input.state.battle,
            state: input.battle,
          }),
    holes: input.holes,
    lastResult: input.lastResult,
    surface: input.surface,
    route: appendRouteEvents(input.state.route, input.routeEvents),
  };
}

function appendRouteEvents(
  route: readonly ReducerRouteEvent[],
  events: readonly BattleReducerRouteEvent[] | undefined,
): readonly ReducerRouteEvent[] {
  return events === undefined ? route : [...route, ...events];
}

function rollModifierRouteProjection(
  state: RollModifierRouteRuntimeState,
): RollModifierRouteProjection {
  return { surface: state.surface, route: state.route };
}

function publicSpellActInState(
  state: BattleRuntimeSession,
  spellId: string,
  slotLevel?: number,
): AvailableBattleAct {
  const act = discoverBattleActs(state).find((candidate) => {
    if (candidate.subject.tag !== "actionSpell") return false;
    const invocation = battleActSpellPresentation(candidate)?.invocation;
    if (invocation?.spellId !== spellId) return false;
    return (
      slotLevel === undefined ||
      (invocation.tag === "spellSlot" && invocation.slotLevel === slotLevel)
    );
  });
  expect(act).toBeDefined();
  if (act === undefined) {
    throw new Error(`Expected public ${spellId} spell act.`);
  }
  return act;
}

function endConcentrationAct(state: BattleRuntimeSession): AvailableBattleAct {
  const act = discoverBattleActs(state).find(
    (candidate) =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === "endConcentration",
  );
  expect(act).toBeDefined();
  if (act === undefined) {
    throw new Error("Expected public End Concentration act.");
  }
  return act;
}

function discoverBaneSave(
  state: RollModifierActiveEffectsRuntimeState,
): RollModifierActiveEffectsRuntimeState {
  const act = spellActInState(state.battle, baneUnitId, 1);
  const targetList = requireHole(act.initialHoles, "spellTargetList");
  const result = resolveBattleSubject({
    state: state.battle.state,
    subject: act.subject,
    fills: [
      spellTargetListFill(targetList, spellCasterId, baneUnitId, [
        spellTargetId,
        secondTargetId,
      ]),
    ],
  });
  expect(result).toMatchObject({ tag: "needsHoles" });
  if (result.tag !== "needsHoles") {
    throw new Error("Expected Bane Saving Throw outcome hole.");
  }
  return {
    ...state,
    holes: battleResolutionHolesForTest(result),
    lastResult: "needsBaneSave",
  };
}

function castBaneFailed(
  state: RollModifierActiveEffectsRuntimeState,
): RollModifierActiveEffectsRuntimeState {
  const act = spellActInState(state.battle, baneUnitId, 1);
  const targetList = requireHole(act.initialHoles, "spellTargetList");
  const save = requireHole(state.holes, "savingThrowOutcome");
  const resolved = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [
        spellTargetListFill(targetList, spellCasterId, baneUnitId, [
          spellTargetId,
          secondTargetId,
        ]),
        savingThrowOutcomeFill(save, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
          {
            targetId: secondTargetId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
      ],
    }),
    "Expected Bane failed target to resolve.",
  );
  return {
    battle: battleRuntimeSessionForTest({
      state: resolved.state,
      context: state.battle.context,
    }),
    holes: [],
    lastResult: "baneFailedTarget",
  };
}

function castBless(
  state: RollModifierActiveEffectsRuntimeState,
): RollModifierActiveEffectsRuntimeState {
  const act = spellActInState(state.battle, blessUnitId, 1);
  const targetList = requireHole(act.initialHoles, "spellTargetList");
  const resolved = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [
        spellTargetListFill(targetList, spellCasterId, blessUnitId, [
          spellTargetId,
        ]),
      ],
    }),
    "Expected Bless target to resolve.",
  );
  return {
    battle: battleRuntimeSessionForTest({
      state: resolved.state,
      context: state.battle.context,
    }),
    holes: [],
    lastResult: "blessTarget",
  };
}

function discoverGuidanceSkillChoice(
  state: RollModifierActiveEffectsRuntimeState,
): RollModifierActiveEffectsRuntimeState {
  const act = spellActInState(state.battle, guidanceUnitId);
  return {
    ...state,
    holes: [requireHole(act.initialHoles, "skillChoice")],
    lastResult: "needsGuidanceSkill",
  };
}

function castGuidanceStealth(
  state: RollModifierActiveEffectsRuntimeState,
): RollModifierActiveEffectsRuntimeState {
  const act = spellActInState(state.battle, guidanceUnitId);
  const target = requireHole(act.initialHoles, "targetChoice");
  const skill = requireHole(act.initialHoles, "skillChoice");
  const resolved = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [
        spellTargetFill(target, guidanceUnitId, spellCasterId, spellCasterId),
        skillChoiceFill(skill, "stealth"),
      ],
    }),
    "Expected Guidance Stealth target to resolve.",
  );
  return {
    battle: battleRuntimeSessionForTest({
      state: resolved.state,
      context: state.battle.context,
    }),
    holes: [],
    lastResult: "guidanceStealth",
  };
}

function castPassWithoutTrace(
  state: RollModifierActiveEffectsRuntimeState,
): RollModifierActiveEffectsRuntimeState {
  const act = spellActInState(state.battle, passWithoutTraceUnitId, 2);
  const targetList = requireHole(act.initialHoles, "spellTargetList");
  const resolved = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [
        spellTargetListFill(targetList, spellCasterId, passWithoutTraceUnitId, [
          spellCasterId,
          spellTargetId,
        ]),
      ],
    }),
    "Expected Pass without Trace targets to resolve.",
  );
  return {
    battle: battleRuntimeSessionForTest({
      state: resolved.state,
      context: state.battle.context,
    }),
    holes: [],
    lastResult: "passWithoutTraceStealth",
  };
}

function discoverEnhanceAbilityChoice(
  state: RollModifierActiveEffectsRuntimeState,
): RollModifierActiveEffectsRuntimeState {
  const act = spellActInState(state.battle, enhanceAbilityUnitId, 2);
  return {
    ...state,
    holes: [requireHole(act.initialHoles, "abilityChoice")],
    lastResult: "needsEnhanceAbility",
  };
}

function castEnhanceDex(
  state: RollModifierActiveEffectsRuntimeState,
): RollModifierActiveEffectsRuntimeState {
  const act = spellActInState(state.battle, enhanceAbilityUnitId, 2);
  const target = requireHole(act.initialHoles, "targetChoice");
  const ability = requireHole(act.initialHoles, "abilityChoice");
  const resolved = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [
        spellTargetFill(
          target,
          enhanceAbilityUnitId,
          spellCasterId,
          spellTargetId,
        ),
        abilityChoiceFill(ability, "dex"),
      ],
    }),
    "Expected Enhance Ability Dexterity target to resolve.",
  );
  return {
    battle: battleRuntimeSessionForTest({
      state: resolved.state,
      context: state.battle.context,
    }),
    holes: [],
    lastResult: "enhanceDex",
  };
}

function discoverEnhanceTargetAbilityChoices(
  state: RollModifierActiveEffectsRuntimeState,
): RollModifierActiveEffectsRuntimeState {
  const act = spellActInState(state.battle, enhanceAbilityUnitId, 3);
  return {
    ...state,
    holes: [requireHole(act.initialHoles, "targetAbilityChoices")],
    lastResult: "needsEnhanceTargetAbilities",
  };
}

function castEnhancePerTarget(
  state: RollModifierActiveEffectsRuntimeState,
): RollModifierActiveEffectsRuntimeState {
  const act = spellActInState(state.battle, enhanceAbilityUnitId, 3);
  const targetList = requireHole(act.initialHoles, "spellTargetList");
  const abilityByTarget = requireHole(act.initialHoles, "targetAbilityChoices");
  const resolved = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [
        spellTargetListFill(targetList, spellCasterId, enhanceAbilityUnitId, [
          spellTargetId,
          secondTargetId,
        ]),
        targetAbilityChoicesFill(abilityByTarget, [
          { targetId: spellTargetId, ability: "dex" },
          { targetId: secondTargetId, ability: "wis" },
        ]),
      ],
    }),
    "Expected upcast Enhance Ability per-target choices to resolve.",
  );
  return {
    battle: battleRuntimeSessionForTest({
      state: resolved.state,
      context: state.battle.context,
    }),
    holes: [],
    lastResult: "enhancePerTarget",
  };
}

function castEnthrall(
  state: RollModifierActiveEffectsRuntimeState,
): RollModifierActiveEffectsRuntimeState {
  const act = spellActInState(state.battle, enthrallUnitId, 2);
  const targetList = requireHole(act.initialHoles, "spellTargetList");
  const targetFill = spellTargetListFill(
    targetList,
    spellCasterId,
    enthrallUnitId,
    [spellTargetId, secondTargetId],
  );
  const save = requireResultHole(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [targetFill],
    }),
    "savingThrowOutcome",
  );
  const resolved = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [
        targetFill,
        savingThrowOutcomeFill(save, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
          {
            targetId: secondTargetId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
      ],
    }),
    "Expected Enthrall failed target to resolve.",
  );
  return {
    battle: battleRuntimeSessionForTest({
      state: resolved.state,
      context: state.battle.context,
    }),
    holes: [],
    lastResult: "enthrallPerception",
  };
}

function discoverThaumaturgyCount(
  state: RollModifierActiveEffectsRuntimeState,
): RollModifierActiveEffectsRuntimeState {
  const act = spellActInState(state.battle, thaumaturgyUnitId);
  return {
    ...state,
    holes: [findThaumaturgyCountHole(act.initialHoles)],
    lastResult: "needsThaumaturgyCount",
  };
}

function castThaumaturgyBoomingVoice(
  state: RollModifierActiveEffectsRuntimeState,
  cancelWithDisadvantage: boolean,
): RollModifierActiveEffectsRuntimeState {
  const act = spellActInState(state.battle, thaumaturgyUnitId);
  const count = findThaumaturgyCountHole(act.initialHoles);
  const resolved = requireResolved(
    resolveBattleSubject({
      state: cancelWithDisadvantage
        ? withCharismaDisadvantageAgainstCaster(state.battle.state)
        : state.battle.state,
      subject: act.subject,
      fills: [thaumaturgyCountFill(count, 0)],
    }),
    "Expected Thaumaturgy Booming Voice to resolve.",
  );
  return {
    battle: battleRuntimeSessionForTest({
      state: resolved.state,
      context: state.battle.context,
    }),
    holes: [],
    lastResult: cancelWithDisadvantage
      ? "thaumaturgyCancelled"
      : "temporaryAbilityCheckRollMode",
  };
}

function breakRollModifierConcentration(
  state: RollModifierActiveEffectsRuntimeState,
): RollModifierActiveEffectsRuntimeState {
  return {
    battle: battleRuntimeSessionForTest({
      ...state.battle,
      state: breakBattleConcentration(state.battle.state, spellCasterId),
    }),
    holes: [],
    lastResult: "concentrationBroken",
  };
}

function rollModifierActiveEffectsProjection(
  state: RollModifierActiveEffectsRuntimeState,
): RollModifierActiveEffectsProjection {
  return {
    actionAvailable: canSpendAction(
      state.battle.state.currentTurnResources,
      "magic",
    ),
    spellAvailable:
      maybeSpellAct({
        session: state.battle,
        spellId: blessUnitId,
        slotLevel: 1,
      }) !== undefined,
    casterConcentrating:
      requireCombatant(state.battle.state, spellCasterId).concentration !==
      null,
    targetAttackModifier: d20ModifierFor(
      state.battle.state,
      spellTargetId,
      "attack_roll",
    ),
    targetSavingThrowModifier: d20ModifierFor(
      state.battle.state,
      spellTargetId,
      "saving_throw",
    ),
    casterAbilityCheckModifier: d20ModifierFor(
      state.battle.state,
      spellCasterId,
      "ability_check",
    ),
    targetAbilityCheckModifier: d20ModifierFor(
      state.battle.state,
      spellTargetId,
      "ability_check",
    ),
    casterSkill: d20ModifierSkillFor(state.battle.state, spellCasterId),
    targetSkill: d20ModifierSkillFor(state.battle.state, spellTargetId),
    targetAbilityChoice: abilityCheckModeAbilityFor(
      state.battle.state,
      spellTargetId,
    ),
    secondTargetAbilityChoice: abilityCheckModeAbilityFor(
      state.battle.state,
      secondTargetId,
    ),
    targetAbilityCheckRollMode: abilityCheckModeFor(
      state.battle.state,
      spellTargetId,
      "dex",
      "stealth",
    ),
    secondTargetAbilityCheckRollMode: abilityCheckModeFor(
      state.battle.state,
      secondTargetId,
      "wis",
      "perception",
    ),
    thaumaturgyIntimidationRollMode: thaumaturgyIntimidationMode(
      state.battle.state,
    ),
    thaumaturgyEffectActive: temporaryAbilityCheckRollModeEffectActive(
      state.battle.state,
    ),
    holes: battleHolesToRollModifierHoles(state.holes),
    passivePerceptionDelta: passivePerceptionModifierDelta(
      state.battle.state,
      spellTargetId,
    ),
    lastResult: state.lastResult,
  };
}

type D20RollModifierKind = Extract<
  BattleActiveEffect,
  { readonly kind: "d20RollModifier" }
>["on"][number];

function d20ModifierFor(
  state: BattleState,
  actorId: CombatantId,
  on: D20RollModifierKind,
): Modifier {
  const effect = requireCombatant(state, actorId).activeEffects.find(
    (
      candidate,
    ): candidate is Extract<
      BattleActiveEffect,
      { readonly kind: "d20RollModifier" }
    > => candidate.kind === "d20RollModifier" && candidate.on.includes(on),
  );
  if (effect === undefined) return "none";
  if ("amount" in effect.delta) {
    return modifierFromString(
      `${effect.delta.sign}${effect.delta.amount}`,
      "d20 roll modifier",
    );
  }
  if (effect.delta.dieSize === 1) {
    return modifierFromString(
      `${effect.delta.sign}${effect.delta.dice}`,
      "d20 roll modifier",
    );
  }
  const modifier = `${effect.delta.sign}${effect.delta.dice}d${effect.delta.dieSize}`;
  return modifierFromString(modifier, "d20 roll modifier");
}

function d20ModifierSkillFor(state: BattleState, actorId: CombatantId): Choice {
  const effect = requireCombatant(state, actorId).activeEffects.find(
    (
      candidate,
    ): candidate is Extract<
      BattleActiveEffect,
      { readonly kind: "d20RollModifier" }
    > =>
      candidate.kind === "d20RollModifier" &&
      candidate.on.includes("ability_check"),
  );
  if (effect === undefined) return "none";
  return Match.value(effect.skillFilter).pipe(
    Match.when({ kind: "none" }, () => "none" as const),
    Match.when({ kind: "choice" }, () => "none" as const),
    Match.when({ kind: "fixed" }, ({ skill }) => {
      // CHOICE_SET is derived from CHOICES, so membership proves the local harness literal union.
      if (CHOICE_SET.has(skill)) return skill as Choice;
      throw new Error(`Unexpected roll modifier skill ${skill}.`);
    }),
    Match.exhaustive,
  );
}

function abilityCheckModeAbilityFor(
  state: BattleState,
  actorId: CombatantId,
): Choice {
  const ability = requireCombatant(state, actorId).activeEffects.find(
    (
      candidate,
    ): candidate is Extract<
      BattleActiveEffect,
      { readonly kind: "abilityCheckRollMode" }
    > => candidate.kind === "abilityCheckRollMode",
  )?.ability;
  if (ability === undefined) return "none";
  // CHOICE_SET is derived from CHOICES, so membership proves the local harness literal union.
  if (CHOICE_SET.has(ability)) return ability as Choice;
  throw new Error(`Unexpected Ability Check roll-mode ability ${ability}.`);
}

function abilityCheckModeFor(
  state: BattleState,
  actorId: CombatantId,
  ability: "dex" | "wis",
  skill: "stealth" | "perception",
): RollMode {
  return (
    collectedAbilityCheckRollMode(state, actorId, ability, { skill }) ??
    "normal"
  );
}

function thaumaturgyIntimidationMode(state: BattleState): RollMode {
  return (
    temporaryAbilityCheckRollModeInfluenceSkillCheck(
      state,
      spellCasterId,
      difficultyClass(13),
    ).hole.rollMode ?? "normal"
  );
}

function temporaryAbilityCheckRollModeEffectActive(
  state: BattleState,
): boolean {
  return requireCombatant(state, spellCasterId).activeEffects.some(
    (effect) => effect.kind === "temporaryAbilityCheckRollMode",
  );
}

function battleHolesToRollModifierHoles(
  holes: readonly BattleHole[],
): readonly RollModifierHole[] {
  return holes
    .map((hole) => {
      if (hole.kind === "savingThrowOutcome") return "SavingThrowOutcome";
      if (hole.kind === "skillChoice") return "SkillChoice";
      if (hole.kind === "abilityChoice") return "AbilityChoice";
      if (hole.kind === "targetAbilityChoices") return "TargetAbilityChoices";
      if (hole.kind === "temporaryAbilityCheckRollModeActiveEffectCount") {
        return "ThaumaturgyActiveOneMinuteEffectCount";
      }
      throw new Error(`Unexpected roll modifier hole ${hole.kind}.`);
    })
    .sort();
}

function spellActInState(
  state: BattleRuntimeSession,
  spellId: string,
  slotLevel?: number,
) {
  const act = maybeSpellAct({
    session: state,
    spellId,
    ...(slotLevel === undefined ? {} : { slotLevel }),
  });
  expect(act).toBeDefined();
  if (act === undefined) {
    throw new Error(`Expected ${spellId} spell act.`);
  }
  return act;
}

function requireResolved(
  result: BattleResolutionResult,
  message: string,
): Extract<BattleResolutionResult, { readonly tag: "resolved" }> {
  expect(result).toMatchObject({ tag: "resolved" });
  if (result.tag !== "resolved") {
    throw new Error(message);
  }
  return result;
}

function findThaumaturgyCountHole(holes: readonly BattleHole[]) {
  const hole = requireHole(
    holes,
    "temporaryAbilityCheckRollModeActiveEffectCount",
  );
  if (hole.kind !== "temporaryAbilityCheckRollModeActiveEffectCount") {
    throw new Error("Expected Thaumaturgy active-effect count hole.");
  }
  return hole;
}

function thaumaturgyCountFill(
  hole: ReturnType<typeof findThaumaturgyCountHole>,
  activeOneMinuteEffectCount: number,
): BattleFill {
  return {
    kind: "temporaryAbilityCheckRollModeActiveEffectCount",
    holeId: hole.holeId,
    value: { activeOneMinuteEffectCount },
  };
}

function withCharismaDisadvantageAgainstCaster(
  state: BattleState,
): BattleState {
  const source = requireCombatant(state, spellTargetId);
  const hexEffect = {
    kind: "spellMarkedDamageRider",
    effectRef: battleEffectExecutionRefForTest("roll-modifier-hex"),
    sourceProcedureRef: battleProcedureExecutionRefForTest(String("hex")),
    sourceCombatantId: spellTargetId,
    castOn: { actorId: spellTargetId, round: Round(1) },
    targetCombatantId: spellCasterId,
    transfer: {
      kind: "awaitingTargetDrop",
      retargetTiming: "sameTurn",
    },
    abilityCheckBehavior: { kind: "abilityDisadvantage", ability: "cha" },
    damage: { expr: { dice: 1, dieSize: 6 }, damageType: "necrotic" },
    expiresAt: {
      kind: "concentration",
      combatantId: spellTargetId,
      durationTicks: elapsedTimeTicks(600),
    },
  } satisfies Extract<
    BattleActiveEffect,
    { readonly kind: "spellMarkedDamageRider" }
  >;
  return {
    ...state,
    combatants: new Map(state.combatants).set(spellTargetId, {
      ...source,
      activeEffects: [...source.activeEffects, hexEffect],
    }),
  };
}

function normalizeRollModifierRouteQuintState(
  raw: unknown,
): RollModifierRouteProjection {
  const state = quintStateRecord(raw);
  return {
    surface: quintVariantMappedValue(
      quintField(state, "qSurface"),
      "qSurface",
      ROLL_MODIFIER_ROUTE_SURFACE_BY_TAG,
      "roll-modifier route surface",
    ),
    route: decodeReducerRoute(quintField(state, "qRoute")),
  };
}

function compareRollModifierRouteStates(
  spec: RollModifierRouteProjection,
  impl: RollModifierRouteProjection,
): boolean {
  try {
    expect(impl).toEqual(spec);
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(
        `${error.message}\nspec=${JSON.stringify(spec)}\nimpl=${JSON.stringify(impl)}`,
      );
    }
    throw error;
  }
  return true;
}

function normalizeRollModifierActiveEffectsQuintState(
  raw: unknown,
): RollModifierActiveEffectsProjection {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  const protocol = decodeWitnessProtocolState({
    state,
    protocolField: "protocol",
    noInvalidReason: "",
    decodeHole: rollModifierHole,
  });
  const lastResultValue = lastResultField(state, "qScenarioOutcome");
  assertWitnessProtocolConsistentWithScenario({
    label: "Roll modifier active effects",
    scenarioOutcome: lastResultValue,
    protocol,
  });
  return {
    actionAvailable: booleanField(state, "qActionAvailable"),
    spellAvailable: booleanField(state, "qSpellAvailable"),
    casterConcentrating: booleanField(state, "qCasterConcentrating"),
    targetAttackModifier: modifierField(state, "qTargetAttackModifier"),
    targetSavingThrowModifier: modifierField(
      state,
      "qTargetSavingThrowModifier",
    ),
    casterAbilityCheckModifier: modifierField(
      state,
      "qCasterAbilityCheckModifier",
    ),
    targetAbilityCheckModifier: modifierField(
      state,
      "qTargetAbilityCheckModifier",
    ),
    casterSkill: choiceField(state, "qCasterSkill"),
    targetSkill: choiceField(state, "qTargetSkill"),
    targetAbilityChoice: choiceField(state, "qTargetAbilityChoice"),
    secondTargetAbilityChoice: choiceField(state, "qSecondTargetAbilityChoice"),
    targetAbilityCheckRollMode: rollModeField(
      state,
      "qTargetAbilityCheckRollMode",
    ),
    secondTargetAbilityCheckRollMode: rollModeField(
      state,
      "qSecondTargetAbilityCheckRollMode",
    ),
    thaumaturgyIntimidationRollMode: rollModeField(
      state,
      "qThaumaturgyIntimidationRollMode",
    ),
    thaumaturgyEffectActive: booleanField(state, "qThaumaturgyEffectActive"),
    holes: protocol.holes,
    passivePerceptionDelta: numberFromQuintInt(
      state["qPassivePerceptionDelta"],
      "qPassivePerceptionDelta",
    ),
    lastResult: lastResultValue,
  };
}

function compareRollModifierActiveEffectsStates(
  runtime: RollModifierActiveEffectsProjection,
  quint: RollModifierActiveEffectsProjection,
): boolean {
  try {
    expect(runtime).toEqual(quint);
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(error.message);
    }
    throw error;
  }
  return true;
}

function modifierField(
  state: Record<string, unknown>,
  fieldName: string,
): Modifier {
  const raw = state[fieldName];
  if (typeof raw === "string") return modifierFromString(raw, fieldName);
  throw new Error(`Unknown ${fieldName}: ${String(raw)}.`);
}

function modifierFromString(raw: string, fieldName: string): Modifier {
  // MODIFIER_SET is derived from MODIFIERS, so membership proves the local harness literal union.
  if (MODIFIER_SET.has(raw)) return raw as Modifier;
  throw new Error(`Unknown ${fieldName}: ${String(raw)}.`);
}

function choiceField(
  state: Record<string, unknown>,
  fieldName: string,
): Choice {
  const raw = state[fieldName];
  // CHOICE_SET is derived from CHOICES, so membership proves the local harness literal union.
  if (typeof raw === "string" && CHOICE_SET.has(raw)) return raw as Choice;
  throw new Error(`Unknown ${fieldName}: ${String(raw)}.`);
}

function rollModeField(
  state: Record<string, unknown>,
  fieldName: string,
): RollMode {
  const raw = state[fieldName];
  // ROLL_MODE_SET is derived from ROLL_MODES, so membership proves the local harness literal union.
  if (typeof raw === "string" && ROLL_MODE_SET.has(raw)) return raw as RollMode;
  throw new Error(`Unknown ${fieldName}: ${String(raw)}.`);
}

function rollModifierHole(raw: unknown): RollModifierHole {
  if (typeof raw === "string" && ROLL_MODIFIER_HOLE_SET.has(raw)) {
    // ROLL_MODIFIER_HOLE_SET is derived from ROLL_MODIFIER_HOLES, so membership proves the union.
    return raw as RollModifierHole;
  }
  throw new Error(`Unknown roll modifier hole: ${String(raw)}.`);
}

function lastResultField(
  state: Record<string, unknown>,
  fieldName: string,
): LastResult {
  return quintVariantMappedValue(
    state[fieldName],
    fieldName,
    LAST_RESULT_BY_SCENARIO_OUTCOME_TAG,
    fieldName,
  );
}
