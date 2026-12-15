// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.ongoing-feature-metamagic-options-per-spell
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-cast-governor-quickened
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-careful-save-protection
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-heightened-save-disadvantage
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-damage-type-substitution
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-cast-range-increase
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-cast-duration-and-concentration
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-cast-component-suppression unit-feature.metamagic-damage-dice-reroll
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-effective-level-extra-target
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-missed-spell-attack-reroll
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.METAMAGIC_QUICKENED_CAST_GOVERNOR BATTLE.FEATURE.METAMAGIC_CAREFUL_SAVE_PROTECTION BATTLE.FEATURE.METAMAGIC_HEIGHTENED_SAVE_DISADVANTAGE BATTLE.FEATURE.METAMAGIC_TRANSMUTED_DAMAGE_TYPE_SUBSTITUTION BATTLE.FEATURE.METAMAGIC_TWINNED_EFFECTIVE_LEVEL_EXTRA_TARGET BATTLE.FEATURE.METAMAGIC_DISTANT_CAST_RANGE_INCREASE BATTLE.FEATURE.METAMAGIC_EXTENDED_CAST_DURATION_CONCENTRATION BATTLE.FEATURE.METAMAGIC_SUBTLE_COMPONENT_SUPPRESSION BATTLE.FEATURE.METAMAGIC_SEEKING_SPELL_ATTACK_REROLL BATTLE.FEATURE.METAMAGIC_EMPOWERED_DAMAGE_DICE_REROLL

import * as Result from "effect/Result";
import { canSpendBonusAction } from "@dnd/shared-algebras/action-economy-algebra";
import { abilityScoreToMod, type DieRollResult } from "@dnd/shared/types";
import type {
  BattleCreatureState,
  BattleRolledDiceFill,
  BattleSpellDamageDieReroll,
  BattleSpellDamageRerollOption,
  BattleSpellAttackRerollOption,
  BattleState,
} from "../battle-state-execution.ts";
import type {
  BattleSubject,
  SpellMetamagicSelection,
} from "../battle-subjects.ts";
import {
  characterBattleResourceIsPointPool,
  spendCharacterPointPoolResource,
  type CharacterBattleMetamagicEffectKind,
  type CharacterBattleMetamagicOptionFact,
  type CharacterBattlePointPoolResourceState,
} from "../character-battle-resource-execution.ts";
import type { CombatantId } from "../identity.ts";
import type {
  RuntimeSpellProcedureExecution,
  SpellProcedureExecution,
} from "../character-execution.ts";
import { combatantHasLevelOnePlusSpellCastThisTurn } from "./spell-turn-resources.ts";
import { metamagicOptionsPerSpell } from "./ongoing-feature-augment.ts";
import {
  spellExecutionClassForProcedure,
  spellProcedureHasQuickenedActionCostRewrite,
  type SpellProcedureWithQuickenedActionCostRewrite,
} from "./spell-execution-facts.ts";
import {
  DISTANT_METAMAGIC_EFFECT_KIND,
  distantSpellRangeModifierFact,
  distantSpellRangeProjectionIssue,
  EMPOWERED_METAMAGIC_EFFECT_KIND,
  EXTENDED_METAMAGIC_EFFECT_KIND,
  extendedSpellDurationModifierFact,
  extendedSpellDurationProjectionIssue,
  isSpellMetamagicApplicationFactWithoutSelectionPayload,
  metamagicApplicationsIncludeQuickened,
  metamagicSorceryPointCost,
  metamagicSorceryPointSpendIssue,
  QUICKENED_METAMAGIC_EFFECT_KIND,
  saveMetamagicSupportIssue,
  SEEKING_METAMAGIC_EFFECT_KIND,
  subtleSpellComponentProjectionFact,
  subtleSpellComponentProjectionIssue,
  SUBTLE_METAMAGIC_EFFECT_KIND,
  TRANSMUTED_METAMAGIC_EFFECT_KIND,
  transmutedSpellDamageTypeSubstitutionIssue,
  transmutedSpellSelectionTargetDamageType,
  TWINNED_METAMAGIC_EFFECT_KIND,
  twinnedSpellTargetCountProjectionIssue,
  type SpellMetamagicApplicationFact,
} from "./metamagic-support.ts";
export {
  CAREFUL_METAMAGIC_EFFECT_KIND,
  discoverDistantSpellMetamagicSelections,
  discoverExtendedSpellMetamagicSelections,
  discoverSpellMetamagicSelections,
  discoverSubtleSpellMetamagicSelections,
  discoverTransmutedSpellMetamagicSelections,
  discoverTwinnedSpellMetamagicSelections,
  DISTANT_METAMAGIC_EFFECT_KIND,
  distantSpellRangeModifierForApplications,
  EMPOWERED_METAMAGIC_EFFECT_KIND,
  EXTENDED_METAMAGIC_EFFECT_KIND,
  EXTENDED_SPELL_METAMAGIC_SELECTION,
  extendedSpellDurationModifierForApplications,
  HEIGHTENED_METAMAGIC_EFFECT_KIND,
  metamagicActionCostOverride,
  metamagicApplicationsIncludeQuickened,
  QUICKENED_METAMAGIC_EFFECT_KIND,
  QUICKENED_SPELL_METAMAGIC_SELECTION,
  SEEKING_METAMAGIC_EFFECT_KIND,
  spellMetamagicApplications,
  SUBTLE_METAMAGIC_EFFECT_KIND,
  subtleSpellComponentProjectionForApplications,
  TRANSMUTED_METAMAGIC_EFFECT_KIND,
  transmutedSpellDamageInvocation,
  TWINNED_METAMAGIC_EFFECT_KIND,
  TWINNED_SPELL_METAMAGIC_SELECTION,
  twinnedSpellTargetCountInvocation,
} from "./metamagic-support.ts";

