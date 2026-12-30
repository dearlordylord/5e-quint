import type { CharacterBattleMetamagicOptionFact } from "../../character-battle-resource-execution.ts";
import { optionalProperty } from "../../optional-property.ts";
import { frightenedRollHasDisadvantage } from "../frightened-source-sight.ts";
import { leveledSpellInvocationOptions } from "./profile.ts";
import { trueFormOrigin } from "../../active-effect/assumed-form.ts";
import { DISPELLED_EFFECT_KINDS_ON_THEIR_TARGET } from "../../active-effect/execution-vocabulary.ts";
import {
  barrierSeparates,
  combatantIdsReachableBy,
  combatantIsEnclosed,
  isEnclosingBarrierEffect,
} from "../enclosing-barrier.ts";
import { combatantOnBattlefield } from "../away-from-battlefield.ts";
import { factAnswersRequest } from "../chosen-target-fact.ts";
import { abilityCheckD20RollModifierHoleField } from "../d20-roll-modifier-terms.ts";
import { spellAdmissionActionCost } from "./profile.ts";
import { maybeOpenSpellCastReactionWindow } from "../spell-cast-reaction-window.ts";
import type { UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
import {
  spellActivationAttachmentPath,
  spellActivationEffectPath,
  spellActivationPhasePath,
  spellMechanicsHeaderPath,
  spellMechanicsRootPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type {
  ActivationPhase,
  Components,
  SpellMechanics,
  TargetSelection,
} from "@dnd/surface/surface/types";
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ongoing-spell-ending
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DISPEL_MAGIC_ONGOING_SPELL_ENDING
//
// The Dispel Magic ongoing-spell ending Spell Procedure Profile: action-time
// level-3-or-higher Spell Slot casting selects one creature, object, or
// magical-effect target within 120 feet, ends tracked ongoing spell effects at
// or below the slot level, and gates higher-level tracked effects behind a
// spellcasting Ability Check against DC 10 + the tracked spell level.
//
// RAW anchors:
//   - .references/srd-5.2.1/spells.md "Dispel Magic":
//     Action; 120 feet; V/S; instantaneous; choose one creature, object, or
//     magical effect within range; ongoing spells of level 3 or lower end;
//     higher-level ongoing spells require a spellcasting Ability Check against
//     DC 10 plus the spell level; higher-level slots automatically end spells
//     whose level is equal to or below the slot level.
//   - .references/srd-5.2.1/spells.md "Antimagic Field":
//     Dispel Magic has no effect on the aura.
//   - UBIQUITOUS_LANGUAGE.md: Magic Action, Ability Check, Spell Slot, Spell
//     Invocation, Spell Effect, and Battle Runtime Boundaries.

import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  difficultyClass,
  movementFeet,
  PositiveInteger,
  type DifficultyClass as DifficultyClassType,
} from "@dnd/shared/types";
import {
  type BattleActDiscoveryCandidate,
  type BattleExecutableSpellInvocation,
  type BattleActiveEffect,
  type BattleCreatureState,
  type BattleOngoingSpellEffectRef,
  type BattleOngoingSpellOccurrenceRef,
  type BattleOngoingSpellTarget,
  type BattleOngoingSpellTargetChoiceHole,
  type BattleOngoingSpellTargetWithinRangeFact,
  type BattleResolutionResult,
  type BattleSpellcastingAbilityCheckHole,
  type BattleState,
  type BattleTrackedOngoingSpellLightEmitter,
  type BattleSpellExecutionSource,
  type SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import {
  battleEffectExecutionRefBelongsToScope,
  type BattleProcedureExecutionRef,
  type CombatantId,
} from "../../identity.ts";

import { needsHolesResult } from "../needs-holes-result.ts";
import { invalidResult, resolutionFromStateResult } from "../result-helpers.ts";
import {
  isTrackedOngoingSpellLightEmitter,
  ongoingSpellEffectRefEquals,
  ongoingSpellEffectRefForMagicSuppressionEmanation,
  ongoingSpellEffectRefForActiveEffect,
  ongoingSpellEffectRefForEmitter,
  ongoingSpellEffectRefKey,
} from "../magic-suppression-ongoing-effect.ts";
import { breakBattleConcentration } from "../damage-apply.ts";
import { battleWithoutMistCloudForm } from "../mist-cloud-form-end.ts";
import {
  combatantsAfterConcentrationSpellEffectsEndedIfNoEffects,
  removeConditionEffectFromTarget,
} from "../spell-condition-effects-helpers.ts";
import {
  givesCondition,
  isConditionEndedByCastersSide,
  type ConditionEndedByCastersSide,
} from "../../active-effect/condition-ledger.ts";
import { creatureRetainedSpellProcedureExecution } from "../../creature-spell-procedure.ts";
import type { BattleSpellEffectLevel } from "../spells-effective-level.ts";
import type { SpellFillSet } from "../spells-resolve-fill-set.ts";
import { spendSpellCastResources } from "../spells-resolve-resources.ts";
import { abilityCheckValueThatStands } from "../d20-test-rolls-that-stand.ts";
import { abilityCheckValueAfterAcceptedReductions } from "../reaction-lowered-rolls.ts";
import { characterRetainedSpellProcedureExecution } from "../../character-execution-queries.ts";
import { spellInvocationEffectiveSpellLevel } from "../spells-effective-level.ts";
import type {
  SpellAdmissionContext,
  SpellProcedureDeclaration,
  SpellProcedureProfileResolveInput,
} from "./profile.ts";
import { Match, Schema } from "effect";
import { isReadonlyArrayNonEmpty } from "effect/Array";
import {
  SpellRuleExecutionFactsSchema,
  spellProcedureExecutionSchema,
} from "./profile.ts";
import {
  admitSpellTargetAttachment,
  spellConsumedMaterialEvidencePaths,
  spellMechanicsObjectHasOnlyKeys,
  spellProcedureHasRedundantSignature,
  spellProcedureMapNonEmpty,
  spellProcedureNonEmpty,
  spellUniqueMechanicsIssues,
  type SpellAttachmentRejection,
  type SpellMechanicsAdmissionSource,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsEvidence,
  type SpellProcedureMechanicsFacts,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";
import {
  DifficultyClass,
  MovementFeet,
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
} from "../codec-building-blocks.ts";

type OngoingSpellEndInvocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: "ongoingSpellEnd" }
>;
type OngoingSpellEndMechanics = Extract<
  SpellMechanics,
  { readonly family: "activation" }
>;
type OngoingSpellEndMechanicsFacts = SpellProcedureMechanicsFacts & {
  readonly rangeFeet: ReturnType<typeof movementFeet>;
  readonly abilityCheckDcBase: DifficultyClassType;
};

const ONGOING_SPELL_END_LEVEL = 3 as const;
const ONGOING_SPELL_END_RANGE_FEET = 120 as const;
const ONGOING_SPELL_END_TARGET_KINDS = [
  "creature",
  "object",
  "magical_effect",
] as const;
// oxlint-disable-next-line dnd/type-only-unused -- Canonical source for OngoingSpellEndFailedFact.
const ONGOING_SPELL_END_FAILED_FACTS = [
  "mechanics",
  "level",
  "school",
  "range",
  "components",
  "duration",
  "castingTime",
  "phaseCount",
  "phase",
  "phaseOrder",
  "attachmentKind",
  "attachmentShape",
  "selection",
  "selectionMode",
  "selectionTargetKinds",
  "targetCount",
  "rangeOrigin",
  "typeFilter",
  "stateFilter",
  "visibility",
  "creatureSizeFilter",
  "maxCreatureSize",
  "relativePosition",
  "objectFilter",
  "creatureDisposition",
  "objectOrLocationMaxDimensionFeet",
  "repeatsAllowed",
  "castingRequirement",
  "disposition",
  "directEffectCount",
  "directMode",
  "directEffect",
  "directMaxSpellLevel",
  "checkAbility",
  "checkSkill",
  "checkDc",
  "checkOnPass",
  "checkMaxSpellLevel",
  "checkOnFail",
  "checkAutoSuccess",
] as const;
type OngoingSpellEndFailedFact =
  (typeof ONGOING_SPELL_END_FAILED_FACTS)[number];
type OngoingSpellEndIssue = SpellProcedureAdmissionIssue<
  "ongoingSpellEnd",
  OngoingSpellEndFailedFact,
  UnitMechanicsPath
>;
type IssueFact = {
  readonly failedFact: OngoingSpellEndFailedFact;
  readonly mechanicsPath: UnitMechanicsPath;
};

const ROOT_FIELDS = [
  "level",
  "school",
  "range",
  "components",
  "duration",
  "castingTime",
  "family",
  "phases",
] as const satisfies ReadonlyArray<keyof OngoingSpellEndMechanics>;
type ComponentKeySpace = Pick<Components, "v" | "s" | "m"> & {
  readonly materialCostGp?: unknown;
  readonly materialConsumed?: unknown;
};
const COMPONENT_FIELDS = [
  "v",
  "s",
  "m",
  "materialCostGp",
  "materialConsumed",
] as const satisfies ReadonlyArray<keyof ComponentKeySpace>;
const RANGE_FIELDS = ["kind", "feet"] as const;
const DURATION_FIELDS = ["kind"] as const;
const CASTING_TIME_FIELDS = ["kind"] as const;
const DIRECT_FIELDS = ["kind", "attachment", "effects", "mode"] as const;
const CHECK_FIELDS = [
  "kind",
  "attachment",
  "ability",
  "skill",
  "dc",
  "onPass",
  "onFail",
  "autoSuccessIfCasterSlotGte",
] as const;
const EFFECT_FIELDS = ["kind", "maxSpellLevel"] as const;

function issue(
  failedFact: OngoingSpellEndFailedFact,
  mechanicsPath: UnitMechanicsPath,
): OngoingSpellEndIssue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: "ongoingSpellEnd",
    failedFact,
    mechanicsPath,
    message: `Unsupported ongoingSpellEnd mechanics fact: ${failedFact}.`,
  };
}

