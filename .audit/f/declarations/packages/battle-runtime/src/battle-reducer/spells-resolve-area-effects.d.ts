import type { SpellProcedureExecution } from "../character-execution.ts";
import type {
  ActionSpellBattleResolutionInput,
  BonusActionSpellBattleResolutionInput,
  BattleExecutableSpellInvocation,
  BattleOriginAttachedPersistentAreaSaveDamageInvocation,
  BattleResolutionResult,
} from "../battle-state-execution.ts";
import type { GlyphStoredAreaOngoingProcedure } from "../glyph-stored-spell-invocation.ts";
import type { CombatantId } from "../identity.ts";
import type { SpellFillSet } from "./spells-resolve-fill-set.ts";
import type { CharacterBattleMetamagicOptionFact } from "../character-battle-resource-execution.ts";
export type StoredGlyphAreaOngoingSpellInvocation = Extract<
  SpellProcedureExecution,
  {
    readonly procedure: GlyphStoredAreaOngoingProcedure;
  }
>;
type AreaOngoingSpellReleaseResource =
  | {
      readonly kind: "ordinarySpellCast";
      readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
    }
  | {
      readonly kind: "storedGlyphSpellRelease";
      readonly selfOriginAreaAnchorId: CombatantId;
    };
export declare function resolveStoredGlyphAreaOngoingSpellRelease(input: {
  readonly input: ActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: StoredGlyphAreaOngoingSpellInvocation;
  readonly fillSet: Extract<
    SpellFillSet,
    {
      readonly tag: "ok";
    }
  >;
  readonly selfOriginAreaAnchorId: CombatantId;
}): BattleResolutionResult;
export declare function resolvePersistentAreaTraitSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "persistentAreaTrait";
    }
  >;
  readonly fillSet: Extract<
    SpellFillSet,
    {
      readonly tag: "ok";
    }
  >;
  readonly releaseResource?: AreaOngoingSpellReleaseResource;
}): BattleResolutionResult;
export declare function resolveMagicalDarknessPointOriginSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "magicalDarknessPointOrigin";
    }
  >;
  readonly fillSet: Extract<
    SpellFillSet,
    {
      readonly tag: "ok";
    }
  >;
  readonly releaseResource?: AreaOngoingSpellReleaseResource;
}): BattleResolutionResult;
export declare function resolveRamMovablePersistentAreaSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "persistentAreaSaveDamage";
      readonly lifecycle: {
        readonly kind: "casterActionReposition";
        readonly actionCost: "bonusAction";
      };
    }
  >;
  readonly fillSet: Extract<
    SpellFillSet,
    {
      readonly tag: "ok";
    }
  >;
  readonly releaseResource?: AreaOngoingSpellReleaseResource;
}): BattleResolutionResult;
export declare function resolveAreaMovementDistanceDamageSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "areaMovementDistanceDamage";
    }
  >;
  readonly fillSet: Extract<
    SpellFillSet,
    {
      readonly tag: "ok";
    }
  >;
  readonly releaseResource?: AreaOngoingSpellReleaseResource;
}): BattleResolutionResult;
export declare function resolveMovablePersistentAreaSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "persistentAreaSaveDamage";
      readonly lifecycle: {
        readonly kind: "casterActionReposition";
        readonly actionCost: "magicAction";
      };
    }
  >;
  readonly fillSet: Extract<
    SpellFillSet,
    {
      readonly tag: "ok";
    }
  >;
  readonly releaseResource?: AreaOngoingSpellReleaseResource;
}): BattleResolutionResult;
export declare function resolvePersistentAreaSaveConditionEscapeSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "persistentAreaSaveConditionEscape";
    }
  >;
  readonly fillSet: Extract<
    SpellFillSet,
    {
      readonly tag: "ok";
    }
  >;
  readonly releaseResource?: AreaOngoingSpellReleaseResource;
}): BattleResolutionResult;
export declare function resolvePersistentAreaSaveCompositeSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "persistentAreaSaveComposite";
    }
  >;
  readonly fillSet: Extract<
    SpellFillSet,
    {
      readonly tag: "ok";
    }
  >;
}): BattleResolutionResult;
export declare function resolveStationaryPersistentAreaAreaHazardSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "persistentAreaSaveDamage";
      readonly lifecycle: {
        readonly kind: "stationary";
      };
    }
  >;
  readonly fillSet: Extract<
    SpellFillSet,
    {
      readonly tag: "ok";
    }
  >;
  readonly releaseResource?: AreaOngoingSpellReleaseResource;
}): BattleResolutionResult;
export declare function resolveTranslatingPersistentAreaAreaHazardSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "persistentAreaSaveDamage";
      readonly lifecycle: {
        readonly kind: "sourceTurnTranslation";
      };
    }
  >;
  readonly fillSet: Extract<
    SpellFillSet,
    {
      readonly tag: "ok";
    }
  >;
  readonly releaseResource?: AreaOngoingSpellReleaseResource;
}): BattleResolutionResult;
export declare function resolveOriginAttachedPersistentAreaAreaHazardSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: BattleOriginAttachedPersistentAreaSaveDamageInvocation;
  readonly fillSet: Extract<
    SpellFillSet,
    {
      readonly tag: "ok";
    }
  >;
}): BattleResolutionResult;
export declare function resolveDirectionalPersistentAreaSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "directionalPersistentArea";
    }
  >;
  readonly fillSet: Extract<
    SpellFillSet,
    {
      readonly tag: "ok";
    }
  >;
  readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
  readonly releaseResource?: AreaOngoingSpellReleaseResource;
}): BattleResolutionResult;
export {};
