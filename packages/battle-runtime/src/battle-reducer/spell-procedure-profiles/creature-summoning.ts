// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_SUMMONING
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-creature-summoning
//
// SRD 5.2.1, spells.md, "Find Steed": "You summon an otherworldly being that
// appears as a loyal steed in an unoccupied space of your choice within range.
// This creature uses the Otherworldly Steed stat block. If you already have a
// steed from this spell, the steed is replaced by the new one."
//
// The Stat Blocks the spell can bring in are prepared before the battle
// (character-summonable-creatures.ts). A casting picks one of them.

import {
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellSpawnedCreatureControlPath,
  spellSpawnedCreatureDismissalPath,
  spellSpawnedCreaturePath,
  type SpellMechanicsBranchPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { SpawnedCreatureMechanics } from "@dnd/surface/surface/types";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  ElapsedTimeTicksSchema,
  type ElapsedTimeTicks,
} from "@dnd/shared/elapsed-time";
import { PositiveInteger } from "@dnd/shared/types";
import { Schema } from "effect";

import type {
  BattleActDiscoveryCandidate,
  BattleCreatureSummoning,
  BattleExecutableSpellInvocation,
  BattleFill,
  BattleResolutionResult,
  BattleState,
  BattleSummonedCreaturePlacementHole,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import type { CombatantId } from "../../identity.ts";
import { SpellCombiningKeySchema } from "../../procedure-execution/spell-combining-key.ts";
import {
  SUMMONED_CREATURE_INITIATIVES,
  SUMMONED_CREATURE_STAY_KINDS,
  SUMMONED_MOUNT_RIDERS,
  type SpellCreatureSummoning,
  type SummonedCreatureDeparture,
  type SummonedCreatureStay,
  type SummonedMountRiders,
  type SummoningCast,
} from "../../procedure-execution/spell-execution-vocabulary.ts";
import { optionalProperty } from "../../optional-property.ts";
import { casterSeesPoint, spellSpotOutOfReachReason } from "../caster-sight.ts";
import { mapReadonlyNonEmptyArray } from "../../readonly-non-empty-array.ts";
import {
  printedSummonableCreatures,
  spellNamesItsCreature,
  spellPrintsItsCreature,
} from "../../summonable-creature-mechanics.ts";
import {
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  MovementFeet,
  SPELL_SUMMONING_FORM_FIELDS,
} from "../codec-building-blocks.ts";
import { replaceTargetSpellActiveEffect } from "../active-effect-replacement.ts";
import { fillsOfKind } from "../damage-lifecycle-answers.ts";
import { fillsBelongToSpellCastHoles } from "../fill-hole-protocol.ts";
import { castEffectiveSpellLevel } from "../metamagic-support.ts";
import { needsHolesResult } from "../needs-holes-result.ts";
import { invalidResult, resolvedResult } from "../result-helpers.ts";
import {
  maybeOpenConfiguredSpellCastReactionWindow,
  spendConfiguredSpellCastResources,
} from "../spell-active-effect-resolution.ts";
import { actionSpellCastCandidate } from "../spell-cast-candidate.ts";
import {
  battleWithSummonedCreature,
  joiningInitiative,
} from "../summoned-creature-combatants.ts";
import {
  combatantIdIsTaken,
  creaturesReplacedBySummoning,
  summonableCreatureTemplates,
} from "../summoned-creatures.ts";
import {
  leveledSpellInvocationOptions,
  spellAdmissionActionCost,
  spellAdmissionAttackBonus,
  spellAdmissionSaveDc,
  spellProcedureExecutionSchema,
  SpellRuleExecutionFactsSchema,
  type AdmittedSpellFacts,
  type SpellAdmissionContext,
  type SpellProcedureDeclaration,
  type SpellProcedureProfileResolveInput,
  type SummonableStatBlockFacts,
} from "./profile.ts";
import {
  isSpellCanonicalDurationValue,
  spellConsumedMaterialEvidencePaths,
  spellDefinitionPointRangeFeet,
  spellDurationChildCoordinates,
  spellDurationTicksFromCanonicalValue,
  spellMechanicsObjectHasOnlyKeys,
  spellProcedureNonEmpty,
  unsupportedSpellMechanics,
  type SpellMechanicsAdmissionSource,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";

const PROCEDURE = "creatureSummoning";
const PLACEMENT = "summonedCreaturePlacement";
type Invocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: typeof PROCEDURE }
>;
type PlacementFill = Extract<BattleFill, { readonly kind: typeof PLACEMENT }>;
type ResolveInput = SpellProcedureProfileResolveInput<Invocation>;
type Issue = SpellProcedureAdmissionIssue<typeof PROCEDURE>;

function issue(
  failedFact: string,
  mechanicsPath: Issue["mechanicsPath"],
): Issue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: PROCEDURE,
    failedFact,
    mechanicsPath,
    message: `Unsupported creature summoning fact: ${failedFact}.`,
  };
}

