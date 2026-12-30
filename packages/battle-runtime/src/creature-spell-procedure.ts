// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SIPHONING_ATTACK_REPEAT
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-siphoning-attack-repeat
// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-SPELL-INVOCATION-UNRESTRICTED-001
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SPELL_INVOCATION_UNRESTRICTED
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SPIRITUAL_WEAPON_ATTACK_PROXY
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.FLAMING_SPHERE_HAZARD_LIFECYCLE
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.spell-invocation.unrestricted
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spiritual-weapon-attack-proxy
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-flaming-sphere-hazard-ram
import { trueFormOrigin } from "./active-effect/assumed-form.ts";
import type { ElapsedTimeTicks } from "@dnd/shared/elapsed-time";
import type {
  RepeatSpatialMeleeSpellAttackProxyLiveSpellProcedureExecution,
  RepositionMovableLightManifestationSpellProcedureExecution,
  SpellSiphoningAttackLiveProcedureExecution,
} from "./procedure-execution/spell-procedure-execution.ts";
import { Match, Result } from "effect";
import { spellEffectProcedureRef } from "./identity.ts";
import type { CreateSpatialMeleeSpellAttackProxySpellProcedureExecution } from "./procedure-execution/spell-procedure-execution.ts";
import type {
  BattleActiveEffect,
  BattleCreatureState,
  BattleExecutableSpellInvocation,
} from "./battle-state-execution.ts";
import type { BattleProcedureExecutionRef } from "./identity.ts";
import {
  characterRetainedSpellProcedureExecution,
  characterSpellProcedure,
} from "./character-execution-queries.ts";
import { statBlockSpellProcedure } from "./stat-block-spell-invocation-selection.ts";
export function creatureSpellProcedure(
  actor: BattleCreatureState,
  procedureRef: BattleProcedureExecutionRef,
): BattleExecutableSpellInvocation | undefined {
  return (
    creatureSiphoningSpellAttacks(actor).find(
      (invocation) => invocation.sourceProcedureRef === procedureRef,
    ) ??
    Match.value(actor.origin).pipe(
      Match.discriminatorsExhaustive("kind")({
        character: (origin) =>
          characterSpellProcedure(origin.execution, procedureRef, actor),
        statBlock: (origin) =>
          statBlockSpellProcedure(origin.execution, procedureRef) ??
          creatureSpellEffectProcedures(actor).find(
            (invocation) => invocation.sourceProcedureRef === procedureRef,
          ),
      }),
    )
  );
}

/**
 * Retained initial facts remain available to effects after casting resources
 * expire, and while a spell keeps their caster in another form.
 */
export function creatureRetainedSpellProcedureExecution(
  actor: BattleCreatureState,
  procedureRef: BattleProcedureExecutionRef,
) {
  return Match.value(trueFormOrigin(actor)).pipe(
    Match.discriminatorsExhaustive("kind")({
      character: (origin) =>
        characterRetainedSpellProcedureExecution(
          origin.execution,
          procedureRef,
        ),
      statBlock: (origin) =>
        statBlockSpellProcedure(origin.execution, procedureRef),
    }),
  );
}

/** Initial casting facts remain in the canonical execution owner after payment. */
export function creatureSpatialMeleeSpellAttackProxySource(
  actor: BattleCreatureState,
  procedureRef: BattleProcedureExecutionRef,
): CreateSpatialMeleeSpellAttackProxySpellProcedureExecution | undefined {
  const source = creatureRetainedSpellProcedureExecution(actor, procedureRef);
  return source?.procedure === "spatialMeleeSpellAttackProxy" &&
    source.operation === "createAndAttack"
    ? source
    : undefined;
}

/** Live Stat Block repeats derive from their effect and retained initial cast. */
type CreatureSpellEffectProcedure = (
  | RepeatSpatialMeleeSpellAttackProxyLiveSpellProcedureExecution
  | RepositionMovableLightManifestationSpellProcedureExecution
) & { readonly sourceProcedureRef: BattleProcedureExecutionRef };

export function creatureSpellEffectProcedures(
  actor: BattleCreatureState,
): readonly CreatureSpellEffectProcedure[] {
  if (actor.origin.kind !== "statBlock" || actor.trueForm !== undefined)
    return [];
  return actor.activeEffects.flatMap<CreatureSpellEffectProcedure>((effect) => {
    if (effect.kind === "movableLightManifestation") {
      return creatureMovableEmitterProcedure(actor, effect);
    }
    if (
      effect.kind !== "spatialMeleeSpellAttackProxy" ||
      effect.sourceCombatantId !== actor.combatantId
    )
      return [];
    const source = creatureSpatialMeleeSpellAttackProxySource(
      actor,
      effect.sourceProcedureRef,
    );
    if (
      source?.procedure !== "spatialMeleeSpellAttackProxy" ||
      source.operation !== "createAndAttack"
    )
      return [];
    const ref = spellEffectProcedureRef(
      effect.sourceProcedureRef,
      effect.effectRef,
    );
    if (Result.isFailure(ref)) return [];
    return [
      {
        spellRuleFacts: source.spellRuleFacts,
        access: { tag: "spellEffect", sourceCombatantId: actor.combatantId },
        resource: { tag: "none" },
        procedure: "spatialMeleeSpellAttackProxy",
        operation: "repositionAndAttack",
        actionCost: "bonusAction",
        activeEffect: effect,
        repeatTargeting: effect.repeatTargeting,
        targeting: { kind: "singleCombatant" },
        damage: source.damage,
        attackKind: source.attackKind,
        attackBonus: source.attackBonus,
        forceReachFeet: source.forceReachFeet,
        repeatMoveMaxFeet: source.repeatMoveMaxFeet,
        sourceProcedureRef: ref.success,
      },
    ];
  });
}

