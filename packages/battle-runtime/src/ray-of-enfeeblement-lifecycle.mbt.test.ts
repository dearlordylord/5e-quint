import { attackRollModeForTest } from "./attack-roll-spatial.test-support.ts";
import {
  battleResolutionHolesForTest,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { resolveBattleSubject } from "./battle-runtime.test-support.ts";
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-ray-of-enfeeblement-d20-lifecycle
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-ray-of-enfeeblement-damage-penalty
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.RAY_OF_ENFEEBLEMENT_D20_LIFECYCLE BATTLE.SPELL.RAY_OF_ENFEEBLEMENT_DAMAGE_PENALTY
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { SpellRecord } from "@dnd/surface/surface/types";
import { describe, expect, it } from "vitest";
import rayOfEnfeeblementInput from "../../surface/content/ray_of_enfeeblement.json";

import {
  assertWitnessProtocolConsistentWithScenario,
  booleanField,
  decodeWitnessProtocolState,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintRecordField,
  quintStateRecord,
  quintVariantMappedValue,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { collectedAbilityCheckRollMode } from "./battle-reducer/ability-check-roll-mode-collector.ts";
import {
  AGAINST_NONMAGICAL_EFFECT,
  savingThrowTargetModifiers,
} from "./battle-reducer/saving-throw-modifier-collector.ts";
import {
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  maybeSpellAct,
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  discoverBattleActs,
  endTurn,
  type AvailableBattleAct,
  type BattleFill,
  type BattleHole,
  type BattleResolutionResult,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
} from "./index.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  acidArrowUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

const rayOfEnfeeblementUnitId = "ray_of_enfeeblement";
const noDamageResolved = -1;

type RayTurnRole = "caster" | "target";
type RayLastResult =
  | "init"
  | "needsHoles"
  | "resolved"
  | "maintained"
  | "ended";
const RAY_LAST_RESULT_BY_SCENARIO_OUTCOME_TAG = {
  Init: "init",
  NeedsHoles: "needsHoles",
  Resolved: "resolved",
  Maintained: "maintained",
  Ended: "ended",
} as const satisfies Readonly<Record<string, RayLastResult>>;
const RAY_HOLES = [
  "SavingThrowOutcome",
  "LaterDamageRoll",
  "SourceDamageRollPenaltyRoll",
] as const;
type RayHole = (typeof RAY_HOLES)[number];

/** Two d4 of the Acid Arrow's later damage for each total of the model. */
const LATER_DAMAGE_DICE: Readonly<Record<number, readonly [number, number]>> = {
  2: [1, 1],
  5: [2, 3],
  8: [4, 4],
};

type RayOfEnfeeblementLifecycleState = {
  readonly currentTurnRole: RayTurnRole;
  readonly actionAvailable: boolean;
  readonly spellAvailable: boolean;
  readonly d20EffectActive: boolean;
  readonly damagePenaltyActive: boolean;
  readonly casterConcentrating: boolean;
  readonly strAttackRollDisadvantage: boolean;
  readonly strAbilityCheckDisadvantage: boolean;
  readonly strSavingThrowDisadvantage: boolean;
  readonly laterDamagePending: boolean;
  readonly holes: readonly RayHole[];
  readonly lastDamageAfterPenalty: number;
  readonly lastResult: RayLastResult;
};

type RayOfEnfeeblementRuntimeState = {
  readonly battle: BattleRuntimeSession;
  readonly currentTurnRole: RayTurnRole;
  readonly holes: readonly BattleHole[];
  /** The later damage's answers so far, while its 1d8 is asked. */
  readonly laterDamageFills: readonly BattleFill[];
  readonly lastDamageAfterPenalty: number;
  readonly lastResult: RayLastResult;
};

const driverSchema = {
  init: {},
  doCastFailedSave: {},
  doEndCasterTurn: {},
  doDiscoverLaterDamage: {},
  doFillLaterDamageRoll: {
    rolledDamage: mbtPickSchemas.int,
  },
  doFillLaterDamagePenalty: {
    penaltyRoll: mbtPickSchemas.int,
  },
  doResolveTargetDamage: {
    penaltyRoll: mbtPickSchemas.int,
  },
  doDiscoverRepeatSave: {},
  doFillRepeatSaveFailure: {},
  doFillRepeatSaveSuccess: {},
  doEndTargetTurnWithoutRay: {},
} as const;

function createRayOfEnfeeblementLifecycleDriver() {
  return defineDriver(driverSchema, () => {
    let state = initialRuntimeState();
    return {
      init: () => {
        state = initialRuntimeState();
      },
      doCastFailedSave: () => {
        state = castRayOfEnfeeblementFailedSave(state);
      },
      doEndCasterTurn: () => {
        state = endCasterTurn(state);
      },
      doDiscoverLaterDamage: () => {
        state = discoverLaterDamage(state);
      },
      doFillLaterDamageRoll: (input: { readonly rolledDamage: number }) => {
        state = fillLaterDamageRoll(state, input.rolledDamage);
      },
      doFillLaterDamagePenalty: (input: { readonly penaltyRoll: number }) => {
        state = fillLaterDamagePenalty(state, input.penaltyRoll);
      },
      doResolveTargetDamage: (input: { readonly penaltyRoll: number }) => {
        state = resolveTargetDamage(state, input.penaltyRoll);
      },
      doDiscoverRepeatSave: () => {
        state = discoverRepeatSave(state);
      },
      doFillRepeatSaveFailure: () => {
        state = fillRepeatSave(state, false);
      },
      doFillRepeatSaveSuccess: () => {
        state = fillRepeatSave(state, true);
      },
      doEndTargetTurnWithoutRay: () => {
        state = endTargetTurnWithoutRay(state);
      },
      getState: () => rayOfEnfeeblementProjection(state),
    };
  });
}

const rayOfEnfeeblementStateCheck = stateCheck(
  normalizeRayOfEnfeeblementQuintState,
  compareRayOfEnfeeblementStates,
);

describe("Ray of Enfeeblement lifecycle MBT parity", () => {
  it("maintains failed-save effects after a failed repeat save", () => {
    const cast = castRayOfEnfeeblementFailedSave(initialRuntimeState());
    const targetTurn = endCasterTurnWithLaterDamage(cast);
    const discovered = discoverRepeatSave(targetTurn);
    const maintained = fillRepeatSave(discovered, false);

    expect(rayOfEnfeeblementProjection(maintained)).toMatchObject({
      currentTurnRole: "caster",
      d20EffectActive: true,
      damagePenaltyActive: true,
      casterConcentrating: true,
      strAttackRollDisadvantage: true,
      strAbilityCheckDisadvantage: true,
      strSavingThrowDisadvantage: true,
      lastResult: "maintained",
    });
  });

  it("ends failed-save effects and Concentration after a successful repeat save", () => {
    const cast = castRayOfEnfeeblementFailedSave(initialRuntimeState());
    const targetTurn = endCasterTurnWithLaterDamage(cast);
    const damaged = resolveTargetDamage(targetTurn, 4);
    const discovered = discoverRepeatSave(damaged);
    const ended = fillRepeatSave(discovered, true);

    expect(rayOfEnfeeblementProjection(damaged)).toMatchObject({
      currentTurnRole: "target",
      d20EffectActive: true,
      damagePenaltyActive: true,
      lastDamageAfterPenalty: 2,
    });
    expect(rayOfEnfeeblementProjection(ended)).toMatchObject({
      currentTurnRole: "caster",
      d20EffectActive: false,
      damagePenaltyActive: false,
      casterConcentrating: false,
      strAttackRollDisadvantage: false,
      strAbilityCheckDisadvantage: false,
      strSavingThrowDisadvantage: false,
      lastResult: "ended",
    });
  });

  it("takes 1d8 off the later damage of an enfeebled source's spell", () => {
    const cast = castRayOfEnfeeblementFailedSave(initialRuntimeState());
    const rolled = fillLaterDamageRoll(discoverLaterDamage(cast), 5);
    expect(rayOfEnfeeblementProjection(rolled)).toMatchObject({
      currentTurnRole: "caster",
      laterDamagePending: true,
      holes: ["SourceDamageRollPenaltyRoll"],
      lastResult: "needsHoles",
    });
    expect(
      rayOfEnfeeblementProjection(fillLaterDamagePenalty(rolled, 4)),
    ).toMatchObject({
      currentTurnRole: "target",
      laterDamagePending: false,
      holes: [],
      lastDamageAfterPenalty: 1,
      lastResult: "resolved",
    });
  });

  it(
    "matches the TS reducer slice against bounded random MBT traces",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-ray-of-enfeeblement-lifecycle.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createRayOfEnfeeblementLifecycleDriver(),
        maxSteps: 10,
        stateCheck: rayOfEnfeeblementStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function initialRuntimeState(): RayOfEnfeeblementRuntimeState {
  return {
    battle: battleWithLaterDamagePending(),
    currentTurnRole: "caster",
    holes: [],
    laterDamageFills: [],
    lastDamageAfterPenalty: noDamageResolved,
    lastResult: "init",
  };
}

/**
 * The caster's second turn, after the target's Acid Arrow hit it in the first
 * round: the acid's later damage falls due as this turn ends.
 */
function battleWithLaterDamagePending(): BattleRuntimeSession {
  const session = spellBattle({
    preparedSpells: [rayOfEnfeeblementSpell()],
    spellSlots: [{ spellLevel: 2, count: 1 }],
    casterClassLevels: [{ className: "wizard", level: 3 }],
    casterHp: 100,
    casterMaxHp: 100,
    targetAttack: zeroAbilityWeaponAttack("weapon_longsword"),
    targetSpellcasting: wizardSpellcasting({
      preparedSpells: [spellRecord(acidArrowUnitId)],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    }),
  });
  const at = (state: BattleState) =>
    battleRuntimeSessionForTest({ state, context: session.context });
  const targetTurn = requireResolved(
    endTurn({ state: session.state, actorId: spellCasterId }),
    "Expected the caster's first turn to end.",
  );
  const hit = acidArrowHit(at(targetTurn.state));
  return at(
    requireResolved(
      endTurn({ state: hit, actorId: spellTargetId }),
      "Expected the target's first turn to end.",
    ).state,
  );
}

function acidArrowHit(session: BattleRuntimeSession): BattleState {
  const act = spellAct({ session, spellId: acidArrowUnitId, slotLevel: 2 });
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state: session.state, subject: act.subject, fills });
  const target = spellTargetFill(
    requireHole(act.initialHoles, "targetChoice"),
    acidArrowUnitId,
    spellTargetId,
    spellCasterId,
  );
  const attack = attackRollFill(
    requireResultHole(resolve([target]), "attackRoll"),
    { total: 18, naturalD20: 12 },
  );
  const damage = damageRollFillWithGroups(
    requireResultHole(resolve([target, attack]), "rolledDice"),
    [[1, 1, 1, 1]],
  );
  return requireResolved(
    resolve([target, attack, damage]),
    "Expected Acid Arrow to hit the caster.",
  ).state;
}

function rayOfEnfeeblementSpell(): SpellRecord {
  const unit = decodeUnitRecordSync(rayOfEnfeeblementInput);
  if (unit.kind !== "spell") {
    throw new Error(
      "Expected Ray of Enfeeblement content to decode as a spell Unit.",
    );
  }
  return unit;
}

function castRayOfEnfeeblementFailedSave(
  state: RayOfEnfeeblementRuntimeState,
): RayOfEnfeeblementRuntimeState {
  const act = spellAct({
    session: state.battle,
    spellId: rayOfEnfeeblementUnitId,
    slotLevel: 2,
  });
  const targetHole = requireHole(act.initialHoles, "spellTargetList");
  const targetFill = spellTargetListFill(
    targetHole,
    spellCasterId,
    rayOfEnfeeblementUnitId,
    [spellTargetId],
  );
  const saveHole = requireResultHole(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [targetFill],
    }),
    "savingThrowOutcome",
  );
  const result = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [
        targetFill,
        savingThrowOutcomeFill(saveHole, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    }),
    "Expected Ray of Enfeeblement failed save to resolve.",
  );
  return {
    ...state,
    battle: battleRuntimeSessionForTest({
      state: result.state,
      context: state.battle.context,
    }),
    currentTurnRole: "caster",
    holes: [],
    lastResult: "resolved",
  };
}

