import type { AttackOutcomeTrigger } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import { type CreatureTypeProtectionPolicy } from "@dnd/shared/creature-type-protection";
import type { DamageType, DiceExpr } from "@dnd/surface/surface/types";
import { Schema } from "effect";
import { CombatantId } from "../identity.ts";
import type {
  MarkedDamageRiderAbilityCheckBehavior,
  MarkedDamageRiderTransferState,
} from "./types.ts";
import type {
  BattleActiveEffectExpiration,
  DurationBattleActiveEffectExpiration,
} from "./expiration.ts";
export type { SpellWeaponAttackOverrideTemplate } from "../procedure-facts/weapon-attack-override.ts";
export { SpellWeaponAttackOverrideTemplateSchema } from "../procedure-execution/weapon-attack-override.ts";
export {
  BattleActiveEffectExpirationSchema,
  ConcentrationBattleActiveEffectExpirationSchema,
  DurationBattleActiveEffectExpirationSchema,
} from "./expiration-codecs.ts";
type ConcentrationBattleActiveEffectExpiration = Extract<
  BattleActiveEffectExpiration,
  {
    readonly kind: "concentration";
  }
>;
/** The turn a spell was cast on: its caster's turn and the round. */
export declare const BattleTurnAnchorSchema: Schema.Struct<{
  readonly actorId: Schema.brand<
    Schema.brand<Schema.Trimmed, "CreatureId">,
    "CombatantId"
  >;
  readonly round: Schema.brand<
    Schema.brand<Schema.Number, "PositiveInteger">,
    "Round"
  >;
}>;
export declare const MarkedDamageRiderTransferStateSchema: Schema.Codec<
  | {
      readonly kind: "awaitingTargetDrop";
      readonly retargetTiming: "laterTurn" | "sameTurn";
    }
  | {
      readonly kind: "available";
      readonly retargetTiming: "sameTurn";
    }
  | {
      readonly kind: "availableAfterTurn";
      readonly retargetTiming: "laterTurn";
      readonly droppedOnTurn: {
        readonly actorId: string &
          import("effect/Brand").Brand<"CreatureId"> &
          import("effect/Brand").Brand<"CombatantId">;
        readonly round: number &
          import("effect/Brand").Brand<"PositiveInteger"> &
          import("effect/Brand").Brand<"Round">;
      };
    },
  | {
      readonly kind: "awaitingTargetDrop";
      readonly retargetTiming: "laterTurn" | "sameTurn";
    }
  | {
      readonly kind: "available";
      readonly retargetTiming: "sameTurn";
    }
  | {
      readonly kind: "availableAfterTurn";
      readonly retargetTiming: "laterTurn";
      readonly droppedOnTurn: {
        readonly actorId: string;
        readonly round: number;
      };
    },
  never,
  never
>;
export declare const MarkedDamageRiderAbilityCheckBehaviorSchema: Schema.Codec<
  | {
      readonly kind: "none";
    }
  | {
      readonly kind: "abilityDisadvantage";
      readonly ability: "cha" | "con" | "dex" | "int" | "str" | "wis";
    }
  | {
      readonly kind: "findingAdvantage";
      readonly ability: "wis";
      readonly skills: readonly ["perception", "survival"];
    },
  | {
      readonly kind: "none";
    }
  | {
      readonly kind: "abilityDisadvantage";
      readonly ability: "cha" | "con" | "dex" | "int" | "str" | "wis";
    }
  | {
      readonly kind: "findingAdvantage";
      readonly ability: "wis";
      readonly skills: readonly ["perception", "survival"];
    },
  never,
  never
