// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-creature-type-warded-area
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_TYPE_WARDED_AREA
//
// Magic Circle: a Spell Slot casting makes a Cylinder that hampers each
// creature of the types its caster chooses. The runtime owns the casting, the
// ward's duration, and what the ward does to attack rolls, the Charmed and
// Frightened conditions, possession and magical crossing; the table owns
// geometry, range and the crossing by nonmagical means that the ward prevents.
//
// RAW: .references/srd-5.2.1/spells.md, "Magic Circle" ("You create a
// 10-foot-radius, 20-foot-tall Cylinder of magical energy centered on a point
// on the ground that you can see within range. ... Choose one or more of the
// following types of creatures: Celestials, Elementals, Fey, Fiends, or
// Undead. ... Using a Higher-Level Spell Slot. The duration increases by 1 hour
// for each spell slot level above 3.").
import { elapsedTimeTicksFromTimeSpanDuration } from "@dnd/shared-algebras/elapsed-time-algebra";
import { ElapsedTimeTicksSchema } from "@dnd/shared/elapsed-time";
import { movementFeet } from "@dnd/shared/types";
import {
  AbilitySchema,
  CreatureTypeSchema,
  DcSourceSchema,
} from "@dnd/surface/surface/schema";
import {
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellWardedCylinderPath,
  type SpellMechanicsBranchPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import {
  isFixedDistancePointRange,
  type SpellMechanics,
} from "@dnd/surface/surface/types";
import { Result, Schema } from "effect";

import type {
  BattleCreatureTypeWardedAreaChoice,
  BattleExecutableSpellInvocation,
  BattleResolutionResult,
  BattleSpellExecutionSource,
  BattleState,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import type { CombatantId } from "../../identity.ts";
import { optionalProperty } from "../../optional-property.ts";
import { timeSpanAtSlotLevel } from "../../procedure-execution/spell-rule-facts.ts";
import { replaceTargetSpellActiveEffect } from "../active-effect-replacement.ts";
import { casterSeesPoint } from "../caster-sight.ts";
import {
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  MovementFeet,
} from "../codec-building-blocks.ts";
import { creatureTypeWardedAreas } from "../creature-type-warded-area.ts";
import { wardedAreaInsideIdsIssue } from "../creature-type-warded-area-commands.ts";
import { fillsBelongToSpellCastHoles } from "../fill-hole-protocol.ts";
import { needsHolesResult } from "../needs-holes-result.ts";
import { invalidResult } from "../result-helpers.ts";
import { resolveSpellActiveEffectCast } from "../spell-active-effect-resolution.ts";
import { discoverActionSpellAreaCastAct } from "../spell-area-cast-discovery.ts";
import { spellInvocationEffectiveSpellLevel } from "../spells-effective-level.ts";
import { spellAreaChoiceHole } from "../spells-holes-fills.ts";
import { spellAreaChoiceHoleId } from "../spells-targeting.ts";
import type {
  SpellAdmissionContext,
  SpellProcedureDeclaration,
  SpellProcedureProfileResolveInput,
} from "./profile.ts";
import {
  leveledSpellInvocationOptions,
  SpellRuleExecutionFactsSchema,
  spellProcedureExecutionSchema,
} from "./profile.ts";
import type {
  SpellMechanicsAdmissionSource,
  SpellProcedureAdmissionIssue,
  SpellProcedureMechanicsFacts,
  SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";
import {
  failureUnless,
  type SpellMechanicsFailure,
  spellConsumedMaterialEvidencePaths,
  spellDurationChildCoordinates,
  spellDurationChildPath,
  spellProcedureMapNonEmpty,
  spellProcedureNonEmpty,
} from "./spell-mechanics-admission.ts";

type CreatureTypeWardedAreaInvocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: "creatureTypeWardedArea" }
>;
type WardMechanics = Extract<
  SpellMechanics,
  { readonly family: "magic_circle_ward" }
>;
type WardFacts = {
  readonly duration: Extract<
    SpellMechanics["duration"],
    { readonly kind: "timed" }
  >["value"];
  readonly targeting: CreatureTypeWardedAreaInvocation["targeting"];
  readonly rangeFeet: CreatureTypeWardedAreaInvocation["rangeFeet"];
  readonly magicalCrossingSave: CreatureTypeWardedAreaInvocation["magicalCrossingSave"];
};

export const CREATURE_TYPE_WARDED_AREA_FAILED_FACTS = [
  "level",
  "castingTime",
  "range",
  "durationValue",
  "durationEnding",
  "crossingSaveDc",
] as const;
type FailedFact = (typeof CREATURE_TYPE_WARDED_AREA_FAILED_FACTS)[number];
type Failure = SpellMechanicsFailure<FailedFact>;
export type CreatureTypeWardedAreaAdmissionIssue = SpellProcedureAdmissionIssue<
  "creatureTypeWardedArea",
  FailedFact,
  SpellMechanicsBranchPath
>;

const LEVEL = 3;

/** Whether every casting's duration is one the battle can count in turns. */
function isCountedDuration(duration: SpellMechanics["duration"]): boolean {
  return (
    duration.kind === "timed" &&
    Result.isSuccess(elapsedTimeTicksFromTimeSpanDuration(duration.value))
  );
}

function wardFailures(mechanics: WardMechanics): readonly Failure[] {
  const { defaultDirection, reversedDirection } = mechanics.direction;
  return [
    ...failureUnless(
      mechanics.level === LEVEL,
      "level",
      spellMechanicsHeaderPath("level"),
    ),
    ...failureUnless(
      mechanics.castingTime.kind === "minutes",
      "castingTime",
      spellMechanicsHeaderPath("castingTime"),
    ),
    ...failureUnless(
      isFixedDistancePointRange(mechanics.range),
      "range",
      spellMechanicsHeaderPath("range"),
    ),
    ...failureUnless(
      isCountedDuration(mechanics.duration),
      "durationValue",
      spellDurationValuePath(),
    ),
    ...spellDurationChildCoordinates(mechanics.duration)
      .filter(({ branch }) => branch !== "extension")
      .map(
        (child): Failure => ({
          failedFact: "durationEnding",
          mechanicsPath: spellDurationChildPath(child),
        }),
      ),
    ...(
      [
        ["defaultDirection", defaultDirection],
        ["reversedDirection", reversedDirection],
      ] as const
    ).flatMap(([branch, { affectedCreatureCrossing }]) =>
      failureUnless(
        affectedCreatureCrossing.magicalMeans.dc.kind ===
          "caster_spell_save_dc",
        "crossingSaveDc",
        spellWardedCylinderPath(branch),
      ),
    ),
  ];
}

function admissionIssue(
  failure: Failure,
): CreatureTypeWardedAreaAdmissionIssue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: "creatureTypeWardedArea",
    failedFact: failure.failedFact,
    mechanicsPath: failure.mechanicsPath,
    message: `Unsupported creature-type warded area mechanics fact: ${failure.failedFact}.`,
  };
}

function admitCreatureTypeWardedAreaMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  "creatureTypeWardedArea",
  SpellProcedureMechanicsFacts,
  CreatureTypeWardedAreaInvocation,
  CreatureTypeWardedAreaAdmissionIssue
> {
  const { mechanics } = source;
  if (mechanics.family !== "magic_circle_ward") {
    return { tag: "notRepresented" };
  }
  const failures = spellProcedureNonEmpty(wardFailures(mechanics));
  if (failures !== undefined) {
    return {
      tag: "unsupported",
      issues: spellProcedureMapNonEmpty(failures, admissionIssue),
    };
  }
  const { duration, range } = mechanics;
  /* v8 ignore start -- @preserve -- Type refinement only: the failures above already reject every other duration and range. */
  if (duration.kind !== "timed" || !isFixedDistancePointRange(range)) {
    return { tag: "notRepresented" };
  }
  /* v8 ignore stop -- @preserve */
  const { shape } = mechanics.occurrence.area;
  const { ability, dc } =
    mechanics.direction.defaultDirection.affectedCreatureCrossing.magicalMeans;
  const facts: WardFacts = {
    duration: duration.value,
    rangeFeet: movementFeet(range.feet),
    targeting: {
      kind: "creatureTypeWardedCylinder",
      radiusFeet: movementFeet(shape.radiusFeet),
      heightFeet: movementFeet(shape.heightFeet),
      creatureTypeChoices: mechanics.affectedCreatureTypes.options,
    },
    magicalCrossingSave: { ability, dc },
  };
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: "creatureTypeWardedArea",
      facts: source.spellDefinitionRuleFacts,
      evidence: {
        consumed: [
          spellMechanicsHeaderPath("level"),
          spellMechanicsHeaderPath("school"),
          spellMechanicsHeaderPath("range"),
          spellMechanicsHeaderPath("components"),
          spellMechanicsHeaderPath("duration"),
          spellMechanicsHeaderPath("castingTime"),
          spellMechanicsHeaderPath("family"),
          spellDurationValuePath(),
          ...spellDurationChildCoordinates(duration).map(
            spellDurationChildPath,
          ),
          spellWardedCylinderPath("occurrence"),
          spellWardedCylinderPath("creatureTypeChoice"),
          spellWardedCylinderPath("defaultDirection"),
          spellWardedCylinderPath("reversedDirection"),
          ...spellConsumedMaterialEvidencePaths(mechanics.components),
        ],
        unowned: [],
      },
      admit: (spell, ctx) => admitCreatureTypeWardedArea(spell, ctx, facts),
    },
  };
}

