// The buff, mark and smite battles shared by the identity table and the route
// replays.

import { difficultyClass } from "@dnd/shared/types";

import {} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { attackDamageDispositionFill } from "./unit-profile-admission-creature-fixture.test-support.ts";

import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import type { BattleSpellSpeedModifierEffect } from "./active-effect/types.ts";
import { givesCondition } from "./active-effect/condition-ledger.ts";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { statBlockId } from "@dnd/shared/game-facts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  characterSpellInvocationRefForProcedureRefForTest,
  characterSpellProcedureRefMatchesSpellForTest,
  type MembersOf,
} from "./battle-runtime.test-support.ts";
import { Result } from "effect";
import {
  attackDamageSpellUseFill,
  resolveBattleSubject,
  withAttackHitEffectSpellUse,
} from "./battle-runtime.test-support.ts";
import { admitCharacterWeaponAttackExecutionWeapon } from "./battle-runtime.test-support.ts";
import { battleObjectId } from "./identity.ts";
import { defaultArmorClassState } from "@dnd/shared-algebras/armor-class-algebra";
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  Hp,
  abilityModifier,
  attackBonus,
  movementFeet,
  proficiencyBonus,
  resourceCount,
  type Condition,
} from "@dnd/shared/types";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { srdStatBlockCollection } from "@dnd/surface/surface/stat-block-catalog";
import { buildStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import type {
  SpellRecord,
  WeaponProficiency,
} from "@dnd/surface/surface/types";
import {
  battleId,
  battleReducerStartRouteEvent,
  characterId,
  combatantId,
  discoverBattleActs,
  discoverBattleActCandidates,
  endTurn,
  initiativeScore,
  snapshotBattle,
  startBattle,
  type AvailableBattleAct,
  type BattleAttackRollHole,
  type BattleCreatureInit,
  type CharacterBattleCombatantInit,
  type BattleDamageRollHole,
  type BattleFill,
  type BattleHole,
  type BattleProcedureExecutionRef,
  type BattleReducerRouteEvent,
  type BattleResolutionResult,
  type BattleRuntimeSession,
  type BattleSpellHealingRollHole,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import type {
  BattleActiveEffect,
  BattleSpellTurnStartDamageRollHole,
  BattleSpellTurnStartSavingThrowOutcomeHole,
} from "./battle-state-execution.ts";
import { KnockedOutConditionState } from "./battle-reducer/knocked-out-state.ts";
import {
  applyBattleHitPointDamage,
  breakBattleConcentration,
} from "./battle-reducer/damage-apply.ts";
import { attackActionOptionForSubject } from "./battle-reducer/attack-damage-apply.ts";
import { collectedAbilityCheckRollMode } from "./battle-reducer/ability-check-roll-mode-collector.ts";
import { attackActionOptionName } from "./battle-reducer/statblock-attacks.ts";
import { battleActsWithReducerRouteEvents } from "./battle-act-composition.ts";
import { characterSpellProcedureExecution } from "./character-execution-admission.ts";
import {
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  damageTypeChoiceFill,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";

export type Level1BuffMarkSmiteSelectedIdentityAction =
  | "doDivineFavorWeaponDamageRider"
  | "doDivineSmiteAfterHitDamage"
  | "doEnsnaringStrikeAfterHitRestraintTurnStartDamageAndEscape"
  | "doFalseLifeTemporaryHitPoints"
  | "doHeroismFrightenedImmunityTurnStartTemporaryHitPoints"
  | "doHeroismFrightenedImmunityTurnStartTemporaryHitPointsCleanup"
  | "doHuntersMarkMarkedDamageRiderConcentrationAndSameTurnTransfer"
  | "doHexMarkedDamageRiderAndLaterTurnTransfer"
  | "doLongstriderSpeedIncrease"
  | "doSearingSmiteAfterHitTimedDamageAndSaveCleanup"
  | "doShillelaghWeaponAttackOverride"
  | "doTrueStrikeSpellHostedWeaponAttack";

export const divineFavorUnitId = "divine_favor";

export const divineSmiteUnitId = "divine_smite";

export const ensnaringStrikeUnitId = "ensnaring_strike";

export const falseLifeUnitId = "false_life";

export const heroismUnitId = "heroism";

export const huntersMarkUnitId = "hunters_mark";

export const hexUnitId = "hex";

export const longstriderUnitId = "longstrider";

export const searingSmiteUnitId = "searing_smite";

export const shillelaghUnitId = "shillelagh";

export const trueStrikeUnitId = "true_strike";

export type Level1BuffMarkSmiteSpellId =
  | typeof divineFavorUnitId
  | typeof divineSmiteUnitId
  | typeof ensnaringStrikeUnitId
  | typeof falseLifeUnitId
  | typeof heroismUnitId
  | typeof huntersMarkUnitId
  | typeof hexUnitId
  | typeof longstriderUnitId
  | typeof searingSmiteUnitId
  | typeof shillelaghUnitId
  | typeof trueStrikeUnitId;

export type SpellWeaponDamageRiderSourceSpellId = MembersOf<
  Level1BuffMarkSmiteSpellId,
  | typeof divineFavorUnitId
  | typeof divineSmiteUnitId
  | typeof searingSmiteUnitId
>;

export const damageRiderSourceSpellIds = [
  divineFavorUnitId,
  divineSmiteUnitId,
] as const satisfies ReadonlyArray<SpellWeaponDamageRiderSourceSpellId>;

export type DamageRiderSourceSpellId =
  | (typeof damageRiderSourceSpellIds)[number]
  | "none";

export type HexSourceSpellId =
  | MembersOf<Level1BuffMarkSmiteSpellId, typeof hexUnitId>
  | "none";

export type MarkedDamageRiderSourceSpellId = MembersOf<
  Level1BuffMarkSmiteSpellId,
  typeof huntersMarkUnitId | typeof hexUnitId
>;

export type HuntersMarkSourceSpellId = typeof huntersMarkUnitId | "none";

export type EnsnaringStrikeSourceSpellId =
  | typeof ensnaringStrikeUnitId
  | "none";

export type BonusActionCastSpellId = MembersOf<
  Level1BuffMarkSmiteSpellId,
  | typeof divineFavorUnitId
  | typeof huntersMarkUnitId
  | typeof hexUnitId
  | typeof shillelaghUnitId
>;

export type ActionCastSpellId = MembersOf<
  Level1BuffMarkSmiteSpellId,
  | typeof falseLifeUnitId
  | typeof heroismUnitId
  | typeof longstriderUnitId
  | typeof trueStrikeUnitId
>;

export type TemporaryHitPointsSourceSpellId = typeof falseLifeUnitId | "none";

export type HeroismSourceSpellId = typeof heroismUnitId | "none";

export type LongstriderSourceSpellId = typeof longstriderUnitId | "none";

export type LongstriderSpeedEffectTarget = "target" | "none";

export const shillelaghQuarterstaffUnitId = "weapon_quarterstaff";

export type ShillelaghQuarterstaffUnitId = typeof shillelaghQuarterstaffUnitId;

export const shillelaghQuarterstaffForceAttackName = "Quarterstaff (force)";

export type ShillelaghForceAttackName =
  | typeof shillelaghQuarterstaffForceAttackName
  | "none";

export const trueStrikeDaggerUnitId = "weapon_dagger";

export type TrueStrikeDaggerUnitId = typeof trueStrikeDaggerUnitId;

export const trueStrikeDaggerItemId = `main:${trueStrikeDaggerUnitId}`;

export const trueStrikeDaggerObjectId = battleObjectId(trueStrikeDaggerItemId);

export type TrueStrikeDaggerObjectId = typeof trueStrikeDaggerObjectId;

export const trueStrikeDaggerAttackName = "Dagger";

export type TrueStrikeDaggerAttackName =
  | typeof trueStrikeDaggerAttackName
  | "none";

export type HeroismFrightenedImmunityEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "conditionImmunity" }
>;

export type HeroismTurnStartTemporaryHitPointsEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "turnStartTemporaryHitPoints" }
>;

export type LongstriderSpeedDeltaEffect =
  BattleSpellSpeedModifierEffect<"delta">;

export type SearingSmiteTurnStartDamageAndSaveEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "spellTurnStartDamageAndSave" }
>;

export type ShillelaghWeaponAttackOverrideEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "spellWeaponAttackOverride" }
>;

export type HexMarkedTarget = "target" | "transferTarget" | "none";

export type HexTransferKind =
  | "awaitingTargetDrop"
  | "availableAfterTurn"
  | "none";

export type HexRetargetTiming = "laterTurn" | "none";

export type HexAbilityCheckAbility = "wis" | "none";

export type HexAbilityCheckRollMode = "disadvantage" | "normal" | "none";

export type MarkedDamageRiderActiveEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "spellMarkedDamageRider" }
>;

export type HexActiveMarkEffect = MarkedDamageRiderActiveEffect;

export type HuntersMarkActiveMarkEffect = MarkedDamageRiderActiveEffect;

export type HuntersMarkMarkedTarget = "target" | "transferTarget" | "none";

export type HuntersMarkTransferKind =
  | "awaitingTargetDrop"
  | "available"
  | "none";

export type HuntersMarkRetargetTiming = "sameTurn" | "none";

export type CharacterCreatureInit = Extract<
  CharacterBattleCombatantInit["creatureInit"],
  { readonly kind: "character" }
>;

export type CharacterClassName =
  CharacterCreatureInit["classLevels"][number]["className"];

export type Level1BuffMarkSmiteSelectedIdentityProjection = {
  readonly divineFavorActiveRiderCount: number;
  readonly targetHp: number;
  readonly longstriderTargetSpeedFeet: number;
  readonly longstriderSpeedEffectSourceSpellId: LongstriderSourceSpellId;
  readonly longstriderSpeedEffectTarget: LongstriderSpeedEffectTarget;
  readonly longstriderSpeedDeltaFeet: number;
  readonly casterTempHp: number;
  readonly casterFrightened: boolean;
  readonly spellSlotSpentThisTurn: boolean;
  readonly level1SlotsRemaining: number;
  readonly damageRiderSourceSpellId: DamageRiderSourceSpellId;
  readonly damageRiderDamageType: "radiant" | "none";
  readonly damageRiderDice: number;
  readonly damageRiderDieSize: number;
  readonly temporaryHitPointsSourceSpellId: TemporaryHitPointsSourceSpellId;
  readonly temporaryHitPointsDice: number;
  readonly temporaryHitPointsDieSize: number;
  readonly temporaryHitPointsFlat: number;
  readonly frightenedImmunitySourceSpellId: HeroismSourceSpellId;
  readonly frightenedImmunityCondition: "frightened" | "none";
  readonly turnStartTemporaryHitPointsSourceSpellId: HeroismSourceSpellId;
  readonly turnStartTemporaryHitPointsAmount: number;
  readonly ensnaringStrikeRestrainedBeforeEscape: boolean;
  readonly targetRestrained: boolean;
  readonly casterConcentrating: boolean;
  readonly ensnaringStrikeSaveSourceSpellId: EnsnaringStrikeSourceSpellId;
  readonly ensnaringStrikeSaveAbility: "str" | "none";
  readonly turnStartDamageSourceSpellId: EnsnaringStrikeSourceSpellId;
  readonly turnStartDamageDamageType: "piercing" | "none";
  readonly turnStartDamageDice: number;
  readonly turnStartDamageDieSize: number;
  readonly escapeCheckAbility: "str" | "none";
  readonly escapeCheckSkill: "athletics" | "none";
  readonly huntersMarkDamageHoleSourceSpellId: HuntersMarkSourceSpellId;
  readonly huntersMarkDamageHoleDamageType: "force" | "none";
  readonly huntersMarkDamageHoleDice: number;
  readonly huntersMarkDamageHoleDieSize: number;
  readonly huntersMarkActiveMarkSourceSpellId: HuntersMarkSourceSpellId;
  readonly huntersMarkActiveMarkTarget: HuntersMarkMarkedTarget;
  readonly huntersMarkConcentrationSourceSpellId: HuntersMarkSourceSpellId;
  readonly huntersMarkTransferKindOnDropTurn: HuntersMarkTransferKind;
  readonly huntersMarkActiveMarkTransferKind: HuntersMarkTransferKind;
  readonly huntersMarkActiveMarkRetargetTiming: HuntersMarkRetargetTiming;
  readonly huntersMarkTransferVisibleOnDropTurn: boolean;
  readonly hexDamageHoleSourceSpellId: HexSourceSpellId;
  readonly hexDamageHoleDamageType: "necrotic" | "none";
  readonly hexDamageHoleDice: number;
  readonly hexDamageHoleDieSize: number;
  readonly hexActiveMarkSourceSpellId: HexSourceSpellId;
  readonly hexActiveMarkTarget: HexMarkedTarget;
  readonly hexAbilityCheckAbility: HexAbilityCheckAbility;
  readonly hexMatchingTargetAbilityRollMode: HexAbilityCheckRollMode;
  readonly hexNonmatchingAbilityRollMode: HexAbilityCheckRollMode;
  readonly hexNonmarkedActorAbilityRollMode: HexAbilityCheckRollMode;
  readonly hexAfterCleanupAbilityRollMode: HexAbilityCheckRollMode;
  readonly hexTransferKindOnDropTurn: HexTransferKind;
  readonly hexActiveMarkTransferKind: HexTransferKind;
  readonly hexActiveMarkRetargetTiming: HexRetargetTiming;
  readonly hexTransferVisibleOnDropTurn: boolean;
  readonly searingSmiteLifecycle: SearingSmiteLifecycleProjection;
  readonly shillelaghWeaponAttackOverride: ShillelaghWeaponAttackOverrideProjection;
  readonly trueStrikeSpellHostedWeaponAttack: TrueStrikeSpellHostedWeaponAttackProjection;
  readonly lastResult:
    | "init"
    | "divineFavor"
    | "divineSmite"
    | "ensnaringStrike"
    | "falseLife"
    | "heroism"
    | "huntersMark"
    | "hex"
    | "longstrider"
    | "searingSmite"
    | "shillelagh"
    | "trueStrike";
};

export type EnsnaringStrikeLifecycleProjection = Pick<
  Level1BuffMarkSmiteSelectedIdentityProjection,
  | "ensnaringStrikeRestrainedBeforeEscape"
  | "ensnaringStrikeSaveSourceSpellId"
  | "ensnaringStrikeSaveAbility"
  | "turnStartDamageSourceSpellId"
  | "turnStartDamageDamageType"
  | "turnStartDamageDice"
  | "turnStartDamageDieSize"
  | "escapeCheckAbility"
  | "escapeCheckSkill"
>;

