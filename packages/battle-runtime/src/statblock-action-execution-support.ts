import type { MovementFeet, ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type {
  CreatureActions,
  CreatureNamedAttackRoll,
  CreatureTrait,
  CreatureTraitEffect,
  CreatureStatBlock,
} from "@dnd/surface/surface/types";
import type {
  StandaloneStatBlock,
  StatBlockUses,
} from "@dnd/surface/surface/stat-block-types";
import { Match } from "effect";
import type {
  BattleTraitLight,
  StatBlockTraitAttackRollMode,
  StatBlockTraitInLightRollMode,
  StatBlockTraitSavingThrowRollMode,
  StatBlockTraitStateAttackRollMode,
  SaveDamageReplacement,
  StatBlockTraitConstantCondition,
  StatBlockTraitMultipleHeads,
  StatBlockTraitUnprovokingMovement,
  SupportedCreatureAttackRollMechanics,
} from "./battle-action-options.ts";
import type { EmanationAura } from "./battle-reducer/procedure-execution-codecs.ts";
import { movementFeet } from "@dnd/shared/types";
import { creatureAttackRollMechanicsAreSupported } from "./statblock-attack-execution-mechanics.ts";
export { creatureAttackRollMechanicsAreSupported } from "./statblock-attack-execution-mechanics.ts";

export function creatureActionSectionIsSupported(
  actions: CreatureActions | undefined,
): boolean {
  return (
    actions === undefined ||
    (actions.multiattacks === undefined &&
      actions.saves === undefined &&
      actions.supports === undefined &&
      actions.actionOptions === undefined &&
      actions.specials === undefined &&
      (actions.attacks ?? []).every(creatureNamedAttackRollIsSupported))
  );
}

export function creatureNamedAttackRollIsSupported(
  attack: CreatureNamedAttackRoll,
): attack is CreatureNamedAttackRoll & SupportedCreatureAttackRollMechanics {
  return (
    attack.description === undefined &&
    creatureAttackRollMechanicsAreSupported(attack)
  );
}

export function statBlockTraitsAreSupported(
  traits: CreatureStatBlock["traits"] | StandaloneStatBlock["traits"],
): boolean {
  // An untyped trait is retained for presentation, but contributes no
  // runtime fact. Only a typed effect can make a trait ineligible here.
  return (traits ?? []).every(
    (trait) => statBlockTraitSupport(trait).kind !== "unsupported",
  );
}

/**
 * The typed boundary for Stat Block traits. Text-only traits are deliberately
 * distinct from typed effects: presentation may report them, while execution
 * can only consume a supported effect payload. Every CreatureTraitEffect kind
 * is listed below so widening the Surface union cannot silently discard a new
 * rule effect.
 */
export type StatBlockTraitSupport =
  | {
      readonly kind: "textOnly";
    }
  | {
      readonly kind: "attackRollMode";
      readonly attackRollMode: StatBlockTraitAttackRollMode;
    }
  | {
      readonly kind: "savingThrowRollMode";
      readonly savingThrowRollMode: StatBlockTraitSavingThrowRollMode;
    }
  | {
      readonly kind: "stateRollMode";
      readonly attackRollMode: StatBlockTraitStateAttackRollMode;
      readonly savingThrowRollMode?: StatBlockTraitSavingThrowRollMode;
      readonly abilityCheckRollMode?: StatBlockTraitInLightRollMode;
    }
  | {
      readonly kind: "emanationAura";
      readonly aura: EmanationAura;
    }
  | {
      readonly kind: "unprovokingMovement";
      readonly movement: StatBlockTraitUnprovokingMovement;
    }
  | { readonly kind: "reactionOnEveryTurn" }
  | {
      readonly kind: "saveDamageReplacement";
      readonly replacement: SaveDamageReplacement;
    }
  | {
      readonly kind: "constantCondition";
      readonly condition: StatBlockTraitConstantCondition;
    }
  | { readonly kind: "automaticMagicDefense" }
  | {
      readonly kind: "multipleHeads";
      readonly multipleHeads: StatBlockTraitMultipleHeads;
    }
  | { readonly kind: "opportunityAttackReactionPerExtraHead" }
  | {
      readonly kind: "failedSavingThrowSuccess";
      readonly uses: StatBlockUses;
    }
  | {
      readonly kind: "summonerHealingLink";
      readonly rangeFeet: MovementFeet;
    }
  | {
      readonly kind: "unsupported";
      readonly effect: CreatureTraitEffect;
    };

const ATTACK_ROLL_ADVANTAGE_WHILE_BLOODIED = {
  mode: "advantage",
  predicate: "whileBloodied",
  attackRolls: "any",
} as const satisfies StatBlockTraitStateAttackRollMode;

function disadvantageWhileInLight(
  light: BattleTraitLight,
): StatBlockTraitInLightRollMode {
  return { mode: "disadvantage", predicate: "whileInLight", light };
}

export function statBlockTraitSupport(
  trait: CreatureTrait,
): StatBlockTraitSupport {
  if (trait.effect === undefined) return { kind: "textOnly" };
  return Match.value(trait.effect).pipe(
    Match.discriminatorsExhaustive("kind")({
      attack_roll_advantage_when_non_incapacitated_ally_within_5_feet_of_target:
        () => ({
          kind: "attackRollMode" as const,
          attackRollMode: {
            mode: "advantage" as const,
            predicate: "nonIncapacitatedAllyWithin5FeetOfTarget" as const,
          },
        }),
      saving_throw_advantage_against_spell_or_other_magical_effect: () => ({
        kind: "savingThrowRollMode" as const,
        savingThrowRollMode: {
          mode: "advantage" as const,
          predicate: "againstSpellOrOtherMagicalEffect" as const,
        },
      }),
      attack_roll_advantage_while_bloodied: () => ({
        kind: "stateRollMode" as const,
        attackRollMode: ATTACK_ROLL_ADVANTAGE_WHILE_BLOODIED,
      }),
      melee_attack_roll_advantage_while_bloodied: () => ({
        kind: "stateRollMode" as const,
        attackRollMode: {
          ...ATTACK_ROLL_ADVANTAGE_WHILE_BLOODIED,
          attackRolls: "melee" as const,
        },
      }),
      attack_roll_and_saving_throw_advantage_while_bloodied: () => ({
        kind: "stateRollMode" as const,
        attackRollMode: ATTACK_ROLL_ADVANTAGE_WHILE_BLOODIED,
        savingThrowRollMode: {
          mode: "advantage" as const,
          predicate: "whileBloodied" as const,
        },
      }),
      attack_roll_advantage_against_creature_missing_hit_points: () => ({
        kind: "stateRollMode" as const,
        attackRollMode: {
          mode: "advantage" as const,
          predicate: "againstCreatureMissingHitPoints" as const,
        },
      }),
      attack_roll_against_self_disadvantage_unless_incapacitated: () => ({
        kind: "stateRollMode" as const,
        attackRollMode: {
          mode: "disadvantage" as const,
          predicate: "againstSelfUnlessIncapacitated" as const,
        },
      }),
      attack_roll_and_ability_check_disadvantage_in_sunlight: () => ({
        kind: "stateRollMode" as const,
        attackRollMode: disadvantageWhileInLight("sunlight"),
        abilityCheckRollMode: disadvantageWhileInLight("sunlight"),
      }),
      d20_test_disadvantage_in_sunlight: () => ({
        kind: "stateRollMode" as const,
        attackRollMode: disadvantageWhileInLight("sunlight"),
        savingThrowRollMode: disadvantageWhileInLight("sunlight"),
        abilityCheckRollMode: disadvantageWhileInLight("sunlight"),
      }),
      attack_roll_disadvantage_in_bright_light: () => ({
        kind: "stateRollMode" as const,
        attackRollMode: disadvantageWhileInLight("brightLight"),
      }),
      emanation_attack_roll_and_saving_throw_advantage: ({ radiusFeet }) => ({
        kind: "emanationAura" as const,
        aura: {
          radiusFeet: movementFeet(radiusFeet),
          members: "selfAndAllies" as const,
          inactiveWhileOriginHas: "incapacitated" as const,
          overlap: "everyAura" as const,
          memberGrants: [
            {
              kind: "d20RollAdvantage" as const,
              rolls: ["attackRoll", "savingThrow"] as const,
            },
          ] as const,
        },
      }),
      movement_does_not_provoke_opportunity_attacks: () => ({
        kind: "unprovokingMovement" as const,
        movement: "any" as const,
      }),
      flying_does_not_provoke_opportunity_attacks: () => ({
        kind: "unprovokingMovement" as const,
        movement: "fly" as const,
      }),
      one_reaction_on_every_turn: () => ({
        kind: "reactionOnEveryTurn" as const,
      }),
      dexterity_save_for_half_damage_takes_none_or_half_unless_incapacitated:
        () => ({
          kind: "saveDamageReplacement" as const,
          replacement: {
            ability: "dex" as const,
            onSuccess: "none" as const,
            onFail: "half" as const,
          },
        }),
      has_invisible_condition: () => ({
        kind: "constantCondition" as const,
        condition: "invisible" as const,
      }),
      saving_throw_success_against_magical_effects_and_spell_attack_rolls_miss:
        () => ({ kind: "automaticMagicDefense" as const }),
      multiple_heads: ({ kind: _kind, ...multipleHeads }) => ({
        kind: "multipleHeads" as const,
        multipleHeads,
      }),
      opportunity_attack_reaction_per_head_beyond_first: () => ({
        kind: "opportunityAttackReactionPerExtraHead" as const,
      }),
      choose_success_on_failed_saving_throw: ({ uses }) => ({
        kind: "failedSavingThrowSuccess" as const,
        uses,
      }),
      caster_shared_resistance: (effect) => ({
        kind: "unsupported" as const,
        effect,
      }),
      caster_heal_link: ({ rangeFeet }) => ({
        kind: "summonerHealingLink" as const,
        rangeFeet: movementFeet(rangeFeet),
      }),
    }),
  );
}

export function supportedStatBlockTraitAttackRollModes(
  traits: CreatureStatBlock["traits"] | StandaloneStatBlock["traits"],
): ReadonlyNonEmptyArray<StatBlockTraitAttackRollMode> | undefined {
  const modes = (traits ?? []).flatMap((trait) => {
    const support = statBlockTraitSupport(trait);
    return support.kind === "attackRollMode" ? [support.attackRollMode] : [];
  });
  const [firstMode, ...restModes] = modes;
  return firstMode === undefined ? undefined : [firstMode, ...restModes];
}

export function statBlockTraitSavingThrowRollModes(
  traits: StandaloneStatBlock["traits"],
): readonly StatBlockTraitSavingThrowRollMode[] {
  return (traits ?? []).flatMap((trait) => {
    const support = statBlockTraitSupport(trait);
    return (support.kind === "savingThrowRollMode" ||
      support.kind === "stateRollMode") &&
      support.savingThrowRollMode !== undefined
      ? [support.savingThrowRollMode]
      : [];
  });
}

export function statBlockTraitStateAttackRollModes(
  traits: StandaloneStatBlock["traits"],
): readonly StatBlockTraitStateAttackRollMode[] {
  return (traits ?? []).flatMap((trait) => {
    const support = statBlockTraitSupport(trait);
    return support.kind === "stateRollMode" ? [support.attackRollMode] : [];
  });
}

export function statBlockTraitAbilityCheckRollModes(
  traits: StandaloneStatBlock["traits"],
): readonly StatBlockTraitInLightRollMode[] {
  return (traits ?? []).flatMap((trait) => {
    const support = statBlockTraitSupport(trait);
    return support.kind === "stateRollMode" &&
      support.abilityCheckRollMode !== undefined
      ? [support.abilityCheckRollMode]
      : [];
  });
}

export function statBlockTraitEmanationAuras(
  traits: StandaloneStatBlock["traits"],
): readonly EmanationAura[] {
  return (traits ?? []).flatMap((trait) => {
    const support = statBlockTraitSupport(trait);
    return support.kind === "emanationAura" ? [support.aura] : [];
  });
}

export function statBlockTraitUnprovokingMovements(
  traits: StandaloneStatBlock["traits"],
): readonly StatBlockTraitUnprovokingMovement[] {
  return (traits ?? []).flatMap((trait) => {
    const support = statBlockTraitSupport(trait);
    return support.kind === "unprovokingMovement" ? [support.movement] : [];
  });
}

export function statBlockTraitGivesReactionOnEveryTurn(
  traits: StandaloneStatBlock["traits"],
): boolean {
  return (traits ?? []).some(
    (trait) => statBlockTraitSupport(trait).kind === "reactionOnEveryTurn",
  );
}

export function statBlockTraitSaveDamageReplacements(
  traits: StandaloneStatBlock["traits"],
): readonly SaveDamageReplacement[] {
  return (traits ?? []).flatMap((trait) => {
    const support = statBlockTraitSupport(trait);
    return support.kind === "saveDamageReplacement"
      ? [support.replacement]
      : [];
  });
}

export function statBlockTraitConstantConditions(
  traits: StandaloneStatBlock["traits"],
): readonly StatBlockTraitConstantCondition[] {
  return (traits ?? []).flatMap((trait) => {
    const support = statBlockTraitSupport(trait);
    return support.kind === "constantCondition" ? [support.condition] : [];
  });
}

export function statBlockTraitGivesAutomaticMagicDefense(
  traits: StandaloneStatBlock["traits"],
): boolean {
  return (traits ?? []).some(
    (trait) => statBlockTraitSupport(trait).kind === "automaticMagicDefense",
  );
}

export function statBlockTraitMultipleHeads(
  traits: StandaloneStatBlock["traits"],
): StatBlockTraitMultipleHeads | undefined {
  for (const trait of traits ?? []) {
    const support = statBlockTraitSupport(trait);
    if (support.kind === "multipleHeads") return support.multipleHeads;
  }
  return undefined;
}

export function statBlockTraitGivesOpportunityAttackReactionPerExtraHead(
  traits: StandaloneStatBlock["traits"],
): boolean {
  return (traits ?? []).some(
    (trait) =>
      statBlockTraitSupport(trait).kind ===
      "opportunityAttackReactionPerExtraHead",
  );
}

export function statBlockTraitSummonerHealingLinkRangeFeet(
  traits: StandaloneStatBlock["traits"],
): MovementFeet | undefined {
  for (const trait of traits ?? []) {
    const support = statBlockTraitSupport(trait);
    if (support.kind === "summonerHealingLink") return support.rangeFeet;
  }
  return undefined;
}

/** How often its traits let a creature succeed on a saving throw it failed. */
export function statBlockFailedSavingThrowSuccessUses(
  traits: StandaloneStatBlock["traits"],
): StatBlockUses | undefined {
  for (const trait of traits ?? []) {
    const support = statBlockTraitSupport(trait);
    if (support.kind === "failedSavingThrowSuccess") return support.uses;
  }
  return undefined;
}