function isRepresentation(
  mechanics: SpellMechanics,
): mechanics is OngoingSpellEndMechanics {
  return Match.value(mechanics).pipe(
    Match.when({ family: "activation" }, (activation) =>
      spellProcedureHasRedundantSignature({
        kind: "oneOfFiveWitnessesMayBeMissing",
        witnesses: [
          {
            name: "header",
            present:
              activation.level === ONGOING_SPELL_END_LEVEL &&
              activation.school === "abjuration" &&
              activation.castingTime.kind === "action",
          },
          {
            name: "range",
            present:
              activation.range.kind === "point" &&
              activation.range.feet === ONGOING_SPELL_END_RANGE_FEET,
          },
          {
            name: "instantaneous",
            present:
              activation.duration.kind === "instantaneous" &&
              activation.components.v === true &&
              activation.components.s === true &&
              activation.components.m === false,
          },
          {
            name: "direct",
            present: activation.phases.some(
              (phase) =>
                phase.kind === "direct" &&
                phase.effects?.some(
                  (effect) => effect.kind === "end_ongoing_spells",
                ) === true,
            ),
          },
          {
            name: "check",
            present: activation.phases.some(
              (phase) =>
                phase.kind === "ability_check_gate" &&
                phase.onPass.kind === "end_ongoing_spells",
            ),
          },
        ],
      }),
    ),
    Match.whenOr(
      { family: "ongoing_effect" },
      { family: "modal_ongoing_effect" },
      { family: "modal_activation" },
      { family: "triggered_reaction" },
      { family: "passive_hit_intercept" },
      { family: "anchored_trigger" },
      { family: "written_illusion" },
      { family: "magic_circle_ward" },
      { family: "stone_merge" },
      { family: "glyph_warding" },
      { family: "spawned_creature" },
      { family: "reanimated_creature" },
      { family: "templated_multi_spawn" },
      { family: "object_repair" },
      { family: "minor_magic_effect_menu" },
      () => false,
    ),
    Match.exhaustive,
  );
}

function attachmentFact(
  rejection: SpellAttachmentRejection,
  phase: ActivationPhase,
): OngoingSpellEndFailedFact {
  if (rejection.failedFact === "attachment")
    return rejection.coordinate.kind === "wrapper" &&
      rejection.coordinate.field === "kind" &&
      "attachment" in phase &&
      phase.attachment.kind !== "hole"
      ? "attachmentKind"
      : "attachmentShape";
  return Match.value(rejection.failedFact).pipe(
    Match.when("selection", () => "selection" as const),
    Match.when("mode", () => "selectionMode" as const),
    Match.when("targetKinds", () => "selectionTargetKinds" as const),
    Match.when("count", () => "targetCount" as const),
    Match.whenOr(
      "typeFilter",
      "stateFilter",
      "visibility",
      "creatureSizeFilter",
      "maxCreatureSize",
      "relativePosition",
      "objectFilter",
      "creatureDisposition",
      "objectOrLocationMaxDimensionFeet",
      "repeatsAllowed",
      "castingRequirement",
      "disposition",
      "rangeOrigin",
      (fact) => fact,
    ),
    Match.whenOr(
      "shape",
      "origin",
      "occupantDispositionFilter",
      "occupantPerceptionFilter",
      "excludedAreas",
      "unaffectedCreatures",
      () => "attachmentShape" as const,
    ),
    Match.exhaustive,
  );
}

function inspectTargetAttachment(
  phase: ActivationPhase,
  ordinal: PositiveInteger,
  push: (
    failedFact: OngoingSpellEndFailedFact,
    mechanicsPath: UnitMechanicsPath,
  ) => void,
): void {
  if (!("attachment" in phase)) {
    push("attachmentShape", spellActivationAttachmentPath(ordinal));
    return;
  }
  const admission = admitSpellTargetAttachment(phase.attachment, [
    "mode",
    "targetKinds",
  ]);
  if (admission.tag === "rejected")
    for (const rejection of admission.rejections)
      push(
        attachmentFact(rejection, phase),
        spellActivationAttachmentPath(ordinal),
      );

  const selection = ongoingSpellEndTargetSelection(phase);
  if (selection === undefined) return;
  if (selection.mode !== "one")
    push("selectionMode", spellActivationAttachmentPath(ordinal));
  if (!ongoingSpellEndTargetKindsSupported(selection))
    push("selectionTargetKinds", spellActivationAttachmentPath(ordinal));
}

function ongoingSpellEndTargetSelection(
  phase: ActivationPhase,
): TargetSelection | undefined {
  if (!("attachment" in phase)) return undefined;
  const attachment = phase.attachment;
  if (attachment.kind === "target") return attachment.selection;
  if (attachment.kind !== "hole" || attachment.value.kind !== "target") {
    return undefined;
  }
  return attachment.value.selection;
}

function ongoingSpellEndTargetKindsSupported(
  selection: TargetSelection,
): boolean {
  if (!("targetKinds" in selection)) return false;
  const targetKinds = selection.targetKinds;
  if (targetKinds === undefined) return false;
  const distinctTargetKinds = new Set<string>(targetKinds);
  return (
    targetKinds.length === ONGOING_SPELL_END_TARGET_KINDS.length &&
    distinctTargetKinds.size === targetKinds.length &&
    ONGOING_SPELL_END_TARGET_KINDS.every((kind) =>
      distinctTargetKinds.has(kind),
    )
  );
}

type Inspection =
  | { readonly tag: "notRepresented" }
  | {
      readonly tag: "unsupported";
      readonly issues: readonly [IssueFact, ...IssueFact[]];
    }
  | {
      readonly tag: "parsed";
      readonly facts: OngoingSpellEndMechanicsFacts;
      readonly evidence: SpellProcedureMechanicsEvidence;
    };

type OngoingSpellEndIssuePush = (
  failedFact: OngoingSpellEndFailedFact,
  mechanicsPath: UnitMechanicsPath,
) => void;
type OngoingSpellEndPhaseOccurrence = Readonly<{
  phase: ActivationPhase;
  ordinal: PositiveInteger;
}>;
type OngoingSpellEndDirectEffect = NonNullable<
  Extract<ActivationPhase, { readonly kind: "direct" }>["effects"]
>[number];

function inspectOngoingSpellEndDefinition(
  mechanics: OngoingSpellEndMechanics,
  push: OngoingSpellEndIssuePush,
): void {
  if (!spellMechanicsObjectHasOnlyKeys(mechanics, ROOT_FIELDS))
    push("mechanics", spellMechanicsRootPath());
  if (mechanics.level !== ONGOING_SPELL_END_LEVEL)
    push("level", spellMechanicsHeaderPath("level"));
  if (mechanics.school !== "abjuration")
    push("school", spellMechanicsHeaderPath("school"));
}

function ongoingSpellEndRangeFeet(
  mechanics: OngoingSpellEndMechanics,
): ReturnType<typeof movementFeet> | undefined {
  return mechanics.range.kind === "point" &&
    mechanics.range.feet === ONGOING_SPELL_END_RANGE_FEET &&
    spellMechanicsObjectHasOnlyKeys(mechanics.range, RANGE_FIELDS)
    ? movementFeet(mechanics.range.feet)
    : undefined;
}

function inspectOngoingSpellEndComponents(
  mechanics: OngoingSpellEndMechanics,
  push: OngoingSpellEndIssuePush,
): void {
  if (
    mechanics.components.v !== true ||
    mechanics.components.s !== true ||
    mechanics.components.m !== false ||
    !spellMechanicsObjectHasOnlyKeys<ComponentKeySpace>(
      mechanics.components,
      COMPONENT_FIELDS,
    )
  )
    push("components", spellMechanicsHeaderPath("components"));
  for (const path of spellConsumedMaterialEvidencePaths(mechanics.components))
    push("components", path);
}

function inspectOngoingSpellEndDuration(
  mechanics: OngoingSpellEndMechanics,
  push: OngoingSpellEndIssuePush,
): void {
  if (
    mechanics.duration.kind !== "instantaneous" ||
    !spellMechanicsObjectHasOnlyKeys(mechanics.duration, DURATION_FIELDS)
  )
    push("duration", spellMechanicsHeaderPath("duration"));
}

function inspectOngoingSpellEndCastingTime(
  mechanics: OngoingSpellEndMechanics,
  push: OngoingSpellEndIssuePush,
): void {
  if (
    mechanics.castingTime.kind !== "action" ||
    !spellMechanicsObjectHasOnlyKeys(mechanics.castingTime, CASTING_TIME_FIELDS)
  )
    push("castingTime", spellMechanicsHeaderPath("castingTime"));
}