function movableEmitterHasCurrentConcentration(
  actor: BattleCreatureState,
  effect: Extract<
    BattleActiveEffect,
    { readonly kind: "movableLightManifestation" }
  >,
): boolean {
  return (
    effect.sourceCombatantId === actor.combatantId &&
    effect.expiresAt.combatantId === actor.combatantId &&
    effect.expiresAt.durationTicks > 0 &&
    actor.concentration?.effectKind === "spellEffect" &&
    actor.concentration.sourceProcedureRef === effect.sourceProcedureRef
  );
}

function creatureMovableEmitterProcedure(
  actor: BattleCreatureState,
  effect: Extract<
    BattleActiveEffect,
    { readonly kind: "movableLightManifestation" }
  >,
): readonly CreatureSpellEffectProcedure[] {
  if (!movableEmitterHasCurrentConcentration(actor, effect)) return [];
  const source = creatureRetainedSpellProcedureExecution(
    actor,
    effect.sourceProcedureRef,
  );
  if (
    source?.procedure !== "movableLightManifestation" ||
    source.operation !== "create" ||
    source.form !== effect.form
  )
    return [];
  const ref = spellEffectProcedureRef(
    effect.sourceProcedureRef,
    effect.effectRef,
  );
  if (Result.isFailure(ref)) return [];
  return [
    {
      spellRuleFacts: source.spellRuleFacts,
      access: { tag: "spellEffect", sourceCombatantId: actor.combatantId },
      resource: { tag: "none" },
      procedure: "movableLightManifestation",
      operation: "reposition",
      actionCost: "bonusAction",
      activeEffectRef: effect.effectRef,
      sourceManifestationProcedureRef: effect.sourceProcedureRef,
      maxMoveFeet: source.maxMoveFeet,
      rangeFeet: source.rangeFeet,
      spacingFeet: source.spacingFeet,
      sourceProcedureRef: ref.success,
    },
  ];
}

/** Repeat attacks derive the originally selected dice from the paid casting procedure. */
export function creatureSiphoningSpellAttacks(
  actor: BattleCreatureState,
): readonly (SpellSiphoningAttackLiveProcedureExecution & {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
})[] {
  if (actor.trueForm !== undefined) return [];
  return actor.activeEffects.flatMap((effect) => {
    if (effect.kind !== "spellSiphoningAttack") return [];
    const source = creatureSiphoningSpellAttackSource(actor, effect);
    if (source === undefined) return [];
    const ref = spellEffectProcedureRef(
      effect.sourceProcedureRef,
      effect.effectRef,
    );
    if (Result.isFailure(ref)) return [];
    return [
      {
        ...source,
        sourceProcedureRef: ref.success,
        access: { tag: "spellEffect", sourceCombatantId: actor.combatantId },
        resource: { tag: "none" },
        attackKind: source.attackKind,
        repeatSiphonDurationTicks: source.repeatSiphonDurationTicks,
      },
    ];
  });
}

export function creatureSiphoningSpellAttackSource(
  actor: BattleCreatureState,
  effect: Extract<
    BattleActiveEffect,
    { readonly kind: "spellSiphoningAttack" }
  >,
) {
  if (
    !siphoningEffectMatchesCaster(actor, effect) ||
    actor.concentration?.effectKind !== "spellEffect" ||
    actor.concentration.sourceProcedureRef !== effect.sourceProcedureRef
  )
    return undefined;
  const source = creatureRetainedSpellProcedureExecution(
    actor,
    effect.sourceProcedureRef,
  );
  return source !== undefined &&
    spellAttackHasSiphoningRepeat(source) &&
    hasSiphoningEffectDuration(
      effect.expiresAt.durationTicks,
      source.repeatSiphonDurationTicks,
    )
    ? source
    : undefined;
}

function siphoningEffectMatchesCaster(
  actor: BattleCreatureState,
  effect: Extract<
    BattleActiveEffect,
    { readonly kind: "spellSiphoningAttack" }
  >,
): boolean {
  return (
    effect.sourceCombatantId === actor.combatantId &&
    effect.expiresAt.combatantId === actor.combatantId
  );
}

function hasSiphoningEffectDuration(
  duration: ElapsedTimeTicks,
  maximum: ElapsedTimeTicks,
): boolean {
  return duration > 0 && duration <= maximum;
}

export function spellAttackHasSiphoningRepeat<Invocation extends object>(
  invocation: Invocation,
): invocation is Invocation & {
  readonly procedure: "spellAttackDamage";
  readonly attackKind: "melee_spell_attack";
  readonly repeatSiphonDurationTicks: ElapsedTimeTicks;
} {
  return (
    "procedure" in invocation &&
    invocation.procedure === "spellAttackDamage" &&
    "attackKind" in invocation &&
    invocation.attackKind === "melee_spell_attack" &&
    "repeatSiphonDurationTicks" in invocation &&
    typeof invocation.repeatSiphonDurationTicks === "number"
  );
}