export type FalseLifeTemporaryHitPointsProjection = Pick<
  Level1BuffMarkSmiteSelectedIdentityProjection,
  | "temporaryHitPointsSourceSpellId"
  | "temporaryHitPointsDice"
  | "temporaryHitPointsDieSize"
  | "temporaryHitPointsFlat"
>;

export type HeroismEffectsProjection = Pick<
  Level1BuffMarkSmiteSelectedIdentityProjection,
  | "frightenedImmunitySourceSpellId"
  | "frightenedImmunityCondition"
  | "turnStartTemporaryHitPointsSourceSpellId"
  | "turnStartTemporaryHitPointsAmount"
>;

export type HexDamageHoleProjection = Pick<
  Level1BuffMarkSmiteSelectedIdentityProjection,
  | "hexDamageHoleSourceSpellId"
  | "hexDamageHoleDamageType"
  | "hexDamageHoleDice"
  | "hexDamageHoleDieSize"
>;

export type HuntersMarkDamageHoleProjection = Pick<
  Level1BuffMarkSmiteSelectedIdentityProjection,
  | "huntersMarkDamageHoleSourceSpellId"
  | "huntersMarkDamageHoleDamageType"
  | "huntersMarkDamageHoleDice"
  | "huntersMarkDamageHoleDieSize"
>;

export type HuntersMarkActiveMarkProjection = Pick<
  Level1BuffMarkSmiteSelectedIdentityProjection,
  | "huntersMarkActiveMarkSourceSpellId"
  | "huntersMarkActiveMarkTarget"
  | "huntersMarkConcentrationSourceSpellId"
  | "huntersMarkActiveMarkTransferKind"
  | "huntersMarkActiveMarkRetargetTiming"
>;

export type HexActiveMarkProjection = Pick<
  Level1BuffMarkSmiteSelectedIdentityProjection,
  | "hexActiveMarkSourceSpellId"
  | "hexActiveMarkTarget"
  | "hexAbilityCheckAbility"
  | "hexMatchingTargetAbilityRollMode"
  | "hexNonmatchingAbilityRollMode"
  | "hexNonmarkedActorAbilityRollMode"
  | "hexActiveMarkTransferKind"
  | "hexActiveMarkRetargetTiming"
>;

export type SearingSmiteDamageProjection = {
  readonly sourceSpellId: typeof searingSmiteUnitId;
  readonly damageType: "fire";
  readonly dice: number;
  readonly dieSize: number;
};

export type SearingSmiteTurnStartSaveProjection = {
  readonly sourceSpellId: typeof searingSmiteUnitId;
  readonly ability: "con";
  readonly successEnds: "spell";
};

export type SearingSmiteLifecycleProjection =
  | { readonly tag: "none" }
  | {
      readonly tag: "afterHitTimedDamageAndSaveCleanup";
      readonly immediateDamage: SearingSmiteDamageProjection;
      readonly activeBeforeSuccessfulSave: true;
      readonly turnStartDamage: SearingSmiteDamageProjection;
      readonly turnStartSave: SearingSmiteTurnStartSaveProjection;
      readonly activeAfterSuccessfulSave: false;
    };

export type ShillelaghWeaponAttackOverrideProjection =
  | { readonly tag: "none" }
  | {
      readonly tag: "quarterstaffForceAttack";
      readonly sourceSpellId: typeof shillelaghUnitId;
      readonly weaponUnitId: ShillelaghQuarterstaffUnitId;
      readonly spellcastingAbilityModifier: number;
      readonly effectAttackBonus: number;
      readonly effectDamageDice: number;
      readonly effectDamageDieSize: number;
      readonly attackName: Exclude<ShillelaghForceAttackName, "none">;
      readonly attackBonus: number;
      readonly damageType: "force";
      readonly damageDice: number;
      readonly damageDieSize: number;
      readonly damageModifier: number;
    };

export type TrueStrikeSpellHostedWeaponAttackProjection =
  | { readonly tag: "none" }
  | {
      readonly tag: "materialDaggerRadiantAttack";
      readonly sourceSpellId: typeof trueStrikeUnitId;
      readonly componentWeaponObjectId: TrueStrikeDaggerObjectId;
      readonly weaponUnitId: TrueStrikeDaggerUnitId;
      readonly attackName: Exclude<TrueStrikeDaggerAttackName, "none">;
      readonly attackBonus: number;
      readonly damageType: "radiant";
      readonly damageDice: number;
      readonly damageDieSize: number;
      readonly damageModifier: number;
    };

export type PublicBonusActionSpellAct = AvailableBattleAct & {
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "bonusActionSpell" }
  >;
};

export type MechanicalBonusActionSpellAct = ReturnType<
  typeof discoverBattleActCandidates
>[number] & {
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "bonusActionSpell" }
  >;
};

export type PublicActionSpellAct = AvailableBattleAct & {
  readonly subject: Extract<BattleSubject, { readonly tag: "actionSpell" }>;
};

export type ScalarBuffTemporaryHitPointsRollHole = BattleSpellHealingRollHole;

export const casterId = combatantId("level1-buff-mark-smite-caster");

export const targetId = combatantId("level1-buff-mark-smite-target");

export const markedDamageTransferTargetId = combatantId(
  "level1-buff-mark-smite-marked-damage-transfer-target",
);

export const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});

if (unitCatalogResult.tag !== "ok") {
  throw new Error(
    "Level 1 buff mark smite selected identity Unit catalog must build.",
  );
}

export const unitLibrary = unitCatalogResult.catalog;

export const statBlockCatalogResult = buildStatBlockCatalog({
  collections: [srdStatBlockCollection],
});

if (statBlockCatalogResult.tag !== "ok") {
  throw new Error(
    "Level 1 buff mark smite selected identity Stat Block catalog must build.",
  );
}

export const statBlockLibrary = statBlockCatalogResult.catalog;

export function advanceMarkedDamageRoundToCasterTurnWithRoute(
  state: BattleState,
): {
  readonly state: BattleState;
  readonly routeEvents: readonly BattleReducerRouteEvent[];
} {
  if (currentActorId(state) !== casterId) {
    throw new Error(
      "Expected the marked damage caster's turn before advancing a round.",
    );
  }
  const turns: Extract<BattleResolutionResult, { readonly tag: "resolved" }>[] =
    [];
  let current = state;
  for (let count = 0; count < state.combatants.size; count++) {
    const actorId = currentActorId(current);
    const ended = requireResolvedResult(
      endTurn({ state: current, actorId }),
      "Expected the current marked damage combatant's turn to end.",
    );
    turns.push(ended);
    current = ended.state;
    if (currentActorId(current) === casterId) {
      return {
        state: current,
        routeEvents: markedDamageRiderRouteEvents(...turns),
      };
    }
  }
  throw new Error(
    "Expected the marked damage caster's next turn within one round.",
  );
}

export type RouteEventSource = {
  readonly routeEvents?: readonly BattleReducerRouteEvent[];
};

export function markedDamageRiderRouteEvents(
  ...sources: readonly RouteEventSource[]
): readonly BattleReducerRouteEvent[] {
  return routeEventsFrom(...sources).filter(
    (event) =>
      "subject" in event && event.subject === "markedDamageRiderEffect",
  );
}

export function routeEventsFrom(
  ...sources: readonly RouteEventSource[]
): readonly BattleReducerRouteEvent[] {
  return sources.flatMap((source) => source.routeEvents ?? []);
}

