// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CURSE_REMOVAL
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-curse-removal
//
// SRD 5.2.1, spells.md, "Remove Curse": "At your touch, all curses affecting
// one creature or object end." The curses themselves end in ../spell-curse-end.ts.
// Battle keeps no curse on an object and can't end one item's Attunement, so what
// a touch does to a cursed magic item is the table's to apply.

import type { SpellMechanics } from "@dnd/surface/surface/types";
import {
  spellActivationAttachmentPath,
  spellActivationEffectPath,
  spellActivationPhasePath,
  spellMechanicsHeaderPath,
  type SpellMechanicsBranchPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import { PositiveInteger } from "@dnd/shared/types";
import { Schema } from "effect";

import type {
  BattleResolutionResult,
  BattleState,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import type { CombatantId } from "../../identity.ts";
import { ATTACK_TARGET_HOLE_ID } from "../battle-runtime-protocol.ts";
import {
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  MovementFeet,
} from "../codec-building-blocks.ts";
import { fillsBelongToSpellCastHoles } from "../fill-hole-protocol.ts";
import { needsHolesResult } from "../needs-holes-result.ts";
import { invalidResult } from "../result-helpers.ts";
import { selectSingleSpellTarget } from "../single-spell-target.ts";
import {
  maybeOpenConfiguredSpellCastReactionWindow,
  spendConfiguredSpellCastResources,
} from "../spell-active-effect-resolution.ts";
import { actionSpellCastCandidate } from "../spell-cast-candidate.ts";
import { battleWithoutCursesOn } from "../spell-curse-end.ts";
import { sameStringSet } from "../spells-execution-facts.ts";
import {
  casterTouchesObjectTarget,
  spellObjectTargetHole,
  spellObjectTargetHoleId,
  spellTargetHole,
} from "../spells-targeting.ts";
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
  spellConsumedMaterialEvidencePaths,
  spellProcedureNonEmpty,
  spellTouchRangeFeet,
  type SpellMechanicsAdmissionSource,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";

const PROCEDURE = "curseRemoval";
type Invocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: typeof PROCEDURE }
>;
type ResolveInput = SpellProcedureProfileResolveInput<Invocation>;
type Issue = SpellProcedureAdmissionIssue<typeof PROCEDURE>;
type ActivationMechanics = Extract<
  SpellMechanics,
  { readonly family: "activation" }
>;
type DirectPhase = Extract<
  ActivationMechanics["phases"][number],
  { readonly kind: "direct" }
>;

function issue(
  failedFact: string,
  mechanicsPath: Issue["mechanicsPath"],
): Issue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: PROCEDURE,
    failedFact,
    mechanicsPath,
    message: `Unsupported curse removal fact: ${failedFact}.`,
  };
}

const FIRST = PositiveInteger(1);

function endsAllCurses({ phases }: ActivationMechanics): boolean {
  return phases.some(
    (phase) =>
      phase.kind === "direct" &&
      phase.effects?.some((effect) => effect.kind === "end_all_curses") ===
        true,
  );
}

function headerIssues(mechanics: ActivationMechanics): readonly Issue[] {
  return [
    ...(mechanics.castingTime.kind === "action"
      ? []
      : [issue("castingTime", spellMechanicsHeaderPath("castingTime"))]),
    ...(mechanics.range.kind === "touch"
      ? []
      : [issue("range", spellMechanicsHeaderPath("range"))]),
    ...(mechanics.duration.kind === "instantaneous"
      ? []
      : [issue("duration", spellMechanicsHeaderPath("duration"))]),
  ];
}

function targetsOneCreatureOrObject(
  attachment: DirectPhase["attachment"],
): boolean {
  const result = admitSpellTargetAttachment(attachment, [
    "mode",
    "targetKinds",
  ]);
  if (result.tag !== "admitted") return false;
  const { selection } = result.attachment.value;
  return (
    selection.mode === "one" &&
    sameStringSet(selection.targetKinds ?? [], ["creature", "object"])
  );
}

/** One phase that does nothing but end the curses on what it touches. */
function phaseIssues(mechanics: ActivationMechanics): readonly Issue[] {
  const [phase, ...otherPhases] = mechanics.phases;
  if (phase?.kind !== "direct" || otherPhases.length > 0)
    return [issue("phases", spellActivationPhasePath(FIRST))];
  return [
    ...(targetsOneCreatureOrObject(phase.attachment)
      ? []
      : [issue("attachment", spellActivationAttachmentPath(FIRST))]),
    ...(phase.effects?.length === 1
      ? []
      : [issue("effects", spellActivationEffectPath(FIRST, FIRST))]),
  ];
}