>;
export type SpellWeaponDamageRiderTemplate = {
  readonly effectRef?: never;
  readonly sourceCombatantId: CombatantId;
  readonly kind: "spellWeaponDamageRider";
  readonly trigger: AttackOutcomeTrigger;
  readonly damage: {
    readonly expr: DiceExpr;
    readonly damageType: DamageType;
  };
  readonly expiresAt: BattleActiveEffectExpiration;
};
export declare const SpellWeaponDamageRiderTemplateSchema: Schema.Codec<
  {
    readonly effectRef?: never;
    readonly sourceCombatantId: string &
      import("effect/Brand").Brand<"CreatureId"> &
      import("effect/Brand").Brand<"CombatantId">;
    readonly kind: "spellWeaponDamageRider";
    readonly trigger: {
      readonly on:
        | "attackDamageDealt"
        | "attackHit"
        | "attackMade"
        | "attackMissed"
        | "criticalHit";
      readonly filter: {
        readonly anyOf: readonly [
          (
            | {
                readonly attackRange?: "melee" | "ranged";
                readonly target?: "creature" | "object";
                readonly attackAbility?:
                  | "cha"
                  | "con"
                  | "dex"
                  | "int"
                  | "str"
                  | "wis";
                readonly turn?: "anotherTurn" | "attackersTurn";
                readonly grantedBy?:
                  | "additionalWeaponAttack"
                  | "attackAction"
                  | "companionAttack"
                  | "flurryOfBlows"
                  | "lightWeaponExtraAttack"
                  | "martialArtsBonusUnarmedStrike"
                  | "opportunityAttack"
                  | "readiedAttack"
                  | "retaliationAttack"
                  | "spell";
                readonly attackSource?: "weapon";
                readonly weaponMastery?: "none" | "usable";
                readonly weaponCategory?: "martial" | "simple";
                readonly weaponUsage?: "melee" | "ranged";
                readonly weaponProperties?: readonly [
                  (
                    | "ammunition"
                    | "finesse"
                    | "heavy"
                    | "light"
                    | "loading"
                    | "reach"
                    | "thrown"
                    | "twoHanded"
                    | "versatile"
                  ),
                  ...(
                    | "ammunition"
                    | "finesse"
                    | "heavy"
                    | "light"
                    | "loading"
                    | "reach"
                    | "thrown"
                    | "twoHanded"
                    | "versatile"
                  )[],
                ];
              }
            | {
                readonly attackRange?: "melee" | "ranged";
                readonly target?: "creature" | "object";
                readonly attackAbility?:
                  | "cha"
                  | "con"
                  | "dex"
                  | "int"
                  | "str"
                  | "wis";
                readonly turn?: "anotherTurn" | "attackersTurn";
                readonly grantedBy?:
                  | "additionalWeaponAttack"
                  | "attackAction"
                  | "companionAttack"
                  | "flurryOfBlows"
                  | "lightWeaponExtraAttack"
                  | "martialArtsBonusUnarmedStrike"
                  | "opportunityAttack"
                  | "readiedAttack"
                  | "retaliationAttack"
                  | "spell";
                readonly attackSource: "unarmedStrike" | "wildShapeFormAttack";
                readonly weaponMastery?: "none";
                readonly weaponCategory?: never;
                readonly weaponUsage?: never;
                readonly weaponProperties?: never;
              }
          ),
          ...(
            | {
                readonly attackRange?: "melee" | "ranged";
                readonly target?: "creature" | "object";
                readonly attackAbility?:
                  | "cha"
                  | "con"
                  | "dex"
                  | "int"
                  | "str"
                  | "wis";
                readonly turn?: "anotherTurn" | "attackersTurn";
                readonly grantedBy?:
                  | "additionalWeaponAttack"
                  | "attackAction"
                  | "companionAttack"
                  | "flurryOfBlows"
                  | "lightWeaponExtraAttack"
                  | "martialArtsBonusUnarmedStrike"
                  | "opportunityAttack"
                  | "readiedAttack"
                  | "retaliationAttack"
                  | "spell";
                readonly attackSource?: "weapon";
                readonly weaponMastery?: "none" | "usable";
                readonly weaponCategory?: "martial" | "simple";
                readonly weaponUsage?: "melee" | "ranged";
                readonly weaponProperties?: readonly [
                  (
                    | "ammunition"
                    | "finesse"
                    | "heavy"
                    | "light"
                    | "loading"
                    | "reach"
                    | "thrown"
                    | "twoHanded"
                    | "versatile"
                  ),
                  ...(
                    | "ammunition"
                    | "finesse"
                    | "heavy"
                    | "light"
                    | "loading"
                    | "reach"
                    | "thrown"
                    | "twoHanded"
                    | "versatile"
                  )[],
                ];
              }
            | {
                readonly attackRange?: "melee" | "ranged";
                readonly target?: "creature" | "object";
                readonly attackAbility?:
                  | "cha"
                  | "con"
                  | "dex"
                  | "int"
                  | "str"
                  | "wis";
                readonly turn?: "anotherTurn" | "attackersTurn";
                readonly grantedBy?:
                  | "additionalWeaponAttack"
                  | "attackAction"
                  | "companionAttack"
                  | "flurryOfBlows"
                  | "lightWeaponExtraAttack"
                  | "martialArtsBonusUnarmedStrike"
                  | "opportunityAttack"
                  | "readiedAttack"
                  | "retaliationAttack"
                  | "spell";
                readonly attackSource: "unarmedStrike" | "wildShapeFormAttack";
                readonly weaponMastery?: "none";
                readonly weaponCategory?: never;
                readonly weaponUsage?: never;
                readonly weaponProperties?: never;
              }
          )[],
        ];
      };
    };
    readonly damage: {
      readonly expr: {
        readonly dice: number;
        readonly dieSize: number;
        readonly flat?: number;
        readonly spellcastingMod?: true;
        readonly abilityModifier?:
          | "cha"
          | "con"
          | "dex"
          | "int"
          | "str"
          | "wis";
      };
      readonly damageType:
        | "acid"
        | "bludgeoning"
        | "cold"
        | "fire"
        | "force"
        | "lightning"
        | "necrotic"
        | "piercing"
        | "poison"
        | "psychic"
        | "radiant"
        | "slashing"
        | "thunder";
    };
    readonly expiresAt:
      | {
          readonly kind: "startOfTurn";
          readonly combatantId: string &
            import("effect/Brand").Brand<"CreatureId"> &
            import("effect/Brand").Brand<"CombatantId">;
        }
      | {
          readonly kind: "endOfTurn";
          readonly combatantId: string &
            import("effect/Brand").Brand<"CreatureId"> &
            import("effect/Brand").Brand<"CombatantId">;
          readonly round: number &
            import("effect/Brand").Brand<"PositiveInteger"> &
            import("effect/Brand").Brand<"Round">;
        }
      | {
          readonly kind: "concentration";
          readonly combatantId: string &
            import("effect/Brand").Brand<"CreatureId"> &
            import("effect/Brand").Brand<"CombatantId">;
          readonly durationTicks?: number &
            import("effect/Brand").Brand<"ElapsedTimeTicks">;
        }
      | {
          readonly kind: "duration";
          readonly durationTicks: number &
            import("effect/Brand").Brand<"ElapsedTimeTicks">;
        }
      | {
          readonly kind: "untilDispelled";
        };
  },
  {
    readonly effectRef?: never;
    readonly sourceCombatantId: string;
    readonly kind: "spellWeaponDamageRider";
    readonly trigger: {
      readonly on:
        | "attackDamageDealt"
        | "attackHit"
        | "attackMade"
        | "attackMissed"
        | "criticalHit";
      readonly filter: {
        readonly anyOf: readonly [
          (
            | {
                readonly attackRange?: "melee" | "ranged";
                readonly target?: "creature" | "object";
                readonly attackAbility?:
                  | "cha"
                  | "con"
                  | "dex"
                  | "int"
                  | "str"
                  | "wis";
                readonly turn?: "anotherTurn" | "attackersTurn";
                readonly grantedBy?:
                  | "additionalWeaponAttack"
                  | "attackAction"
                  | "companionAttack"
                  | "flurryOfBlows"
                  | "lightWeaponExtraAttack"
                  | "martialArtsBonusUnarmedStrike"
                  | "opportunityAttack"
                  | "readiedAttack"
                  | "retaliationAttack"
                  | "spell";
                readonly attackSource?: "weapon";
                readonly weaponMastery?: "none" | "usable";
                readonly weaponCategory?: "martial" | "simple";
                readonly weaponUsage?: "melee" | "ranged";
                readonly weaponProperties?: readonly [
                  (
                    | "ammunition"
                    | "finesse"
                    | "heavy"
                    | "light"
                    | "loading"
                    | "reach"
                    | "thrown"
                    | "twoHanded"
                    | "versatile"
                  ),
                  ...(
                    | "ammunition"
                    | "finesse"
                    | "heavy"
                    | "light"
                    | "loading"
                    | "reach"
                    | "thrown"
                    | "twoHanded"
                    | "versatile"
                  )[],
                ];
              }
            | {
                readonly attackRange?: "melee" | "ranged";
                readonly target?: "creature" | "object";
                readonly attackAbility?:
                  | "cha"
                  | "con"
                  | "dex"
                  | "int"
                  | "str"
                  | "wis";
                readonly turn?: "anotherTurn" | "attackersTurn";
                readonly grantedBy?:
                  | "additionalWeaponAttack"
                  | "attackAction"
                  | "companionAttack"
                  | "flurryOfBlows"
                  | "lightWeaponExtraAttack"
                  | "martialArtsBonusUnarmedStrike"
                  | "opportunityAttack"
                  | "readiedAttack"
                  | "retaliationAttack"
                  | "spell";
                readonly attackSource: "unarmedStrike" | "wildShapeFormAttack";
                readonly weaponMastery?: "none";
                readonly weaponCategory?: never;
                readonly weaponUsage?: never;
                readonly weaponProperties?: never;
              }
          ),
          ...(
            | {
                readonly attackRange?: "melee" | "ranged";
                readonly target?: "creature" | "object";
                readonly attackAbility?:
                  | "cha"
                  | "con"
                  | "dex"
                  | "int"
                  | "str"
                  | "wis";
                readonly turn?: "anotherTurn" | "attackersTurn";
                readonly grantedBy?:
                  | "additionalWeaponAttack"
                  | "attackAction"
                  | "companionAttack"
                  | "flurryOfBlows"
                  | "lightWeaponExtraAttack"
                  | "martialArtsBonusUnarmedStrike"
                  | "opportunityAttack"
                  | "readiedAttack"
                  | "retaliationAttack"
                  | "spell";
                readonly attackSource?: "weapon";
                readonly weaponMastery?: "none" | "usable";
                readonly weaponCategory?: "martial" | "simple";
                readonly weaponUsage?: "melee" | "ranged";
                readonly weaponProperties?: readonly [
                  (
                    | "ammunition"
                    | "finesse"
                    | "heavy"
                    | "light"
                    | "loading"
                    | "reach"
                    | "thrown"
                    | "twoHanded"
                    | "versatile"
                  ),
                  ...(
                    | "ammunition"
                    | "finesse"
                    | "heavy"
                    | "light"
                    | "loading"
                    | "reach"
                    | "thrown"
                    | "twoHanded"
                    | "versatile"
                  )[],
                ];
              }
            | {
                readonly attackRange?: "melee" | "ranged";
                readonly target?: "creature" | "object";
                readonly attackAbility?:
                  | "cha"
                  | "con"
                  | "dex"
                  | "int"
                  | "str"
                  | "wis";
                readonly turn?: "anotherTurn" | "attackersTurn";
                readonly grantedBy?:
                  | "additionalWeaponAttack"
                  | "attackAction"
                  | "companionAttack"
                  | "flurryOfBlows"
                  | "lightWeaponExtraAttack"
                  | "martialArtsBonusUnarmedStrike"
                  | "opportunityAttack"
                  | "readiedAttack"
                  | "retaliationAttack"
                  | "spell";
                readonly attackSource: "unarmedStrike" | "wildShapeFormAttack";
                readonly weaponMastery?: "none";
                readonly weaponCategory?: never;
                readonly weaponUsage?: never;
                readonly weaponProperties?: never;
              }
          )[],
        ];
      };
    };
    readonly damage: {
      readonly expr: {
        readonly dice: number;
        readonly dieSize: number;
        readonly flat?: number;
        readonly spellcastingMod?: true;
        readonly abilityModifier?:
          | "cha"
          | "con"
          | "dex"
          | "int"
          | "str"
          | "wis";
      };
      readonly damageType:
        | "acid"
        | "bludgeoning"
        | "cold"
        | "fire"
        | "force"
        | "lightning"
        | "necrotic"
        | "piercing"
        | "poison"
        | "psychic"
        | "radiant"
        | "slashing"
        | "thunder";
    };
    readonly expiresAt:
      | {
          readonly kind: "startOfTurn";
          readonly combatantId: string;
        }
      | {
          readonly kind: "endOfTurn";
          readonly combatantId: string;
          readonly round: number;
        }
      | {
          readonly kind: "concentration";
          readonly combatantId: string;
          readonly durationTicks?: number;
        }
      | {
          readonly kind: "duration";
          readonly durationTicks: number;
        }
      | {
          readonly kind: "untilDispelled";
        };
  },
  never,
  never