export const DISTANT_METAMAGIC_UNSUPPORTED_MESSAGE =
  "Distant Spell is supported only for promoted spell target witnesses that carry cast-local range facts without trusting authored spell identity.";
export const EXTENDED_METAMAGIC_UNSUPPORTED_MESSAGE =
  "Extended Spell is supported only for promoted duration-bearing spell witnesses that carry cast-local duration facts and same-occurrence Concentration save Advantage.";
export const SUBTLE_METAMAGIC_UNSUPPORTED_MESSAGE =
  "Subtle Spell is supported only for action-time spell casts with Verbal, Somatic, or Material component requirements.";
export const TWINNED_METAMAGIC_UNSUPPORTED_MESSAGE =
  "Twinned Spell is not supported until upcast target-count projection can increase effective spell level by 1 only for procedures whose higher-slot shape targets one additional creature without duplicating spell slot state.";
export const EMPOWERED_METAMAGIC_UNSUPPORTED_MESSAGE =
  "Empowered Spell is not supported until spell damage roll fills carry a typed post-roll reroll boundary that selects original damage dice up to the caster's Charisma modifier and replaces them with forced new rolls without storing reroll opportunity state.";
export const SEEKING_METAMAGIC_UNSUPPORTED_MESSAGE =
  "Seeking Spell is supported only as a post-miss spell attack reroll fill that replaces one missed d20 with the forced new roll without storing reroll opportunity state.";

export const QUICKENED_ACTION_SPELL_PROCEDURE_UNSUPPORTED_MESSAGE =
  "Quickened Spell is not supported for this action-casting spell procedure until its resolver threads a Bonus Action rewrite and Metamagic applications through the shared spell-cast resource boundary.";

type RuntimeSpellProcedure = RuntimeSpellProcedureExecution;
export const QUICKENED_ACTION_CASTING_TIME_REQUIRED_MESSAGE =
  "Quickened Spell can modify only spells with a casting time of an action.";

type SeekingSpellApplicationFact = CharacterBattleMetamagicOptionFact & {
  readonly effectKind: typeof SEEKING_METAMAGIC_EFFECT_KIND;
};

type EmpoweredSpellApplicationFact = CharacterBattleMetamagicOptionFact & {
  readonly effectKind: typeof EMPOWERED_METAMAGIC_EFFECT_KIND;
};

export type SpellMetamagicAdmissionIssue = {
  readonly tag: "spellMetamagicAdmissionIssue";
  readonly message: string;
};

export type SpellMetamagicAdmission =
  | {
      readonly tag: "ok";
      readonly applications: readonly SpellMetamagicApplicationFact[];
    }
  | SpellMetamagicAdmissionIssue;

type SpellMetamagicSubject = Pick<
  Extract<BattleSubject, { readonly tag: "actionSpell" | "bonusActionSpell" }>,
  "tag" | "mode" | "metamagic"
>;

