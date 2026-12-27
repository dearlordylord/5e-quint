import { battleObjectId } from "./identity.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import {
  type Level1BuffMarkSmiteSelectedIdentityAction,
  type Level1BuffMarkSmiteSelectedIdentityProjection,
  type Level1BuffMarkSmiteSpellId,
  shillelaghUnitId,
  shillelaghQuarterstaffUnitId,
  shillelaghQuarterstaffForceAttackName,
  trueStrikeUnitId,
  trueStrikeDaggerUnitId,
  trueStrikeDaggerAttackName,
  createLevel1BuffMarkSmiteSelectedIdentityRuntime,
  defaultSearingSmiteLifecycleProjection,
  defaultShillelaghWeaponAttackOverrideProjection,
  defaultTrueStrikeSpellHostedWeaponAttackProjection,
} from "./level1-buff-mark-smite.test-support.ts";

// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-marked-damage-rider
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-condition-immunity-turn-start-temporary-hit-points
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.MARKED_DAMAGE_RIDER_TRANSFER BATTLE.SPELL.CONDITION_IMMUNITY_TURN_START_TEMPORARY_HIT_POINTS
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L1E-DIVINE-FAVOR divine_favor
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L1E-DIVINE-SMITE divine_smite
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L1E-ENSNARING-STRIKE ensnaring_strike
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L1E-FALSE-LIFE false_life
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L1E-HEROISM heroism
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L1E-HUNTERS-MARK hunters_mark
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L1E-HEX hex
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L1E-LONGSTRIDER longstrider
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L1E-SEARING-SMITE searing_smite
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L1E-SHILLELAGH shillelagh
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L1E-TRUE-STRIKE true_strike
// UNIT-IDENTITY-REPLAY: L1E-DIVINE-FAVOR divine_favor doDivineFavorWeaponDamageRider
// UNIT-IDENTITY-REPLAY: L1E-DIVINE-SMITE divine_smite doDivineSmiteAfterHitDamage
// UNIT-IDENTITY-REPLAY: L1E-ENSNARING-STRIKE ensnaring_strike doEnsnaringStrikeAfterHitRestraintTurnStartDamageAndEscape
// UNIT-IDENTITY-REPLAY: L1E-FALSE-LIFE false_life doFalseLifeTemporaryHitPoints
// UNIT-IDENTITY-REPLAY: L1E-HEROISM heroism doHeroismFrightenedImmunityTurnStartTemporaryHitPoints doHeroismFrightenedImmunityTurnStartTemporaryHitPointsCleanup
// UNIT-IDENTITY-REPLAY: L1E-HUNTERS-MARK hunters_mark doHuntersMarkMarkedDamageRiderConcentrationAndSameTurnTransfer
// UNIT-IDENTITY-REPLAY: L1E-HEX hex doHexMarkedDamageRiderAndLaterTurnTransfer
// UNIT-IDENTITY-REPLAY: L1E-LONGSTRIDER longstrider doLongstriderSpeedIncrease
// UNIT-IDENTITY-REPLAY: L1E-SEARING-SMITE searing_smite doSearingSmiteAfterHitTimedDamageAndSaveCleanup
// UNIT-IDENTITY-REPLAY: L1E-SHILLELAGH shillelagh doShillelaghWeaponAttackOverride
// UNIT-IDENTITY-REPLAY: L1E-TRUE-STRIKE true_strike doTrueStrikeSpellHostedWeaponAttack

type SelectedUnitIdentityReplaySequence = {
  readonly name: string;
  readonly actions: readonly Level1BuffMarkSmiteSelectedIdentityAction[];
  readonly expected: Level1BuffMarkSmiteSelectedIdentityProjection;
};

type SelectedUnitIdentityReplay = {
  readonly taskId:
    | "L1E-DIVINE-FAVOR"
    | "L1E-DIVINE-SMITE"
    | "L1E-ENSNARING-STRIKE"
    | "L1E-FALSE-LIFE"
    | "L1E-HEROISM"
    | "L1E-HUNTERS-MARK"
    | "L1E-HEX"
    | "L1E-LONGSTRIDER"
    | "L1E-SEARING-SMITE"
    | "L1E-SHILLELAGH"
    | "L1E-TRUE-STRIKE";
  readonly unitId: Level1BuffMarkSmiteSpellId;
  readonly actions: readonly Level1BuffMarkSmiteSelectedIdentityAction[];
  readonly sequences: readonly SelectedUnitIdentityReplaySequence[];
};

