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
import { PositiveInteger } from "@dnd/shared/types";
import { Schema } from "effect";

import type {
  BattleActDiscoveryCandidate,
  BattleExecutableSpellInvocation,
  BattleFill,
  BattleResolutionResult,
  BattleState,
  BattleSummonedCreaturePlacementHole,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import type { CombatantId } from "../../identity.ts";
import { SpellCombiningKeySchema } from "../../procedure-execution/spell-combining-key.ts";
import type {
  SpellCreatureSummoning,
  SummonedCreatureDeparture,
  SummoningCast,
} from "../../procedure-execution/spell-execution-vocabulary.ts";
import { mapReadonlyNonEmptyArray } from "../../readonly-non-empty-array.ts";
import {
  printedSummonableCreatures,
  spellPrintsItsCreature,
} from "../../summonable-creature-mechanics.ts";
import {
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  MovementFeet,
  SpellCreatureSummoningFormsSchema,
} from "../codec-building-blocks.ts";
import { fillsOfKind } from "../damage-lifecycle-answers.ts";
import { fillsBelongToSpellCastHoles } from "../fill-hole-protocol.ts";
import { needsHolesResult } from "../needs-holes-result.ts";
import { invalidResult, resolvedResult } from "../result-helpers.ts";
import {
  maybeOpenConfiguredSpellCastReactionWindow,
  spendConfiguredSpellCastResources,
} from "../spell-active-effect-resolution.ts";
import { actionSpellCastCandidate } from "../spell-cast-candidate.ts";
import { battleWithSummonedCreature } from "../summoned-creature-combatants.ts";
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
} from "./profile.ts";
import {
  spellConsumedMaterialEvidencePaths,
  spellDefinitionPointRangeFeet,
  spellMechanicsObjectHasOnlyKeys,
  spellProcedureNonEmpty,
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

/** The creature acts on its own turn, on its summoner's Initiative count. */
function controlIsSupported({ control }: SpawnedCreatureMechanics): boolean {
  return (
    control?.initiative === "shared_with_caster" &&
    control.commandCost.kind === "no_action_required" &&
    spellMechanicsObjectHasOnlyKeys(control, [
      "initiative",
      "commandCost",
      "turnOrder",
      "telepathy",
      "oneAtATime",
    ])
  );
}

/** Where what the creature wore or carried lies is for the table to say. */
function dismissalIsSupported({
  dismissal,
}: SpawnedCreatureMechanics): boolean {
  return (
    dismissal.onSpellEnd === "persists" &&
    spellMechanicsObjectHasOnlyKeys(dismissal, [
      "onSpellEnd",
      "onZeroHp",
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
  };
}

type Facts = SpellMechanicsAdmissionSource["spellDefinitionRuleFacts"] & {
  readonly summoning: SpellCreatureSummoning;
};

/** Only the summoner can ride a creature here, as the spell's own rider. */
function mountIsSupported({ mount }: SpawnedCreatureMechanics): boolean {
  return mount === undefined || "controlledWhileRiddenBy" in mount;
}

function summonableForms(
  mechanics: Parameters<typeof printedSummonableCreatures>[0],
): ReturnType<typeof printedSummonableCreatures> {
  return mountIsSupported(mechanics) &&
    mechanics.companionLifecycle === undefined
    ? printedSummonableCreatures(mechanics)
    : null;
}

const creatureIssue = () => issue("creature", spellSpawnedCreaturePath());

/** What battle can't run, apart from the range and the creatures. */
function otherIssues(mechanics: SpawnedCreatureMechanics): readonly Issue[] {
  return [
    ...(mechanics.castingTime.kind === "action"
      ? []
      : [issue("castingTime", spellMechanicsHeaderPath("castingTime"))]),
    ...(controlIsSupported(mechanics)
      ? []
      : [issue("control", spellSpawnedCreatureControlPath())]),
    ...(dismissalIsSupported(mechanics)
      ? []
      : [issue("dismissal", spellSpawnedCreatureDismissalPath())]),
  ];
}

const unsupportedBecause = (
  ...issues: readonly [Issue, ...Issue[]]
): { readonly tag: "unsupported"; readonly issues: typeof issues } => ({
  tag: "unsupported",
  issues,
});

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
    !spellPrintsItsCreature(mechanics) ||
    mechanics.duration.kind !== "instantaneous"
  ) {
    return { tag: "notRepresented" };
  }
  const rangeFeet = spellDefinitionPointRangeFeet(mechanics.range);
  const forms = summonableForms(mechanics);
  const others = otherIssues(mechanics);
  if (rangeFeet === undefined)
    return unsupportedBecause(
      issue("range", spellMechanicsHeaderPath("range")),
      ...(forms === null ? [creatureIssue()] : []),
      ...others,
    );
  if (forms === null) return unsupportedBecause(creatureIssue(), ...others);
  const unsupported = spellProcedureNonEmpty(others);
  if (unsupported !== undefined) return unsupportedBecause(...unsupported);

  const facts = {
    ...source.spellDefinitionRuleFacts,
    summoning: {
      rangeFeet,
      forms: mapReadonlyNonEmptyArray(
        forms,
        ({ creatureType, size }, index) => ({
          formOrdinal: PositiveInteger(index + 1),
          creatureType,
          size,
        }),
      ),
      departure: departureFacts(mechanics),
      mountOfSummoner: mechanics.mount !== undefined,
    },
  };
  const consumed: readonly [
    SpellMechanicsBranchPath,
    ...SpellMechanicsBranchPath[],
  ] = [
    spellMechanicsHeaderPath("family"),
    spellMechanicsHeaderPath("level"),
    spellMechanicsHeaderPath("school"),
    spellMechanicsHeaderPath("castingTime"),
    spellMechanicsHeaderPath("range"),
    spellMechanicsHeaderPath("components"),
    spellMechanicsHeaderPath("duration"),
    spellSpawnedCreaturePath(),
    spellSpawnedCreatureControlPath(),
    spellSpawnedCreatureDismissalPath(),
    ...spellConsumedMaterialEvidencePaths(mechanics.components),
  ];
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: PROCEDURE,
      facts,
      evidence: { consumed, unowned: [] },
      admit: (spell, ctx) => {
        const casterNumbers = summonerNumbers(ctx);
        return casterNumbers === null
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
                        summoning: facts.summoning,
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
    forms: invocation.summoning.forms,
    requiresTableSpatialFact: true,
  };
}

function discoverCastAct(
  _state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<Invocation>,
): readonly BattleActDiscoveryCandidate[] {
  return [
    actionSpellCastCandidate(actorId, invocation.sourceProcedureRef, [
      placementHole(actorId, invocation),
    ]),
  ];
}

/** Why the table's answer isn't a creature the spell can summon, or null. */
function placementIssue(
  { input: { state }, actorId, invocation }: ResolveInput,
  { combatantId, formOrdinal, distanceFeet }: PlacementFill["value"],
): string | null {
  const { summoning, spellCombiningKey } = invocation;
  if (!summoning.forms.some((form) => form.formOrdinal === formOrdinal))
    return "The summoned creature must be one of the spell's forms.";
  if (distanceFeet > summoning.rangeFeet)
    return `The summoned creature must appear within ${summoning.rangeFeet} feet of the caster.`;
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
  const hole = placementHole(input.actorId, input.invocation);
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
  { combatantId, formOrdinal }: PlacementFill["value"],
): BattleResolutionResult {
  const { state } = input.input;
  const { sourceProcedureRef, spellCombiningKey, summoning } = input.invocation;
  const reactionWindow = maybeOpenConfiguredSpellCastReactionWindow({
    resolution: input,
    targetIds: [],
  });
  if (reactionWindow !== null) return reactionWindow;

  const cast = spendConfiguredSpellCastResources({ resolution: input, state });
  if (cast.tag === "invalid") return cast;
  const summoner = cast.state.combatants.get(input.actorId);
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
  return resolvedResult(
    battleWithSummonedCreature({
      state: cast.state,
      summoner,
      combatantId,
      template,
      summoning: {
        sourceProcedureRef,
        formOrdinal,
        spellCombiningKey,
        departure: summoning.departure,
        mountOfSummoner: summoning.mountOfSummoner,
      },
    }),
  );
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
        forms: SpellCreatureSummoningFormsSchema,
        departure: Schema.Struct({
          atZeroHitPoints: Schema.Boolean,
          whenSummonerDies: Schema.Boolean,
          whenSummonedAgain: Schema.Boolean,
        }),
        mountOfSummoner: Schema.Boolean,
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