export function createLevel1BuffMarkSmiteSelectedIdentityRuntime() {
  let session = level1BuffMarkSmiteSession();
  let state = session.state;
  let route: readonly BattleReducerRouteEvent[] = [
    battleReducerStartRouteEvent(),
  ];
  let damageRider:
    | NonNullable<BattleDamageRollHole["spellWeaponDamageRiders"]>[number]
    | undefined;
  let projectedDamageRiderSourceSpellId: DamageRiderSourceSpellId = "none";
  let hexDamageHoleRider:
    | NonNullable<BattleDamageRollHole["spellTargetDamageRiders"]>[number]
    | undefined;
  let huntersMarkDamageHoleRider:
    | NonNullable<BattleDamageRollHole["spellTargetDamageRiders"]>[number]
    | undefined;
  let huntersMarkTransferKindOnDropTurn: HuntersMarkTransferKind = "none";
  let huntersMarkTransferVisibleOnDropTurn = false;
  let hexTransferKindOnDropTurn: HexTransferKind = "none";
  let hexTransferVisibleOnDropTurn = false;
  let hexAfterCleanupAbilityRollMode: HexAbilityCheckRollMode = "none";
  let ensnaringStrikeLifecycle = defaultEnsnaringStrikeLifecycleProjection();
  let falseLifeTemporaryHitPoints =
    defaultFalseLifeTemporaryHitPointsProjection();
  let heroismEffects = defaultHeroismEffectsProjection();
  let searingSmiteLifecycle = defaultSearingSmiteLifecycleProjection();
  let shillelaghWeaponAttackOverride =
    defaultShillelaghWeaponAttackOverrideProjection();
  let trueStrikeSpellHostedWeaponAttack =
    defaultTrueStrikeSpellHostedWeaponAttackProjection();
  let lastResult: Level1BuffMarkSmiteSelectedIdentityProjection["lastResult"] =
    "init";

  function resetProcedureProjections(): void {
    damageRider = undefined;
    projectedDamageRiderSourceSpellId = "none";
    hexDamageHoleRider = undefined;
    huntersMarkDamageHoleRider = undefined;
    huntersMarkTransferKindOnDropTurn = "none";
    huntersMarkTransferVisibleOnDropTurn = false;
    hexTransferKindOnDropTurn = "none";
    hexTransferVisibleOnDropTurn = false;
    hexAfterCleanupAbilityRollMode = "none";
    ensnaringStrikeLifecycle = defaultEnsnaringStrikeLifecycleProjection();
    falseLifeTemporaryHitPoints =
      defaultFalseLifeTemporaryHitPointsProjection();
    heroismEffects = defaultHeroismEffectsProjection();
    searingSmiteLifecycle = defaultSearingSmiteLifecycleProjection();
    shillelaghWeaponAttackOverride =
      defaultShillelaghWeaponAttackOverrideProjection();
    trueStrikeSpellHostedWeaponAttack =
      defaultTrueStrikeSpellHostedWeaponAttackProjection();
  }

  function reset(): void {
    session = level1BuffMarkSmiteSession();
    state = session.state;
    route = [battleReducerStartRouteEvent()];
    resetProcedureProjections();
    lastResult = "init";
  }

  function level1BuffMarkSmiteSessionAtState(
    mechanicalState: BattleState,
  ): BattleRuntimeSession {
    return battleRuntimeSessionForTest({ ...session, state: mechanicalState });
  }

  function recordRouteEvents(
    ...sources: readonly {
      readonly routeEvents?: readonly BattleReducerRouteEvent[];
    }[]
  ): void {
    route = [
      ...route,
      ...sources.flatMap((source) => source.routeEvents ?? []),
    ];
  }

  function resolveHeroismThroughCasterStartTurn(): void {
    session = level1BuffMarkSmiteSession({
      preparedSpells: [spellRecord(heroismUnitId)],
    });
    state = session.state;
    const caster = state.combatants.get(casterId);
    if (caster === undefined) {
      throw new Error("Expected Heroism caster.");
    }
    state = {
      ...state,
      combatants: new Map(state.combatants).set(casterId, {
        ...caster,
        standaloneConditions: KnockedOutConditionState(
          applyCondition(caster.standaloneConditions, "frightened"),
        ),
      }),
    };
    resetProcedureProjections();

    const act = publicActionSpellAct(
      level1BuffMarkSmiteSessionAtState(state),
      heroismUnitId,
    );
    const target = requireHole(act.initialHoles, "targetChoice");
    const cast = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        spellTargetFill(target, act.subject.procedureRef, casterId, casterId),
      ],
    });
    if (cast.tag !== "resolved") {
      throw new Error(`Expected Heroism to resolve, got ${cast.tag}.`);
    }

    const targetTurn = endTurn({
      state: cast.state,
      actorId: casterId,
    });
    if (targetTurn.tag !== "resolved") {
      throw new Error(
        `Expected Heroism caster turn to end, got ${targetTurn.tag}.`,
      );
    }
    const refreshed = endTurn({
      state: targetTurn.state,
      actorId: targetId,
    });
    recordRouteEvents(act, cast, targetTurn, refreshed);
    recordResolvedResult(refreshed, "heroism");
    heroismEffects = heroismEffectsProjection(
      level1BuffMarkSmiteSessionAtState(state),
    );
  }

  function recordResolvedResult(
    result: BattleResolutionResult,
    resultKind: Exclude<
      Level1BuffMarkSmiteSelectedIdentityProjection["lastResult"],
      "init"
    >,
  ): void {
    if (result.tag !== "resolved") {
      throw new Error(
        `Expected Level 1 buff mark smite action to resolve, got ${result.tag}.`,
      );
    }
    state = result.state;
    lastResult = resultKind;
  }

  return {
    init: reset,
    doDivineFavorWeaponDamageRider: () => {
      session = level1BuffMarkSmiteSession({
        preparedSpells: [spellRecord(divineFavorUnitId)],
      });
      state = session.state;
      resetProcedureProjections();

      const act = publicBonusActionSpellAct(session, divineFavorUnitId);
      const cast = resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [],
      });
      if (cast.tag !== "resolved") {
        throw new Error(`Expected Divine Favor to resolve, got ${cast.tag}.`);
      }
      state = cast.state;

      const attack = resolveLongswordHit({
        session: level1BuffMarkSmiteSessionAtState(state),
      });
      damageRider = attack.damageRider;
      projectedDamageRiderSourceSpellId = divineFavorUnitId;
      recordRouteEvents(act, cast, attack);
      recordResolvedResult(attack.result, "divineFavor");
    },
    doDivineSmiteAfterHitDamage: () => {
      session = level1BuffMarkSmiteSession({
        preparedSpells: [spellRecord(divineSmiteUnitId)],
      });
      state = session.state;
      resetProcedureProjections();

      const attackState = state;
      const hit = resolveLongswordHitWithAttackRoll({ state: attackState });
      const smiteFills = [
        hit.targetFill,
        hit.attackFill,
        attackDamageSpellUseFill(hit.afterAttackRoll),
      ];
      const afterSmite = resolveBattleSubject({
        state: attackState,
        subject: hit.subject,
        fills: smiteFills,
      });
      const afterSmiteDamage = requireNeedsHoles(afterSmite);
      const damage = requireDamageRollHole(afterSmiteDamage);
      damageRider = spellWeaponDamageRider(
        level1BuffMarkSmiteSessionAtState(afterSmiteDamage.state),
        damage,
        divineSmiteUnitId,
      );
      projectedDamageRiderSourceSpellId = divineSmiteUnitId;
      const resolved = resolveBattleSubject({
        state: attackState,
        subject: hit.subject,
        fills: [...smiteFills, damageRollFillWithGroups(damage, [[4], [3, 4]])],
      });
      recordRouteEvents(hit, afterSmite, resolved);
      recordResolvedResult(resolved, "divineSmite");
    },
    doEnsnaringStrikeAfterHitRestraintTurnStartDamageAndEscape: () => {
      session = level1BuffMarkSmiteSession({
        preparedSpells: [spellRecord(ensnaringStrikeUnitId)],
        sourceClassName: "ranger",
      });
      state = session.state;
      resetProcedureProjections();

      const hit = resolveLongswordHitWithAttackRoll({ state });
      const ensnaring = withAttackHitEffectSpellUse({
        state,
        subject: hit.subject,
        fills: [hit.targetFill, hit.attackFill],
      });
      const save = requireHole(
        battleResolutionHolesForTest(requireNeedsHoles(ensnaring.result)),
        "savingThrowOutcome",
      );
      const ensnaredFills = [
        ...ensnaring.fills,
        savingThrowOutcomeFill(save, [
          { targetId, succeeded: false, withoutRoll: true as const },
        ]),
      ];
      const afterEnsnaring = resolveBattleSubject({
        state,
        subject: hit.subject,
        fills: ensnaredFills,
      });
      const afterEnsnaringDamage = requireNeedsHoles(afterEnsnaring);
      const weaponDamage = requireDamageRollHole(afterEnsnaringDamage);
      const afterWeaponDamage = resolveBattleSubject({
        state,
        subject: hit.subject,
        fills: [
          ...ensnaredFills,
          damageRollFillWithGroups(weaponDamage, [[3]]),
        ],
      });
      if (afterWeaponDamage.tag !== "resolved") {
        throw new Error("Expected Ensnaring Strike host attack to resolve.");
      }
      const restrainedBeforeEscape = ensnaringStrikeRestrainsTarget(
        afterWeaponDamage.state,
      );
      if (!restrainedBeforeEscape) {
        throw new Error("Expected Ensnaring Strike to restrain the target.");
      }

      const awaitingTurnStartDamage = requireNeedsHoles(
        endTurn({
          state: afterWeaponDamage.state,
          actorId: casterId,
        }),
      );
      const turnStartDamage = requireSpellTurnStartDamageRollHole(
        awaitingTurnStartDamage,
      );
      const targetTurn = endTurn({
        state: afterWeaponDamage.state,
        actorId: casterId,
        fills: [damageRollFillWithGroups(turnStartDamage, [[4]])],
      });
      if (targetTurn.tag !== "resolved") {
        throw new Error(
          "Expected Ensnaring Strike turn-start damage to resolve.",
        );
      }

      const escapeAct = spellRestraintEscapeAct(targetTurn.state);
      const escapeCheck = requireHole(escapeAct.initialHoles, "abilityCheck");
      const escaped = resolveBattleSubject({
        state: targetTurn.state,
        subject: escapeAct.subject,
        fills: [abilityCheckFill(escapeCheck, 13)],
      });
      recordRouteEvents(
        hit,
        ensnaring.result,
        afterEnsnaring,
        afterWeaponDamage,
        awaitingTurnStartDamage,
        targetTurn,
        escapeAct,
        escaped,
      );
      recordResolvedResult(escaped, "ensnaringStrike");
      ensnaringStrikeLifecycle = {
        ensnaringStrikeRestrainedBeforeEscape: restrainedBeforeEscape,
        ensnaringStrikeSaveSourceSpellId:
          ensnaringStrikeSaveSourceSpellId(save),
        ensnaringStrikeSaveAbility: save.ability === "str" ? "str" : "none",
        turnStartDamageSourceSpellId:
          ensnaringStrikeTurnStartDamageSourceSpellId(
            level1BuffMarkSmiteSessionAtState(awaitingTurnStartDamage.state),
            turnStartDamage,
          ),
        turnStartDamageDamageType:
          turnStartDamage.spellTurnStartDamage.damage.damageType === "piercing"
            ? "piercing"
            : "none",
        turnStartDamageDice:
          turnStartDamage.spellTurnStartDamage.damage.expr.dice,
        turnStartDamageDieSize:
          turnStartDamage.spellTurnStartDamage.damage.expr.dieSize,
        escapeCheckAbility: escapeCheck.ability === "str" ? "str" : "none",
        escapeCheckSkill:
          escapeCheck.skill === "athletics" ? "athletics" : "none",
      };
    },
    doFalseLifeTemporaryHitPoints: () => {
      session = level1BuffMarkSmiteSession({
        preparedSpells: [spellRecord(falseLifeUnitId)],
        sourceClassName: "wizard",
      });
      state = session.state;
      resetProcedureProjections();

      const act = publicActionSpellAct(session, falseLifeUnitId);
      const temporaryHitPointsRoll =
        requireScalarBuffTemporaryHitPointsRollHole(
          requireHole(act.initialHoles, "rolledDice"),
        );
      falseLifeTemporaryHitPoints = falseLifeTemporaryHitPointsProjection(
        temporaryHitPointsRoll,
      );
      const resolved = resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [damageRollFillWithGroups(temporaryHitPointsRoll, [[4, 3]])],
      });
      recordRouteEvents(act, resolved);
      recordResolvedResult(resolved, "falseLife");
    },
    doHeroismFrightenedImmunityTurnStartTemporaryHitPoints: () => {
      resolveHeroismThroughCasterStartTurn();
    },
    doHeroismFrightenedImmunityTurnStartTemporaryHitPointsCleanup: () => {
      resolveHeroismThroughCasterStartTurn();
      const endConcentration = endConcentrationAct(state);
      const ended = resolveBattleSubject({
        state,
        subject: endConcentration.subject,
        fills: [],
      });
      recordRouteEvents(endConcentration, ended);
      recordResolvedResult(ended, "heroism");
      heroismEffects = heroismEffectsProjection(
        level1BuffMarkSmiteSessionAtState(state),
      );
    },
    doHuntersMarkMarkedDamageRiderConcentrationAndSameTurnTransfer: () => {
      session = level1BuffMarkSmiteSession({
        preparedSpells: [spellRecord(huntersMarkUnitId)],
        sourceClassName: "ranger",
        targetKind: "statBlock",
        includeMarkedDamageTransferTarget: true,
      });
      state = session.state;
      resetProcedureProjections();

      const castAct = publicBonusActionSpellAct(session, huntersMarkUnitId);
      const castTarget = requireHole(castAct.initialHoles, "targetChoice");
      const cast = resolveBattleSubject({
        state,
        subject: castAct.subject,
        fills: [
          spellTargetFill(
            castTarget,
            castAct.subject.procedureRef,
            casterId,
            targetId,
          ),
        ],
      });
      if (cast.tag !== "resolved") {
        throw new Error(`Expected Hunter's Mark to resolve, got ${cast.tag}.`);
      }

      state = advanceMarkedDamageRoundToCasterTurn(cast.state);
      const hit = resolveLongswordHitWithAttackRoll({ state });
      const damage = requireDamageRollHole(
        requireNeedsHoles(hit.afterAttackRoll),
      );
      huntersMarkDamageHoleRider = spellMarkedDamageRider(
        level1BuffMarkSmiteSessionAtState(state),
        damage,
        huntersMarkUnitId,
      );
      const damaged = resolveBattleSubject({
        state,
        subject: hit.subject,
        fills: [
          hit.targetFill,
          hit.attackFill,
          damageRollFillWithGroups(damage, [[4], [5]]),
        ],
      });
      if (damaged.tag !== "resolved") {
        throw new Error(
          `Expected Hunter's Mark attack to resolve, got ${damaged.tag}.`,
        );
      }

      state = damaged.state;
      const markedTarget = state.combatants.get(targetId);
      if (markedTarget === undefined) {
        throw new Error("Expected Hunter's Mark target.");
      }
      state = applyBattleHitPointDamage({
        saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
        state,
        target: markedTarget,
        damageAmount: 1,
        damageTypes: ["slashing"],
        deathFailuresAtZeroHp: 1,
        damageSourceId: casterId,
      });
      huntersMarkTransferVisibleOnDropTurn =
        markedDamageTransferActVisible(state);
      huntersMarkTransferKindOnDropTurn = huntersMarkActiveMarkTransferKind(
        huntersMarkActiveMarkEffect(state),
      );

      const transferAct = markedDamageTransferAct(state, huntersMarkUnitId);
      const transferTarget = requireHole(
        transferAct.initialHoles,
        "targetChoice",
      );
      const transferred = resolveBattleSubject({
        state,
        subject: transferAct.subject,
        fills: [
          spellTargetFill(
            transferTarget,
            transferAct.subject.procedureRef,
            casterId,
            markedDamageTransferTargetId,
          ),
        ],
      });
      recordRouteEvents(castAct, cast, hit, damaged, transferAct, transferred);
      recordResolvedResult(transferred, "huntersMark");
    },
    doHexMarkedDamageRiderAndLaterTurnTransfer: () => {
      session = level1BuffMarkSmiteSession({
        preparedSpells: [spellRecord(hexUnitId)],
        sourceClassName: "warlock",
        targetKind: "statBlock",
        includeMarkedDamageTransferTarget: true,
      });
      state = session.state;
      resetProcedureProjections();

      const castAct = publicBonusActionSpellAct(session, hexUnitId);
      const castTarget = requireHole(castAct.initialHoles, "targetChoice");
      const chosenAbility = requireHole(castAct.initialHoles, "abilityChoice");
      const cast = resolveBattleSubject({
        state,
        subject: castAct.subject,
        fills: [
          spellTargetFill(
            castTarget,
            castAct.subject.procedureRef,
            casterId,
            targetId,
          ),
          abilityChoiceFill(chosenAbility, "wis"),
        ],
      });
      if (cast.tag !== "resolved") {
        throw new Error(`Expected Hex to resolve, got ${cast.tag}.`);
      }

      state = advanceMarkedDamageRoundToCasterTurn(cast.state);
      const hit = resolveLongswordHitWithAttackRoll({ state });
      const damage = requireDamageRollHole(
        requireNeedsHoles(hit.afterAttackRoll),
      );
      hexDamageHoleRider = spellMarkedDamageRider(
        level1BuffMarkSmiteSessionAtState(state),
        damage,
        hexUnitId,
      );
      const damaged = resolveBattleSubject({
        state,
        subject: hit.subject,
        fills: [
          hit.targetFill,
          hit.attackFill,
          damageRollFillWithGroups(damage, [[4], [5]]),
        ],
      });
      if (damaged.tag !== "resolved") {
        throw new Error(`Expected Hex attack to resolve, got ${damaged.tag}.`);
      }

      state = advanceMarkedDamageRoundToCasterTurn(damaged.state);
      const cursedTarget = state.combatants.get(targetId);
      if (cursedTarget === undefined) {
        throw new Error("Expected Hex cursed target.");
      }
      state = applyBattleHitPointDamage({
        saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
        state,
        target: cursedTarget,
        damageAmount: 1,
        damageTypes: ["slashing"],
        deathFailuresAtZeroHp: 1,
        damageSourceId: casterId,
      });
      hexTransferVisibleOnDropTurn = markedDamageTransferActVisible(state);
      hexTransferKindOnDropTurn = hexActiveMarkTransferKind(
        hexActiveMarkEffect(state),
      );

      state = advanceMarkedDamageRoundToCasterTurn(state);
      const transferAct = markedDamageTransferAct(state, hexUnitId);
      const transferTarget = requireHole(
        transferAct.initialHoles,
        "targetChoice",
      );
      const transferred = resolveBattleSubject({
        state,
        subject: transferAct.subject,
        fills: [
          spellTargetFill(
            transferTarget,
            transferAct.subject.procedureRef,
            casterId,
            markedDamageTransferTargetId,
          ),
        ],
      });
      recordRouteEvents(castAct, cast, hit, damaged, transferAct, transferred);
      recordResolvedResult(transferred, "hex");
      hexAfterCleanupAbilityRollMode = hexAbilityCheckRollModeFor(
        breakBattleConcentration(state, casterId),
        markedDamageTransferTargetId,
        "wis",
      );
    },
    doLongstriderSpeedIncrease: () => {
      session = level1BuffMarkSmiteSession({
        preparedSpells: [spellRecord(longstriderUnitId)],
        sourceClassName: "ranger",
      });
      state = session.state;
      resetProcedureProjections();

      const act = publicActionSpellAct(session, longstriderUnitId);
      const target = requireHole(act.initialHoles, "targetChoice");
      const resolved = resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [
          spellTargetFill(target, act.subject.procedureRef, casterId, targetId),
        ],
      });
      recordRouteEvents(act, resolved);
      recordResolvedResult(resolved, "longstrider");
    },
    doSearingSmiteAfterHitTimedDamageAndSaveCleanup: () => {
      session = level1BuffMarkSmiteSession({
        preparedSpells: [spellRecord(searingSmiteUnitId)],
      });
      state = session.state;
      resetProcedureProjections();

      const attackState = state;
      const hit = resolveLongswordHitWithAttackRoll({ state: attackState });
      const searingSmiteFills = [
        hit.targetFill,
        hit.attackFill,
        attackDamageSpellUseFill(hit.afterAttackRoll),
      ];
      const afterSearingSmite = resolveBattleSubject({
        state: attackState,
        subject: hit.subject,
        fills: searingSmiteFills,
      });
      const afterSearingSmiteDamage = requireNeedsHoles(afterSearingSmite);
      const weaponDamage = requireDamageRollHole(afterSearingSmiteDamage);
      const immediateDamage = spellWeaponDamageRider(
        level1BuffMarkSmiteSessionAtState(afterSearingSmiteDamage.state),
        weaponDamage,
        searingSmiteUnitId,
      );
      const afterWeaponDamage = resolveBattleSubject({
        state: attackState,
        subject: hit.subject,
        fills: [
          ...searingSmiteFills,
          damageRollFillWithGroups(weaponDamage, [[4], [3]]),
        ],
      });
      if (afterWeaponDamage.tag !== "resolved") {
        throw new Error("Expected Searing Smite host attack to resolve.");
      }
      const activeBeforeSuccessfulSave =
        searingSmiteActiveEffect(afterWeaponDamage.state) !== undefined;

      const awaitingTurnStart = requireNeedsHoles(
        endTurn({
          state: afterWeaponDamage.state,
          actorId: casterId,
        }),
      );
      const turnStartDamage =
        requireSpellTurnStartDamageRollHole(awaitingTurnStart);
      const turnStartDamageFill = damageRollFillWithGroups(turnStartDamage, [
        [4],
      ]);
      const awaitingTurnStartSave = requireNeedsHoles(
        endTurn({
          state: afterWeaponDamage.state,
          actorId: casterId,
          fills: [turnStartDamageFill],
        }),
      );
      const turnStartSave = requireSpellTurnStartSavingThrowOutcomeHole(
        awaitingTurnStartSave,
      );
      const successfulSave = endTurn({
        state: afterWeaponDamage.state,
        actorId: casterId,
        fills: [
          turnStartDamageFill,
          savingThrowOutcomeFill(turnStartSave, [
            { targetId, succeeded: true, withoutRoll: true as const },
          ]),
        ],
      });
      recordRouteEvents(
        hit,
        afterSearingSmite,
        afterWeaponDamage,
        awaitingTurnStart,
        awaitingTurnStartSave,
        successfulSave,
      );
      recordResolvedResult(successfulSave, "searingSmite");
      searingSmiteLifecycle = searingSmiteLifecycleProjection({
        session,
        immediateDamage,
        activeBeforeSuccessfulSave,
        turnStartDamage,
        turnStartSave,
        stateAfterSuccessfulSave: state,
      });
    },
    doShillelaghWeaponAttackOverride: () => {
      session = level1BuffMarkSmiteSession({
        cantrips: [spellRecord(shillelaghUnitId)],
        sourceClassName: "druid",
        attack: zeroAbilityWeaponAttack(shillelaghQuarterstaffUnitId),
      });
      state = session.state;
      resetProcedureProjections();

      const act = publicBonusActionSpellAct(session, shillelaghUnitId);
      const cast = resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [],
      });
      if (cast.tag !== "resolved") {
        throw new Error(`Expected Shillelagh to resolve, got ${cast.tag}.`);
      }
      state = cast.state;

      const hit = resolveWeaponHitWithAttackRoll({
        state,
        weaponUnitId: shillelaghQuarterstaffUnitId,
      });
      const damage = requireDamageRollHole(
        requireNeedsHoles(hit.afterAttackRoll),
      );
      shillelaghWeaponAttackOverride = shillelaghWeaponAttackOverrideProjection(
        {
          session: level1BuffMarkSmiteSessionAtState(state),
          attackRoll: hit.attackRoll,
          damage,
        },
      );
      const resolved = resolveBattleSubject({
        state,
        subject: hit.subject,
        fills: [
          hit.targetFill,
          hit.attackFill,
          damageRollFillWithGroups(damage, [[4]]),
        ],
      });
      recordRouteEvents(act, cast, hit, resolved);
      recordResolvedResult(resolved, "shillelagh");
    },
    doTrueStrikeSpellHostedWeaponAttack: () => {
      session = level1BuffMarkSmiteSession({
        cantrips: [spellRecord(trueStrikeUnitId)],
        sourceClassName: "wizard",
        attack: zeroAbilityWeaponAttack(trueStrikeDaggerUnitId),
        weaponProficiencies: [{ kind: "weapon_category", category: "simple" }],
      });
      state = session.state;
      resetProcedureProjections();

      const act = publicActionSpellAct(session, trueStrikeUnitId);
      const damageType = requireHole(act.initialHoles, "damageTypeChoice");
      const damageTypeFill = damageTypeChoiceFill(damageType, "radiant");
      const awaitingTargetChoice = resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [damageTypeFill],
      });
      const target = requireResultHole(awaitingTargetChoice, "targetChoice");
      const targetFill = attackTargetFill(target, casterId, targetId);
      const awaitingAttackRoll = resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [damageTypeFill, targetFill],
      });
      const attackRoll = requireBattleAttackRollHole(
        requireResultHole(awaitingAttackRoll, "attackRoll"),
      );
      const attackFill = attackRollFill(attackRoll, {
        total: 15,
        naturalD20: 10,
      });
      const awaitingDamage = resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [damageTypeFill, targetFill, attackFill],
      });
      const damage = requireDamageRollHole(requireNeedsHoles(awaitingDamage));
      trueStrikeSpellHostedWeaponAttack =
        trueStrikeSpellHostedWeaponAttackProjection({
          session,
          state,
          act,
          attackRoll,
          damage,
        });
      const resolved = resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [
          damageTypeFill,
          targetFill,
          attackFill,
          damageRollFillWithGroups(damage, [[4]]),
        ],
      });
      recordRouteEvents(
        act,
        awaitingTargetChoice,
        awaitingAttackRoll,
        awaitingDamage,
        resolved,
      );
      recordResolvedResult(resolved, "trueStrike");
    },
    getRoute: () => route,
    getState: () =>
      projectLevel1BuffMarkSmiteSelectedIdentityState(
        level1BuffMarkSmiteSessionAtState(state),
        damageRider,
        projectedDamageRiderSourceSpellId,
        huntersMarkDamageHoleRider,
        huntersMarkTransferKindOnDropTurn,
        huntersMarkTransferVisibleOnDropTurn,
        hexDamageHoleRider,
        hexTransferKindOnDropTurn,
        hexTransferVisibleOnDropTurn,
        hexAfterCleanupAbilityRollMode,
        ensnaringStrikeLifecycle,
        falseLifeTemporaryHitPoints,
        heroismEffects,
        searingSmiteLifecycle,
        shillelaghWeaponAttackOverride,
        trueStrikeSpellHostedWeaponAttack,
        lastResult,
      ),
  };
}

