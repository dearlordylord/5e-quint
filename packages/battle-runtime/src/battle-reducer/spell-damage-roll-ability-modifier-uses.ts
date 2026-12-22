// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
import type { DamageType } from "@dnd/shared/types";
import type { DiceExpr } from "@dnd/surface/surface/types";

import type {
  BattleTurnAnchor,
  SpatialMeleeSpellAttackProxyActiveEffect,
} from "../active-effect/types.ts";
import {
  type BattleCreatureState,
  type BattleFill,
  type BattleResolutionResult,
  type BattleRolledDiceFill,
  type BattleSpellCasting,
  type BattleSpellDamageRollAbilityModifierUse,
  type BattleState,
  validateRolledDiceFillForDiceExpr,
} from "../battle-state-execution.ts";
import type {
  BattleEffectExecutionRef,
  BattleProcedureExecutionRef,
  CombatantId,
} from "../identity.ts";
import {
  characterRetainedSpellProcedureExecution,
  characterSpellProcedureExecution,
} from "../character-execution-queries.ts";
import { spellCastingOnCurrentTurn } from "./spell-casting-turn.ts";
import {
  additionAmountForGroup,
  type BattleSpellDamageRollAbilityModifierOption,
  isRiderSpellDamageRollAbilityModifier,
  selectedSpellDamageRollAbilityModifierAdditions,
  spellDamageRollAbilityModifierOptions,
  spellDamageRollAbilityModifierOptionsWithoutFeatures,
  type SpellDamageRollAbilityModifierOptions,
  type SpellDamageRollAbilityModifierSpellFacts,
} from "./spell-damage-roll-ability-modifier.ts";

function sameSpellCasting(
  left: BattleSpellCasting,
  right: BattleSpellCasting,
): boolean {
  return (
    left.spellProcedureRef === right.spellProcedureRef &&
    left.castOn.actorId === right.castOn.actorId &&
    left.castOn.round === right.castOn.round
  );
}

function spellDamageRollAbilityModifierUses(
  caster: BattleCreatureState | undefined,
): readonly BattleSpellDamageRollAbilityModifierUse[] {
  return caster?.origin.kind === "character"
    ? caster.origin.spellDamageRollAbilityModifierUses
    : [];
}

/**
 * The options whose feature the casting hasn't used yet: a lasting spell's
 * later damage roll doesn't offer a modifier an earlier roll of the same
 * casting took, on its casting turn or a later one (ASSUMPTIONS.md A95).
 */
function spellDamageRollAbilityModifierOptionsUnusedByCasting(
  caster: BattleCreatureState | undefined,
  casting: BattleSpellCasting,
  options: readonly BattleSpellDamageRollAbilityModifierOption[] | null,
): SpellDamageRollAbilityModifierOptions {
  return spellDamageRollAbilityModifierOptionsWithoutFeatures(
    options,
    spellDamageRollAbilityModifierUses(caster)
      .filter((use) => sameSpellCasting(use.casting, casting))
      .map((use) => use.featureProcedureRef),
  );
}

/**
 * The state with the modifiers the damage rolls took recorded as the
 * casting's uses, so the casting's later rolls don't offer them again.
 */
export function stateWithSpellDamageRollAbilityModifierUses(
  state: BattleState,
  casterId: CombatantId,
  casting: BattleSpellCasting,
  damageRolls: readonly BattleFill[],
): BattleState {
  return stateWithCastingFeatureUses(
    state,
    casterId,
    casting,
    damageRolls
      .flatMap((fill) =>
        fill.kind === "rolledDice"
          ? (fill.spellDamageRollAbilityModifiers ?? [])
          : [],
      )
      // A rider's modifier is its own casting's use, recorded where the
      // rider's damage is dealt, not this casting's.
      .filter((modifier) => !isRiderSpellDamageRollAbilityModifier(modifier))
      .map((modifier) => modifier.procedureRef),
  );
}

/** The state with the features' modifiers recorded as the casting's uses. */
function stateWithCastingFeatureUses(
  state: BattleState,
  casterId: CombatantId,
  casting: BattleSpellCasting,
  featureProcedureRefs: readonly BattleProcedureExecutionRef[],
): BattleState {
  const caster = state.combatants.get(casterId);
  if (caster?.origin.kind !== "character") return state;
  const recorded = caster.origin.spellDamageRollAbilityModifierUses;
  const added = featureProcedureRefs
    .map((featureProcedureRef) => ({ featureProcedureRef, casting }))
    .filter(
      (use) =>
        !recorded.some(
          (existing) =>
            existing.featureProcedureRef === use.featureProcedureRef &&
            sameSpellCasting(existing.casting, casting),
        ),
    );
  if (added.length === 0) return state;
  return {
    ...state,
    combatants: new Map(state.combatants).set(casterId, {
      ...caster,
      origin: {
        ...caster.origin,
        spellDamageRollAbilityModifierUses: [...recorded, ...added],
      },
    }),
  };
}

