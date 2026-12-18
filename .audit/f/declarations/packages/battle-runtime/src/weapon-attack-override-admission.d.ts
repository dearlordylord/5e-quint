import { type AuthoredCantripCastingFacts } from "./procedure-execution/spell-invocation-casting-facts.ts";
import {
  type CharacterLevel,
  type DamageDieSize,
  type PositiveInteger,
} from "@dnd/shared/types";
import type { ElapsedTimeTicks } from "@dnd/shared/elapsed-time";
import type {
  BattleSpellAdmissionSource,
  BattleSpellExecutionSource,
} from "./battle-state-execution.ts";
import type { BoundCharacterWeaponAttackActionOption } from "./battle-action-options.ts";
import type { CharacterBattleLoadoutRef } from "./character-creature-execution-facts.ts";
import type { CharacterBattleSpellcastingExecutionState } from "./character-battle-resource-execution.ts";
import { type CharacterBattleClassLevels } from "./character-class-level.ts";
import { type CombatantId } from "./identity.ts";
import type { WeaponAttackOverrideProcedureFacts } from "./procedure-facts/weapon-attack-override.ts";
import { wildShapeCanUseWornLoadoutObject } from "./battle-reducer/wild-shape-equipment.ts";
type WeaponAttackOverrideAdmissionActor = {
  readonly combatantId: CombatantId;
  readonly origin: {
    readonly kind: "character";
    readonly attack: BoundCharacterWeaponAttackActionOption | null;
    readonly offHandAttack?: BoundCharacterWeaponAttackActionOption;
    readonly selectedLoadout: CharacterBattleLoadoutRef;
    readonly classLevels: CharacterBattleClassLevels;
    readonly spellcasting: CharacterBattleSpellcastingExecutionState & {
      readonly canCastSpells: true;
    };
  };
};
export type WeaponAttackOverrideAdmissionContext = {
  readonly actor: WeaponAttackOverrideAdmissionActor;
  readonly castingSource: BattleSpellAdmissionSource["castingSource"];
  readonly activeDruidWildShape: Pick<
    Parameters<typeof wildShapeCanUseWornLoadoutObject>[0],
    "formLimbs" | "equipmentDisposition"
  > | null;
};
export type WeaponAttackOverrideInvocation = Omit<
  WeaponAttackOverrideProcedureFacts,
  "access" | "resource"
> &
  AuthoredCantripCastingFacts<BattleSpellExecutionSource> & {
    readonly attachedWeapon: {
      readonly attack: BoundCharacterWeaponAttackActionOption;
    };
  };
export type WeaponAttackOverrideDamageTierFacts<
  AtLevel extends number,
  Dice extends number,
  DieSize extends DamageDieSize,
> = {
  readonly atLevel: CharacterLevel & AtLevel;
  readonly override: {
    readonly dice: PositiveInteger & Dice;
    readonly dieSize: DamageDieSize & DieSize;
  };
};
export type WeaponAttackOverrideDamageDieFacts = {
  readonly base: {
    readonly dice: PositiveInteger & 1;
    readonly dieSize: DamageDieSize & 8;
  };
  readonly tiers: readonly [
    WeaponAttackOverrideDamageTierFacts<5, 1, 10>,
    WeaponAttackOverrideDamageTierFacts<11, 1, 12>,
    WeaponAttackOverrideDamageTierFacts<17, 2, 6>,
  ];
};
export type WeaponAttackOverrideMechanicsProjection = {
  readonly damageDie: WeaponAttackOverrideDamageDieFacts;
  readonly durationTicks: ElapsedTimeTicks;
};
export declare function admitWeaponAttackOverride(
  spell: BattleSpellExecutionSource,
  projection: WeaponAttackOverrideMechanicsProjection,
  ctx: WeaponAttackOverrideAdmissionContext,
): readonly WeaponAttackOverrideInvocation[];
export {};
