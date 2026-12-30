// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spell-created-held-object
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-object-contact-damage
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ongoing-spell-ending
// Spell profile predicates and projections aggregate per-procedure
// `supported*Profile`
// predicates, spell-specific authoring bodies (faerieFire, animalFriendship,
// colorSpray, entangle), targeting/range/cost helpers, shape predicates,
// and equality helpers.
//
// This is a leaf module within the spells subsystem. It depends on spell-effect
// and domain vocabulary plus Surface types; discovery, holes/fills, resolution,
// and turn processing consume it.

// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-flaming-sphere-hazard-ram
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spike-growth-movement-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-web-restraint-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-sleet-storm-area-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-insect-plague-area-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-slow-active-penalties
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SLOW_ACTIVE_PENALTIES_LIFECYCLE
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-magical-darkness-point-origin
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-levitated-creature
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MAGICAL_DARKNESS_POINT_ORIGIN_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL_ACCESS.SOURCE_SCOPED_CASTING
// UNIT-PROFILE-COVERAGE: runtime-owner battle.spell-access-source-scoped-casting

import { spellSlotLevel } from "@dnd/shared/types";
import { Match } from "effect";
import {
  type BattleCreatureState,
  type BattleState,
  type SupportedSpellInvocation,
} from "../battle-state-execution.ts";
import type {
  CharacterBattleAdmittedSpell,
  CharacterBattleSpellcastingState,
} from "../character-battle-resources.ts";
import {
  admittedSpellToAdmissionSource,
  effectiveCharacterBattleCantrips,
  effectiveCharacterBattlePreparedSpells,
  spellRecordToAdmissionSource,
} from "../character-battle-resources.ts";

export * from "./spells-profiles-attack-damage.ts";

import { admitPersistentArmorEffectInvocationSpellAccess } from "./spell-procedure-profiles/persistent-armor-effect.ts";
import {
  classCantripRangeIncreasedSpell,
  type CharacterSpellAdmissionCastOption,
  type SummonableStatBlockFacts,
} from "./spell-procedure-profiles/profile.ts";
import {
  admitRegisteredSpellProcedures,
  admitRegisteredStaticSpellMechanics,
} from "./spell-procedure-profiles/admission-registry.ts";
import type { RegisteredAdmittedStaticSpellMechanics } from "./spell-procedure-profiles/registry.ts";
import { spellProcedureNonEmpty } from "./spell-procedure-profiles/spell-mechanics-admission.ts";
import type { RegisteredSpellProcedureAdmissionIssue } from "./spell-procedure-profiles/registry.ts";
import { spellAdmissionContextFor } from "./spell-procedure-profiles/admission-context.ts";
import { activeOngoingFeaturesPreventSpellInvocation } from "./spells-invocation-guards.ts";
import {
  characterBattleResourcePoolRefHasUsesRemaining,
  classSpellcastingFor,
  classSpellcastingSource,
  type CharacterBattleResourceState,
} from "../character-battle-resource-execution.ts";

type AdmittedSpellActsResult =
  | {
      readonly tag: "admitted";
      readonly invocations: readonly SupportedSpellInvocation[];
      readonly staticMechanics: readonly RegisteredAdmittedStaticSpellMechanics[];
    }
  | {
      readonly tag: "rejected";
      readonly issues: readonly [
        RegisteredSpellProcedureAdmissionIssue,
        ...RegisteredSpellProcedureAdmissionIssue[],
      ];
    };

type SpellcastingWithBlockedInvocation = CharacterBattleSpellcastingState & {
  readonly canCastSpells: false;
};

function spellcastingHasBlockedInvocation(
  spellcasting: CharacterBattleSpellcastingState,
): spellcasting is SpellcastingWithBlockedInvocation {
  return !spellcasting.canCastSpells;
}

function summonableStatBlockFacts({
  summonableStatBlocks,
}: CharacterBattleSpellcastingState): ReadonlyMap<
  string,
  SummonableStatBlockFacts
> {
  return new Map(
    summonableStatBlocks?.flatMap(
      ({ id, statBlock: { creatureType, size } }) =>
        typeof size === "string" ? [[id, { creatureType, size }] as const] : [],
    ),
  );
}