>;
export declare const SpellWeaponDamageRiderSchema: Schema.Codec<
  {
    readonly sourceCombatantId: string &
      import("effect/Brand").Brand<"CreatureId"> &
      import("effect/Brand").Brand<"CombatantId">;
    readonly kind: "spellWeaponDamageRider";
    readonly trigger: {
      readonly on:
        | "attackDamageDealt"
        | "attackHit"
        | "attackMade"
        | "attackMissed"
        | "criticalHit";
      readonly filter: {
        readonly anyOf: readonly [
          (
            | {
                readonly attackRange?: "melee" | "ranged";
                readonly target?: "creature" | "object";
                readonly attackAbility?:
                  | "cha"
                  | "con"
                  | "dex"
                  | "int"
                  | "str"
                  | "wis";
                readonly turn?: "anotherTurn" | "attackersTurn";
                readonly grantedBy?:
                  | "additionalWeaponAttack"
                  | "attackAction"
                  | "companionAttack"
                  | "flurryOfBlows"
                  | "lightWeaponExtraAttack"
                  | "martialArtsBonusUnarmedStrike"
                  | "opportunityAttack"
                  | "readiedAttack"
                  | "retaliationAttack"
                  | "spell";
                readonly attackSource?: "weapon";
                readonly weaponMastery?: "none" | "usable";
                readonly weaponCategory?: "martial" | "simple";
                readonly weaponUsage?: "melee" | "ranged";
                readonly weaponProperties?: readonly [
                  (
                    | "ammunition"
                    | "finesse"
                    | "heavy"
                    | "light"
                    | "loading"
                    | "reach"
                    | "thrown"
                    | "twoHanded"
                    | "versatile"
                  ),
                  ...(
                    | "ammunition"
                    | "finesse"
                    | "heavy"
                    | "light"
                    | "loading"
                    | "reach"
                    | "thrown"
                    | "twoHanded"
                    | "versatile"
                  )[],
                ];
              }
            | {
                readonly attackRange?: "melee" | "ranged";
                readonly target?: "creature" | "object";
                readonly attackAbility?:
                  | "cha"
                  | "con"
                  | "dex"
                  | "int"
                  | "str"
                  | "wis";
                readonly turn?: "anotherTurn" | "attackersTurn";
                readonly grantedBy?:
                  | "additionalWeaponAttack"
                  | "attackAction"
                  | "companionAttack"
                  | "flurryOfBlows"
                  | "lightWeaponExtraAttack"
                  | "martialArtsBonusUnarmedStrike"
                  | "opportunityAttack"
                  | "readiedAttack"
                  | "retaliationAttack"
                  | "spell";
                readonly attackSource: "unarmedStrike" | "wildShapeFormAttack";
                readonly weaponMastery?: "none";
                readonly weaponCategory?: never;
                readonly weaponUsage?: never;
                readonly weaponProperties?: never;
              }
          ),
          ...(
            | {
                readonly attackRange?: "melee" | "ranged";
                readonly target?: "creature" | "object";
                readonly attackAbility?:
                  | "cha"
                  | "con"
                  | "dex"
                  | "int"
                  | "str"
                  | "wis";
                readonly turn?: "anotherTurn" | "attackersTurn";
                readonly grantedBy?:
                  | "additionalWeaponAttack"
                  | "attackAction"
                  | "companionAttack"
                  | "flurryOfBlows"
                  | "lightWeaponExtraAttack"
                  | "martialArtsBonusUnarmedStrike"
                  | "opportunityAttack"
                  | "readiedAttack"
                  | "retaliationAttack"
                  | "spell";
                readonly attackSource?: "weapon";
                readonly weaponMastery?: "none" | "usable";
                readonly weaponCategory?: "martial" | "simple";
                readonly weaponUsage?: "melee" | "ranged";
                readonly weaponProperties?: readonly [
                  (
                    | "ammunition"
                    | "finesse"
                    | "heavy"
                    | "light"
                    | "loading"
                    | "reach"
                    | "thrown"
                    | "twoHanded"
                    | "versatile"
                  ),
                  ...(
                    | "ammunition"
                    | "finesse"
                    | "heavy"
                    | "light"
                    | "loading"
                    | "reach"
                    | "thrown"
                    | "twoHanded"
                    | "versatile"
                  )[],
                ];
              }
            | {
                readonly attackRange?: "melee" | "ranged";
                readonly target?: "creature" | "object";
                readonly attackAbility?:
                  | "cha"
                  | "con"
                  | "dex"
                  | "int"
                  | "str"
                  | "wis";
                readonly turn?: "anotherTurn" | "attackersTurn";
                readonly grantedBy?:
                  | "additionalWeaponAttack"
                  | "attackAction"
                  | "companionAttack"
                  | "flurryOfBlows"
                  | "lightWeaponExtraAttack"
                  | "martialArtsBonusUnarmedStrike"
                  | "opportunityAttack"
                  | "readiedAttack"
                  | "retaliationAttack"
                  | "spell";
                readonly attackSource: "unarmedStrike" | "wildShapeFormAttack";
                readonly weaponMastery?: "none";
                readonly weaponCategory?: never;
                readonly weaponUsage?: never;
                readonly weaponProperties?: never;
              }
          )[],
        ];
      };
    };
    readonly damage: {
      readonly expr: {
        readonly dice: number;
        readonly dieSize: number;
        readonly flat?: number;
        readonly spellcastingMod?: true;
        readonly abilityModifier?:
          | "cha"
          | "con"
          | "dex"
          | "int"
          | "str"
          | "wis";
      };
      readonly damageType:
        | "acid"
        | "bludgeoning"
        | "cold"
        | "fire"
        | "force"
        | "lightning"
        | "necrotic"
        | "piercing"
        | "poison"
        | "psychic"
        | "radiant"
        | "slashing"
        | "thunder";
    };
    readonly expiresAt:
      | {
          readonly kind: "startOfTurn";
          readonly combatantId: string &
            import("effect/Brand").Brand<"CreatureId"> &
            import("effect/Brand").Brand<"CombatantId">;
        }
      | {
          readonly kind: "endOfTurn";
          readonly combatantId: string &
            import("effect/Brand").Brand<"CreatureId"> &
            import("effect/Brand").Brand<"CombatantId">;
          readonly round: number &
            import("effect/Brand").Brand<"PositiveInteger"> &
            import("effect/Brand").Brand<"Round">;
        }
      | {
          readonly kind: "concentration";
          readonly combatantId: string &
            import("effect/Brand").Brand<"CreatureId"> &
            import("effect/Brand").Brand<"CombatantId">;
          readonly durationTicks?: number &
            import("effect/Brand").Brand<"ElapsedTimeTicks">;
        }
      | {
          readonly kind: "duration";
          readonly durationTicks: number &
            import("effect/Brand").Brand<"ElapsedTimeTicks">;
        }
      | {
          readonly kind: "untilDispelled";
        };
    readonly sourceProcedureRef: string &
      import("effect/Brand").Brand<"BattleProcedureExecutionRef">;
    readonly effectRef: string &
      import("effect/Brand").Brand<"BattleEffectExecutionRef">;
    readonly castOn: {
      readonly actorId: string &
        import("effect/Brand").Brand<"CreatureId"> &
        import("effect/Brand").Brand<"CombatantId">;
      readonly round: number &
        import("effect/Brand").Brand<"PositiveInteger"> &
        import("effect/Brand").Brand<"Round">;
    };
  },
  {
    readonly sourceCombatantId: string;
    readonly kind: "spellWeaponDamageRider";
    readonly trigger: {
      readonly on:
        | "attackDamageDealt"
        | "attackHit"
        | "attackMade"
        | "attackMissed"
        | "criticalHit";
      readonly filter: {
        readonly anyOf: readonly [
          (
            | {
                readonly attackRange?: "melee" | "ranged";
                readonly target?: "creature" | "object";
                readonly attackAbility?:
                  | "cha"
                  | "con"
                  | "dex"
                  | "int"
                  | "str"
                  | "wis";
                readonly turn?: "anotherTurn" | "attackersTurn";
                readonly grantedBy?:
                  | "additionalWeaponAttack"
                  | "attackAction"
                  | "companionAttack"
                  | "flurryOfBlows"
                  | "lightWeaponExtraAttack"
                  | "martialArtsBonusUnarmedStrike"
                  | "opportunityAttack"
                  | "readiedAttack"
                  | "retaliationAttack"
                  | "spell";
                readonly attackSource?: "weapon";
                readonly weaponMastery?: "none" | "usable";
                readonly weaponCategory?: "martial" | "simple";
                readonly weaponUsage?: "melee" | "ranged";
                readonly weaponProperties?: readonly [
                  (
                    | "ammunition"
                    | "finesse"
                    | "heavy"
                    | "light"
                    | "loading"
                    | "reach"
                    | "thrown"
                    | "twoHanded"
                    | "versatile"
                  ),
                  ...(
                    | "ammunition"
                    | "finesse"
                    | "heavy"
                    | "light"
                    | "loading"
                    | "reach"
                    | "thrown"
                    | "twoHanded"
                    | "versatile"
                  )[],
                ];
              }
            | {
                readonly attackRange?: "melee" | "ranged";
                readonly target?: "creature" | "object";
                readonly attackAbility?:
                  | "cha"
                  | "con"
                  | "dex"
                  | "int"
                  | "str"
                  | "wis";
                readonly turn?: "anotherTurn" | "attackersTurn";
                readonly grantedBy?:
                  | "additionalWeaponAttack"
                  | "attackAction"
                  | "companionAttack"
                  | "flurryOfBlows"
                  | "lightWeaponExtraAttack"
                  | "martialArtsBonusUnarmedStrike"
                  | "opportunityAttack"
                  | "readiedAttack"
                  | "retaliationAttack"
                  | "spell";
                readonly attackSource: "unarmedStrike" | "wildShapeFormAttack";
                readonly weaponMastery?: "none";
                readonly weaponCategory?: never;
                readonly weaponUsage?: never;
                readonly weaponProperties?: never;
              }
          ),
          ...(
            | {
                readonly attackRange?: "melee" | "ranged";
                readonly target?: "creature" | "object";
                readonly attackAbility?:
                  | "cha"
                  | "con"
                  | "dex"
                  | "int"
                  | "str"
                  | "wis";
                readonly turn?: "anotherTurn" | "attackersTurn";
                readonly grantedBy?:
                  | "additionalWeaponAttack"
                  | "attackAction"
                  | "companionAttack"
                  | "flurryOfBlows"
                  | "lightWeaponExtraAttack"
                  | "martialArtsBonusUnarmedStrike"
                  | "opportunityAttack"
                  | "readiedAttack"
                  | "retaliationAttack"
                  | "spell";
                readonly attackSource?: "weapon";
                readonly weaponMastery?: "none" | "usable";
                readonly weaponCategory?: "martial" | "simple";
                readonly weaponUsage?: "melee" | "ranged";
                readonly weaponProperties?: readonly [
                  (
                    | "ammunition"
                    | "finesse"
                    | "heavy"
                    | "light"
                    | "loading"
                    | "reach"
                    | "thrown"
                    | "twoHanded"
                    | "versatile"
                  ),
                  ...(
                    | "ammunition"
                    | "finesse"
                    | "heavy"
                    | "light"
                    | "loading"
                    | "reach"
                    | "thrown"
                    | "twoHanded"
                    | "versatile"
                  )[],
                ];
              }
            | {
                readonly attackRange?: "melee" | "ranged";
                readonly target?: "creature" | "object";
                readonly attackAbility?:
                  | "cha"
                  | "con"
                  | "dex"
                  | "int"
                  | "str"
                  | "wis";
                readonly turn?: "anotherTurn" | "attackersTurn";
                readonly grantedBy?:
                  | "additionalWeaponAttack"
                  | "attackAction"
                  | "companionAttack"
                  | "flurryOfBlows"
                  | "lightWeaponExtraAttack"
                  | "martialArtsBonusUnarmedStrike"
                  | "opportunityAttack"
                  | "readiedAttack"
                  | "retaliationAttack"
                  | "spell";
                readonly attackSource: "unarmedStrike" | "wildShapeFormAttack";
                readonly weaponMastery?: "none";
                readonly weaponCategory?: never;
                readonly weaponUsage?: never;
                readonly weaponProperties?: never;
              }
          )[],
        ];
      };
    };
    readonly damage: {
      readonly expr: {
        readonly dice: number;
        readonly dieSize: number;
        readonly flat?: number;
        readonly spellcastingMod?: true;
        readonly abilityModifier?:
          | "cha"
          | "con"
          | "dex"
          | "int"
          | "str"
          | "wis";
      };
      readonly damageType:
        | "acid"
        | "bludgeoning"
        | "cold"
        | "fire"
        | "force"
        | "lightning"
        | "necrotic"
        | "piercing"
        | "poison"
        | "psychic"
        | "radiant"
        | "slashing"
        | "thunder";
    };
    readonly expiresAt:
      | {
          readonly kind: "startOfTurn";
          readonly combatantId: string;
        }
      | {
          readonly kind: "endOfTurn";
          readonly combatantId: string;
          readonly round: number;
        }
      | {
          readonly kind: "concentration";
          readonly combatantId: string;
          readonly durationTicks?: number;
        }
      | {
          readonly kind: "duration";
          readonly durationTicks: number;
        }
      | {
          readonly kind: "untilDispelled";
        };
    readonly sourceProcedureRef: string;
    readonly effectRef: string;
    readonly castOn: {
      readonly actorId: string;
      readonly round: number;
    };
  },
  never,
  never