function endCasterTurn(
  state: RayOfEnfeeblementRuntimeState,
): RayOfEnfeeblementRuntimeState {
  const result = requireResolved(
    endTurn({ state: state.battle.state, actorId: spellCasterId }),
    "Expected caster turn to end.",
  );
  return {
    ...state,
    battle: battleRuntimeSessionForTest({
      state: result.state,
      context: state.battle.context,
    }),
    currentTurnRole: "target",
    holes: [],
    lastResult: "resolved",
  };
}

function endTargetTurnWithoutRay(
  state: RayOfEnfeeblementRuntimeState,
): RayOfEnfeeblementRuntimeState {
  const result = requireResolved(
    endTurn({ state: state.battle.state, actorId: spellTargetId }),
    "Expected the target's turn without the Ray to end.",
  );
  return {
    ...state,
    battle: battleRuntimeSessionForTest({
      state: result.state,
      context: state.battle.context,
    }),
    currentTurnRole: "caster",
    holes: [],
    lastResult: "resolved",
  };
}

function discoverLaterDamage(
  state: RayOfEnfeeblementRuntimeState,
): RayOfEnfeeblementRuntimeState {
  return endCasterTurnWithLaterFills(state, []);
}

function fillLaterDamageRoll(
  state: RayOfEnfeeblementRuntimeState,
  rolledDamage: number,
): RayOfEnfeeblementRuntimeState {
  const dice = LATER_DAMAGE_DICE[rolledDamage];
  if (dice === undefined) {
    throw new Error(`No two d4 for a later damage of ${rolledDamage}.`);
  }
  return endCasterTurnWithLaterFills(state, [
    damageRollFillWithGroups(requireHole(state.holes, "rolledDice"), [dice]),
  ]);
}

