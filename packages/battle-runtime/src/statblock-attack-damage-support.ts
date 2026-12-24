// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-DAMAGE-PROCEDURE-001
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.attack-procedure
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.druid-wild-shape-known-form
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.ATTACK_PROCEDURE BATTLE.STAT_BLOCK.MELEE_OR_RANGED_ATTACK BATTLE.STAT_BLOCK.STRAIGHT_MOVEMENT_RIDER BATTLE.STAT_BLOCK.ALTERNATIVE_DAMAGE
import { optionalProperty } from "./optional-property.ts";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type {
  CreatureAttackRollMechanics,
  DiceExpr,
} from "@dnd/surface/surface/types";
import { Brand, Result, Match } from "effect";
import type {
  FixedStatBlockDamageAmount,
  SelectedStatBlockAttackDamage,
  SelectedStatBlockAttackDamageComponent,
  SelectedStatBlockAttackDamageComponents,
  SelectedStatBlockAttackRollMechanics,
  StatBlockAttackDamage,
  StatBlockAttackDamageComponent,
  SupportedCreatureAttackRollMechanics,
  SupportedStatBlockAttackEffect,
} from "./battle-action-options.ts";
import { statBlockAttackDamageSelectionForDamage } from "./battle-action-options.ts";
import {
  supportedStatBlockAttackHitConditionRiderEffect,
  supportedStatBlockAttackHitConditionRiders,
} from "./statblock-attack-hit-condition-support.ts";
import {
  statBlockAttackHitEffectIsHitPointMaximumDecrease,
  supportedStatBlockAttackHitPointMaximumDecreases,
} from "./statblock-attack-hit-point-maximum-support.ts";
import {
  statBlockAttackHitEffectIsGrapple,
  supportedStatBlockAttackGrappleRiders,
} from "./statblock-attack-grapple-support.ts";
import {
  statBlockAttackHitEffectIsStraightMovementRider,
  statBlockAttackStraightMovementRider,
  supportedStatBlockAttackStraightMovementRiderEffects,
} from "./statblock-attack-straight-movement-support.ts";
import {
  statBlockAttackHitEffectIsMovementOrNextAttackRider,
  supportedStatBlockAttackMovementAndNextAttackRiders,
} from "./statblock-attack-forced-movement-support.ts";
import {
  statBlockAttackHitEffectIsAttach,
  supportedStatBlockAttackAttachRiders,
} from "./statblock-attack-attachment-support.ts";
import {
  statBlockAttackHitEffectIsStartBurning,
  supportedStatBlockAttackBurningRiders,
} from "./statblock-attack-burning-support.ts";
import {
  statBlockAttackHitEffectIsLimit,
  supportedStatBlockAttackLimitRiders,
} from "./statblock-attack-limit-support.ts";
import {
  statBlockAttackHitEffectIsSavingThrow,
  supportedStatBlockAttackSavingThrowRiders,
} from "./statblock-attack-saving-throw-support.ts";
import {
  statBlockAttackHitEffectIsTimedCondition,
  supportedStatBlockAttackTimedConditionRiders,
} from "./statblock-attack-timed-condition-support.ts";
import { supportedStatBlockAttackAlternativeDamage } from "./statblock-attack-alternative-damage-support.ts";
import {
  statBlockAdvantageBonusDamageComponentRef,
  statBlockAlternativeDamageComponentRef,
  statBlockStraightMovementBonusDamageComponentRef,
  statBlockAttackDamageComponentRefsMatchSelectionRoles,
  parseStatBlockBaseDamageComponentOrdinal,
  statBlockBaseDamageComponentRef,
  statBlockAttackDamageSelectionKey,
  STAT_BLOCK_DAMAGE_COMPONENT_NOTATIONS,
  type StatBlockAttackDamageComponentRef,
  type StatBlockDamageComponentNotation,
} from "./stat-block-attack-damage-selection.ts";

type CreatureAttackHitEffects = Pick<CreatureAttackRollMechanics, "onHit">;