export function admitSpellMetamagicApplications(input: {
  readonly state: BattleState;
  readonly actor: BattleCreatureState;
  readonly actorId: CombatantId;
  readonly invocation: RuntimeSpellProcedure;
  readonly subject: SpellMetamagicSubject;
}): SpellMetamagicAdmission {
  const selections = input.subject.metamagic ?? [];
  if (selections.length === 0) {
    return { tag: "ok", applications: [] };
  }
  if (input.actor.origin.kind !== "character") {
    return metamagicIssue(
      "Metamagic selection requires a character with known Metamagic options.",
    );
  }
  const metamagic = input.actor.origin.metamagic;
  if (metamagic === undefined) {
    return metamagicIssue(
      "Metamagic selection requires a character with known Metamagic options.",
    );
  }
  if (hasDuplicateEffectKinds(selections)) {
    return metamagicIssue(
      "Metamagic selections must not repeat an option effect.",
    );
  }
  const knownApplications: SpellMetamagicApplicationFact[] = [];
  for (const selection of selections) {
    const application = metamagic.knownOptions.find(
      (option) => option.effectKind === selection.effectKind,
    );
    if (application === undefined) {
      return metamagicIssue(
        "Metamagic selection must be one of the actor's known Metamagic options.",
      );
    }
    const admittedApplication = metamagicApplicationForSelection({
      application,
      selection,
      invocation: input.invocation,
    });
    if (typeof admittedApplication === "string") {
      return metamagicIssue(admittedApplication);
    }
    knownApplications.push(admittedApplication);
  }
  const quickenedSelected =
    metamagicApplicationsIncludeQuickened(knownApplications);
  const stackingIssue = metamagicStackingIssue(
    knownApplications,
    metamagicOptionsPerSpell(input.state, input.actor),
  );
  if (stackingIssue !== null) {
    return metamagicIssue(stackingIssue);
  }
  const supportIssue = spellMetamagicSupportIssue({
    applications: knownApplications,
    invocation: input.invocation,
    subject: input.subject,
  });
  if (supportIssue !== null) {
    return metamagicIssue(supportIssue);
  }
  if (quickenedSelected) {
    const quickenedIssue = quickenedSpellAdmissionIssue({
      state: input.state,
      actorId: input.actorId,
      invocation: input.invocation,
      subject: input.subject,
    });
    if (quickenedIssue !== null) {
      return metamagicIssue(quickenedIssue);
    }
  }
  const sorceryPointIssue = metamagicSorceryPointSpendIssue({
    actor: input.actor,
    applications: knownApplications,
  });
  return sorceryPointIssue === null
    ? { tag: "ok", applications: knownApplications }
    : metamagicIssue(sorceryPointIssue);
}

export function actorCanOfferQuickenedSpellMetamagic(input: {
  readonly state: BattleState;
  readonly actor: BattleCreatureState;
  readonly actorId: CombatantId;
  readonly invocation: RuntimeSpellProcedure;
}): boolean {
  if (input.actor.origin.kind !== "character") {
    return false;
  }
  const quickened = input.actor.origin.metamagic?.knownOptions.find(
    (option) => option.effectKind === QUICKENED_METAMAGIC_EFFECT_KIND,
  );
  if (quickened === undefined) {
    return false;
  }
  if (!spellInvocationHasMagicActionCastingTime(input.invocation)) {
    return false;
  }
  if (!spellInvocationSupportsQuickenedActionRewrite(input.invocation)) {
    return false;
  }
  if (!canSpendBonusAction(input.state.currentTurnResources)) {
    return false;
  }
  if (
    combatantHasLevelOnePlusSpellCastThisTurn(
      input.state.currentTurnResources,
      input.actorId,
    )
  ) {
    return false;
  }
  return (
    metamagicSorceryPointSpendIssue({
      actor: input.actor,
      applications: [quickened],
    }) === null
  );
}

export function seekingSpellAttackRerollOption(input: {
  readonly actor: BattleCreatureState | undefined;
}): BattleSpellAttackRerollOption | null {
  const application = seekingSpellMetamagicApplication(input.actor);
  return application === null
    ? null
    : {
        effectKind: SEEKING_METAMAGIC_EFFECT_KIND,
        label: "Seeking Spell",
        sorceryPointCost: application.sorceryPointCost,
      };
}

export function empoweredSpellDamageRerollOption(input: {
  readonly actor: BattleCreatureState | undefined;
  readonly optionsPerSpell: number;
  readonly castApplications: readonly CharacterBattleMetamagicOptionFact[];
  readonly castApplicationsAlreadyPaid?: boolean;
}): BattleSpellDamageRerollOption | null {
  const application = empoweredSpellMetamagicApplication(input.actor);
  if (application === null) {
    return null;
  }
  if (
    empoweredSpellCombinedUseIssue({
      optionsPerSpell: input.optionsPerSpell,
      actor: input.actor,
      castApplications: input.castApplications,
      castApplicationsAlreadyPaid: input.castApplicationsAlreadyPaid === true,
      empoweredApplication: application,
    }) !== null
  ) {
    return null;
  }
  return {
    effectKind: EMPOWERED_METAMAGIC_EFFECT_KIND,
    label: "Empowered Spell",
    sorceryPointCost: application.sorceryPointCost,
    maximumSelectedDice: empoweredSpellMaximumSelectedDice(input.actor),
  };
}