export function defaultEnsnaringStrikeLifecycleProjection(): EnsnaringStrikeLifecycleProjection {
  return {
    ensnaringStrikeRestrainedBeforeEscape: false,
    ensnaringStrikeSaveSourceSpellId: "none",
    ensnaringStrikeSaveAbility: "none",
    turnStartDamageSourceSpellId: "none",
    turnStartDamageDamageType: "none",
    turnStartDamageDice: 0,
    turnStartDamageDieSize: 0,
    escapeCheckAbility: "none",
    escapeCheckSkill: "none",
  };
}

export function defaultFalseLifeTemporaryHitPointsProjection(): FalseLifeTemporaryHitPointsProjection {
  return {
    temporaryHitPointsSourceSpellId: "none",
    temporaryHitPointsDice: 0,
    temporaryHitPointsDieSize: 0,
    temporaryHitPointsFlat: 0,
  };
}

export function defaultHeroismEffectsProjection(): HeroismEffectsProjection {
  return {
    frightenedImmunitySourceSpellId: "none",
    frightenedImmunityCondition: "none",
    turnStartTemporaryHitPointsSourceSpellId: "none",
    turnStartTemporaryHitPointsAmount: 0,
  };
}

export function defaultSearingSmiteLifecycleProjection(): SearingSmiteLifecycleProjection {
  return { tag: "none" };
}

export function defaultShillelaghWeaponAttackOverrideProjection(): ShillelaghWeaponAttackOverrideProjection {
  return { tag: "none" };
}

export function defaultTrueStrikeSpellHostedWeaponAttackProjection(): TrueStrikeSpellHostedWeaponAttackProjection {
  return { tag: "none" };
}

export type Level1BuffMarkSmiteBattleInput = {
  readonly cantrips?: readonly SpellRecord[];
  readonly preparedSpells?: readonly SpellRecord[];
  readonly sourceClassName?: CharacterClassName;
  readonly weaponProficiencies?: readonly WeaponProficiency[];
  readonly attack?: NonNullable<
    Extract<
      CharacterBattleCombatantInit["creatureInit"],
      { readonly kind: "character" }
    >["attack"]
  >;
  readonly targetKind?: "character" | "statBlock";
  readonly includeMarkedDamageTransferTarget?: boolean;
};