const selectedUnitIdentityReplays = [
  {
    taskId: "L1E-DIVINE-FAVOR",
    unitId: "divine_favor",
    actions: ["doDivineFavorWeaponDamageRider"],
    sequences: [
      {
        name: "self-bonus-action-radiant-weapon-damage-rider",
        actions: ["doDivineFavorWeaponDamageRider"],
        expected: expectedProjection({
          divineFavorActiveRiderCount: 1,
          targetHp: 5,
          spellSlotSpentThisTurn: true,
          level1SlotsRemaining: 1,
          damageRiderSourceSpellId: "divine_favor",
          damageRiderDamageType: "radiant",
          damageRiderDice: 1,
          damageRiderDieSize: 4,
          lastResult: "divineFavor",
        }),
      },
    ],
  },
  {
    taskId: "L1E-DIVINE-SMITE",
    unitId: "divine_smite",
    actions: ["doDivineSmiteAfterHitDamage"],
    sequences: [
      {
        name: "after-hit-radiant-damage-uses-selected-spell-identity",
        actions: ["doDivineSmiteAfterHitDamage"],
        expected: expectedProjection({
          targetHp: 1,
          spellSlotSpentThisTurn: true,
          level1SlotsRemaining: 1,
          damageRiderSourceSpellId: "divine_smite",
          damageRiderDamageType: "radiant",
          damageRiderDice: 2,
          damageRiderDieSize: 8,
          lastResult: "divineSmite",
        }),
      },
    ],
  },
  {
    taskId: "L1E-ENSNARING-STRIKE",
    unitId: "ensnaring_strike",
    actions: ["doEnsnaringStrikeAfterHitRestraintTurnStartDamageAndEscape"],
    sequences: [
      {
        name: "after-hit-restraint-turn-start-damage-and-escape",
        actions: ["doEnsnaringStrikeAfterHitRestraintTurnStartDamageAndEscape"],
        expected: expectedProjection({
          targetHp: 5,
          spellSlotSpentThisTurn: false,
          level1SlotsRemaining: 1,
          ensnaringStrikeRestrainedBeforeEscape: true,
          targetRestrained: false,
          casterConcentrating: false,
          ensnaringStrikeSaveSourceSpellId: "ensnaring_strike",
          ensnaringStrikeSaveAbility: "str",
          turnStartDamageSourceSpellId: "ensnaring_strike",
          turnStartDamageDamageType: "piercing",
          turnStartDamageDice: 1,
          turnStartDamageDieSize: 6,
          escapeCheckAbility: "str",
          escapeCheckSkill: "athletics",
          lastResult: "ensnaringStrike",
        }),
      },
    ],
  },
  {
    taskId: "L1E-FALSE-LIFE",
    unitId: "false_life",
    actions: ["doFalseLifeTemporaryHitPoints"],
    sequences: [
      {
        name: "self-action-temporary-hit-points",
        actions: ["doFalseLifeTemporaryHitPoints"],
        expected: expectedProjection({
          casterTempHp: 11,
          spellSlotSpentThisTurn: true,
          level1SlotsRemaining: 1,
          temporaryHitPointsSourceSpellId: "false_life",
          temporaryHitPointsDice: 2,
          temporaryHitPointsDieSize: 4,
          temporaryHitPointsFlat: 4,
          lastResult: "falseLife",
        }),
      },
    ],
  },
  {
    taskId: "L1E-HEROISM",
    unitId: "heroism",
    actions: [
      "doHeroismFrightenedImmunityTurnStartTemporaryHitPoints",
      "doHeroismFrightenedImmunityTurnStartTemporaryHitPointsCleanup",
    ],
    sequences: [
      {
        name: "frightened-immunity-and-turn-start-temporary-hit-points",
        actions: ["doHeroismFrightenedImmunityTurnStartTemporaryHitPoints"],
        expected: expectedProjection({
          casterTempHp: 3,
          casterFrightened: false,
          level1SlotsRemaining: 1,
          casterConcentrating: true,
          frightenedImmunitySourceSpellId: "heroism",
          frightenedImmunityCondition: "frightened",
          turnStartTemporaryHitPointsSourceSpellId: "heroism",
          turnStartTemporaryHitPointsAmount: 3,
          lastResult: "heroism",
        }),
      },
      {
        name: "frightened-immunity-turn-start-temporary-hit-points-cleanup",
        actions: [
          "doHeroismFrightenedImmunityTurnStartTemporaryHitPointsCleanup",
        ],
        expected: expectedProjection({
          casterTempHp: 3,
          casterFrightened: true,
          level1SlotsRemaining: 1,
          casterConcentrating: false,
          frightenedImmunitySourceSpellId: "none",
          frightenedImmunityCondition: "none",
          turnStartTemporaryHitPointsSourceSpellId: "none",
          turnStartTemporaryHitPointsAmount: 0,
          lastResult: "heroism",
        }),
      },
    ],
  },
  {
    taskId: "L1E-HEX",
    unitId: "hex",
    actions: ["doHexMarkedDamageRiderAndLaterTurnTransfer"],
    sequences: [
      {
        name: "marked-necrotic-damage-and-later-turn-transfer",
        actions: ["doHexMarkedDamageRiderAndLaterTurnTransfer"],
        expected: expectedProjection({
          targetHp: 0,
          spellSlotSpentThisTurn: false,
          level1SlotsRemaining: 1,
          casterConcentrating: true,
          hexDamageHoleSourceSpellId: "hex",
          hexDamageHoleDamageType: "necrotic",
          hexDamageHoleDice: 1,
          hexDamageHoleDieSize: 6,
          hexActiveMarkSourceSpellId: "hex",
          hexActiveMarkTarget: "transferTarget",
          hexAbilityCheckAbility: "wis",
          hexMatchingTargetAbilityRollMode: "disadvantage",
          hexNonmatchingAbilityRollMode: "normal",
          hexNonmarkedActorAbilityRollMode: "normal",
          hexAfterCleanupAbilityRollMode: "normal",
          hexTransferKindOnDropTurn: "availableAfterTurn",
          hexActiveMarkTransferKind: "awaitingTargetDrop",
          hexActiveMarkRetargetTiming: "laterTurn",
          hexTransferVisibleOnDropTurn: false,
          lastResult: "hex",
        }),
      },
    ],
  },
  {
    taskId: "L1E-HUNTERS-MARK",
    unitId: "hunters_mark",
    actions: ["doHuntersMarkMarkedDamageRiderConcentrationAndSameTurnTransfer"],
    sequences: [
      {
        name: "marked-force-damage-concentration-and-same-turn-transfer",
        actions: [
          "doHuntersMarkMarkedDamageRiderConcentrationAndSameTurnTransfer",
        ],
        expected: expectedProjection({
          targetHp: 0,
          spellSlotSpentThisTurn: false,
          level1SlotsRemaining: 1,
          casterConcentrating: true,
          huntersMarkDamageHoleSourceSpellId: "hunters_mark",
          huntersMarkDamageHoleDamageType: "force",
          huntersMarkDamageHoleDice: 1,
          huntersMarkDamageHoleDieSize: 6,
          huntersMarkActiveMarkSourceSpellId: "hunters_mark",
          huntersMarkActiveMarkTarget: "transferTarget",
          huntersMarkConcentrationSourceSpellId: "hunters_mark",
          huntersMarkTransferKindOnDropTurn: "available",
          huntersMarkActiveMarkTransferKind: "awaitingTargetDrop",
          huntersMarkActiveMarkRetargetTiming: "sameTurn",
          huntersMarkTransferVisibleOnDropTurn: true,
          lastResult: "huntersMark",
        }),
      },
    ],
  },
  {
    taskId: "L1E-LONGSTRIDER",
    unitId: "longstrider",
    actions: ["doLongstriderSpeedIncrease"],
    sequences: [
      {
        name: "target-speed-increase-uses-selected-spell-identity",
        actions: ["doLongstriderSpeedIncrease"],
        expected: expectedProjection({
          longstriderTargetSpeedFeet: 40,
          longstriderSpeedEffectSourceSpellId: "longstrider",
          longstriderSpeedEffectTarget: "target",
          longstriderSpeedDeltaFeet: 10,
          spellSlotSpentThisTurn: true,
          level1SlotsRemaining: 1,
          lastResult: "longstrider",
        }),
      },
    ],
  },
  {
    taskId: "L1E-SEARING-SMITE",
    unitId: "searing_smite",
    actions: ["doSearingSmiteAfterHitTimedDamageAndSaveCleanup"],
    sequences: [
      {
        name: "after-hit-fire-damage-turn-start-damage-and-save-cleanup",
        actions: ["doSearingSmiteAfterHitTimedDamageAndSaveCleanup"],
        expected: expectedProjection({
          targetHp: 1,
          spellSlotSpentThisTurn: false,
          level1SlotsRemaining: 1,
          searingSmiteLifecycle: {
            tag: "afterHitTimedDamageAndSaveCleanup",
            immediateDamage: {
              sourceSpellId: "searing_smite",
              damageType: "fire",
              dice: 1,
              dieSize: 6,
            },
            activeBeforeSuccessfulSave: true,
            turnStartDamage: {
              sourceSpellId: "searing_smite",
              damageType: "fire",
              dice: 1,
              dieSize: 6,
            },
            turnStartSave: {
              sourceSpellId: "searing_smite",
              ability: "con",
              successEnds: "spell",
            },
            activeAfterSuccessfulSave: false,
          },
          lastResult: "searingSmite",
        }),
      },
    ],
  },
  {
    taskId: "L1E-SHILLELAGH",
    unitId: "shillelagh",
    actions: ["doShillelaghWeaponAttackOverride"],
    sequences: [
      {
        name: "held-quarterstaff-force-attack-override",
        actions: ["doShillelaghWeaponAttackOverride"],
        expected: expectedProjection({
          targetHp: 5,
          spellSlotSpentThisTurn: false,
          level1SlotsRemaining: 2,
          shillelaghWeaponAttackOverride: {
            tag: "quarterstaffForceAttack",
            sourceSpellId: shillelaghUnitId,
            weaponUnitId: shillelaghQuarterstaffUnitId,
            spellcastingAbilityModifier: 3,
            effectAttackBonus: 5,
            effectDamageDice: 1,
            effectDamageDieSize: 8,
            attackName: shillelaghQuarterstaffForceAttackName,
            attackBonus: 5,
            damageType: "force",
            damageDice: 1,
            damageDieSize: 8,
            damageModifier: 3,
          },
          lastResult: "shillelagh",
        }),
      },
    ],
  },
  {
    taskId: "L1E-TRUE-STRIKE",
    unitId: "true_strike",
    actions: ["doTrueStrikeSpellHostedWeaponAttack"],
    sequences: [
      {
        name: "material-dagger-radiant-spell-hosted-weapon-attack",
        actions: ["doTrueStrikeSpellHostedWeaponAttack"],
        expected: expectedProjection({
          targetHp: 5,
          spellSlotSpentThisTurn: false,
          level1SlotsRemaining: 2,
          trueStrikeSpellHostedWeaponAttack: {
            tag: "materialDaggerRadiantAttack",
            sourceSpellId: trueStrikeUnitId,
            componentWeaponObjectId: battleObjectId("main:weapon_dagger"),
            weaponUnitId: trueStrikeDaggerUnitId,
            attackName: trueStrikeDaggerAttackName,
            attackBonus: 5,
            damageType: "radiant",
            damageDice: 1,
            damageDieSize: 4,
            damageModifier: 3,
          },
          lastResult: "trueStrike",
        }),
      },
    ],
  },
] as const satisfies ReadonlyArray<SelectedUnitIdentityReplay>;

