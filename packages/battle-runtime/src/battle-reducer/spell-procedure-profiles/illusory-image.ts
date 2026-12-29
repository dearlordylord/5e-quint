// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-illusory-image
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.ILLUSORY_IMAGE
//
// Major Image: a Spell Slot casting puts an image that every creature perceives
// at a spot the caster sees. The runtime owns the casting, how long the image
// lasts, the caster's Magic action to move it, and which creatures see through
// it; the table owns geometry, what the image shows and what that makes
// creatures do. The later acts are in illusory-image-commands.ts and
// study-illusion.ts.
//
// RAW: .references/srd-5.2.1/spells.md, "Major Image" ("The image appears at a
// spot that you can see within range and lasts for the duration." "Using a
// Higher-Level Spell Slot. The spell lasts until dispelled, without requiring
// Concentration, if cast with a level 4+ spell slot.").
import { canonicalStructuralKey } from "@dnd/shared/structural-value";
import {
  movementFeet,
  type MovementFeet,
  PositiveInteger,
} from "@dnd/shared/types";
import {
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellOngoingAttachmentPath,
  spellOngoingAuthoredConditionalMechanicPath,
  spellOngoingInitialPhasePath,
  type SpellMechanicsBranchPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import {
  isFixedDistancePointRange,
  type SpellMechanics,
} from "@dnd/surface/surface/types";
import { Schema } from "effect";

import {
  SpellIllusoryImageFactsFields,
  SpellSlotDurationExpirationSchema,
} from "../../active-effect/codecs.ts";
import type { SpellIllusoryImageFacts } from "../../active-effect/types.ts";
import type {
  BattleExecutableSpellInvocation,
  BattleIllusoryImageChoice,
  BattleResolutionResult,
  BattleSpellExecutionSource,
  BattleState,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import type { CombatantId } from "../../identity.ts";
import { replaceTargetSpellActiveEffect } from "../active-effect-replacement.ts";
import { casterSeesPoint } from "../caster-sight.ts";
import {
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  MovementFeet as MovementFeetSchema,
} from "../codec-building-blocks.ts";
import { fillsBelongToSpellCastHoles } from "../fill-hole-protocol.ts";
import { illusoryImages } from "../illusory-image.ts";
import { needsHolesResult } from "../needs-holes-result.ts";
import { ongoingAreaSpellFacts } from "../ongoing-concentration-area-spell.ts";
import { invalidResult } from "../result-helpers.ts";
import { resolveSpellActiveEffectCast } from "../spell-active-effect-resolution.ts";
import { discoverActionSpellAreaCastAct } from "../spell-area-cast-discovery.ts";
import { spellInvocationEffectiveSpellLevel } from "../spells-effective-level.ts";
import { spellAreaChoiceHole } from "../spells-holes-fills.ts";
import { spellAreaChoiceHoleId } from "../spells-targeting.ts";
import {
  lingeringAreaConsumedPaths,
  lingeringAreaOperationFailures,
  type LingeringAreaOperationRole,
} from "./_lingering-area-admission.ts";
import {
  everySlotTierDurationIsSupported,
  spellSlotDurationExpiration,
} from "./_slot-tiered-duration.ts";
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
  spellDurationChildCoordinates,
  spellDurationChildPath,
  type SpellOngoingMechanics,
  spellOngoingOperationOccurrences,
  spellProcedureMapNonEmpty,
  spellProcedureNonEmpty,
} from "./spell-mechanics-admission.ts";

type IllusoryImageInvocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: "illusoryImage" }
>;
type Operation = SpellOngoingMechanics["operations"][number];
type IllusoryImageFacts = SpellIllusoryImageFacts &
  Pick<IllusoryImageInvocation, "targeting">;