export function effectiveEmpoweredSpellDamageRoll(
  damageRoll: BattleRolledDiceFill,
): BattleRolledDiceFill {
  if (damageRoll.spellDamageReroll === undefined) {
    return damageRoll;
  }
  const applied = damageRoll.value
    .flatMap((group) => group.results)
    .reduce<{
      readonly results: readonly DieRollResult[];
      readonly remaining: readonly BattleSpellDamageDieReroll[];
    }>(
      (state, result) => {
        const replacementIndex = state.remaining.findIndex(
          (candidate) => candidate.original === result,
        );
        const replacement = state.remaining[replacementIndex];
        return replacement === undefined
          ? { results: [...state.results, result], remaining: state.remaining }
          : {
              results: [...state.results, replacement.replacement],
              remaining: [
                ...state.remaining.slice(0, replacementIndex),
                ...state.remaining.slice(replacementIndex + 1),
              ],
            };
      },
      {
        results: [],
        remaining: [...damageRoll.spellDamageReroll.dice].sort(
          (left, right) =>
            Number(left.original) - Number(right.original) ||
            Number(left.replacement) - Number(right.replacement),
        ),
      },
    );
  const [firstResult, ...remainingResults] = [...applied.results].sort(
    (left, right) => Number(left) - Number(right),
  );
  if (firstResult === undefined) return damageRoll;
  return {
    ...damageRoll,
    value: [{ results: [firstResult, ...remainingResults] }],
  };
}
export function empoweredSpellRerollApplicationForDamageRoll(input: {
  readonly actor: BattleCreatureState | undefined;
  readonly optionsPerSpell: number;
  readonly damageRoll: BattleRolledDiceFill;
  readonly castApplications: readonly CharacterBattleMetamagicOptionFact[];
  readonly castApplicationsAlreadyPaid?: boolean;
}): EmpoweredSpellApplicationFact | string | null {
  if (input.damageRoll.spellDamageReroll === undefined) {
    return null;
  }
  const application = empoweredSpellMetamagicApplication(input.actor);
  if (application === null) {
    return "Empowered Spell requires a character that knows Empowered Spell and has enough Sorcery Points.";
  }
  const combinedUseIssue = empoweredSpellCombinedUseIssue({
    optionsPerSpell: input.optionsPerSpell,
    actor: input.actor,
    castApplications: input.castApplications,
    castApplicationsAlreadyPaid: input.castApplicationsAlreadyPaid === true,
    empoweredApplication: application,
  });
  if (combinedUseIssue !== null) {
    return combinedUseIssue;
  }
  return application;
}

export function empoweredSpellDamageRerollValidationIssue(input: {
  readonly actor: BattleCreatureState | undefined;
  readonly optionsPerSpell: number;
  readonly invocation: RuntimeSpellProcedure;
  readonly damageRoll: BattleRolledDiceFill;
  readonly castApplications: readonly CharacterBattleMetamagicOptionFact[];
  readonly castApplicationsAlreadyPaid?: boolean;
}): string | null {
  const decision = input.damageRoll.spellDamageReroll;
  if (decision === undefined) {
    return null;
  }
  if (input.invocation.procedure !== "spellAttackDamage") {
    return "Empowered Spell is supported only for the promoted single spell attack damage procedure.";
  }
  const application = empoweredSpellRerollApplicationForDamageRoll({
    optionsPerSpell: input.optionsPerSpell,
    actor: input.actor,
    damageRoll: input.damageRoll,
    castApplications: input.castApplications,
    castApplicationsAlreadyPaid: input.castApplicationsAlreadyPaid === true,
  });
  if (typeof application === "string") {
    return application;
  }
  const selectedDice = decision.dice;
  if (selectedDice.length > empoweredSpellMaximumSelectedDice(input.actor)) {
    return "Empowered Spell selected damage dice exceed the caster's Charisma modifier minimum-one limit.";
  }
  const unmatchedOriginalDice = selectedDice.reduce<
    readonly (typeof input.damageRoll.value)[number]["results"][number][] | null
  >(
    (remaining, selectedDie) => {
      if (remaining === null) return null;
      const matchIndex = remaining.findIndex(
        (result) => result === selectedDie.original,
      );
      return matchIndex < 0
        ? null
        : [
            ...remaining.slice(0, matchIndex),
            ...remaining.slice(matchIndex + 1),
          ];
    },
    input.damageRoll.value.flatMap((group) => group.results),
  );
  if (unmatchedOriginalDice === null) {
    return "Empowered Spell selected original dice must match the pending spell damage roll.";
  }
  for (const selectedDie of selectedDice) {
    if (
      !Number.isInteger(Number(selectedDie.replacement)) ||
      Number(selectedDie.replacement) < 1 ||
      Number(selectedDie.replacement) > input.invocation.damage.expr.dieSize
    ) {
      return "Empowered Spell replacement rolls must fit the spell damage die size.";
    }
  }
  return null;
}