>;
export type SpellMarkedDamageRiderTemplate = {
  readonly effectRef?: never;
  readonly sourceCombatantId: CombatantId;
  readonly kind: "spellMarkedDamageRider";
  readonly targetCombatantId: CombatantId;
  readonly transfer: MarkedDamageRiderTransferState;
  readonly abilityCheckBehavior: MarkedDamageRiderAbilityCheckBehavior;
  readonly damage: {
    readonly expr: DiceExpr;
    readonly damageType: DamageType;
  };
  readonly expiresAt: BattleActiveEffectExpiration;
};
export declare const SpellMarkedDamageRiderTemplateSchema: Schema.Codec<
  {
    readonly effectRef?: never;
    readonly sourceCombatantId: string &
      import("effect/Brand").Brand<"CreatureId"> &
      import("effect/Brand").Brand<"CombatantId">;
    readonly kind: "spellMarkedDamageRider";
    readonly targetCombatantId: string &
      import("effect/Brand").Brand<"CreatureId"> &
      import("effect/Brand").Brand<"CombatantId">;
    readonly transfer:
      | {
          readonly kind: "awaitingTargetDrop";
          readonly retargetTiming: "laterTurn" | "sameTurn";
        }
      | {
          readonly kind: "available";
          readonly retargetTiming: "sameTurn";
        }
      | {
          readonly kind: "availableAfterTurn";
          readonly retargetTiming: "laterTurn";
          readonly droppedOnTurn: {
            readonly actorId: string &
              import("effect/Brand").Brand<"CreatureId"> &
              import("effect/Brand").Brand<"CombatantId">;
            readonly round: number &
              import("effect/Brand").Brand<"PositiveInteger"> &
              import("effect/Brand").Brand<"Round">;
          };
        };
    readonly abilityCheckBehavior:
      | {
          readonly kind: "none";
        }
      | {
          readonly kind: "abilityDisadvantage";
          readonly ability: "cha" | "con" | "dex" | "int" | "str" | "wis";
        }
      | {
          readonly kind: "findingAdvantage";
          readonly ability: "wis";
          readonly skills: readonly ["perception", "survival"];
        };
    readonly damage: {
      readonly expr: {
        readonly dice: number;
        readonly dieSize: number;
        readonly flat?: number;
        readonly spellcastingMod?: true;
        readonly abilityModifier?:
          | "cha"
          | "con"
          | "dex"
          | "int"
          | "str"
          | "wis";
      };
      readonly damageType:
        | "acid"
        | "bludgeoning"
        | "cold"
        | "fire"
        | "force"
        | "lightning"
        | "necrotic"
        | "piercing"
        | "poison"
        | "psychic"
        | "radiant"
        | "slashing"
        | "thunder";
    };
    readonly expiresAt:
      | {
          readonly kind: "startOfTurn";
          readonly combatantId: string &
            import("effect/Brand").Brand<"CreatureId"> &
            import("effect/Brand").Brand<"CombatantId">;
        }
      | {
          readonly kind: "endOfTurn";
          readonly combatantId: string &
            import("effect/Brand").Brand<"CreatureId"> &
            import("effect/Brand").Brand<"CombatantId">;
          readonly round: number &
            import("effect/Brand").Brand<"PositiveInteger"> &
            import("effect/Brand").Brand<"Round">;
        }
      | {
          readonly kind: "concentration";
          readonly combatantId: string &
            import("effect/Brand").Brand<"CreatureId"> &
            import("effect/Brand").Brand<"CombatantId">;
          readonly durationTicks?: number &
            import("effect/Brand").Brand<"ElapsedTimeTicks">;
        }
      | {
          readonly kind: "duration";
          readonly durationTicks: number &
            import("effect/Brand").Brand<"ElapsedTimeTicks">;
        }
      | {
          readonly kind: "untilDispelled";
        };
  },
  {
    readonly effectRef?: never;
    readonly sourceCombatantId: string;
    readonly kind: "spellMarkedDamageRider";
    readonly targetCombatantId: string;
    readonly transfer:
      | {
          readonly kind: "awaitingTargetDrop";
          readonly retargetTiming: "laterTurn" | "sameTurn";
        }
      | {
          readonly kind: "available";
          readonly retargetTiming: "sameTurn";
        }
      | {
          readonly kind: "availableAfterTurn";
          readonly retargetTiming: "laterTurn";
          readonly droppedOnTurn: {
            readonly actorId: string;
            readonly round: number;
          };
        };
    readonly abilityCheckBehavior:
      | {
          readonly kind: "none";
        }
      | {
          readonly kind: "abilityDisadvantage";
          readonly ability: "cha" | "con" | "dex" | "int" | "str" | "wis";
        }
      | {
          readonly kind: "findingAdvantage";
          readonly ability: "wis";
          readonly skills: readonly ["perception", "survival"];
        };
    readonly damage: {
      readonly expr: {
        readonly dice: number;
        readonly dieSize: number;
        readonly flat?: number;
        readonly spellcastingMod?: true;
        readonly abilityModifier?:
          | "cha"
          | "con"
          | "dex"
          | "int"
          | "str"
          | "wis";
      };
      readonly damageType:
        | "acid"
        | "bludgeoning"
        | "cold"
        | "fire"
        | "force"
        | "lightning"
        | "necrotic"
        | "piercing"
        | "poison"
        | "psychic"
        | "radiant"
        | "slashing"
        | "thunder";
    };
    readonly expiresAt:
      | {
          readonly kind: "startOfTurn";
          readonly combatantId: string;
        }
      | {
          readonly kind: "endOfTurn";
          readonly combatantId: string;
          readonly round: number;
        }
      | {
          readonly kind: "concentration";
          readonly combatantId: string;
          readonly durationTicks?: number;
        }
      | {
          readonly kind: "duration";
          readonly durationTicks: number;
        }
      | {
          readonly kind: "untilDispelled";
        };
  },
  never,
  never