export const ILLUSORY_IMAGE_FAILED_FACTS = [
  "castingTime",
  "range",
  "duration",
  "area",
  "initialPhase",
  "authoredConditionalMechanics",
  "image",
  "move",
  "disbeliefCheck",
  "physicalInteraction",
  "operationCount",
] as const;
type FailedFact = (typeof ILLUSORY_IMAGE_FAILED_FACTS)[number];
type Failure = SpellMechanicsFailure<FailedFact>;
export type IllusoryImageAdmissionIssue = SpellProcedureAdmissionIssue<
  "illusoryImage",
  FailedFact,
  SpellMechanicsBranchPath
>;

function sameStructure(left: unknown, right: unknown): boolean {
  return canonicalStructuralKey(left) === canonicalStructuralKey(right);
}

/** An illusion each creature can see through on its own, while others can't. */
function isIllusionThatCreaturesDiscern(mechanics: SpellMechanics): boolean {
  return (
    mechanics.family === "ongoing_effect" &&
    mechanics.operations.some(
      ({ effect }) =>
        effect.kind === "creature_discerns_illusion" ||
        (effect.kind === "ability_check_gate" &&
          effect.onPass.kind === "creature_discerns_illusion"),
    )
  );
}

/** The check that a Study action makes to see through the image. */
function disbeliefCheck(
  operation: Operation | undefined,
): SpellIllusoryImageFacts["disbeliefCheck"] | undefined {
  if (
    operation?.effect.kind !== "ability_check_gate" ||
    operation.effect.ability === "caster_spellcasting_ability" ||
    operation.effect.skill === undefined
  ) {
    return undefined;
  }
  const { ability, skill } = operation.effect;
  return sameStructure(operation, {
    trigger: { kind: "on_creature_studies" },
    effect: {
      kind: "ability_check_gate",
      ability,
      skill,
      dc: { kind: "caster_spell_save_dc" },
      onPass: { kind: "creature_discerns_illusion" },
    },
  })
    ? { ability, skill }
    : undefined;
}

const ILLUSORY_IMAGE_OPERATIONS = [
  {
    // The table shows the image, so its largest size and its senses are prose.
    trigger: "passive",
    failedFact: "image",
    supports: (operation) => operation?.effect.kind === "create_illusion",
  },
  {
    trigger: "on_caster_spends_action",
    failedFact: "move",
    supports: (operation) =>
      sameStructure(operation, {
        trigger: {
          kind: "on_caster_spends_action",
          cost: { kind: "standard_action", action: "magic" },
        },
        predicate: { kind: "table_witnessed_attachment_within_spell_range" },
        effect: {
          kind: "reposition_attachment",
          destination: { kind: "spot_within_spell_range", chooser: "caster" },
        },
      }),
  },
  {
    trigger: "on_creature_studies",
    failedFact: "disbeliefCheck",
    supports: (operation) => disbeliefCheck(operation) !== undefined,
  },
  {
    trigger: "on_physical_interaction",
    failedFact: "physicalInteraction",
    supports: (operation) =>
      sameStructure(operation, {
        trigger: { kind: "on_physical_interaction" },
        effect: { kind: "creature_discerns_illusion" },
      }),
  },
] as const satisfies readonly LingeringAreaOperationRole[];

/** The side of a Cube at a point the caster sees, or undefined otherwise. */
function visibleSpotCubeSideFeet(
  mechanics: SpellOngoingMechanics,
): MovementFeet | undefined {
  const area = ongoingAreaSpellFacts(mechanics)?.mechanics.attachment.value;
  return area?.origin.kind === "visible_point_within_range" &&
    area.shape.kind === "cube" &&
    typeof area.shape.sideFeet === "number"
    ? movementFeet(area.shape.sideFeet)
    : undefined;
}