type OngoingSpellEndPhaseCandidates = Readonly<{
  occurrences: readonly OngoingSpellEndPhaseOccurrence[];
  directCandidates: readonly OngoingSpellEndPhaseOccurrence[];
  checkCandidates: readonly OngoingSpellEndPhaseOccurrence[];
  direct: OngoingSpellEndPhaseOccurrence | undefined;
  check: OngoingSpellEndPhaseOccurrence | undefined;
}>;

function ongoingSpellEndPhaseCandidates(
  mechanics: OngoingSpellEndMechanics,
): OngoingSpellEndPhaseCandidates {
  const occurrences = mechanics.phases.map((phase, index) => ({
    phase,
    ordinal: PositiveInteger(index + 1),
  }));
  const directCandidates = occurrences.filter(
    ({ phase }) => phase.kind === "direct" || "effects" in phase,
  );
  const checkCandidates = occurrences.filter(
    ({ phase }) => phase.kind === "ability_check_gate" || "onPass" in phase,
  );
  return {
    occurrences,
    directCandidates,
    checkCandidates,
    direct: directCandidates.length === 1 ? directCandidates[0] : undefined,
    check: checkCandidates.length === 1 ? checkCandidates[0] : undefined,
  };
}

function inspectOngoingSpellEndPhaseCount(
  occurrences: readonly OngoingSpellEndPhaseOccurrence[],
  push: OngoingSpellEndIssuePush,
): void {
  if (occurrences.length === 2) return;
  if (occurrences.length === 0) push("phaseCount", spellMechanicsRootPath());
  else
    for (const occurrence of occurrences)
      push("phaseCount", spellActivationPhasePath(occurrence.ordinal));
}

function inspectOngoingSpellEndUnrecognizedPhases(
  candidates: OngoingSpellEndPhaseCandidates,
  push: OngoingSpellEndIssuePush,
): void {
  for (const occurrence of candidates.occurrences)
    if (
      !candidates.directCandidates.includes(occurrence) &&
      !candidates.checkCandidates.includes(occurrence)
    )
      push("phase", spellActivationPhasePath(occurrence.ordinal));
}

function inspectOngoingSpellEndMissingPhases(
  candidates: OngoingSpellEndPhaseCandidates,
  push: OngoingSpellEndIssuePush,
): void {
  if (candidates.directCandidates.length === 0)
    push("phase", spellMechanicsRootPath());
  if (candidates.checkCandidates.length === 0)
    push("phase", spellMechanicsRootPath());
}

function inspectOngoingSpellEndDuplicateCandidates(
  candidates: readonly OngoingSpellEndPhaseOccurrence[],
  push: OngoingSpellEndIssuePush,
): void {
  if (candidates.length <= 1) return;
  for (const candidate of candidates)
    push("phaseCount", spellActivationPhasePath(candidate.ordinal));
}

function inspectOngoingSpellEndDirectShell(
  candidate: OngoingSpellEndPhaseOccurrence,
  onlyCandidate: boolean,
  push: OngoingSpellEndIssuePush,
): void {
  const path = spellActivationPhasePath(candidate.ordinal);
  if (
    candidate.phase.kind !== "direct" ||
    !spellMechanicsObjectHasOnlyKeys(candidate.phase, DIRECT_FIELDS)
  )
    push("phase", path);
  if ("mode" in candidate.phase && candidate.phase.mode !== undefined)
    push("directMode", path);
  if (onlyCandidate && candidate.ordinal !== PositiveInteger(1))
    push("phaseOrder", path);
  inspectTargetAttachment(candidate.phase, candidate.ordinal, push);
}

function inspectOngoingSpellEndDirectEffectCount(
  candidate: OngoingSpellEndPhaseOccurrence,
  effects: readonly OngoingSpellEndDirectEffect[],
  canonicalEffectIndexes: readonly number[],
  push: OngoingSpellEndIssuePush,
): void {
  const path = spellActivationPhasePath(candidate.ordinal);
  if (effects.length !== 1) push("directEffectCount", path);
  if (effects.length <= 1) return;
  for (const [index] of effects.entries())
    if (
      canonicalEffectIndexes.length !== 1 ||
      canonicalEffectIndexes[0] !== index
    )
      push(
        "directEffectCount",
        spellActivationEffectPath(
          candidate.ordinal,
          PositiveInteger(index + 1),
        ),
      );
}

function inspectOngoingSpellEndDirectEffect(
  candidate: OngoingSpellEndPhaseOccurrence,
  effect: OngoingSpellEndDirectEffect,
  index: number,
  push: OngoingSpellEndIssuePush,
): void {
  const effectPath = spellActivationEffectPath(
    candidate.ordinal,
    PositiveInteger(index + 1),
  );
  if (
    effect.kind !== "end_ongoing_spells" ||
    !spellMechanicsObjectHasOnlyKeys(effect, EFFECT_FIELDS)
  )
    push("directEffect", effectPath);
  if (
    effect.kind === "end_ongoing_spells" &&
    effect.maxSpellLevel !== "caster_slot_level"
  )
    push("directMaxSpellLevel", effectPath);
}

function inspectOngoingSpellEndDirectCandidate(
  candidate: OngoingSpellEndPhaseOccurrence,
  onlyCandidate: boolean,
  push: OngoingSpellEndIssuePush,
): void {
  inspectOngoingSpellEndDirectShell(candidate, onlyCandidate, push);
  const effects =
    "effects" in candidate.phase ? (candidate.phase.effects ?? []) : [];
  const canonicalEffectIndexes = effects.flatMap((effect, index) =>
    effect.kind === "end_ongoing_spells" &&
    effect.maxSpellLevel === "caster_slot_level"
      ? [index]
      : [],
  );
  inspectOngoingSpellEndDirectEffectCount(
    candidate,
    effects,
    canonicalEffectIndexes,
    push,
  );
  for (const [index, effect] of effects.entries())
    inspectOngoingSpellEndDirectEffect(candidate, effect, index, push);
}

function inspectOngoingSpellEndCheckShell(
  candidate: OngoingSpellEndPhaseOccurrence,
  onlyCandidate: boolean,
  push: OngoingSpellEndIssuePush,
): void {
  const path = spellActivationPhasePath(candidate.ordinal);
  if (
    candidate.phase.kind !== "ability_check_gate" ||
    !spellMechanicsObjectHasOnlyKeys(candidate.phase, CHECK_FIELDS)
  )
    push("phase", path);
  if (onlyCandidate && candidate.ordinal !== PositiveInteger(2))
    push("phaseOrder", path);
  inspectTargetAttachment(candidate.phase, candidate.ordinal, push);
}

function inspectOngoingSpellEndCheckFields(
  candidate: OngoingSpellEndPhaseOccurrence,
  push: OngoingSpellEndIssuePush,
): void {
  const path = spellActivationPhasePath(candidate.ordinal);
  if (
    !("ability" in candidate.phase) ||
    candidate.phase.ability !== "caster_spellcasting_ability"
  )
    push("checkAbility", path);
  if ("skill" in candidate.phase && candidate.phase.skill !== undefined)
    push("checkSkill", path);
  if (!("dc" in candidate.phase) || candidate.phase.dc !== 10)
    push("checkDc", path);
}

function inspectOngoingSpellEndCheckOutcomes(
  candidate: OngoingSpellEndPhaseOccurrence,
  push: OngoingSpellEndIssuePush,
): void {
  const path = spellActivationPhasePath(candidate.ordinal);
  if (
    !("autoSuccessIfCasterSlotGte" in candidate.phase) ||
    candidate.phase.autoSuccessIfCasterSlotGte !== "target_spell_level"
  )
    push("checkAutoSuccess", path);
  if ("onFail" in candidate.phase && candidate.phase.onFail !== undefined)
    push("checkOnFail", path);
}

function inspectOngoingSpellEndCheckPass(
  candidate: OngoingSpellEndPhaseOccurrence,
  push: OngoingSpellEndIssuePush,
): void {
  const effectPath = spellActivationEffectPath(
    candidate.ordinal,
    PositiveInteger(1),
  );
  if (
    !("onPass" in candidate.phase) ||
    candidate.phase.onPass.kind !== "end_ongoing_spells" ||
    !spellMechanicsObjectHasOnlyKeys(candidate.phase.onPass, EFFECT_FIELDS)
  )
    push("checkOnPass", effectPath);
  else if (candidate.phase.onPass.maxSpellLevel !== "contested_spell_level")
    push("checkMaxSpellLevel", effectPath);
}

function inspectOngoingSpellEndCheckCandidate(
  candidate: OngoingSpellEndPhaseOccurrence,
  onlyCandidate: boolean,
  push: OngoingSpellEndIssuePush,
): void {
  inspectOngoingSpellEndCheckShell(candidate, onlyCandidate, push);
  inspectOngoingSpellEndCheckFields(candidate, push);
  inspectOngoingSpellEndCheckOutcomes(candidate, push);
  inspectOngoingSpellEndCheckPass(candidate, push);
}

function inspectOngoingSpellEndCandidates(
  candidates: OngoingSpellEndPhaseCandidates,
  push: OngoingSpellEndIssuePush,
): void {
  for (const candidate of candidates.directCandidates)
    inspectOngoingSpellEndDirectCandidate(
      candidate,
      candidates.directCandidates.length === 1,
      push,
    );
  for (const candidate of candidates.checkCandidates)
    inspectOngoingSpellEndCheckCandidate(
      candidate,
      candidates.checkCandidates.length === 1,
      push,
    );
}

