// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.UNHINDERED_MOVEMENT
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-unhindered-movement
//
// SRD 5.2.1, spells.md, "Freedom of Movement": "You touch a willing creature.
// For the duration, the target's movement is unaffected by Difficult Terrain,
// and spells and other magical effects can neither reduce the target's Speed
// nor cause the target to have the Paralyzed or Restrained conditions. The
// target also has a Swim Speed equal to its Speed. In addition, the target can
// spend 5 feet of movement to automatically escape from nonmagical
// restraints". ASSUMPTIONS A127 says what counts as magical.
//
// This profile owns the cast. The readers of `unhinderedMovement` own what it
// does: the condition ledger, the Speed collector, the movement path prices
// and the escape in `grapple-movement-escape.ts`.

import { optionalProperty } from "../../optional-property.ts";
import {
  movementFeet,
  PositiveInteger,
  type MovementFeet as MovementFeetType,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import {
  spellActivationAttachmentPath,
  spellActivationEffectPath,
  spellActivationPhasePath,
  spellDurationValuePath,
  spellMechanicsHeaderPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { EffectAtom, SpellMechanics } from "@dnd/surface/surface/types";
import { Schema } from "effect";

import { DurationBattleActiveEffectExpirationSchema } from "../../active-effect/codecs.ts";
import { BattleEffectOccurrenceTemplateSchemaFields } from "../../active-effect/template-codec.ts";
import type {
  BattleState,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import { CombatantId } from "../../identity.ts";
import {
  activeEffectSourceRefsMatch,
  replaceAllocatedTargetSpellActiveEffects,
} from "../active-effect-replacement.ts";
import { ATTACK_TARGET_HOLE_ID } from "../battle-runtime-protocol.ts";
import {
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  MovementFeet,
} from "../codec-building-blocks.ts";
import { fillsBelongToSpellCastHoles } from "../fill-hole-protocol.ts";
import { spellSelectionResolution } from "../needs-holes-result.ts";
import { invalidResult } from "../result-helpers.ts";
import { resolveSpellActiveEffectCast } from "../spell-active-effect-resolution.ts";
import { actionSpellCastCandidatesForTargetHole } from "../spell-cast-candidate.ts";
import { targetListSpellUsesTargetListHole } from "../spells-discovery.ts";
import { spellTargetListSelection } from "../spells-resolve-target-selection.ts";
import {
  spellTargetHole,
  spellTargetListHole,
  spellTargetListHoleId,
} from "../spells-targeting.ts";
import {
  saveGatedConditionTargetingFromFacts,
  saveGateTargetCountFactsFromSelection,
  type SaveGateTargetCountFacts,
} from "./_save-gate-helpers.ts";
import {
  leveledSpellInvocationOptions,
  spellAdmissionActionCost,
  spellProcedureExecutionSchema,
  SpellRuleExecutionFactsSchema,
  type AdmittedSpellFacts,
  type SpellProcedureDeclaration,
  type SpellProcedureProfileResolveInput,
} from "./profile.ts";
import {
  admitSpellTargetAttachment,
  isSpellCanonicalDurationValue,
  spellConsumedMaterialEvidencePaths,
  spellDurationChildCoordinates,
  spellDurationChildPath,
  spellDurationTicksFromCanonicalValue,
  spellProcedureNonEmpty,
  spellTouchRangeFeet,
  type SpellMechanicsAdmissionSource,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";

const PROCEDURE = "unhinderedMovement";
type Invocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: typeof PROCEDURE }
>;
type Issue = SpellProcedureAdmissionIssue<typeof PROCEDURE>;
type ActivationMechanics = Extract<
  SpellMechanics,
  { readonly family: "activation" }
>;
type DirectPhase = Extract<
  ActivationMechanics["phases"][number],
  { readonly kind: "direct" }
>;

const FIRST = PositiveInteger(1);

function issue(
  failedFact: string,
  mechanicsPath: Issue["mechanicsPath"],
): Issue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: PROCEDURE,
    failedFact,
    mechanicsPath,
    message: `Unsupported unhindered movement mechanics fact: ${failedFact}.`,
  };
}

/** The phase and effects of a spell that frees its targets' movement. */
function freeingPhase(
  phase: ActivationMechanics["phases"][number] | undefined,
):
  | {
      readonly phase: DirectPhase;
      readonly effects: ReadonlyNonEmptyArray<EffectAtom>;
    }
  | undefined {
  if (phase?.kind !== "direct") return undefined;
  const effect = phase.effects?.[0];
  return effect?.kind === "composite" &&
    effect.effects.some(({ kind }) => kind === "ignore_difficult_terrain")
    ? { phase, effects: effect.effects }
    : undefined;
}

function blocksMagicalCondition(
  condition: "paralyzed" | "restrained",
): (effect: EffectAtom) => boolean {
  return (effect) =>
    effect.kind === "block_magical_condition" && effect.condition === condition;
}

// What the active effect does whatever the record's numbers are.
const REQUIRED_EFFECTS: readonly ((effect: EffectAtom) => boolean)[] = [
  ({ kind }) => kind === "ignore_difficult_terrain",
  ({ kind }) => kind === "block_magical_speed_reduction",
  blocksMagicalCondition("paralyzed"),
  blocksMagicalCondition("restrained"),
  (effect) =>
    effect.kind === "grant_speed" &&
    effect.speedKind === "swim" &&
    typeof effect.feet === "object" &&
    effect.hover !== true,
];

/** The feet of movement an escape costs, if the effects are all the profile's. */
function restraintEscapeCostFeet(
  effects: readonly EffectAtom[],
): MovementFeetType | undefined {
  const escape = effects.find(
    (effect) => effect.kind === "escape_nonmagical_restraints",
  );
  return escape !== undefined &&
    effects.length === REQUIRED_EFFECTS.length + 1 &&
    REQUIRED_EFFECTS.every((required) => effects.some(required))
    ? movementFeet(escape.movementCostFeet)
    : undefined;
}

function willingTargetCount(
  attachment: DirectPhase["attachment"],
  level: number,
): SaveGateTargetCountFacts | undefined {
  const result = admitSpellTargetAttachment(attachment, [
    "mode",
    "count",
    "targetKinds",
    "disposition",
  ]);
  if (result.tag !== "admitted") return undefined;
  const { selection } = result.attachment.value;
  return "disposition" in selection &&
    selection.disposition === "willing" &&
    selection.targetKinds?.length === 1 &&
    selection.targetKinds[0] === "creature"
    ? (saveGateTargetCountFactsFromSelection(selection, level) ?? undefined)
    : undefined;
}

function timedDurationTicks(duration: ActivationMechanics["duration"]) {
  return duration.kind === "timed" &&
    isSpellCanonicalDurationValue(duration.value)
    ? spellDurationTicksFromCanonicalValue(duration.value)
    : undefined;
}

function headerIssues(mechanics: ActivationMechanics): readonly Issue[] {
  return [
    ...(mechanics.castingTime.kind === "action"
      ? []
      : [issue("castingTime", spellMechanicsHeaderPath("castingTime"))]),
    ...(mechanics.range.kind === "touch"
      ? []
      : [issue("range", spellMechanicsHeaderPath("range"))]),
    ...spellDurationChildCoordinates(mechanics.duration).map((child) =>
      issue("durationModifier", spellDurationChildPath(child)),
    ),
  ];
}

function extraPhaseAndEffectIssues(
  mechanics: ActivationMechanics,
  phase: DirectPhase,
): readonly Issue[] {
  return [
    ...mechanics.phases
      .slice(1)
      .map((_phase, index) =>
        issue("phase", spellActivationPhasePath(PositiveInteger(index + 2))),
      ),
    ...(phase.effects ?? [])
      .slice(1)
      .map((_effect, index) =>
        issue(
          "effect",
          spellActivationEffectPath(FIRST, PositiveInteger(index + 2)),
        ),
      ),
    ...(phase.mode === undefined
      ? []
      : [issue("phaseMode", spellActivationPhasePath(FIRST))]),
  ];
}

type Facts = SpellMechanicsAdmissionSource["spellDefinitionRuleFacts"] & {
  readonly durationTicks: ReturnType<
    typeof spellDurationTicksFromCanonicalValue
  >;
  readonly restraintEscapeCostFeet: MovementFeetType;
  readonly targetCount: SaveGateTargetCountFacts;
};

function admitMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  typeof PROCEDURE,
  Facts,
  Invocation,
  Issue
> {
  const { mechanics } = source;
  if (mechanics.family !== "activation") return { tag: "notRepresented" };
  const freeing = freeingPhase(mechanics.phases[0]);
  if (freeing === undefined) return { tag: "notRepresented" };
  const { phase, effects } = freeing;

  const validationIssues = [
    ...headerIssues(mechanics),
    ...extraPhaseAndEffectIssues(mechanics, phase),
  ];
  const durationTicks = timedDurationTicks(mechanics.duration);
  if (durationTicks === undefined) {
    return {
      tag: "unsupported",
      issues: [
        issue("duration", spellDurationValuePath()),
        ...validationIssues,
      ],
    };
  }
  const targetCount = willingTargetCount(phase.attachment, mechanics.level);
  if (targetCount === undefined) {
    return {
      tag: "unsupported",
      issues: [
        issue("attachment", spellActivationAttachmentPath(FIRST)),
        ...validationIssues,
      ],
    };
  }
  const escapeCostFeet = restraintEscapeCostFeet(effects);
  if (escapeCostFeet === undefined) {
    return {
      tag: "unsupported",
      issues: [
        issue("effects", spellActivationEffectPath(FIRST, FIRST)),
        ...validationIssues,
      ],
    };
  }
  const unsupported = spellProcedureNonEmpty(validationIssues);
  if (unsupported !== undefined)
    return { tag: "unsupported", issues: unsupported };

  const facts = {
    ...source.spellDefinitionRuleFacts,
    durationTicks,
    restraintEscapeCostFeet: escapeCostFeet,
    targetCount,
  };
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: PROCEDURE,
      facts,
      evidence: {
        consumed: [
          spellMechanicsHeaderPath("family"),
          spellMechanicsHeaderPath("level"),
          spellMechanicsHeaderPath("school"),
          spellMechanicsHeaderPath("castingTime"),
          spellMechanicsHeaderPath("range"),
          spellMechanicsHeaderPath("components"),
          spellMechanicsHeaderPath("duration"),
          spellDurationValuePath(),
          spellActivationPhasePath(FIRST),
          spellActivationAttachmentPath(FIRST),
          spellActivationEffectPath(FIRST, FIRST),
          ...spellConsumedMaterialEvidencePaths(mechanics.components),
        ],
        unowned: [],
      },
      admit: (spell, ctx) => {
        const effectSource = {
          sourceCombatantId: ctx.actor.combatantId,
          expiresAt: {
            kind: "duration" as const,
            durationTicks: facts.durationTicks,
          },
        };
        return leveledSpellInvocationOptions(spell, ctx).flatMap(
          (slot): readonly Invocation[] =>
            Number(slot.spellLevel) < facts.level
              ? []
              : [
                  {
                    ...slot.facts,
                    procedure: PROCEDURE,
                    actionCost: spellAdmissionActionCost(ctx, "magicAction"),
                    targeting: {
                      ...saveGatedConditionTargetingFromFacts(
                        { kind: "targetList", count: facts.targetCount },
                        slot.spellLevel,
                      ),
                      requiredTargetDisposition: "willing",
                    },
                    rangeFeet: spellTouchRangeFeet(),
                    activeEffects: {
                      unhinderedMovement: {
                        ...effectSource,
                        kind: "unhinderedMovement",
                        restraintEscapeCostFeet: facts.restraintEscapeCostFeet,
                      },
                      swimSpeed: {
                        ...effectSource,
                        kind: "specialSpeedGrant",
                        speedKind: "swim",
                        speed: { kind: "equalToSpeed" },
                        hover: false,
                      },
                    },
                  },
                ],
        );
      },
    },
  };
}