defineSelectedIdentityReplayWitness({
  describeLabel: "Level 1 buff mark smite selected identity replay",
  taskId: "level1-buff-mark-smite-selected-identity",
  initialProjection:
    createLevel1BuffMarkSmiteSelectedIdentityRuntime().getState(),
  expectedInitialProjection: {
    divineFavorActiveRiderCount: 0,
    targetHp: 12,
    longstriderTargetSpeedFeet: 30,
    longstriderSpeedEffectSourceSpellId: "none",
    longstriderSpeedEffectTarget: "none",
    longstriderSpeedDeltaFeet: 0,
    casterTempHp: 0,
    casterFrightened: false,
    spellSlotSpentThisTurn: false,
    level1SlotsRemaining: 2,
    damageRiderSourceSpellId: "none",
    damageRiderDamageType: "none",
    damageRiderDice: 0,
    damageRiderDieSize: 0,
    temporaryHitPointsSourceSpellId: "none",
    temporaryHitPointsDice: 0,
    temporaryHitPointsDieSize: 0,
    temporaryHitPointsFlat: 0,
    frightenedImmunitySourceSpellId: "none",
    frightenedImmunityCondition: "none",
    turnStartTemporaryHitPointsSourceSpellId: "none",
    turnStartTemporaryHitPointsAmount: 0,
    ensnaringStrikeRestrainedBeforeEscape: false,
    targetRestrained: false,
    casterConcentrating: false,
    ensnaringStrikeSaveSourceSpellId: "none",
    ensnaringStrikeSaveAbility: "none",
    turnStartDamageSourceSpellId: "none",
    turnStartDamageDamageType: "none",
    turnStartDamageDice: 0,
    turnStartDamageDieSize: 0,
    escapeCheckAbility: "none",
    escapeCheckSkill: "none",
    huntersMarkDamageHoleSourceSpellId: "none",
    huntersMarkDamageHoleDamageType: "none",
    huntersMarkDamageHoleDice: 0,
    huntersMarkDamageHoleDieSize: 0,
    huntersMarkActiveMarkSourceSpellId: "none",
    huntersMarkActiveMarkTarget: "none",
    huntersMarkConcentrationSourceSpellId: "none",
    huntersMarkTransferKindOnDropTurn: "none",
    huntersMarkActiveMarkTransferKind: "none",
    huntersMarkActiveMarkRetargetTiming: "none",
    huntersMarkTransferVisibleOnDropTurn: false,
    hexDamageHoleSourceSpellId: "none",
    hexDamageHoleDamageType: "none",
    hexDamageHoleDice: 0,
    hexDamageHoleDieSize: 0,
    hexActiveMarkSourceSpellId: "none",
    hexActiveMarkTarget: "none",
    hexAbilityCheckAbility: "none",
    hexMatchingTargetAbilityRollMode: "none",
    hexNonmatchingAbilityRollMode: "none",
    hexNonmarkedActorAbilityRollMode: "none",
    hexAfterCleanupAbilityRollMode: "none",
    hexTransferKindOnDropTurn: "none",
    hexActiveMarkTransferKind: "none",
    hexActiveMarkRetargetTiming: "none",
    hexTransferVisibleOnDropTurn: false,
    searingSmiteLifecycle: { tag: "none" },
    shillelaghWeaponAttackOverride: { tag: "none" },
    trueStrikeSpellHostedWeaponAttack: { tag: "none" },
    lastResult: "init",
  },
  units: selectedUnitIdentityReplays.map((replay) => ({
    unitId: replay.unitId,
    procedures: replay.sequences.map((sequence) => {
      const actionName = singleReplayAction(
        replay.unitId,
        sequence.name,
        sequence.actions,
      );
      return {
        actionName,
        projectionAfter: sequence.expected,
        discover: () => replayLevel1BuffMarkSmiteAction(actionName),
      };
    }),
  })),
});

