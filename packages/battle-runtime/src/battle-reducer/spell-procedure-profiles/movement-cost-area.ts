// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-movement-cost-area
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MOVEMENT_COST_AREA
//
// Plant Growth's Overgrowth: an instantaneous Spell Slot casting leaves an area
// where each foot of movement costs more. The runtime owns the casting and the
// price; the table owns range, where the plants are, and what the caster
// excludes.
//
// RAW: .references/srd-5.2.1/spells.md, "Plant Growth" ("A creature moving
// through that area must spend 4 feet of movement for every 1 foot it moves.").

import { movementFeet, PositiveInteger } from "@dnd/shared/types";
import {
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellModalActivationModePath,
  type SpellMechanicsBranchPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import {
  isFixedDistancePointRange,
  type SpellMechanics,
} from "@dnd/surface/surface/types";
import { Schema } from "effect";

import type {
  BattleResolutionResult,
  BattleSpellExecutionSource,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import {
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  MovementFeet,
  PositiveIntegerSchema,
} from "../codec-building-blocks.ts";
import { fillsBelongToSpellCastHoles } from "../fill-hole-protocol.ts";
import { needsHolesResult } from "../needs-holes-result.ts";
import { invalidResult } from "../result-helpers.ts";
import { resolveSpellActiveEffectCast } from "../spell-active-effect-resolution.ts";
import { discoverActionSpellAreaCastAct } from "../spell-area-cast-discovery.ts";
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
  SpellProcedureMechanicsEvidence,
  SpellProcedureMechanicsFacts,
  SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";
import {
  failureUnless,
  type SpellMechanicsFailure,
  spellProcedureMapNonEmpty,
  spellProcedureNonEmpty,
} from "./spell-mechanics-admission.ts";

const PROCEDURE = "movementCostArea";

type MovementCostAreaInvocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: typeof PROCEDURE }
>;
type ModalMechanics = Extract<
  SpellMechanics,
  { readonly family: "modal_activation" }
>;
type Mode = ModalMechanics["mode"]["options"][number];
type MovementCostAreaFacts = Pick<
  MovementCostAreaInvocation,
  "feetPerFoot" | "rangeFeet" | "targeting"
>;

type FailedFact = "range" | "duration" | "area" | "effects" | "otherMode";
type Failure = SpellMechanicsFailure<FailedFact>;
export type MovementCostAreaAdmissionIssue = SpellProcedureAdmissionIssue<
  typeof PROCEDURE,
  FailedFact,
  SpellMechanicsBranchPath
>;

function modePath(index: number): SpellMechanicsBranchPath {
  return spellModalActivationModePath(PositiveInteger(index + 1));
}

/** A mode cast as an action whose area makes movement cost more. */
function isMovementCostMode({ castingTime, effects }: Mode): boolean {
  return (
    castingTime.kind === "action" &&
    effects.some(({ kind }) => kind === "area_movement_cost_multiplier")
  );
}

/** How many feet each foot costs, when that is all the mode does. */
function modeFeetPerFoot({ effects }: Mode): PositiveInteger | undefined {
  const [effect, ...others] = effects;
  return effect.kind === "area_movement_cost_multiplier" && others.length === 0
    ? PositiveInteger(effect.multiplier)
    : undefined;
}

/** The radius of a Sphere at a point in range, parts of which the caster may exclude. */
function modeRadiusFeet({ attachment }: Mode): number | undefined {
  return attachment.kind === "area" &&
    attachment.origin.kind === "point_within_range" &&
    attachment.shape.kind === "sphere" &&
    typeof attachment.shape.radiusFeet === "number" &&
    attachment.excludedAreas !== undefined
    ? attachment.shape.radiusFeet
    : undefined;
}

/** A mode that takes too long to cast in a battle. */
function isLongerThanBattle({ castingTime }: Mode): boolean {
  return castingTime.kind === "minutes" || castingTime.kind === "hours";
}

/** The slower modes, which no battle can cast, stay unowned. */
function modeEvidence(
  modes: readonly Mode[],
  ownedIndex: number,
): SpellProcedureMechanicsEvidence {
  const consumed = [
    spellMechanicsHeaderPath("level"),
    spellMechanicsHeaderPath("school"),
    spellMechanicsHeaderPath("range"),
    spellMechanicsHeaderPath("components"),
    spellMechanicsHeaderPath("duration"),
    spellMechanicsHeaderPath("family"),
    modePath(ownedIndex),
  ] as const;
  const unowned = spellProcedureNonEmpty(
    modes.flatMap((_mode, index) =>
      index === ownedIndex ? [] : [modePath(index)],
    ),
  );
  return unowned === undefined
    ? { consumed, unowned: [] }
    : { consumed, unowned };
}

function admissionIssue(failure: Failure): MovementCostAreaAdmissionIssue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: PROCEDURE,
    failedFact: failure.failedFact,
    mechanicsPath: failure.mechanicsPath,
    message: `Unsupported movement cost area mechanics fact: ${failure.failedFact}.`,
  };
}

function admitMovementCostAreaMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  typeof PROCEDURE,
  SpellProcedureMechanicsFacts,
  MovementCostAreaInvocation,
  MovementCostAreaAdmissionIssue