>;
export declare const SpellMarkedDamageRiderSchema: Schema.Codec<
  {
    readonly sourceCombatantId: string &
      import("effect/Brand").Brand<"CreatureId"> &
      import("effect/Brand").Brand<"CombatantId">;
    readonly kind: "spellMarkedDamageRider";
    readonly targetCombatantId: string &
      import("effect/Brand").Brand<"CreatureId"> &
      import("effect/Brand").Brand<"CombatantId">;
    readonly transfer:
      | {
          readonly kind: "awaitingTargetDrop";
          readonly retargetTiming: "laterTurn" | "sameTurn";
        }
      | {
          readonly kind: "available";
          readonly retargetTiming: "sameTurn";
        }
      | {
          readonly kind: "availableAfterTurn";
          readonly retargetTiming: "laterTurn";
          readonly droppedOnTurn: {
            readonly actorId: string &
              import("effect/Brand").Brand<"CreatureId"> &
              import("effect/Brand").Brand<"CombatantId">;
            readonly round: number &
              import("effect/Brand").Brand<"PositiveInteger"> &
              import("effect/Brand").Brand<"Round">;
          };
        };
    readonly abilityCheckBehavior:
      | {
          readonly kind: "none";
        }
      | {
          readonly kind: "abilityDisadvantage";
          readonly ability: "cha" | "con" | "dex" | "int" | "str" | "wis";
        }
      | {
          readonly kind: "findingAdvantage";
          readonly ability: "wis";
          readonly skills: readonly ["perception", "survival"];
        };
    readonly damage: {
      readonly expr: {
        readonly dice: number;
        readonly dieSize: number;
        readonly flat?: number;
        readonly spellcastingMod?: true;
        readonly abilityModifier?:
          | "cha"
          | "con"
          | "dex"
          | "int"
          | "str"
          | "wis";
      };
      readonly damageType:
        | "acid"
        | "bludgeoning"
        | "cold"
        | "fire"
        | "force"
        | "lightning"
        | "necrotic"
        | "piercing"
        | "poison"
        | "psychic"
        | "radiant"
        | "slashing"
        | "thunder";
    };
    readonly expiresAt:
      | {
          readonly kind: "startOfTurn";
          readonly combatantId: string &
            import("effect/Brand").Brand<"CreatureId"> &
            import("effect/Brand").Brand<"CombatantId">;
        }
      | {
          readonly kind: "endOfTurn";
          readonly combatantId: string &
            import("effect/Brand").Brand<"CreatureId"> &
            import("effect/Brand").Brand<"CombatantId">;
          readonly round: number &
            import("effect/Brand").Brand<"PositiveInteger"> &
            import("effect/Brand").Brand<"Round">;
        }
      | {
          readonly kind: "concentration";
          readonly combatantId: string &
            import("effect/Brand").Brand<"CreatureId"> &
            import("effect/Brand").Brand<"CombatantId">;
          readonly durationTicks?: number &
            import("effect/Brand").Brand<"ElapsedTimeTicks">;
        }
      | {
          readonly kind: "duration";
          readonly durationTicks: number &
            import("effect/Brand").Brand<"ElapsedTimeTicks">;
        }
      | {
          readonly kind: "untilDispelled";
        };
    readonly sourceProcedureRef: string &
      import("effect/Brand").Brand<"BattleProcedureExecutionRef">;
    readonly effectRef: string &
      import("effect/Brand").Brand<"BattleEffectExecutionRef">;
    readonly castOn: {
      readonly actorId: string &
        import("effect/Brand").Brand<"CreatureId"> &
        import("effect/Brand").Brand<"CombatantId">;
      readonly round: number &
        import("effect/Brand").Brand<"PositiveInteger"> &
        import("effect/Brand").Brand<"Round">;
    };
  },
  {
    readonly sourceCombatantId: string;
    readonly kind: "spellMarkedDamageRider";
    readonly targetCombatantId: string;
    readonly transfer:
      | {
          readonly kind: "awaitingTargetDrop";
          readonly retargetTiming: "laterTurn" | "sameTurn";
        }
      | {
          readonly kind: "available";
          readonly retargetTiming: "sameTurn";
        }
      | {
          readonly kind: "availableAfterTurn";
          readonly retargetTiming: "laterTurn";
          readonly droppedOnTurn: {
            readonly actorId: string;
            readonly round: number;
          };
        };
    readonly abilityCheckBehavior:
      | {
          readonly kind: "none";
        }
      | {
          readonly kind: "abilityDisadvantage";
          readonly ability: "cha" | "con" | "dex" | "int" | "str" | "wis";
        }
      | {
          readonly kind: "findingAdvantage";
          readonly ability: "wis";
          readonly skills: readonly ["perception", "survival"];
        };
    readonly damage: {
      readonly expr: {
        readonly dice: number;
        readonly dieSize: number;
        readonly flat?: number;
        readonly spellcastingMod?: true;
        readonly abilityModifier?:
          | "cha"
          | "con"
          | "dex"
          | "int"
          | "str"
          | "wis";
      };
      readonly damageType:
        | "acid"
        | "bludgeoning"
        | "cold"
        | "fire"
        | "force"
        | "lightning"
        | "necrotic"
        | "piercing"
        | "poison"
        | "psychic"
        | "radiant"
        | "slashing"
        | "thunder";
    };
    readonly expiresAt:
      | {
          readonly kind: "startOfTurn";
          readonly combatantId: string;
        }
      | {
          readonly kind: "endOfTurn";
          readonly combatantId: string;
          readonly round: number;
        }
      | {
          readonly kind: "concentration";
          readonly combatantId: string;
          readonly durationTicks?: number;
        }
      | {
          readonly kind: "duration";
          readonly durationTicks: number;
        }
      | {
          readonly kind: "untilDispelled";
        };
    readonly sourceProcedureRef: string;
    readonly effectRef: string;
    readonly castOn: {
      readonly actorId: string;
      readonly round: number;
    };
  },
  never,
  never