export function level1BuffMarkSmiteSession(
  input: Level1BuffMarkSmiteBattleInput = {},
): BattleRuntimeSession {
  const sourceClassName = input.sourceClassName ?? "paladin";
  const target =
    input.targetKind === "statBlock"
      ? level1BuffMarkSmiteStatBlockCreature({
          combatantId: targetId,
          displayName: "Level 1 buff target",
          initiative: 10,
        })
      : level1BuffMarkSmiteCreature({
          combatantId: targetId,
          displayName: "Level 1 buff target",
          initiative: 10,
          className: "fighter",
        });
  const result = startBattle({
    battleId: battleId("level1-buff-mark-smite-selected-identity"),
    combatants: [
      level1BuffMarkSmiteCreature({
        combatantId: casterId,
        displayName: "Level 1 buff caster",
        initiative: 20,
        attack: input.attack ?? zeroAbilityLongswordAttack(),
        className: sourceClassName,
        ...(input.weaponProficiencies === undefined
          ? {}
          : { weaponProficiencies: input.weaponProficiencies }),
        spellcasting: {
          spellcastingSource: {
            tag: "classSpellcasting",
            className: sourceClassName,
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
          spellSlots: [{ spellLevel: 1, count: 2 }],
        },
      }),
      target,
      ...(input.includeMarkedDamageTransferTarget === true
        ? [
            level1BuffMarkSmiteStatBlockCreature({
              combatantId: markedDamageTransferTargetId,
              displayName: "Level 1 buff marked damage transfer target",
              initiative: 5,
            }),
          ]
        : []),
    ],
  });
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success;
}

export function level1BuffMarkSmiteCreature(input: {
  readonly combatantId: CombatantId;
  readonly displayName: string;
  readonly initiative: number;
  readonly className?: CharacterClassName;
  readonly weaponProficiencies?: readonly WeaponProficiency[];
  readonly attack?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["attack"];
  readonly spellcasting?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["spellcasting"];
}): BattleCreatureInit {
  const attack = input.attack ?? null;
  const className = input.className ?? "paladin";
  const weaponUnit =
    attack === null
      ? null
      : unitLibrary.requireUnit(attack.weapon.weaponUnitId);
  if (weaponUnit !== null && weaponUnit.kind !== "weapon") {
    throw new Error(
      `Expected ${attack?.weapon.weaponUnitId ?? "missing"} Unit to be a weapon.`,
    );
  }
  return {
    combatantId: input.combatantId,
    displayName: input.displayName,
    initiative: initiativeScore(input.initiative),
    creatureInit: {
      kind: "character",
      characterId: characterId(`${input.combatantId}-character`),
      characterUnitRefs:
        weaponUnit === null ? [] : [{ unit: weaponUnit, supportProfiles: [] }],
      classLevels: [{ className, level: 1 }],
      knownLanguages: ["Common"],
      d20Statistics: testCharacterD20Statistics(),
      weaponMasteries: [],
      ...(input.weaponProficiencies === undefined
        ? {}
        : { weaponProficiencies: input.weaponProficiencies }),
      armorClass:
        attack === null
          ? defaultArmorClassState()
          : { ...defaultArmorClassState(), rightHandUse: "mainWeapon" },
      size: "medium",
      speed: { walkFeet: movementFeet(30) },
      currentHp: Hp(12),
      maxHp: Hp(12),
      tempHp: Hp(0),
      ammunitionStocks: [],
      selectedLoadout:
        attack === null
          ? {}
          : {
              weapon: {
                itemId: battleObjectId(`main:${attack.weapon.weaponUnitId}`),
                unitId: attack.weapon.weaponUnitId,
                grip: "one_handed" as const,
              },
            },
      attack,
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

export function level1BuffMarkSmiteStatBlockCreature(input: {
  readonly combatantId: CombatantId;
  readonly displayName: string;
  readonly initiative: number;
}): BattleCreatureInit {
  const statBlock = assertStatBlockForTest(
    statBlockLibrary,
    statBlockId("stat_block_goblin_warrior"),
  );
  return {
    combatantId: input.combatantId,
    initiative: initiativeScore(input.initiative),
    unitCatalog: unitLibrary,
    statBlock,
    ammunitionStocks: [{ ammunition: "arrow", remaining: resourceCount(20) }],
    conditions: [],
  };
}

export function spellRecord(spellId: Level1BuffMarkSmiteSpellId): SpellRecord {
  const unit = unitLibrary.requireUnit(spellId);
  if (unit.kind !== "spell") {
    throw new Error(`Expected SRD catalog unit ${spellId} to be a Spell.`);
  }
  return unit;
}

export function publicBonusActionSpellAct(
  session: BattleRuntimeSession,
  spellId: BonusActionCastSpellId,
): PublicBonusActionSpellAct {
  const act = discoverBattleActs(session).find(
    (candidate): candidate is PublicBonusActionSpellAct =>
      candidate.subject.tag === "bonusActionSpell" &&
      characterSpellProcedureRefMatchesSpellForTest(
        session,
        candidate.subject.actorId,
        candidate.subject.procedureRef,
        spellId,
      ),
  );
  if (act === undefined) {
    throw new Error(`Expected ${spellId} Bonus Action Spell act.`);
  }
  return act;
}

export function publicActionSpellAct(
  session: BattleRuntimeSession,
  spellId: ActionCastSpellId,
): PublicActionSpellAct {
  const act = discoverBattleActs(session).find(
    (candidate): candidate is PublicActionSpellAct =>
      candidate.subject.tag === "actionSpell" &&
      characterSpellProcedureRefMatchesSpellForTest(
        session,
        candidate.subject.actorId,
        candidate.subject.procedureRef,
        spellId,
      ),
  );
  if (act === undefined) {
    throw new Error(`Expected ${spellId} Action Spell act.`);
  }
  return act;
}

export function resolveLongswordHit(input: {
  readonly session: BattleRuntimeSession;
}): {
  readonly damageRider: NonNullable<
    BattleDamageRollHole["spellWeaponDamageRiders"]
  >[number];
  readonly result: BattleResolutionResult;
  readonly routeEvents: readonly BattleReducerRouteEvent[];
} {
  const hit = resolveLongswordHitWithAttackRoll({ state: input.session.state });
  const damage = requireDamageRollHole(requireNeedsHoles(hit.afterAttackRoll));
  const damageRider = spellWeaponDamageRider(
    input.session,
    damage,
    divineFavorUnitId,
  );
  const result = resolveBattleSubject({
    state: input.session.state,
    subject: hit.subject,
    fills: [
      hit.targetFill,
      hit.attackFill,
      damageRollFillWithGroups(damage, [[4], [3]]),
    ],
  });
  return {
    damageRider,
    result,
    routeEvents: [...hit.routeEvents, ...(result.routeEvents ?? [])],
  };
}

export function resolveLongswordHitWithAttackRoll(input: {
  readonly state: BattleState;
}): ReturnType<typeof resolveWeaponHitWithAttackRoll> {
  return resolveWeaponHitWithAttackRoll({
    state: input.state,
    weaponUnitId: "weapon_longsword",
  });
}

export type Level1WeaponUnitId =
  | "weapon_longsword"
  | TrueStrikeDaggerUnitId
  | ShillelaghQuarterstaffUnitId;

export function resolveWeaponHitWithAttackRoll(input: {
  readonly state: BattleState;
  readonly weaponUnitId: Level1WeaponUnitId;
}): {
  readonly subject: Extract<BattleSubject, { readonly tag: "action" }>;
  readonly targetFill: Extract<BattleFill, { readonly kind: "targetChoice" }>;
  readonly attackFill: Extract<BattleFill, { readonly kind: "attackRoll" }>;
  readonly attackRoll: BattleAttackRollHole;
  readonly afterAttackRoll: BattleResolutionResult;
  readonly routeEvents: readonly BattleReducerRouteEvent[];
} {
  const act = weaponAttackAct(input.state, input.weaponUnitId);
  const subject = act.subject;
  const target = requireHole(act.initialHoles, "targetChoice");
  const targetFill = attackTargetFill(target, casterId, targetId);
  const awaitingAttackRoll = resolveBattleSubject({
    state: input.state,
    subject,
    fills: [targetFill],
  });
  const attack = requireBattleAttackRollHole(
    requireResultHole(awaitingAttackRoll, "attackRoll"),
  );
  const attackFill = attackRollFill(attack, {
    total: 15,
    naturalD20: 10,
  });
  const afterAttackRoll = resolveBattleSubject({
    state: input.state,
    subject,
    fills: [targetFill, attackFill],
  });
  return {
    subject,
    targetFill,
    attackFill,
    attackRoll: attack,
    afterAttackRoll,
    routeEvents: [
      ...(act.routeEvents ?? []),
      ...(awaitingAttackRoll.routeEvents ?? []),
      ...(afterAttackRoll.routeEvents ?? []),
    ],
  };
}

export function zeroAbilityLongswordAttack(): NonNullable<
  Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["attack"]
> {
  return zeroAbilityWeaponAttack("weapon_longsword");
}

export function zeroAbilityWeaponAttack(
  unitId:
    | "weapon_longsword"
    | ShillelaghQuarterstaffUnitId
    | TrueStrikeDaggerUnitId,
): NonNullable<
  Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["attack"]
> {
  const weapon = unitLibrary.requireUnit(unitId);
  if (weapon.kind !== "weapon") {
    throw new Error(`Expected ${unitId} Unit to be a weapon.`);
  }
  return {
    kind: "weapon",
    ...admitCharacterWeaponAttackExecutionWeapon(
      weapon,
      battleObjectId(`main:${weapon.id}`),
    ),
    ability: "str",
    abilityModifier: abilityModifier(0),
  };
}

export function weaponAttackAct(
  state: BattleState,
  weaponUnitId: Level1WeaponUnitId,
): ReturnType<typeof discoverBattleActCandidates>[number] & {
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "action"; readonly action: "attack" }
  >;
} {
  const act = routedActs(state).find((candidate) => {
    if (
      candidate.subject.tag !== "action" ||
      candidate.subject.action !== "attack"
    ) {
      return false;
    }
    const attack = attackActionOptionForSubject(state, candidate.subject);
    return (
      attack !== undefined && attackActionOptionName(attack) === weaponUnitId
    );
  });
  if (
    act === undefined ||
    act.subject.tag !== "action" ||
    act.subject.action !== "attack"
  ) {
    throw new Error(
      `Expected discovered ${weaponUnitId} attack for ${casterId}.`,
    );
  }
  return { ...act, subject: act.subject };
}

export function savingThrowOutcomeFill(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  outcomes: readonly {
    readonly targetId: CombatantId;
    readonly succeeded: boolean;
    readonly withoutRoll: true;
  }[],
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    value: { outcomes },
  };
}

export function abilityChoiceFill(
  hole: Extract<BattleHole, { readonly kind: "abilityChoice" }>,
  value: Exclude<HexAbilityCheckAbility, "none">,
): Extract<BattleFill, { readonly kind: "abilityChoice" }> {
  return { kind: "abilityChoice", holeId: hole.holeId, value };
}

export function abilityCheckFill(
  hole: Extract<BattleHole, { readonly kind: "abilityCheck" }>,
  total: number,
): Extract<BattleFill, { readonly kind: "abilityCheck" }> {
  return {
    kind: "abilityCheck",
    holeId: hole.holeId,
    value: { total },
  };
}

export function spellWeaponDamageRider(
  session: BattleRuntimeSession,
  hole: BattleDamageRollHole,
  spellId: SpellWeaponDamageRiderSourceSpellId,
): NonNullable<BattleDamageRollHole["spellWeaponDamageRiders"]>[number] {
  const rider = hole.spellWeaponDamageRiders?.find(
    (candidate) =>
      candidate.sourceProcedureRef !== undefined &&
      characterSpellProcedureRefMatchesSpellForTest(
        session,
        candidate.sourceCombatantId,
        candidate.sourceProcedureRef,
        spellId,
      ),
  );
  if (rider === undefined) {
    throw new Error(`Expected ${spellId} spell weapon damage rider.`);
  }
  return rider;
}

export function spellMarkedDamageRider(
  session: BattleRuntimeSession,
  hole: BattleDamageRollHole,
  spellId: MarkedDamageRiderSourceSpellId,
): NonNullable<BattleDamageRollHole["spellTargetDamageRiders"]>[number] {
  const rider = hole.spellTargetDamageRiders?.find((candidate) =>
    characterSpellProcedureRefMatchesSpellForTest(
      session,
      candidate.sourceCombatantId,
      candidate.sourceProcedureRef,
      spellId,
    ),
  );
  if (rider === undefined) {
    throw new Error(`Expected ${spellId} spell marked damage rider.`);
  }
  return rider;
}

export function requireScalarBuffTemporaryHitPointsRollHole(
  hole: Extract<BattleHole, { readonly kind: "rolledDice" }>,
): ScalarBuffTemporaryHitPointsRollHole {
  if (!isScalarBuffTemporaryHitPointsRollHole(hole)) {
    throw new Error("Expected scalar buff Temporary Hit Points roll hole.");
  }
  return hole;
}

export function isScalarBuffTemporaryHitPointsRollHole(
  hole: Extract<BattleHole, { readonly kind: "rolledDice" }>,
): hole is ScalarBuffTemporaryHitPointsRollHole {
  return !("critical" in hole) && !("spell" in hole);
}

export function requireResultHole<K extends BattleHole["kind"]>(
  result: BattleResolutionResult,
  kind: K,
): Extract<BattleHole, { readonly kind: K }> {
  return requireHole(
    battleResolutionHolesForTest(requireNeedsHoles(result)),
    kind,
  );
}

export function requireNeedsHoles(
  result: BattleResolutionResult,
): Extract<BattleResolutionResult, { readonly tag: "needsHoles" }> {
  if (result.tag !== "needsHoles") {
    throw new Error(`Expected needsHoles result, got ${result.tag}.`);
  }
  return result;
}

export function requireBattleAttackRollHole(
  hole: Extract<BattleHole, { readonly kind: "attackRoll" }>,
): BattleAttackRollHole {
  if (!("attack" in hole)) {
    throw new Error("Expected weapon attack roll hole.");
  }
  return hole;
}

export function requireDamageRollHole(
  result: Extract<BattleResolutionResult, { readonly tag: "needsHoles" }>,
): BattleDamageRollHole {
  const hole = requireHole(battleResolutionHolesForTest(result), "rolledDice");
  if (!("attack" in hole)) {
    throw new Error("Expected attack damage roll hole.");
  }
  return hole;
}

export function requireSpellTurnStartDamageRollHole(
  result: Extract<BattleResolutionResult, { readonly tag: "needsHoles" }>,
): BattleSpellTurnStartDamageRollHole {
  const hole = requireHole(battleResolutionHolesForTest(result), "rolledDice");
  if (!("spellTurnStartDamage" in hole)) {
    throw new Error("Expected spell turn-start damage roll hole.");
  }
  return hole;
}

export function requireSpellTurnStartSavingThrowOutcomeHole(
  result: Extract<BattleResolutionResult, { readonly tag: "needsHoles" }>,
): BattleSpellTurnStartSavingThrowOutcomeHole {
  const hole = requireHole(
    battleResolutionHolesForTest(result),
    "savingThrowOutcome",
  );
  if (!("spellTurnStartSave" in hole)) {
    throw new Error("Expected spell turn-start Saving Throw outcome hole.");
  }
  return hole;
}

export function requireHole<K extends BattleHole["kind"]>(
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

export function advanceMarkedDamageRoundToCasterTurn(
  state: BattleState,
): BattleState {
  return advanceMarkedDamageRoundToCasterTurnWithRoute(state).state;
}

export function requireResolvedResult(
  result: BattleResolutionResult,
  message: string,
): Extract<BattleResolutionResult, { readonly tag: "resolved" }> {
  if (result.tag !== "resolved") {
    const detail =
      result.tag === "invalid"
        ? ` ${result.reason}: ${result.message}`
        : ` holes=${battleResolutionHolesForTest(result)
            .map((hole) => `${hole.kind}:${hole.label}`)
            .join(", ")}`;
    throw new Error(`${message} Got ${result.tag}.${detail}`);
  }
  return result;
}

export function markedDamageTransferActVisible(state: BattleState): boolean {
  return routedActs(state).some((candidate) =>
    isMarkedDamageTransferAct(state, candidate),
  );
}

export function markedDamageTransferAct(
  state: BattleState,
  spellId: MarkedDamageRiderSourceSpellId,
): MechanicalBonusActionSpellAct {
  const act = routedActs(state).find((candidate) =>
    isMarkedDamageTransferAct(state, candidate),
  );
  if (act === undefined) {
    throw new Error(`Expected ${spellId} marked damage transfer act.`);
  }
  return act;
}

// Casting the spell again is a Bonus Action too.
export function isMarkedDamageTransferAct(
  state: BattleState,
  candidate: ReturnType<typeof discoverBattleActCandidates>[number],
): candidate is MechanicalBonusActionSpellAct {
  const caster = state.combatants.get(casterId);
  if (
    candidate.subject.tag !== "bonusActionSpell" ||
    caster?.origin.kind !== "character"
  ) {
    return false;
  }
  const execution = characterSpellProcedureExecution(
    caster.origin.execution,
    candidate.subject.procedureRef,
  );
  return (
    execution?.procedure === "markedDamageRider" &&
    execution.action === "transfer"
  );
}

export function routedActs(state: BattleState) {
  return battleActsWithReducerRouteEvents(
    state,
    discoverBattleActCandidates(state),
  );
}

export function spellRestraintEscapeAct(
  state: BattleState,
): AvailableBattleAct & {
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "action"; readonly action: "escapeSpellRestraint" }
  >;
} {
  const act = routedActs(state).find(
    (
      candidate,
    ): candidate is AvailableBattleAct & {
      readonly subject: Extract<
        BattleSubject,
        { readonly tag: "action"; readonly action: "escapeSpellRestraint" }
      >;
    } =>
      candidate.subject.tag === "action" &&
      candidate.subject.action === "escapeSpellRestraint" &&
      candidate.subject.actorId === targetId &&
      candidate.subject.targetId === targetId,
  );
  if (act === undefined) {
    throw new Error("Expected Ensnaring Strike spell restraint escape act.");
  }
  return act;
}

export function endConcentrationAct(state: BattleState): AvailableBattleAct & {
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "runtimeCommand"; readonly command: "endConcentration" }
  >;
} {
  const act = routedActs(state).find(
    (
      candidate,
    ): candidate is AvailableBattleAct & {
      readonly subject: Extract<
        BattleSubject,
        { readonly tag: "runtimeCommand"; readonly command: "endConcentration" }
      >;
    } =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === "endConcentration" &&
      candidate.subject.actorId === casterId,
  );
  if (act === undefined) {
    throw new Error("Expected public Heroism End Concentration act.");
  }
  return act;
}

export function ensnaringStrikeRestrainsTarget(state: BattleState): boolean {
  const target = state.combatants.get(targetId);
  return (
    target !== undefined &&
    snapshotHasCondition(
      snapshotBattle(state).combatants.find(
        (combatant) => combatant.combatantId === targetId,
      )?.conditions ?? [],
      "restrained",
    ) &&
    target.activeEffects.some(
      (effect) =>
        effect.kind === "condition" &&
        effect.sourceCombatantId === casterId &&
        givesCondition(effect, "restrained") &&
        effect.turnStartDamage?.damageType === "piercing" &&
        effect.turnStartDamage.expr.dice === 1 &&
        effect.turnStartDamage.expr.dieSize === 6,
    )
  );
}

export function ensnaringStrikeSaveSourceSpellId(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
): EnsnaringStrikeSourceSpellId {
  return "spell" in hole ? "none" : ensnaringStrikeUnitId;
}

export function ensnaringStrikeTurnStartDamageSourceSpellId(
  session: BattleRuntimeSession,
  hole: BattleSpellTurnStartDamageRollHole,
): EnsnaringStrikeSourceSpellId {
  if (hole.spellTurnStartDamage.sourceProcedureRef === undefined) return "none";
  return characterSpellProcedureRefMatchesSpellForTest(
    session,
    hole.spellTurnStartDamage.sourceCombatantId,
    hole.spellTurnStartDamage.sourceProcedureRef,
    ensnaringStrikeUnitId,
  )
    ? ensnaringStrikeUnitId
    : "none";
}

export function searingSmiteActiveEffect(
  state: BattleState,
): SearingSmiteTurnStartDamageAndSaveEffect | undefined {
  const target = state.combatants.get(targetId);
  if (target === undefined) {
    throw new Error("Expected Searing Smite target.");
  }
  return target.activeEffects.find(
    (effect): effect is SearingSmiteTurnStartDamageAndSaveEffect =>
      effect.kind === "spellTurnStartDamageAndSave" &&
      effect.sourceCombatantId === casterId,
  );
}

export function searingSmiteSource(
  session: BattleRuntimeSession,
  sourceProcedureRef: BattleProcedureExecutionRef | undefined,
): typeof searingSmiteUnitId {
  if (
    sourceProcedureRef !== undefined &&
    characterSpellProcedureRefMatchesSpellForTest(
      session,
      casterId,
      sourceProcedureRef,
      searingSmiteUnitId,
    )
  ) {
    return searingSmiteUnitId;
  }
  throw new Error(`${sourceProcedureRef} is not Searing Smite's procedure.`);
}

export function searingSmiteLifecycleProjection(input: {
  readonly session: BattleRuntimeSession;
  readonly immediateDamage: NonNullable<
    BattleDamageRollHole["spellWeaponDamageRiders"]
  >[number];
  readonly activeBeforeSuccessfulSave: boolean;
  readonly turnStartDamage: BattleSpellTurnStartDamageRollHole;
  readonly turnStartSave: BattleSpellTurnStartSavingThrowOutcomeHole;
  readonly stateAfterSuccessfulSave: BattleState;
}): SearingSmiteLifecycleProjection {
  if (!input.activeBeforeSuccessfulSave) {
    throw new Error("Expected Searing Smite timed damage to be active.");
  }
  if (searingSmiteActiveEffect(input.stateAfterSuccessfulSave) !== undefined) {
    throw new Error(
      "Expected Searing Smite successful save to remove timed damage.",
    );
  }
  return {
    tag: "afterHitTimedDamageAndSaveCleanup",
    immediateDamage: searingSmiteDamageProjectionFromRider(
      input.session,
      input.immediateDamage,
    ),
    activeBeforeSuccessfulSave: true,
    turnStartDamage: searingSmiteTurnStartDamageProjection(
      input.session,
      input.turnStartDamage,
    ),
    turnStartSave: searingSmiteTurnStartSaveProjection(
      input.session,
      input.turnStartSave,
    ),
    activeAfterSuccessfulSave: false,
  };
}

export function searingSmiteDamageProjectionFromRider(
  session: BattleRuntimeSession,
  rider: NonNullable<BattleDamageRollHole["spellWeaponDamageRiders"]>[number],
): SearingSmiteDamageProjection {
  return searingSmiteDamageProjection({
    sourceSpellId: searingSmiteSource(session, rider.sourceProcedureRef),
    damageType: rider.damage.damageType,
    dice: rider.damage.expr.dice,
    dieSize: rider.damage.expr.dieSize,
  });
}

export function searingSmiteTurnStartDamageProjection(
  session: BattleRuntimeSession,
  hole: BattleSpellTurnStartDamageRollHole,
): SearingSmiteDamageProjection {
  return searingSmiteDamageProjection({
    sourceSpellId: searingSmiteSource(
      session,
      hole.spellTurnStartDamage.sourceProcedureRef,
    ),
    damageType: hole.spellTurnStartDamage.damage.damageType,
    dice: hole.spellTurnStartDamage.damage.expr.dice,
    dieSize: hole.spellTurnStartDamage.damage.expr.dieSize,
  });
}

export function searingSmiteDamageProjection(input: {
  readonly sourceSpellId: typeof searingSmiteUnitId;
  readonly damageType: string;
  readonly dice: number;
  readonly dieSize: number;
}): SearingSmiteDamageProjection {
  if (input.damageType !== "fire") {
    throw new Error(
      `Unexpected Searing Smite damage type ${input.damageType}.`,
    );
  }
  return {
    sourceSpellId: input.sourceSpellId,
    damageType: "fire",
    dice: input.dice,
    dieSize: input.dieSize,
  };
}

export function searingSmiteTurnStartSaveProjection(
  session: BattleRuntimeSession,
  hole: BattleSpellTurnStartSavingThrowOutcomeHole,
): SearingSmiteTurnStartSaveProjection {
  const save = hole.spellTurnStartSave.save;
  if (save.ability !== "con") {
    throw new Error(`Unexpected Searing Smite save ability ${save.ability}.`);
  }
  if (!("successEnds" in save)) {
    throw new Error("Searing Smite's save must end the spell on a success.");
  }
  return {
    sourceSpellId: searingSmiteSource(
      session,
      hole.spellTurnStartSave.sourceProcedureRef,
    ),
    ability: "con",
    successEnds: "spell",
  };
}

export function shillelaghWeaponAttackOverrideProjection(input: {
  readonly session: BattleRuntimeSession;
  readonly attackRoll: BattleAttackRollHole;
  readonly damage: BattleDamageRollHole;
}): ShillelaghWeaponAttackOverrideProjection {
  const effect = shillelaghWeaponAttackOverrideEffect(input.session.state);
  if (effect === undefined) {
    throw new Error("Expected Shillelagh weapon attack override effect.");
  }
  const sourceSpellId = characterSpellInvocationRefForProcedureRefForTest(
    input.session,
    casterId,
    effect.sourceProcedureRef,
  ).spellId;
  if (sourceSpellId !== shillelaghUnitId) {
    throw new Error(`Unexpected Shillelagh source spell ${sourceSpellId}.`);
  }
  return {
    tag: "quarterstaffForceAttack",
    sourceSpellId: shillelaghUnitId,
    weaponUnitId: shillelaghEffectWeaponUnitId(input.session.state, effect),
    spellcastingAbilityModifier: Number(effect.spellcastingAbilityModifier),
    effectAttackBonus: Number(effect.attackBonus),
    effectDamageDice: effect.damage.expr.dice,
    effectDamageDieSize: effect.damage.expr.dieSize,
    ...shillelaghForceAttackProjection(input.attackRoll, input.damage),
  };
}

export function shillelaghWeaponAttackOverrideEffect(
  state: BattleState,
): ShillelaghWeaponAttackOverrideEffect | undefined {
  const caster = state.combatants.get(casterId);
  if (caster === undefined) {
    throw new Error("Expected Shillelagh caster.");
  }
  return caster.activeEffects.find(
    (effect): effect is ShillelaghWeaponAttackOverrideEffect =>
      effect.kind === "spellWeaponAttackOverride" &&
      effect.sourceCombatantId === casterId,
  );
}

export function shillelaghEffectWeaponUnitId(
  state: BattleState,
  effect: ShillelaghWeaponAttackOverrideEffect,
): ShillelaghQuarterstaffUnitId {
  const selectedWeaponUnitId = selectedLoadoutWeaponUnitIdForItem({
    state,
    itemId: effect.weaponItemId,
    sourceName: "Shillelagh",
  });
  if (selectedWeaponUnitId === shillelaghQuarterstaffUnitId) {
    return shillelaghQuarterstaffUnitId;
  }
  throw new Error(
    `Unexpected Shillelagh weapon Unit id ${selectedWeaponUnitId}.`,
  );
}

export function shillelaghForceAttackProjection(
  attackRoll: BattleAttackRollHole,
  damage: BattleDamageRollHole,
): Pick<
  Extract<
    ShillelaghWeaponAttackOverrideProjection,
    { readonly tag: "quarterstaffForceAttack" }
  >,
  | "attackName"
  | "attackBonus"
  | "damageType"
  | "damageDice"
  | "damageDieSize"
  | "damageModifier"
> {
  if (attackRoll.attack.kind !== "weapon" || damage.attack.kind !== "weapon") {
    throw new Error("Expected Shillelagh weapon attack projection.");
  }
  const weaponUnitId = attackRoll.attack.weapon.weaponUnitId;
  if (weaponUnitId !== "weapon_quarterstaff") {
    throw new Error(`Unexpected Shillelagh weapon ${weaponUnitId}.`);
  }
  if (damage.attack.weapon.weaponUnitId !== weaponUnitId) {
    throw new Error(
      `Expected Shillelagh damage weapon ${damage.attack.weapon.weaponUnitId} to match ${weaponUnitId}.`,
    );
  }
  const weaponDamage = damage.attack.weapon.damage;
  if (weaponDamage.kind !== "dice") {
    throw new Error("Expected Shillelagh dice weapon damage.");
  }
  if (weaponDamage.damageType !== "force") {
    throw new Error(
      `Unexpected Shillelagh damage type ${weaponDamage.damageType}.`,
    );
  }
  return {
    attackName: shillelaghQuarterstaffForceAttackName,
    attackBonus: Number(attackRoll.attackBonus),
    damageType: "force",
    damageDice: weaponDamage.dice,
    damageDieSize: weaponDamage.dieSize,
    damageModifier: Number(
      damage.attack.damageAbilityModifier ?? damage.attack.abilityModifier,
    ),
  };
}

export function trueStrikeSpellHostedWeaponAttackProjection(input: {
  readonly session: BattleRuntimeSession;
  readonly state: BattleState;
  readonly act: PublicActionSpellAct;
  readonly attackRoll: BattleAttackRollHole;
  readonly damage: BattleDamageRollHole;
}): TrueStrikeSpellHostedWeaponAttackProjection {
  const sourceSpellId = characterSpellInvocationRefForProcedureRefForTest(
    input.session,
    input.act.subject.actorId,
    input.act.subject.procedureRef,
  ).spellId;
  if (sourceSpellId !== trueStrikeUnitId) {
    throw new Error(`Unexpected True Strike source spell ${sourceSpellId}.`);
  }
  return {
    tag: "materialDaggerRadiantAttack",
    sourceSpellId: trueStrikeUnitId,
    componentWeaponObjectId: trueStrikeComponentWeaponObjectId(
      input.state,
      input.act,
    ),
    weaponUnitId: trueStrikeWeaponUnitId(input.state),
    ...trueStrikeRadiantAttackProjection(input.attackRoll, input.damage),
  };
}

export function trueStrikeComponentWeaponObjectId(
  state: BattleState,
  act: PublicActionSpellAct,
): TrueStrikeDaggerObjectId {
  const actor = state.combatants.get(act.subject.actorId);
  const binding =
    actor?.origin.kind === "character"
      ? actor.origin.execution.procedureBindings.find(
          (candidate) => candidate.procedureRef === act.subject.procedureRef,
        )
      : undefined;
  const componentWeaponObjectId =
    binding?.procedure.kind === "spellInvocation" &&
    binding.procedure.execution.procedure === "spellHostedWeaponAttack"
      ? binding.procedure.execution.componentWeaponObjectId
      : undefined;
  if (componentWeaponObjectId === trueStrikeDaggerObjectId) {
    return trueStrikeDaggerObjectId;
  }
  throw new Error(
    `Unexpected True Strike component weapon object ${componentWeaponObjectId}.`,
  );
}

export function trueStrikeWeaponUnitId(
  state: BattleState,
): TrueStrikeDaggerUnitId {
  const selectedWeaponUnitId = selectedLoadoutWeaponUnitIdForItem({
    state,
    itemId: trueStrikeDaggerItemId,
    sourceName: "True Strike",
  });
  if (selectedWeaponUnitId === trueStrikeDaggerUnitId) {
    return trueStrikeDaggerUnitId;
  }
  throw new Error(
    `Unexpected True Strike weapon Unit id ${selectedWeaponUnitId}.`,
  );
}

export function trueStrikeRadiantAttackProjection(
  attackRoll: BattleAttackRollHole,
  damage: BattleDamageRollHole,
): Pick<
  Extract<
    TrueStrikeSpellHostedWeaponAttackProjection,
    { readonly tag: "materialDaggerRadiantAttack" }
  >,
  | "attackName"
  | "attackBonus"
  | "damageType"
  | "damageDice"
  | "damageDieSize"
  | "damageModifier"
> {
  if (attackRoll.attack.kind !== "weapon" || damage.attack.kind !== "weapon") {
    throw new Error("Expected True Strike weapon attack projection.");
  }
  const weaponUnitId = attackRoll.attack.weapon.weaponUnitId;
  if (weaponUnitId !== "weapon_dagger") {
    throw new Error(`Unexpected True Strike weapon ${weaponUnitId}.`);
  }
  if (damage.attack.weapon.weaponUnitId !== weaponUnitId) {
    throw new Error(
      `Expected True Strike damage weapon ${damage.attack.weapon.weaponUnitId} to match ${weaponUnitId}.`,
    );
  }
  const weaponDamage = damage.attack.weapon.damage;
  if (weaponDamage.kind !== "dice") {
    throw new Error("Expected True Strike dice weapon damage.");
  }
  if (weaponDamage.damageType !== "radiant") {
    throw new Error(
      `Unexpected True Strike damage type ${weaponDamage.damageType}.`,
    );
  }
  return {
    attackName: trueStrikeDaggerAttackName,
    attackBonus: Number(attackRoll.attackBonus),
    damageType: "radiant",
    damageDice: weaponDamage.dice,
    damageDieSize: weaponDamage.dieSize,
    damageModifier: Number(
      damage.attack.damageAbilityModifier ?? damage.attack.abilityModifier,
    ),
  };
}

export function selectedLoadoutWeaponUnitIdForItem(input: {
  readonly state: BattleState;
  readonly itemId: string;
  readonly sourceName: "Shillelagh" | "True Strike";
}): string {
  const caster = input.state.combatants.get(casterId);
  if (caster?.origin.kind !== "character") {
    throw new Error(`Expected ${input.sourceName} character caster.`);
  }
  const selectedWeapon = [
    caster.origin.selectedLoadout.weapon,
    caster.origin.selectedLoadout.offHandWeapon,
  ].find((candidate) => candidate?.itemId === input.itemId);
  if (selectedWeapon === undefined) {
    throw new Error(
      `Expected ${input.sourceName} selected weapon item ${input.itemId}.`,
    );
  }
  return selectedWeapon.unitId;
}

export function projectLevel1BuffMarkSmiteSelectedIdentityState(
  session: BattleRuntimeSession,
  damageRider:
    | NonNullable<BattleDamageRollHole["spellWeaponDamageRiders"]>[number]
    | undefined,
  projectedDamageRiderSourceSpellId: DamageRiderSourceSpellId,
  huntersMarkDamageHoleRider:
    | NonNullable<BattleDamageRollHole["spellTargetDamageRiders"]>[number]
    | undefined,
  huntersMarkTransferKindOnDropTurn: HuntersMarkTransferKind,
  huntersMarkTransferVisibleOnDropTurn: boolean,
  hexDamageHoleRider:
    | NonNullable<BattleDamageRollHole["spellTargetDamageRiders"]>[number]
    | undefined,
  hexTransferKindOnDropTurn: HexTransferKind,
  hexTransferVisibleOnDropTurn: boolean,
  hexAfterCleanupAbilityRollMode: HexAbilityCheckRollMode,
  ensnaringStrikeLifecycle: EnsnaringStrikeLifecycleProjection,
  falseLifeTemporaryHitPoints: FalseLifeTemporaryHitPointsProjection,
  heroismEffects: HeroismEffectsProjection,
  searingSmiteLifecycle: SearingSmiteLifecycleProjection,
  shillelaghWeaponAttackOverride: ShillelaghWeaponAttackOverrideProjection,
  trueStrikeSpellHostedWeaponAttack: TrueStrikeSpellHostedWeaponAttackProjection,
  lastResult: Level1BuffMarkSmiteSelectedIdentityProjection["lastResult"],
): Level1BuffMarkSmiteSelectedIdentityProjection {
  const state = session.state;
  const snapshot = snapshotBattle(state);
  const target = snapshot.combatants.find(
    (combatant) => combatant.combatantId === targetId,
  );
  if (target === undefined) {
    throw new Error("Expected Level 1 buff mark smite target.");
  }
  const caster = snapshot.combatants.find(
    (combatant) => combatant.combatantId === casterId,
  );
  if (caster === undefined) {
    throw new Error("Expected Level 1 buff mark smite caster.");
  }
  return {
    targetHp: target.hp,
    longstriderTargetSpeedFeet: Number(target.movement.speedFeet),
    ...longstriderSpeedEffectProjection(session),
    casterTempHp: caster.tempHp,
    casterFrightened: snapshotHasCondition(caster.conditions, "frightened"),
    spellSlotSpentThisTurn:
      state.currentTurnResources.spellSlotUsesThisTurn.some(
        (use) => use.kind === "committed",
      ),
    level1SlotsRemaining: level1SlotsRemaining(state),
    divineFavorActiveRiderCount: divineFavorActiveRiderCount(state),
    damageRiderSourceSpellId: projectedDamageRiderSourceSpellId,
    damageRiderDamageType:
      damageRider?.damage.damageType === "radiant" ? "radiant" : "none",
    damageRiderDice: damageRider?.damage.expr.dice ?? 0,
    damageRiderDieSize: damageRider?.damage.expr.dieSize ?? 0,
    ...falseLifeTemporaryHitPoints,
    ...heroismEffects,
    targetRestrained: snapshotHasCondition(target.conditions, "restrained"),
    casterConcentrating: caster.concentrating,
    ...ensnaringStrikeLifecycle,
    ...huntersMarkDamageHoleProjection(session, huntersMarkDamageHoleRider),
    ...huntersMarkActiveMarkProjection(session),
    huntersMarkTransferKindOnDropTurn,
    huntersMarkTransferVisibleOnDropTurn,
    ...hexDamageHoleProjection(session, hexDamageHoleRider),
    ...hexActiveMarkProjection(session),
    hexTransferKindOnDropTurn,
    hexTransferVisibleOnDropTurn,
    hexAfterCleanupAbilityRollMode,
    searingSmiteLifecycle,
    shillelaghWeaponAttackOverride,
    trueStrikeSpellHostedWeaponAttack,
    lastResult,
  };
}

export function falseLifeTemporaryHitPointsProjection(
  hole: ScalarBuffTemporaryHitPointsRollHole,
): FalseLifeTemporaryHitPointsProjection {
  return {
    temporaryHitPointsSourceSpellId: temporaryHitPointsSourceSpellId(hole),
    temporaryHitPointsDice: 2,
    temporaryHitPointsDieSize: 4,
    temporaryHitPointsFlat: 4,
  };
}

export function temporaryHitPointsSourceSpellId(
  hole: ScalarBuffTemporaryHitPointsRollHole,
): TemporaryHitPointsSourceSpellId {
  if (!("spell" in hole)) {
    return falseLifeUnitId;
  }
  throw new Error(
    "Temporary Hit Points roll leaked an authored spell payload.",
  );
}

export function heroismEffectsProjection(
  session: BattleRuntimeSession,
): HeroismEffectsProjection {
  const state = session.state;
  const caster = state.combatants.get(casterId);
  if (caster === undefined) {
    throw new Error("Expected Heroism caster.");
  }
  const frightenedImmunity = caster.activeEffects.find(
    (effect): effect is HeroismFrightenedImmunityEffect =>
      effect.kind === "conditionImmunity" &&
      effect.sourceCombatantId === casterId,
  );
  const turnStartTemporaryHitPoints = caster.activeEffects.find(
    (effect): effect is HeroismTurnStartTemporaryHitPointsEffect =>
      effect.kind === "turnStartTemporaryHitPoints" &&
      effect.sourceCombatantId === casterId,
  );
  return {
    frightenedImmunitySourceSpellId: heroismSourceSpellId(
      session,
      frightenedImmunity,
    ),
    frightenedImmunityCondition:
      heroismFrightenedImmunityCondition(frightenedImmunity),
    turnStartTemporaryHitPointsSourceSpellId: heroismSourceSpellId(
      session,
      turnStartTemporaryHitPoints,
    ),
    turnStartTemporaryHitPointsAmount: turnStartTemporaryHitPoints?.amount ?? 0,
  };
}

export function heroismFrightenedImmunityCondition(
  effect:
    | {
        readonly condition: Condition;
      }
    | undefined,
): Level1BuffMarkSmiteSelectedIdentityProjection["frightenedImmunityCondition"] {
  if (effect === undefined) {
    return "none";
  }
  if (effect.condition === "frightened") {
    return "frightened";
  }
  throw new Error(`Unexpected Heroism immunity condition ${effect.condition}.`);
}

export function heroismSourceSpellId(
  session: BattleRuntimeSession,
  effect:
    | { readonly sourceProcedureRef: BattleProcedureExecutionRef }
    | undefined,
): HeroismSourceSpellId {
  if (effect === undefined) {
    return "none";
  }
  if (
    characterSpellProcedureRefMatchesSpellForTest(
      session,
      casterId,
      effect.sourceProcedureRef,
      heroismUnitId,
    )
  ) {
    return heroismUnitId;
  }
  throw new Error(
    `Unexpected Heroism source spell id ${effect.sourceProcedureRef}.`,
  );
}

export function longstriderSpeedEffectProjection(
  session: BattleRuntimeSession,
): Pick<
  Level1BuffMarkSmiteSelectedIdentityProjection,
  | "longstriderSpeedEffectSourceSpellId"
  | "longstriderSpeedEffectTarget"
  | "longstriderSpeedDeltaFeet"
> {
  const trackedEffect = longstriderSpeedEffect(session.state);
  return {
    longstriderSpeedEffectSourceSpellId: longstriderSourceSpellId(
      session,
      trackedEffect?.effect,
    ),
    longstriderSpeedEffectTarget: trackedEffect?.target ?? "none",
    longstriderSpeedDeltaFeet: Number(
      trackedEffect?.effect.change.deltaFeet ?? 0,
    ),
  };
}

export function longstriderSpeedEffect(state: BattleState):
  | {
      readonly target: Exclude<LongstriderSpeedEffectTarget, "none">;
      readonly effect: LongstriderSpeedDeltaEffect;
    }
  | undefined {
  const target = state.combatants.get(targetId);
  if (target === undefined) {
    throw new Error("Expected Longstrider target.");
  }
  const effect = target.activeEffects.find(
    (candidate): candidate is LongstriderSpeedDeltaEffect =>
      candidate.kind === "speedModifier" &&
      candidate.change.kind === "delta" &&
      candidate.overlap.kind === "sameSpell" &&
      candidate.sourceCombatantId === casterId,
  );
  return effect === undefined ? undefined : { target: "target", effect };
}

export function longstriderSourceSpellId(
  session: BattleRuntimeSession,
  effect:
    | { readonly sourceProcedureRef: BattleProcedureExecutionRef }
    | undefined,
): LongstriderSourceSpellId {
  if (effect === undefined) {
    return "none";
  }
  if (
    characterSpellProcedureRefMatchesSpellForTest(
      session,
      casterId,
      effect.sourceProcedureRef,
      longstriderUnitId,
    )
  ) {
    return longstriderUnitId;
  }
  throw new Error(
    `Unexpected Longstrider source spell id ${effect.sourceProcedureRef}.`,
  );
}

export function huntersMarkDamageHoleProjection(
  session: BattleRuntimeSession,
  rider:
    | NonNullable<BattleDamageRollHole["spellTargetDamageRiders"]>[number]
    | undefined,
): HuntersMarkDamageHoleProjection {
  return {
    huntersMarkDamageHoleSourceSpellId: huntersMarkSourceSpellId(
      session,
      rider,
    ),
    huntersMarkDamageHoleDamageType:
      rider?.damage.damageType === "force" ? "force" : "none",
    huntersMarkDamageHoleDice: rider?.damage.expr.dice ?? 0,
    huntersMarkDamageHoleDieSize: rider?.damage.expr.dieSize ?? 0,
  };
}

// Hunter's Mark and Hex leave the same kind of mark.
export function markFromSpell<
  Mark extends { readonly sourceProcedureRef: BattleProcedureExecutionRef },
>(
  session: BattleRuntimeSession,
  mark: Mark | undefined,
  spellId: MarkedDamageRiderSourceSpellId,
): Mark | undefined {
  return mark !== undefined &&
    characterSpellProcedureRefMatchesSpellForTest(
      session,
      casterId,
      mark.sourceProcedureRef,
      spellId,
    )
    ? mark
    : undefined;
}

export function huntersMarkActiveMarkProjection(
  session: BattleRuntimeSession,
): HuntersMarkActiveMarkProjection {
  const effect = markFromSpell(
    session,
    huntersMarkActiveMarkEffect(session.state),
    huntersMarkUnitId,
  );
  return {
    huntersMarkActiveMarkSourceSpellId: huntersMarkSourceSpellId(
      session,
      effect,
    ),
    huntersMarkActiveMarkTarget: huntersMarkActiveMarkTarget(effect),
    huntersMarkConcentrationSourceSpellId:
      effect === undefined
        ? "none"
        : huntersMarkConcentrationSourceSpellId(session),
    huntersMarkActiveMarkTransferKind:
      huntersMarkActiveMarkTransferKind(effect),
    huntersMarkActiveMarkRetargetTiming:
      huntersMarkActiveMarkRetargetTiming(effect),
  };
}

export function huntersMarkActiveMarkEffect(
  state: BattleState,
): HuntersMarkActiveMarkEffect | undefined {
  const caster = state.combatants.get(casterId);
  if (caster === undefined) {
    throw new Error("Expected Hunter's Mark caster.");
  }
  return caster.activeEffects.find(
    (effect): effect is HuntersMarkActiveMarkEffect =>
      effect.kind === "spellMarkedDamageRider" &&
      effect.sourceCombatantId === casterId,
  );
}

export function huntersMarkSourceSpellId(
  session: BattleRuntimeSession,
  effect:
    | { readonly sourceProcedureRef: BattleProcedureExecutionRef }
    | undefined,
): HuntersMarkSourceSpellId {
  if (effect === undefined) {
    return "none";
  }
  if (
    characterSpellProcedureRefMatchesSpellForTest(
      session,
      casterId,
      effect.sourceProcedureRef,
      huntersMarkUnitId,
    )
  ) {
    return huntersMarkUnitId;
  }
  throw new Error(
    `Unexpected Hunter's Mark source spell id ${effect.sourceProcedureRef}.`,
  );
}

export function huntersMarkActiveMarkTarget(
  effect: Pick<HuntersMarkActiveMarkEffect, "targetCombatantId"> | undefined,
): HuntersMarkMarkedTarget {
  if (effect === undefined) {
    return "none";
  }
  if (effect.targetCombatantId === targetId) {
    return "target";
  }
  if (effect.targetCombatantId === markedDamageTransferTargetId) {
    return "transferTarget";
  }
  throw new Error(
    `Unexpected Hunter's Mark target id ${effect.targetCombatantId}.`,
  );
}

export function huntersMarkConcentrationSourceSpellId(
  session: BattleRuntimeSession,
): HuntersMarkSourceSpellId {
  const state = session.state;
  const caster = state.combatants.get(casterId);
  if (caster === undefined) {
    throw new Error("Expected Hunter's Mark caster.");
  }
  if (caster.concentration === null) {
    return "none";
  }
  if (
    characterSpellProcedureRefMatchesSpellForTest(
      session,
      casterId,
      caster.concentration.sourceProcedureRef,
      huntersMarkUnitId,
    )
  ) {
    return huntersMarkUnitId;
  }
  throw new Error(
    `Unexpected Hunter's Mark Concentration source spell id ${caster.concentration.sourceProcedureRef}.`,
  );
}

export function huntersMarkActiveMarkTransferKind(
  effect: Pick<HuntersMarkActiveMarkEffect, "transfer"> | undefined,
): HuntersMarkTransferKind {
  if (effect === undefined) {
    return "none";
  }
  if (
    effect.transfer.kind === "awaitingTargetDrop" ||
    effect.transfer.kind === "available"
  ) {
    return effect.transfer.kind;
  }
  throw new Error(
    `Unexpected Hunter's Mark transfer kind ${effect.transfer.kind}.`,
  );
}

export function huntersMarkActiveMarkRetargetTiming(
  effect: Pick<HuntersMarkActiveMarkEffect, "transfer"> | undefined,
): HuntersMarkRetargetTiming {
  if (effect === undefined) {
    return "none";
  }
  if (effect.transfer.retargetTiming === "sameTurn") {
    return "sameTurn";
  }
  throw new Error(
    `Unexpected Hunter's Mark retarget timing ${effect.transfer.retargetTiming}.`,
  );
}

export function hexDamageHoleProjection(
  session: BattleRuntimeSession,
  rider:
    | NonNullable<BattleDamageRollHole["spellTargetDamageRiders"]>[number]
    | undefined,
): HexDamageHoleProjection {
  return {
    hexDamageHoleSourceSpellId: hexSourceSpellId(session, rider),
    hexDamageHoleDamageType:
      rider?.damage.damageType === "necrotic" ? "necrotic" : "none",
    hexDamageHoleDice: rider?.damage.expr.dice ?? 0,
    hexDamageHoleDieSize: rider?.damage.expr.dieSize ?? 0,
  };
}

export function hexActiveMarkProjection(
  session: BattleRuntimeSession,
): HexActiveMarkProjection {
  const state = session.state;
  const effect = markFromSpell(session, hexActiveMarkEffect(state), hexUnitId);
  if (effect === undefined) {
    return {
      hexActiveMarkSourceSpellId: "none",
      hexActiveMarkTarget: "none",
      hexAbilityCheckAbility: "none",
      hexMatchingTargetAbilityRollMode: "none",
      hexNonmatchingAbilityRollMode: "none",
      hexNonmarkedActorAbilityRollMode: "none",
      hexActiveMarkTransferKind: "none",
      hexActiveMarkRetargetTiming: "none",
    };
  }
  return {
    hexActiveMarkSourceSpellId: hexSourceSpellId(session, effect),
    hexActiveMarkTarget: hexActiveMarkTarget(effect),
    hexAbilityCheckAbility: hexAbilityCheckAbility(effect),
    hexMatchingTargetAbilityRollMode: hexAbilityCheckRollModeFor(
      state,
      effect.targetCombatantId,
      "wis",
    ),
    hexNonmatchingAbilityRollMode: hexAbilityCheckRollModeFor(
      state,
      effect.targetCombatantId,
      "str",
    ),
    hexNonmarkedActorAbilityRollMode: hexAbilityCheckRollModeFor(
      state,
      casterId,
      "wis",
    ),
    hexActiveMarkTransferKind: hexActiveMarkTransferKind(effect),
    hexActiveMarkRetargetTiming: hexActiveMarkRetargetTiming(effect),
  };
}

export function hexAbilityCheckRollModeFor(
  state: BattleState,
  actorId: CombatantId | undefined,
  ability: "str" | "wis",
): HexAbilityCheckRollMode {
  if (actorId === undefined) {
    return "none";
  }
  const mode = collectedAbilityCheckRollMode(state, actorId, ability);
  if (mode === undefined || mode === "normal") {
    return "normal";
  }
  if (mode === "disadvantage") {
    return "disadvantage";
  }
  throw new Error(`Unexpected Hex ability-check roll mode ${mode}.`);
}

export function hexActiveMarkEffect(
  state: BattleState,
): HexActiveMarkEffect | undefined {
  const caster = state.combatants.get(casterId);
  if (caster === undefined) {
    throw new Error("Expected Hex caster.");
  }
  return caster.activeEffects.find(
    (effect): effect is HexActiveMarkEffect =>
      effect.kind === "spellMarkedDamageRider" &&
      effect.sourceCombatantId === casterId,
  );
}

export function hexSourceSpellId(
  session: BattleRuntimeSession,
  effect:
    | { readonly sourceProcedureRef: BattleProcedureExecutionRef }
    | undefined,
): HexSourceSpellId {
  if (effect === undefined) {
    return "none";
  }
  if (
    characterSpellProcedureRefMatchesSpellForTest(
      session,
      casterId,
      effect.sourceProcedureRef,
      hexUnitId,
    )
  ) {
    return hexUnitId;
  }
  throw new Error(
    `Unexpected Hex source spell id ${effect.sourceProcedureRef}.`,
  );
}

export function hexActiveMarkTarget(
  effect: Pick<HexActiveMarkEffect, "targetCombatantId"> | undefined,
): HexMarkedTarget {
  if (effect === undefined) {
    return "none";
  }
  if (effect.targetCombatantId === targetId) {
    return "target";
  }
  if (effect.targetCombatantId === markedDamageTransferTargetId) {
    return "transferTarget";
  }
  throw new Error(
    `Unexpected Hex marked target id ${effect.targetCombatantId}.`,
  );
}

export function hexAbilityCheckAbility(
  effect: Pick<HexActiveMarkEffect, "abilityCheckBehavior"> | undefined,
): HexAbilityCheckAbility {
  if (effect === undefined || effect.abilityCheckBehavior.kind === "none") {
    return "none";
  }
  if (
    effect.abilityCheckBehavior.kind === "abilityDisadvantage" &&
    effect.abilityCheckBehavior.ability === "wis"
  ) {
    return "wis";
  }
  throw new Error("Unexpected Hex ability check behavior.");
}

export function hexActiveMarkTransferKind(
  effect: Pick<HexActiveMarkEffect, "transfer"> | undefined,
): HexTransferKind {
  if (effect === undefined) {
    return "none";
  }
  if (
    effect.transfer.kind === "awaitingTargetDrop" ||
    effect.transfer.kind === "availableAfterTurn"
  ) {
    return effect.transfer.kind;
  }
  throw new Error(`Unexpected Hex transfer kind ${effect.transfer.kind}.`);
}

export function hexActiveMarkRetargetTiming(
  effect: Pick<HexActiveMarkEffect, "transfer"> | undefined,
): HexRetargetTiming {
  if (effect === undefined) {
    return "none";
  }
  if (effect.transfer.retargetTiming === "laterTurn") {
    return "laterTurn";
  }
  throw new Error(
    `Unexpected Hex retarget timing ${effect.transfer.retargetTiming}.`,
  );
}

export function snapshotHasCondition(
  conditions: readonly Condition[],
  condition: Condition,
): boolean {
  return conditions.includes(condition);
}

export function divineFavorActiveRiderCount(state: BattleState): number {
  return (
    state.combatants
      .get(casterId)
      ?.activeEffects.filter(
        (effect) =>
          effect.kind === "spellWeaponDamageRider" &&
          effect.sourceCombatantId === casterId,
      ).length ?? 0
  );
}

export function level1SlotsRemaining(state: BattleState): number {
  const actor = state.combatants.get(casterId);
  if (actor?.origin.kind !== "character") {
    throw new Error("Expected character spellcaster.");
  }
  const slot = actor.origin.spellcasting?.spellSlots.find(
    (candidate) => Number(candidate.spellLevel) === 1,
  );
  return slot === undefined ? 0 : Number(slot.count) - Number(slot.expended);
}

export function observeMarkedRiderSameTurnTransferRoute(): readonly BattleReducerRouteEvent[] {
  const cast = castHuntersMarkForRoute();
  const state = advanceMarkedDamageRoundToCasterTurn(cast.state);
  const damaged = resolveMarkedDamageRiderAttack({
    state,
    damageGroups: [[8], [6]],
  });
  const transferAct = markedDamageTransferAct(damaged.state, huntersMarkUnitId);
  const transferTarget = requireHole(transferAct.initialHoles, "targetChoice");
  const transferred = resolveBattleSubject({
    state: damaged.state,
    subject: transferAct.subject,
    fills: [
      spellTargetFill(
        transferTarget,
        transferAct.subject.procedureRef,
        casterId,
        markedDamageTransferTargetId,
      ),
    ],
  });
  return markedDamageRiderRouteEvents(transferAct, transferred);
}

export function observeMarkedRiderLaterTurnTransferRoute(): readonly BattleReducerRouteEvent[] {
  const cast = castHexForRoute();
  const state = advanceMarkedDamageRoundToCasterTurn(cast.state);
  const damaged = resolveMarkedDamageRiderAttack({
    state,
    damageGroups: [[8], [6]],
  });
  const advanced = advanceMarkedDamageRoundToCasterTurnWithRoute(damaged.state);
  const transferAct = markedDamageTransferAct(advanced.state, hexUnitId);
  const transferTarget = requireHole(transferAct.initialHoles, "targetChoice");
  const transferred = resolveBattleSubject({
    state: advanced.state,
    subject: transferAct.subject,
    fills: [
      spellTargetFill(
        transferTarget,
        transferAct.subject.procedureRef,
        casterId,
        markedDamageTransferTargetId,
      ),
    ],
  });
  return [
    ...advanced.routeEvents.filter(
      (event) =>
        event.kind === "resolveBattleSubjectWithoutFill" &&
        event.owner === "battleTurnBoundary",
    ),
    ...markedDamageRiderRouteEvents(transferAct, transferred),
  ];
}

export function observeTargetedAbilityCheckRollModeProjectionRoute(): readonly BattleReducerRouteEvent[] {
  const cast = castHexForRoute();
  const state = withHiddenCasterForSearch(
    requireResolvedResult(
      endTurn({ state: cast.state, actorId: casterId }),
      "Expected caster turn to end before Hex target Search.",
    ).state,
  );
  const searchAct = searchActForActor(state, targetId);
  const target = requireHole(searchAct.initialHoles, "targetChoice");
  const targetFill = targetChoiceFill(target, casterId);
  const awaitingCheck = resolveBattleSubject({
    state,
    subject: searchAct.subject,
    fills: [targetFill],
  });
  const check = requireResultHole(awaitingCheck, "abilityCheck");
  const resolved = resolveBattleSubject({
    state,
    subject: searchAct.subject,
    fills: [targetFill, abilityCheckFill(check, 12)],
  });
  return routeEventsFrom(searchAct, awaitingCheck, resolved);
}

export function observeTargetedAbilityCheckRollModeCleanupRoute(): readonly BattleReducerRouteEvent[] {
  const cast = castHexForRoute();
  const endConcentration = endConcentrationAct(cast.state);
  const ended = resolveBattleSubject({
    state: cast.state,
    subject: endConcentration.subject,
    fills: [],
  });
  return markedDamageRiderRouteEvents(ended);
}

export function observeTurnStartTemporaryHitPointRoute(): readonly BattleReducerRouteEvent[] {
  const cast = castHeroismForRoute({ frightenedBeforeCast: false });
  const targetTurn = endTurn({
    state: cast.state,
    actorId: casterId,
  });
  const refreshed = endTurn({
    state: requireResolvedResult(
      targetTurn,
      "Expected Heroism caster turn to end before target turn.",
    ).state,
    actorId: targetId,
  });
  return conditionImmunityTemporaryHitPointRouteEvents(refreshed);
}

export function observeConditionImmunityTemporaryHitPointCleanupRoute(): readonly BattleReducerRouteEvent[] {
  const cast = castHeroismForRoute({ frightenedBeforeCast: false });
  const endConcentration = endConcentrationAct(cast.state);
  const ended = resolveBattleSubject({
    state: cast.state,
    subject: endConcentration.subject,
    fills: [],
  });
  return conditionImmunityTemporaryHitPointRouteEvents(ended);
}

export function castHuntersMarkForRoute(): {
  readonly state: BattleState;
  readonly routeEvents: readonly BattleReducerRouteEvent[];
} {
  const session = level1BuffMarkSmiteSession({
    preparedSpells: [spellRecord(huntersMarkUnitId)],
    sourceClassName: "ranger",
    targetKind: "statBlock",
    includeMarkedDamageTransferTarget: true,
  });
  const state = session.state;
  const act = publicBonusActionSpellAct(session, huntersMarkUnitId);
  const target = requireHole(act.initialHoles, "targetChoice");
  const cast = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [
      spellTargetFill(target, act.subject.procedureRef, casterId, targetId),
    ],
  });
  return {
    state: requireResolvedResult(
      cast,
      "Expected Hunter's Mark public cast route to resolve.",
    ).state,
    routeEvents: markedDamageRiderRouteEvents(act, cast),
  };
}

