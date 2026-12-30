import { frightenedRollHasDisadvantage } from "./frightened-source-sight.ts";
import { ATTACK_ROLL_HOLE_ID } from "./battle-runtime-protocol.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-holy-aura-emanation-aura
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.EMANATION_AURA_MEMBER_GRANTS
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.EMANATION_AURA_ROLL_ADVANTAGE
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.ROLL_MODE_COLLECTOR
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.ATTACK_ADVANTAGE
// KERNEL-COVERAGE: runtime-owner BATTLE.PERCEPTION.OBSERVER_SIGHT
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.PRONE_TARGET_ROLL_MODE BATTLE.ATTACK.PRONE_ATTACKER_ROLL_MODE BATTLE.ATTACK.CONDITION_ROLL_MODE BATTLE.ATTACK.RANGED_CLOSE_COMBAT_ROLL_MODE
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.grappler
import { attachmentGivesAttackRollAdvantage } from "./attachments.ts";
import {
  combatantConditions,
  type CombatantConditionsBattle,
} from "./combatant-conditions.ts";
import { Match } from "effect";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import type { AttackRollMode } from "@dnd/shared-algebras/runtime-hole-algebra";
import type { MovementFeet } from "@dnd/shared/types";
import { creatureTypeProtectionGrantsAttackDisadvantage } from "../active-effect/creature-type-protection.ts";
import {
  attackExecutionAbility,
  type CharacterUnarmedStrikeActionOption,
  type CharacterWeaponAttackActionOption,
  type SupportedAttackActionOption,
} from "../battle-action-options.ts";
import type {
  BattleCreatureState,
  BattleState,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import {
  D20TestRollModeSourcesMonoid,
  attackerConditionAttackRollModeSources,
  mechanicalD20TestRollMode,
  proneAttackRollModeSources,
  targetConditionAttackRollModeSources,
  type D20TestRollModeSources,
} from "../d20-test-circumstance.ts";
import type { BattleObjectId, CombatantId } from "../identity.ts";
import type {
  OngoingFeatureDamageModifier,
  OngoingFeatureRollModifier,
} from "../unit-feature-execution-constants.ts";
import { attackRollDefenseGrantsDisadvantage } from "./attack-roll-defense.ts";
import {
  attackTargetDistanceFeet,
  attackTargetRangeBand,
  spellAttackTargetDistanceFeet,
  type RuntimeSpellProcedure,
} from "./attack-spatial.ts";
import {
  combatantHasSeeInvisibleAndEtherealEffect,
  combatantInvisibleBenefitDenied,
  targetIsGrappledBy,
} from "./creature-state-leaves.ts";
import {
  activeOngoingFeatureOccurrencesForCombatant,
  isCharacterBattleCreatureState,
  ongoingFeatureProfileForSourceKey,
} from "./creature-state-queries.ts";
import { hasDodgeBenefit } from "./dodge-benefit.ts";
import { creatureTypeWardedAreaProtectsTarget } from "./creature-type-warded-area.ts";
import {
  emanationAuraGrantsD20RollAdvantage,
  emanationAuraImposesAttackRollDisadvantage,
} from "./emanation-aura-membership.ts";
import { combatantIsInLight } from "./light-exposure.ts";
import { battleCreatureType } from "./domain-helpers.ts";
import {
  combatantD20AbilityScore,
  combatantStatBlockStateAttackRollModes,
} from "./druid-wild-shape.ts";
import {
  combatantIsBloodied,
  combatantIsMissingHitPoints,
} from "./hit-point-maximum.ts";
import { combatantHasGrapplerSupportProfile } from "./grappler-support-profile.ts";
import { ongoingSpellEffectSuppressedByMagicSuppressionEmanation } from "./magic-suppression-ongoing-effect.ts";
import {
  gatherObserverFacts,
  gatherObserverSightFacts,
  resolveObserverSight,
  resolveObserverSightBy,
  type BattleObserverSense,
  type ObserverSightFacts,
  type ObserverSightLineFacts,
  type ObserverSightSpatialFacts,
} from "./observer-sight.ts";
import {
  rangedAttackCloseCombatDisadvantage,
  type RangedAttackEnemyProximityEvidence,
  type SpatialQualificationIssue,
} from "./ranged-attack-close-combat.ts";
import { attackerIsCursedAgainst } from "./spell-curse.ts";
import { spellInvocationIsSpellcasting } from "./spell-turn-resources.ts";
import { statBlockAttackAdvantageApplies } from "./stat-block-attack-advantage.ts";
import {
  attackTargetConstraint,
  targetHasAdjacentNonIncapacitatedAlly,
} from "./statblock-attacks.ts";
import {
  incapacitatedOrDead,
  unconsciousByCondition,
} from "../zero-hp-lifecycle.ts";

/**
 * Every source that can give an attack roll Advantage or Disadvantage. Each is
 * named for what it is, and each says for itself which attack rolls it reaches
 * (see `ATTACK_ROLL_MODE_SOURCE_CONTRIBUTIONS`), so no route can leave one out.
 */
const ATTACK_ROLL_MODE_SOURCES = [
  "attackerCondition",
  "frightenedSource",
  "grappledAttacker",
  "attackerCannotSeeTarget",
  "targetCannotSeeAttacker",
  "hiddenAttacker",
  "hiddenTarget",
  "dodgingTarget",
  "targetCondition",
  "proneTarget",
  "unconsciousTarget",
  "grapplerAgainstGrappledTarget",
  "helpedAttack",
  "statBlockTrait",
  "statBlockAttack",
  "attachedToTarget",
  "activeEffect",
  "ongoingFeature",
  "attackRollDefense",
  "heavyWeapon",
  "longRange",
  "rangedCloseCombat",
  "outlinedObject",
  "emanationAura",
  "creatureTypeWardedArea",
] as const;
export type AttackRollModeSource = (typeof ATTACK_ROLL_MODE_SOURCES)[number];

/** One source's Advantage or Disadvantage on one attack roll. */
export type AttackRollModeContribution = {
  readonly source: AttackRollModeSource;
  readonly mode: Exclude<AttackRollMode, "normal">;
};

/** What the attack roll is made against. */
export type AttackRollModeTarget =
  | { readonly kind: "creature"; readonly creature: BattleCreatureState }
  | {
      readonly kind: "object";
      readonly objectId: BattleObjectId;
      /**
       * The table's answer to whether the attacker can see the object. Every
       * attack roll against an object asks for it. A yes doesn't give a Blinded
       * attacker its sight back: the battle owns the attacker's conditions.
       */
      readonly attackerCanSeeObject: boolean;
    };

/** How the attack roll is made. */
export type AttackRollModeMeans =
  | {
      readonly kind: "attack";
      readonly attack: SupportedAttackActionOption;
      readonly opportunityAttack: boolean;
    }
  | { readonly kind: "spell"; readonly invocation: RuntimeSpellProcedure };

/**
 * The SRD "Ranged Attacks" circumstances of one attack roll, already resolved
 * from admitted evidence: long range, and an enemy close enough to impose
 * Disadvantage ("Ranged Attacks in Close Combat"). A melee attack has neither.
 */
export type RangedAttackRollCircumstances = {
  readonly longRange: boolean;
  readonly closeCombat: boolean;
};

const NOT_RANGED: RangedAttackRollCircumstances = {
  longRange: false,
  closeCombat: false,
};

/** What the attacker's sight of its target turns on, beyond the battle state. */
export type AttackerSight = {
  readonly senses: readonly BattleObserverSense[];
  /** Where the target is, when the table's facts say. */
  readonly place?: Pick<ObserverSightSpatialFacts, "distanceFeet" | "cover">;
  /** The line to a creature target. Without it, an open line in good light. */
  readonly line?: ObserverSightLineFacts;
};

const UNOBSTRUCTED_VIEW: ObserverSightLineFacts = {
  hasSightLine: true,
  illumination: "brightLight",
};

/** Everything the collector reads about one attack roll. */
export type AttackRollModeContext = {
  readonly frightenedRollHoleId?: import("../battle-state-execution.ts").BattleFrightenedSourceSightWitness["rollHoleId"];
  readonly attackerId: CombatantId;
  readonly target: AttackRollModeTarget;
  readonly means: AttackRollModeMeans;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
  readonly ranged: RangedAttackRollCircumstances;
  /** Without it, the attacker's conditions and effects alone decide. */
  readonly attackerSight?: AttackerSight;
  readonly targetSeesWithBlindsight?: true;
  /** The target's Truesight reaches the attacker, so its Invisibility fails. */
  readonly targetSeesInvisibleWithTruesight?: true;
};

type CollectorFacts = AttackRollModeContext & {
  readonly state: BattleState;
  readonly attacker: BattleCreatureState | undefined;
  /** The weapon, Unarmed Strike or Stat Block attack, if the means is one. */
  readonly attack: SupportedAttackActionOption | undefined;
};

type SourceContributions = (facts: CollectorFacts) => D20TestRollModeSources;

const NO_SOURCES = D20TestRollModeSourcesMonoid.initialValue;

function advantageIf(condition: boolean): D20TestRollModeSources {
  return { advantage: condition, disadvantage: false };
}

function disadvantageIf(condition: boolean): D20TestRollModeSources {
  return { advantage: false, disadvantage: condition };
}

function forCreatureTarget(
  facts: CollectorFacts,
  sources: (target: BattleCreatureState) => D20TestRollModeSources,
): D20TestRollModeSources {
  return facts.target.kind === "creature"
    ? sources(facts.target.creature)
    : NO_SOURCES;
}

/**
 * Each source's rule. A source that only a creature target can supply (sight
 * facts, Help, Dodge, the target's own conditions) supplies nothing against
 * an object.
 */
const ATTACK_ROLL_MODE_SOURCE_CONTRIBUTIONS = {
  frightenedSource: (facts) =>
    disadvantageIf(
      frightenedRollHasDisadvantage(
        facts.state,
        facts.attackerId,
        facts.frightenedRollHoleId ?? ATTACK_ROLL_HOLE_ID,
      ),
    ),
  attackerCondition: (facts) =>
    attackerConditionAttackRollModeSources(
      facts.attacker === undefined
        ? undefined
        : combatantConditions(facts.state, facts.attacker),
    ),
  grappledAttacker: (facts) => disadvantageIf(attackerGrappledByOther(facts)),
  attackerCannotSeeTarget: (facts) =>
    disadvantageIf(attackerCannotSeeTarget(facts)),
  targetCannotSeeAttacker: (facts) =>
    forCreatureTarget(facts, (target) =>
      advantageIf(
        facts.targetSeesWithBlindsight !== true &&
          tableDeniesTargetSight(
            facts.targetSpatialFacts,
            facts.attackerId,
            target.combatantId,
          ),
      ),
    ),
  // SRD Invisible: "your attack rolls have Advantage", unless the target can
  // see you. An object never sees the attacker.
  hiddenAttacker: (facts) =>
    advantageIf(
      facts.targetSeesWithBlindsight !== true &&
        combatantHasHiddenOrInvisibleAttackRollBenefit(
          facts.state,
          facts.attacker,
          facts.target.kind === "creature" ? facts.target.creature : undefined,
          facts.targetSeesInvisibleWithTruesight === true,
        ),
    ),
  hiddenTarget: (facts) =>
    forCreatureTarget(facts, (target) =>
      disadvantageIf(
        combatantHasHiddenOrInvisibleAttackRollBenefit(
          facts.state,
          target,
          facts.attacker,
          attackerPerceivesWithBlindsightOrTruesight(facts, target),
        ),
      ),
    ),
  dodgingTarget: (facts) =>
    forCreatureTarget(facts, (target) =>
      disadvantageIf(
        facts.attacker !== undefined &&
          hasDodgeBenefit(facts.state, target) &&
          targetSeesAttacker(facts, target),
      ),
    ),
  targetCondition: (facts) =>
    forCreatureTarget(facts, (target) =>
      targetConditionAttackRollModeSources(
        combatantConditions(facts.state, target),
      ),
    ),
  proneTarget: (facts) =>
    forCreatureTarget(facts, (target) => proneTargetSources(facts, target)),
  unconsciousTarget: (facts) =>
    forCreatureTarget(facts, (target) =>
      advantageIf(
        unconsciousByCondition(combatantConditions(facts.state, target)) &&
          (facts.means.kind === "spell" ||
            creatureTargetDistanceFeet(facts, target) !== null),
      ),
    ),
  grapplerAgainstGrappledTarget: (facts) =>
    forCreatureTarget(facts, (target) =>
      advantageIf(
        combatantHasGrapplerSupportProfile(facts.attacker) &&
          targetIsGrappledBy(facts.state, target.combatantId, facts.attackerId),
      ),
    ),
  helpedAttack: (facts) =>
    forCreatureTarget(facts, (target) =>
      advantageIf(
        facts.state.helpAttacks.some(
          (help) =>
            help.allyId === facts.attackerId &&
            help.targetEnemyId === target.combatantId,
        ),
      ),
    ),
  statBlockTrait: (facts) =>
    [
      forCreatureTarget(facts, (target) =>
        advantageIf(statBlockTraitGrantsAttackRollAdvantage(facts, target)),
      ),
      attackerStateTraitSources(facts),
      forCreatureTarget(facts, (target) =>
        targetStateTraitSources(facts, target),
      ),
    ].reduce(D20TestRollModeSourcesMonoid.combine, NO_SOURCES),
  statBlockAttack: (facts) =>
    advantageIf(statBlockAttackPrintsAdvantage(facts)),
  attachedToTarget: (facts) =>
    forCreatureTarget(facts, (target) =>
      advantageIf(
        attachmentGivesAttackRollAdvantage(
          facts.state,
          facts.attackerId,
          target.combatantId,
        ),
      ),
    ),
  activeEffect: (facts) => activeEffectSources(facts),
  ongoingFeature: (facts) => ongoingFeatureSources(facts),
  attackRollDefense: (facts) =>
    forCreatureTarget(facts, (target) =>
      disadvantageIf(
        attackRollDefenseGrantsDisadvantage({
          state: facts.state,
          attackerId: facts.attackerId,
          defenderId: target.combatantId,
          opportunityAttack:
            facts.means.kind === "attack" && facts.means.opportunityAttack,
        }),
      ),
    ),
  heavyWeapon: ({ attack, attacker, state }) =>
    disadvantageIf(
      attack?.kind === "weapon" &&
        attacker !== undefined &&
        attack.weapon.properties.some(
          (property) => property.kind === "heavy",
        ) &&
        combatantD20AbilityScore(
          state,
          attacker,
          attack.weapon.usage === "melee" ? "str" : "dex",
        ) < 13,
    ),
  longRange: (facts) => disadvantageIf(facts.ranged.longRange),
  rangedCloseCombat: (facts) => disadvantageIf(facts.ranged.closeCombat),
  outlinedObject: (facts) =>
    advantageIf(
      facts.target.kind === "object" &&
        attackerSeesTarget(facts) &&
        facts.state.objectOutlines.some(
          (outline) =>
            facts.target.kind === "object" &&
            outline.objectId === facts.target.objectId,
        ),
    ),
  emanationAura: (facts) =>
    D20TestRollModeSourcesMonoid.combine(
      advantageIf(
        emanationAuraGrantsD20RollAdvantage(
          facts.state,
          facts.attackerId,
          "attackRoll",
        ),
      ),
      forCreatureTarget(facts, (target) =>
        disadvantageIf(
          emanationAuraImposesAttackRollDisadvantage(
            facts.state,
            target.combatantId,
            facts.attackerId,
          ),
        ),
      ),
    ),
  creatureTypeWardedArea: (facts) =>
    forCreatureTarget(facts, (target) =>
      disadvantageIf(
        creatureTypeWardedAreaProtectsTarget(
          facts.state,
          facts.attackerId,
          target.combatantId,
        ),
      ),
    ),
} as const satisfies Record<AttackRollModeSource, SourceContributions>;

/**
 * Every Advantage and Disadvantage the attack roll has, each with its source.
 * Every attack-roll route asks this one collector.
 */
export function attackRollModeContributions(
  state: BattleState,
  context: AttackRollModeContext,
): readonly AttackRollModeContribution[] {
  const facts: CollectorFacts = {
    ...context,
    state,
    attacker: state.combatants.get(context.attackerId),
    attack: context.means.kind === "attack" ? context.means.attack : undefined,
  };
  return ATTACK_ROLL_MODE_SOURCES.flatMap((source) =>
    sourceContributions(
      source,
      ATTACK_ROLL_MODE_SOURCE_CONTRIBUTIONS[source](facts),
    ),
  );
}

function sourceContributions(
  source: AttackRollModeSource,
  sources: D20TestRollModeSources,
): readonly AttackRollModeContribution[] {
  return [
    ...(sources.advantage ? [{ source, mode: "advantage" as const }] : []),
    ...(sources.disadvantage
      ? [{ source, mode: "disadvantage" as const }]
      : []),
  ];
}

/**
 * The attack roll's mode from its contributions (SRD D20 Tests,
 * "Advantage/Disadvantage": like sources don't stack, and any Advantage with
 * any Disadvantage leaves a normal roll). Undefined when there is none.
 */
export function attackRollModeFromContributions(
  contributions: readonly AttackRollModeContribution[],
): AttackRollMode | undefined {
  return mechanicalD20TestRollMode({
    advantage: contributions.some(
      (contribution) => contribution.mode === "advantage",
    ),
    disadvantage: contributions.some(
      (contribution) => contribution.mode === "disadvantage",
    ),
  });
}

/** The collected attack-roll mode for one attack roll. */
export function collectedAttackRollMode(
  state: BattleState,
  context: AttackRollModeContext,
): AttackRollMode | undefined {
  return attackRollModeFromContributions(
    attackRollModeContributions(state, context),
  );
}

/**
 * SRD "Ranged Attacks", from the admitted creature-target or spell evidence.
 * A ranged weapon attack reads its range band from the target's spatial fact;
 * a ranged attack of either means needs the admitted enemy proximity evidence
 * ("Ranged Attacks in Close Combat": "with a weapon, a spell, or some other
 * means").
 */
export function rangedAttackRollCircumstances(
  state: BattleState,
  input: {
    readonly attackerId: CombatantId;
    readonly targetId: CombatantId | null;
    readonly targetSeesWithBlindsight?: boolean;
    readonly means: AttackRollModeMeans;
    readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
    readonly enemyProximity: RangedAttackEnemyProximityEvidence | null;
  },
): RangedAttackRollCircumstances | SpatialQualificationIssue {
  if (!attackRollMeansIsRanged(input.means)) return NOT_RANGED;
  if (input.enemyProximity === null)
    return {
      tag: "invalid",
      message:
        input.means.kind === "attack"
          ? "Ranged attack requires admitted enemy proximity evidence."
          : "Ranged spell attack requires admitted enemy proximity evidence.",
    };
  const closeCombat = rangedAttackCloseCombatDisadvantage(
    state,
    input.enemyProximity,
    input.targetSeesWithBlindsight === true ? input.targetId : null,
  );
  if (typeof closeCombat !== "boolean") return closeCombat;
  return {
    longRange:
      input.means.kind === "attack" &&
      input.targetId !== null &&
      attackTargetRangeBand(
        input.targetSpatialFacts,
        input.attackerId,
        input.targetId,
        input.means.attack,
      ) === "long",
    closeCombat,
  };
}

function attackRollMeansIsRanged(means: AttackRollModeMeans): boolean {
  if (means.kind === "attack")
    return attackTargetConstraint(means.attack).kind === "rangedRange";
  const invocation = means.invocation;
  return (
    "attackKind" in invocation &&
    invocation.attackKind === "ranged_spell_attack" &&
    "rangeFeet" in invocation &&
    "sourceProcedureRef" in invocation
  );
}

function attackRollMeansIsMelee(means: AttackRollModeMeans): boolean {
  return means.kind === "attack"
    ? attackTargetConstraint(means.attack).kind !== "rangedRange"
    : "attackKind" in means.invocation &&
        means.invocation.attackKind === "melee_spell_attack";
}

/** SRD "Ranged Attacks", from an ordinary object attack's admitted fact. */
export function objectAttackRangedCircumstances(
  range: Extract<
    BattleTargetSpatialFact,
    { readonly kind: "attackObjectTarget" }
  >["range"],
): RangedAttackRollCircumstances {
  return range.kind === "rangedRange"
    ? {
        longRange: range.band === "long",
        closeCombat: range.enemyWithin5FeetCanSeeAttacker,
      }
    : NOT_RANGED;
}

// SRD Grappled: "You have Disadvantage on attack rolls against any target
// other than the grappler." An object is never the grappler.
function attackerGrappledByOther(facts: CollectorFacts): boolean {
  return facts.state.grapples.some(
    (link) =>
      link.targetId === facts.attackerId &&
      (facts.target.kind === "object" ||
        link.grapplerId !== facts.target.creature.combatantId),
  );
}

// SRD "Unseen Attackers and Targets": "When you make an attack roll against a
// target you can't see, you have Disadvantage."
function attackerCannotSeeTarget(facts: CollectorFacts): boolean {
  return (
    (facts.target.kind === "object" ||
      facts.attackerSight?.line !== undefined ||
      tableDeniesAttackerSight(facts, facts.target.creature)) &&
    !attackerSeesTarget(facts)
  );
}

function tableDeniesAttackerSight(
  facts: CollectorFacts,
  target: BattleCreatureState,
): boolean {
  return hasAttackSightFact(
    facts.targetSpatialFacts,
    "attackAttackerCannotSeeTarget",
    facts.attackerId,
    target.combatantId,
  );
}

/** The table says that the target can't see the attacker. */
export function tableDeniesTargetSight(
  facts: readonly BattleTargetSpatialFact[],
  attackerId: CombatantId,
  targetId: CombatantId,
): boolean {
  return hasAttackSightFact(
    facts,
    "attackTargetCannotSeeAttacker",
    attackerId,
    targetId,
  );
}

/**
 * The shared sight facts for the attacker and a creature target. Where the
 * table says that the attacker can't see the target, the line is closed.
 */
function attackerSightFacts(
  facts: CollectorFacts,
  target: BattleCreatureState,
): ObserverSightFacts | undefined {
  const { senses = [], place, line } = facts.attackerSight ?? {};
  return gatherObserverSightFacts({
    state: facts.state,
    observer: facts.attacker,
    target,
    senses,
    spatial:
      place === undefined
        ? undefined
        : {
            ...(line ?? UNOBSTRUCTED_VIEW),
            ...(tableDeniesAttackerSight(facts, target)
              ? { hasSightLine: false }
              : {}),
            ...place,
          },
  });
}

/** Whether the attacker sees its target, for the rules that ask just that. */
function attackerSeesTarget(facts: CollectorFacts): boolean {
  if (facts.target.kind === "object") {
    return facts.target.attackerCanSeeObject && attackerMaySeeObject(facts);
  }
  const target = facts.target.creature;
  const sight = attackerSightFacts(facts, target);
  // With the target's place unknown, the table's denial has no line to close.
  return (
    sight !== undefined &&
    (sight.spatial !== undefined || !tableDeniesAttackerSight(facts, target)) &&
    resolveObserverSight(sight).tag === "sees"
  );
}

/**
 * Whether the attacker's conditions and senses leave it any sight of an object
 * the table says it can see. A melee reach gives no exact distance, so there
 * the table's answer covers the range of its Blindsight too.
 */
function attackerMaySeeObject(facts: CollectorFacts): boolean {
  if (facts.attacker === undefined) return true;
  const { senses = [], place } = facts.attackerSight ?? {};
  return (
    resolveObserverSight({
      ...gatherObserverFacts(facts.state, facts.attacker, senses),
      targetHidden: false,
      targetInvisible: false,
      targetEthereal: false,
      spatial:
        place === undefined ? undefined : { ...UNOBSTRUCTED_VIEW, ...place },
    }).tag !== "doesNotSee"
  );
}

/**
 * SRD Blur: an attacker is immune "if it perceives you with Blindsight or
 * Truesight". The same senses show it a hidden or Invisible target.
 */
function attackerPerceivesWithBlindsightOrTruesight(
  facts: CollectorFacts,
  target: BattleCreatureState,
): boolean {
  const sight = attackerSightFacts(facts, target);
  return (
    sight !== undefined &&
    resolveObserverSightBy(sight, ["blindsight", "truesight"]).tag === "sees"
  );
}

function creatureTargetDistanceFeet(
  facts: CollectorFacts,
  target: BattleCreatureState,
): MovementFeet | null {
  return facts.means.kind === "attack"
    ? attackTargetDistanceFeet(
        facts.targetSpatialFacts,
        facts.attackerId,
        target.combatantId,
        facts.means.attack,
      )
    : spellAttackTargetDistanceFeet(
        facts.targetSpatialFacts,
        facts.attackerId,
        target.combatantId,
        facts.means.invocation,
      );
}

function proneTargetSources(
  facts: CollectorFacts,
  target: BattleCreatureState,
): D20TestRollModeSources {
  if (!hasCondition(combatantConditions(facts.state, target), "prone"))
    return NO_SOURCES;
  const distanceFeet = creatureTargetDistanceFeet(facts, target);
  return distanceFeet === null
    ? NO_SOURCES
    : proneAttackRollModeSources(distanceFeet);
}

function combatantHasHiddenOrInvisibleAttackRollBenefit(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState | undefined,
  observer: BattleCreatureState | undefined,
  observerSpecialSenseReaches: boolean,
): boolean {
  return (
    combatant !== undefined &&
    !combatantInvisibleBenefitDenied(combatant) &&
    (combatant.hidden !== null ||
      hasCondition(combatantConditions(state, combatant), "invisible")) &&
    !observerSpecialSenseReaches &&
    !combatantHasSeeInvisibleAndEtherealEffect(observer)
  );
}

function statBlockTraitGrantsAttackRollAdvantage(
  facts: CollectorFacts,
  target: BattleCreatureState,
): boolean {
  if (facts.attack?.kind !== "statBlockAttack") return false;
  return (
    facts.attack.traitAttackRollModes?.some(
      (mode) =>
        mode.mode === "advantage" &&
        mode.predicate === "nonIncapacitatedAllyWithin5FeetOfTarget" &&
        targetHasAdjacentNonIncapacitatedAlly(
          facts.state,
          facts.attackerId,
          target.combatantId,
          facts.targetSpatialFacts,
        ),
    ) ?? false
  );
}

// Bloodied Fury, Bloodied Frenzy, Blood Frenzy, Sunlight Sensitivity and Light
// Sensitivity, on the attacker.
function attackerStateTraitSources(
  facts: CollectorFacts,
): D20TestRollModeSources {
  const { attacker, state, means } = facts;
  if (attacker === undefined) return NO_SOURCES;
  return combatantStatBlockStateAttackRollModes(state, attacker)
    .map((rollMode) =>
      Match.value(rollMode).pipe(
        Match.when({ predicate: "whileBloodied" }, ({ attackRolls }) =>
          advantageIf(
            combatantIsBloodied(attacker) &&
              (attackRolls === "any" || attackRollMeansIsMelee(means)),
          ),
        ),
        Match.when({ predicate: "againstCreatureMissingHitPoints" }, () =>
          forCreatureTarget(facts, (target) =>
            advantageIf(combatantIsMissingHitPoints(target)),
          ),
        ),
        Match.when({ predicate: "whileInLight" }, ({ light }) =>
          disadvantageIf(combatantIsInLight(attacker, light)),
        ),
        Match.when(
          { predicate: "againstSelfUnlessIncapacitated" },
          () => NO_SOURCES,
        ),
        Match.exhaustive,
      ),
    )
    .reduce(D20TestRollModeSourcesMonoid.combine, NO_SOURCES);
}

// Blurred Form, on the target.
function targetStateTraitSources(
  { state }: CollectorFacts,
  target: BattleCreatureState,
): D20TestRollModeSources {
  return disadvantageIf(
    combatantStatBlockStateAttackRollModes(state, target).some(
      ({ predicate }) => predicate === "againstSelfUnlessIncapacitated",
    ) && !incapacitatedOrDead(target, combatantConditions(state, target)),
  );
}

/** The Advantage a stat block attack prints beside its attack bonus. */
function statBlockAttackPrintsAdvantage(facts: CollectorFacts): boolean {
  return (
    facts.attack?.kind === "statBlockAttack" &&
    facts.attack.attack.advantageWhen !== undefined &&
    statBlockAttackAdvantageApplies({
      state: facts.state,
      attackerId: facts.attackerId,
      target: facts.target.kind === "creature" ? facts.target.creature : null,
      advantageWhen: facts.attack.attack.advantageWhen,
    })
  );
}

type AttackSightSpatialFactKind =
  | "attackAttackerCannotSeeTarget"
  | "attackTargetCannotSeeAttacker";

function hasAttackSightFact(
  facts: readonly BattleTargetSpatialFact[],
  kind: AttackSightSpatialFactKind,
  attackerId: CombatantId,
  targetId: CombatantId,
): boolean {
  return facts.some(
    (fact) =>
      fact.kind === kind &&
      fact.attackerId === attackerId &&
      fact.targetId === targetId,
  );
}

function activeEffectSources(facts: CollectorFacts): D20TestRollModeSources {
  const target =
    facts.target.kind === "creature" ? facts.target.creature : undefined;
  const effectContext = {
    attack: facts.attack,
    attackerSeesTarget: attackerSeesTarget(facts),
    attackerPerceivesWithBlindsightOrTruesight:
      target !== undefined &&
      attackerPerceivesWithBlindsightOrTruesight(facts, target),
  };
  return {
    advantage: activeEffectGrantsAttackRollMode(
      facts.state,
      facts.attacker,
      target,
      "advantage",
      effectContext,
    ),
    disadvantage:
      activeEffectGrantsAttackRollMode(
        facts.state,
        facts.attacker,
        target,
        "disadvantage",
        effectContext,
      ) || cursedAgainstTarget(facts.attacker, target),
  };
}

function cursedAgainstTarget(
  attacker: BattleCreatureState | undefined,
  target: BattleCreatureState | undefined,
): boolean {
  return (
    attacker !== undefined &&
    target !== undefined &&
    attackerIsCursedAgainst(attacker, target.combatantId)
  );
}

function ongoingFeatureSources(facts: CollectorFacts): D20TestRollModeSources {
  const target =
    facts.target.kind === "creature" ? facts.target.creature : undefined;
  return D20TestRollModeSourcesMonoid.combine(
    {
      advantage: ongoingFeatureGrantsAttackRollMode(
        facts.state,
        facts.attacker,
        target,
        "advantage",
        facts.attack,
      ),
      disadvantage: ongoingFeatureGrantsAttackRollMode(
        facts.state,
        facts.attacker,
        target,
        "disadvantage",
        facts.attack,
      ),
    },
    facts.means.kind === "spell"
      ? ongoingFeatureSpellAttackSources(facts, facts.means.invocation)
      : NO_SOURCES,
  );
}

function ongoingFeatureSpellAttackSources(
  facts: CollectorFacts,
  invocation: RuntimeSpellProcedure,
): D20TestRollModeSources {
  return {
    advantage: ongoingFeatureGrantsSpellAttackRollMode(
      facts.state,
      facts.attacker,
      invocation,
      "advantage",
    ),
    disadvantage: ongoingFeatureGrantsSpellAttackRollMode(
      facts.state,
      facts.attacker,
      invocation,
      "disadvantage",
    ),
  };
}

function ongoingFeatureGrantsAttackRollMode(
  state: BattleState,
  attacker: BattleCreatureState | undefined,
  target: BattleCreatureState | undefined,
  mode: AttackRollMode,
  attack?: SupportedAttackActionOption,
): boolean {
  const outgoing =
    isCharacterBattleCreatureState(attacker) &&
    [...activeOngoingFeatureOccurrencesForCombatant(state, attacker)].some(
      ([key]) =>
        ongoingFeatureProfileForSourceKey(attacker, key)?.rollModifiers.some(
          (modifier) =>
            modifier.mode === mode &&
            modifier.affects === "selfRoll" &&
            modifier.on === "attackRoll" &&
            attackAbilityMatchesModifier(
              attack?.kind === "weapon" || attack?.kind === "unarmedStrike"
                ? attack
                : null,
              modifier,
            ),
        ),
    );
  const incoming =
    isCharacterBattleCreatureState(target) &&
    [...activeOngoingFeatureOccurrencesForCombatant(state, target)].some(
      ([key]) =>
        ongoingFeatureProfileForSourceKey(target, key)?.rollModifiers.some(
          (modifier) =>
            modifier.mode === mode &&
            modifier.affects === "rollsAgainstSelf" &&
            modifier.on === "attackRoll" &&
            attackAbilityMatchesModifier(
              attack?.kind === "weapon" || attack?.kind === "unarmedStrike"
                ? attack
                : null,
              modifier,
            ),
        ),
    );
  return outgoing || incoming;
}

function ongoingFeatureGrantsSpellAttackRollMode(
  state: BattleState,
  attacker: BattleCreatureState | undefined,
  invocation: RuntimeSpellProcedure,
  mode: AttackRollMode,
): boolean {
  return (
    isCharacterBattleCreatureState(attacker) &&
    spellInvocationIsFromSpellcastingSource(attacker, invocation) &&
    [...activeOngoingFeatureOccurrencesForCombatant(state, attacker)].some(
      ([key]) => {
        const profile = ongoingFeatureProfileForSourceKey(attacker, key);
        const castingSource = spellInvocationCastingSource(invocation);
        return (
          profile !== null &&
          profile.spellModifiers.some(
            (modifier) =>
              modifier.attackRollMode === mode &&
              castingSource.tag === "classSpellcasting" &&
              modifier.sourceClassName === castingSource.className,
          )
        );
      },
    )
  );
}

function spellInvocationIsFromSpellcastingSource(
  combatant: BattleCreatureState | undefined,
  invocation: RuntimeSpellProcedure,
): boolean {
  return (
    isCharacterBattleCreatureState(combatant) &&
    combatant.origin.spellcasting !== undefined &&
    spellInvocationIsSpellcasting(invocation) &&
    spellInvocationCastingSource(invocation).tag === "classSpellcasting"
  );
}

function spellInvocationCastingSource(invocation: RuntimeSpellProcedure) {
  return "spellRuleFacts" in invocation
    ? invocation.spellRuleFacts.castingSource
    : invocation.spell.castingSource;
}

function attackerEffectsGrantAttackRollMode(
  state: BattleState,
  effects: BattleCreatureState["activeEffects"] | undefined,
  target: BattleCreatureState | undefined,
  mode: AttackRollMode,
  attack: SupportedAttackActionOption | undefined,
): boolean {
  if (effects === undefined) return false;
  return (
    effects.some(
      (effect) =>
        (effect.kind === "nextAttackRollBySelf" ||
          effect.kind === "attackAndAbilityCheckRollModeEndTurnSave" ||
          (effect.kind === "abilityD20TestRollModeEndTurnSave" &&
            attack !== undefined &&
            attackExecutionAbility(attack) === effect.ability) ||
          (effect.kind === "selfAttackRollAndAbilityCheckRollMode" &&
            !ongoingSpellEffectSuppressedByMagicSuppressionEmanation(state, {
              kind: "spellActiveEffect",
              activeEffectKind: "spellObjectContactDamage",
              effectRef: effect.sourceEffectRef,
            }))) &&
        effect.mode === mode,
    ) ||
    (mode === "advantage" &&
      target !== undefined &&
      effects.some(
        (effect) =>
          effect.kind === "vexNextAttackRoll" &&
          effect.targetId === target.combatantId,
      ))
  );
}

export function activeEffectGrantsAttackRollMode(
  state: BattleState,
  attacker: BattleCreatureState | undefined,
  target: BattleCreatureState | undefined,
  mode: AttackRollMode,
  context: {
    readonly attack: SupportedAttackActionOption | undefined;
    readonly attackerSeesTarget: boolean;
    readonly attackerPerceivesWithBlindsightOrTruesight: boolean;
  },
): boolean {
  const attackerCreatureType =
    attacker === undefined ? null : battleCreatureType(attacker);
  return (
    attackerEffectsGrantAttackRollMode(
      state,
      attacker?.activeEffects,
      target,
      mode,
      context.attack,
    ) ||
    target?.activeEffects.some(
      (effect) =>
        (effect.kind === "nextAttackRollAgainstSelf" && effect.mode === mode) ||
        (effect.kind === "saveGatedTargetProjection" &&
          mode === "advantage" &&
          context.attackerSeesTarget) ||
        (effect.kind === "afterHitDamageAndIllumination" &&
          mode === "advantage") ||
        (effect.kind === "creatureTypeProtection" &&
          mode === "disadvantage" &&
          attackerCreatureType !== null &&
          creatureTypeProtectionGrantsAttackDisadvantage(
            effect,
            attackerCreatureType,
          )) ||
        (effect.kind === "perceptionGatedAttackRollDefense" &&
          mode === "disadvantage" &&
          !context.attackerPerceivesWithBlindsightOrTruesight),
    ) === true
  );
}

export function attackAbilityMatchesModifier(
  attack:
    | CharacterWeaponAttackActionOption
    | CharacterUnarmedStrikeActionOption
    | null
    | undefined,
  modifier: OngoingFeatureRollModifier | OngoingFeatureDamageModifier,
): boolean {
  const ability =
    attack?.kind === "weapon"
      ? attack.ability
      : attack?.kind === "unarmedStrike"
        ? attack.attackAbility
        : undefined;
  if (modifier.abilityFilter === undefined) {
    return true;
  }
  return (
    ability !== undefined &&
    ability !== "spellcasting" &&
    modifier.abilityFilter.includes(ability)
  );
}

/**
 * Whether the target sees the attacker: by Blindsight, or by eyes that aren't
 * Blinded, when the table doesn't say otherwise and the attacker isn't hidden
 * or Invisible to it.
 */
function targetSeesAttacker(
  facts: CollectorFacts,
  target: BattleCreatureState,
): boolean {
  return (
    facts.targetSeesWithBlindsight === true ||
    (!hasCondition(combatantConditions(facts.state, target), "blinded") &&
      !tableDeniesTargetSight(
        facts.targetSpatialFacts,
        facts.attackerId,
        target.combatantId,
      ) &&
      !combatantHasHiddenOrInvisibleAttackRollBenefit(
        facts.state,
        facts.attacker,
        target,
        facts.targetSeesInvisibleWithTruesight === true,
      ))
  );
}