function fillLaterDamagePenalty(
  state: RayOfEnfeeblementRuntimeState,
  penaltyRoll: number,
): RayOfEnfeeblementRuntimeState {
  return endCasterTurnWithLaterFills(state, [
    ...state.laterDamageFills,
    damageRollFillWithGroups(requireHole(state.holes, "rolledDice"), [
      [penaltyRoll],
    ]),
  ]);
}

function endCasterTurnWithLaterDamage(
  state: RayOfEnfeeblementRuntimeState,
): RayOfEnfeeblementRuntimeState {
  return fillLaterDamagePenalty(
    fillLaterDamageRoll(discoverLaterDamage(state), 5),
    4,
  );
}

/**
 * The caster's End Turn with these answers to the acid's later damage. It
 * keeps whatever dice production asks next, for the model to compare. The
 * model has no Concentration save, so that one succeeds here.
 */
function endCasterTurnWithLaterFills(
  state: RayOfEnfeeblementRuntimeState,
  fills: readonly BattleFill[],
): RayOfEnfeeblementRuntimeState {
  const end = (answers: readonly BattleFill[]) =>
    endTurn({
      state: state.battle.state,
      actorId: spellCasterId,
      fills: answers,
    });
  const answered = end(fills);
  if (answered.tag === "invalid") {
    throw new Error(`Later damage was refused: ${answered.message}`);
  }
  const holes =
    answered.tag === "needsHoles" ? battleResolutionHolesForTest(answered) : [];
  if (holes.some((hole) => hole.kind === "rolledDice")) {
    return {
      ...state,
      holes,
      laterDamageFills: fills,
      lastResult: "needsHoles",
    };
  }
  const concentration = holes.find(
    (hole) => hole.kind === "concentrationSavingThrow",
  );
  const resolved = requireResolved(
    concentration === undefined
      ? answered
      : end([
          ...fills,
          {
            kind: "concentrationSavingThrow",
            holeId: concentration.holeId,
            value: { succeeded: true, withoutRoll: true as const },
          },
        ]),
    "Expected the caster's turn to end after the later damage.",
  );
  return {
    ...state,
    battle: battleRuntimeSessionForTest({
      state: resolved.state,
      context: state.battle.context,
    }),
    currentTurnRole: "target",
    holes: [],
    laterDamageFills: [],
    lastDamageAfterPenalty:
      Number(requireCombatant(state.battle.state, spellCasterId).hp) -
      Number(requireCombatant(resolved.state, spellCasterId).hp),
    lastResult: "resolved",
  };
}