function admitCreatureTypeWardedArea(
  spell: BattleSpellExecutionSource,
  ctx: SpellAdmissionContext,
  { duration, ...facts }: WardFacts,
): readonly CreatureTypeWardedAreaInvocation[] {
  return leveledSpellInvocationOptions(spell, ctx).flatMap(
    (slot): readonly CreatureTypeWardedAreaInvocation[] => {
      const durationTicks = elapsedTimeTicksFromTimeSpanDuration(
        timeSpanAtSlotLevel(duration, slot.spellLevel),
      );
      return Number(slot.spellLevel) < LEVEL || Result.isFailure(durationTicks)
        ? []
        : [
            {
              ...slot.facts,
              ...facts,
              procedure: "creatureTypeWardedArea",
              durationTicks: durationTicks.success,
            },
          ];
    },
  );
}

function resolveCreatureTypeWardedArea(
  input: SpellProcedureProfileResolveInput<CreatureTypeWardedAreaInvocation>,
): BattleResolutionResult {
  const { state, subject, fills, battleObserverSenses } = input.input;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    !fillsBelongToSpellCastHoles(fills, [
      spellAreaChoiceHoleId(input.invocation),
    ])
  ) {
    return invalidResult(
      state,
      "invalidFill",
      "A warded area casting uses one table-supplied warded area fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const { areaChoice } = input.fillSet;
  if (areaChoice === undefined) {
    return needsHolesResult(state, subject, [
      spellAreaChoiceHole(input.invocation),
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (areaChoice.kind !== "creatureTypeWardedArea") {
    return invalidResult(
      state,
      "invalidFill",
      "A warded area casting names its area, creature types and direction.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (
    !casterSeesPoint({
      state,
      casterId: input.actorId,
      battleObserverSenses,
      sightFacts: areaChoice.casterSightFacts,
    })
  ) {
    return invalidResult(
      state,
      "invalidFill",
      "The caster must see the point the warded area is centered on.",
    );
  }
  const invalidReason =
    wardPointInvalidReason(areaChoice, input.invocation) ??
    wardedAreaChoiceInvalidReason(state, areaChoice, input.invocation);
  if (invalidReason !== undefined) {
    return invalidResult(state, "invalidFill", invalidReason);
  }
  return resolveSpellActiveEffectCast({
    resolution: input,
    targetIds: [],
    castingResource: { kind: "magicAction" },
    applyEffect: (castState) =>
      stateAfterWardAppears(
        castState,
        input.actorId,
        areaChoice,
        input.invocation,
      ),
    ...optionalProperty("metamagicApplications", input.metamagicApplications),
  });
}

// RAW: .references/srd-5.2.1/spells.md, "Magic Circle" ("Range: 10 feet") and
// "A Clear Path to the Target".
function wardPointInvalidReason(
  { casterSightFacts }: BattleCreatureTypeWardedAreaChoice,
  { rangeFeet }: Pick<CreatureTypeWardedAreaInvocation, "rangeFeet">,
): string | undefined {
  if (casterSightFacts.distanceFeet > rangeFeet) {
    return `The point the warded area is centered on must be within ${rangeFeet} feet of the caster.`;
  }
  return casterSightFacts.cover === "total"
    ? "The point the warded area is centered on can't be behind Total Cover."
    : undefined;
}

function wardedAreaChoiceInvalidReason(
  state: BattleState,
  { areaId, creatureTypes, insideIds }: BattleCreatureTypeWardedAreaChoice,
  { targeting }: Pick<CreatureTypeWardedAreaInvocation, "targeting">,
): string | undefined {
  if (areaId.length === 0) return "A warded area must have a name.";
  if (creatureTypeWardedAreas(state).some((ward) => ward.areaId === areaId)) {
    return "A warded area must have a name no other one has.";
  }
  if (new Set(creatureTypes).size !== creatureTypes.length) {
    return "A warded area must name each creature type once.";
  }
  if (
    !creatureTypes.every((creatureType) =>
      targeting.creatureTypeChoices.includes(creatureType),
    )
  ) {
    return "A warded area must name creature types the spell offers.";
  }
  return wardedAreaInsideIdsIssue(state, insideIds)?.message;
}

// Castings coexist: each ward is its own area, so none replaces another.
function stateAfterWardAppears(
  state: BattleState,
  actorId: CombatantId,
  areaChoice: BattleCreatureTypeWardedAreaChoice,
  invocation: BattleExecutableSpellInvocation<CreatureTypeWardedAreaInvocation>,
): BattleState {
  return replaceTargetSpellActiveEffect(state, actorId, () => false, {
    kind: "creatureTypeWardedArea",
    sourceProcedureRef: invocation.sourceProcedureRef,
    sourceCombatantId: actorId,
    sourceSpellLevel: spellInvocationEffectiveSpellLevel(invocation),
    areaId: areaChoice.areaId,
    creatureTypes: areaChoice.creatureTypes,
    direction: areaChoice.direction,
    insideIds: areaChoice.insideIds,
    expiresAt: { kind: "duration", durationTicks: invocation.durationTicks },
  });
}

const CreatureTypeWardedAreaInvocationSchema = spellProcedureExecutionSchema(
  Schema.Struct({
    access: LeveledSpellAccessSchema,
    resource: LeveledSpellInvocationResourceSchema,
    procedure: Schema.Literal("creatureTypeWardedArea"),
    spellRuleFacts: SpellRuleExecutionFactsSchema,
    targeting: Schema.Struct({
      kind: Schema.Literal("creatureTypeWardedCylinder"),
      radiusFeet: MovementFeet,
      heightFeet: MovementFeet,
      creatureTypeChoices: Schema.NonEmptyArray(CreatureTypeSchema),
    }),
    durationTicks: ElapsedTimeTicksSchema,
    rangeFeet: MovementFeet,
    magicalCrossingSave: Schema.Struct({
      ability: AbilitySchema,
      dc: DcSourceSchema,
    }),
  }),
);

export const creatureTypeWardedAreaProfile = {
  procedure: "creatureTypeWardedArea",
  executionSchema: CreatureTypeWardedAreaInvocationSchema,
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "required",
  }),
  admitMechanics: admitCreatureTypeWardedAreaMechanics,
  discoverCastAct: discoverActionSpellAreaCastAct,
  resolve: resolveCreatureTypeWardedArea,
} satisfies SpellProcedureDeclaration<
  "creatureTypeWardedArea",
  CreatureTypeWardedAreaInvocation,
  SpellProcedureMechanicsFacts,
  CreatureTypeWardedAreaAdmissionIssue
>;