export function admittedSpellActs(
  actor: BattleCreatureState,
  state: BattleState,
  spellcasting: CharacterBattleSpellcastingState | undefined,
  /** Whether the battle has forms that its spells can give a creature. */
  canGiveShapeShiftForms = false,
): AdmittedSpellActsResult {
  if (actor.origin.kind !== "character") {
    return { tag: "admitted", invocations: [], staticMechanics: [] };
  }
  if (spellcasting === undefined) {
    return { tag: "admitted", invocations: [], staticMechanics: [] };
  }
  if (spellcastingHasBlockedInvocation(spellcasting)) {
    return admittedStaticSpellMechanicsWhenCastingBlocked(spellcasting);
  }
  const preparedSpells = effectiveCharacterBattlePreparedSpells(spellcasting);
  const cantrips = effectiveCharacterBattleCantrips(spellcasting);
  const admissionContext = spellAdmissionContextFor(actor, state);
  if (admissionContext === null) {
    return { tag: "admitted", invocations: [], staticMechanics: [] };
  }

  const summonableStatBlocks = summonableStatBlockFacts(spellcasting);
  const actorResources = actor.origin.resources;
  const castOptions = (
    spell: CharacterBattleAdmittedSpell,
  ): readonly CharacterSpellAdmissionCastOption[] =>
    spell.heldItemCastOptions?.map(({ castLevel, chargeCost }) => ({
      spellLevel: castLevel,
      payment: { tag: "heldItemCharges", chargeCost },
    })) ?? [
      ...admissionContext.spellCastOptions,
      ...spellAccessFreeCastOptions(spell, actorResources),
    ];
  // A held item's spell doesn't bring its forms into the battle yet.
  const givesForms = (spell: CharacterBattleAdmittedSpell) =>
    canGiveShapeShiftForms && spell.heldItemCastOptions === undefined;
  const admittedSpells = [
    ...[...preparedSpells, ...cantrips].map((spell) => ({
      source: classCantripRangeIncreasedSpell(
        admittedSpellToAdmissionSource(spell),
        admissionContext.actor,
      ),
      spellCastOptions: castOptions(spell),
      canGiveShapeShiftForms: givesForms(spell),
    })),
    ...spellcasting.spellAccesses.map((spell) => ({
      source: admittedSpellToAdmissionSource(spell),
      spellCastOptions: castOptions(spell),
      canGiveShapeShiftForms: givesForms(spell),
    })),
  ];
  const profileAdmissions: SupportedSpellInvocation[] = [];
  const staticMechanics: RegisteredAdmittedStaticSpellMechanics[] = [];
  const profileAdmissionIssues: RegisteredSpellProcedureAdmissionIssue[] = [];
  for (const {
    source,
    spellCastOptions,
    canGiveShapeShiftForms: givesSpellForms,
  } of admittedSpells) {
    const admission = admitRegisteredSpellProcedures(source, {
      ...admissionContext,
      castingSource: source.castingSource,
      spellCastOptions,
      summonableStatBlocks,
      canGiveShapeShiftForms: givesSpellForms,
    });
    Match.value(admission).pipe(
      Match.discriminatorsExhaustive("tag")({
        notBattleOwned: () => undefined,
        admitted: ({
          invocations,
          staticMechanics: admittedStaticMechanics,
        }) => {
          profileAdmissions.push(...invocations.map(withItemPrintedCone));
          staticMechanics.push(...admittedStaticMechanics);
        },
        rejected: ({ issues }) => profileAdmissionIssues.push(...issues),
      }),
    );
  }
  const ritualAdmissions = spellbookRitualStaticMechanics(
    spellcasting,
    admittedSpells.map(({ source }) => source),
  );
  staticMechanics.push(...ritualAdmissions.staticMechanics);
  profileAdmissionIssues.push(...ritualAdmissions.issues);
  const nonEmptyProfileAdmissionIssues = spellProcedureNonEmpty(
    profileAdmissionIssues,
  );
  if (nonEmptyProfileAdmissionIssues !== undefined) {
    return { tag: "rejected", issues: nonEmptyProfileAdmissionIssues };
  }
  const warlock = classSpellcastingFor(
    spellcasting.classSpellcastings,
    "warlock",
  );
  const admittedInvocations = [
    ...profileAdmissions,
    ...spellcasting.invocationSpellAccesses.flatMap((access) =>
      access.tag === "armorOfShadowsMageArmor" && warlock !== undefined
        ? admitPersistentArmorEffectInvocationSpellAccess(actor.combatantId, {
            spell: {
              ...access.admission.spell,
              spellAccessFreeCastResourcePoolRefs: [],
              castingSource: classSpellcastingSource(warlock),
            },
            executionFacts: access.admission.executionFacts,
          })
        : [],
    ),
  ].filter(
    (invocation) =>
      !activeOngoingFeaturesPreventSpellInvocation(state, actor, invocation),
  );
  return {
    tag: "admitted",
    invocations: admittedInvocations,
    staticMechanics,
  };
}