type SupportedStatBlockAttackDamageEffect =
  | {
      readonly kind: "base";
      readonly component: UnreferencedStatBlockAttackDamageComponent;
    }
  | {
      readonly kind: "advantageBonus";
      readonly component: UnreferencedStatBlockAttackDamageComponent;
    };

type UnreferencedStatBlockAttackDamageComponent =
  | Omit<
      Extract<StatBlockAttackDamageComponent, { readonly expr: DiceExpr }>,
      "componentRef"
    >
  | Omit<
      Extract<StatBlockAttackDamageComponent, { readonly static: number }>,
      "componentRef"
    >;

type SupportedStatBlockAdvantageBonusDamage =
  | { readonly kind: "absent" }
  | {
      readonly kind: "present";
      readonly component: UnreferencedStatBlockAttackDamageComponent & {
        readonly componentRef: typeof statBlockAdvantageBonusDamageComponentRef;
      };
    }
  | { readonly kind: "unsupported" };

const selectedStatBlockAttackDamage =
  Brand.nominal<SelectedStatBlockAttackDamage>();

export function parseSelectedStatBlockAttackDamage(
  damage: SelectedStatBlockAttackDamageComponents,
) {
  return selectedStatBlockAttackDamageHasCanonicalComponentRefs(damage)
    ? Result.succeed(selectedStatBlockAttackDamage(damage))
    : Result.fail({
        kind: "nonCanonicalStatBlockAttackDamageRoles",
      } as const);
}

export function supportedStatBlockAttackDamage(
  attack: SupportedCreatureAttackRollMechanics,
): StatBlockAttackDamage;
export function supportedStatBlockAttackDamage(
  attack: CreatureAttackHitEffects,
): StatBlockAttackDamage | null;
export function supportedStatBlockAttackDamage(
  attack: CreatureAttackHitEffects,
): StatBlockAttackDamage | null {
  const effects = supportedStatBlockAttackDamageEffects(attack);
  if (effects === null) return null;
  const baseComponents = referencedStatBlockBaseDamageComponents(effects);
  if (baseComponents === null) return null;
  const alternative = supportedStatBlockAttackAlternativeDamage(attack.onHit);
  if (alternative === null) return null;
  if (alternative !== undefined) {
    return {
      baseComponents,
      alternative: {
        when: alternative.when,
        component: withStatBlockDamageComponentRef(
          statBlockDamageComponent(
            alternative.amount,
            baseComponents[0].damageType,
          ),
          statBlockAlternativeDamageComponentRef,
        ),
      },
    };
  }
  const straightMovementBonus =
    supportedStatBlockStraightMovementBonusDamage(attack);
  if (straightMovementBonus !== undefined) {
    return { baseComponents, straightMovementBonus };
  }
  const advantageBonus = supportedStatBlockAdvantageBonusDamage(
    effects,
    baseComponents[0].damageType,
  );
  return Match.value(advantageBonus).pipe(
    Match.when({ kind: "absent" }, () => ({ baseComponents })),
    Match.when({ kind: "present" }, ({ component }) => ({
      baseComponents,
      advantageBonus: component,
    })),
    Match.when({ kind: "unsupported" }, () => null),
    Match.exhaustive,
  );
}

function supportedStatBlockAttackDamageEffects(
  attack: CreatureAttackHitEffects,
): readonly SupportedStatBlockAttackDamageEffect[] | null {
  const effects: SupportedStatBlockAttackDamageEffect[] = [];
  for (const effect of attack.onHit) {
    const parsed = supportedStatBlockAttackDamageEffect(effect);
    if (parsed === null) {
      if (statBlockAttackHitEffectIsRider(effect)) continue;
      return null;
    }
    effects.push(parsed);
  }
  return effects;
}

/**
 * The extra damage of the hit's straight-movement rider. Its rider follows
 * base damage alone, so it never stands beside an Advantage bonus.
 */
