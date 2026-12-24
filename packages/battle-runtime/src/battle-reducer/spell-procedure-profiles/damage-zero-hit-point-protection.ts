// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DAMAGE_ZERO_HP_PROTECTION
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-damage-zero-hit-point-protection
//
// SRD 5.2.1, spells.md#death-ward. This profile installs one timed damage
// protection. The same effect negates the one death without damage that a
// battle has, from the sixth Exhaustion level (ASSUMPTIONS A154). Issue #945
// owns other such deaths and nondamage reductions to 0 HP.

import { PositiveInteger } from "@dnd/shared/types";
import {
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellMechanicsRootPath,
  spellOngoingAttachmentPath,
  spellOngoingAuthoredConditionalMechanicPath,
  spellOngoingInitialPhasePath,
  spellOngoingOperationEffectPath,
  spellOngoingOperationPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import { Schema } from "effect";

import { DurationBattleActiveEffectExpirationSchema } from "../../active-effect/codecs.ts";
import { BattleEffectOccurrenceTemplateSchemaFields } from "../../active-effect/template-codec.ts";
import type { SupportedSpellInvocation } from "../../battle-state-execution.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../../effect-execution-ref.ts";
import { CombatantId } from "../../identity.ts";
import { SpellCombiningKeySchema } from "../../procedure-execution/spell-combining-key.ts";
import { BattleSpellEffectLevel } from "../../procedure-execution/spell-effect-level.ts";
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
import { spellTargetHole } from "../spells-holes-fills.ts";
import { spellSingleTargetSelection } from "../spells-resolve-target-selection.ts";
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
  spellDurationChildCoordinates,
  spellDurationChildPath,
  spellDurationTicksFromCanonicalValue,
  spellOngoingOperationOccurrences,
  spellOngoingOperationUnsupportedFacts,
  spellProcedureNonEmpty,
  spellTouchRangeFeet,
  type SpellCanonicalDurationValue,
  type SpellMechanicsAdmissionSource,
  type SpellOngoingMechanics,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";

const PROCEDURE = "spellDamageZeroHitPointProtection";
type Invocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: typeof PROCEDURE }
>;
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
    message: `Unsupported damage zero-Hit-Point protection fact: ${failedFact}.`,
  };
}

function hasVerbalAndSomaticComponents(
  components: SpellOngoingMechanics["components"],
): boolean {
  return (
    components.v &&
    components.s &&
    components.m === false &&
    !("materialCostGp" in components) &&
    !("materialConsumed" in components)
  );
}

function headerIssues(mechanics: SpellOngoingMechanics): readonly Issue[] {
  const issues: Issue[] = [];
  if (mechanics.level !== 4)
    issues.push(issue("level", spellMechanicsHeaderPath("level")));
  if (mechanics.school !== "abjuration")
    issues.push(issue("school", spellMechanicsHeaderPath("school")));
  if (mechanics.castingTime.kind !== "action")
    issues.push(issue("castingTime", spellMechanicsHeaderPath("castingTime")));
  if (mechanics.range.kind !== "touch")
    issues.push(issue("range", spellMechanicsHeaderPath("range")));
  if (!hasVerbalAndSomaticComponents(mechanics.components)) {
    issues.push(issue("components", spellMechanicsHeaderPath("components")));
  }
  return issues;
}

function targetsOneCreature(
  attachment: SpellOngoingMechanics["attachment"],
): boolean {
  const result = admitSpellTargetAttachment(attachment, [
    "mode",
    "targetKinds",
  ]);
  if (result.tag !== "admitted") return false;
  const { mode, targetKinds } = result.attachment.value.selection;
  return (
    mode === "one" &&
    (targetKinds === undefined ||
      (targetKinds.length === 1 && targetKinds[0] === "creature"))
  );
}

function attachmentAndPhaseIssues(
  mechanics: SpellOngoingMechanics,
): readonly Issue[] {
  const issues: Issue[] = [];
  if (!targetsOneCreature(mechanics.attachment)) {
    issues.push(issue("attachment", spellOngoingAttachmentPath()));
  }
  if (mechanics.initialPhase !== undefined)
    issues.push(issue("initialPhase", spellOngoingInitialPhasePath()));
  for (const [index] of (
    mechanics.authoredConditionalMechanics ?? []
  ).entries()) {
    issues.push(
      issue(
        "authoredConditionalMechanics",
        spellOngoingAuthoredConditionalMechanicPath(PositiveInteger(index + 1)),
      ),
    );
  }
  return issues;
}

function protectionEffectKind(
  effect: SpellOngoingMechanics["operations"][number]["effect"],
): "damage" | "instantDeath" | undefined {
  if (effect.kind === "prevent_drop_to_0_hp") {
    return effect.replacementHp === 1 && effect.consumesEffect === true
      ? "damage"
      : undefined;
  }
  if (effect.kind === "negate_instant_death") {
    return effect.consumesEffect === true && !("replacementHp" in effect)
      ? "instantDeath"
      : undefined;
  }
  return undefined;
}

function operationFacts(mechanics: SpellOngoingMechanics): {
  readonly damageOrdinal: PositiveInteger | undefined;
  readonly instantDeathOrdinal: PositiveInteger | undefined;
  readonly issues: readonly Issue[];
} {
  const issues: Issue[] = [];
  let damageOrdinal: PositiveInteger | undefined;
  let instantDeathOrdinal: PositiveInteger | undefined;
  for (const { operation, ordinal } of spellOngoingOperationOccurrences(
    mechanics,
  )) {
    if (
      operation.trigger.kind !== "passive" ||
      spellOngoingOperationUnsupportedFacts(operation).length !== 0
    ) {
      issues.push(
        issue("passiveOperation", spellOngoingOperationPath(ordinal)),
      );
    }
    const kind = protectionEffectKind(operation.effect);
    if (kind === "damage" && damageOrdinal === undefined) {
      damageOrdinal = ordinal;
    } else if (kind === "instantDeath" && instantDeathOrdinal === undefined) {
      instantDeathOrdinal = ordinal;
    } else {
      issues.push(
        issue("protectionEffect", spellOngoingOperationEffectPath(ordinal)),
      );
    }
  }
  return { damageOrdinal, instantDeathOrdinal, issues };
}

