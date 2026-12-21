// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.WEAPON_MASTERY_NICK
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.weapon-mastery-nick
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.WEAPON_MASTERY_GRAZE
import {
  unitMechanicsPath,
  type UnitMechanicsPath,
} from "@dnd/surface/surface/mechanics-graph-path";
import type {
  AttackOutcomeTrigger as AuthoredAttackOutcomeTrigger,
  AuthoredUnitSource,
} from "@dnd/surface/surface/types";
import { Match } from "effect";

import {
  attackOutcomeTriggerFiresOnlyFor,
  type AttackOutcomeEvent,
  type AttackOutcomeFacets,
} from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import {
  type BattleFollowUpAttack,
  type BattleWeaponMasterySupportProfile,
  WEAPON_MASTERY_CLEAVE_SUPPORT_PROFILE,
  WEAPON_MASTERY_GRAZE_SUPPORT_PROFILE,
  WEAPON_MASTERY_NICK_SUPPORT_PROFILE,
  WEAPON_MASTERY_PUSH_SUPPORT_PROFILE,
  WEAPON_MASTERY_SAP_SUPPORT_PROFILE,
  WEAPON_MASTERY_SLOW_SUPPORT_PROFILE,
  WEAPON_MASTERY_TOPPLE_SUPPORT_PROFILE,
  WEAPON_MASTERY_VEX_SUPPORT_PROFILE,
  type WeaponMasteryPropertySupportProfile,
} from "../unit-feature-execution-constants.ts";
import { attackOutcomeTriggerForAuthoredTrigger } from "./attack-outcome-trigger.ts";
import {
  battleFollowUpAttack,
  CLEAVE_SECOND_TARGET_FACT_QUESTION,
  followUpAttackAsksTargetFact,
} from "./follow-up-attack.ts";

/** An admitted Weapon Mastery of one kind. */
export type BattleWeaponMasterySupport<
  Kind extends WeaponMasteryPropertySupportProfile,
> = Extract<BattleWeaponMasterySupportProfile, { readonly kind: Kind }>;

export type BattleWeaponMasterySapSupport =
  | BattleWeaponMasterySupport<typeof WEAPON_MASTERY_SAP_SUPPORT_PROFILE>
  | "unsupported"
  | null;
export type BattleWeaponMasteryToppleSupport =
  | BattleWeaponMasterySupport<typeof WEAPON_MASTERY_TOPPLE_SUPPORT_PROFILE>
  | "unsupported"
  | null;
export type BattleWeaponMasteryCleaveSupport =
  | BattleWeaponMasterySupport<typeof WEAPON_MASTERY_CLEAVE_SUPPORT_PROFILE>
  | "unsupported"
  | null;
export type BattleWeaponMasteryPushSupport =
  | BattleWeaponMasterySupport<typeof WEAPON_MASTERY_PUSH_SUPPORT_PROFILE>
  | "unsupported"
  | null;
export type BattleWeaponMasterySlowSupport =
  | BattleWeaponMasterySupport<typeof WEAPON_MASTERY_SLOW_SUPPORT_PROFILE>
  | "unsupported"
  | null;
export type BattleWeaponMasteryGrazeSupport =
  | BattleWeaponMasterySupport<typeof WEAPON_MASTERY_GRAZE_SUPPORT_PROFILE>
  | "unsupported"
  | null;

export type BattleWeaponMasteryProcedureFacts =
  BattleWeaponMasterySupportProfile;

const WEAPON_MASTERY_ROOT_MECHANICS_PATH = unitMechanicsPath([
  { kind: "singleton", role: "recordMechanics" },
]);

/** The Weapon Mastery procedures whose authored shape Battle can reject. */
export type RejectableWeaponMasteryProcedure =
  | WeaponMasteryPropertySupportProfile
  | "unrecognizedWeaponMastery";

export type WeaponMasteryProcedureAdmissionIssue = {
  readonly tag: "weaponMasteryProcedureAdmissionIssue";
  readonly procedure: RejectableWeaponMasteryProcedure;
  readonly mechanicsPath: UnitMechanicsPath;
  readonly message: string;
};

export type AdmittedWeaponMasteryProcedure = {
  readonly binding: "ready";
  readonly facts: BattleWeaponMasteryProcedureFacts;
  readonly evidence: {
    readonly consumed: readonly [UnitMechanicsPath];
    readonly unowned: readonly [];
  };
};

export type BattleOwnedWeaponMasteryProcedureAdmission =
  | {
      readonly tag: "admitted";
      readonly procedure: AdmittedWeaponMasteryProcedure;
    }
  | {
      readonly tag: "rejected";
      readonly issues: readonly [WeaponMasteryProcedureAdmissionIssue];
    };

export type WeaponMasteryProcedureAdmission =
  | { readonly tag: "notBattleOwned" }
  | BattleOwnedWeaponMasteryProcedureAdmission;