function ongoingSpellEndAbilityCheckDcBase(
  check: OngoingSpellEndPhaseOccurrence | undefined,
): DifficultyClassType | undefined {
  return check?.phase.kind === "ability_check_gate" && check.phase.dc === 10
    ? difficultyClass(check.phase.dc)
    : undefined;
}

type OngoingSpellEndRequiredFacts =
  | {
      readonly tag: "supported";
      readonly direct: OngoingSpellEndPhaseOccurrence;
      readonly check: OngoingSpellEndPhaseOccurrence;
      readonly rangeFeet: ReturnType<typeof movementFeet>;
      readonly abilityCheckDcBase: DifficultyClassType;
    }
  | { readonly tag: "unsupported" };

function ongoingSpellEndRequiredFacts(input: {
  readonly direct: OngoingSpellEndPhaseOccurrence | undefined;
  readonly check: OngoingSpellEndPhaseOccurrence | undefined;
  readonly rangeFeet: ReturnType<typeof movementFeet> | undefined;
}): OngoingSpellEndRequiredFacts {
  if (input.direct === undefined) return { tag: "unsupported" };
  if (input.check === undefined) return { tag: "unsupported" };
  if (input.rangeFeet === undefined) return { tag: "unsupported" };
  const abilityCheckDcBase = ongoingSpellEndAbilityCheckDcBase(input.check);
  if (abilityCheckDcBase === undefined) return { tag: "unsupported" };
  return {
    tag: "supported",
    direct: input.direct,
    check: input.check,
    rangeFeet: input.rangeFeet,
    abilityCheckDcBase,
  };
}
function inspect(source: SpellMechanicsAdmissionSource): Inspection {
  if (!isRepresentation(source.mechanics)) return { tag: "notRepresented" };
  const mechanics = source.mechanics;
  const issues: IssueFact[] = [];
  const push = (
    failedFact: OngoingSpellEndFailedFact,
    mechanicsPath: UnitMechanicsPath,
  ): void => {
    issues.push({ failedFact, mechanicsPath });
  };
  inspectOngoingSpellEndDefinition(mechanics, push);
  const rangeFeet = ongoingSpellEndRangeFeet(mechanics);
  if (rangeFeet === undefined) push("range", spellMechanicsHeaderPath("range"));
  inspectOngoingSpellEndComponents(mechanics, push);
  inspectOngoingSpellEndDuration(mechanics, push);
  inspectOngoingSpellEndCastingTime(mechanics, push);

  const candidates = ongoingSpellEndPhaseCandidates(mechanics);
  inspectOngoingSpellEndPhaseCount(candidates.occurrences, push);
  inspectOngoingSpellEndUnrecognizedPhases(candidates, push);
  inspectOngoingSpellEndMissingPhases(candidates, push);
  inspectOngoingSpellEndDuplicateCandidates(candidates.directCandidates, push);
  inspectOngoingSpellEndDuplicateCandidates(candidates.checkCandidates, push);
  inspectOngoingSpellEndCandidates(candidates, push);
  const { direct, check } = candidates;
  const unsupported = spellProcedureNonEmpty(
    spellUniqueMechanicsIssues(issues),
  );
  if (unsupported !== undefined)
    return { tag: "unsupported", issues: unsupported };
  const required = ongoingSpellEndRequiredFacts({ direct, check, rangeFeet });
  if (required.tag === "unsupported")
    return {
      tag: "unsupported",
      issues: [
        { failedFact: "mechanics", mechanicsPath: spellMechanicsRootPath() },
      ],
    };
  return {
    tag: "parsed",
    facts: {
      ...source.spellDefinitionRuleFacts,
      rangeFeet: required.rangeFeet,
      abilityCheckDcBase: required.abilityCheckDcBase,
    },
    evidence: {
      consumed: [
        spellMechanicsHeaderPath("level"),
        spellMechanicsHeaderPath("school"),
        spellMechanicsHeaderPath("range"),
        spellMechanicsHeaderPath("components"),
        spellMechanicsHeaderPath("duration"),
        spellMechanicsHeaderPath("castingTime"),
        spellMechanicsHeaderPath("family"),
        spellActivationPhasePath(required.direct.ordinal),
        spellActivationAttachmentPath(required.direct.ordinal),
        spellActivationEffectPath(required.direct.ordinal, PositiveInteger(1)),
        spellActivationPhasePath(required.check.ordinal),
        spellActivationAttachmentPath(required.check.ordinal),
        spellActivationEffectPath(required.check.ordinal, PositiveInteger(1)),
      ],
      unowned: [],
    },
  };
}

function admitOngoingSpellEndMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  "ongoingSpellEnd",
  OngoingSpellEndMechanicsFacts,
  OngoingSpellEndInvocation,
  OngoingSpellEndIssue
> {
  return Match.value(inspect(source)).pipe(
    Match.when({ tag: "notRepresented" }, () => ({
      tag: "notRepresented" as const,
    })),
    Match.when({ tag: "unsupported" }, ({ issues }) => ({
      tag: "unsupported" as const,
      issues: spellProcedureMapNonEmpty(
        issues,
        ({ failedFact, mechanicsPath }) => issue(failedFact, mechanicsPath),
      ),
    })),
    Match.when({ tag: "parsed" }, ({ facts, evidence }) => ({
      tag: "supported" as const,
      admitted: {
        binding: "ready" as const,
        procedure: "ongoingSpellEnd" as const,
        facts,
        evidence,
        admit: (
          spell: BattleSpellExecutionSource,
          ctx: SpellAdmissionContext,
        ) => admitOngoingSpellEnd(spell, ctx, facts),
      },
    })),
    Match.exhaustive,
  );
}

function admitOngoingSpellEnd(
  spell: BattleSpellExecutionSource,
  ctx: SpellAdmissionContext,
  facts: OngoingSpellEndMechanicsFacts,
): readonly OngoingSpellEndInvocation[] {
  return leveledSpellInvocationOptions(spell, ctx).flatMap(
    (slot): readonly OngoingSpellEndInvocation[] =>
      Number(slot.spellLevel) < Number(facts.level)
        ? []
        : [
            {
              ...slot.facts,
              procedure: "ongoingSpellEnd",

              actionCost: spellAdmissionActionCost(ctx, "magicAction"),
              rangeFeet: facts.rangeFeet,
              abilityCheckDcBase: facts.abilityCheckDcBase,
            },
          ],
  );
}

function discoverOngoingSpellEndCastAct(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<OngoingSpellEndInvocation>,
): readonly BattleActDiscoveryCandidate[] {
  return [
    {
      subject: {
        tag: "actionSpell",
        actorId,
        procedureRef: invocation.sourceProcedureRef,
        mode: { tag: "cast" },
      },
      initialHoles: [ongoingSpellTargetChoiceHole(state, actorId, invocation)],
    },
  ];
}

const ONGOING_SPELL_TARGET_CHOICE_HOLE_ID = holeId(
  "battle:spell:ongoing-end:target",
);
const ONGOING_SPELL_TARGET_CHOICE_HOLE_INSTANCE = holeInstanceKey(
  "battle:spell:ongoing-end:target",
);

type TrackedDispellableOngoingSpellActiveEffect = Extract<
  BattleActiveEffect,
  {
    readonly kind:
      | "spellObjectContactDamage"
      | "spatialMeleeSpellAttackProxy"
      | SpellOnItsTargetEffect["kind"]
      | "creatureTypeWardedArea"
      | "soundlessArea"
      | "illusoryImage";
  }
>;

/**
 * A spell effect on its target, which Dispel Magic ends there. An effect of one
 * of these kinds without a spell level comes from a potion, which is no spell.
 */
type SpellOnItsTargetEffect = Extract<
  BattleActiveEffect,
  {
    readonly kind: (typeof DISPELLED_EFFECT_KINDS_ON_THEIR_TARGET)[number];
    readonly sourceSpellLevel: BattleSpellEffectLevel;
  }
>;

function isSpellOnItsTarget(
  effect: BattleActiveEffect,
): effect is SpellOnItsTargetEffect {
  return (
    "sourceSpellLevel" in effect &&
    DISPELLED_EFFECT_KINDS_ON_THEIR_TARGET.some((kind) => kind === effect.kind)
  );
}

type SpellEndTargetStateEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "spellEndTargetState" }
>;

/** A charm that also ends when its caster or an ally of the caster does damage. */
type SpellCharmEffect = BattleActiveEffect & ConditionEndedByCastersSide;

type BattleTrackedOngoingSpellOccurrence =
  | {
      readonly kind: "lightEmitter";
      readonly ownerId: CombatantId;
      readonly emitter: BattleTrackedOngoingSpellLightEmitter;
      readonly sourceSpellLevel: BattleSpellEffectLevel;
    }
  | {
      readonly kind: "activeEffect";
      readonly ownerId: CombatantId;
      readonly effect: TrackedDispellableOngoingSpellActiveEffect;
      readonly sourceSpellLevel: BattleSpellEffectLevel;
    }
  | {
      readonly kind: "concentratedTargetBuffWithAftermath";
      readonly ownerId: CombatantId;
      readonly effect: SpellEndTargetStateEffect;
      readonly sourceSpellLevel: BattleSpellEffectLevel;
    }
  | {
      readonly kind: "charm";
      readonly ownerId: CombatantId;
      readonly effect: SpellCharmEffect;
      readonly sourceSpellLevel: BattleSpellEffectLevel;
    };
