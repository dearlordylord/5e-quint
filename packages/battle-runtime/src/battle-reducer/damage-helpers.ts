// KERNEL-COVERAGE: runtime-owner BATTLE.CONDITION.PETRIFIED_DEFENSES
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-aura-of-life-emanation-aura
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.EMANATION_AURA_MEMBER_GRANTS
import {
  attackOutcomeTriggerFires,
  type AttackGrant,
  type AttackTargetKind,
} from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.MARKED_CREATURE_DISCLOSURE
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.OUTCOME_TRIGGER
// UNIT-PROFILE-COVERAGE: runtime-owner table-caller.marked-creature-defenses
// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-DAMAGE-PROCEDURE-001
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.attack-procedure
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-warding-bond-linked-effect
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-creature-size-change
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ray-of-enfeeblement-damage-penalty
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.attack-damage-die-floor
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.light-extra-attack-damage-ability-modifier
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.passive-damage-resistance
// KERNEL-COVERAGE: runtime-owner BATTLE.DAMAGE.TYPE_CHOICE_AND_REDUCTION
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.AFTER_HIT_DAMAGE_RIDERS BATTLE.SPELL.MARKED_DAMAGE_RIDER_TRANSFER
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.LINKED_EFFECT_DAMAGE_SHARING
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CONDITION_REMOVAL_AND_PROTECTION
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.RAY_OF_ENFEEBLEMENT_DAMAGE_PENALTY
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_SIZE_CHANGE_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.PROTOCOL.HOLE_FRONTIER_ORDERING
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.ATTACK_PROCEDURE
// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.WORN_ITEM_BENEFITS
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-damage-defense
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { heldCreaturesSharingDamage } from "./monster-holds.ts";
import { combatantConditions } from "./combatant-conditions.ts";
import { heldItemResistsDamageType } from "./held-item-damage-defense.ts";
import { emanationAuraResistsDamageType } from "./emanation-aura-membership.ts";
import {
  DieRollResult,
  type DamageType,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import {
  holeId,
  holeInstanceKey,
  type AttackRollResult,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { rolledDiceTotal } from "@dnd/shared-algebras/runtime-dice-algebra";
import { Match } from "effect";
import { isReadonlyArrayNonEmpty } from "effect/Array";
import type {
  BattleEffectExecutionRef,
  BattleProcedureExecutionRef,
  CombatantId,
} from "../identity.ts";
import type {
  CharacterUnarmedStrikeActionOption,
  CharacterWeaponAttackActionOption,
  StatBlockAttackActionOption,
  SupportedAttackActionOption,
} from "../battle-action-options.ts";
import {
  ATTACK_DAMAGE_DIE_FLOOR_MINIMUM_RESULT,
  type OngoingFeatureDamageModifier,
} from "../unit-feature-execution-constants.ts";
import {
  type AttackDamageRider,
  type OfferedAttackDamageRider,
  type BattleCreatureState,
  type BattleState,
  type BattleFill,
  type BattleOrdinaryHole,
  type BattleRolledDiceFill,
  type BattleSpellDamageReductionRollHole,
  type BattleSourceDamageRollPenaltyRollHole,
  type SpellDamageReductionRoll,
  type SpellMarkedDamageRider,
  type SpellTargetDamageRider,
  type SpellAttackDamageComponent,
  type SpellWeaponDamageRider,
  type SourceDamageRollPenaltyRoll,
  validateRolledDiceFillForDiceExpr,
} from "../battle-state-execution.ts";
import {
  activeOngoingFeatureOccurrencesForCombatant,
  ongoingFeatureProfileForSourceKey,
} from "./creature-state-execution.ts";
import { combatantHasLinkedDefenseResistanceDamageShareResistance } from "./linked-defense-damage-share.ts";
import {
  activeStatBlockDamageComponents,
  attackDamageComponents,
  attackDamageModifier,
  attackOutcomeFactsForAttack,
  attackPotentialDamageTypes,
  eligibleAttackDamageDieFloorProcedureRefsForAttacker,
  selectedAttackDamageDieFloorChoice,
} from "./statblock-attacks.ts";
import type { ResolvedAttackDamageAbilityModifierChoice } from "./attack-damage-ability-modifier-choice.ts";
import type { SpellCurseDamage } from "./spell-curse-damage.ts";
import { attackSpellDamageRollAbilityModifierAdditions } from "./attack-spell-damage-roll-ability-modifier.ts";
import { additionAmountForGroup } from "./spell-damage-roll-ability-modifier.ts";
import {
  type AttackDamageDieFloorChoiceFill,
  attackDamageDieFloorApplied,
} from "./attack-damage-die-floor-choice.ts";
import {
  activeCreatureSizeChangeEffect,
  creatureSizeChangeAttackDamageComponent,
} from "./creature-size-change-effects.ts";
import { soundlessAreaPreventsDamageType } from "./soundless-area.ts";
import {
  wornItemsPreventDamageType,
  wornItemsResistDamageType,
} from "./worn-items.ts";

export type DamageAmountByTypeEntry = {
  readonly damageType: DamageType;
  readonly amount: number;
};

export function fixedAttackDamageAmount(
  state: BattleState,
  attacker: BattleCreatureState | undefined,
  target: BattleCreatureState,
  attack: SupportedAttackActionOption,
  attackRoll?: AttackRollResult,
): number | null {
  const entries = fixedAttackDamageByTypeEntries(
    state,
    attacker,
    attack,
    attackRoll,
  );
  return entries === null
    ? null
    : damageAmountByTypeAfterTargetAdjustments(
        state,
        target,
        damageAmountByTypeEntriesToMap(entries),
      );
}

export function fixedAttackDamageByTypeEntries(
  state: BattleState,
  attacker: BattleCreatureState | undefined,
  attack: SupportedAttackActionOption,
  attackRoll?: AttackRollResult,
): readonly DamageAmountByTypeEntry[] | null {
  return Match.value(attack).pipe(
    Match.when({ kind: "unarmedStrike" }, (unarmedStrike) => {
      if (unarmedStrike.effect.damage.kind !== "base") {
        return null;
      }
      return [
        fixedAttackDamageEntry(
          state,
          attacker,
          attack,
          unarmedStrike.effect.damage.damageType,
        ),
      ];
    }),
    // SRD 5.2.1 equipment.md, Weapons table: the Blowgun deals "1 Piercing".
    // A flat weapon rolls no damage dice of its own; its damage is that
    // amount plus the attack's damage modifiers, like an Unarmed Strike's.
    Match.when({ kind: "weapon" }, (weaponAttack) => {
      const damage = weaponAttack.weapon.damage;
      if (damage.kind !== "flat") {
        return null;
      }
      return [
        fixedAttackDamageEntry(state, attacker, attack, damage.damageType),
      ];
    }),
    Match.when({ kind: "statBlockAttack" }, (statBlockAttack) => {
      if (statBlockAttack.smothersInsteadOfDamage === true) return [];
      if (
        activeStatBlockDamageComponents(statBlockAttack, attackRoll).some(
          (component) => component.kind === "rolled",
        )
      ) {
        return null;
      }
      const entries = selectedStatBlockFixedDamageEntries(
        statBlockAttack,
        attackRoll,
      );
      return entries.length === 0 ? null : entries;
    }),
    Match.exhaustive,
  );
}

/**
 * An attack's fixed damage of one type: its damage modifier (which carries an
 * Unarmed Strike's base damage or a flat weapon's amount) plus the ongoing
 * feature modifiers, never below 0.
 */
function fixedAttackDamageEntry(
  state: BattleState,
  attacker: BattleCreatureState | undefined,
  attack: SupportedAttackActionOption,
  damageType: DamageType,
): DamageAmountByTypeEntry {
  return {
    damageType,
    amount: Math.max(
      0,
      attackDamageModifier(attack) +
        ongoingFeatureDamageModifier(state, attacker, attack),
    ),
  };
}

/**
 * Static components remain part of a mixed attack's final damage, but their
 * presence must not suppress the rolled-dice hole for a sibling expression.
 */
function selectedStatBlockFixedDamageEntries(
  attack: StatBlockAttackActionOption,
  attackRoll: AttackRollResult | undefined,
): readonly DamageAmountByTypeEntry[] {
  return activeStatBlockDamageComponents(attack, attackRoll).flatMap(
    (component) =>
      Match.value(component).pipe(
        Match.discriminatorsExhaustive("kind")({
          fixed: (fixedDamage) => [
            {
              damageType: fixedDamage.damageType,
              amount: Math.max(0, fixedDamage.amount),
            },
          ],
          rolled: () => [],
        }),
      ),
  );
}

export function prospectiveAttackDamageTypes(
  state: BattleState,
  attacker: BattleCreatureState | undefined,
  attack: SupportedAttackActionOption,
  critical: boolean,
  attackRoll: AttackRollResult,
  eligibleAttackDamageRiders: readonly OfferedAttackDamageRider[],
  spellWeaponDamageRiders: readonly SpellAttackDamageComponent[] = [],
  spellTargetDamageRiders: readonly SpellTargetDamageRider[] = [],
): readonly DamageType[] {
  return [
    ...new Set([
      ...(
        fixedAttackDamageByTypeEntries(state, attacker, attack, attackRoll) ??
        []
      ).map(({ damageType }) => damageType),
      ...attackPotentialDamageTypes(
        attack,
        critical,
        attackRoll,
        eligibleAttackDamageRiders,
        spellWeaponDamageRiders,
        spellTargetDamageRiders,
      ),
    ]),
  ];
}

export function attackDamageByTypeEntries(
  state: BattleState,
  attacker: BattleCreatureState | undefined,
  attack: SupportedAttackActionOption,
  attackProcedureRef: BattleProcedureExecutionRef,
  damageRoll: BattleRolledDiceFill,
  abilityModifierChoice: ResolvedAttackDamageAbilityModifierChoice,
  critical: boolean,
  attackRoll?: AttackRollResult,
  attackDamageRiders: readonly AttackDamageRider[] = [],
  spellWeaponDamageRiders: readonly SpellAttackDamageComponent[] = [],
  spellTargetDamageRiders: readonly SpellTargetDamageRider[] = [],
): readonly DamageAmountByTypeEntry[] {
  return [
    ...attackDamageByType(
      state,
      attacker,
      attack,
      attackProcedureRef,
      damageRoll,
      abilityModifierChoice,
      critical,
      attackRoll,
      attackDamageRiders,
      spellWeaponDamageRiders,
      spellTargetDamageRiders,
    ),
  ].map(([damageType, amount]) => ({ damageType, amount }));
}

export function attackDamageByType(
  state: BattleState,
  attacker: BattleCreatureState | undefined,
  attack: SupportedAttackActionOption,
  attackProcedureRef: BattleProcedureExecutionRef,
  damageRoll: BattleRolledDiceFill,
  abilityModifierChoice: ResolvedAttackDamageAbilityModifierChoice,
  critical: boolean,
  attackRoll?: AttackRollResult,
  attackDamageRiders: readonly AttackDamageRider[] = [],
  spellWeaponDamageRiders: readonly SpellAttackDamageComponent[] = [],
  spellTargetDamageRiders: readonly SpellTargetDamageRider[] = [],
): ReadonlyMap<DamageType, number> {
  const components = attackDamageComponents(
    attack,
    critical,
    attackRoll,
    attackDamageRiders,
    spellWeaponDamageRiders,
    spellTargetDamageRiders,
  );
  const fixedBaseDamageEntries = fixedAttackDamageByTypeEntries(
    state,
    attacker,
    attack,
    attackRoll,
  );
  const staticBaseDamageEntries =
    fixedBaseDamageEntries === null && attack.kind === "statBlockAttack"
      ? selectedStatBlockFixedDamageEntries(attack, attackRoll)
      : [];
  const damageDieFloorChoice = selectedDamageDieFloorChoice(
    attacker,
    attack,
    attackProcedureRef,
    damageRoll.attackDamageDieFloorChoice,
  );
  const spellDamageRollAdditions =
    attackSpellDamageRollAbilityModifierAdditions(
      state,
      components,
      damageRoll,
    );
  let curseDamage: readonly SpellCurseDamage[] = [];
  const damageByType = damageRoll.value.reduce<ReadonlyMap<DamageType, number>>(
    (totals, group, index) => {
      const component = components[index];
      /* v8 ignore start -- @preserve -- Malformed weapon-damage fill: resolution validates one rolled-dice group per computed damage component before calling this projection. */
      if (component === undefined) {
        return totals;
      }
      /* v8 ignore stop -- @preserve */
      const diceTotal = group.results.reduce(
        (groupTotal, dieResult, dieIndex) =>
          groupTotal +
          attackDamageDieResult(
            dieResult,
            attackDamageDieFloorApplied(damageDieFloorChoice, index, dieIndex),
          ),
        0,
      );
      const modifier =
        fixedBaseDamageEntries === null && index === 0
          ? attackDamageModifier(attack) +
            selectedAttackDamageAbilityModifier(abilityModifierChoice) +
            ongoingFeatureDamageModifier(state, attacker, attack)
          : 0;
      if (component.operation === "subtract") {
        return totals;
      }
      const unadjusted =
        diceTotal +
        (component.expr.flat ?? 0) +
        modifier +
        additionAmountForGroup(spellDamageRollAdditions, index);
      if (component.curseDamageTo !== undefined) {
        curseDamage = [
          ...curseDamage,
          {
            targetId: component.curseDamageTo,
            damageType: component.damageType,
            amount: unadjusted,
          },
        ];
        return totals;
      }
      return addDamageAmountForType(totals, component.damageType, unadjusted);
    },
    damageAmountByTypeEntriesToMap(
      fixedBaseDamageEntries ?? staticBaseDamageEntries,
    ),
  );
  const reducedDamageByType = damageRoll.value.reduce<
    ReadonlyMap<DamageType, number>
  >((totals, group, index) => {
    const component = components[index];
    if (component === undefined || component.operation !== "subtract") {
      return totals;
    }
    // A die that takes damage away is not floored (the fill is refused if it says so).
    const diceTotal = group.results.reduce(
      (groupTotal, dieResult) => groupTotal + Number(dieResult),
      0,
    );
    return subtractDamageAmountForType({
      totals,
      amount: diceTotal,
      minimumDamageTotal: component.minimumDamageTotal ?? 0,
    });
  }, damageByType);
  return damageByTypeWithCurseDamage(
    state,
    clampMinimumDamageTotal(reducedDamageByType, components),
    curseDamage,
  );
}

function selectedAttackDamageAbilityModifier(
  choice: ResolvedAttackDamageAbilityModifierChoice,
): number {
  return Match.value(choice).pipe(
    Match.when({ tag: "selected" }, ({ choice, fill }) =>
      Match.value(fill.selection).pipe(
        Match.when(
          "apply",
          () =>
            Number(choice.appliedDamageAbilityModifier) -
            Number(choice.declinedDamageAbilityModifier),
        ),
        Match.when("decline", () => 0),
        Match.exhaustive,
      ),
    ),
    Match.when({ tag: "notOffered" }, () => 0),
    Match.exhaustive,
  );
}

function selectedDamageDieFloorChoice(
  attacker: BattleCreatureState | undefined,
  attack: SupportedAttackActionOption,
  attackProcedureRef: BattleProcedureExecutionRef,
  choice: BattleRolledDiceFill["attackDamageDieFloorChoice"],
): AttackDamageDieFloorChoiceFill | null {
  return selectedAttackDamageDieFloorChoice(
    eligibleAttackDamageDieFloorProcedureRefsForAttacker(
      attacker,
      attack,
      attackProcedureRef,
    ),
    choice,
  );
}

function attackDamageDieResult(
  dieResult: DieRollResult,
  floorApplied: boolean,
): number {
  const result = Number(dieResult);
  return floorApplied
    ? Math.max(result, ATTACK_DAMAGE_DIE_FLOOR_MINIMUM_RESULT)
    : result;
}

export function damageAmountByTypeEntriesToMap(
  entries: readonly DamageAmountByTypeEntry[],
): ReadonlyMap<DamageType, number> {
  return entries.reduce<ReadonlyMap<DamageType, number>>(
    (totals, entry) =>
      addDamageAmountForType(totals, entry.damageType, entry.amount),
    new Map(),
  );
}

function clampMinimumDamageTotal(
  damageByType: ReadonlyMap<DamageType, number>,
  components: readonly {
    readonly damageType: DamageType;
    readonly minimumDamageTotal?: 1;
  }[],
): ReadonlyMap<DamageType, number> {
  const minimumComponent = components.find(
    (component) => component.minimumDamageTotal !== undefined,
  );
  const minimumTotal = minimumComponent?.minimumDamageTotal;
  if (minimumComponent === undefined || minimumTotal === undefined) {
    return damageByType;
  }
  const total = [...damageByType.values()].reduce(
    (sum, amount) => sum + amount,
    0,
  );
  if (total >= minimumTotal) {
    return damageByType;
  }
  return addDamageAmountForType(
    damageByType,
    minimumComponent.damageType,
    minimumTotal - total,
  );
}

function subtractDamageAmountForType(input: {
  readonly totals: ReadonlyMap<DamageType, number>;
  readonly amount: number;
  readonly minimumDamageTotal: number;
}): ReadonlyMap<DamageType, number> {
  const currentTotal = [...input.totals.values()].reduce(
    (sum, amount) => sum + Math.max(0, amount),
    0,
  );
  const maximumReduction = Math.max(0, currentTotal - input.minimumDamageTotal);
  const remainingReduction = Math.min(
    Math.max(0, input.amount),
    maximumReduction,
  );
  if (remainingReduction === 0) {
    return input.totals;
  }
  return damageAmountByTypeEntriesToMap(
    entriesAfterProportionalDamageReduction(
      damageAmountByTypeMapEntries(input.totals),
      remainingReduction,
    ),
  );
}

export function damageAmountByTypeMapEntries(
  damageByType: ReadonlyMap<DamageType, number>,
): readonly DamageAmountByTypeEntry[] {
  return [...damageByType].map(([damageType, amount]) => ({
    damageType,
    amount,
  }));
}

export const LOWERING_DIE_MISMATCH =
  "A die that lowers the damage doesn't match its question.";

const SPELL_DAMAGE_REDUCTION_ROLL_HOLE_PREFIX =
  "battle:spell-damage-reduction-roll";
const SOURCE_DAMAGE_ROLL_PENALTY_ROLL_HOLE_PREFIX =
  "battle:source-damage-roll-penalty-roll";
const SPELL_ATTACK_SEQUENCE_PART_DAMAGE_REDUCTION_ROLL_HOLE_PREFIX =
  "battle:spell:attack-sequence-part-damage-reduction-roll";

export function isSpellDamageReductionRollFill(
  fill: Extract<BattleFill, { readonly kind: "rolledDice" }>,
): boolean {
  return (
    fill.holeId.startsWith(SPELL_DAMAGE_REDUCTION_ROLL_HOLE_PREFIX) ||
    fill.holeId.startsWith(
      SPELL_ATTACK_SEQUENCE_PART_DAMAGE_REDUCTION_ROLL_HOLE_PREFIX,
    )
  );
}

export function isSourceDamageRollPenaltyRollFill(
  fill: Extract<BattleFill, { readonly kind: "rolledDice" }>,
): boolean {
  return fill.holeId.startsWith(SOURCE_DAMAGE_ROLL_PENALTY_ROLL_HOLE_PREFIX);
}

/** A die of Ray of Enfeeblement or Resistance that lowers some damage. */
export function isLoweringDieRollFill(
  fill: BattleFill,
): fill is BattleRolledDiceFill {
  return (
    fill.kind === "rolledDice" &&
    (isSpellDamageReductionRollFill(fill) ||
      isSourceDamageRollPenaltyRollFill(fill))
  );
}

export function sourceDamageRollPenaltyRollFillMatchesDamageRoll(
  fill: Extract<BattleFill, { readonly kind: "rolledDice" }>,
  damageRollHoleId: SourceDamageRollPenaltyRoll["damageRollHoleId"],
): boolean {
  return fill.holeId.endsWith(`:${damageRollHoleId}`);
}

export type SpellDamageReductionIdentity = Omit<
  SpellDamageReductionRoll,
  "amount"
>;

export function spellDamageReductionRollProtocolId(
  reduction: SpellDamageReductionIdentity,
): string {
  return [
    SPELL_DAMAGE_REDUCTION_ROLL_HOLE_PREFIX,
    reduction.effectRef,
    reduction.sourceProcedureRef,
    reduction.sourceCombatantId,
    reduction.targetId,
    reduction.damageType,
  ].join(":");
}

export function spellDamageReductionRollHole(
  reduction: SpellDamageReductionRoll,
): BattleSpellDamageReductionRollHole {
  const protocolId = spellDamageReductionRollProtocolId(reduction);
  return {
    kind: "rolledDice",
    holeId: holeId(protocolId),
    holeInstanceKey: holeInstanceKey(protocolId),
    label: "Resistance damage reduction (1d4)",
    spellDamageReduction: reduction,
  };
}

export function sourceDamageRollPenaltyRollProtocolId(
  penalty: Omit<SourceDamageRollPenaltyRoll, "amount">,
): string {
  return [
    SOURCE_DAMAGE_ROLL_PENALTY_ROLL_HOLE_PREFIX,
    penalty.effectRef,
    penalty.sourceProcedureRef,
    penalty.sourceCombatantId,
    penalty.affectedCombatantId,
    penalty.damageRollHoleId,
  ].join(":");
}

export function sourceDamageRollPenaltyRollHole(
  penalty: SourceDamageRollPenaltyRoll,
): BattleSourceDamageRollPenaltyRollHole {
  const protocolId = sourceDamageRollPenaltyRollProtocolId(penalty);
  return {
    kind: "rolledDice",
    holeId: holeId(protocolId),
    holeInstanceKey: holeInstanceKey(protocolId),
    label: "Source damage roll penalty (1d8)",
    sourceDamageRollPenalty: penalty,
  };
}

export function availableSpellDamageReduction(
  target: BattleCreatureState,
  damageByType: ReadonlyMap<DamageType, number>,
): SpellDamageReductionRoll | null {
  const available = availableSpellDamageReductionEffect(target, damageByType);
  if (available === null) {
    return null;
  }
  return spellDamageReductionRollForAvailable(target, available);
}

type AvailableSpellDamageReduction = {
  readonly effectIndex: number;
  readonly effect: Extract<
    BattleCreatureState["activeEffects"][number],
    { readonly kind: "spellDamageReduction" }
  >;
};

export type SpellDamageReductionConsumption =
  | { readonly kind: "none" }
  | {
      readonly kind: "spellDamageReduction";
      readonly identity: SpellDamageReductionIdentity;
    };

export function applySpellDamageReductionConsumption(
  target: BattleCreatureState,
  consumption: SpellDamageReductionConsumption,
): BattleCreatureState {
  if (consumption.kind === "none") {
    return target;
  }
  if (target.combatantId !== consumption.identity.targetId) {
    throw new Error(
      "Resolved spell damage reduction must belong to its application target.",
    );
  }
  const consumed = spellDamageReductionEffectForConsumption(
    target,
    consumption.identity,
  );
  if (consumed === null || consumed.effect.usedThisTurn) {
    return target;
  }
  return {
    ...target,
    activeEffects: target.activeEffects.map((candidate, index) =>
      index === consumed.effectIndex
        ? { ...consumed.effect, usedThisTurn: true }
        : candidate,
    ),
  };
}

function spellDamageReductionEffectForConsumption(
  target: BattleCreatureState,
  identity: SpellDamageReductionIdentity,
): AvailableSpellDamageReduction | null {
  const effectIndex = target.activeEffects.findIndex(
    (candidate) => candidate.effectRef === identity.effectRef,
  );
  const effect = target.activeEffects[effectIndex];
  if (
    effect?.kind !== "spellDamageReduction" ||
    effect.sourceProcedureRef !== identity.sourceProcedureRef ||
    effect.sourceCombatantId !== identity.sourceCombatantId ||
    effect.damageType !== identity.damageType
  ) {
    return null;
  }
  return { effectIndex, effect };
}

function spellDamageReductionRollForAvailable(
  target: BattleCreatureState,
  available: AvailableSpellDamageReduction,
): SpellDamageReductionRoll {
  return {
    ...spellDamageReductionIdentityForAvailable(target, available),
    amount: available.effect.amount,
  };
}

function spellDamageReductionIdentityForAvailable(
  target: BattleCreatureState,
  available: AvailableSpellDamageReduction,
): SpellDamageReductionIdentity {
  const { effect } = available;
  return {
    effectRef: effect.effectRef,
    sourceProcedureRef: effect.sourceProcedureRef,
    sourceCombatantId: effect.sourceCombatantId,
    targetId: target.combatantId,
    damageType: effect.damageType,
  };
}

function availableSpellDamageReductionEffect(
  target: BattleCreatureState,
  damageByType: ReadonlyMap<DamageType, number>,
): AvailableSpellDamageReduction | null {
  // A creature benefits from Resistance once per turn, whichever casting gave
  // it (spells.md:4632).
  if (
    target.activeEffects.some(
      (candidate) =>
        candidate.kind === "spellDamageReduction" && candidate.usedThisTurn,
    )
  ) {
    return null;
  }
  const effectIndex = target.activeEffects.findIndex(
    (candidate) =>
      candidate.kind === "spellDamageReduction" &&
      (damageByType.get(candidate.damageType) ?? 0) > 0,
  );
  const effect = target.activeEffects[effectIndex];
  return effect?.kind === "spellDamageReduction"
    ? { effectIndex, effect }
    : null;
}

export function availableSourceDamageRollPenalty(
  source: BattleCreatureState | undefined,
  damageByType: ReadonlyMap<DamageType, number>,
  damageRollHoleId: SourceDamageRollPenaltyRoll["damageRollHoleId"],
): SourceDamageRollPenaltyRoll | null {
  if (
    source === undefined ||
    [...damageByType.values()].reduce((total, amount) => total + amount, 0) <= 0
  ) {
    return null;
  }
  const effect = source.activeEffects.find(
    (candidate) => candidate.kind === "sourceDamageRollPenalty",
  );
  return effect?.kind === "sourceDamageRollPenalty"
    ? {
        effectRef: effect.effectRef,
        sourceProcedureRef: effect.sourceProcedureRef,
        sourceCombatantId: effect.sourceCombatantId,
        affectedCombatantId: source.combatantId,
        damageRollHoleId,
        amount: effect.amount,
      }
    : null;
}

export function spellDamageReductionRollForTarget(
  rolls: readonly Extract<BattleFill, { readonly kind: "rolledDice" }>[],
  target: BattleCreatureState,
  damageByType: ReadonlyMap<DamageType, number>,
  rollHoleForReduction: (
    reduction: SpellDamageReductionRoll,
  ) => BattleSpellDamageReductionRollHole = spellDamageReductionRollHole,
): Extract<BattleFill, { readonly kind: "rolledDice" }> | undefined {
  const reduction = availableSpellDamageReduction(target, damageByType);
  if (reduction === null) {
    return undefined;
  }
  const expectedHoleId = rollHoleForReduction(reduction).holeId;
  return rolls.find((roll) => roll.holeId === expectedHoleId);
}

export function sourceDamageRollPenaltyRollForDamageRoll(
  rolls: readonly Extract<BattleFill, { readonly kind: "rolledDice" }>[],
  source: BattleCreatureState | undefined,
  damageByType: ReadonlyMap<DamageType, number>,
  damageRollHoleId: SourceDamageRollPenaltyRoll["damageRollHoleId"],
): Extract<BattleFill, { readonly kind: "rolledDice" }> | undefined {
  const penalty = availableSourceDamageRollPenalty(
    source,
    damageByType,
    damageRollHoleId,
  );
  return penalty === null
    ? undefined
    : rolls.find(
        (roll) =>
          roll.holeId === sourceDamageRollPenaltyRollHole(penalty).holeId,
      );
}

export function sourceDamageRollPenaltyRollHoleForDamageRoll(
  source: BattleCreatureState | undefined,
  damageByType: ReadonlyMap<DamageType, number>,
  damageRollHoleId: SourceDamageRollPenaltyRoll["damageRollHoleId"],
): BattleSourceDamageRollPenaltyRollHole | null {
  const penalty = availableSourceDamageRollPenalty(
    source,
    damageByType,
    damageRollHoleId,
  );
  return penalty === null ? null : sourceDamageRollPenaltyRollHole(penalty);
}

export function unexpectedSourceDamageRollPenaltyRoll(
  rolls: readonly Extract<BattleFill, { readonly kind: "rolledDice" }>[],
  expectedHoles: readonly BattleSourceDamageRollPenaltyRollHole[],
): Extract<BattleFill, { readonly kind: "rolledDice" }> | undefined {
  const expectedHoleIds = new Set(expectedHoles.map((hole) => hole.holeId));
  return rolls.find((roll) => !expectedHoleIds.has(roll.holeId));
}

/** Applies the source's penalty die if it is among the rolls, else asks for it. */
export function applySourceDamageRollPenaltyFromRolls(
  source: BattleCreatureState | undefined,
  damageByType: ReadonlyMap<DamageType, number>,
  damageRollHoleId: SourceDamageRollPenaltyRoll["damageRollHoleId"],
  rolls: readonly Extract<BattleFill, { readonly kind: "rolledDice" }>[],
) {
  const roll = sourceDamageRollPenaltyRollForDamageRoll(
    rolls,
    source,
    damageByType,
    damageRollHoleId,
  );
  return {
    roll,
    result: applyAvailableSourceDamageRollPenalty(
      source,
      damageByType,
      damageRollHoleId,
      roll,
    ),
  };
}

/** Applies the target's Resistance die if it is among the rolls, else asks for it. */
export function applySpellDamageReductionFromRolls(
  target: BattleCreatureState,
  damageByType: ReadonlyMap<DamageType, number>,
  rolls: readonly Extract<BattleFill, { readonly kind: "rolledDice" }>[],
  rollHoleForReduction?: (
    reduction: SpellDamageReductionRoll,
  ) => BattleSpellDamageReductionRollHole,
) {
  const roll = spellDamageReductionRollForTarget(
    rolls,
    target,
    damageByType,
    rollHoleForReduction,
  );
  return {
    roll,
    result: applyAvailableSpellDamageReduction(
      target,
      damageByType,
      roll,
      rollHoleForReduction,
    ),
  };
}

export type DamageRollAdjustmentInvalid =
  | { readonly tag: "invalid"; readonly reason: "noMatchingEffect" }
  | {
      readonly tag: "invalid";
      readonly reason: "invalidDice";
      readonly message: string;
    };

export function damageRollAdjustmentRefusal(
  issue: DamageRollAdjustmentInvalid | { readonly tag: "needsHoles" },
  fallback: string,
): string {
  return issue.tag === "invalid" && issue.reason === "invalidDice"
    ? issue.message
    : fallback;
}

export const SPELL_DAMAGE_REDUCTION_MISMATCH =
  "Spell damage reduction roll does not match an unused matching damage-reduction spell effect.";

/**
 * The Resistance spell's die against one damage to the target, from the rolls
 * sent: the die taken off, a question for it, or a refusal. A die that this
 * damage does not ask for is refused, so it can't be lost.
 */
export function spellDamageReductionRollCheck(
  target: BattleCreatureState,
  damageByType: ReadonlyMap<DamageType, number>,
  rolls: readonly Extract<BattleFill, { readonly kind: "rolledDice" }>[],
):
  | (Extract<
      ReturnType<typeof applyAvailableSpellDamageReduction>,
      { readonly tag: "ok" }
    > & {
      readonly roll:
        | Extract<BattleFill, { readonly kind: "rolledDice" }>
        | undefined;
    })
  | Extract<
      ReturnType<typeof applyAvailableSpellDamageReduction>,
      { readonly tag: "needsHoles" }
    >
  | { readonly tag: "invalid"; readonly message: string } {
  const roll = spellDamageReductionRollForTarget(rolls, target, damageByType);
  if (rolls.some((candidate) => candidate !== roll))
    return { tag: "invalid", message: SPELL_DAMAGE_REDUCTION_MISMATCH };
  const reduction = applyAvailableSpellDamageReduction(
    target,
    damageByType,
    roll,
  );
  if (reduction.tag === "invalid")
    return {
      tag: "invalid",
      message: damageRollAdjustmentRefusal(
        reduction,
        SPELL_DAMAGE_REDUCTION_MISMATCH,
      ),
    };
  return reduction.tag === "ok" ? { ...reduction, roll } : reduction;
}

/** The Resistance dice sent for the creature's own wards, used or not. */
export function spellDamageReductionRollsForTarget(
  rolls: readonly Extract<BattleFill, { readonly kind: "rolledDice" }>[],
  target: BattleCreatureState,
): readonly Extract<BattleFill, { readonly kind: "rolledDice" }>[] {
  const holeIds = new Set(
    target.activeEffects.flatMap((effect) =>
      effect.kind === "spellDamageReduction"
        ? [
            spellDamageReductionRollProtocolId({
              effectRef: effect.effectRef,
              sourceProcedureRef: effect.sourceProcedureRef,
              sourceCombatantId: effect.sourceCombatantId,
              targetId: target.combatantId,
              damageType: effect.damageType,
            }),
          ]
        : [],
    ),
  );
  return rolls.filter((roll) => holeIds.has(String(roll.holeId)));
}

/**
 * The Resistance die of each creature that one spell damages at the same time
 * (spells.md:4632). A die that none of them asks for is refused.
 */
export function spellDamageReductionRollChecks(
  damages: readonly {
    readonly target: BattleCreatureState;
    readonly damageByType: ReadonlyMap<DamageType, number>;
  }[],
  rolls: readonly Extract<BattleFill, { readonly kind: "rolledDice" }>[],
):
  | {
      readonly tag: "ok";
      readonly reductions: readonly Extract<
        ReturnType<typeof spellDamageReductionRollCheck>,
        { readonly tag: "ok" }
      >[];
    }
  | Exclude<
      ReturnType<typeof spellDamageReductionRollCheck>,
      { readonly tag: "ok" }
    > {
  const owned = damages.map(({ target }) =>
    spellDamageReductionRollsForTarget(rolls, target),
  );
  if (rolls.some((roll) => !owned.some((mine) => mine.includes(roll))))
    return { tag: "invalid", message: SPELL_DAMAGE_REDUCTION_MISMATCH };
  const checks = damages.map(({ target, damageByType }, index) =>
    spellDamageReductionRollCheck(target, damageByType, owned[index] ?? []),
  );
  const invalid = checks.find((check) => check.tag === "invalid");
  if (invalid?.tag === "invalid") return invalid;
  const holes = checks.flatMap((check) =>
    check.tag === "needsHoles" ? [...check.holes] : [],
  );
  if (isReadonlyArrayNonEmpty(holes)) return { tag: "needsHoles", holes };
  return {
    tag: "ok",
    reductions: checks.flatMap((check) => (check.tag === "ok" ? [check] : [])),
  };
}

export function applyAvailableSpellDamageReduction(
  target: BattleCreatureState,
  damageByType: ReadonlyMap<DamageType, number>,
  roll: Extract<BattleFill, { readonly kind: "rolledDice" }> | undefined,
  rollHoleForReduction: (
    reduction: SpellDamageReductionRoll,
  ) => BattleSpellDamageReductionRollHole = spellDamageReductionRollHole,
):
  | {
      readonly tag: "ok";
      readonly target: BattleCreatureState;
      readonly damageByType: ReadonlyMap<DamageType, number>;
      readonly consumption: SpellDamageReductionConsumption;
    }
  | {
      readonly tag: "needsHoles";
      readonly holes: ReadonlyNonEmptyArray<BattleOrdinaryHole>;
    }
  | DamageRollAdjustmentInvalid {
  const available = availableSpellDamageReductionEffect(target, damageByType);
  if (roll === undefined) {
    if (available === null) {
      return {
        tag: "ok",
        target,
        damageByType,
        consumption: { kind: "none" },
      };
    }
    return {
      tag: "needsHoles",
      holes: [
        rollHoleForReduction(
          spellDamageReductionRollForAvailable(target, available),
        ),
      ],
    };
  }
  if (available === null) {
    return { tag: "invalid", reason: "noMatchingEffect" };
  }
  const reduction = spellDamageReductionRollForAvailable(target, available);
  const reductionHole = rollHoleForReduction(reduction);
  if (roll.holeId !== reductionHole.holeId) {
    return { tag: "invalid", reason: "noMatchingEffect" };
  }
  const validation = validateRolledDiceFillForDiceExpr(roll, {
    dice: reduction.amount.dice,
    dieSize: reduction.amount.dieSize,
  });
  if (validation !== null) {
    return { tag: "invalid", reason: "invalidDice", message: validation };
  }
  const rolledReduction = DieRollResult(rolledDiceTotal(roll.value));
  const reducedDamageByType = new Map(damageByType).set(
    reduction.damageType,
    Math.max(
      0,
      (damageByType.get(reduction.damageType) ?? 0) - Number(rolledReduction),
    ),
  );
  const activeEffects = target.activeEffects.map((candidate, index) =>
    index === available.effectIndex
      ? { ...available.effect, usedThisTurn: true }
      : candidate,
  );
  return {
    tag: "ok",
    target: { ...target, activeEffects },
    damageByType: reducedDamageByType,
    consumption: {
      kind: "spellDamageReduction",
      identity: spellDamageReductionIdentityForAvailable(target, available),
    },
  };
}

export function applyAvailableSourceDamageRollPenalty(
  source: BattleCreatureState | undefined,
  damageByType: ReadonlyMap<DamageType, number>,
  damageRollHoleId: SourceDamageRollPenaltyRoll["damageRollHoleId"],
  roll: Extract<BattleFill, { readonly kind: "rolledDice" }> | undefined,
  rollHoleForPenalty: (
    penalty: SourceDamageRollPenaltyRoll,
  ) => BattleSourceDamageRollPenaltyRollHole = sourceDamageRollPenaltyRollHole,
):
  | {
      readonly tag: "ok";
      readonly damageByType: ReadonlyMap<DamageType, number>;
    }
  | {
      readonly tag: "needsHoles";
      readonly holes: ReadonlyNonEmptyArray<BattleOrdinaryHole>;
    }
  | DamageRollAdjustmentInvalid {
  const penalty = availableSourceDamageRollPenalty(
    source,
    damageByType,
    damageRollHoleId,
  );
  const penaltyHole = penalty === null ? null : rollHoleForPenalty(penalty);
  if (roll === undefined) {
    return penalty === null
      ? { tag: "ok", damageByType }
      : { tag: "needsHoles", holes: [rollHoleForPenalty(penalty)] };
  }
  if (
    penalty === null ||
    penaltyHole === null ||
    roll.holeId !== penaltyHole.holeId
  ) {
    return { tag: "invalid", reason: "noMatchingEffect" };
  }
  const validation = validateRolledDiceFillForDiceExpr(roll, {
    dice: penalty.amount.dice,
    dieSize: penalty.amount.dieSize,
  });
  if (validation !== null) {
    return { tag: "invalid", reason: "invalidDice", message: validation };
  }
  const reducedEntries = entriesAfterProportionalDamageReduction(
    damageAmountByTypeMapEntries(damageByType),
    rolledDiceTotal(roll.value),
  );
  return {
    tag: "ok",
    damageByType: damageAmountByTypeEntriesToMap(reducedEntries),
  };
}

export function entriesAfterProportionalDamageReduction(
  entries: readonly DamageAmountByTypeEntry[],
  reduction: number,
): readonly DamageAmountByTypeEntry[] {
  const total = entries.reduce((sum, entry) => sum + entry.amount, 0);
  const totalReduction = Math.min(total, Math.max(0, reduction));
  if (total === 0 || totalReduction === 0) {
    return entries;
  }
  const allocations = entries.map((entry, index) => {
    const exact = (entry.amount * totalReduction) / total;
    const base = Math.floor(exact);
    return { index, base, remainder: exact - base };
  });
  const baseTotal = allocations.reduce(
    (sum, allocation) => sum + allocation.base,
    0,
  );
  const bonusIndexes = new Set(
    [...allocations]
      .sort(
        (left, right) =>
          right.remainder - left.remainder || left.index - right.index,
      )
      .slice(0, totalReduction - baseTotal)
      .map((allocation) => allocation.index),
  );
  return entries.map((entry, index) => ({
    ...entry,
    amount:
      entry.amount -
      (allocations[index]!.base + (bonusIndexes.has(index) ? 1 : 0)),
  }));
}

export function ongoingFeatureDamageModifier(
  state: BattleState,
  attacker: BattleCreatureState | undefined,
  attack: SupportedAttackActionOption,
): number {
  if (
    attacker === undefined ||
    (attack.kind !== "weapon" && attack.kind !== "unarmedStrike")
  ) {
    return 0;
  }
  return [
    ...activeOngoingFeatureOccurrencesForCombatant(state, attacker),
  ].reduce((total, [key]) => {
    const profile = ongoingFeatureProfileForSourceKey(attacker, key);
    if (profile === null) return total;
    return (
      total +
      profile.damageModifiers.reduce(
        (ongoingFeatureTotal, modifier) =>
          ongoingFeatureTotal +
          (ongoingFeatureDamageModifierApplies(modifier, attack)
            ? modifier.amount
            : 0),
        0,
      )
    );
  }, 0);
}

/**
 * The extra damage the attacker's active effects add to this hit: each spell
 * damage rider whose trigger fires for the hit (Divine Favor's "your attacks
 * with weapons"), and a size change's extra weapon damage.
 */
export function activeSpellWeaponDamageRiders(
  state: BattleState,
  attackerId: CombatantId,
  attack: SupportedAttackActionOption,
  target: AttackTargetKind,
  grantedBy: AttackGrant,
): readonly SpellAttackDamageComponent[] {
  const attacker = state.combatants.get(attackerId);
  if (attacker === undefined) {
    return [];
  }
  const facts = attackOutcomeFactsForAttack(
    state,
    attackerId,
    attack,
    target,
    grantedBy,
  );
  const spellWeaponDamageRiders = attacker.activeEffects.filter(
    (effect): effect is SpellWeaponDamageRider =>
      effect.kind === "spellWeaponDamageRider" &&
      attackOutcomeTriggerFires(effect.trigger, "attackHit", facts),
  );
  const sizeChangeEffect =
    attack.kind === "weapon" || attack.kind === "unarmedStrike"
      ? activeCreatureSizeChangeEffect(attacker)
      : null;
  const sizeChangeDamage: readonly SpellAttackDamageComponent[] =
    sizeChangeEffect === null
      ? []
      : [creatureSizeChangeAttackDamageComponent(sizeChangeEffect, attack)];
  return [...spellWeaponDamageRiders, ...sizeChangeDamage];
}

export function activeMarkedDamageRiderEffect(
  attacker: BattleCreatureState | undefined,
  effectRef: BattleEffectExecutionRef,
): SpellMarkedDamageRider | null {
  return (
    attacker?.activeEffects.find(
      (effect): effect is SpellMarkedDamageRider =>
        effect.kind === "spellMarkedDamageRider" &&
        effect.effectRef === effectRef,
    ) ?? null
  );
}

export function activeMarkedDamageRiders(
  attacker: BattleCreatureState | undefined,
  targetId: CombatantId,
): readonly SpellMarkedDamageRider[] {
  return (
    attacker?.activeEffects.filter(
      (effect): effect is SpellMarkedDamageRider =>
        effect.kind === "spellMarkedDamageRider" &&
        effect.targetCombatantId === targetId,
    ) ?? []
  );
}

export function ongoingFeatureDamageModifierApplies(
  modifier: OngoingFeatureDamageModifier,
  attack:
    | CharacterWeaponAttackActionOption
    | CharacterUnarmedStrikeActionOption,
): boolean {
  const ability =
    attack.kind === "weapon" ? attack.ability : attack.attackAbility;
  const abilityMatches =
    modifier.abilityFilter === undefined ||
    (ability !== "spellcasting" && modifier.abilityFilter.includes(ability));
  return (
    abilityMatches &&
    (modifier.weaponUsageFilter === undefined ||
      (attack.kind === "weapon" &&
        modifier.weaponUsageFilter === attack.weapon.usage))
  );
}

export function addDamageAmountForType(
  totals: ReadonlyMap<DamageType, number>,
  damageType: DamageType,
  amount: number,
): ReadonlyMap<DamageType, number> {
  return new Map(totals).set(
    damageType,
    (totals.get(damageType) ?? 0) + amount,
  );
}

export function damageAmountByTypeAfterTargetAdjustments(
  state: BattleState,
  target: BattleCreatureState,
  damageByType: ReadonlyMap<DamageType, number>,
): number {
  return damageTakenByTarget(state, target, damageByType).damageAmount;
}

/**
 * The damage with each curse's extra damage added to it, for a creature the
 * rest of the damage damages: a creature immune to all of it takes no extra
 * damage either (ASSUMPTIONS.md A130).
 */
export function damageByTypeWithCurseDamage(
  state: BattleState,
  damageByType: ReadonlyMap<DamageType, number>,
  curseDamage: readonly SpellCurseDamage[],
): ReadonlyMap<DamageType, number> {
  return curseDamage.reduce((totals, { targetId, damageType, amount }) => {
    const target = state.combatants.get(targetId);
    return target !== undefined &&
      damageAmountByTypeAfterTargetAdjustments(state, target, damageByType) > 0
      ? addDamageAmountForType(totals, damageType, amount)
      : totals;
  }, damageByType);
}

/** The damage a creature takes, after its Immunities and Resistances. */
export type DamageTaken = {
  readonly damageAmount: number;
  /** The types some of the damage is of. */
  readonly damageTypes: readonly DamageType[];
};

export const NO_DAMAGE_TAKEN: DamageTaken = {
  damageAmount: 0,
  damageTypes: [],
};

export function damageTakenByTarget(
  state: BattleState,
  target: BattleCreatureState,
  damageByType: ReadonlyMap<DamageType, number>,
): DamageTaken {
  return damageSharedWithHeldCreature(
    state,
    target,
    damageTaken(damageByTypeAfterDefenses(state, target, damageByType)),
  );
}

/** The same adjusted components supply both HP damage and a hit's linked effects. */
export function damageTakenWithLinkedAmount(
  state: BattleState,
  target: BattleCreatureState,
  damageByType: ReadonlyMap<DamageType, number>,
  linkedType: DamageType,
): { readonly taken: DamageTaken; readonly linked: number } {
  const adjusted = damageByTypeAfterDefenses(state, target, damageByType);
  return {
    taken: damageSharedWithHeldCreature(state, target, damageTaken(adjusted)),
    linked: damageAmountSharedWithHeldCreature(
      state,
      target,
      adjusted.get(linkedType) ?? 0,
    ),
  };
}

function damageByTypeAfterDefenses(
  state: BattleState,
  target: BattleCreatureState,
  damageByType: ReadonlyMap<DamageType, number>,
): ReadonlyMap<DamageType, number> {
  return new Map(
    [...damageByType].map(([damageType, amount]) => [
      damageType,
      damageAmountAfterDefenses(state, target, amount, damageType),
    ]),
  );
}

function damageTaken(
  adjustedByType: ReadonlyMap<DamageType, number>,
): DamageTaken {
  const taken = [...adjustedByType].filter(([, amount]) => amount > 0);
  return {
    damageAmount: taken.reduce((total, [, amount]) => total + amount, 0),
    damageTypes: taken.map(([damageType]) => damageType),
  };
}

/** The whole damage is halved once, not each of its types. */
function damageSharedWithHeldCreature(
  state: BattleState,
  target: BattleCreatureState,
  taken: DamageTaken,
): DamageTaken {
  const damageAmount = damageAmountSharedWithHeldCreature(
    state,
    target,
    taken.damageAmount,
  );
  return damageAmount === 0 ? NO_DAMAGE_TAKEN : { ...taken, damageAmount };
}

/** What the target takes of damage of one type. */
export function damageAmountAfterTargetAdjustments(
  state: BattleState,
  target: BattleCreatureState,
  amount: number,
  damageType: DamageType,
): number {
  return damageTakenByTarget(state, target, new Map([[damageType, amount]]))
    .damageAmount;
}

/**
 * The damage taken by a monster that shares it with the creature it holds, a
 * Cloaker or an Animated Rug: half of it, which that creature takes too.
 * RAW: monsters-A-Z.md, Cloaker, "Attach": "the cloaker halves the damage it
 * takes (round down), and the target takes the same amount of damage." The same
 * amount is read as the halved one (ASSUMPTIONS A154).
 */
function damageAmountSharedWithHeldCreature(
  state: BattleState,
  target: BattleCreatureState,
  amount: number,
): number {
  return heldCreaturesSharingDamage(state, target.combatantId).length === 0
    ? amount
    : Math.floor(amount / 2);
}

function damageAmountAfterDefenses(
  state: BattleState,
  target: BattleCreatureState,
  amount: number,
  damageType: DamageType,
): number {
  if (combatantHasDamageImmunity(state, target, damageType)) return 0;
  const afterResistance = combatantHasDamageResistance(
    state,
    target,
    damageType,
  )
    ? Math.floor(amount / 2)
    : amount;

  return target.origin.kind === "statBlock" &&
    target.origin.mechanics.vulnerabilities.includes(damageType)
    ? afterResistance * 2
    : afterResistance;
}

function combatantHasDamageImmunity(
  state: BattleState,
  target: BattleCreatureState,
  damageType: DamageType,
): boolean {
  return (
    (target.origin.kind === "statBlock" &&
      target.origin.mechanics.immunities.damageTypes.includes(damageType)) ||
    wornItemsPreventDamageType(state, target, damageType) ||
    soundlessAreaPreventsDamageType(state, target.combatantId, damageType)
  );
}

function statBlockOrEffectResistsDamageType(
  target: BattleCreatureState,
  damageType: DamageType,
): boolean {
  return (
    (target.origin.kind === "statBlock" &&
      target.origin.mechanics.resistances.includes(damageType)) ||
    target.activeEffects.some(
      (effect) =>
        effect.kind === "damageResistance" && effect.damageType === damageType,
    )
  );
}

/**
 * Whether the creature has Resistance to the damage type. RAW:
 * rules-glossary.md, "Petrified": "You have Resistance to all damage."
 */
export function combatantHasDamageResistance(
  state: BattleState,
  target: BattleCreatureState,
  damageType: DamageType,
): boolean {
  return (
    statBlockOrEffectResistsDamageType(target, damageType) ||
    hasCondition(combatantConditions(state, target), "petrified") ||
    combatantHasLinkedDefenseResistanceDamageShareResistance(target) ||
    characterExecutionGrantsPassiveDamageResistance(target, damageType) ||
    emanationAuraResistsDamageType(state, target.combatantId, damageType) ||
    wornItemsResistDamageType(state, target, damageType) ||
    heldItemResistsDamageType(state, target, damageType) ||
    [...activeOngoingFeatureOccurrencesForCombatant(state, target)].some(
      ([key]) =>
        ongoingFeatureProfileForSourceKey(target, key)?.resistances.includes(
          damageType,
        ) === true,
    )
  );
}

function characterExecutionGrantsPassiveDamageResistance(
  target: BattleCreatureState,
  damageType: DamageType,
): boolean {
  return (
    target.origin.kind === "character" &&
    target.origin.execution.procedureBindings.some((binding) => {
      const procedure = binding.procedure;
      return (
        procedure.kind === "unitSupportProfile" &&
        typeof procedure.execution === "object" &&
        procedure.execution.kind === "passiveDamageResistance" &&
        procedure.execution.resistance.damageType.value === damageType
      );
    })
  );
}

/**
 * A spell's damage after its caster's Ray of Enfeeblement 1d8 (spells.md:4499)
 * and the target's Resistance die (spells.md:4632), with `afterPenalty` (a
 * save's halving, curses) between them. The penalized roll comes back too.
 */
export function spellDamageAfterLoweringDice(stage: {
  readonly damageSource: BattleCreatureState | undefined;
  readonly target: BattleCreatureState;
  readonly spellDamageByType: ReadonlyMap<DamageType, number>;
  readonly damageRollHoleId: SourceDamageRollPenaltyRoll["damageRollHoleId"];
  readonly sourceDamageRollPenaltyRoll:
    | Extract<BattleFill, { readonly kind: "rolledDice" }>
    | undefined;
  readonly spellDamageReductionRolls: readonly Extract<
    BattleFill,
    { readonly kind: "rolledDice" }
  >[];
  readonly afterPenalty?: (
    damageByType: ReadonlyMap<DamageType, number>,
  ) => ReadonlyMap<DamageType, number>;
  /** A later damage of the spell checks the dice this damage leaves. */
  readonly laterDamageChecksTheRest?: true;
}):
  | (Extract<
      ReturnType<typeof spellDamageReductionRollCheck>,
      { readonly tag: "ok" }
    > & {
      readonly sourcePenaltyDamageByType: ReadonlyMap<DamageType, number>;
    })
  | Exclude<
      ReturnType<typeof spellDamageReductionRollCheck>,
      { readonly tag: "ok" }
    > {
  const sourcePenalty = applyAvailableSourceDamageRollPenalty(
    stage.damageSource,
    stage.spellDamageByType,
    stage.damageRollHoleId,
    stage.sourceDamageRollPenaltyRoll,
  );
  if (sourcePenalty.tag === "needsHoles") return sourcePenalty;
  if (sourcePenalty.tag === "invalid")
    return {
      tag: "invalid",
      message: damageRollAdjustmentRefusal(
        sourcePenalty,
        "Source damage roll penalty does not match an active source-side damage penalty.",
      ),
    };
  const damageByType =
    stage.afterPenalty?.(sourcePenalty.damageByType) ??
    sourcePenalty.damageByType;
  const ownRoll = spellDamageReductionRollForTarget(
    stage.spellDamageReductionRolls,
    stage.target,
    damageByType,
  );
  const reduction = spellDamageReductionRollCheck(
    stage.target,
    damageByType,
    stage.laterDamageChecksTheRest === true
      ? [ownRoll].filter((roll) => roll !== undefined)
      : stage.spellDamageReductionRolls,
  );
  return reduction.tag === "ok"
    ? { ...reduction, sourcePenaltyDamageByType: sourcePenalty.damageByType }
    : reduction;
}
