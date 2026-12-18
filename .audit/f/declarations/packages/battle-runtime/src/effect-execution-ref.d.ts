import type {
  BattleActiveEffect,
  BattleEffectOccurrenceIdentity,
  BattleEffectOccurrenceTemplate,
  BattleSourcedActiveEffectTemplate,
} from "./active-effect/types.ts";
import type { BattleActiveEffectSource } from "./active-effect/source.ts";
import type { BattleEffectExecutionRef, CombatantId } from "./identity.ts";
import type {
  BattleCreatureState,
  BattleState,
  BattleStoredLightEmitter,
  BattleStoredLightEmitterTemplate,
} from "./battle-state-execution.ts";
export type ReplayAddressableActiveEffect = Extract<
  BattleActiveEffect,
  {
    readonly kind:
      | "compelledNextTurnBehavior"
      | "persistentAreaSaveDamage"
      | "grantedAreaSaveDamageAction"
      | "movableLightManifestation"
      | "heldLight"
      | "fixedCostMovementReplacement"
      | "spellObjectContactDamage"
      | "spellMarkedDamageRider"
      | "spellBonusActionStandardAction"
      | "spellSiphoningAttack"
      | "spatialMeleeSpellAttackProxy"
      | "possession"
      | "selfTransformation"
      | "condition"
      | "spellCreatedHeldObject"
      | "spellGrantedActionResource"
      | "controlledVerticalSuspension"
      | "linkedDefenseResistanceDamageShare";
  }
>;
export type BattleSourcedEffectOccurrence = Extract<
  BattleActiveEffect,
  BattleActiveEffectSource & BattleEffectOccurrenceIdentity
>;
export type BattleActiveEffectOccurrenceTemplate =
  BattleActiveEffect extends infer Effect
    ? Effect extends BattleActiveEffect
      ? BattleEffectOccurrenceTemplate<Effect>
      : never
    : never;
type BattleAllocatedActiveEffectOccurrence = BattleActiveEffect &
  BattleEffectOccurrenceIdentity;
type BattleAllocatedSourcedEffectOccurrence = Extract<
  BattleActiveEffect,
  BattleActiveEffectSource
> &
  BattleEffectOccurrenceIdentity;
type AllocatedActiveEffectForTemplate<Template> =
  Template extends BattleActiveEffectOccurrenceTemplate
    ? Omit<Template, "effectRef"> & BattleEffectOccurrenceIdentity
    : never;
type AllocatedStoredLightEmitterForTemplate<Template> =
  Template extends BattleStoredLightEmitterTemplate
    ? Omit<Template, "effectRef"> & BattleEffectOccurrenceIdentity
    : never;
export type BattleSourcedEffectOccurrenceTemplate =
  BattleSourcedActiveEffectTemplate<
    Extract<BattleActiveEffect, BattleActiveEffectSource>
  >;
export type BattleSourcedEffectOccurrenceTemplateList = readonly [
  BattleSourcedEffectOccurrenceTemplate,
  ...BattleSourcedEffectOccurrenceTemplate[],
];
export type BattleEffectOccurrenceAllocationTemplate =
  | {
      readonly kind: "activeEffect";
      readonly effect: BattleActiveEffectOccurrenceTemplate;
    }
  | {
      readonly kind: "storedLightEmitter";
      readonly emitter: BattleStoredLightEmitterTemplate;
    };
export type BattleAllocatedEffectOccurrence =
  | {
      readonly kind: "activeEffect";
      readonly effect: BattleAllocatedActiveEffectOccurrence;
    }
  | {
      readonly kind: "storedLightEmitter";
      readonly emitter: BattleStoredLightEmitter;
    };
export declare function spellActiveEffectExecutionRef(
  effect: ReplayAddressableActiveEffect,
): BattleEffectExecutionRef;
export declare function spellActiveEffectForExecutionRef(
  effects: readonly BattleActiveEffect[],
  effectRef: BattleEffectExecutionRef,
): ReplayAddressableActiveEffect | undefined;
export declare function allocateBattleEffectExecutionRef(input: {
  readonly state: BattleState;
  readonly ownerId: CombatantId;
}):
  | {
      readonly tag: "allocated";
      readonly state: BattleState;
      readonly owner: BattleCreatureState;
      readonly effectRef: BattleEffectExecutionRef;
    }
  | {
      readonly tag: "ownerNotFound";
      readonly ownerId: CombatantId;
    };
export declare function allocateBattleEffectExecutionRefForCreature<
  Owner extends BattleCreatureState,
>(input: {
  readonly owner: Owner;
}): {
  readonly owner: Owner;
  readonly effectRef: BattleEffectExecutionRef;
};
export declare function allocateBattleEffectOccurrencesForCreature(input: {
  readonly owner: BattleCreatureState;
  readonly effects: BattleSourcedEffectOccurrenceTemplateList;
}): {
  readonly owner: BattleCreatureState;
  readonly effects: readonly BattleAllocatedSourcedEffectOccurrence[];
};
export declare function allocateBattleEffectOccurrenceForCreature<
  Owner extends BattleCreatureState,
  Effect extends BattleActiveEffectOccurrenceTemplate,
>(input: {
  readonly owner: Owner;
  readonly effect: Effect;
}): {
  readonly owner: Owner;
  readonly effect: AllocatedActiveEffectForTemplate<Effect>;
};
export declare function allocateBattleStoredLightEmitterForCreature<
  Owner extends BattleCreatureState,
  Emitter extends BattleStoredLightEmitterTemplate,
>(input: {
  readonly owner: Owner;
  readonly emitter: Emitter;
}): {
  readonly owner: Owner;
  readonly emitter: AllocatedStoredLightEmitterForTemplate<Emitter>;
};
export declare function allocateBattleEffectOccurrenceTemplatesForCreature<
  Owner extends BattleCreatureState,
>(input: {
  readonly owner: Owner;
  readonly occurrences: readonly BattleEffectOccurrenceAllocationTemplate[];
}): {
  readonly owner: Owner;
  readonly occurrences: readonly BattleAllocatedEffectOccurrence[];
};
export {};