function illusoryImageFailures(
  mechanics: SpellOngoingMechanics,
): readonly Failure[] {
  return [
    ...failureUnless(
      mechanics.castingTime.kind === "action",
      "castingTime",
      spellMechanicsHeaderPath("castingTime"),
    ),
    ...failureUnless(
      isFixedDistancePointRange(mechanics.range),
      "range",
      spellMechanicsHeaderPath("range"),
    ),
    ...failureUnless(
      everySlotTierDurationIsSupported(mechanics.duration),
      "duration",
      spellDurationValuePath(),
    ),
    ...failureUnless(
      visibleSpotCubeSideFeet(mechanics) !== undefined,
      "area",
      spellOngoingAttachmentPath(),
    ),
    ...failureUnless(
      mechanics.initialPhase === undefined,
      "initialPhase",
      spellOngoingInitialPhasePath(),
    ),
    ...(mechanics.authoredConditionalMechanics ?? []).map(
      (_mechanic, index): Failure => ({
        failedFact: "authoredConditionalMechanics",
        mechanicsPath: spellOngoingAuthoredConditionalMechanicPath(
          PositiveInteger(index + 1),
        ),
      }),
    ),
    ...lingeringAreaOperationFailures(
      ILLUSORY_IMAGE_OPERATIONS,
      spellOngoingOperationOccurrences(mechanics),
    ),
  ];
}

function admissionIssue(failure: Failure): IllusoryImageAdmissionIssue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: "illusoryImage",
    failedFact: failure.failedFact,
    mechanicsPath: failure.mechanicsPath,
    message: `Unsupported illusory image mechanics fact: ${failure.failedFact}.`,
  };
}

function admitIllusoryImageMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  "illusoryImage",
  SpellProcedureMechanicsFacts,
  IllusoryImageInvocation,
  IllusoryImageAdmissionIssue
> {
  const { mechanics } = source;
  if (
    mechanics.family !== "ongoing_effect" ||
    !isIllusionThatCreaturesDiscern(mechanics)
  ) {
    return { tag: "notRepresented" };
  }
  const failures = spellProcedureNonEmpty(illusoryImageFailures(mechanics));
  if (failures !== undefined) {
    return {
      tag: "unsupported",
      issues: spellProcedureMapNonEmpty(failures, admissionIssue),
    };
  }
  const { duration, operations, range } = mechanics;
  const sideFeet = visibleSpotCubeSideFeet(mechanics);
  const check = operations.map(disbeliefCheck).find((found) => found);
  /* v8 ignore start -- @preserve -- Type refinement only: the failures above already reject every other range, area and check. */
  if (
    !isFixedDistancePointRange(range) ||
    sideFeet === undefined ||
    check === undefined
  ) {
    return { tag: "notRepresented" };
  }
  /* v8 ignore stop -- @preserve */
  const facts: IllusoryImageFacts = {
    disbeliefCheck: check,
    rangeFeet: movementFeet(range.feet),
    targeting: { kind: "visibleSpotCube", sideFeet },
  };
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: "illusoryImage",
      facts: source.spellDefinitionRuleFacts,
      evidence: {
        consumed: [
          ...lingeringAreaConsumedPaths(
            mechanics,
            spellOngoingOperationOccurrences(mechanics),
          ),
          ...spellDurationChildCoordinates(duration).map(
            spellDurationChildPath,
          ),
        ],
        unowned: [],
      },
      admit: (spell, ctx) => admitIllusoryImage(spell, ctx, facts),
    },
  };
}

function admitIllusoryImage(
  spell: BattleSpellExecutionSource,
  ctx: SpellAdmissionContext,
  facts: IllusoryImageFacts,
): readonly IllusoryImageInvocation[] {
  return leveledSpellInvocationOptions(spell, ctx).flatMap(
    ({ facts: casting }): readonly IllusoryImageInvocation[] => {
      const expiresAt = spellSlotDurationExpiration(
        casting.spell.spellDefinitionRuleFacts.duration,
        ctx.actor.combatantId,
      );
      /* v8 ignore next -- @preserve -- Admission refuses a record with a slot duration this can't read. */
      if (expiresAt === undefined) return [];
      return [{ ...casting, ...facts, expiresAt, procedure: "illusoryImage" }];
    },
  );
}