function supportedStatBlockStraightMovementBonusDamage(
  attack: CreatureAttackHitEffects,
): StatBlockAttackDamageComponent | undefined {
  const extraDamage =
    supportedStatBlockAttackStraightMovementRiderEffects(attack)?.[0]
      ?.extraDamage;
  return extraDamage === undefined
    ? undefined
    : withStatBlockDamageComponentRef(
        statBlockDamageComponent(extraDamage.amount, extraDamage.damageType),
        statBlockStraightMovementBonusDamageComponentRef,
      );
}

/**
 * A supported hit effect that follows the damage: a size-gated condition, a
 * drain, a straight-movement rider, a grapple, a condition for a time, a push
 * or pull, Advantage or Disadvantage on a next attack roll, a saving throw, a
 * limit on Reactions or Speed, a fire it starts, or an attachment. The
 * attack's damage walk skips it, and attack admission accepts it.
 */
export function statBlockAttackHitEffectIsRider(
  effect: CreatureAttackRollMechanics["onHit"][number],
): boolean {
  return (
    supportedStatBlockAttackHitConditionRiderEffect(effect) !== null ||
    riderGuards.some((isRider) => isRider(effect))
  );
}

/**
 * The saved session's descriptor is generated from the supported effect types,
 * so a rider missing from them makes every save with it unreadable. This type
 * refuses such a rider.
 */
const riderGuards: readonly ((
  effect: CreatureAttackRollMechanics["onHit"][number],
) => effect is SupportedStatBlockAttackEffect)[] = [
  statBlockAttackHitEffectIsHitPointMaximumDecrease,
  statBlockAttackHitEffectIsStraightMovementRider,
  statBlockAttackHitEffectIsGrapple,
  statBlockAttackHitEffectIsTimedCondition,
  statBlockAttackHitEffectIsMovementOrNextAttackRider,
  statBlockAttackHitEffectIsSavingThrow,
  statBlockAttackHitEffectIsLimit,
  statBlockAttackHitEffectIsStartBurning,
  statBlockAttackHitEffectIsAttach,
];

function referencedStatBlockBaseDamageComponents(
  effects: readonly SupportedStatBlockAttackDamageEffect[],
): ReadonlyNonEmptyArray<StatBlockAttackDamageComponent> | null {
  const unreferencedBaseComponents = nonEmpty(
    effects.flatMap((effect) =>
      effect.kind === "base" ? [effect.component] : [],
    ),
  );
  if (unreferencedBaseComponents === null) {
    return null;
  }
  const referencedBaseComponents = Result.all(
    unreferencedBaseComponents.map((component, index) =>
      Result.map(
        parseStatBlockBaseDamageComponentOrdinal(index + 1),
        (ordinal) =>
          withStatBlockDamageComponentRef(
            component,
            statBlockBaseDamageComponentRef(ordinal),
          ),
      ),
    ),
  );
  if (Result.isFailure(referencedBaseComponents)) {
    return null;
  }
  const baseComponents = nonEmpty(referencedBaseComponents.success);
  if (baseComponents === null) {
    return null;
  }
  return baseComponents;
}

function supportedStatBlockAdvantageBonusDamage(
  effects: readonly SupportedStatBlockAttackDamageEffect[],
  baseDamageType: StatBlockAttackDamageComponent["damageType"],
): SupportedStatBlockAdvantageBonusDamage {
  const advantageBonuses = effects.flatMap((effect) =>
    effect.kind === "advantageBonus" ? [effect.component] : [],
  );
  if (advantageBonuses.length > 1) {
    return { kind: "unsupported" };
  }
  const unreferencedAdvantageBonus = advantageBonuses[0];
  if (unreferencedAdvantageBonus === undefined) return { kind: "absent" };
  const advantageBonus = withStatBlockDamageComponentRef(
    unreferencedAdvantageBonus,
    statBlockAdvantageBonusDamageComponentRef,
  );
  if (advantageBonus.damageType !== baseDamageType)
    return { kind: "unsupported" };
  const advantageBonusIndex = effects.findIndex(
    (effect) => effect.kind === "advantageBonus",
  );
  if (advantageBonusIndex > 0 && advantageBonusIndex < effects.length - 1) {
    return { kind: "unsupported" };
  }
  return { kind: "present", component: advantageBonus };
}