/** A Cone that the item casting the spell prints replaces the spell's own. */
function withItemPrintedCone(
  invocation: SupportedSpellInvocation,
): SupportedSpellInvocation {
  if (
    invocation.procedure !== "saveGatedCondition" &&
    invocation.procedure !== "saveGatedDamage"
  )
    return invocation;
  const { castingSource } = invocation.spell;
  const { targeting } = invocation;
  return castingSource.tag === "spellAccess" &&
    castingSource.printedConeLengthFeet !== undefined &&
    targeting.kind === "selfOriginCone"
    ? {
        ...invocation,
        targeting: {
          ...targeting,
          lengthFeet: castingSource.printedConeLengthFeet,
        },
      }
    : invocation;
}

function spellAccessFreeCastOptions(
  { spell, spellAccessFreeCastResourcePoolRefs }: CharacterBattleAdmittedSpell,
  actorResources: readonly CharacterBattleResourceState[],
): readonly CharacterSpellAdmissionCastOption[] {
  const { level } = spell.mechanics;
  return level === 0
    ? []
    : spellAccessFreeCastResourcePoolRefs
        .filter((resourcePoolRef) =>
          characterBattleResourcePoolRefHasUsesRemaining(
            actorResources,
            resourcePoolRef,
          ),
        )
        .map((resourcePoolRef) => ({
          spellLevel: spellSlotLevel(level),
          payment: { tag: "spellAccessFreeCast", resourcePoolRef },
        }));
}

function admittedStaticSpellMechanicsWhenCastingBlocked(
  spellcasting: SpellcastingWithBlockedInvocation,
): AdmittedSpellActsResult {
  const ritualAdmissions = spellbookRitualStaticMechanics(spellcasting, []);
  const nonEmptyRitualAdmissionIssues = spellProcedureNonEmpty(
    ritualAdmissions.issues,
  );
  if (nonEmptyRitualAdmissionIssues !== undefined) {
    return {
      tag: "rejected",
      issues: nonEmptyRitualAdmissionIssues,
    };
  }
  return {
    tag: "admitted",
    invocations: [],
    staticMechanics: ritualAdmissions.staticMechanics,
  };
}

function spellbookRitualStaticMechanics(
  spellcasting: CharacterBattleSpellcastingState,
  admittedSpellSources: readonly ReturnType<
    typeof admittedSpellToAdmissionSource
  >[],
): {
  readonly staticMechanics: readonly RegisteredAdmittedStaticSpellMechanics[];
  readonly issues: readonly RegisteredSpellProcedureAdmissionIssue[];
} {
  const staticMechanics: RegisteredAdmittedStaticSpellMechanics[] = [];
  const issues: RegisteredSpellProcedureAdmissionIssue[] = [];
  const wizard = classSpellcastingFor(
    spellcasting.classSpellcastings,
    "wizard",
  );
  if (wizard === undefined) {
    return { staticMechanics, issues };
  }
  for (const { spell } of spellcasting.spellbookRitualSpellAccesses) {
    if (admittedSpellSources.some((source) => source.id === spell.id)) continue;
    const source = spellRecordToAdmissionSource(
      spell,
      classSpellcastingSource(wizard),
    );
    const admission = admitRegisteredStaticSpellMechanics(source);
    Match.value(admission).pipe(
      Match.discriminatorsExhaustive("tag")({
        notBattleOwned: () => undefined,
        admitted: ({ procedures }) => staticMechanics.push(...procedures),
        rejected: ({ issues: rejectedIssues }) =>
          issues.push(...rejectedIssues),
      }),
    );
  }
  return { staticMechanics, issues };
}

export { supportedSpellActs } from "./supported-spell-acts.ts";