/** Seeking Spell's application for a reroll, or why the caster can't use it. */
export function seekingSpellRerollApplication(input: {
  readonly actor: BattleCreatureState | undefined;
  readonly optionsPerSpell: number;
  readonly castApplications: readonly CharacterBattleMetamagicOptionFact[];
}): SeekingSpellApplicationFact | string {
  const application = seekingSpellMetamagicApplication(input.actor);
  if (application === null) {
    return "Seeking Spell requires a character that knows Seeking Spell and has enough Sorcery Points.";
  }
  const combinedUseIssue = seekingSpellCombinedUseIssue({
    optionsPerSpell: input.optionsPerSpell,
    actor: input.actor,
    castApplications: input.castApplications,
    seekingApplication: application,
  });
  if (combinedUseIssue !== null) {
    return combinedUseIssue;
  }
  return application;
}

export function seekingSpellStackingIssue(input: {
  readonly castApplications: readonly CharacterBattleMetamagicOptionFact[];
  readonly seekingApplication: CharacterBattleMetamagicOptionFact;
  readonly optionsPerSpell: number;
}): string | null {
  if (
    input.castApplications.some(
      (application) =>
        application.effectKind === input.seekingApplication.effectKind,
    )
  ) {
    return "Seeking Spell can combine only with a different Metamagic option.";
  }
  return metamagicStackingIssue(
    [...input.castApplications, input.seekingApplication],
    input.optionsPerSpell,
  );
}

export function empoweredSpellStackingIssue(input: {
  readonly castApplications: readonly CharacterBattleMetamagicOptionFact[];
  readonly empoweredApplication: CharacterBattleMetamagicOptionFact;
  readonly optionsPerSpell: number;
}): string | null {
  if (
    input.castApplications.some(
      (application) =>
        application.effectKind === input.empoweredApplication.effectKind,
    )
  ) {
    return "Empowered Spell can combine only with a different Metamagic option.";
  }
  return metamagicStackingIssue(
    [...input.castApplications, input.empoweredApplication],
    input.optionsPerSpell,
  );
}

/* v8 ignore start -- @preserve -- Malformed Empowered Spell combination: option discovery excludes duplicate or excessive Metamagic stacking and requires the casting character's bound Sorcery Point pool to cover the combined cost. */
export function empoweredSpellCombinedUseIssue(input: {
  readonly actor: BattleCreatureState | undefined;
  readonly optionsPerSpell: number;
  readonly castApplications: readonly CharacterBattleMetamagicOptionFact[];
  readonly castApplicationsAlreadyPaid?: boolean;
  readonly empoweredApplication: CharacterBattleMetamagicOptionFact;
}): string | null {
  const stackingIssue = empoweredSpellStackingIssue({
    optionsPerSpell: input.optionsPerSpell,
    castApplications: input.castApplications,
    empoweredApplication: input.empoweredApplication,
  });
  if (stackingIssue !== null) {
    return stackingIssue;
  }
  if (input.actor === undefined) {
    return "Empowered Spell requires a character that knows Empowered Spell and has enough Sorcery Points.";
  }
  return metamagicSorceryPointSpendIssue({
    actor: input.actor,
    applications:
      input.castApplicationsAlreadyPaid === true
        ? [input.empoweredApplication]
        : [...input.castApplications, input.empoweredApplication],
  }) === null
    ? null
    : "Empowered Spell requires enough unexpended Sorcery Points for all Metamagic options used on this spell.";
}
/* v8 ignore stop -- @preserve */

export function empoweredSpellMetamagicApplication(
  actor: BattleCreatureState | undefined,
): EmpoweredSpellApplicationFact | null {
  if (actor?.origin.kind !== "character") {
    return null;
  }
  const empowered = actor.origin.metamagic?.knownOptions.find(
    (option) => option.effectKind === EMPOWERED_METAMAGIC_EFFECT_KIND,
  );
  if (empowered === undefined) {
    return null;
  }
  if (
    metamagicSorceryPointSpendIssue({
      actor,
      applications: [empowered],
    }) !== null
  ) {
    return null;
  }
  return {
    effectKind: EMPOWERED_METAMAGIC_EFFECT_KIND,
    stackingMode: empowered.stackingMode,
    sorceryPointCost: empowered.sorceryPointCost,
  };
}