export function admitWeaponMasteryProcedure(
  unit: Extract<AuthoredUnitSource, { readonly kind: "mastery" }>,
): BattleOwnedWeaponMasteryProcedureAdmission;
export function admitWeaponMasteryProcedure(
  unit: AuthoredUnitSource,
): WeaponMasteryProcedureAdmission;

export function admitWeaponMasteryProcedure(
  unit: AuthoredUnitSource,
): WeaponMasteryProcedureAdmission {
  const inspection = weaponMasterySupportForUnit(unit);
  if (inspection === null) return { tag: "notBattleOwned" };
  if (inspection.support === "unsupported") {
    return {
      tag: "rejected",
      issues: [
        {
          tag: "weaponMasteryProcedureAdmissionIssue",
          procedure: inspection.procedure,
          mechanicsPath: WEAPON_MASTERY_ROOT_MECHANICS_PATH,
          message:
            "The represented atomic Weapon Mastery procedure is not completely supported by Battle.",
        },
      ],
    };
  }
  return {
    tag: "admitted",
    procedure: {
      binding: "ready",
      facts: inspection.support,
      evidence: {
        consumed: [WEAPON_MASTERY_ROOT_MECHANICS_PATH],
        unowned: [],
      },
    },
  };
}

type WeaponMasterySupportInspection = {
  readonly procedure: RejectableWeaponMasteryProcedure;
  readonly support: BattleWeaponMasteryProcedureFacts | "unsupported";
};

function inspectedMasterySupport(
  procedure: RejectableWeaponMasteryProcedure,
  support: BattleWeaponMasteryProcedureFacts | "unsupported" | null,
): WeaponMasterySupportInspection {
  return { procedure, support: support ?? "unsupported" };
}

function unrecognizedMasterySupport(): WeaponMasterySupportInspection {
  return {
    procedure: "unrecognizedWeaponMastery",
    support: "unsupported",
  };
}

function weaponMasterySupportForUnit(
  unit: AuthoredUnitSource,
): WeaponMasterySupportInspection | null {
  if (unit.kind !== "mastery") {
    return null;
  }
  if (unit.mechanics.family === "weapon_attack_miss_damage") {
    return inspectedMasterySupport(
      WEAPON_MASTERY_GRAZE_SUPPORT_PROFILE,
      battleWeaponMasteryGrazeSupportForUnit(unit),
    );
  }
  if (unit.mechanics.family === "light_property_extra_attack_timing") {
    // Surface admits only Nick's exact shape: the Light property's extra
    // attack moves from a Bonus Action into the Attack action, once per turn.
    return inspectedMasterySupport(WEAPON_MASTERY_NICK_SUPPORT_PROFILE, {
      kind: WEAPON_MASTERY_NICK_SUPPORT_PROFILE,
    });
  }
  if (unit.mechanics.family !== "on_hit_trigger") {
    return unrecognizedMasterySupport();
  }
  return Match.value(unit.mechanics).pipe(
    Match.when(
      { effect: { kind: "modify_roll_advantage", mode: "disadvantage" } },
      () =>
        inspectedMasterySupport(
          WEAPON_MASTERY_SAP_SUPPORT_PROFILE,
          battleWeaponMasterySapSupportForUnit(unit),
        ),
    ),
    Match.when(
      { effect: { kind: "modify_roll_advantage", mode: "advantage" } },
      (mechanics) =>
        inspectedMasterySupport(
          WEAPON_MASTERY_VEX_SUPPORT_PROFILE,
          hasSupportedVexMechanics(mechanics, mechanics.effect)
            ? {
                kind: WEAPON_MASTERY_VEX_SUPPORT_PROFILE,
                trigger: attackOutcomeTriggerForAuthoredTrigger(
                  mechanics.trigger,
                ),
              }
            : "unsupported",
        ),
    ),
    Match.when({ effect: { kind: "push_creature" } }, () =>
      inspectedMasterySupport(
        WEAPON_MASTERY_PUSH_SUPPORT_PROFILE,
        battleWeaponMasteryPushSupportForUnit(unit),
      ),
    ),
    Match.when({ effect: { kind: "save_gate" } }, () =>
      inspectedMasterySupport(
        WEAPON_MASTERY_TOPPLE_SUPPORT_PROFILE,
        battleWeaponMasteryToppleSupportForUnit(unit),
      ),
    ),
    Match.when({ effect: { kind: "speed_delta" } }, () =>
      inspectedMasterySupport(
        WEAPON_MASTERY_SLOW_SUPPORT_PROFILE,
        battleWeaponMasterySlowSupportForUnit(unit),
      ),
    ),
    Match.when({ effect: { kind: "follow_up_attack" } }, () =>
      inspectedMasterySupport(
        WEAPON_MASTERY_CLEAVE_SUPPORT_PROFILE,
        battleWeaponMasteryCleaveSupportForUnit(unit),
      ),
    ),
    Match.exhaustive,
  );
}