function protectionDuration(
  duration: SpellOngoingMechanics["duration"],
): SpellCanonicalDurationValue | undefined {
  return duration.kind === "timed" &&
    duration.value.unit === "hour" &&
    duration.value.amount === 8 &&
    isSpellCanonicalDurationValue(duration.value)
    ? duration.value
    : undefined;
}

type Facts = SpellMechanicsAdmissionSource["spellDefinitionRuleFacts"] & {
  readonly durationTicks: ReturnType<
    typeof spellDurationTicksFromCanonicalValue
  >;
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
  if (
    mechanics.family !== "ongoing_effect" ||
    !mechanics.operations.some(
      ({ effect }) =>
        effect.kind === "prevent_drop_to_0_hp" ||
        effect.kind === "negate_instant_death",
    )
  ) {
    return { tag: "notRepresented" };
  }

  const { damageOrdinal, instantDeathOrdinal, issues } =
    operationFacts(mechanics);
  const duration = mechanics.duration;
  const durationValue = protectionDuration(duration);
  const validationIssues = [
    ...headerIssues(mechanics),
    ...attachmentAndPhaseIssues(mechanics),
    ...issues,
    ...spellDurationChildCoordinates(duration).map((child) =>
      issue("durationModifier", spellDurationChildPath(child)),
    ),
  ];
  if (damageOrdinal === undefined || instantDeathOrdinal === undefined) {
    return {
      tag: "unsupported",
      issues: [
        issue("requiredOperations", spellMechanicsRootPath()),
        ...validationIssues,
      ],
    };
  }
  if (durationValue === undefined) {
    return {
      tag: "unsupported",
      issues: [
        issue("duration", spellDurationValuePath()),
        ...validationIssues,
      ],
    };
  }
  const unsupported = spellProcedureNonEmpty(validationIssues);
  if (unsupported !== undefined)
    return { tag: "unsupported", issues: unsupported };

  const facts = {
    ...source.spellDefinitionRuleFacts,
    durationTicks: spellDurationTicksFromCanonicalValue(durationValue),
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
          spellOngoingAttachmentPath(),
          spellOngoingOperationPath(damageOrdinal),
          spellOngoingOperationEffectPath(damageOrdinal),
        ],
        unowned: [
          spellOngoingOperationPath(instantDeathOrdinal),
          spellOngoingOperationEffectPath(instantDeathOrdinal),
        ],
      },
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
                    targeting: {
                      kind: "targetList",
                      minTargets: 1,
                      maxTargets: 1,
                    },
                    rangeFeet: spellTouchRangeFeet(),
                    activeEffect: {
                      kind: PROCEDURE,
                      sourceCombatantId: ctx.actor.combatantId,
                      spellCombiningKey: spell.spellCombiningKey,
                      sourceSpellLevel: BattleSpellEffectLevel.make(
                        Number(slot.spellLevel),
                      ),
                      expiresAt: {
                        kind: "duration",
                        durationTicks: facts.durationTicks,
                      },
                    },
                  },
                ],
        ),
    },
  };
}

function resolve(input: SpellProcedureProfileResolveInput<Invocation>) {
  const { state, subject, fills } = input.input;
  const { actorId, invocation, fillSet } = input;
  if (!fillsBelongToSpellCastHoles(fills, [ATTACK_TARGET_HOLE_ID])) {
    return invalidResult(
      state,
      "invalidFill",
      "Damage protection spells use one target fill.",
    );
  }
  const selection = spellSelectionResolution(
    state,
    subject,
    spellSingleTargetSelection({
      state,
      actorId,
      invocation,
      fillSet,
      targetListMessage: "Damage protection spells require one target choice.",
      invalidTargetMessage:
        "Damage protection spell target must be a creature within Touch range.",
    }),
  );
  if (selection.tag === "resolution") return selection.result;

  return resolveSpellActiveEffectCast({
    resolution: input,
    targetIds: selection.selection.targetIds,
    castingResource: { kind: "magicAction" },
    applyEffect: (resourced) => {
      const [targetId] = selection.selection.targetIds;
      const target = resourced.combatants.get(targetId);
      if (target === undefined) return resourced;
      const { owner, effect } = allocateBattleEffectOccurrenceForCreature({
        owner: target,
        effect: {
          ...invocation.activeEffect,
          sourceProcedureRef: invocation.sourceProcedureRef,
          sourceCombatantId: actorId,
        },
      });
      const combatants = new Map(resourced.combatants).set(target.combatantId, {
        ...owner,
        activeEffects: [...owner.activeEffects, effect],
      });
      return { ...resourced, combatants };
    },
  });
}

export const spellDamageZeroHitPointProtectionProfile: SpellProcedureDeclaration<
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
        maxTargets: Schema.Literal(1),
      }),
      activeEffect: Schema.Struct({
        ...BattleEffectOccurrenceTemplateSchemaFields,
        kind: Schema.Literal(PROCEDURE),
        sourceCombatantId: CombatantId,
        spellCombiningKey: SpellCombiningKeySchema,
        sourceSpellLevel: BattleSpellEffectLevel,
        expiresAt: DurationBattleActiveEffectExpirationSchema,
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
      spellTargetHole(state, actorId, invocation),
    ),
  resolve,
};