function empoweredSpellMaximumSelectedDice(
  actor: BattleCreatureState | undefined,
): number {
  return Math.max(
    1,
    actor?.origin.kind === "character"
      ? abilityScoreToMod(actor.origin.d20Statistics.abilityScores.cha)
      : 0,
  );
}

export function seekingSpellCombinedUseIssue(input: {
  readonly actor: BattleCreatureState | undefined;
  readonly optionsPerSpell: number;
  readonly castApplications: readonly CharacterBattleMetamagicOptionFact[];
  readonly seekingApplication: CharacterBattleMetamagicOptionFact;
}): string | null {
  const stackingIssue = seekingSpellStackingIssue({
    optionsPerSpell: input.optionsPerSpell,
    castApplications: input.castApplications,
    seekingApplication: input.seekingApplication,
  });
  if (stackingIssue !== null) {
    return stackingIssue;
  }
  if (input.actor === undefined) {
    return "Seeking Spell requires a character that knows Seeking Spell and has enough Sorcery Points.";
  }
  return metamagicSorceryPointSpendIssue({
    actor: input.actor,
    applications: [...input.castApplications, input.seekingApplication],
  }) === null
    ? null
    : "Seeking Spell requires enough unexpended Sorcery Points for all Metamagic options used on this spell.";
}

export function seekingSpellMetamagicApplication(
  actor: BattleCreatureState | undefined,
): SeekingSpellApplicationFact | null {
  if (actor?.origin.kind !== "character") {
    return null;
  }
  const seeking = actor.origin.metamagic?.knownOptions.find(
    (option) => option.effectKind === SEEKING_METAMAGIC_EFFECT_KIND,
  );
  if (seeking === undefined) {
    return null;
  }
  if (
    metamagicSorceryPointSpendIssue({
      actor,
      applications: [seeking],
    }) !== null
  ) {
    return null;
  }
  return {
    effectKind: SEEKING_METAMAGIC_EFFECT_KIND,
    stackingMode: seeking.stackingMode,
    sorceryPointCost: seeking.sorceryPointCost,
  };
}

export function spellInvocationHasMagicActionCastingTime(
  invocation: RuntimeSpellProcedure,
): boolean {
  if (invocation.procedure === "saveGatedDamage") {
    return invocation.castingTime.kind === "action";
  }
  return (
    !("actionCost" in invocation) || invocation.actionCost === "magicAction"
  );
}

export function spellInvocationSupportsQuickenedActionRewrite(
  invocation: RuntimeSpellProcedure,
): invocation is Extract<
  SpellProcedureExecution,
  { readonly procedure: SpellProcedureWithQuickenedActionCostRewrite }
> {
  return spellProcedureHasQuickenedActionCostRewrite(invocation.procedure);
}

export function spendSpellMetamagicSorceryPoints(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly applications: readonly CharacterBattleMetamagicOptionFact[];
}): Result.Result<BattleState, string> {
  if (input.applications.length === 0) {
    return Result.succeed(input.state);
  }
  const actor = input.state.combatants.get(input.actorId);
  if (actor?.origin.kind !== "character") {
    return Result.fail(
      "Metamagic selection requires a character with known Metamagic options.",
    );
  }
  const metamagic = actor.origin.metamagic;
  if (metamagic === undefined) {
    return Result.fail(
      "Metamagic selection requires a character with known Metamagic options.",
    );
  }
  const resource = actor.origin.resources.find(
    (candidate): candidate is CharacterBattlePointPoolResourceState =>
      candidate.resourcePoolRef === metamagic.sorceryPointResourcePoolRef &&
      characterBattleResourceIsPointPool(candidate),
  );
  if (resource === undefined) {
    return Result.fail("Metamagic requires its shared Sorcery Point resource.");
  }
  const spent = spendCharacterPointPoolResource({
    resource,
    points: metamagicSorceryPointCost(input.applications),
  });
  if (Result.isFailure(spent)) {
    return Result.fail("Metamagic requires enough unexpended Sorcery Points.");
  }
  return Result.succeed({
    ...input.state,
    combatants: new Map(input.state.combatants).set(input.actorId, {
      ...actor,
      origin: {
        ...actor.origin,
        resources: actor.origin.resources.map((candidate) =>
          candidate.resourcePoolRef === metamagic.sorceryPointResourcePoolRef &&
          characterBattleResourceIsPointPool(candidate)
            ? spent.success
            : candidate,
        ),
      },
    }),
  });
}

function metamagicIssue(message: string): SpellMetamagicAdmissionIssue {
  return { tag: "spellMetamagicAdmissionIssue", message };
}

