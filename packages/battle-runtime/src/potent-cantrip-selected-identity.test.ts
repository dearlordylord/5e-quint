// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.potent-cantrip
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3PUTB-05 wizard_potent_cantrip
// UNIT-IDENTITY-REPLAY: L3PUTB-05 wizard_potent_cantrip doAttackMissHalfDamage doAttackMissNoAdditionalEffect doAttackMissNoLightEmitter doSaveSuccessHalfDamage doSaveSuccessNoAdditionalEffect doRejectObjectMissHalfDamage
import { classLevel } from "@dnd/shared/types";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import {
  characterBattleFeatureInitForTest,
  attackRollFill,
  battleId,
  battleObjectId,
  characterSeed,
  damageRollFill,
  findAct,
  findHole,
  Hp,
  magicSubject,
  movementFeet,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  skeletonCreatureInit,
  skeletonId,
  spellRecord,
  startBattleSessionRight,
  supportedBattleUnitRef,
  targetFill,
  unitLibrary,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { spellObjectTargetFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import type {
  BattleResolutionResult,
  BattleRuntimeSession,
  BattleState,
  CombatantId,
} from "./index.ts";

type PotentCantripLastResult =
  | "init"
  | "attackMissHalfDamage"
  | "attackMissNoAdditionalEffect"
  | "attackMissNoLightEmitter"
  | "saveSuccessHalfDamage"
  | "saveSuccessNoAdditionalEffect"
  | "rejectObjectMissHalfDamage";
type PotentCantripProjection = {
  readonly targetHp: number;
  readonly actionResourcesRemaining: number;
  readonly targetActiveEffectCount: number;
  readonly lightEmitterCount: number;
  readonly objectDamageCount: number;
  readonly lastResult: PotentCantripLastResult;
};

const potentCantripUnit = unitLibrary.requireUnit("wizard_potent_cantrip");
const potentCantripUnitRef = supportedBattleUnitRef(potentCantripUnit);

defineSelectedIdentityReplayWitness({
  describeLabel: "Potent Cantrip selected identity replay",
  taskId: "L3PUTB-05",
  initialProjection: expectedProjection(),
  expectedInitialProjection: {
    targetHp: 13,
    actionResourcesRemaining: 1,
    targetActiveEffectCount: 0,
    lightEmitterCount: 0,
    objectDamageCount: 0,
    lastResult: "init",
  },
  units: [
    {
      unitId: "wizard_potent_cantrip",
      procedures: [
        {
          projectionAfter: {
            targetHp: 11,
            actionResourcesRemaining: 0,
            targetActiveEffectCount: 0,
            lightEmitterCount: 0,
            objectDamageCount: 0,
            lastResult: "attackMissHalfDamage",
          },
          actionName: "doAttackMissHalfDamage",
          discover: () =>
            projectResolvedResult(
              resolveAttackMissCantrip("ray_of_frost"),
              "attackMissHalfDamage",
            ),
        },
        {
          projectionAfter: {
            targetHp: 11,
            actionResourcesRemaining: 0,
            targetActiveEffectCount: 0,
            lightEmitterCount: 0,
            objectDamageCount: 0,
            lastResult: "attackMissNoLightEmitter",
          },
          actionName: "doAttackMissNoLightEmitter",
          discover: () =>
            projectResolvedResult(
              resolveAttackMissCantrip("starry_wisp"),
              "attackMissNoLightEmitter",
            ),
        },
        {
          projectionAfter: {
            targetHp: 11,
            actionResourcesRemaining: 0,
            targetActiveEffectCount: 0,
            lightEmitterCount: 0,
            objectDamageCount: 0,
            lastResult: "attackMissNoAdditionalEffect",
          },
          actionName: "doAttackMissNoAdditionalEffect",
          discover: () =>
            projectResolvedResult(
              resolveAttackMissCantrip("shocking_grasp"),
              "attackMissNoAdditionalEffect",
            ),
        },
        {
          projectionAfter: {
            targetHp: 11,
            actionResourcesRemaining: 0,
            targetActiveEffectCount: 0,
            lightEmitterCount: 0,
            objectDamageCount: 0,
            lastResult: "saveSuccessHalfDamage",
          },
          actionName: "doSaveSuccessHalfDamage",
          discover: () =>
            projectResolvedResult(
              resolveSuccessfulSaveCantrip("acid_splash"),
              "saveSuccessHalfDamage",
            ),
        },
        {
          projectionAfter: {
            targetHp: 11,
            actionResourcesRemaining: 0,
            targetActiveEffectCount: 0,
            lightEmitterCount: 0,
            objectDamageCount: 0,
            lastResult: "saveSuccessNoAdditionalEffect",
          },
          actionName: "doSaveSuccessNoAdditionalEffect",
          discover: () =>
            projectResolvedResult(
              resolveSuccessfulSaveCantrip("vicious_mockery"),
              "saveSuccessNoAdditionalEffect",
            ),
        },
        {
          projectionAfter: {
            targetHp: 13,
            actionResourcesRemaining: 0,
            targetActiveEffectCount: 0,
            lightEmitterCount: 0,
            objectDamageCount: 0,
            lastResult: "rejectObjectMissHalfDamage",
          },
          actionName: "doRejectObjectMissHalfDamage",
          discover: () =>
            projectResolvedResult(
              resolveObjectMissCantrip("fire_bolt"),
              "rejectObjectMissHalfDamage",
            ),
        },
      ],
    },
  ],
});

function expectedProjection(
  overrides: Partial<PotentCantripProjection> = {},
): PotentCantripProjection {
  return {
    targetHp: 13,
    actionResourcesRemaining: 1,
    targetActiveEffectCount: 0,
    lightEmitterCount: 0,
    objectDamageCount: 0,
    lastResult: "init",
    ...overrides,
  };
}

function projectResolvedResult(
  result: BattleResolutionResult,
  lastResult: PotentCantripLastResult,
): PotentCantripProjection {
  const resolved = requireResolved(result);
  return {
    targetHp: currentHp(resolved.state, skeletonId),
    actionResourcesRemaining: resolved.snapshot.turn.actionResources.length,
    targetActiveEffectCount: activeEffectCount(resolved.state, skeletonId),
    lightEmitterCount: resolved.snapshot.lightEmitters.length,
    objectDamageCount: resolved.objectDamages?.length ?? 0,
    lastResult,
  };
}

function resolveAttackMissCantrip(spellId: Parameters<typeof spellRecord>[0]) {
  const session = potentCantripBattle({ cantrips: [spellId] });
  const act = findAct(session, magicSubject(spellId));
  const subject = act.subject;
  const target = findHole(act.initialHoles, "targetChoice");
  const attack = requireHole(
    resolveBattleSubject({
      state: session.state,
      subject,
      fills: [targetFill(target, skeletonId)],
    }),
    "attackRoll",
  );
  const damage = requireHole(
    resolveBattleSubject({
      state: session.state,
      subject,
      fills: [
        targetFill(target, skeletonId),
        attackRollFill(attack, { total: 4, naturalD20: 3 }),
      ],
    }),
    "rolledDice",
  );
  return resolveBattleSubject({
    state: session.state,
    subject,
    fills: [
      targetFill(target, skeletonId),
      attackRollFill(attack, { total: 4, naturalD20: 3 }),
      damageRollFill(damage, 5),
    ],
  });
}

function resolveSuccessfulSaveCantrip(
  spellId: Parameters<typeof spellRecord>[0],
) {
  const session = potentCantripBattle({ cantrips: [spellId] });
  const act = findAct(session, magicSubject(spellId));
  const subject = act.subject;
  const target = act.initialHoles.find((hole) => hole.kind === "targetChoice");
  const targetFills =
    target === undefined ? [] : [targetFill(target, skeletonId)];
  const save = requireHole(
    resolveBattleSubject({
      state: session.state,
      subject,
      fills: targetFills,
    }),
    "savingThrowOutcome",
  );
  const saveSuccess = savingThrowOutcomeFill(save, [
    { targetId: skeletonId, succeeded: true, withoutRoll: true as const },
  ]);
  const damage = requireHole(
    resolveBattleSubject({
      state: session.state,
      subject,
      fills: [...targetFills, saveSuccess],
    }),
    "rolledDice",
  );
  return resolveBattleSubject({
    state: session.state,
    subject,
    fills: [...targetFills, saveSuccess, damageRollFill(damage, 5)],
  });
}

function resolveObjectMissCantrip(spellId: "fire_bolt") {
  const session = potentCantripBattle({ cantrips: [spellId] });
  const act = findAct(session, magicSubject(spellId));
  const subject = act.subject;
  const objectTargetHole = findHole(act.initialHoles, "objectTargetChoice");
  const objectTarget = spellObjectTargetFill({
    hole: objectTargetHole,
    spellId,
    casterId: wizardId,
    enemies: [],
    objectId: battleObjectId("potent-cantrip-selected-object-target"),
    rangeFeet: movementFeet(120),
    distanceFeet: movementFeet(30),
    damageDisposition: { kind: "hitPoints", hitPoints: Hp(8) },
    ignitionDisposition: { kind: "flammableUnattended" },
  });
  const attack = requireHole(
    resolveBattleSubject({
      state: session.state,
      subject,
      fills: [objectTarget],
    }),
    "attackRoll",
  );
  return resolveBattleSubject({
    state: session.state,
    subject,
    fills: [objectTarget, attackRollFill(attack, { total: 4, naturalD20: 3 })],
  });
}

function potentCantripBattle(input: {
  readonly cantrips: readonly Parameters<typeof spellRecord>[0][];
}): BattleRuntimeSession {
  return startBattleSessionRight({
    battleId: battleId("potent-cantrip-selected-identity"),
    combatants: [
      characterSeed({
        combatantId: wizardId,
        displayName: "Wizard",
        initiative: 20,
        attack: null,
        classLevels: [{ className: "wizard", level: 3 }],
        characterUnitRefs: [potentCantripUnitRef],
        unitFeatures: [
          characterBattleFeatureInitForTest(potentCantripUnit, [
            { className: "wizard", level: classLevel(3) },
          ]),
        ],
        spellcasting: wizardSpellcasting({
          cantrips: input.cantrips.map(spellRecord),
          preparedSpells: [],
          spellSlots: [],
        }),
      }),
      skeletonCreatureInit({ initiative: 10 }),
    ],
  });
}

function currentHp(state: BattleState, combatantId: CombatantId): number {
  const combatant = state.combatants.get(combatantId);
  if (combatant === undefined) {
    throw new Error(`Expected combatant ${combatantId}.`);
  }
  return Number(combatant.hp);
}

function activeEffectCount(
  state: BattleState,
  combatantId: CombatantId,
): number {
  const combatant = state.combatants.get(combatantId);
  if (combatant === undefined) {
    throw new Error(`Expected combatant ${combatantId}.`);
  }
  return combatant.activeEffects.length;
}