export function castHexForRoute(): {
  readonly state: BattleState;
  readonly routeEvents: readonly BattleReducerRouteEvent[];
} {
  const session = level1BuffMarkSmiteSession({
    preparedSpells: [spellRecord(hexUnitId)],
    sourceClassName: "warlock",
    targetKind: "statBlock",
    includeMarkedDamageTransferTarget: true,
  });
  const state = session.state;
  const act = publicBonusActionSpellAct(session, hexUnitId);
  const target = requireHole(act.initialHoles, "targetChoice");
  const targetFill = spellTargetFill(
    target,
    act.subject.procedureRef,
    casterId,
    targetId,
  );
  const awaitingAbility = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [targetFill],
  });
  const ability = requireResultHole(awaitingAbility, "abilityChoice");
  const cast = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [targetFill, abilityChoiceFill(ability, "wis")],
  });
  return {
    state: requireResolvedResult(
      cast,
      "Expected Hex public cast route to resolve.",
    ).state,
    routeEvents: markedDamageRiderRouteEvents(act, awaitingAbility, cast),
  };
}

export function castHeroismForRoute(input: {
  readonly frightenedBeforeCast: boolean;
}): {
  readonly state: BattleState;
  readonly sources: readonly RouteEventSource[];
  readonly routeEvents: readonly BattleReducerRouteEvent[];
} {
  const session = level1BuffMarkSmiteSession({
    preparedSpells: [spellRecord(heroismUnitId)],
  });
  const initial = session.state;
  const state = input.frightenedBeforeCast
    ? withFrightenedCaster(initial)
    : initial;
  const act = publicActionSpellAct(
    battleRuntimeSessionForTest({ ...session, state }),
    heroismUnitId,
  );
  const target = requireHole(act.initialHoles, "targetChoice");
  const cast = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [
      spellTargetFill(target, act.subject.procedureRef, casterId, casterId),
    ],
  });
  const sources = [act, cast] as const;
  return {
    state: requireResolvedResult(
      cast,
      "Expected Heroism public cast route to resolve.",
    ).state,
    sources,
    routeEvents: conditionImmunityTemporaryHitPointRouteEvents(...sources),
  };
}