>;
export declare const SpellEmanationTargetDamageRiderSchema: Schema.Codec<
  {
    readonly kind: "spellEmanationTargetDamageRider";
    readonly sourceProcedureRef: string &
      import("effect/Brand").Brand<"BattleProcedureExecutionRef">;
    readonly sourceCombatantId: string &
      import("effect/Brand").Brand<"CreatureId"> &
      import("effect/Brand").Brand<"CombatantId">;
    readonly castOn: {
      readonly actorId: string &
        import("effect/Brand").Brand<"CreatureId"> &
        import("effect/Brand").Brand<"CombatantId">;
      readonly round: number &
        import("effect/Brand").Brand<"PositiveInteger"> &
        import("effect/Brand").Brand<"Round">;
    };
    readonly targetCombatantId: string &
      import("effect/Brand").Brand<"CreatureId"> &
      import("effect/Brand").Brand<"CombatantId">;
    readonly damage: {
      readonly expr: {
        readonly dice: number;
        readonly dieSize: number;
        readonly flat?: number;
        readonly spellcastingMod?: true;
        readonly abilityModifier?:
          | "cha"
          | "con"
          | "dex"
          | "int"
          | "str"
          | "wis";
      };
      readonly damageType:
        | "acid"
        | "bludgeoning"
        | "cold"
        | "fire"
        | "force"
        | "lightning"
        | "necrotic"
        | "piercing"
        | "poison"
        | "psychic"
        | "radiant"
        | "slashing"
        | "thunder";
    };
  },
  {
    readonly kind: "spellEmanationTargetDamageRider";
    readonly sourceProcedureRef: string;
    readonly sourceCombatantId: string;
    readonly castOn: {
      readonly actorId: string;
      readonly round: number;
    };
    readonly targetCombatantId: string;
    readonly damage: {
      readonly expr: {
        readonly dice: number;
        readonly dieSize: number;
        readonly flat?: number;
        readonly spellcastingMod?: true;
        readonly abilityModifier?:
          | "cha"
          | "con"
          | "dex"
          | "int"
          | "str"
          | "wis";
      };
      readonly damageType:
        | "acid"
        | "bludgeoning"
        | "cold"
        | "fire"
        | "force"
        | "lightning"
        | "necrotic"
        | "piercing"
        | "poison"
        | "psychic"
        | "radiant"
        | "slashing"
        | "thunder";
    };
  },
  never,
  never
>;
export declare const SpellTargetDamageRiderSchema: Schema.Union<
  readonly [
    Schema.Codec<
      {
        readonly sourceCombatantId: string &
          import("effect/Brand").Brand<"CreatureId"> &
          import("effect/Brand").Brand<"CombatantId">;
        readonly kind: "spellMarkedDamageRider";
        readonly targetCombatantId: string &
          import("effect/Brand").Brand<"CreatureId"> &
          import("effect/Brand").Brand<"CombatantId">;
        readonly transfer:
          | {
              readonly kind: "awaitingTargetDrop";
              readonly retargetTiming: "laterTurn" | "sameTurn";
            }
          | {
              readonly kind: "available";
              readonly retargetTiming: "sameTurn";
            }
          | {
              readonly kind: "availableAfterTurn";
              readonly retargetTiming: "laterTurn";
              readonly droppedOnTurn: {
                readonly actorId: string &
                  import("effect/Brand").Brand<"CreatureId"> &
                  import("effect/Brand").Brand<"CombatantId">;
                readonly round: number &
                  import("effect/Brand").Brand<"PositiveInteger"> &
                  import("effect/Brand").Brand<"Round">;
              };
            };
        readonly abilityCheckBehavior:
          | {
              readonly kind: "none";
            }
          | {
              readonly kind: "abilityDisadvantage";
              readonly ability: "cha" | "con" | "dex" | "int" | "str" | "wis";
            }
          | {
              readonly kind: "findingAdvantage";
              readonly ability: "wis";
              readonly skills: readonly ["perception", "survival"];
            };
        readonly damage: {
          readonly expr: {
            readonly dice: number;
            readonly dieSize: number;
            readonly flat?: number;
            readonly spellcastingMod?: true;
            readonly abilityModifier?:
              | "cha"
              | "con"
              | "dex"
              | "int"
              | "str"
              | "wis";
          };
          readonly damageType:
            | "acid"
            | "bludgeoning"
            | "cold"
            | "fire"
            | "force"
            | "lightning"
            | "necrotic"
            | "piercing"
            | "poison"
            | "psychic"
            | "radiant"
            | "slashing"
            | "thunder";
        };
        readonly expiresAt:
          | {
              readonly kind: "startOfTurn";
              readonly combatantId: string &
                import("effect/Brand").Brand<"CreatureId"> &
                import("effect/Brand").Brand<"CombatantId">;
            }
          | {
              readonly kind: "endOfTurn";
              readonly combatantId: string &
                import("effect/Brand").Brand<"CreatureId"> &
                import("effect/Brand").Brand<"CombatantId">;
              readonly round: number &
                import("effect/Brand").Brand<"PositiveInteger"> &
                import("effect/Brand").Brand<"Round">;
            }
          | {
              readonly kind: "concentration";
              readonly combatantId: string &
                import("effect/Brand").Brand<"CreatureId"> &
                import("effect/Brand").Brand<"CombatantId">;
              readonly durationTicks?: number &
                import("effect/Brand").Brand<"ElapsedTimeTicks">;
            }
          | {
              readonly kind: "duration";
              readonly durationTicks: number &
                import("effect/Brand").Brand<"ElapsedTimeTicks">;
            }
          | {
              readonly kind: "untilDispelled";
            };
        readonly sourceProcedureRef: string &
          import("effect/Brand").Brand<"BattleProcedureExecutionRef">;
        readonly effectRef: string &
          import("effect/Brand").Brand<"BattleEffectExecutionRef">;
        readonly castOn: {
          readonly actorId: string &
            import("effect/Brand").Brand<"CreatureId"> &
            import("effect/Brand").Brand<"CombatantId">;
          readonly round: number &
            import("effect/Brand").Brand<"PositiveInteger"> &
            import("effect/Brand").Brand<"Round">;
        };
      },
      {
        readonly sourceCombatantId: string;
        readonly kind: "spellMarkedDamageRider";
        readonly targetCombatantId: string;
        readonly transfer:
          | {
              readonly kind: "awaitingTargetDrop";
              readonly retargetTiming: "laterTurn" | "sameTurn";
            }
          | {
              readonly kind: "available";
              readonly retargetTiming: "sameTurn";
            }
          | {
              readonly kind: "availableAfterTurn";
              readonly retargetTiming: "laterTurn";
              readonly droppedOnTurn: {
                readonly actorId: string;
                readonly round: number;
              };
            };
        readonly abilityCheckBehavior:
          | {
              readonly kind: "none";
            }
          | {
              readonly kind: "abilityDisadvantage";
              readonly ability: "cha" | "con" | "dex" | "int" | "str" | "wis";
            }
          | {
              readonly kind: "findingAdvantage";
              readonly ability: "wis";
              readonly skills: readonly ["perception", "survival"];
            };
        readonly damage: {
          readonly expr: {
            readonly dice: number;
            readonly dieSize: number;
            readonly flat?: number;
            readonly spellcastingMod?: true;
            readonly abilityModifier?:
              | "cha"
              | "con"
              | "dex"
              | "int"
              | "str"
              | "wis";
          };
          readonly damageType:
            | "acid"
            | "bludgeoning"
            | "cold"
            | "fire"
            | "force"
            | "lightning"
            | "necrotic"
            | "piercing"
            | "poison"
            | "psychic"
            | "radiant"
            | "slashing"
            | "thunder";
        };
        readonly expiresAt:
          | {
              readonly kind: "startOfTurn";
              readonly combatantId: string;
            }
          | {
              readonly kind: "endOfTurn";
              readonly combatantId: string;
              readonly round: number;
            }
          | {
              readonly kind: "concentration";
              readonly combatantId: string;
              readonly durationTicks?: number;
            }
          | {
              readonly kind: "duration";
              readonly durationTicks: number;
            }
          | {
              readonly kind: "untilDispelled";
            };
        readonly sourceProcedureRef: string;
        readonly effectRef: string;
        readonly castOn: {
          readonly actorId: string;
          readonly round: number;
        };
      },
      never,
      never
    >,
    Schema.Codec<
      {
        readonly kind: "spellEmanationTargetDamageRider";
        readonly sourceProcedureRef: string &
          import("effect/Brand").Brand<"BattleProcedureExecutionRef">;
        readonly sourceCombatantId: string &
          import("effect/Brand").Brand<"CreatureId"> &
          import("effect/Brand").Brand<"CombatantId">;
        readonly castOn: {
          readonly actorId: string &
            import("effect/Brand").Brand<"CreatureId"> &
            import("effect/Brand").Brand<"CombatantId">;
          readonly round: number &
            import("effect/Brand").Brand<"PositiveInteger"> &
            import("effect/Brand").Brand<"Round">;
        };
        readonly targetCombatantId: string &
          import("effect/Brand").Brand<"CreatureId"> &
          import("effect/Brand").Brand<"CombatantId">;
        readonly damage: {
          readonly expr: {
            readonly dice: number;
            readonly dieSize: number;
            readonly flat?: number;
            readonly spellcastingMod?: true;
            readonly abilityModifier?:
              | "cha"
              | "con"
              | "dex"
              | "int"
              | "str"
              | "wis";
          };
          readonly damageType:
            | "acid"
            | "bludgeoning"
            | "cold"
            | "fire"
            | "force"
            | "lightning"
            | "necrotic"
            | "piercing"
            | "poison"
            | "psychic"
            | "radiant"
            | "slashing"
            | "thunder";
        };
      },
      {
        readonly kind: "spellEmanationTargetDamageRider";
        readonly sourceProcedureRef: string;
        readonly sourceCombatantId: string;
        readonly castOn: {
          readonly actorId: string;
          readonly round: number;
        };
        readonly targetCombatantId: string;
        readonly damage: {
          readonly expr: {
            readonly dice: number;
            readonly dieSize: number;
            readonly flat?: number;
            readonly spellcastingMod?: true;
            readonly abilityModifier?:
              | "cha"
              | "con"
              | "dex"
              | "int"
              | "str"
              | "wis";
          };
          readonly damageType:
            | "acid"
            | "bludgeoning"
            | "cold"
            | "fire"
            | "force"
            | "lightning"
            | "necrotic"
            | "piercing"
            | "poison"
            | "psychic"
            | "radiant"
            | "slashing"
            | "thunder";
        };
      },
      never,
      never
    >,
  ]