function supportedStatBlockAttackDamageEffect(
  effect: CreatureAttackRollMechanics["onHit"][number],
): SupportedStatBlockAttackDamageEffect | null {
  const base = supportedStatBlockBaseDamageEffect(effect);
  if (base !== null) {
    return { kind: "base", component: base };
  }
  const advantageBonus = supportedStatBlockAdvantageBonusDamageEffect(effect);
  return advantageBonus === null
    ? null
    : { kind: "advantageBonus", component: advantageBonus };
}

/**
 * The individual damage branch used by the complete attack support profile.
 * Keeping this next to the selected-damage projection prevents admission and
 * projection from growing separate effect-shape allowlists.
 */
export function statBlockAttackDamageEffectIsSupported(
  effect: CreatureAttackRollMechanics["onHit"][number],
): boolean {
  return supportedStatBlockAttackDamageEffect(effect) !== null;
}

function supportedStatBlockBaseDamageEffect(
  effect: CreatureAttackRollMechanics["onHit"][number],
): UnreferencedStatBlockAttackDamageComponent | null {
  if (
    (effect.kind !== "damage" && effect.kind !== "damage_with_alternative") ||
    effect.amount.kind !== "fixed" ||
    typeof effect.damageType !== "string"
  ) {
    return null;
  }
  return statBlockDamageComponent(effect.amount, effect.damageType);
}

function supportedStatBlockAdvantageBonusDamageEffect(
  effect: CreatureAttackRollMechanics["onHit"][number],
): UnreferencedStatBlockAttackDamageComponent | null {
  if (
    effect.kind !== "conditional_bonus_damage" ||
    effect.when.kind !== "attack_roll_had_advantage" ||
    effect.amount.kind !== "fixed" ||
    typeof effect.damageType !== "string"
  ) {
    return null;
  }
  return statBlockDamageComponent(effect.amount, effect.damageType);
}

function statBlockDamageComponent(
  amount: FixedStatBlockDamageAmount,
  damageType: StatBlockAttackDamageComponent["damageType"],
): UnreferencedStatBlockAttackDamageComponent {
  if (!("expr" in amount)) return { static: amount.static, damageType };
  const staticDamage = printedStatBlockDamageAmount(amount);
  return {
    expr: amount.expr,
    ...optionalProperty("static", staticDamage),
    damageType,
  };
}

function printedStatBlockDamageAmount(amount: {
  readonly kind: "fixed";
  readonly expr: DiceExpr;
  readonly static?: number;
}): number | undefined {
  return "static" in amount && typeof amount.static === "number"
    ? amount.static
    : undefined;
}