/**
 * The casting whose damage rolls the subject's procedure makes: the spell it
 * casts on the current turn, or for Spiritual Weapon's later attack, the
 * casting that created the force. Another lasting spell's own later procedure
 * (Heat Metal's Bonus Action repeat) and a mark's transfer aren't castings;
 * their owners record their rolls against the casting their effect came from.
 */
function subjectProcedureCasting(
  state: BattleState,
  subject: {
    readonly actorId: CombatantId;
    readonly procedureRef: BattleProcedureExecutionRef;
  },
): BattleSpellCasting | undefined {
  const caster = state.combatants.get(subject.actorId);
  if (caster?.origin.kind !== "character") return undefined;
  const procedure = characterSpellProcedureExecution(
    caster.origin.execution,
    subject.procedureRef,
  );
  if (procedure === undefined) return undefined;
  if ("access" in procedure) {
    return procedure.access.tag === "spellEffect"
      ? undefined
      : spellCastingOnCurrentTurn(state, subject.procedureRef);
  }
  return procedure.procedure === "spatialMeleeSpellAttackProxy" &&
    procedure.operation === "repositionAndAttack"
    ? spatialMeleeSpellAttackProxyRepeatCasting(
        caster,
        procedure.activeEffectRef,
      )
    : undefined;
}

/** The casting that created the force a Spiritual Weapon repeat moves. */
function spatialMeleeSpellAttackProxyRepeatCasting(
  caster: BattleCreatureState,
  forceRef: BattleEffectExecutionRef,
): BattleSpellCasting | undefined {
  const force = caster.activeEffects.find(
    (effect): effect is SpatialMeleeSpellAttackProxyActiveEffect =>
      effect.kind === "spatialMeleeSpellAttackProxy" &&
      effect.effectRef === forceRef,
  );
  return force === undefined
    ? undefined
    : laterSpellDamageRollCasting(
        spatialMeleeSpellAttackProxyDamageRollSource(force),
      );
}

/**
 * Whether the cast's result holds its final state: resolved, or stopped at a
 * durable checkpoint whose continuation finishes without replaying the cast
 * (an after-damage Reaction window opened once its damage was dealt). A
 * replayed cast comes back through the dispatcher, which records it then.
 */
function castResultHoldsItsDamage(
  result: BattleResolutionResult,
): result is Extract<
  BattleResolutionResult,
  { readonly tag: "resolved" | "needsHoles" }
> {
  if (result.tag === "resolved") return true;
  if (result.tag !== "needsHoles" || result.checkpointBoundary === undefined) {
    return false;
  }
  const frame = result.state.interruptStack.at(-1);
  return (
    frame !== undefined &&
    frame.kind !== "replayContinuation" &&
    (frame.kind !== "interruptCheckpoint" ||
      frame.frame.continuation.kind !== "replay")
  );
}

/**
 * A cast's result with the modifiers its damage rolls took recorded against
 * the casting: the cast subject's spell procedure on the current turn, or the
 * casting a Spiritual Weapon's later attack belongs to.
 */
export function castResultWithSpellDamageRollAbilityModifierUses(
  result: BattleResolutionResult,
  cast: {
    readonly subject: {
      readonly actorId: CombatantId;
      readonly procedureRef: BattleProcedureExecutionRef;
    };
    readonly fills: readonly BattleFill[];
  },
): BattleResolutionResult {
  if (!castResultHoldsItsDamage(result)) return result;
  const casting = subjectProcedureCasting(result.state, cast.subject);
  if (casting === undefined) return result;
  return {
    ...result,
    state: stateWithSpellDamageRollAbilityModifierUses(
      result.state,
      cast.subject.actorId,
      casting,
      cast.fills,
    ),
  };
}

/**
 * A lasting spell's later damage roll's source: the caster, the spell
 * procedure they cast and the turn they cast it on.
 */
export type LaterSpellDamageRollSource = {
  readonly sourceCombatantId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly castOn: BattleTurnAnchor;
};

function laterSpellDamageRollCasting(
  source: LaterSpellDamageRollSource,
): BattleSpellCasting {
  return {
    spellProcedureRef: source.sourceProcedureRef,
    castOn: source.castOn,
  };
}

/**
 * A Spiritual Weapon force's later attack's damage roll source: the casting
 * that created the force, on the turn it started.
 */
export function spatialMeleeSpellAttackProxyDamageRollSource(
  force: SpatialMeleeSpellAttackProxyActiveEffect,
): LaterSpellDamageRollSource {
  return {
    sourceCombatantId: force.sourceCombatantId,
    sourceProcedureRef: force.sourceProcedureRef,
    castOn: force.startedOn,
  };
}

/** The spell facts a modifier's filter reads, from the caster's procedure. */
function castSpellRuleFacts(
  caster: BattleCreatureState | undefined,
  spellProcedureRef: BattleProcedureExecutionRef,
): SpellDamageRollAbilityModifierSpellFacts | undefined {
  if (caster?.origin.kind !== "character") return undefined;
  const procedure = characterRetainedSpellProcedureExecution(
    caster.origin.execution,
    spellProcedureRef,
  );
  return procedure !== undefined && "spellRuleFacts" in procedure
    ? procedure.spellRuleFacts
    : undefined;
}