function resolve(input: SpellProcedureProfileResolveInput<Invocation>) {
  const { state, subject, fills } = input.input;
  const { actorId, invocation, fillSet } = input;
  if (
    !fillsBelongToSpellCastHoles(fills, [
      ATTACK_TARGET_HOLE_ID,
      spellTargetListHoleId(invocation),
    ])
  )
    return invalidResult(
      state,
      "invalidFill",
      "Unhindered movement spells use target fills only.",
    );
  const selection = spellSelectionResolution(
    state,
    subject,
    spellTargetListSelection({
      state,
      actorId,
      invocation,
      fillSet,
      singleTargetListMessage:
        "Single-target unhindered movement spells require one target choice.",
      invalidSingleTargetMessage:
        "An unhindered movement spell's target must be a creature within reach of a touch.",
      multiTargetChoiceMessage:
        "Multi-target unhindered movement spells require a target list.",
    }),
  );
  if (selection.tag === "resolution") return selection.result;

  const { targetIds } = selection.selection;
  return resolveSpellActiveEffectCast({
    resolution: input,
    targetIds,
    castingResource: { kind: "magicAction" },
    ...optionalProperty("metamagicApplications", input.metamagicApplications),
    applyEffect: (resourced) =>
      targetIds.reduce(
        (next, targetId) => withActiveEffects(next, input, targetId),
        resourced,
      ),
  });
}