export function selectedStatBlockAttackRollOptions(
  attack: SupportedCreatureAttackRollMechanics,
): readonly SelectedStatBlockAttackRollMechanics[] {
  const damage = supportedStatBlockAttackDamage(attack);
  const [conditionRider] = supportedStatBlockAttackHitConditionRiders(attack);
  const [hitPointMaximumDecrease] =
    supportedStatBlockAttackHitPointMaximumDecreases(attack);
  const [straightMovementRider] =
    supportedStatBlockAttackStraightMovementRiderEffects(attack).map(
      statBlockAttackStraightMovementRider,
    );
  const [grappleRider] = supportedStatBlockAttackGrappleRiders(attack);
  const timedConditionRiders = nonEmpty(
    supportedStatBlockAttackTimedConditionRiders(attack),
  );
  const forcedMovementRiders =
    supportedStatBlockAttackMovementAndNextAttackRiders(attack);
  const [savingThrowRider] = supportedStatBlockAttackSavingThrowRiders(attack);
  const [limitRider] = supportedStatBlockAttackLimitRiders(attack);
  const [burningRider] = supportedStatBlockAttackBurningRiders(attack);
  const [attachRider] = supportedStatBlockAttackAttachRiders(attack);
  return selectedStatBlockAttackDamageOptions(damage).flatMap(
    (selectedDamage): readonly SelectedStatBlockAttackRollMechanics[] => {
      const onHit = {
        damage: selectedDamage,
        ...optionalProperty("conditionRider", conditionRider),
        ...optionalProperty("straightMovementRider", straightMovementRider),
        ...optionalProperty("grappleRider", grappleRider),
        ...optionalProperty(
          "timedConditionRiders",
          timedConditionRiders ?? undefined,
        ),
        ...forcedMovementRiders,
        ...optionalProperty("savingThrowRider", savingThrowRider),
        ...optionalProperty("limitRider", limitRider),
        ...optionalProperty("burningRider", burningRider),
        ...optionalProperty("attachRider", attachRider),
        ...optionalProperty("hitPointMaximumDecrease", hitPointMaximumDecrease),
      };
      const common = {
        attackAbility: attack.attackAbility,
        attackBonus: attack.attackBonus,
        ...optionalProperty("advantageWhen", attack.advantageWhen),
        onHit,
      };
      return Match.value(attack).pipe(
        Match.when({ attackType: "melee" }, (meleeAttack) => [
          {
            ...common,
            attackType: meleeAttack.attackType,
            reachFeet: meleeAttack.reachFeet,
          },
        ]),
        Match.when({ attackType: "ranged" }, (rangedAttack) => [
          {
            ...common,
            attackType: rangedAttack.attackType,
            rangeFeet: rangedAttack.rangeFeet,
            ...optionalProperty("ammunition", rangedAttack.ammunition),
          },
        ]),
        Match.when({ attackType: "melee_or_ranged" }, (eitherAttack) => [
          {
            ...common,
            attackType: "melee" as const,
            reachFeet: eitherAttack.reachFeet,
          },
          {
            ...common,
            attackType: "ranged" as const,
            rangeFeet: eitherAttack.rangeFeet,
          },
        ]),
        Match.exhaustive,
      );
    },
  );
}

export function selectedStatBlockAttackDamageOptions(
  damage: StatBlockAttackDamage,
): readonly SelectedStatBlockAttackDamage[] {
  const [firstBaseComponent, ...remainingBaseComponents] =
    damage.baseComponents;
  const firstComponentOptions =
    selectedStatBlockDamageComponentOptions(firstBaseComponent);
  const baseOptions = remainingBaseComponents.reduce<
    readonly ReadonlyNonEmptyArray<SelectedStatBlockAttackDamageComponent>[]
  >(
    (options, component) =>
      options.flatMap((baseOption) =>
        selectedStatBlockDamageComponentOptions(component).map(
          (
            selectedComponent,
          ): ReadonlyNonEmptyArray<SelectedStatBlockAttackDamageComponent> => [
            ...baseOption,
            selectedComponent,
          ],
        ),
      ),
    firstComponentOptions.map((component) => [component]),
  );
  const options: readonly SelectedStatBlockAttackDamageComponents[] =
    baseOptions.flatMap((baseComponents) =>
      selectedStatBlockConditionalDamageOptions(damage).map((conditional) => ({
        baseComponents,
        ...conditional,
      })),
    );
  return deduplicatedSelectedStatBlockAttackDamageOptions(
    options.flatMap((option) => {
      const parsed = parseSelectedStatBlockAttackDamage(option);
      return Result.isSuccess(parsed) ? [parsed.success] : [];
    }),
  );
}

/** The notations offered for the attack's one conditional component, if any. */
function selectedStatBlockConditionalDamageOptions({
  advantageBonus,
  straightMovementBonus,
  alternative,
}: StatBlockAttackDamage): readonly Omit<
  SelectedStatBlockAttackDamageComponents,
  "baseComponents"
>[] {
  if (advantageBonus !== undefined) {
    return selectedStatBlockDamageComponentOptions(advantageBonus).map(
      (component) => ({ advantageBonus: component }),
    );
  }
  if (straightMovementBonus !== undefined) {
    return selectedStatBlockDamageComponentOptions(straightMovementBonus).map(
      (component) => ({ straightMovementBonus: component }),
    );
  }
  if (alternative !== undefined) {
    return selectedStatBlockDamageComponentOptions(alternative.component).map(
      (component) => ({ alternative: { when: alternative.when, component } }),
    );
  }
  return [{}];
}