type MagicSuppressionEmanationOngoingSpellEffectRef = Extract<
  BattleOngoingSpellEffectRef,
  { readonly kind: "magicSuppressionEmanation" }
>;
type OngoingSpellEndDispelException =
  | {
      readonly kind: "magicSuppressionAuraNoEffect";
      readonly effect: MagicSuppressionEmanationOngoingSpellEffectRef;
    }
  | {
      readonly kind: "notException";
    }
  | {
      readonly kind: "invalid";
      readonly message: string;
    };

function ongoingSpellTargetChoiceHole(
  state: BattleState,
  casterId: CombatantId,
  invocation: BattleExecutableSpellInvocation<OngoingSpellEndInvocation>,
): BattleOngoingSpellTargetChoiceHole {
  return {
    holeInstanceKey: ONGOING_SPELL_TARGET_CHOICE_HOLE_INSTANCE,
    holeId: ONGOING_SPELL_TARGET_CHOICE_HOLE_ID,
    kind: "ongoingSpellTargetChoice",
    label: "Ongoing spell target",
    requiresTableSpatialFact: true,
    casterId,
    procedureRef: invocation.sourceProcedureRef,
    rangeFeet: invocation.rangeFeet,
    targetSpatialFactRequest: ongoingSpellTargetFactRequest(
      casterId,
      invocation,
    ),
    choices: ongoingSpellTargetChoices(state, casterId),
  };
}

/** What the table has to confirm of the target, besides which one it is. */
function ongoingSpellTargetFactRequest(
  casterId: CombatantId,
  invocation: BattleExecutableSpellInvocation<OngoingSpellEndInvocation>,
): BattleOngoingSpellTargetChoiceHole["targetSpatialFactRequest"] {
  return {
    kind: "ongoingSpellTargetWithinRange",
    casterId,
    sourceProcedureRef: invocation.sourceProcedureRef,
    rangeFeet: invocation.rangeFeet,
  };
}

function ongoingSpellTargetEquals(
  left: BattleOngoingSpellTarget,
  right: BattleOngoingSpellTarget,
): boolean {
  if (left.kind !== right.kind) return false;
  if (left.kind === "combatant" && right.kind === "combatant") {
    return left.combatantId === right.combatantId;
  }
  if (left.kind === "object" && right.kind === "object") {
    return left.objectId === right.objectId;
  }
  return (
    left.kind === "magicalEffect" &&
    right.kind === "magicalEffect" &&
    ongoingSpellEffectRefEquals(left.effect, right.effect)
  );
}

function ongoingSpellTargetMatchesFact(input: {
  readonly fact: BattleOngoingSpellTargetWithinRangeFact;
  readonly casterId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation<OngoingSpellEndInvocation>;
  readonly target: BattleOngoingSpellTarget;
}): boolean {
  return (
    factAnswersRequest(
      input.fact,
      ongoingSpellTargetFactRequest(input.casterId, input.invocation),
    ) && ongoingSpellTargetEquals(input.fact.target, input.target)
  );
}

/** Why the caster can't target what it chose, or null. */
function ongoingSpellTargetIssue({
  state,
  casterId,
  invocation,
  selection: { target, spatialFacts },
}: {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation<OngoingSpellEndInvocation>;
  readonly selection: NonNullable<
    Extract<SpellFillSet, { readonly tag: "ok" }>["ongoingSpellTarget"]
  >;
}): string | null {
  if (
    !ongoingSpellTargetChoices(state, casterId).some((choice) =>
      ongoingSpellTargetEquals(choice, target),
    )
  ) {
    return "Ongoing spell target must be one of the offered targets.";
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    !spatialFacts.some((fact) =>
      ongoingSpellTargetMatchesFact({ fact, casterId, invocation, target }),
    )
  ) {
    return "Ongoing spell target does not satisfy the selected spell's range.";
  }
  /* v8 ignore stop -- @preserve */
  return matchingTrackedOngoingSpellOccurrences(state, target).every(
    (occurrence) =>
      ongoingSpellOccurrenceIsReachable(state, casterId, occurrence),
  )
    ? null
    : "Nothing passes the barrier around a creature to end a spell on it.";
}