function discoverRepeatSave(
  state: RayOfEnfeeblementRuntimeState,
): RayOfEnfeeblementRuntimeState {
  const result = endTurn({ state: state.battle.state, actorId: spellTargetId });
  expect(result).toMatchObject({ tag: "needsHoles" });
  if (result.tag !== "needsHoles") {
    throw new Error("Expected Ray of Enfeeblement repeat save hole.");
  }
  return {
    ...state,
    holes: battleResolutionHolesForTest(result),
    lastResult: "needsHoles",
  };
}

function fillRepeatSave(
  state: RayOfEnfeeblementRuntimeState,
  succeeded: boolean,
): RayOfEnfeeblementRuntimeState {
  const repeatSave = requireHole(state.holes, "savingThrowOutcome");
  const result = requireResolved(
    endTurn({
      state: state.battle.state,
      actorId: spellTargetId,
      fills: [
        savingThrowOutcomeFill(repeatSave, [
          { targetId: spellTargetId, succeeded, withoutRoll: true as const },
        ]),
      ],
    }),
    "Expected Ray of Enfeeblement repeat save to resolve.",
  );
  return {
    ...state,
    battle: battleRuntimeSessionForTest({
      state: result.state,
      context: state.battle.context,
    }),
    currentTurnRole: "caster",
    holes: [],
    lastResult: succeeded ? "ended" : "maintained",
  };
}