/**
 * The creature acts on its own turn: on its summoner's Initiative count when
 * the spell says so, or on a count of its own when the spell says nothing of
 * how it acts (ASSUMPTIONS.md A223). What it does when nobody commands it is
 * for the table to say (ASSUMPTIONS.md A222).
 */
function controlIsSupported({ control }: SpawnedCreatureMechanics): boolean {
  if (control === undefined) return true;
  return (
    control.initiative === "shared_with_caster" &&
    control.commandCost.kind === "no_action_required" &&
    spellMechanicsObjectHasOnlyKeys(control, [
      "initiative",
      "commandCost",
      "turnOrder",
      "telepathy",
      "oneAtATime",
      "defaultBehavior",
    ])
  );
}

type SpellEnd = SpawnedCreatureMechanics["dismissal"]["onSpellEnd"];

/** How long the creature fades after its spell: undefined when it doesn't. */
function fadeTicks(onSpellEnd: SpellEnd): ElapsedTimeTicks | undefined {
  return typeof onSpellEnd === "object" &&
    isSpellCanonicalDurationValue(onSpellEnd.riderDismountGrace)
    ? spellDurationTicksFromCanonicalValue(onSpellEnd.riderDismountGrace)
    : undefined;
}

/**
 * A spell that lasts takes its creature away when it ends, at once or as it
 * fades, and an Instantaneous one leaves it. Where what the creature wore or
 * carried lies is for the table to say.
 */
function dismissalIsSupported(
  { dismissal }: SpawnedCreatureMechanics,
  stay: SummonedCreatureStay | undefined,
): boolean {
  const { onSpellEnd } = dismissal;
  return (
    (stay === undefined
      ? onSpellEnd === "persists"
      : onSpellEnd === "disappears" || fadeTicks(onSpellEnd) !== undefined) &&
    spellMechanicsObjectHasOnlyKeys(dismissal, [
      "onSpellEnd",
      "onZeroHp",
      "onSpawnedCreatureDamage",
      "casterDies",
      "leavesBehind",
    ])
  );
}

function departureFacts({
  control,
  dismissal,
}: SpawnedCreatureMechanics): SummonedCreatureDeparture {
  return {
    atZeroHitPoints: dismissal.onZeroHp === "disappears",
    whenSummonerDies: dismissal.casterDies === "disappears",
    whenSummonedAgain: control?.oneAtATime === true,
    whenSpellEnds: dismissal.onSpellEnd !== "persists",
    ...optionalProperty("fadeTicks", fadeTicks(dismissal.onSpellEnd)),
    spellEndsWhenDamaged: dismissal.onSpawnedCreatureDamage === "spell_ends",
  };
}

type Facts = SpellMechanicsAdmissionSource["spellDefinitionRuleFacts"] & {
  readonly summoning: Omit<SpellCreatureSummoning, "forms">;
};

function mountRiders({ mount }: SpawnedCreatureMechanics): SummonedMountRiders {
  if (mount === undefined) return "nobody";
  return "controlledWhileRiddenBy" in mount
    ? "summoner"
    : "summonerOrChosenCreature";
}

function summoningFacts(
  mechanics: SpawnedCreatureMechanics,
  rangeFeet: SpellCreatureSummoning["rangeFeet"],
  stay: SummonedCreatureStay | undefined,
): Facts["summoning"] {
  return {
    rangeFeet,
    ...(mechanics.placement === undefined
      ? {}
      : { requiresCasterSight: true as const }),
    initiative: mechanics.control === undefined ? "own" : "summoners",
    departure: departureFacts(mechanics),
    ...optionalProperty("stay", stay),
    riders: mountRiders(mechanics),
  };
}