function resolveOngoingSpellEndSpellAct(input: {
  readonly input: SpellProcedureProfileResolveInput<OngoingSpellEndInvocation>["input"];
  readonly actorId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation<OngoingSpellEndInvocation>;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
}): BattleResolutionResult {
  const unrelatedFill = ongoingSpellEndUnrelatedFill(input.fillSet);
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (unrelatedFill !== null) {
    return invalidResult(input.input.state, "invalidFill", unrelatedFill);
  }
  /* v8 ignore stop -- @preserve */
  if (input.fillSet.ongoingSpellTarget === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      ongoingSpellTargetChoiceHole(
        input.input.state,
        input.actorId,
        input.invocation,
      ),
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fillSet.ongoingSpellTarget.holeId !==
    ONGOING_SPELL_TARGET_CHOICE_HOLE_ID
  ) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Ongoing spell target fill must use the selected spell act target hole.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const selectedTarget = input.fillSet.ongoingSpellTarget.target;
  const targetIssue = ongoingSpellTargetIssue({
    state: input.input.state,
    casterId: input.actorId,
    invocation: input.invocation,
    selection: input.fillSet.ongoingSpellTarget,
  });
  if (targetIssue !== null) {
    return invalidResult(input.input.state, "invalidFill", targetIssue);
  }

  const spellCastReactionWindow = maybeOpenSpellCastReactionWindow(
    input,
    selectedTarget.kind === "combatant" ? [selectedTarget.combatantId] : [],
    { kind: "magicAction" },
  );
  if (spellCastReactionWindow !== null) {
    return spellCastReactionWindow;
  }

  const dispelException = ongoingSpellEndDispelException(
    input.input.state,
    selectedTarget,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (dispelException.kind === "invalid") {
    return invalidResult(
      input.input.state,
      "invalidFill",
      dispelException.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (dispelException.kind === "magicSuppressionAuraNoEffect") {
    return resolveOngoingSpellEndDispelException({
      state: input.input.state,
      actorId: input.actorId,
      ...optionalProperty("metamagicApplications", input.metamagicApplications),
      invocation: input.invocation,
      exception: dispelException,
    });
  }

  const targetOccurrences = matchingTrackedOngoingSpellOccurrences(
    input.input.state,
    selectedTarget,
  );
  const casterSlotLevel = Number(
    Match.value(input.invocation.resource).pipe(
      Match.when({ tag: "spellSlot" }, ({ slotLevel }) => slotLevel),
      Match.when({ tag: "spellAccessFreeCast" }, ({ castLevel }) => castLevel),
      Match.when({ tag: "heldItemCharges" }, ({ castLevel }) => castLevel),
      Match.when({ tag: "statBlockAtWill" }, ({ castLevel }) => castLevel),
      Match.when({ tag: "statBlockLimited" }, ({ castLevel }) => castLevel),
      Match.exhaustive,
    ),
  );
  const automaticallyEnded = targetOccurrences.filter(
    (occurrence) =>
      ongoingSpellOccurrenceSourceSpellLevel(occurrence) <= casterSlotLevel,
  );
  const gatedOccurrences = targetOccurrences.filter(
    (occurrence) =>
      ongoingSpellOccurrenceSourceSpellLevel(occurrence) > casterSlotLevel,
  );
  const gatedHoles = gatedOccurrences.map((occurrence) =>
    ongoingSpellEndAbilityCheckHole(
      input.input.state,
      input.actorId,
      input.invocation,
      selectedTarget,
      occurrence,
    ),
  );
  const abilityCheckByHoleId = new Map(
    input.fillSet.ongoingSpellAbilityChecks.map((fill) => [
      fill.holeId,
      {
        ...fill,
        value: abilityCheckValueThatStands(
          abilityCheckValueAfterAcceptedReductions({
            state: input.input.state,
            subject: input.input.subject,
            holeId: fill.holeId,
            value: fill.value,
          }),
        ),
      },
    ]),
  );
  const unknownAbilityCheck = input.fillSet.ongoingSpellAbilityChecks.find(
    (fill) => !gatedHoles.some((hole) => hole.holeId === fill.holeId),
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (unknownAbilityCheck !== undefined) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Ongoing spell ending ability check fill does not match this spell act.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const missingHoles = gatedHoles.filter(
    (hole) => !abilityCheckByHoleId.has(hole.holeId),
  );
  if (isReadonlyArrayNonEmpty(missingHoles)) {
    return needsHolesResult(
      input.input.state,
      input.input.subject,
      missingHoles,
    );
  }

  const successfullyChecked = gatedOccurrences.filter((occurrence) => {
    const hole = ongoingSpellEndAbilityCheckHole(
      input.input.state,
      input.actorId,
      input.invocation,
      selectedTarget,
      occurrence,
    );
    const fill = abilityCheckByHoleId.get(hole.holeId);
    return fill !== undefined && fill.value.total >= Number(hole.dc);
  });
  return settleOngoingSpellEnding({
    state: input.input.state,
    actorId: input.actorId,
    ...optionalProperty("metamagicApplications", input.metamagicApplications),
    invocation: input.invocation,
    endedOccurrences: [...automaticallyEnded, ...successfullyChecked],
  });
}

function settleOngoingSpellEnding(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
  readonly invocation: BattleExecutableSpellInvocation<OngoingSpellEndInvocation>;
  readonly endedOccurrences: readonly BattleTrackedOngoingSpellOccurrence[];
}): BattleResolutionResult {
  const resourced = spendSpellCastResources({
    state: battleWithoutDispelledEffects(input.state, input.endedOccurrences),
    actorId: input.actorId,
    invocation: input.invocation,
    errorState: input.state,
    ...optionalProperty("metamagicApplications", input.metamagicApplications),
  });
  if (resourced.tag === "invalid") return resourced;
  return resolutionFromStateResult({
    tag: "resolved",
    state: battleWithoutDispelledMistCloudForms(
      endDispelledTargetSpells(resourced.state, input.endedOccurrences),
      input.endedOccurrences,
    ),
  });
}

function endDispelledTargetSpells(
  paidState: BattleState,
  endedOccurrences: readonly BattleTrackedOngoingSpellOccurrence[],
): BattleState {
  return endedOccurrences.reduce((state, occurrence) => {
    if (occurrence.kind === "charm") {
      return removeConditionEffectFromTarget(
        state,
        occurrence.ownerId,
        occurrence.effect.effectRef,
      );
    }
    if (occurrence.kind !== "concentratedTargetBuffWithAftermath") {
      return state;
    }
    const source = state.combatants.get(occurrence.effect.sourceCombatantId);
    return sourceConcentratesOnTargetBuff(source, occurrence.effect)
      ? breakBattleConcentration(state, occurrence.effect.sourceCombatantId)
      : state;
  }, paidState);
}

/** The form takes the casting's other effects with it, and can lead to a fall. */
function battleWithoutDispelledMistCloudForms(
  paidState: BattleState,
  endedOccurrences: readonly BattleTrackedOngoingSpellOccurrence[],
): BattleState {
  return endedOccurrences.reduce(
    (state, occurrence) =>
      occurrence.kind === "activeEffect" &&
      occurrence.effect.kind === "mistCloudForm"
        ? battleWithoutMistCloudForm(
            state,
            occurrence.ownerId,
            occurrence.effect,
          )
        : state,
    paidState,
  );
}

function battleWithoutDispelledEffects(
  state: BattleState,
  endedOccurrences: readonly BattleTrackedOngoingSpellOccurrence[],
): BattleState {
  const endedKeys = new Set(
    endedOccurrences.map((occurrence) =>
      ongoingSpellEffectRefKey(ongoingSpellOccurrenceRef(occurrence)),
    ),
  );
  const endedAreaRefs = new Set(
    endedOccurrences.flatMap((occurrence) =>
      occurrence.kind === "activeEffect" ? [occurrence.effect.effectRef] : [],
    ),
  );
  const combatantsWithoutDispelledEffects: ReadonlyMap<
    CombatantId,
    BattleCreatureState
  > = new Map(
    [...state.combatants].map(([combatantId, combatant]) => {
      let removedTrackedEffect = false;
      const activeEffects = combatant.activeEffects.filter((effect) => {
        const linkedAreaEnded =
          effect.kind === "condition" &&
          effect.end.kind === "escape" &&
          effect.end.sourceAreaEffectRef !== undefined &&
          endedAreaRefs.has(effect.end.sourceAreaEffectRef);
        const keep =
          !linkedAreaEnded &&
          (!isTrackedDispellableOngoingSpellActiveEffect(effect) ||
            !endedKeys.has(
              ongoingSpellEffectRefKey(
                ongoingSpellEffectRefForActiveEffect(effect),
              ),
            ));
        if (!keep) {
          removedTrackedEffect = true;
        }
        return keep;
      });
      const nextCombatant = removedTrackedEffect
        ? { ...combatant, activeEffects }
        : combatant;
      return [combatantId, nextCombatant] as const;
    }),
  );
  const concentrationSources = uniqueConcentrationSources(
    endedOccurrences.flatMap((occurrence) =>
      occurrence.kind === "activeEffect" &&
      occurrence.effect.expiresAt.kind === "concentration"
        ? [
            {
              sourceCombatantId: occurrence.effect.sourceCombatantId,
              sourceProcedureRef: occurrence.effect.sourceProcedureRef,
            },
          ]
        : [],
    ),
  );
  const combatants = concentrationSources.reduce<
    ReadonlyMap<CombatantId, BattleCreatureState>
  >(
    (currentCombatants, source) =>
      combatantsAfterConcentrationSpellEffectsEndedIfNoEffects(
        currentCombatants,
        source,
      ),
    combatantsWithoutDispelledEffects,
  );
  return {
    ...state,
    combatants,
    lightEmitters: state.lightEmitters.filter(
      (emitter) =>
        !(
          isTrackedOngoingSpellLightEmitter(emitter) &&
          endedKeys.has(
            ongoingSpellEffectRefKey(ongoingSpellEffectRefForEmitter(emitter)),
          )
        ),
    ),
  };
}

function ongoingSpellEndDispelException(
  state: BattleState,
  target: BattleOngoingSpellTarget,
): OngoingSpellEndDispelException {
  if (target.kind !== "magicalEffect") {
    return { kind: "notException" };
  }
  if (target.effect.kind !== "magicSuppressionEmanation") {
    return { kind: "notException" };
  }
  return activeMagicSuppressionAuraMatchesTarget(state, target.effect)
    ? {
        kind: "magicSuppressionAuraNoEffect",
        effect: target.effect,
      }
    : {
        kind: "invalid",
        message:
          "Ongoing-spell ending suppression target must reference an active aura.",
      };
}

function activeMagicSuppressionAuraMatchesTarget(
  state: BattleState,
  target: MagicSuppressionEmanationOngoingSpellEffectRef,
): boolean {
  const source = state.combatants.get(target.sourceCombatantId);
  const effect = source?.activeEffects.find(
    (candidate) => candidate.effectRef === target.effectRef,
  );
  return (
    effect?.kind === "magicSuppressionEmanation" &&
    effect.areaId === target.areaId &&
    effect.sourceCombatantId === target.sourceCombatantId
  );
}

function resolveOngoingSpellEndDispelException(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
  readonly invocation: BattleExecutableSpellInvocation<OngoingSpellEndInvocation>;
  readonly exception: Extract<
    OngoingSpellEndDispelException,
    { readonly kind: "magicSuppressionAuraNoEffect" }
  >;
}): BattleResolutionResult {
  const resourced = spendSpellCastResources({
    state: input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    errorState: input.state,
    ...optionalProperty("metamagicApplications", input.metamagicApplications),
  });
  return resolutionFromStateResult(resourced);
}

function ongoingSpellEndAbilityCheckHole(
  state: BattleState,
  casterId: CombatantId,
  invocation: BattleExecutableSpellInvocation<OngoingSpellEndInvocation>,
  target: BattleOngoingSpellTarget,
  occurrence: BattleTrackedOngoingSpellOccurrence,
): BattleSpellcastingAbilityCheckHole {
  const effect = ongoingSpellOccurrenceRef(occurrence);
  const contestedSpellLevel =
    ongoingSpellOccurrenceSourceSpellLevel(occurrence);
  const dc = difficultyClass(
    Number(invocation.abilityCheckDcBase) + contestedSpellLevel,
  );
  const checkedTarget = Match.value(target).pipe(
    Match.discriminatorsExhaustive("kind")({
      magicalEffect: () => ({
        target: { kind: "magicalEffect" as const, effect },
      }),
      combatant: (combatantTarget) => ({
        target: combatantTarget,
        checkedOccurrence: {
          ownerId: occurrence.ownerId,
          effect,
        },
      }),
      object: (objectTarget) => ({
        target: objectTarget,
        checkedOccurrence: {
          ownerId: occurrence.ownerId,
          effect,
        },
      }),
    }),
  );
  return {
    holeInstanceKey: holeInstanceKey(
      `battle:spell:ongoing-end:check:${ongoingSpellEffectRefKey(effect)}`,
    ),
    holeId: holeId(
      `battle:spell:ongoing-end:check:${ongoingSpellEffectRefKey(effect)}`,
    ),
    kind: "spellcastingAbilityCheck",
    ...(frightenedRollHasDisadvantage(
      state,
      casterId,
      holeId(
        `battle:spell:ongoing-end:check:${ongoingSpellEffectRefKey(effect)}`,
      ),
    )
      ? { rollMode: "disadvantage" as const }
      : {}),
    label: `Spellcasting ability check (DC ${dc})`,
    dc,
    // A spellcasting ability check uses no skill, so only a roll modifier
    // for every ability check reaches it.
    ...abilityCheckD20RollModifierHoleField(
      state,
      state.combatants.get(casterId),
    ),
    spellcastingAbilityCheck: {
      casterId,
      sourceProcedureRef: invocation.sourceProcedureRef,
      contestedSpellLevel,
      ...checkedTarget,
    },
  };
}

/**
 * Whether the caster reaches an effect on a creature. Only the barrier itself
 * is within reach of a caster on its other side; the table rules on what isn't
 * on a creature.
 */
function effectOnCreatureIsReachable(
  state: BattleState,
  casterId: CombatantId,
  ownerId: CombatantId,
  effect: BattleActiveEffect,
): boolean {
  return (
    !spellIsAwayWithItsTarget(state, ownerId, effect) &&
    (effect.kind === "spellObjectContactDamage" ||
      effect.kind === "spatialMeleeSpellAttackProxy" ||
      !barrierSeparates(state, casterId, ownerId) ||
      (isEnclosingBarrierEffect(effect) &&
        !combatantIsEnclosed(state, casterId)))
  );
}

function emitterIsReachable(
  state: BattleState,
  casterId: CombatantId,
  emitter: BattleTrackedOngoingSpellLightEmitter,
): boolean {
  const { attachment } = emitter;
  return (
    !emitterIsAwayWithItsBearer(state, emitter) &&
    (attachment.kind !== "combatant" ||
      !barrierSeparates(state, casterId, attachment.combatantId))
  );
}

function ongoingSpellOccurrenceIsReachable(
  state: BattleState,
  casterId: CombatantId,
  occurrence: BattleTrackedOngoingSpellOccurrence,
): boolean {
  return occurrence.kind === "lightEmitter"
    ? emitterIsReachable(state, casterId, occurrence.emitter)
    : effectOnCreatureIsReachable(
        state,
        casterId,
        occurrence.ownerId,
        occurrence.effect,
      );
}

function ongoingSpellTargetChoices(
  state: BattleState,
  casterId: CombatantId,
): readonly BattleOngoingSpellTarget[] {
  const choices: BattleOngoingSpellTarget[] = combatantIdsReachableBy(
    state,
    casterId,
  ).map((combatantId) => ({
    kind: "combatant" as const,
    combatantId,
  }));
  const emitters = state.lightEmitters
    .filter(isTrackedOngoingSpellLightEmitter)
    .filter((emitter) => emitterIsReachable(state, casterId, emitter));
  for (const emitter of emitters) {
    if (emitter.attachment.kind === "object") {
      pushUniqueOngoingSpellTarget(choices, {
        kind: "object",
        objectId: emitter.attachment.objectId,
      });
    }
    pushUniqueOngoingSpellTarget(choices, {
      kind: "magicalEffect",
      effect: ongoingSpellEffectRefForEmitter(emitter),
    });
  }
  for (const combatant of state.combatants.values()) {
    const { combatantId } = combatant;
    const effects = combatant.activeEffects.filter((effect) =>
      effectOnCreatureIsReachable(state, casterId, combatantId, effect),
    );
    for (const effect of effects) {
      for (const target of activeEffectOngoingSpellTargets(
        state,
        combatant.combatantId,
        effect,
      )) {
        pushUniqueOngoingSpellTarget(choices, target);
      }
    }
  }
  return choices;
}

/**
 * Dispel Magic can't reach a spell on a creature that isn't on the battlefield,
 * as it can't reach the creature (ASSUMPTIONS.md A119 and A173). What a
 * creature's spell left on an object or as a weapon stays in reach.
 */
function spellIsAwayWithItsTarget(
  state: BattleState,
  targetId: CombatantId,
  effect: BattleActiveEffect,
): boolean {
  return (
    (effect.kind === "spellEndTargetState" ||
      isSpellCharmEffect(effect) ||
      isSpellOnItsTarget(effect)) &&
    combatantOnBattlefield(state, targetId) === undefined
  );
}

function emitterIsAwayWithItsBearer(
  state: BattleState,
  { attachment }: BattleTrackedOngoingSpellLightEmitter,
): boolean {
  return (
    attachment.kind === "combatant" &&
    combatantOnBattlefield(state, attachment.combatantId) === undefined
  );
}

function activeEffectOngoingSpellTargets(
  state: BattleState,
  ownerId: CombatantId,
  effect: BattleActiveEffect,
): readonly BattleOngoingSpellTarget[] {
  if (effect.kind === "magicSuppressionEmanation") {
    return [
      {
        kind: "magicalEffect",
        effect: ongoingSpellEffectRefForMagicSuppressionEmanation(effect),
      },
    ];
  }
  if (spellIsAwayWithItsTarget(state, ownerId, effect)) return [];
  if (effect.kind === "spellEndTargetState" || isSpellCharmEffect(effect)) {
    return matchingSpellOnCombatantOccurrences(state, ownerId, effect, {
      kind: "combatant",
      combatantId: ownerId,
    }).map((occurrence) => ({
      kind: "magicalEffect",
      effect: ongoingSpellOccurrenceRef(occurrence),
    }));
  }
  if (!isTrackedDispellableOngoingSpellActiveEffect(effect)) return [];
  const targetedEffect = {
    kind: "magicalEffect",
    effect: ongoingSpellEffectRefForActiveEffect(effect),
  } satisfies BattleOngoingSpellTarget;
  if (effect.kind === "spellObjectContactDamage")
    return [{ kind: "object", objectId: effect.objectId }, targetedEffect];
  // The creature it is on is a choice already, if the caster reaches it.
  return [targetedEffect];
}

function matchingTrackedOngoingSpellOccurrences(
  state: BattleState,
  target: BattleOngoingSpellTarget,
): readonly BattleTrackedOngoingSpellOccurrence[] {
  const lightEmitters = state.lightEmitters.flatMap((emitter) =>
    isTrackedOngoingSpellLightEmitter(emitter) &&
    spellLightEmitterMatchesOngoingTarget(emitter, target)
      ? [...state.combatants.values()].flatMap((combatant) =>
          battleEffectExecutionRefBelongsToScope(
            emitter.effectRef,
            trueFormOrigin(combatant).execution.scopeRef,
          )
            ? [
                {
                  kind: "lightEmitter" as const,
                  ownerId: combatant.combatantId,
                  emitter,
                  sourceSpellLevel: emitter.sourceSpellLevel,
                },
              ]
            : [],
        )
      : [],
  );
  const activeEffects = [...state.combatants.values()].flatMap((combatant) =>
    combatant.activeEffects.flatMap(
      (effect): BattleTrackedOngoingSpellOccurrence[] => {
        if (
          effect.kind === "spellEndTargetState" ||
          isSpellCharmEffect(effect)
        ) {
          return matchingSpellOnCombatantOccurrences(
            state,
            combatant.combatantId,
            effect,
            target,
          );
        }
        const occurrence = matchingTrackedOngoingSpellActiveEffectOccurrence(
          combatant,
          effect,
          target,
        );
        return occurrence === undefined ? [] : [occurrence];
      },
    ),
  );
  return [...lightEmitters, ...activeEffects];
}

/** A spell that ends as a whole on its creature, if this target reaches it. */
function matchingSpellOnCombatantOccurrences(
  state: BattleState,
  ownerId: CombatantId,
  effect: SpellEndTargetStateEffect | SpellCharmEffect,
  target: BattleOngoingSpellTarget,
): BattleTrackedOngoingSpellOccurrence[] {
  if (!spellOnCombatantMatchesTarget(ownerId, effect, target)) return [];
  if (effect.kind === "condition") {
    const sourceSpellLevel = spellCharmSourceSpellLevel(state, effect);
    return sourceSpellLevel === undefined
      ? []
      : [{ kind: "charm", ownerId, effect, sourceSpellLevel }];
  }
  const source = concentratedTargetBuffWithAftermathSource(state, effect);
  return source === undefined
    ? []
    : [
        {
          kind: "concentratedTargetBuffWithAftermath",
          ownerId,
          effect,
          sourceSpellLevel: spellInvocationEffectiveSpellLevel(source),
        },
      ];
}

function isSpellCharmEffect(
  effect: BattleActiveEffect,
): effect is SpellCharmEffect {
  return (
    isConditionEndedByCastersSide(effect) && givesCondition(effect, "charmed")
  );
}

function spellCharmSourceSpellLevel(
  state: BattleState,
  effect: SpellCharmEffect,
): BattleSpellEffectLevel | undefined {
  const caster = state.combatants.get(effect.sourceCombatantId);
  const source =
    caster === undefined
      ? undefined
      : creatureRetainedSpellProcedureExecution(
          caster,
          effect.sourceProcedureRef,
        );
  return source?.procedure === "saveGatedCondition"
    ? spellInvocationEffectiveSpellLevel(source)
    : undefined;
}

function spellOnCombatantMatchesTarget(
  ownerId: CombatantId,
  effect: SpellEndTargetStateEffect | SpellCharmEffect,
  target: BattleOngoingSpellTarget,
): boolean {
  return Match.value(target).pipe(
    Match.discriminatorsExhaustive("kind")({
      combatant: ({ combatantId }) => ownerId === combatantId,
      magicalEffect: ({ effect: targetEffect }) =>
        ongoingSpellEffectRefEquals(
          ongoingSpellEffectRefForActiveEffect(effect),
          targetEffect,
        ),
      object: () => false,
    }),
  );
}

function sourceConcentratesOnTargetBuff(
  source: BattleCreatureState | undefined,
  effect: SpellEndTargetStateEffect,
): source is BattleCreatureState {
  return (
    effect.expiresAt.kind === "concentration" &&
    source?.concentration?.effectKind === "spellEffect" &&
    source.concentration.sourceProcedureRef === effect.sourceProcedureRef
  );
}

function concentratedTargetBuffWithAftermathSource(
  state: BattleState,
  effect: SpellEndTargetStateEffect,
) {
  const caster = state.combatants.get(effect.sourceCombatantId);
  if (caster === undefined) return undefined;
  const origin = trueFormOrigin(caster);
  if (
    !sourceConcentratesOnTargetBuff(caster, effect) ||
    origin.kind !== "character"
  )
    return undefined;
  const source = characterRetainedSpellProcedureExecution(
    origin.execution,
    effect.sourceProcedureRef,
  );
  return source?.procedure === "compositeTargetBuffWithAftermath"
    ? source
    : undefined;
}

function matchingTrackedOngoingSpellActiveEffectOccurrence(
  combatant: BattleCreatureState,
  effect: BattleActiveEffect,
  target: BattleOngoingSpellTarget,
):
  | Extract<
      BattleTrackedOngoingSpellOccurrence,
      { readonly kind: "activeEffect" }
    >
  | undefined {
  if (
    !activeEffectMatchesOngoingSpellTarget(
      combatant.combatantId,
      effect,
      target,
    )
  ) {
    return undefined;
  }
  const sourceSpellLevel = trackedActiveEffectSourceSpellLevel(
    combatant,
    effect,
  );
  if (sourceSpellLevel === undefined) return undefined;
  return {
    kind: "activeEffect",
    ownerId: combatant.combatantId,
    effect,
    sourceSpellLevel,
  };
}

function trackedActiveEffectSourceSpellLevel(
  combatant: BattleCreatureState,
  effect: TrackedDispellableOngoingSpellActiveEffect,
): BattleSpellEffectLevel | undefined {
  if (
    isSpellOnItsTarget(effect) ||
    effect.kind === "creatureTypeWardedArea" ||
    effect.kind === "soundlessArea" ||
    effect.kind === "illusoryImage"
  ) {
    return effect.sourceSpellLevel;
  }
  return retainedCastingSpellLevel(combatant, effect);
}

/** The level of the casting its own character caster still retains. */
function retainedCastingSpellLevel(
  combatant: BattleCreatureState,
  effect: TrackedDispellableOngoingSpellActiveEffect,
): BattleSpellEffectLevel | undefined {
  const origin = trueFormOrigin(combatant);
  if (origin.kind !== "character") return undefined;
  if (effect.sourceCombatantId !== combatant.combatantId) return undefined;
  const source = characterRetainedSpellProcedureExecution(
    origin.execution,
    effect.sourceProcedureRef,
  );
  if (source === undefined) return undefined;
  if (
    source.procedure !== "objectContactDamage" &&
    (source.procedure !== "spatialMeleeSpellAttackProxy" ||
      source.operation !== "createAndAttack")
  ) {
    return undefined;
  }
  return spellInvocationEffectiveSpellLevel(source);
}

function activeEffectMatchesOngoingSpellTarget(
  ownerId: CombatantId,
  effect: BattleActiveEffect,
  target: BattleOngoingSpellTarget,
): effect is TrackedDispellableOngoingSpellActiveEffect {
  return (
    isTrackedDispellableOngoingSpellActiveEffect(effect) &&
    dispellableActiveEffectMatchesOngoingTarget(ownerId, effect, target)
  );
}

function spellLightEmitterMatchesOngoingTarget(
  emitter: BattleTrackedOngoingSpellLightEmitter,
  target: BattleOngoingSpellTarget,
): boolean {
  if (target.kind === "magicalEffect") {
    return ongoingSpellEffectRefEquals(
      ongoingSpellEffectRefForEmitter(emitter),
      target.effect,
    );
  }
  if (target.kind === "combatant") {
    return (
      emitter.attachment.kind === "combatant" &&
      emitter.attachment.combatantId === target.combatantId
    );
  }
  return (
    emitter.attachment.kind === "object" &&
    emitter.attachment.objectId === target.objectId
  );
}

function dispellableActiveEffectMatchesOngoingTarget(
  ownerId: CombatantId,
  effect: TrackedDispellableOngoingSpellActiveEffect,
  target: BattleOngoingSpellTarget,
): boolean {
  if (target.kind === "magicalEffect") {
    return ongoingSpellEffectRefEquals(
      ongoingSpellEffectRefForActiveEffect(effect),
      target.effect,
    );
  }
  if (target.kind === "combatant") {
    return isSpellOnItsTarget(effect) && target.combatantId === ownerId;
  }
  return effect.kind === "spellObjectContactDamage"
    ? effect.objectId === target.objectId
    : false;
}

function ongoingSpellEndUnrelatedFill(
  fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>,
): string | null {
  return fillSet.targetId !== undefined ||
    fillSet.objectTarget !== undefined ||
    fillSet.objectContactTargets !== undefined ||
    fillSet.objectContactSavingThrowOutcome !== undefined ||
    fillSet.objectDropResolution !== undefined ||
    fillSet.targetSpatialFacts.length > 0 ||
    fillSet.targetAllocation !== undefined ||
    fillSet.targetList !== undefined ||
    fillSet.attackSequencePartFills.some(
      (part) =>
        part.target !== undefined ||
        part.attackRoll !== undefined ||
        part.duplicateHitInterceptionRoll !== undefined ||
        part.damageRoll !== undefined,
    ) ||
    fillSet.attackRoll !== undefined ||
    fillSet.savingThrowOutcomes !== undefined ||
    fillSet.skillChoice !== undefined ||
    fillSet.targetAbilityChoices !== undefined ||
    fillSet.abilityChoice !== undefined ||
    fillSet.temporaryAbilityCheckRollModeActiveEffectCount !== undefined ||
    fillSet.compelledBehaviorOptionChoice !== undefined ||
    fillSet.selfTransformationModeChoice !== undefined ||
    fillSet.conditionChoice !== undefined ||
    fillSet.areaChoice !== undefined ||
    fillSet.movableLightPlacement !== undefined ||
    fillSet.damageTypeChoice !== undefined ||
    fillSet.concentrationSavingThrows.length > 0 ||
    fillSet.saveGatedConditionWithRepeatDamageRepeatSaves.length > 0 ||
    fillSet.damageDispositions.length > 0 ||
    fillSet.damageRoll !== undefined ||
    fillSet.duplicateHitInterceptionRoll !== undefined ||
    fillSet.movement !== undefined ||
    fillSet.spellDamageReductionRolls.length > 0 ||
    fillSet.attackBurstDamageRoll !== undefined ||
    fillSet.healingRoll !== undefined
    ? "Ongoing spell ending uses only an ongoing spell target fill and spellcasting ability check fills."
    : null;
}

function pushUniqueOngoingSpellTarget(
  targets: BattleOngoingSpellTarget[],
  target: BattleOngoingSpellTarget,
): void {
  if (
    !targets.some((candidate) => ongoingSpellTargetEquals(candidate, target))
  ) {
    targets.push(target);
  }
}

function isTrackedDispellableOngoingSpellActiveEffect(
  effect: BattleActiveEffect,
): effect is TrackedDispellableOngoingSpellActiveEffect {
  return (
    effect.kind === "spellObjectContactDamage" ||
    effect.kind === "spatialMeleeSpellAttackProxy" ||
    isSpellOnItsTarget(effect) ||
    effect.kind === "creatureTypeWardedArea" ||
    effect.kind === "soundlessArea" ||
    effect.kind === "illusoryImage"
  );
}

function ongoingSpellOccurrenceRef(
  occurrence: BattleTrackedOngoingSpellOccurrence,
): BattleOngoingSpellOccurrenceRef {
  return occurrence.kind === "lightEmitter"
    ? ongoingSpellEffectRefForEmitter(occurrence.emitter)
    : ongoingSpellEffectRefForActiveEffect(occurrence.effect);
}

function ongoingSpellOccurrenceSourceSpellLevel(
  occurrence: BattleTrackedOngoingSpellOccurrence,
): BattleSpellEffectLevel {
  return occurrence.sourceSpellLevel;
}

function uniqueConcentrationSources(
  sources: readonly {
    readonly sourceCombatantId: CombatantId;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
  }[],
): readonly {
  readonly sourceCombatantId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
}[] {
  const unique: (typeof sources)[number][] = [];
  for (const source of sources) {
    const alreadyTracked = unique.some(
      (tracked) =>
        tracked.sourceCombatantId === source.sourceCombatantId &&
        tracked.sourceProcedureRef === source.sourceProcedureRef,
    );
    if (!alreadyTracked) {
      unique.push(source);
    }
  }
  return unique;
}

const OngoingSpellEndInvocationSchema = spellProcedureExecutionSchema(
  Schema.Struct({
    access: LeveledSpellAccessSchema,
    resource: LeveledSpellInvocationResourceSchema,
    procedure: Schema.Literal("ongoingSpellEnd"),
    spellRuleFacts: SpellRuleExecutionFactsSchema,
    actionCost: Schema.Literal("magicAction"),
    rangeFeet: MovementFeet,
    abilityCheckDcBase: DifficultyClass,
  }),
);
export const ongoingSpellEndProfile = {
  procedure: "ongoingSpellEnd",
  executionSchema: OngoingSpellEndInvocationSchema,
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "unused",
  }),
  admitMechanics: admitOngoingSpellEndMechanics,
  discoverCastAct: discoverOngoingSpellEndCastAct,
  resolve: resolveOngoingSpellEndSpellAct,
} satisfies SpellProcedureDeclaration<
  "ongoingSpellEnd",
  OngoingSpellEndInvocation,
  OngoingSpellEndMechanicsFacts,
  OngoingSpellEndIssue
>;