export function resolveMarkedDamageRiderAttack(input: {
  readonly state: BattleState;
  readonly damageGroups: readonly (readonly number[])[];
}): {
  readonly state: BattleState;
  readonly routeEvents: readonly BattleReducerRouteEvent[];
} {
  const hit = resolveLongswordHitWithAttackRoll({ state: input.state });
  const damage = requireDamageRollHole(requireNeedsHoles(hit.afterAttackRoll));
  const damageFill = damageRollFillWithGroups(damage, input.damageGroups);
  const baseFills = [hit.targetFill, hit.attackFill, damageFill] as const;
  let damaged = resolveBattleSubject({
    state: input.state,
    subject: hit.subject,
    fills: baseFills,
  });
  const routeEvents = [...hit.routeEvents, ...(damaged.routeEvents ?? [])];
  if (damaged.tag === "needsHoles") {
    const disposition = battleResolutionHolesForTest(damaged).find(
      (
        hole,
      ): hole is Extract<
        BattleHole,
        { readonly kind: "attackDamageDisposition" }
      > => hole.kind === "attackDamageDisposition",
    );
    if (disposition !== undefined) {
      damaged = resolveBattleSubject({
        state: input.state,
        subject: hit.subject,
        fills: [
          ...baseFills,
          attackDamageDispositionFill(disposition, { kind: "ordinaryDamage" }),
        ],
      });
      routeEvents.push(...(damaged.routeEvents ?? []));
    }
  }
  return {
    state: requireResolvedResult(
      damaged,
      "Expected marked damage rider attack route to resolve.",
    ).state,
    routeEvents,
  };
}