> {
  const { mechanics } = source;
  if (mechanics.family !== "modal_activation") return { tag: "notRepresented" };
  const modes = mechanics.mode.options;
  const modeIndex = modes.findIndex(isMovementCostMode);
  const mode = modes[modeIndex];
  if (mode === undefined) return { tag: "notRepresented" };
  const { range, duration } = mechanics;
  const feetPerFoot = modeFeetPerFoot(mode);
  const radiusFeet = modeRadiusFeet(mode);
  const failures = spellProcedureNonEmpty<Failure>([
    ...failureUnless(
      isFixedDistancePointRange(range),
      "range",
      spellMechanicsHeaderPath("range"),
    ),
    ...failureUnless(
      duration.kind === "instantaneous",
      "duration",
      spellDurationValuePath(),
    ),
    ...failureUnless(radiusFeet !== undefined, "area", modePath(modeIndex)),
    ...failureUnless(feetPerFoot !== undefined, "effects", modePath(modeIndex)),
    ...modes.flatMap((other, index) =>
      failureUnless(
        other === mode || isLongerThanBattle(other),
        "otherMode",
        modePath(index),
      ),
    ),
  ]);
  if (failures !== undefined) {
    return {
      tag: "unsupported",
      issues: spellProcedureMapNonEmpty(failures, admissionIssue),
    };
  }
  /* v8 ignore start -- @preserve -- Type refinement only: the failures above already reject every other range, area and effect. */
  if (
    !isFixedDistancePointRange(range) ||
    radiusFeet === undefined ||
    feetPerFoot === undefined
  ) {
    return { tag: "notRepresented" };
  }
  /* v8 ignore stop -- @preserve */
  const facts: MovementCostAreaFacts = {
    feetPerFoot,
    rangeFeet: movementFeet(range.feet),
    targeting: {
      kind: "pointOriginSphere",
      radiusFeet: movementFeet(radiusFeet),
    },
  };
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: PROCEDURE,
      facts: source.spellDefinitionRuleFacts,
      evidence: modeEvidence(modes, modeIndex),
      admit: (spell, ctx) => admitMovementCostArea(spell, ctx, facts),
    },
  };
}

function admitMovementCostArea(
  spell: BattleSpellExecutionSource,
  ctx: SpellAdmissionContext,
  facts: MovementCostAreaFacts,
): readonly MovementCostAreaInvocation[] {
  return leveledSpellInvocationOptions(spell, ctx).map((slot) => ({
    ...slot.facts,
    ...facts,
    procedure: PROCEDURE,
  }));
}

function resolveMovementCostArea(
  input: SpellProcedureProfileResolveInput<MovementCostAreaInvocation>,
): BattleResolutionResult {
  const { state, subject, fills } = input.input;
  const { invocation } = input;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    !fillsBelongToSpellCastHoles(fills, [spellAreaChoiceHoleId(invocation)])
  ) {
    return invalidResult(
      state,
      "invalidFill",
      "A movement cost area casting uses one table-supplied area fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const { areaChoice } = input.fillSet;
  if (areaChoice === undefined) {
    return needsHolesResult(state, subject, [spellAreaChoiceHole(invocation)]);
  }
  if (areaChoice.kind !== "movementCostArea") {
    return invalidResult(
      state,
      "invalidFill",
      "The spell's area is a movementCostArea with its areaId: the plants in the Sphere, without the areas the caster excludes.",
    );
  }
  const { areaId } = areaChoice;
  if (state.movementCostAreas.some((area) => area.areaId === areaId)) {
    return invalidResult(
      state,
      "invalidFill",
      "A movement cost area must have a name no other one has.",
    );
  }
  return resolveSpellActiveEffectCast({
    resolution: input,
    targetIds: [],
    castingResource: { kind: "magicAction" },
    applyEffect: (castState) => ({
      ...castState,
      movementCostAreas: [
        ...castState.movementCostAreas,
        { areaId, feetPerFoot: invocation.feetPerFoot },
      ],
    }),
  });
}

const MovementCostAreaInvocationSchema = spellProcedureExecutionSchema(
  Schema.Struct({
    access: LeveledSpellAccessSchema,
    resource: LeveledSpellInvocationResourceSchema,
    procedure: Schema.Literal(PROCEDURE),
    spellRuleFacts: SpellRuleExecutionFactsSchema,
    targeting: Schema.Struct({
      kind: Schema.Literal("pointOriginSphere"),
      radiusFeet: MovementFeet,
    }),
    feetPerFoot: PositiveIntegerSchema,
    rangeFeet: MovementFeet,
  }),
);

export const movementCostAreaProfile = {
  procedure: PROCEDURE,
  executionSchema: MovementCostAreaInvocationSchema,
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "unused",
  }),
  admitMechanics: admitMovementCostAreaMechanics,
  discoverCastAct: discoverActionSpellAreaCastAct,
  resolve: resolveMovementCostArea,
} satisfies SpellProcedureDeclaration<
  typeof PROCEDURE,
  MovementCostAreaInvocation,
  SpellProcedureMechanicsFacts,
  MovementCostAreaAdmissionIssue
>;