function resolveIllusoryImage(
  input: SpellProcedureProfileResolveInput<IllusoryImageInvocation>,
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
      "An image casting uses one table-supplied area fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const { areaChoice } = input.fillSet;
  if (areaChoice === undefined) {
    return needsHolesResult(state, subject, [
      spellAreaChoiceHole(input.invocation),
    ]);
  }
  if (areaChoice.kind !== "illusoryImage") {
    return invalidResult(
      state,
      "invalidFill",
      "The spell's area is an illusoryImage: its areaId, and the casterSightFacts of the spot it appears at.",
    );
  }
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
      "The caster must see the spot the image appears at.",
    );
  }
  const invalidReason = imageSpotInvalidReason(
    state,
    areaChoice,
    input.invocation,
  );
  if (invalidReason !== undefined) {
    return invalidResult(state, "invalidFill", invalidReason);
  }
  return resolveSpellActiveEffectCast({
    resolution: input,
    targetIds: [],
    castingResource: { kind: "magicAction" },
    applyEffect: (castState) =>
      stateAfterImageAppears(
        castState,
        input.actorId,
        areaChoice,
        input.invocation,
      ),
  });
}

// RAW: .references/srd-5.2.1/spells.md, "Major Image" ("Range: 120 feet") and
// "A Clear Path to the Target".
function imageSpotInvalidReason(
  state: BattleState,
  { areaId, casterSightFacts }: BattleIllusoryImageChoice,
  { rangeFeet }: Pick<IllusoryImageInvocation, "rangeFeet">,
): string | undefined {
  if (casterSightFacts.distanceFeet > rangeFeet) {
    return `The spot the image appears at must be within ${rangeFeet} feet of the caster.`;
  }
  if (casterSightFacts.cover === "total") {
    return "The spot the image appears at can't be behind Total Cover.";
  }
  return illusoryImages(state).some((image) => image.areaId === areaId)
    ? "An image must have a name no other one has."
    : undefined;
}

// Images that last without Concentration coexist: each is its own illusion, so
// none replaces another.
function stateAfterImageAppears(
  state: BattleState,
  actorId: CombatantId,
  { areaId }: BattleIllusoryImageChoice,
  invocation: BattleExecutableSpellInvocation<IllusoryImageInvocation>,
): BattleState {
  return replaceTargetSpellActiveEffect(state, actorId, () => false, {
    kind: "illusoryImage",
    sourceProcedureRef: invocation.sourceProcedureRef,
    sourceCombatantId: actorId,
    sourceSpellLevel: spellInvocationEffectiveSpellLevel(invocation),
    areaId,
    disbeliefCheck: invocation.disbeliefCheck,
    rangeFeet: invocation.rangeFeet,
    discernedByIds: [],
    expiresAt: invocation.expiresAt,
  });
}

const IllusoryImageInvocationSchema = spellProcedureExecutionSchema(
  Schema.Struct({
    access: LeveledSpellAccessSchema,
    resource: LeveledSpellInvocationResourceSchema,
    procedure: Schema.Literal("illusoryImage"),
    spellRuleFacts: SpellRuleExecutionFactsSchema,
    targeting: Schema.Struct({
      kind: Schema.Literal("visibleSpotCube"),
      sideFeet: MovementFeetSchema,
    }),
    ...SpellIllusoryImageFactsFields,
    expiresAt: SpellSlotDurationExpirationSchema,
  }),
);

export const illusoryImageProfile = {
  procedure: "illusoryImage",
  executionSchema: IllusoryImageInvocationSchema,
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "required",
  }),
  admitMechanics: admitIllusoryImageMechanics,
  discoverCastAct: discoverActionSpellAreaCastAct,
  resolve: resolveIllusoryImage,
} satisfies SpellProcedureDeclaration<
  "illusoryImage",
  IllusoryImageInvocation,
  SpellProcedureMechanicsFacts,
  IllusoryImageAdmissionIssue
>;