// A new casting of the spell replaces the caster's earlier one on the target.
function withActiveEffects(
  state: BattleState,
  {
    actorId,
    invocation: { sourceProcedureRef, activeEffects },
  }: Pick<
    SpellProcedureProfileResolveInput<Invocation>,
    "actorId" | "invocation"
  >,
  targetId: CombatantId,
): BattleState {
  const source = { sourceProcedureRef, sourceCombatantId: actorId };
  return replaceAllocatedTargetSpellActiveEffects(
    state,
    targetId,
    (effect) =>
      (effect.kind === "unhinderedMovement" ||
        effect.kind === "specialSpeedGrant") &&
      activeEffectSourceRefsMatch(effect, sourceProcedureRef, actorId),
    [
      { ...activeEffects.unhinderedMovement, ...source },
      { ...activeEffects.swimSpeed, ...source },
    ],
  );
}

const ActiveEffectSourceSchemaFields = {
  ...BattleEffectOccurrenceTemplateSchemaFields,
  sourceCombatantId: CombatantId,
  expiresAt: DurationBattleActiveEffectExpirationSchema,
};

export const unhinderedMovementProfile: SpellProcedureDeclaration<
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
      actionCost: Schema.Literals(["magicAction", "bonusAction"]),
      targeting: Schema.Struct({
        kind: Schema.Literal("targetList"),
        minTargets: Schema.Literal(1),
        maxTargets: Schema.Finite,
        requiredTargetDisposition: Schema.Literal("willing"),
      }),
      activeEffects: Schema.Struct({
        unhinderedMovement: Schema.Struct({
          ...ActiveEffectSourceSchemaFields,
          kind: Schema.Literal("unhinderedMovement"),
          restraintEscapeCostFeet: MovementFeet,
        }),
        swimSpeed: Schema.Struct({
          ...ActiveEffectSourceSchemaFields,
          kind: Schema.Literal("specialSpeedGrant"),
          speedKind: Schema.Literal("swim"),
          speed: Schema.Struct({ kind: Schema.Literal("equalToSpeed") }),
          hover: Schema.Literal(false),
        }),
      }),
      rangeFeet: MovementFeet,
    }),
  ),
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "unused",
  }),
  admitMechanics,
  discoverCastAct: (state, actorId, invocation) =>
    actionSpellCastCandidatesForTargetHole(
      actorId,
      invocation.sourceProcedureRef,
      targetListSpellUsesTargetListHole(invocation)
        ? spellTargetListHole(state, actorId, invocation)
        : spellTargetHole(state, actorId, invocation),
    ),
  resolve,
};