export function battleWeaponMasterySapSupportForUnit(
  unit: AuthoredUnitSource,
): BattleWeaponMasterySapSupport {
  if (unit.kind !== "mastery") return null;
  const mechanics = unit.mechanics;
  if (
    mechanics.family !== "on_hit_trigger" ||
    mechanics.effect.kind !== "modify_roll_advantage"
  ) {
    return null;
  }
  return hasSupportedSapMechanics(mechanics, mechanics.effect)
    ? {
        kind: WEAPON_MASTERY_SAP_SUPPORT_PROFILE,
        trigger: attackOutcomeTriggerForAuthoredTrigger(mechanics.trigger),
      }
    : "unsupported";
}

export function battleWeaponMasteryPushSupportForUnit(
  unit: AuthoredUnitSource,
): BattleWeaponMasteryPushSupport {
  if (unit.kind !== "mastery") return null;
  const mechanics = unit.mechanics;
  if (
    mechanics.family !== "on_hit_trigger" ||
    mechanics.effect.kind !== "push_creature"
  ) {
    return null;
  }
  return hasSupportedPushMechanics(mechanics, mechanics.effect)
    ? {
        kind: WEAPON_MASTERY_PUSH_SUPPORT_PROFILE,
        trigger: attackOutcomeTriggerForAuthoredTrigger(mechanics.trigger),
      }
    : "unsupported";
}

export function battleWeaponMasteryToppleSupportForUnit(
  unit: AuthoredUnitSource,
): BattleWeaponMasteryToppleSupport {
  if (unit.kind !== "mastery") return null;
  const mechanics = unit.mechanics;
  if (
    mechanics.family !== "on_hit_trigger" ||
    mechanics.effect.kind !== "save_gate"
  ) {
    return null;
  }
  return hasSupportedToppleMechanics(mechanics, mechanics.effect)
    ? {
        kind: WEAPON_MASTERY_TOPPLE_SUPPORT_PROFILE,
        trigger: attackOutcomeTriggerForAuthoredTrigger(mechanics.trigger),
      }
    : "unsupported";
}

export function battleWeaponMasterySlowSupportForUnit(
  unit: AuthoredUnitSource,
): BattleWeaponMasterySlowSupport {
  if (unit.kind !== "mastery") return null;
  const mechanics = unit.mechanics;
  if (
    mechanics.family !== "on_hit_trigger" ||
    mechanics.effect.kind !== "speed_delta"
  ) {
    return null;
  }
  return hasSupportedSlowMechanics(mechanics, mechanics.effect)
    ? {
        kind: WEAPON_MASTERY_SLOW_SUPPORT_PROFILE,
        trigger: attackOutcomeTriggerForAuthoredTrigger(mechanics.trigger),
      }
    : "unsupported";
}

export function battleWeaponMasteryCleaveSupportForUnit(
  unit: AuthoredUnitSource,
): BattleWeaponMasteryCleaveSupport {
  if (unit.kind !== "mastery") return null;
  const mechanics = unit.mechanics;
  if (
    mechanics.family !== "on_hit_trigger" ||
    mechanics.effect.kind !== "follow_up_attack" ||
    !("usageLimit" in mechanics)
  ) {
    return null;
  }
  const followUpAttack = battleFollowUpAttack(mechanics.effect);
  return hasSupportedCleaveMechanics(
    mechanics,
    followUpAttack,
    mechanics.usageLimit,
  )
    ? {
        kind: WEAPON_MASTERY_CLEAVE_SUPPORT_PROFILE,
        trigger: attackOutcomeTriggerForAuthoredTrigger(mechanics.trigger),
        followUpAttack,
      }
    : "unsupported";
}

export function battleWeaponMasteryGrazeSupportForUnit(
  unit: AuthoredUnitSource,
): BattleWeaponMasteryGrazeSupport {
  if (
    unit.kind !== "mastery" ||
    unit.mechanics.family !== "weapon_attack_miss_damage"
  ) {
    return null;
  }
  return firesForCreaturesAt(unit.mechanics.trigger, "attackMissed")
    ? {
        kind: WEAPON_MASTERY_GRAZE_SUPPORT_PROFILE,
        trigger: attackOutcomeTriggerForAuthoredTrigger(unit.mechanics.trigger),
      }
    : "unsupported";
}

const ON_A_CREATURE = {
  target: "creature",
} as const satisfies AttackOutcomeFacets;

/**
 * Each mastery's effect acts on the creature the attack was made against, at
 * one point of the attack, so Battle admits a trigger at that point whose every
 * alternative names a creature target, and any other facet the effect needs.
 */