type Facts = SpellMechanicsAdmissionSource["spellDefinitionRuleFacts"];

function admitMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  typeof PROCEDURE,
  Facts,
  Invocation,
  Issue
> {
  const { mechanics } = source;
  if (mechanics.family !== "activation" || !endsAllCurses(mechanics))
    return { tag: "notRepresented" };

  const unsupported = spellProcedureNonEmpty([
    ...headerIssues(mechanics),
    ...phaseIssues(mechanics),
  ]);
  if (unsupported !== undefined)
    return { tag: "unsupported", issues: unsupported };

  const facts = source.spellDefinitionRuleFacts;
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
    spellActivationPhasePath(FIRST),
    spellActivationAttachmentPath(FIRST),
    spellActivationEffectPath(FIRST, FIRST),
    ...spellConsumedMaterialEvidencePaths(mechanics.components),
  ];
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: PROCEDURE,
      facts,
      evidence: { consumed, unowned: [] },
      admit: (spell, ctx) =>
        leveledSpellInvocationOptions(spell, ctx).flatMap(
          (slot): readonly Invocation[] =>
            Number(slot.spellLevel) < facts.level
              ? []
              : [
                  {
                    ...slot.facts,
                    procedure: PROCEDURE,
                    actionCost: spellAdmissionActionCost(ctx, "magicAction"),
                    targeting: { kind: "singleCreatureOrObject" },
                    rangeFeet: spellTouchRangeFeet(),
                  },
                ],
        ),
    },
  };
}

/** The creature or the object to touch: the caster picks one of the two. */
function targetHoles(
  state: BattleState,
  actorId: CombatantId,
  invocation: ResolveInput["invocation"],
) {
  return [
    spellTargetHole(state, actorId, invocation),
    spellObjectTargetHole(actorId, invocation),
  ] as const;
}

/** The curses on the touched creature end; none are tracked on an object. */
function castAt(
  resolution: ResolveInput,
  targetIds: readonly CombatantId[],
): BattleResolutionResult {
  return (
    maybeOpenConfiguredSpellCastReactionWindow({ resolution, targetIds }) ??
    spendConfiguredSpellCastResources({
      resolution,
      state: targetIds.reduce(battleWithoutCursesOn, resolution.input.state),
    })
  );
}

function resolve(input: ResolveInput) {
  const { state, subject, fills } = input.input;
  const { actorId, invocation, fillSet } = input;
  const { targetId, objectTarget } = fillSet;
  if (
    !fillsBelongToSpellCastHoles(fills, [
      ATTACK_TARGET_HOLE_ID,
      spellObjectTargetHoleId(invocation),
    ]) ||
    (targetId !== undefined && objectTarget !== undefined)
  )
    return invalidResult(
      state,
      "invalidFill",
      "A curse removal spell uses one creature or one object target fill.",
    );
  if (objectTarget !== undefined)
    return casterTouchesObjectTarget(
      objectTarget.spatialFacts,
      actorId,
      objectTarget.objectId,
      invocation,
    )
      ? castAt(input, [])
      : invalidResult(
          state,
          "invalidFill",
          "A curse removal spell's object must be one that the caster touches.",
        );
  if (targetId === undefined)
    return needsHolesResult(
      state,
      subject,
      targetHoles(state, actorId, invocation),
    );
  const selection = selectSingleSpellTarget({
    state,
    subject,
    actorId,
    invocation,
    targetId,
    targetSpatialFacts: fillSet.targetSpatialFacts,
    invalidTargetMessage:
      "A curse removal spell's target must be a creature within reach.",
  });
  return selection.tag === "selected"
    ? castAt(input, [selection.targetId])
    : selection;
}

export const curseRemovalProfile: SpellProcedureDeclaration<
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
        kind: Schema.Literal("singleCreatureOrObject"),
      }),
      rangeFeet: MovementFeet,
    }),
  ),
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "unused",
  }),
  admitMechanics,
  discoverCastAct: (state, actorId, invocation) => [
    actionSpellCastCandidate(
      actorId,
      invocation.sourceProcedureRef,
      targetHoles(state, actorId, invocation),
    ),
  ],
  resolve,
};