function resolveTargetDamage(
  state: RayOfEnfeeblementRuntimeState,
  penaltyRoll: number,
): RayOfEnfeeblementRuntimeState {
  const beforeHp = Number(
    requireCombatant(state.battle.state, spellCasterId).hp,
  );
  const attack = targetLongswordAct(state.battle);
  const targetHole = requireHole(attack.initialHoles, "targetChoice");
  const targetFill = attackTargetFill(targetHole, spellTargetId, spellCasterId);
  const attackRoll = requireResultHole(
    resolveBattleSubject({
      state: state.battle.state,
      subject: attack.subject,
      fills: [targetFill],
    }),
    "attackRoll",
  );
  const attackFill = attackRollFill(attackRoll, {
    total: 18,
    naturalD20: 12,
    rollMode: "disadvantage",
  });
  const damageRoll = requireResultHole(
    resolveBattleSubject({
      state: state.battle.state,
      subject: attack.subject,
      fills: [targetFill, attackFill],
    }),
    "rolledDice",
  );
  const damageFill = damageRollFillWithGroups(damageRoll, [[6]]);
  const penaltyRequest = resolveBattleSubject({
    state: state.battle.state,
    subject: attack.subject,
    fills: [targetFill, attackFill, damageFill],
  });
  const penaltyHole = requireResultHole(penaltyRequest, "rolledDice");
  expect(penaltyHole).toHaveProperty("sourceDamageRollPenalty");
  const penaltyFill = damageRollFillWithGroups(penaltyHole, [[penaltyRoll]]);
  const damageResult = resolveBattleSubject({
    state: state.battle.state,
    subject: attack.subject,
    fills: [targetFill, attackFill, damageFill, penaltyFill],
  });
  const resolved =
    damageResult.tag === "needsHoles"
      ? resolveAfterConcentrationSave({
          state: damageResult.state,
          subject: attack.subject,
          holes: battleResolutionHolesForTest(damageResult),
          fills: [targetFill, attackFill, damageFill, penaltyFill],
        })
      : requireResolved(
          damageResult,
          "Expected Ray of Enfeeblement damage to resolve.",
        );
  const afterHp = Number(requireCombatant(resolved.state, spellCasterId).hp);
  return {
    ...state,
    battle: battleRuntimeSessionForTest({
      state: resolved.state,
      context: state.battle.context,
    }),
    holes: [],
    lastDamageAfterPenalty: beforeHp - afterHp,
    lastResult: "resolved",
  };
}