function deduplicatedSelectedStatBlockAttackDamageOptions(
  options: readonly SelectedStatBlockAttackDamage[],
): readonly SelectedStatBlockAttackDamage[] {
  const seenSelectionKeys = new Set<string>();
  return options.filter((option) => {
    const selectionKey = statBlockAttackDamageSelectionKey(
      statBlockAttackDamageSelectionForDamage(option),
    );
    if (seenSelectionKeys.has(selectionKey)) return false;
    seenSelectionKeys.add(selectionKey);
    return true;
  });
}

function selectedStatBlockDamageComponentOptions(
  component: StatBlockAttackDamageComponent,
): readonly SelectedStatBlockAttackDamageComponent[] {
  const notations: readonly StatBlockDamageComponentNotation[] =
    STAT_BLOCK_DAMAGE_COMPONENT_NOTATIONS.filter((notation) =>
      Match.value(notation).pipe(
        Match.when(
          "rolled",
          () => "expr" in component && component.expr.dice > 0,
        ),
        Match.when("static", () => component.static !== undefined),
        Match.exhaustive,
      ),
    );
  return notations.flatMap((notation) => {
    const selected = selectedStatBlockDamageComponent(component, notation);
    return selected === null ? [] : [selected];
  });
}

function selectedStatBlockDamageComponent(
  component: StatBlockAttackDamageComponent,
  notation: StatBlockDamageComponentNotation,
): SelectedStatBlockAttackDamageComponent | null {
  return Match.value(notation).pipe(
    Match.when("static", () =>
      component.static === undefined
        ? null
        : {
            kind: "fixed" as const,
            componentRef: component.componentRef,
            amount: component.static,
            damageType: component.damageType,
          },
    ),
    Match.when("rolled", () =>
      "expr" in component && component.expr.dice > 0
        ? {
            kind: "rolled" as const,
            componentRef: component.componentRef,
            expr: component.expr,
            damageType: component.damageType,
          }
        : null,
    ),
    Match.exhaustive,
  );
}

export function selectedStatBlockAttackDamageHasCanonicalComponentRefs(
  damage: SelectedStatBlockAttackDamageComponents,
): boolean {
  const { advantageBonus, straightMovementBonus } = damage;
  const alternative = damage.alternative?.component;
  const [firstBaseComponent, ...remainingBaseComponents] =
    damage.baseComponents;
  return (
    componentFillsItsOwnRole(
      advantageBonus,
      statBlockAdvantageBonusDamageComponentRef,
    ) &&
    componentFillsItsOwnRole(
      straightMovementBonus,
      statBlockStraightMovementBonusDamageComponentRef,
    ) &&
    componentFillsItsOwnRole(
      alternative,
      statBlockAlternativeDamageComponentRef,
    ) &&
    statBlockAttackDamageComponentRefsMatchSelectionRoles([
      firstBaseComponent.componentRef,
      ...remainingBaseComponents.map(({ componentRef }) => componentRef),
      ...(advantageBonus === undefined ? [] : [advantageBonus.componentRef]),
      ...(straightMovementBonus === undefined
        ? []
        : [straightMovementBonus.componentRef]),
      ...(alternative === undefined ? [] : [alternative.componentRef]),
    ])
  );
}

function componentFillsItsOwnRole(
  component: SelectedStatBlockAttackDamageComponent | undefined,
  { kind }: StatBlockAttackDamageComponentRef,
): boolean {
  return component === undefined || component.componentRef.kind === kind;
}

function withStatBlockDamageComponentRef<
  ComponentRef extends StatBlockAttackDamageComponentRef,
>(
  component: UnreferencedStatBlockAttackDamageComponent,
  componentRef: ComponentRef,
): UnreferencedStatBlockAttackDamageComponent & {
  readonly componentRef: ComponentRef;
} {
  return { ...component, componentRef };
}

function nonEmpty<T>(values: readonly T[]): ReadonlyNonEmptyArray<T> | null {
  const [first, ...rest] = values;
  return first === undefined ? null : [first, ...rest];
}