>;
export type TemporaryAbilityCheckRollModeTemplate = {
  readonly effectRef?: never;
  readonly sourceCombatantId: CombatantId;
  readonly kind: "temporaryAbilityCheckRollMode";
  readonly expiresAt: DurationBattleActiveEffectExpiration;
};
export declare const TemporaryAbilityCheckRollModeTemplateSchema: Schema.Codec<
  {
    readonly effectRef?: never;
    readonly sourceCombatantId: string &
      import("effect/Brand").Brand<"CreatureId"> &
      import("effect/Brand").Brand<"CombatantId">;
    readonly kind: "temporaryAbilityCheckRollMode";
    readonly expiresAt: {
      readonly kind: "duration";
      readonly durationTicks: number &
        import("effect/Brand").Brand<"ElapsedTimeTicks">;
    };
  },
  {
    readonly effectRef?: never;
    readonly sourceCombatantId: string;
    readonly kind: "temporaryAbilityCheckRollMode";
    readonly expiresAt: {
      readonly kind: "duration";
      readonly durationTicks: number;
    };
  },
  never,
  never
>;
export type PerceptionGatedAttackRollDefenseTemplate = {
  readonly effectRef?: never;
  readonly sourceCombatantId: CombatantId;
  readonly kind: "perceptionGatedAttackRollDefense";
  readonly expiresAt: ConcentrationBattleActiveEffectExpiration;
};
export declare const PerceptionGatedAttackRollDefenseTemplateSchema: Schema.Codec<
  {
    readonly effectRef?: never;
    readonly sourceCombatantId: string &
      import("effect/Brand").Brand<"CreatureId"> &
      import("effect/Brand").Brand<"CombatantId">;
    readonly kind: "perceptionGatedAttackRollDefense";
    readonly expiresAt: {
      readonly kind: "concentration";
      readonly combatantId: string &
        import("effect/Brand").Brand<"CreatureId"> &
        import("effect/Brand").Brand<"CombatantId">;
      readonly durationTicks?: number &
        import("effect/Brand").Brand<"ElapsedTimeTicks">;
    };
  },
  {
    readonly effectRef?: never;
    readonly sourceCombatantId: string;
    readonly kind: "perceptionGatedAttackRollDefense";
    readonly expiresAt: {
      readonly kind: "concentration";
      readonly combatantId: string;
      readonly durationTicks?: number;
    };
  },
  never,
  never