type Forms = SpellCreatureSummoning["forms"];
type FormsForCaster = (ctx: SpellAdmissionContext) => Forms | null;

/**
 * The creatures the caster chooses from: those the spell prints, or the one it
 * names, once the caster's battle was given its Stat Block. Null when battle
 * can't run one of them.
 */
function summonableForms(
  mechanics: SpawnedCreatureMechanics,
): FormsForCaster | null {
  if (mechanics.companionLifecycle !== undefined) return null;
  if (spellPrintsItsCreature(mechanics)) {
    const printed = printedSummonableCreatures(mechanics);
    if (printed === null) return null;
    const forms = mapReadonlyNonEmptyArray(printed, summonableForm);
    return () => forms;
  }
  if (!spellNamesItsCreature(mechanics)) return null;
  const { monsterId } = mechanics.creature;
  return (ctx) => {
    const named =
      ctx.kind === "character"
        ? ctx.summonableStatBlocks?.get(monsterId)
        : undefined;
    return named === undefined ? null : [summonableForm(named, 0)];
  };
}

function summonableForm(
  {
    optionId,
    creatureType,
    size,
  }: SummonableStatBlockFacts & Pick<Forms[number], "optionId">,
  index: number,
): Forms[number] {
  return {
    formOrdinal: PositiveInteger(index + 1),
    ...optionalProperty("optionId", optionId),
    creatureType,
    size,
  };
}

/**
 * How long the spell keeps its creature in the battle: undefined for an
 * Instantaneous one, whose creature needs no spell to stay, and null for a
 * duration that this procedure can't run.
 */
function spellStay({
  duration,
}: SpawnedCreatureMechanics): SummonedCreatureStay | undefined | null {
  if (duration.kind === "instantaneous") return undefined;
  if (duration.kind !== "concentration" && duration.kind !== "timed")
    return null;
  const longest =
    duration.kind === "concentration" ? duration.upTo : duration.value;
  return isSpellCanonicalDurationValue(longest) &&
    spellDurationChildCoordinates(duration).length === 0
    ? {
        kind: duration.kind === "concentration" ? "concentration" : "duration",
        durationTicks: spellDurationTicksFromCanonicalValue(longest),
      }
    : null;
}

/** What battle can't run, apart from the range and the creatures. */
function otherIssues(
  mechanics: SpawnedCreatureMechanics,
  stay: SummonedCreatureStay | undefined,
): readonly Issue[] {
  return [
    ...(mechanics.castingTime.kind === "action" ||
    mechanics.castingTime.kind === "minutes"
      ? []
      : [issue("castingTime", spellMechanicsHeaderPath("castingTime"))]),
    ...(controlIsSupported(mechanics)
      ? []
      : [issue("control", spellSpawnedCreatureControlPath())]),
    ...(dismissalIsSupported(mechanics, stay)
      ? []
      : [issue("dismissal", spellSpawnedCreatureDismissalPath())]),
  ];
}

function consumedPaths(
  { components, control }: SpawnedCreatureMechanics,
  stay: SummonedCreatureStay | undefined,
): readonly [SpellMechanicsBranchPath, ...SpellMechanicsBranchPath[]] {
  return [
    spellMechanicsHeaderPath("family"),
    spellMechanicsHeaderPath("level"),
    spellMechanicsHeaderPath("school"),
    spellMechanicsHeaderPath("castingTime"),
    spellMechanicsHeaderPath("range"),
    spellMechanicsHeaderPath("components"),
    spellMechanicsHeaderPath("duration"),
    ...(stay === undefined ? [] : [spellDurationValuePath()]),
    spellSpawnedCreaturePath(),
    ...(control === undefined ? [] : [spellSpawnedCreatureControlPath()]),
    spellSpawnedCreatureDismissalPath(),
    ...spellConsumedMaterialEvidencePaths(components),
  ];
}

function admitMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  typeof PROCEDURE,
  Facts,
  Invocation,
  Issue