function resolveAfterConcentrationSave(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly holes: readonly BattleHole[];
  readonly fills: readonly BattleFill[];
}): Extract<BattleResolutionResult, { readonly tag: "resolved" }> {
  const concentration = requireHole(input.holes, "concentrationSavingThrow");
  return requireResolved(
    resolveBattleSubject({
      state: input.state,
      subject: input.subject,
      fills: [
        ...input.fills,
        {
          kind: "concentrationSavingThrow",
          holeId: concentration.holeId,
          value: { succeeded: true, withoutRoll: true as const },
        },
      ],
    }),
    "Expected Ray of Enfeeblement damage after Concentration save to resolve.",
  );
}

function targetLongswordAct(
  session: BattleRuntimeSession,
): AvailableBattleAct & {
  readonly subject: Extract<BattleSubject, { readonly tag: "action" }>;
} {
  const act = discoverBattleActs(session).find(
    (
      candidate,
    ): candidate is AvailableBattleAct & {
      readonly subject: Extract<BattleSubject, { readonly tag: "action" }>;
    } =>
      candidate.subject.tag === "action" &&
      candidate.subject.actorId === spellTargetId &&
      candidate.subject.action === "attack" &&
      candidate.summary === "Take the Attack action with Longsword.",
  );
  if (act === undefined) {
    throw new Error("Expected target Longsword attack act.");
  }
  return act;
}

function rayOfEnfeeblementProjection(
  state: RayOfEnfeeblementRuntimeState,
): RayOfEnfeeblementLifecycleState {
  const target = requireCombatant(state.battle.state, spellTargetId);
  const d20EffectActive = target.activeEffects.some(
    (effect) => effect.kind === "abilityD20TestRollModeEndTurnSave",
  );
  const damagePenaltyActive = target.activeEffects.some(
    (effect) => effect.kind === "sourceDamageRollPenalty",
  );
  const strSavingThrowDisadvantage = savingThrowTargetModifiers(
    state.battle.state,
    { ability: "str", against: AGAINST_NONMAGICAL_EFFECT },
    "everyCombatant",
  ).targetRollModes.some(
    (projection) =>
      projection.targetId === spellTargetId &&
      projection.rollMode === "disadvantage",
  );
  const projection = {
    currentTurnRole: state.currentTurnRole,
    actionAvailable: canSpendAction(
      state.battle.state.currentTurnResources,
      "magic",
    ),
    spellAvailable:
      maybeSpellAct({
        session: state.battle,
        spellId: rayOfEnfeeblementUnitId,
        slotLevel: 2,
      }) !== undefined,
    d20EffectActive,
    damagePenaltyActive,
    casterConcentrating:
      requireCombatant(state.battle.state, spellCasterId).concentration !==
      null,
    strAttackRollDisadvantage:
      attackRollModeForTest(
        state.battle.state,
        spellTargetId,
        requireCombatant(state.battle.state, spellCasterId),
        zeroAbilityWeaponAttack("weapon_longsword"),
        [],
      ) === "disadvantage",
    strAbilityCheckDisadvantage:
      collectedAbilityCheckRollMode(
        state.battle.state,
        spellTargetId,
        "str",
      ) === "disadvantage",
    strSavingThrowDisadvantage,
    laterDamagePending: requireCombatant(
      state.battle.state,
      spellCasterId,
    ).activeEffects.some((effect) => effect.kind === "spellTurnEndDamage"),
    holes: battleHolesToRayHoles(state.holes),
    lastDamageAfterPenalty: state.lastDamageAfterPenalty,
    lastResult: state.lastResult,
  };
  expect(projection.damagePenaltyActive).toBe(projection.d20EffectActive);
  return projection;
}