/**
 * The modifiers the caster can add to a lasting spell's later damage roll:
 * those of features whose filter admits the spell that its casting hasn't
 * used on an earlier roll (ASSUMPTIONS.md A95). A roll with no source belongs
 * to no spell, so it has none.
 */
export function laterSpellDamageRollAbilityModifierOptions(
  state: BattleState,
  source: LaterSpellDamageRollSource | null,
  damageType: DamageType,
): SpellDamageRollAbilityModifierOptions {
  if (source === null) return null;
  const caster = state.combatants.get(source.sourceCombatantId);
  const spell = castSpellRuleFacts(caster, source.sourceProcedureRef);
  return spell === undefined
    ? null
    : spellDamageRollAbilityModifierOptionsUnusedByCasting(
        caster,
        laterSpellDamageRollCasting(source),
        spellDamageRollAbilityModifierOptions(caster, spell, [damageType]),
      );
}

/**
 * The amount the modifiers a later damage roll names add to it. Its fill's
 * validation ({@link validateLaterSpellDamageRollFill}) checks them against
 * the hole's offer; the amount reads the feature's modifier alone, so it stays
 * the same once the roll's use is recorded for the casting.
 */
export function laterSpellDamageRollAbilityModifierAmount(
  state: BattleState,
  source: LaterSpellDamageRollSource | null,
  damageType: DamageType,
  roll: Pick<BattleRolledDiceFill, "spellDamageRollAbilityModifiers">,
): number {
  if (source === null) return 0;
  const caster = state.combatants.get(source.sourceCombatantId);
  const spell = castSpellRuleFacts(caster, source.sourceProcedureRef);
  const additions =
    spell === undefined
      ? null
      : selectedSpellDamageRollAbilityModifierAdditions(
          spellDamageRollAbilityModifierOptions(caster, spell, [damageType]) ??
            [],
          roll,
        );
  return additions?.tag === "additions"
    ? additionAmountForGroup(additions.additions, 0)
    : 0;
}

/**
 * Why a later damage roll fill doesn't match its hole: a modifier the hole
 * doesn't offer, or dice that don't match the roll.
 */
export function validateLaterSpellDamageRollFill(
  state: BattleState,
  source: LaterSpellDamageRollSource | null,
  damage: { readonly expr: DiceExpr; readonly damageType: DamageType },
  roll: BattleRolledDiceFill,
): string | null {
  const additions = selectedSpellDamageRollAbilityModifierAdditions(
    laterSpellDamageRollAbilityModifierOptions(
      state,
      source,
      damage.damageType,
    ) ?? [],
    roll,
  );
  if (additions.tag === "invalid") return additions.message;
  const { spellDamageRollAbilityModifiers: _modifiers, ...rolledDice } = roll;
  return validateRolledDiceFillForDiceExpr(rolledDice, damage.expr);
}

/**
 * Why one of a turn's later damage rolls doesn't match its hole, checked in
 * order with each earlier roll's modifiers recorded for its casting, so two
 * rolls of one casting can't both take a feature's modifier.
 */
export function laterSpellDamageRollsIssue(
  state: BattleState,
  rolls: readonly {
    readonly source: LaterSpellDamageRollSource;
    readonly damage: {
      readonly expr: DiceExpr;
      readonly damageType: DamageType;
    };
    readonly roll: BattleRolledDiceFill;
  }[],
): string | null {
  let checked = state;
  for (const { source, damage, roll } of rolls) {
    const issue = validateLaterSpellDamageRollFill(
      checked,
      source,
      damage,
      roll,
    );
    if (issue !== null) return issue;
    checked = stateWithLaterSpellDamageRollAbilityModifierUses(
      checked,
      source,
      roll,
    );
  }
  return null;
}

/** The state with a later damage roll's modifiers recorded for its casting. */
export function stateWithLaterSpellDamageRollAbilityModifierUses(
  state: BattleState,
  source: LaterSpellDamageRollSource | null,
  roll: BattleRolledDiceFill,
): BattleState {
  if (source === null) return state;
  return stateWithSpellDamageRollAbilityModifierUses(
    state,
    source.sourceCombatantId,
    laterSpellDamageRollCasting(source),
    [roll],
  );
}

/**
 * The state with the features' modifiers recorded as a later damage roll's
 * casting's uses: a roll whose modifiers its owner already sorted by casting
 * (a rider's roll inside a spell attack's damage roll).
 */
export function stateWithLaterSpellDamageRollFeatureUses(
  state: BattleState,
  source: LaterSpellDamageRollSource,
  featureProcedureRefs: readonly BattleProcedureExecutionRef[],
): BattleState {
  return stateWithCastingFeatureUses(
    state,
    source.sourceCombatantId,
    laterSpellDamageRollCasting(source),
    featureProcedureRefs,
  );
}