> {
  const { mechanics } = source;
  if (
    mechanics.family !== "spawned_creature" ||
    mechanics.creature.kind === "familiar_form_catalog"
  ) {
    return { tag: "notRepresented" };
  }
  const stay = spellStay(mechanics);
  const forms = summonableForms(mechanics);
  // A battle can start with a spell of this family prepared that can't run yet.
  if (stay === null || forms === null) return { tag: "notRepresented" };
  const rangeFeet = spellDefinitionPointRangeFeet(mechanics.range);
  const others = otherIssues(mechanics, stay);
  if (rangeFeet === undefined)
    return unsupportedSpellMechanics(
      issue("range", spellMechanicsHeaderPath("range")),
      ...others,
    );
  const unsupported = spellProcedureNonEmpty(others);
  if (unsupported !== undefined)
    return unsupportedSpellMechanics(...unsupported);

  const facts: Facts = {
    ...source.spellDefinitionRuleFacts,
    summoning: summoningFacts(mechanics, rangeFeet, stay),
  };
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: PROCEDURE,
      facts,
      evidence: { consumed: consumedPaths(mechanics, stay), unowned: [] },
      admit: (spell, ctx) => {
        const casterNumbers = summonerNumbers(ctx);
        const formsForCaster = forms(ctx);
        return casterNumbers === null || formsForCaster === null
          ? []
          : leveledSpellInvocationOptions(spell, ctx).flatMap(
              ({ spellLevel, facts: casting }): readonly Invocation[] =>
                Number(spellLevel) < facts.level
                  ? []
                  : [
                      {
                        ...casting,
                        procedure: PROCEDURE,
                        actionCost: spellAdmissionActionCost(
                          ctx,
                          "magicAction",
                        ),
                        summoning: {
                          ...facts.summoning,
                          forms: formsForCaster,
                        },
                        summoningCast: { spellLevel, ...casterNumbers },
                      },
                    ],
            );
      },
    },
  };
}

/** Only a character's Stat Blocks for its spell are prepared for battle. */
function summonerNumbers(
  ctx: SpellAdmissionContext,
): Omit<SummoningCast, "spellLevel"> | null {
  const spellAttackBonus = spellAdmissionAttackBonus(ctx);
  const spellSaveDc = spellAdmissionSaveDc(ctx);
  return ctx.kind === "character" &&
    ctx.actor.origin.spellcasting !== undefined &&
    spellAttackBonus !== null &&
    spellSaveDc !== null
    ? {
        spellAttackBonus,
        spellSaveDc,
        proficiencyBonus: ctx.actor.origin.spellcasting.proficiencyBonus,
      }
    : null;
}

function placementHole(
  state: BattleState,
  summonerId: CombatantId,
  invocation: BattleExecutableSpellInvocation<Invocation>,
): BattleSummonedCreaturePlacementHole {
  const key = `battle:spell:creature-summoning:${JSON.stringify([
    summonerId,
    invocation.sourceProcedureRef,
  ])}`;
  return {
    kind: PLACEMENT,
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: "Summoned creature, and the space it appears in",
    sourceProcedureRef: invocation.sourceProcedureRef,
    summonerId,
    rangeFeet: invocation.summoning.rangeFeet,
    ...optionalProperty(
      "requiresCasterSight",
      invocation.summoning.requiresCasterSight,
    ),
    forms: formsToPlace(state, summonerId, invocation),
    requiresTableSpatialFact: true,
  };
}

/** The forms, with what the table adds to the Initiative roll of each. */
function formsToPlace(
  state: BattleState,
  summonerId: CombatantId,
  {
    sourceProcedureRef,
    summoning,
  }: BattleExecutableSpellInvocation<Invocation>,
): BattleSummonedCreaturePlacementHole["forms"] {
  if (summoning.initiative === "summoners") return summoning.forms;
  return mapReadonlyNonEmptyArray(summoning.forms, (form) => ({
    ...form,
    initiativeModifier: summoningOf(state, summonerId, {
      sourceProcedureRef,
      formOrdinal: form.formOrdinal,
    }).template.mechanics.initiativeModifier,
  }));
}