>;
export type CreatureTypeProtectionTemplate = {
  readonly effectRef?: never;
  readonly sourceCombatantId: CombatantId;
  readonly kind: "creatureTypeProtection";
  readonly expiresAt: BattleActiveEffectExpiration;
} & CreatureTypeProtectionPolicy;
export declare const CreatureTypeProtectionTemplateSchema: Schema.Codec<
  {
    readonly effectRef?: never;
    readonly sourceCombatantId: string &
      import("effect/Brand").Brand<"CreatureId"> &
      import("effect/Brand").Brand<"CombatantId">;
    readonly kind: "creatureTypeProtection";
    readonly creatureTypes: readonly [
      (
        | "aberration"
        | "beast"
        | "celestial"
        | "construct"
        | "dragon"
        | "elemental"
        | "fey"
        | "fiend"
        | "giant"
        | "humanoid"
        | "monstrosity"
        | "ooze"
        | "plant"
        | "undead"
      ),
      ...(
        | "aberration"
        | "beast"
        | "celestial"
        | "construct"
        | "dragon"
        | "elemental"
        | "fey"
        | "fiend"
        | "giant"
        | "humanoid"
        | "monstrosity"
        | "ooze"
        | "plant"
        | "undead"
      )[],
    ];
    readonly protections: readonly [
      (
        | {
            readonly kind: "attack_rolls_against_target";
            readonly mode: "disadvantage";
          }
        | {
            readonly kind: "relevant_effect_protection";
            readonly conditions: readonly [
              (
                | "blinded"
                | "charmed"
                | "deafened"
                | "exhaustion"
                | "frightened"
                | "grappled"
                | "incapacitated"
                | "invisible"
                | "paralyzed"
                | "petrified"
                | "poisoned"
                | "prone"
                | "restrained"
                | "stunned"
                | "unconscious"
              ),
              ...(
                | "blinded"
                | "charmed"
                | "deafened"
                | "exhaustion"
                | "frightened"
                | "grappled"
                | "incapacitated"
                | "invisible"
                | "paralyzed"
                | "petrified"
                | "poisoned"
                | "prone"
                | "restrained"
                | "stunned"
                | "unconscious"
              )[],
            ];
            readonly possession: "included";
            readonly outcomes: readonly [
              (
                | {
                    readonly kind: "new_applications";
                    readonly result: "prevented";
                  }
                | {
                    readonly kind: "new_saves_against_existing_effects";
                    readonly mode: "advantage";
                  }
              ),
              ...(
                | {
                    readonly kind: "new_applications";
                    readonly result: "prevented";
                  }
                | {
                    readonly kind: "new_saves_against_existing_effects";
                    readonly mode: "advantage";
                  }
              )[],
            ];
          }
      ),
      ...(
        | {
            readonly kind: "attack_rolls_against_target";
            readonly mode: "disadvantage";
          }
        | {
            readonly kind: "relevant_effect_protection";
            readonly conditions: readonly [
              (
                | "blinded"
                | "charmed"
                | "deafened"
                | "exhaustion"
                | "frightened"
                | "grappled"
                | "incapacitated"
                | "invisible"
                | "paralyzed"
                | "petrified"
                | "poisoned"
                | "prone"
                | "restrained"
                | "stunned"
                | "unconscious"
              ),
              ...(
                | "blinded"
                | "charmed"
                | "deafened"
                | "exhaustion"
                | "frightened"
                | "grappled"
                | "incapacitated"
                | "invisible"
                | "paralyzed"
                | "petrified"
                | "poisoned"
                | "prone"
                | "restrained"
                | "stunned"
                | "unconscious"
              )[],
            ];
            readonly possession: "included";
            readonly outcomes: readonly [
              (
                | {
                    readonly kind: "new_applications";
                    readonly result: "prevented";
                  }
                | {
                    readonly kind: "new_saves_against_existing_effects";
                    readonly mode: "advantage";
                  }
              ),
              ...(
                | {
                    readonly kind: "new_applications";
                    readonly result: "prevented";
                  }
                | {
                    readonly kind: "new_saves_against_existing_effects";
                    readonly mode: "advantage";
                  }
              )[],
            ];
          }
      )[],
    ];
    readonly expiresAt:
      | {
          readonly kind: "startOfTurn";
          readonly combatantId: string &
            import("effect/Brand").Brand<"CreatureId"> &
            import("effect/Brand").Brand<"CombatantId">;
        }
      | {
          readonly kind: "endOfTurn";
          readonly combatantId: string &
            import("effect/Brand").Brand<"CreatureId"> &
            import("effect/Brand").Brand<"CombatantId">;
          readonly round: number &
            import("effect/Brand").Brand<"PositiveInteger"> &
            import("effect/Brand").Brand<"Round">;
        }
      | {
          readonly kind: "concentration";
          readonly combatantId: string &
            import("effect/Brand").Brand<"CreatureId"> &
            import("effect/Brand").Brand<"CombatantId">;
          readonly durationTicks?: number &
            import("effect/Brand").Brand<"ElapsedTimeTicks">;
        }
      | {
          readonly kind: "duration";
          readonly durationTicks: number &
            import("effect/Brand").Brand<"ElapsedTimeTicks">;
        }
      | {
          readonly kind: "untilDispelled";
        };
  },
  {
    readonly effectRef?: never;
    readonly sourceCombatantId: string;
    readonly kind: "creatureTypeProtection";
    readonly creatureTypes: readonly [
      (
        | "aberration"
        | "beast"
        | "celestial"
        | "construct"
        | "dragon"
        | "elemental"
        | "fey"
        | "fiend"
        | "giant"
        | "humanoid"
        | "monstrosity"
        | "ooze"
        | "plant"
        | "undead"
      ),
      ...(
        | "aberration"
        | "beast"
        | "celestial"
        | "construct"
        | "dragon"
        | "elemental"
        | "fey"
        | "fiend"
        | "giant"
        | "humanoid"
        | "monstrosity"
        | "ooze"
        | "plant"
        | "undead"
      )[],
    ];
    readonly protections: readonly [
      (
        | {
            readonly kind: "attack_rolls_against_target";
            readonly mode: "disadvantage";
          }
        | {
            readonly kind: "relevant_effect_protection";
            readonly conditions: readonly [
              (
                | "blinded"
                | "charmed"
                | "deafened"
                | "exhaustion"
                | "frightened"
                | "grappled"
                | "incapacitated"
                | "invisible"
                | "paralyzed"
                | "petrified"
                | "poisoned"
                | "prone"
                | "restrained"
                | "stunned"
                | "unconscious"
              ),
              ...(
                | "blinded"
                | "charmed"
                | "deafened"
                | "exhaustion"
                | "frightened"
                | "grappled"
                | "incapacitated"
                | "invisible"
                | "paralyzed"
                | "petrified"
                | "poisoned"
                | "prone"
                | "restrained"
                | "stunned"
                | "unconscious"
              )[],
            ];
            readonly possession: "included";
            readonly outcomes: readonly [
              (
                | {
                    readonly kind: "new_applications";
                    readonly result: "prevented";
                  }
                | {
                    readonly kind: "new_saves_against_existing_effects";
                    readonly mode: "advantage";
                  }
              ),
              ...(
                | {
                    readonly kind: "new_applications";
                    readonly result: "prevented";
                  }
                | {
                    readonly kind: "new_saves_against_existing_effects";
                    readonly mode: "advantage";
                  }
              )[],
            ];
          }
      ),
      ...(
        | {
            readonly kind: "attack_rolls_against_target";
            readonly mode: "disadvantage";
          }
        | {
            readonly kind: "relevant_effect_protection";
            readonly conditions: readonly [
              (
                | "blinded"
                | "charmed"
                | "deafened"
                | "exhaustion"
                | "frightened"
                | "grappled"
                | "incapacitated"
                | "invisible"
                | "paralyzed"
                | "petrified"
                | "poisoned"
                | "prone"
                | "restrained"
                | "stunned"
                | "unconscious"
              ),
              ...(
                | "blinded"
                | "charmed"
                | "deafened"
                | "exhaustion"
                | "frightened"
                | "grappled"
                | "incapacitated"
                | "invisible"
                | "paralyzed"
                | "petrified"
                | "poisoned"
                | "prone"
                | "restrained"
                | "stunned"
                | "unconscious"
              )[],
            ];
            readonly possession: "included";
            readonly outcomes: readonly [
              (
                | {
                    readonly kind: "new_applications";
                    readonly result: "prevented";
                  }
                | {
                    readonly kind: "new_saves_against_existing_effects";
                    readonly mode: "advantage";
                  }
              ),
              ...(
                | {
                    readonly kind: "new_applications";
                    readonly result: "prevented";
                  }
                | {
                    readonly kind: "new_saves_against_existing_effects";
                    readonly mode: "advantage";
                  }
              )[],
            ];
          }
      )[],
    ];
    readonly expiresAt:
      | {
          readonly kind: "startOfTurn";
          readonly combatantId: string;
        }
      | {
          readonly kind: "endOfTurn";
          readonly combatantId: string;
          readonly round: number;
        }
      | {
          readonly kind: "concentration";
          readonly combatantId: string;
          readonly durationTicks?: number;
        }
      | {
          readonly kind: "duration";
          readonly durationTicks: number;
        }
      | {
          readonly kind: "untilDispelled";
        };
  },
  never,
  never
>;
export type LinkedDefenseResistanceDamageShareTemplate = {
  readonly effectRef?: never;
  readonly sourceCombatantId: CombatantId;
  readonly kind: "linkedDefenseResistanceDamageShare";
  readonly expiresAt: DurationBattleActiveEffectExpiration;
};
export declare const LinkedDefenseResistanceDamageShareTemplateSchema: Schema.Codec<
  {
    readonly effectRef?: never;
    readonly sourceCombatantId: string &
      import("effect/Brand").Brand<"CreatureId"> &
      import("effect/Brand").Brand<"CombatantId">;
    readonly kind: "linkedDefenseResistanceDamageShare";
    readonly expiresAt: {
      readonly kind: "duration";
      readonly durationTicks: number &
        import("effect/Brand").Brand<"ElapsedTimeTicks">;
    };
  },
  {
    readonly effectRef?: never;
    readonly sourceCombatantId: string;
    readonly kind: "linkedDefenseResistanceDamageShare";
    readonly expiresAt: {
      readonly kind: "duration";
      readonly durationTicks: number;
    };
  },
  never,
  never
>;
export declare const SpellSiphoningAttackActiveEffectSchema: Schema.Codec<
  {
    readonly kind: "spellSiphoningAttack";
    readonly sourceCombatantId: string &
      import("effect/Brand").Brand<"CreatureId"> &
      import("effect/Brand").Brand<"CombatantId">;
    readonly sourceProcedureRef: string &
      import("effect/Brand").Brand<"BattleProcedureExecutionRef">;
    readonly effectRef: string &
      import("effect/Brand").Brand<"BattleEffectExecutionRef">;
    readonly expiresAt: {
      readonly kind: "concentration";
      readonly combatantId: string &
        import("effect/Brand").Brand<"CreatureId"> &
        import("effect/Brand").Brand<"CombatantId">;
      readonly durationTicks: number &
        import("effect/Brand").Brand<"ElapsedTimeTicks">;
    };
  },
  {
    readonly kind: "spellSiphoningAttack";
    readonly sourceCombatantId: string;
    readonly sourceProcedureRef: string;
    readonly effectRef: string;
    readonly expiresAt: {
      readonly kind: "concentration";
      readonly combatantId: string;
      readonly durationTicks: number;
    };
  },
  never,
  never
>;
export declare const SpatialMeleeSpellAttackProxyRepeatTargetingSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"unrestricted">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"fixedCombatant">;
      readonly combatantId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
    }>,
  ]
>;
