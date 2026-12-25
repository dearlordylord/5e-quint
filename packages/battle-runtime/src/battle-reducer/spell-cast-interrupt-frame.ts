// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-cast-governor-quickened
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.REACTION_CASTING_TIME BATTLE.PROTOCOL.INTERRUPT_STACK_RESUME_REPLAY BATTLE.FEATURE.METAMAGIC_QUICKENED_CAST_GOVERNOR
import type {
  BattleSpellCastReactionFactsHole,
  BattleSpellCastReactionFact,
  BattleInterruptedProcedure,
  BattleInterruptCheckpointInput,
  BattleSpellCastingTimeResource,
  BattleSpellCastMetamagicCommitment,
  SpellComponent,
  BattleExecutableSpellInvocation,
} from "../battle-state-execution.ts";
import type { CharacterBattleMetamagicOptionFact } from "../character-battle-resource-execution.ts";
import type { CombatantId } from "../identity.ts";
import {
  ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
  ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_INSTANCE,
  SPELL_CAST_REACTION_FACTS_HOLE_ID,
  SPELL_CAST_REACTION_FACTS_HOLE_INSTANCE,
} from "./battle-runtime-protocol.ts";
import {
  SUBTLE_METAMAGIC_EFFECT_KIND,
  subtleSpellComponentProjectionFact,
  type SubtleSpellSuppressedComponentFact,
} from "./metamagic-support.ts";
import { spellInvocationCastLevel } from "./spells-effective-level.ts";
import { statBlockLongCastingTime } from "./long-casting-readiness.ts";
import { Option } from "effect";

export function spellCastReactionFactsHole(input: {
  readonly casterId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation;
  readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
}): BattleSpellCastReactionFactsHole {
  return {
    kind: "targetSpatialFacts",
    holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID,
    holeInstanceKey: SPELL_CAST_REACTION_FACTS_HOLE_INSTANCE,
    label: "Spell-cast Reaction facts",
    spellBeingCast: {
      casterId: input.casterId,
      sourceProcedureRef: input.invocation.sourceProcedureRef,
      castLevel: spellInvocationCastLevel(input.invocation),
      components: spellComponents(
        input.invocation,
        input.metamagicApplications,
      ),
    },
    requiresTableSpatialFact: true,
  };
}

/**
 * The table's facts for the Reaction window on a spell cast as an attack hits,
 * asked under their own hole so that the facts for the casting that made the
 * attack (True Strike's) never stand in for them.
 */
export function attackHitSpellCastReactionFactsHole(input: {
  readonly casterId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation;
}): BattleSpellCastReactionFactsHole {
  return {
    ...spellCastReactionFactsHole(input),
    holeId: ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
    holeInstanceKey: ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_INSTANCE,
  };
}

type SpellCastInterruptFrameInput = {
  readonly casterId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation;
  readonly targetIds: readonly CombatantId[];
  readonly reactionSpellTargetFacts: readonly BattleSpellCastReactionFact[];
  readonly castingResource: BattleSpellCastingTimeResource;
  readonly continuation: BattleInterruptedProcedure;
} & (
  | { readonly metamagicApplications?: never }
  | {
      readonly metamagicApplications: readonly [
        CharacterBattleMetamagicOptionFact,
        ...CharacterBattleMetamagicOptionFact[],
      ];
    }
);

export function spellCastMetamagicApplicationsInput(
  applications: readonly CharacterBattleMetamagicOptionFact[],
):
  | { readonly metamagicApplications?: never }
  | {
      readonly metamagicApplications: readonly [
        CharacterBattleMetamagicOptionFact,
        ...CharacterBattleMetamagicOptionFact[],
      ];
    } {
  return applications.length === 0
    ? {}
    : {
        metamagicApplications: [applications[0], ...applications.slice(1)],
      };
}

export function spellCastInterruptFrame(
  input: SpellCastInterruptFrameInput,
): Extract<BattleInterruptCheckpointInput, { readonly trigger: "spellCast" }> {
  const resource = input.invocation.resource;
  return {
    trigger: "spellCast",
    casterId: input.casterId,
    sourceProcedureRef: input.invocation.sourceProcedureRef,
    spellProcedure: input.invocation.procedure,
    castLevel: spellInvocationCastLevel(input.invocation),
    components: spellComponents(input.invocation, input.metamagicApplications),
    castingResource: input.castingResource,
    paymentCommitment:
      resource.tag === "spellSlot"
        ? { kind: "pendingCasterSpellSlot" }
        : resource.tag === "spellAccessFreeCast"
          ? {
              kind: "spellAccessFreeCast",
              resourcePoolRef: resource.resourcePoolRef,
            }
          : resource.tag === "statBlockLimited" &&
              Option.isNone(statBlockLongCastingTime(input.invocation))
            ? {
                kind: "statBlockLimited",
                resourcePoolRef: resource.resourcePoolRef,
              }
            : { kind: "none" },
    metamagicCommitment:
      input.metamagicApplications === undefined
        ? { kind: "none" }
        : metamagicCommitment(input.metamagicApplications),
    concentrationCommitment:
      input.invocation.spellRuleFacts.duration.kind === "concentration"
        ? { kind: "breakExisting" }
        : { kind: "none" },
    targetIds: input.targetIds,
    reactionSpellTargetFacts: input.reactionSpellTargetFacts,
    continuation: input.continuation,
  };
}

/** What a countered cast still pays, without what the options do to the spell. */
function metamagicCommitment([first, ...others]: readonly [
  CharacterBattleMetamagicOptionFact,
  ...CharacterBattleMetamagicOptionFact[],
]): BattleSpellCastMetamagicCommitment {
  return {
    kind: "applications",
    applications: [optionFact(first), ...others.map(optionFact)],
  };
}

const optionFact = ({
  effectKind,
  stackingMode,
  sorceryPointCost,
}: CharacterBattleMetamagicOptionFact): CharacterBattleMetamagicOptionFact => ({
  effectKind,
  stackingMode,
  sorceryPointCost,
});

/**
 * The components a creature can see the spell cast with. SRD 5.2.1 "Subtle
 * Spell": the cast has none but a Material one that the spell consumes or that
 * has a cost.
 */
export function spellComponents(
  invocation: BattleExecutableSpellInvocation,
  metamagicApplications: readonly CharacterBattleMetamagicOptionFact[] = [],
): readonly SpellComponent[] {
  const { verbal, somatic, hasMaterial } = invocation.spellRuleFacts.components;
  const present = { verbal, somatic, material: hasMaterial };
  const suppressed = suppressedComponents(invocation, metamagicApplications);
  return COMPONENTS.filter(
    ({ kind }) => present[kind] && !suppressed.has(kind),
  ).map(({ letter }) => letter);
}

const COMPONENTS = [
  { kind: "verbal", letter: "V" },
  { kind: "somatic", letter: "S" },
  { kind: "material", letter: "M" },
] as const satisfies readonly {
  readonly kind: SubtleSpellSuppressedComponentFact["kind"];
  readonly letter: SpellComponent;
}[];

function suppressedComponents(
  invocation: BattleExecutableSpellInvocation,
  metamagicApplications: readonly CharacterBattleMetamagicOptionFact[],
): ReadonlySet<SubtleSpellSuppressedComponentFact["kind"]> {
  const isSubtle = metamagicApplications.some(
    ({ effectKind }) => effectKind === SUBTLE_METAMAGIC_EFFECT_KIND,
  );
  const subtle = isSubtle
    ? subtleSpellComponentProjectionFact(invocation)
    : undefined;
  return new Set(subtle?.suppressedComponents?.map(({ kind }) => kind));
}