/** The summoner, and the Stat Block of the creature of this form. */
function summoningOf(
  state: BattleState,
  summonerId: CombatantId,
  {
    sourceProcedureRef,
    formOrdinal,
  }: Pick<BattleCreatureSummoning, "sourceProcedureRef" | "formOrdinal">,
) {
  const summoner = state.combatants.get(summonerId);
  const template =
    summoner === undefined
      ? undefined
      : summonableCreatureTemplates(summoner, sourceProcedureRef)[
          formOrdinal - 1
        ];
  /* v8 ignore start -- @preserve -- Internal invariant: the caster is in the battle, which prepared one Stat Block for each form of the spell. */
  if (summoner === undefined || template === undefined)
    throw new Error("A summoning spell has a Stat Block for each form.");
  /* v8 ignore stop -- @preserve */
  return { summoner, template };
}

function discoverCastAct(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<Invocation>,
): readonly BattleActDiscoveryCandidate[] {
  return [
    actionSpellCastCandidate(actorId, invocation.sourceProcedureRef, [
      placementHole(state, actorId, invocation),
    ]),
  ];
}

/** Why the space isn't one that the caster sees, if it has to be, or null. */
function casterSightIssue(
  { input, actorId, invocation }: ResolveInput,
  { distanceFeet, casterSightFacts }: PlacementFill["value"],
): string | null {
  if (invocation.summoning.requiresCasterSight === undefined)
    return casterSightFacts === undefined
      ? null
      : "Caster sight facts apply only to a creature that appears in a space its caster must see.";
  if (casterSightFacts === undefined)
    return "The summoned creature must appear in a space its caster sees: supply casterSightFacts.";
  if (casterSightFacts.distanceFeet !== distanceFeet)
    return "The caster's view must be of the space the summoned creature appears in, at the same distance.";
  const outOfReach = spellSpotOutOfReachReason(
    "The space the summoned creature appears in",
    casterSightFacts,
    invocation.summoning.rangeFeet,
  );
  if (outOfReach !== undefined) return outOfReach;
  return casterSeesPoint({
    state: input.state,
    casterId: actorId,
    battleObserverSenses: input.battleObserverSenses,
    sightFacts: casterSightFacts,
  })
    ? null
    : "The caster must see the unoccupied space the summoned creature appears in.";
}

/** Why the table's answer isn't a creature the spell can summon, or null. */
function placementIssue(
  resolution: ResolveInput,
  placement: PlacementFill["value"],
): string | null {
  const {
    input: { state },
    actorId,
    invocation: { summoning, spellCombiningKey },
  } = resolution;
  const { combatantId, formOrdinal, distanceFeet, initiativeD20 } = placement;
  if (!summoning.forms.some((form) => form.formOrdinal === formOrdinal))
    return "The summoned creature must be one of the spell's forms.";
  if (distanceFeet > summoning.rangeFeet)
    return `The summoned creature must appear within ${summoning.rangeFeet} feet of the caster.`;
  const sightIssue = casterSightIssue(resolution, placement);
  if (sightIssue !== null) return sightIssue;
  if ((summoning.initiative === "own") !== (initiativeD20 !== undefined))
    return summoning.initiative === "own"
      ? "The summoned creature needs its own Initiative roll, in initiativeD20."
      : "The summoned creature shares its summoner's Initiative count, and rolls none.";
  // The new creature may take the id of the one it replaces.
  return combatantIdIsTaken(state, combatantId) &&
    !creaturesReplacedBySummoning(state, actorId, spellCombiningKey).includes(
      combatantId,
    )
    ? "Another creature in the battle has the summoned creature's id."
    : null;
}

function resolve(input: ResolveInput): BattleResolutionResult {
  const { state, subject, fills } = input.input;
  const hole = placementHole(state, input.actorId, input.invocation);
  const [fill, ...repeated] = fillsOfKind(fills, PLACEMENT);
  if (fill === undefined) return needsHolesResult(state, subject, [hole]);
  const issueMessage =
    repeated.length === 0 && fillsBelongToSpellCastHoles(fills, [hole.holeId])
      ? placementIssue(input, fill.value)
      : "The spell asks only for the summoned creature and its space.";
  return issueMessage === null
    ? resolveSummoning(input, fill.value)
    : invalidResult(state, "invalidFill", issueMessage);
}