function withFrightenedCaster(state: BattleState): BattleState {
  const caster = state.combatants.get(casterId);
  if (caster === undefined) {
    throw new Error("Expected Heroism caster.");
  }
  return {
    ...state,
    combatants: new Map(state.combatants).set(casterId, {
      ...caster,
      standaloneConditions: KnockedOutConditionState(
        applyCondition(caster.standaloneConditions, "frightened"),
      ),
    }),
  };
}

function withHiddenCasterForSearch(state: BattleState): BattleState {
  const caster = state.combatants.get(casterId);
  if (caster === undefined) {
    throw new Error("Expected hidden Search target caster.");
  }
  return {
    ...state,
    combatants: new Map(state.combatants).set(casterId, {
      ...caster,
      hidden: { discoveryDc: difficultyClass(15) },
    }),
  };
}

function searchActForActor(state: BattleState, actorId: CombatantId) {
  const act = routedActs(state).find(
    (candidate) =>
      candidate.subject.tag === "action" &&
      candidate.subject.action === "search" &&
      candidate.subject.actorId === actorId,
  );
  if (act === undefined) {
    throw new Error("Expected public Search act for Hex ability-check route.");
  }
  return act;
}

function targetChoiceFill(
  hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
  value: CombatantId,
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  return {
    kind: "targetChoice",
    holeId: hole.holeId,
    value,
  };
}

export function conditionImmunityTemporaryHitPointRouteEvents(
  ...sources: readonly RouteEventSource[]
): readonly BattleReducerRouteEvent[] {
  return routeEventsFrom(...sources).filter(
    (event) =>
      "subject" in event &&
      event.subject === "conditionImmunityTemporaryHitPointEffect",
  );
}