function firesForCreaturesAt(
  trigger: AuthoredAttackOutcomeTrigger,
  event: AttackOutcomeEvent,
  required: AttackOutcomeFacets = ON_A_CREATURE,
): boolean {
  return attackOutcomeTriggerFiresOnlyFor(
    attackOutcomeTriggerForAuthoredTrigger(trigger),
    event,
    { ...required, ...ON_A_CREATURE },
  );
}

type OnHitTriggerMasteryMechanics = Extract<
  Extract<AuthoredUnitSource, { readonly kind: "mastery" }>["mechanics"],
  { readonly family: "on_hit_trigger" }
>;

type MasteryEffect<
  Kind extends OnHitTriggerMasteryMechanics["effect"]["kind"],
> = Extract<OnHitTriggerMasteryMechanics["effect"], { readonly kind: Kind }>;

function hasSupportedSapMechanics(
  mechanics: OnHitTriggerMasteryMechanics,
  effect: MasteryEffect<"modify_roll_advantage">,
): boolean {
  return (
    firesForCreaturesAt(mechanics.trigger, "attackHit") &&
    mechanics.optional === false &&
    effect.mode === "disadvantage" &&
    effect.count === 1 &&
    effect.on.length === 1 &&
    effect.on[0] === "attack_roll" &&
    effect.expiresOn.kind === "target_uses_or_turn_start"
  );
}

function hasSupportedVexMechanics(
  mechanics: OnHitTriggerMasteryMechanics,
  effect: MasteryEffect<"modify_roll_advantage">,
): boolean {
  return (
    hasVexDamageTrigger(mechanics.trigger) &&
    mechanics.optional === false &&
    effect.count === 1 &&
    effect.on.length === 1 &&
    effect.on[0] === "attack_roll" &&
    effect.expiresOn.kind === "end_of_next_turn"
  );
}

function hasVexDamageTrigger(trigger: AuthoredAttackOutcomeTrigger): boolean {
  if (trigger.filter === undefined) return false;
  const { anyOf } = trigger.filter;
  return (
    anyOf.length === 1 &&
    Object.keys(anyOf[0]).length === 2 &&
    firesForCreaturesAt(trigger, "attackDamageDealt", {
      attackSource: "weapon",
    })
  );
}

function hasSupportedPushMechanics(
  mechanics: OnHitTriggerMasteryMechanics,
  effect: MasteryEffect<"push_creature">,
): boolean {
  return (
    firesForCreaturesAt(mechanics.trigger, "attackHit") &&
    mechanics.optional === true &&
    effect.maxDistanceFeet === 10 &&
    effect.direction === "straight_away_from_self" &&
    effect.maximumTargetSize === "large"
  );
}

function hasSupportedToppleMechanics(
  mechanics: OnHitTriggerMasteryMechanics,
  effect: MasteryEffect<"save_gate">,
): boolean {
  return (
    firesForCreaturesAt(mechanics.trigger, "attackHit") &&
    mechanics.optional === true &&
    effect.ability === "con" &&
    hasSupportedToppleDifficultyClass(effect) &&
    hasSupportedToppleOutcome(effect)
  );
}

type ToppleEffect = MasteryEffect<"save_gate">;

function hasSupportedToppleDifficultyClass(effect: ToppleEffect): boolean {
  return effect.dc.kind === "weapon_attack_dc" && effect.dc.base === 8;
}

function hasSupportedToppleOutcome(effect: ToppleEffect): boolean {
  return (
    effect.onFail.kind === "apply_condition" &&
    effect.onFail.condition === "prone" &&
    effect.onSuccess.kind === "none"
  );
}

function hasSupportedSlowMechanics(
  mechanics: OnHitTriggerMasteryMechanics,
  effect: MasteryEffect<"speed_delta">,
): boolean {
  return (
    firesForCreaturesAt(mechanics.trigger, "attackDamageDealt") &&
    mechanics.optional === true &&
    effect.deltaFeet === -10 &&
    effect.maximumReductionFeet === 10 &&
    effect.expiresOn.kind === "start_of_attacker_next_turn"
  );
}

function hasSupportedCleaveMechanics(
  mechanics: OnHitTriggerMasteryMechanics,
  followUpAttack: BattleFollowUpAttack,
  usageLimit: CleaveUsageLimit,
): boolean {
  return (
    // Cleave: "If you hit a creature with a melee attack roll".
    firesForCreaturesAt(mechanics.trigger, "attackHit", {
      attackRange: "melee",
    }) &&
    mechanics.optional === true &&
    followUpAttackAsksTargetFact(
      followUpAttack,
      CLEAVE_SECOND_TARGET_FACT_QUESTION,
    ) &&
    usageLimit.kind === "once_per_turn"
  );
}

type CleaveUsageLimit = Extract<
  OnHitTriggerMasteryMechanics,
  { readonly usageLimit: unknown }
>["usageLimit"];