function resolveSummoning(
  input: ResolveInput,
  { combatantId, formOrdinal, initiativeD20 }: PlacementFill["value"],
): BattleResolutionResult {
  const { state } = input.input;
  const { sourceProcedureRef, spellCombiningKey, summoning } = input.invocation;
  // Each Magic action of a longer casting could be answered with a Reaction, so
  // finishing it opens no window of its own.
  const reactionWindow =
    input.invocation.spellRuleFacts.longCastingTime === undefined
      ? maybeOpenConfiguredSpellCastReactionWindow({
          resolution: input,
          targetIds: [],
        })
      : null;
  if (reactionWindow !== null) return reactionWindow;

  const cast = spendConfiguredSpellCastResources({ resolution: input, state });
  if (cast.tag === "invalid") return cast;
  const { summoner, template } = summoningOf(cast.state, input.actorId, {
    sourceProcedureRef,
    formOrdinal,
  });
  const joined = battleWithSummonedCreature({
    state: cast.state,
    summoner,
    combatantId,
    template,
    ownInitiative:
      initiativeD20 === undefined
        ? undefined
        : joiningInitiative(initiativeD20, template),
    summoning: {
      sourceProcedureRef,
      formOrdinal,
      spellCombiningKey,
      departure: summoning.departure,
      riders: summoning.riders,
    },
  });
  return resolvedResult(
    summoning.stay === undefined
      ? joined
      : battleWithSpellOnItsCreature(joined, input, {
          combatantId,
          stay: summoning.stay,
        }),
  );
}

/**
 * The spell lasts on the creature it brought, and keeps it in the battle. One
 * without Concentration goes on when its caster has left the battle.
 */
function battleWithSpellOnItsCreature(
  state: BattleState,
  { actorId, invocation, metamagicApplications }: ResolveInput,
  {
    combatantId,
    stay,
  }: {
    readonly combatantId: CombatantId;
    readonly stay: SummonedCreatureStay;
  },
): BattleState {
  return replaceTargetSpellActiveEffect(state, combatantId, () => false, {
    kind: "spellBroughtCreature",
    sourceProcedureRef: invocation.sourceProcedureRef,
    sourceCombatantId: actorId,
    sourceSpellLevel: castEffectiveSpellLevel(
      invocation,
      metamagicApplications,
    ),
    spellCombiningKey: invocation.spellCombiningKey,
    ...(stay.kind === "duration"
      ? { expiresAt: stay, outlivesSource: true as const }
      : { expiresAt: { ...stay, combatantId: actorId } }),
  });
}

export const creatureSummoningProfile: SpellProcedureDeclaration<
  typeof PROCEDURE,
  Invocation,
  AdmittedSpellFacts<typeof admitMechanics>
> = {
  procedure: PROCEDURE,
  executionSchema: spellProcedureExecutionSchema(
    Schema.Struct({
      access: LeveledSpellAccessSchema,
      resource: LeveledSpellInvocationResourceSchema,
      procedure: Schema.Literal(PROCEDURE),
      spellRuleFacts: SpellRuleExecutionFactsSchema,
      spellCombiningKey: SpellCombiningKeySchema,
      actionCost: Schema.Literals(["magicAction", "bonusAction"]),
      summoning: Schema.Struct({
        rangeFeet: MovementFeet,
        requiresCasterSight: Schema.optionalKey(Schema.Literal(true)),
        forms: Schema.NonEmptyArray(Schema.Struct(SPELL_SUMMONING_FORM_FIELDS)),
        initiative: Schema.Literals(SUMMONED_CREATURE_INITIATIVES),
        departure: Schema.Struct({
          atZeroHitPoints: Schema.Boolean,
          whenSummonerDies: Schema.Boolean,
          whenSummonedAgain: Schema.Boolean,
          whenSpellEnds: Schema.Boolean,
          fadeTicks: Schema.optionalKey(ElapsedTimeTicksSchema),
          spellEndsWhenDamaged: Schema.Boolean,
        }),
        stay: Schema.optionalKey(
          Schema.Struct({
            kind: Schema.Literals(SUMMONED_CREATURE_STAY_KINDS),
            durationTicks: ElapsedTimeTicksSchema,
          }),
        ),
        riders: Schema.Literals(SUMMONED_MOUNT_RIDERS),
      }),
    }),
  ),
  casterRequirements: () => ({
    spellAttackBonus: "required",
    spellSaveDc: "required",
  }),
  admitMechanics,
  discoverCastAct,
  resolve,
};