function battleHolesToRayHoles(
  holes: readonly BattleHole[],
): readonly RayHole[] {
  return holes.map((hole) => {
    if (hole.kind === "savingThrowOutcome") {
      return "SavingThrowOutcome";
    }
    if (hole.kind === "rolledDice") {
      return "sourceDamageRollPenalty" in hole
        ? "SourceDamageRollPenaltyRoll"
        : "LaterDamageRoll";
    }
    throw new Error(`Unexpected Ray of Enfeeblement hole ${hole.kind}.`);
  });
}

function normalizeRayOfEnfeeblementQuintState(
  raw: unknown,
): RayOfEnfeeblementLifecycleState {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  const protocol = decodeWitnessProtocolState({
    state,
    protocolField: "protocol",
    noInvalidReason: "",
    decodeHole: rayHole,
  });
  const lastResultValue = rayLastResult(state["qScenarioOutcome"]);
  assertWitnessProtocolConsistentWithScenario({
    label: "Ray of Enfeeblement lifecycle",
    scenarioOutcome: lastResultValue,
    protocol,
  });
  return {
    currentTurnRole: rayTurnRole(state["qCurrentTurnRole"]),
    actionAvailable: booleanField(state, "qActionAvailable"),
    spellAvailable: booleanField(state, "qSpellAvailable"),
    d20EffectActive: booleanField(state, "qD20EffectActive"),
    damagePenaltyActive: booleanField(state, "qDamagePenaltyActive"),
    casterConcentrating: booleanField(state, "qCasterConcentrating"),
    strAttackRollDisadvantage: booleanField(
      state,
      "qStrAttackRollDisadvantage",
    ),
    strAbilityCheckDisadvantage: booleanField(
      state,
      "qStrAbilityCheckDisadvantage",
    ),
    strSavingThrowDisadvantage: booleanField(
      state,
      "qStrSavingThrowDisadvantage",
    ),
    laterDamagePending: booleanField(
      quintRecordField(state, "qLaterDamage"),
      "pending",
    ),
    holes: protocol.holes,
    lastDamageAfterPenalty: numberFromQuintInt(
      state["qLastDamageAfterPenalty"],
      "qLastDamageAfterPenalty",
    ),
    lastResult: lastResultValue,
  };
}

function compareRayOfEnfeeblementStates(
  runtime: RayOfEnfeeblementLifecycleState,
  quint: RayOfEnfeeblementLifecycleState,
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

function rayTurnRole(raw: unknown): RayTurnRole {
  if (raw === "caster" || raw === "target") return raw;
  throw new Error(`Unknown Ray of Enfeeblement turn role: ${String(raw)}.`);
}

function rayHole(raw: unknown): RayHole {
  const hole = RAY_HOLES.find((candidate) => candidate === raw);
  if (hole !== undefined) return hole;
  throw new Error(`Unknown Ray of Enfeeblement hole: ${String(raw)}.`);
}

function rayLastResult(raw: unknown): RayLastResult {
  return quintVariantMappedValue(
    raw,
    "qScenarioOutcome",
    RAY_LAST_RESULT_BY_SCENARIO_OUTCOME_TAG,
    "Ray of Enfeeblement result",
  );
}