function hasDuplicateEffectKinds(
  selections: readonly SpellMetamagicSelection[],
): boolean {
  return (
    new Set(selections.map((selection) => selection.effectKind)).size !==
    selections.length
  );
}

// One Metamagic option per spell, or more while an augment raises the limit
// (Sorcery Incarnate). An option that can be used "even if you've already
// used a different Metamagic option" (Empowered, Seeking) doesn't count
// toward that limit (ASSUMPTIONS A94).
function metamagicStackingIssue(
  applications: readonly CharacterBattleMetamagicOptionFact[],
  optionsPerSpell: number,
): string | null {
  const limitedApplications = applications.filter(
    (application) =>
      application.stackingMode !== "can_combine_with_different_metamagic",
  );
  if (limitedApplications.length <= optionsPerSpell) {
    return null;
  }
  return optionsPerSpell === 1
    ? "A spell can use only one Metamagic option unless one selected option explicitly combines with a different Metamagic option."
    : `A spell can use only ${optionsPerSpell} Metamagic options unless one selected option explicitly combines with a different Metamagic option.`;
}

function spellMetamagicSupportIssue(input: {
  readonly applications: readonly SpellMetamagicApplicationFact[];
  readonly invocation: RuntimeSpellProcedure;
  readonly subject: Pick<SpellMetamagicSubject, "tag" | "mode">;
}): string | null {
  const effectKinds = new Set(
    input.applications.map((option) => option.effectKind),
  );
  if (effectKinds.has(QUICKENED_METAMAGIC_EFFECT_KIND)) {
    if (
      !input.applications.every(
        (application) =>
          application.effectKind === QUICKENED_METAMAGIC_EFFECT_KIND,
      )
    ) {
      return "Selected Metamagic option effect is not supported for this spell procedure.";
    }
    const quickenedSupportIssue = quickenedActionRewriteSupportIssue(
      input.invocation,
    );
    if (quickenedSupportIssue !== null) {
      return quickenedSupportIssue;
    }
    return null;
  }
  if (
    effectKinds.has(DISTANT_METAMAGIC_EFFECT_KIND) ||
    effectKinds.has(EXTENDED_METAMAGIC_EFFECT_KIND) ||
    effectKinds.has(SUBTLE_METAMAGIC_EFFECT_KIND)
  ) {
    const castPropertyIssue = castPropertyMetamagicSupportIssue(
      effectKinds,
      input,
    );
    if (castPropertyIssue === null) {
      return null;
    }
    return castPropertyIssue;
  }
  const damageShapeIssue = damageShapeMetamagicSupportIssue(effectKinds, input);
  if (damageShapeIssue !== null) {
    return damageShapeIssue;
  }
  if (effectKinds.has(TRANSMUTED_METAMAGIC_EFFECT_KIND)) {
    return null;
  }
  if (effectKinds.has(TWINNED_METAMAGIC_EFFECT_KIND)) {
    return null;
  }
  const rerollIssue = rerollMetamagicSupportIssue(effectKinds);
  if (rerollIssue !== null) {
    return rerollIssue;
  }
  return saveMetamagicSupportIssue({
    effectKinds,
    invocation: input.invocation,
    subject: input.subject,
  });
}

/* v8 ignore start -- @preserve -- Unsupported Quickened Spell procedure: admitted applications already narrow to action-cost spell procedures with an explicit bonus-action rewrite. */
function quickenedActionRewriteSupportIssue(
  invocation: RuntimeSpellProcedure,
): string | null {
  if (spellProcedureHasQuickenedActionCostRewrite(invocation.procedure)) {
    return null;
  }
  const executionClass = spellExecutionClassForProcedure(invocation.procedure);
  if (executionClass === "actionCast" || executionClass === "actionCostCast") {
    return QUICKENED_ACTION_SPELL_PROCEDURE_UNSUPPORTED_MESSAGE;
  }
  return QUICKENED_ACTION_CASTING_TIME_REQUIRED_MESSAGE;
}
/* v8 ignore stop -- @preserve */

function castPropertyMetamagicSupportIssue(
  effectKinds: ReadonlySet<CharacterBattleMetamagicEffectKind>,
  input: {
    readonly applications: readonly SpellMetamagicApplicationFact[];
    readonly invocation: RuntimeSpellProcedure;
    readonly subject: Pick<SpellMetamagicSubject, "tag" | "mode">;
  },
): string | null {
  if (effectKinds.has(DISTANT_METAMAGIC_EFFECT_KIND)) {
    return distantSpellRangeProjectionIssue(input);
  }
  if (effectKinds.has(EXTENDED_METAMAGIC_EFFECT_KIND)) {
    return extendedSpellDurationProjectionIssue(input);
  }
  return subtleSpellComponentProjectionIssue(input);
}

