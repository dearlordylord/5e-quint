import type {
  BattleActiveEffect,
  BattleState,
} from "../battle-state-execution.ts";
import { creatureRetainedSpellProcedureExecution } from "../creature-spell-procedure.ts";
import type { BattleActiveEffectSource } from "../active-effect/source.ts";
import type { SpellPostDamageRider } from "../procedure-execution/spell-execution-vocabulary.ts";
import { CREATURE_REVEAL_EMISSION_RADIUS_FEET } from "./domain-constants.ts";

export function spellAttackRidersIncludeCreatureRevealPair(
  riders: readonly SpellPostDamageRider[],
): boolean {
  return (
    riders.some(({ kind }) => kind === "invisibleBenefitDenied") &&
    riders.some(
      (rider) =>
        rider.kind === "lightEmission" &&
        rider.emission.kind === "dim" &&
        Number(rider.emission.radiusFeet) ===
          CREATURE_REVEAL_EMISSION_RADIUS_FEET &&
        rider.expiresAt === "endOfCasterNextTurn",
    )
  );
}

export function spellOccurrenceSourceIncludesCreatureRevealPair(
  state: BattleState,
  source: BattleActiveEffectSource,
): boolean {
  const procedure = spellProcedureBoundToOccurrenceSource(state, source);
  return (
    procedure.procedure === "spellAttackDamage" &&
    spellAttackRidersIncludeCreatureRevealPair(procedure.postDamageRiders)
  );
}

type RetainedSpellProcedure = NonNullable<
  ReturnType<typeof creatureRetainedSpellProcedureExecution>
>;

/** The active effects whose rules are read from the casting that made them. */
const CASTING_BOUND_ACTIVE_EFFECT_KINDS = [
  "afterHitDamageAndIllumination",
  "areaMovementDistanceDamage",
  "controlledVerticalSuspension",
  "creatureTypeWardedArea",
  "directionalPersistentArea",
  "fixedCostMovementReplacement",
  "grantedAreaSaveDamageAction",
  "invisibleBenefitDenied",
  "magicSuppressionEmanation",
  "magicalDarknessPointOrigin",
  "persistentAreaSaveComposite",
  "persistentAreaSaveCondition",
  "persistentAreaSaveConditionEscape",
  "persistentAreaSaveDamage",
  "persistentAreaTrait",
  "rolledTurnBehavior",
  "saveGatedTargetProjection",
  "saveGatedTurnConstraintBundle",
  "targetingSaveInterdiction",
  "weaponAttackDamageEnhancement",
] as const satisfies readonly BattleActiveEffect["kind"][];

type CastingBoundActiveEffect = Extract<
  BattleActiveEffect,
  { readonly kind: (typeof CASTING_BOUND_ACTIVE_EFFECT_KINDS)[number] }
>;

const castingBoundActiveEffectKinds: ReadonlySet<BattleActiveEffect["kind"]> =
  new Set(CASTING_BOUND_ACTIVE_EFFECT_KINDS);

function isCastingBoundActiveEffect(
  effect: BattleActiveEffect,
): effect is CastingBoundActiveEffect {
  return castingBoundActiveEffectKinds.has(effect.kind);
}

function retainedSpellProcedure(
  state: BattleState,
  source: BattleActiveEffectSource,
): RetainedSpellProcedure | undefined {
  const sourceCombatant = state.combatants.get(source.sourceCombatantId);
  return sourceCombatant === undefined
    ? undefined
    : creatureRetainedSpellProcedureExecution(
        sourceCombatant,
        source.sourceProcedureRef,
      );
}

/** Whether the battle has the casting of every effect, outline and light that needs one. */
export function everyLastingSpellHasItsCasting(state: BattleState): boolean {
  const sources: readonly BattleActiveEffectSource[] = [
    ...[...state.combatants.values()].flatMap(({ activeEffects }) =>
      activeEffects.filter(isCastingBoundActiveEffect),
    ),
    ...state.objectOutlines,
    ...state.lightEmitters.filter(
      (emitter) =>
        emitter.kind === "spellLightEmitter" &&
        emitter.attachment.kind === "combatant",
    ),
  ];
  return sources.every(
    (source) => retainedSpellProcedure(state, source) !== undefined,
  );
}

export function spellProcedureBoundToOccurrenceSource(
  state: BattleState,
  source: BattleActiveEffectSource,
): RetainedSpellProcedure {
  const procedure = retainedSpellProcedure(state, source);
  if (procedure === undefined) {
    throw new Error(
      `Missing retained spell casting for ${source.sourceCombatantId} (${source.sourceProcedureRef}).`,
    );
  }
  return procedure;
}

export function spellProcedureBoundToActiveEffect(
  state: BattleState,
  effect: CastingBoundActiveEffect,
): RetainedSpellProcedure {
  return spellProcedureBoundToOccurrenceSource(state, effect);
}