function singleReplayAction(
  unitId: Level1BuffMarkSmiteSpellId,
  sequenceName: string,
  actions: readonly Level1BuffMarkSmiteSelectedIdentityAction[],
): Level1BuffMarkSmiteSelectedIdentityAction {
  if (actions.length !== 1 || actions[0] === undefined) {
    throw new Error(
      `Expected single Level 1 buff mark smite selected identity replay action for ${unitId}:${sequenceName}.`,
    );
  }
  return actions[0];
}

function replayLevel1BuffMarkSmiteAction(
  actionName: Level1BuffMarkSmiteSelectedIdentityAction,
): Level1BuffMarkSmiteSelectedIdentityProjection {
  const runtime = createLevel1BuffMarkSmiteSelectedIdentityRuntime();
  runtime[actionName]();
  return runtime.getState();
}

function expectedProjection(
  overrides: Partial<Level1BuffMarkSmiteSelectedIdentityProjection> = {},
): Level1BuffMarkSmiteSelectedIdentityProjection {
  return {
    divineFavorActiveRiderCount: 0,
    targetHp: 12,
    longstriderTargetSpeedFeet: 30,
    longstriderSpeedEffectSourceSpellId: "none",
    longstriderSpeedEffectTarget: "none",
    longstriderSpeedDeltaFeet: 0,
    casterTempHp: 0,
    casterFrightened: false,
    spellSlotSpentThisTurn: false,
    level1SlotsRemaining: 2,
    damageRiderSourceSpellId: "none",
    damageRiderDamageType: "none",
    damageRiderDice: 0,
    damageRiderDieSize: 0,
    temporaryHitPointsSourceSpellId: "none",
    temporaryHitPointsDice: 0,
    temporaryHitPointsDieSize: 0,
    temporaryHitPointsFlat: 0,
    frightenedImmunitySourceSpellId: "none",
    frightenedImmunityCondition: "none",
    turnStartTemporaryHitPointsSourceSpellId: "none",
    turnStartTemporaryHitPointsAmount: 0,
    ensnaringStrikeRestrainedBeforeEscape: false,
    targetRestrained: false,
    casterConcentrating: false,
    ensnaringStrikeSaveSourceSpellId: "none",
    ensnaringStrikeSaveAbility: "none",
    turnStartDamageSourceSpellId: "none",
    turnStartDamageDamageType: "none",
    turnStartDamageDice: 0,
    turnStartDamageDieSize: 0,
    escapeCheckAbility: "none",
    escapeCheckSkill: "none",
    huntersMarkDamageHoleSourceSpellId: "none",
    huntersMarkDamageHoleDamageType: "none",
    huntersMarkDamageHoleDice: 0,
    huntersMarkDamageHoleDieSize: 0,
    huntersMarkActiveMarkSourceSpellId: "none",
    huntersMarkActiveMarkTarget: "none",
    huntersMarkConcentrationSourceSpellId: "none",
    huntersMarkTransferKindOnDropTurn: "none",
    huntersMarkActiveMarkTransferKind: "none",
    huntersMarkActiveMarkRetargetTiming: "none",
    huntersMarkTransferVisibleOnDropTurn: false,
    hexDamageHoleSourceSpellId: "none",
    hexDamageHoleDamageType: "none",
    hexDamageHoleDice: 0,
    hexDamageHoleDieSize: 0,
    hexActiveMarkSourceSpellId: "none",
    hexActiveMarkTarget: "none",
    hexAbilityCheckAbility: "none",
    hexMatchingTargetAbilityRollMode: "none",
    hexNonmatchingAbilityRollMode: "none",
    hexNonmarkedActorAbilityRollMode: "none",
    hexAfterCleanupAbilityRollMode: "none",
    hexTransferKindOnDropTurn: "none",
    hexActiveMarkTransferKind: "none",
    hexActiveMarkRetargetTiming: "none",
    hexTransferVisibleOnDropTurn: false,
    searingSmiteLifecycle: defaultSearingSmiteLifecycleProjection(),
    shillelaghWeaponAttackOverride:
      defaultShillelaghWeaponAttackOverrideProjection(),
    trueStrikeSpellHostedWeaponAttack:
      defaultTrueStrikeSpellHostedWeaponAttackProjection(),
    lastResult: "init",
    ...overrides,
  };
}