function damageShapeMetamagicSupportIssue(
  effectKinds: ReadonlySet<CharacterBattleMetamagicEffectKind>,
  input: {
    readonly applications: readonly SpellMetamagicApplicationFact[];
    readonly invocation: RuntimeSpellProcedure;
    readonly subject: Pick<SpellMetamagicSubject, "tag" | "mode">;
  },
): string | null {
  if (effectKinds.has(TRANSMUTED_METAMAGIC_EFFECT_KIND)) {
    return transmutedSpellDamageTypeSubstitutionIssue(input);
  }
  return effectKinds.has(TWINNED_METAMAGIC_EFFECT_KIND)
    ? twinnedSpellTargetCountProjectionIssue(input)
    : null;
}

function metamagicApplicationForSelection(input: {
  readonly application: CharacterBattleMetamagicOptionFact;
  readonly selection: SpellMetamagicSelection;
  readonly invocation: RuntimeSpellProcedure;
}): SpellMetamagicApplicationFact | string {
  if (input.application.effectKind === DISTANT_METAMAGIC_EFFECT_KIND) {
    const rangeModifier = distantSpellRangeModifierFact(input.invocation);
    return rangeModifier === null
      ? "Distant Spell is supported only for spell procedures with a Touch range or a distance range of at least 5 feet."
      : {
          effectKind: DISTANT_METAMAGIC_EFFECT_KIND,
          stackingMode: input.application.stackingMode,
          sorceryPointCost: input.application.sorceryPointCost,
          rangeModifier,
        };
  }
  if (input.application.effectKind === EXTENDED_METAMAGIC_EFFECT_KIND) {
    const durationModifier = extendedSpellDurationModifierFact(
      input.invocation,
    );
    return durationModifier === null
      ? "Extended Spell is supported only for spells with a timed or Concentration duration of at least 1 minute."
      : {
          effectKind: EXTENDED_METAMAGIC_EFFECT_KIND,
          stackingMode: input.application.stackingMode,
          sorceryPointCost: input.application.sorceryPointCost,
          durationModifier,
        };
  }
  if (input.application.effectKind === SUBTLE_METAMAGIC_EFFECT_KIND) {
    const componentProjection = subtleSpellComponentProjectionFact(
      input.invocation,
    );
    return componentProjection === null
      ? "Subtle Spell requires at least one Verbal, Somatic, or Material component to project."
      : {
          effectKind: SUBTLE_METAMAGIC_EFFECT_KIND,
          stackingMode: input.application.stackingMode,
          sorceryPointCost: input.application.sorceryPointCost,
          componentProjection,
        };
  }
  if (
    isSpellMetamagicApplicationFactWithoutSelectionPayload(input.application)
  ) {
    return input.application;
  }
  const targetDamageType = transmutedSpellSelectionTargetDamageType([
    input.selection,
  ]);
  return targetDamageType === undefined
    ? "Transmuted Spell requires one selected replacement damage type."
    : {
        effectKind: TRANSMUTED_METAMAGIC_EFFECT_KIND,
        stackingMode: input.application.stackingMode,
        sorceryPointCost: input.application.sorceryPointCost,
        targetDamageType,
      };
}

function rerollMetamagicSupportIssue(
  effectKinds: ReadonlySet<CharacterBattleMetamagicEffectKind>,
): string | null {
  if (effectKinds.has(EMPOWERED_METAMAGIC_EFFECT_KIND)) {
    return EMPOWERED_METAMAGIC_UNSUPPORTED_MESSAGE;
  }
  return effectKinds.has(SEEKING_METAMAGIC_EFFECT_KIND)
    ? SEEKING_METAMAGIC_UNSUPPORTED_MESSAGE
    : null;
}

function quickenedSpellAdmissionIssue(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly invocation: RuntimeSpellProcedure;
  readonly subject: SpellMetamagicSubject;
}): string | null {
  if (input.subject.tag !== "bonusActionSpell") {
    return "Quickened Spell must use the Bonus Action spell subject.";
  }
  if (!spellInvocationHasMagicActionCastingTime(input.invocation)) {
    return QUICKENED_ACTION_CASTING_TIME_REQUIRED_MESSAGE;
  }
  if (
    combatantHasLevelOnePlusSpellCastThisTurn(
      input.state.currentTurnResources,
      input.actorId,
    )
  ) {
    return "Quickened Spell cannot modify a spell after this turn has already cast a level 1+ spell.";
  }
  return null;
}
