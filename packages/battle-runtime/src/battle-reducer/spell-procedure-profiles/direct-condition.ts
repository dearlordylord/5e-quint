// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-SPELL-INVOCATION-SELF-ONLY-AT-WILL-CONDITION-001
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SPELL_INVOCATION_RESTRICTED_SELF_ONLY_AT_WILL_CONDITION
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.spell-invocation.restricted-self-only-at-will-condition
import { leveledSpellInvocationOptions } from "./profile.ts";
import { spellAdmissionActionCost } from "./profile.ts";

import {
  actionSpellCastCandidate,
  actionSpellCastCandidatesForTargetHole,
} from "../spell-cast-candidate.ts";
import { fillsBelongToSpellCastHoles } from "../fill-hole-protocol.ts";
import { invalidResult } from "../result-helpers.ts";
import type {
  BattleSpellExecutionSource,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-direct-condition
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-glyph-stored-concentration-full-duration
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DIRECT_CONDITION_LIFECYCLE
//
// The directCondition Spell Procedure Profile: a prepared Magic Action spell
// that applies a spell-owned condition to touched creature targets for a
// Concentration duration. The spell either ends early when a target acts
// (attacks, deals damage or casts a spell) or lasts until the duration ends.

import { ElapsedTimeTicksSchema } from "@dnd/shared-algebras/elapsed-time-algebra";
import type { SpellLevel, SpellMechanics } from "@dnd/surface/surface/types";

import {
  type BattleActDiscoveryCandidate,
  type BattleExecutableSpellInvocation,
  type BattleResolutionResult,
  type BattleState,
} from "../../battle-state-execution.ts";
import { snapshotBattle } from "../interrupt-execution.ts";
import { CombatantId } from "../../identity.ts";
import { applyDirectConditionSpellEffects } from "../direct-condition-lifecycle.ts";

import { selectSpellTargetList } from "../spell-target-list-selection.ts";
import {
  maybeOpenConfiguredSpellCastReactionWindow,
  spendConfiguredSpellCastResources,
} from "../spell-active-effect-resolution.ts";
import {
  attachmentValueHasOnlyKeys,
  sameStringSet,
  targetSelectionHasOnlyKeys,
  targetSelectionFromAttachment,
} from "../spells-execution-facts.ts";
import { spellTargetListHole } from "../spells-targeting.ts";
import type {
  SpellAdmissionContext,
  SpellProcedureDeclaration,
  SpellProcedureProfileResolveInput,
} from "./profile.ts";
import { Schema } from "effect";
import { BattleEffectOccurrenceTemplateSchemaFields } from "../../active-effect/template-codec.ts";
import {
  SpellRuleExecutionFactsSchema,
  spellProcedureExecutionSchema,
} from "./profile.ts";
import type { SpellDefinitionRuleFacts } from "../../procedure-execution/spell-rule-facts.ts";
import {
  spellConsumedMaterialEvidencePaths,
  spellDurationEvidencePaths,
  isSpellCanonicalDurationValue,
  spellDurationTicksFromCanonicalValue,
  spellMechanicsObjectHasOnlyKeys,
  spellProcedureHasCompleteSignature,
  spellProcedureNonEmpty,
  spellTouchRangeFeet,
  spellUniqueMechanicsIssues,
  type SpellCanonicalDurationValue,
  type SpellMechanicsAdmissionSource,
  type SpellProcedureMechanicsEvidence,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";
import {
  spellActivationAttachmentPath,
  spellActivationEffectPath,
  spellActivationPhasePath,
  spellDurationExtensionPath,
  spellDurationEndingPath,
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellMechanicsRootPath,
  type SpellMechanicsBranchPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
import {
  PositiveInteger,
  spellSlotLevel,
  type PositiveInteger as PositiveIntegerType,
  type SpellSlotLevel,
} from "@dnd/shared/types";
import {
  MovementFeet,
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
} from "../codec-building-blocks.ts";

type DirectConditionResolveInput =
  SpellProcedureProfileResolveInput<DirectConditionInvocation>;

type DirectConditionInvocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: "directCondition" }
>;
type DirectConditionTargetSelection = Exclude<
  ReturnType<typeof targetSelectionFromAttachment>,
  null
>;
type DirectConditionChooseUpToSelection = Extract<
  DirectConditionTargetSelection,
  { readonly mode: "choose_up_to" }
>;
type DirectConditionLinearCountSource = Extract<
  DirectConditionChooseUpToSelection["count"],
  { readonly kind: "linear" }
>;
type DirectConditionTargetCount =
  | PositiveIntegerType
  | {
      readonly kind: "linear";
      readonly base: PositiveIntegerType;
      readonly perSlotAboveBase: PositiveIntegerType;
      readonly baseLevel: SpellSlotLevel;
    };
type DirectConditionRange = Extract<
  SpellDefinitionRuleFacts["range"],
  { readonly kind: "touch" }
>;
type DirectConditionActivationMechanics = Extract<
  SpellMechanics,
  { readonly family: "activation" }
>;
type DirectConditionPhase = Extract<
  DirectConditionActivationMechanics["phases"][number],
  { readonly kind: "direct" }
>;
type DirectConditionCastingTime = Extract<
  DirectConditionActivationMechanics["castingTime"],
  { readonly kind: "action" }
>;
type DirectConditionConcentrationDuration = Extract<
  SpellDefinitionRuleFacts["duration"],
  { readonly kind: "concentration" }
>;
type DirectConditionDuration = DirectConditionConcentrationDuration & {
  readonly upTo: SpellCanonicalDurationValue & {
    readonly unit: "hour" | "minute";
    readonly amount: 1;
  };
};
type DirectConditionEnd = DirectConditionInvocation["activeEffect"]["end"];
type DirectConditionEarlyEndKind =
  (typeof DIRECT_CONDITION_EARLY_END_KINDS)[number];
/** The closed spell shape that goes with each way the condition can end. */
type DirectConditionSpellShape = {
  readonly end: DirectConditionEnd;
  readonly earlyEndKinds: readonly DirectConditionEarlyEndKind[];
  readonly level: SpellLevel;
  readonly hasMaterial: boolean;
  readonly durationUnit: DirectConditionDuration["upTo"]["unit"];
  readonly targetSelectionMode: "choose_up_to" | "one";
};
type DirectConditionDurationEnding = NonNullable<
  DirectConditionDuration["earlyEnd"]
>[number];
type DirectConditionAppliedCondition = Extract<
  DirectConditionInvocation["activeEffect"],
  { readonly kind: "condition" }
>["conditions"][number];
type DirectConditionMechanicsFacts = Omit<
  SpellDefinitionRuleFacts,
  "range" | "duration"
> & {
  readonly range: DirectConditionRange;
  readonly duration: DirectConditionDuration;
  readonly targetCount: DirectConditionTargetCount;
  readonly condition: DirectConditionAppliedCondition;
  readonly end: DirectConditionEnd;
};

const DIRECT_CONDITION_EARLY_END_KINDS = [
  "target_makes_attack_roll",
  "target_deals_damage",
  "target_casts_spell",
] as const;
const DIRECT_CONDITION_ENDED_BY_TARGET_ACTION = {
  end: { kind: "targetAction" },
  earlyEndKinds: DIRECT_CONDITION_EARLY_END_KINDS,
  level: 2,
  hasMaterial: true,
  durationUnit: "hour",
  targetSelectionMode: "choose_up_to",
} as const satisfies DirectConditionSpellShape;
const DIRECT_CONDITION_ENDED_BY_EXPIRY = {
  end: { kind: "expiry" },
  earlyEndKinds: [],
  level: 4,
  hasMaterial: false,
  durationUnit: "minute",
  targetSelectionMode: "one",
} as const satisfies DirectConditionSpellShape;

const DIRECT_CONDITION_SUPPORTED_SELECTION_KEYS = [
  "mode",
  "count",
  "targetKinds",
] as const;
const DIRECT_CONDITION_TARGET_ATTACHMENT_KEYS = ["kind", "selection"] as const;
const DIRECT_CONDITION_MAX_TOLERATED_REPRESENTATION_MISMATCHES = 1;
const DIRECT_CONDITION_ROOT_KEYS = [
  "level",
  "school",
  "range",
  "components",
  "duration",
  "castingTime",
  "family",
  "phases",
] as const satisfies ReadonlyArray<keyof DirectConditionActivationMechanics>;
const DIRECT_CONDITION_CASTING_TIME_KEYS = [
  "kind",
] as const satisfies ReadonlyArray<keyof DirectConditionCastingTime>;
const DIRECT_CONDITION_RANGE_KEYS = ["kind"] as const satisfies ReadonlyArray<
  keyof DirectConditionRange
>;
const DIRECT_CONDITION_COMPONENT_KEYS = [
  "v",
  "s",
  "m",
] as const satisfies ReadonlyArray<keyof SpellMechanics["components"]>;
const DIRECT_CONDITION_DURATION_KEYS = [
  "kind",
  "upTo",
  "earlyEnd",
  "permanentIfMaintainedFull",
] as const satisfies ReadonlyArray<keyof DirectConditionDuration>;
const DIRECT_CONDITION_DURATION_VALUE_KEYS = [
  "amount",
  "unit",
  "upcastTiers",
] as const satisfies ReadonlyArray<keyof DirectConditionDuration["upTo"]>;
const DIRECT_CONDITION_DURATION_END_KEYS = [
  "kind",
] as const satisfies ReadonlyArray<keyof DirectConditionDurationEnding>;

/** The shape whose header facts the mechanics fit best. */
function directConditionSpellShape(
  mechanics: DirectConditionActivationMechanics,
): DirectConditionSpellShape {
  return directConditionRepresentationMismatchCount(
    mechanics,
    DIRECT_CONDITION_ENDED_BY_EXPIRY,
  ) <
    directConditionRepresentationMismatchCount(
      mechanics,
      DIRECT_CONDITION_ENDED_BY_TARGET_ACTION,
    )
    ? DIRECT_CONDITION_ENDED_BY_EXPIRY
    : DIRECT_CONDITION_ENDED_BY_TARGET_ACTION;
}

function directConditionRepresentationMismatchCount(
  mechanics: DirectConditionActivationMechanics,
  shape: DirectConditionSpellShape,
): number {
  return [
    directConditionRootIsClosed(mechanics),
    mechanics.level === shape.level,
    mechanics.school === "illusion",
    directConditionComponentsAreSupported(mechanics.components, shape),
    directConditionCastingTimeIsSupported(mechanics.castingTime),
    directConditionRangeIsSupported(mechanics.range),
    directConditionDurationIsSupported(mechanics.duration, shape),
  ].filter((matches) => !matches).length;
}

function directConditionSupportedTargetCount(
  selection: DirectConditionTargetSelection | null,
  shape: DirectConditionSpellShape,
): DirectConditionTargetCount | null {
  if (selection === null) return null;
  if (selection.mode !== shape.targetSelectionMode) return null;
  if (
    !targetSelectionHasOnlyKeys(
      selection,
      DIRECT_CONDITION_SUPPORTED_SELECTION_KEYS,
    )
  )
    return null;
  if (!sameStringSet(selection.targetKinds ?? ["creature"], ["creature"]))
    return null;
  return selection.mode === "one"
    ? PositiveInteger(1)
    : directConditionAuthoredTargetCount(selection.count);
}

function directConditionAuthoredTargetCount(
  count: DirectConditionChooseUpToSelection["count"],
): DirectConditionTargetCount | null {
  if (!directConditionCountIsSupported(count)) return null;
  return typeof count === "number"
    ? PositiveInteger(count)
    : {
        ...count,
        base: PositiveInteger(count.base),
        perSlotAboveBase: PositiveInteger(count.perSlotAboveBase),
        baseLevel: spellSlotLevel(count.baseLevel),
      };
}

function directConditionCountIsSupported(
  count: DirectConditionChooseUpToSelection["count"],
): count is number | DirectConditionLinearCountSource {
  return typeof count === "number" || count.kind === "linear";
}

function directConditionTargetCountForSlot(
  count: DirectConditionTargetCount,
  slotLevel: SpellSlotLevel,
): PositiveIntegerType {
  if (typeof count === "number") return count;
  return PositiveInteger(
    Number(count.base) +
      Math.max(0, Number(slotLevel) - Number(count.baseLevel)) *
        Number(count.perSlotAboveBase),
  );
}

function directConditionRootIsClosed(
  mechanics: DirectConditionActivationMechanics,
): boolean {
  return spellMechanicsObjectHasOnlyKeys(mechanics, DIRECT_CONDITION_ROOT_KEYS);
}

function directConditionCastingTimeIsSupported(
  castingTime: DirectConditionActivationMechanics["castingTime"],
): castingTime is DirectConditionCastingTime {
  return (
    castingTime.kind === "action" &&
    spellMechanicsObjectHasOnlyKeys(
      castingTime,
      DIRECT_CONDITION_CASTING_TIME_KEYS,
    )
  );
}

function directConditionRangeIsSupported(
  range: SpellMechanics["range"],
): range is DirectConditionRange {
  return (
    range.kind === "touch" &&
    spellMechanicsObjectHasOnlyKeys(range, DIRECT_CONDITION_RANGE_KEYS)
  );
}

function directConditionComponentsAreSupported(
  components: SpellMechanics["components"],
  shape: DirectConditionSpellShape,
): boolean {
  return (
    components.v === true &&
    components.s === true &&
    (shape.hasMaterial
      ? typeof components.m === "string"
      : components.m === false) &&
    spellMechanicsObjectHasOnlyKeys(components, DIRECT_CONDITION_COMPONENT_KEYS)
  );
}

type DirectConditionEndingsInspection =
  | { readonly tag: "supported" }
  | {
      readonly tag: "unsupported";
      readonly issues: readonly DirectConditionMechanicsIssue[];
    };

function inspectDirectConditionEndings(
  duration: DirectConditionConcentrationDuration,
  shape: DirectConditionSpellShape,
): DirectConditionEndingsInspection {
  const endings = duration.earlyEnd ?? [];
  const seenEndKinds = new Set<DirectConditionEarlyEndKind>();
  const issues: DirectConditionMechanicsIssue[] = [];
  for (const [index, ending] of endings.entries()) {
    if (
      !directConditionEndingIsUniqueAndSupported(ending, seenEndKinds, shape)
    ) {
      issues.push({
        failedFact: "durationEnding",
        mechanicsPath: spellDurationEndingPath(PositiveInteger(index + 1)),
      });
    }
  }
  if (
    shape.earlyEndKinds.some((expectedKind) => !seenEndKinds.has(expectedKind))
  ) {
    issues.push({
      failedFact: "durationEnding",
      mechanicsPath: spellMechanicsHeaderPath("duration"),
    });
  }
  if (duration.permanentIfMaintainedFull === true) {
    issues.push({
      failedFact: "durationEnding",
      mechanicsPath: spellDurationEndingPath(
        PositiveInteger(endings.length + 1),
      ),
    });
  }
  return issues.length === 0
    ? { tag: "supported" }
    : { tag: "unsupported", issues };
}

function directConditionEndingIsUniqueAndSupported(
  ending: NonNullable<DirectConditionConcentrationDuration["earlyEnd"]>[number],
  seenEndKinds: Set<DirectConditionEarlyEndKind>,
  shape: DirectConditionSpellShape,
): boolean {
  const expectedKind = shape.earlyEndKinds.find(
    (candidate) => candidate === ending.kind,
  );
  if (expectedKind === undefined) return false;
  if (seenEndKinds.has(expectedKind)) return false;
  if (
    !spellMechanicsObjectHasOnlyKeys(ending, DIRECT_CONDITION_DURATION_END_KEYS)
  )
    return false;
  seenEndKinds.add(expectedKind);
  return true;
}

function directConditionDurationValueIsSupported(
  value: DirectConditionConcentrationDuration["upTo"],
  shape: DirectConditionSpellShape,
): boolean {
  return (
    value.unit === shape.durationUnit &&
    value.amount === 1 &&
    spellMechanicsObjectHasOnlyKeys(value, DIRECT_CONDITION_DURATION_VALUE_KEYS)
  );
}

function directConditionDurationIsSupported(
  duration: SpellDefinitionRuleFacts["duration"],
  shape: DirectConditionSpellShape,
): duration is DirectConditionDuration {
  if (duration.kind !== "concentration") return false;
  return (
    directConditionDurationValueIsSupported(duration.upTo, shape) &&
    isSpellCanonicalDurationValue(duration.upTo) &&
    spellMechanicsObjectHasOnlyKeys(duration, DIRECT_CONDITION_DURATION_KEYS) &&
    inspectDirectConditionEndings(duration, shape).tag === "supported" &&
    duration.upTo.upcastTiers === undefined
  );
}

function directConditionCharacteristicPhaseIndex(
  mechanics: Extract<SpellMechanics, { readonly family: "activation" }>,
): number {
  return mechanics.phases.findIndex(
    (phase) =>
      phase.kind === "direct" &&
      (phase.effects ?? []).some(
        (effect) =>
          effect.kind === "apply_condition" && effect.condition === "invisible",
      ),
  );
}

function directConditionIndependentEnvelopePhaseIndex(
  mechanics: DirectConditionActivationMechanics,
  shape: DirectConditionSpellShape,
): number {
  const phase = mechanics.phases[0];
  if (phase?.kind !== "direct") return -1;
  return spellProcedureHasCompleteSignature([
    { name: "singlePhase", present: mechanics.phases.length === 1 },
    { name: "level", present: mechanics.level === shape.level },
    { name: "school", present: mechanics.school === "illusion" },
    { name: "root", present: directConditionRootIsClosed(mechanics) },
    {
      name: "castingTime",
      present: directConditionCastingTimeIsSupported(mechanics.castingTime),
    },
    {
      name: "range",
      present: directConditionRangeIsSupported(mechanics.range),
    },
    {
      name: "components",
      present: directConditionComponentsAreSupported(
        mechanics.components,
        shape,
      ),
    },
    {
      name: "duration",
      present: directConditionDurationIsSupported(mechanics.duration, shape),
    },
  ])
    ? 0
    : -1;
}

function admitDirectCondition(
  spell: BattleSpellExecutionSource,
  ctx: SpellAdmissionContext,
  facts: DirectConditionMechanicsFacts,
): readonly DirectConditionInvocation[] {
  const durationTicks = spellDurationTicksFromCanonicalValue(
    facts.duration.upTo,
  );
  return leveledSpellInvocationOptions(spell, ctx).flatMap(
    (slot): readonly DirectConditionInvocation[] => {
      if (Number(slot.spellLevel) < facts.level) return [];
      const targeting: DirectConditionInvocation["targeting"] =
        ctx.kind === "statBlock" && ctx.targetLimit === "self"
          ? { kind: "self" }
          : {
              kind: "targetList",
              minTargets: 1,
              maxTargets: directConditionTargetCountForSlot(
                facts.targetCount,
                slot.spellLevel,
              ),
            };
      return [
        {
          ...slot.facts,
          procedure: "directCondition",

          actionCost: spellAdmissionActionCost(ctx, "magicAction"),
          targeting,
          activeEffect: {
            kind: "condition",
            magical: true,
            sourceCombatantId: ctx.actor.combatantId,
            conditions: [facts.condition],
            end: facts.end,
            turnStartDamage: null,
            turnRestriction: null,
            speed: null,
            expiresAt: {
              kind: "concentration",
              combatantId: ctx.actor.combatantId,
              durationTicks,
            },
          },
          rangeFeet: spellTouchRangeFeet(),
        },
      ];
    },
  );
}

export const DIRECT_CONDITION_FAILED_FACTS = [
  "mechanics",
  "level",
  "school",
  "components",
  "castingTime",
  "range",
  "duration",
  "durationValue",
  "durationExtension",
  "durationEnding",
  "phaseCount",
  "phaseOrder",
  "attachment",
  "effects",
  "condition",
] as const;
type DirectConditionFailedFact = (typeof DIRECT_CONDITION_FAILED_FACTS)[number];

type DirectConditionMechanicsIssue = {
  readonly failedFact: DirectConditionFailedFact;
  readonly mechanicsPath: UnitMechanicsPath;
};

function directConditionIssueResult(issue: DirectConditionMechanicsIssue): {
  readonly tag: "spellProcedureAdmissionIssue";
  readonly procedure: "directCondition";
  readonly failedFact: DirectConditionFailedFact;
  readonly mechanicsPath: UnitMechanicsPath;
  readonly message: string;
} {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: "directCondition",
    failedFact: issue.failedFact,
    mechanicsPath: issue.mechanicsPath,
    message: `Unsupported directCondition mechanics fact: ${issue.failedFact}.`,
  };
}

function directConditionMechanicsEvidence(
  mechanics: Extract<SpellMechanics, { readonly family: "activation" }>,
  phaseOrdinal: PositiveInteger,
  phase: Extract<
    Extract<
      SpellMechanics,
      { readonly family: "activation" }
    >["phases"][number],
    { readonly kind: "direct" }
  >,
): SpellProcedureMechanicsEvidence {
  const consumed: [SpellMechanicsBranchPath, ...SpellMechanicsBranchPath[]] = [
    spellMechanicsHeaderPath("level"),
    spellMechanicsHeaderPath("school"),
    spellMechanicsHeaderPath("range"),
    spellMechanicsHeaderPath("components"),
    spellMechanicsHeaderPath("duration"),
    spellMechanicsHeaderPath("castingTime"),
    spellMechanicsHeaderPath("family"),
    ...spellDurationEvidencePaths(mechanics.duration),
    spellActivationPhasePath(phaseOrdinal),
    spellActivationAttachmentPath(phaseOrdinal),
    ...(phase.effects ?? []).map((_effect, index) =>
      spellActivationEffectPath(phaseOrdinal, PositiveInteger(index + 1)),
    ),
    ...spellConsumedMaterialEvidencePaths(mechanics.components),
  ];
  return { consumed, unowned: [] };
}

type DirectConditionCandidate = {
  readonly mechanics: DirectConditionActivationMechanics;
  readonly shape: DirectConditionSpellShape;
  readonly phaseIndex: number;
  readonly phaseOrdinal: PositiveIntegerType;
  readonly phase: DirectConditionPhase;
  readonly range: DirectConditionRange | null;
  readonly duration: DirectConditionDuration | null;
};

function directConditionCandidate(
  mechanics: DirectConditionActivationMechanics,
): DirectConditionCandidate | null {
  const shape = directConditionSpellShape(mechanics);
  const phaseIndex = directConditionCandidatePhaseIndex(mechanics, shape);
  const phase = phaseIndex < 0 ? undefined : mechanics.phases[phaseIndex];
  if (phase?.kind !== "direct") return null;
  return {
    mechanics,
    shape,
    phaseIndex,
    phaseOrdinal: PositiveInteger(phaseIndex + 1),
    phase,
    range: directConditionRangeIsSupported(mechanics.range)
      ? mechanics.range
      : null,
    duration: directConditionDurationIsSupported(mechanics.duration, shape)
      ? mechanics.duration
      : null,
  };
}

function directConditionCandidatePhaseIndex(
  mechanics: DirectConditionActivationMechanics,
  shape: DirectConditionSpellShape,
): number {
  const characteristicPhaseIndex =
    directConditionCharacteristicPhaseIndex(mechanics);
  const phaseIndex =
    characteristicPhaseIndex >= 0
      ? characteristicPhaseIndex
      : directConditionIndependentEnvelopePhaseIndex(mechanics, shape);
  return characteristicPhaseIndex >= 0 &&
    directConditionRepresentationMismatchCount(mechanics, shape) >
      DIRECT_CONDITION_MAX_TOLERATED_REPRESENTATION_MISMATCHES
    ? -1
    : phaseIndex;
}

function directConditionHeaderIssues(
  mechanics: DirectConditionActivationMechanics,
  shape: DirectConditionSpellShape,
): readonly DirectConditionMechanicsIssue[] {
  return [
    ...(directConditionRootIsClosed(mechanics)
      ? []
      : [
          {
            failedFact: "mechanics" as const,
            mechanicsPath: spellMechanicsRootPath(),
          },
        ]),
    ...(mechanics.level === shape.level
      ? []
      : [
          {
            failedFact: "level" as const,
            mechanicsPath: spellMechanicsHeaderPath("level"),
          },
        ]),
    ...(mechanics.school === "illusion"
      ? []
      : [
          {
            failedFact: "school" as const,
            mechanicsPath: spellMechanicsHeaderPath("school"),
          },
        ]),
    ...(directConditionComponentsAreSupported(mechanics.components, shape)
      ? []
      : [
          {
            failedFact: "components" as const,
            mechanicsPath: spellMechanicsHeaderPath("components"),
          },
        ]),
    ...(directConditionCastingTimeIsSupported(mechanics.castingTime)
      ? []
      : [
          {
            failedFact: "castingTime" as const,
            mechanicsPath: spellMechanicsHeaderPath("castingTime"),
          },
        ]),
    ...(directConditionRangeIsSupported(mechanics.range)
      ? []
      : [
          {
            failedFact: "range" as const,
            mechanicsPath: spellMechanicsHeaderPath("range"),
          },
        ]),
  ];
}

function directConditionConcentrationDurationIssues(
  duration: DirectConditionConcentrationDuration,
  shape: DirectConditionSpellShape,
): readonly DirectConditionMechanicsIssue[] {
  const endings = inspectDirectConditionEndings(duration, shape);
  return [
    ...(spellMechanicsObjectHasOnlyKeys(
      duration,
      DIRECT_CONDITION_DURATION_KEYS,
    )
      ? []
      : [
          {
            failedFact: "duration" as const,
            mechanicsPath: spellMechanicsHeaderPath("duration"),
          },
        ]),
    ...(directConditionDurationValueIsSupported(duration.upTo, shape)
      ? []
      : [
          {
            failedFact: "durationValue" as const,
            mechanicsPath: spellDurationValuePath(),
          },
        ]),
    ...(duration.upTo.upcastTiers ?? []).map((_tier, index) => ({
      failedFact: "durationExtension" as const,
      mechanicsPath: spellDurationExtensionPath(PositiveInteger(index + 1)),
    })),
    ...(endings.tag === "supported" ? [] : endings.issues),
  ];
}

function directConditionDurationIssues(
  duration: SpellDefinitionRuleFacts["duration"],
  shape: DirectConditionSpellShape,
): readonly DirectConditionMechanicsIssue[] {
  if (duration.kind === "concentration") {
    return directConditionConcentrationDurationIssues(duration, shape);
  }
  return [
    {
      failedFact: "duration",
      mechanicsPath: spellMechanicsHeaderPath("duration"),
    },
    ...spellDurationEvidencePaths(duration).map((mechanicsPath) => ({
      failedFact: "duration" as const,
      mechanicsPath,
    })),
  ];
}

function directConditionPhaseIssues(
  mechanics: DirectConditionActivationMechanics,
  phaseIndex: number,
  phaseOrdinal: PositiveIntegerType,
): readonly DirectConditionMechanicsIssue[] {
  return [
    ...(mechanics.phases.length === 1
      ? []
      : mechanics.phases.flatMap((_phase, index) =>
          index === phaseIndex
            ? []
            : [
                {
                  failedFact: "phaseCount" as const,
                  mechanicsPath: spellActivationPhasePath(
                    PositiveInteger(index + 1),
                  ),
                },
              ],
        )),
    ...(phaseIndex === 0
      ? []
      : [
          {
            failedFact: "phaseOrder" as const,
            mechanicsPath: spellActivationPhasePath(phaseOrdinal),
          },
        ]),
  ];
}

function directConditionPhaseTargetCount(
  phase: DirectConditionPhase,
  shape: DirectConditionSpellShape,
): DirectConditionTargetCount | null {
  return attachmentValueHasOnlyKeys(
    phase.attachment,
    DIRECT_CONDITION_TARGET_ATTACHMENT_KEYS,
  )
    ? directConditionSupportedTargetCount(
        targetSelectionFromAttachment(phase.attachment),
        shape,
      )
    : null;
}

type DirectConditionEffectInspection = {
  readonly conditionIndex: number;
  readonly condition: DirectConditionAppliedCondition | null;
  readonly issues: readonly DirectConditionMechanicsIssue[];
};

function directConditionEffectCountIssues(
  effects: readonly NonNullable<DirectConditionPhase["effects"]>[number][],
  conditionIndex: number,
  phaseOrdinal: PositiveIntegerType,
): readonly DirectConditionMechanicsIssue[] {
  if (effects.length === 1) return [];
  return [
    ...(effects.length === 0
      ? [
          {
            failedFact: "effects" as const,
            mechanicsPath: spellActivationEffectPath(
              phaseOrdinal,
              PositiveInteger(1),
            ),
          },
        ]
      : []),
    ...effects.flatMap((_effect, index) =>
      index === conditionIndex
        ? []
        : [
            {
              failedFact: "effects" as const,
              mechanicsPath: spellActivationEffectPath(
                phaseOrdinal,
                PositiveInteger(index + 1),
              ),
            },
          ],
    ),
  ];
}

function directConditionEffectInspection(
  phase: DirectConditionPhase,
  phaseOrdinal: PositiveIntegerType,
): DirectConditionEffectInspection {
  const effects = phase.effects ?? [];
  const conditionIndex = directConditionEffectIndex(effects);
  const effect = conditionIndex < 0 ? undefined : effects[conditionIndex];
  const condition = directConditionAppliedCondition(effect);
  const conditionIssue =
    condition === null
      ? [
          {
            failedFact: "condition" as const,
            mechanicsPath: spellActivationEffectPath(
              phaseOrdinal,
              PositiveInteger(conditionIndex < 0 ? 1 : conditionIndex + 1),
            ),
          },
        ]
      : [];
  return {
    conditionIndex,
    condition,
    issues: [
      ...directConditionEffectCountIssues(
        effects,
        conditionIndex,
        phaseOrdinal,
      ),
      ...conditionIssue,
    ],
  };
}

function directConditionEffectIndex(
  effects: readonly NonNullable<DirectConditionPhase["effects"]>[number][],
): number {
  const canonicalIndex = effects.findIndex(
    (candidate) =>
      candidate.kind === "apply_condition" &&
      candidate.condition === "invisible",
  );
  return canonicalIndex >= 0
    ? canonicalIndex
    : effects.findIndex((candidate) => candidate.kind === "apply_condition");
}

function directConditionAppliedCondition(
  effect: NonNullable<DirectConditionPhase["effects"]>[number] | undefined,
): DirectConditionAppliedCondition | null {
  return effect?.kind === "apply_condition" && effect.condition === "invisible"
    ? effect.condition
    : null;
}

type DirectConditionSupportedProjection = {
  readonly range: DirectConditionRange;
  readonly duration: DirectConditionDuration;
  readonly targetCount: DirectConditionTargetCount;
  readonly condition: DirectConditionAppliedCondition;
  readonly end: DirectConditionEnd;
};

function directConditionSupportedProjection(input: {
  readonly candidate: DirectConditionCandidate;
  readonly targetCount: DirectConditionTargetCount | null;
  readonly effect: DirectConditionEffectInspection;
}):
  | {
      readonly tag: "supported";
      readonly value: DirectConditionSupportedProjection;
    }
  | {
      readonly tag: "unsupported";
      readonly issue: DirectConditionMechanicsIssue;
    } {
  const { candidate, targetCount, effect } = input;
  const value = directConditionProjectionValue(candidate, targetCount, effect);
  if (value !== null) {
    return {
      tag: "supported",
      value,
    };
  }
  return {
    tag: "unsupported",
    issue: directConditionProjectionIssue(candidate, targetCount, effect),
  };
}

function directConditionProjectionValue(
  candidate: DirectConditionCandidate,
  targetCount: DirectConditionTargetCount | null,
  effect: DirectConditionEffectInspection,
): DirectConditionSupportedProjection | null {
  if (
    targetCount === null ||
    effect.condition === null ||
    candidate.range === null ||
    candidate.duration === null
  ) {
    return null;
  }
  return {
    range: candidate.range,
    duration: candidate.duration,
    targetCount,
    condition: effect.condition,
    end: candidate.shape.end,
  };
}

function directConditionProjectionIssue(
  candidate: DirectConditionCandidate,
  targetCount: DirectConditionTargetCount | null,
  effect: DirectConditionEffectInspection,
): DirectConditionMechanicsIssue {
  const failedFact =
    targetCount === null
      ? "attachment"
      : effect.condition === null
        ? "condition"
        : "durationValue";
  const mechanicsPath =
    targetCount === null
      ? spellActivationAttachmentPath(candidate.phaseOrdinal)
      : effect.condition === null
        ? spellActivationEffectPath(
            candidate.phaseOrdinal,
            PositiveInteger(
              effect.conditionIndex < 0 ? 1 : effect.conditionIndex + 1,
            ),
          )
        : spellDurationValuePath();
  return { failedFact, mechanicsPath };
}

function admitDirectConditionMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  "directCondition",
  DirectConditionMechanicsFacts,
  DirectConditionInvocation,
  ReturnType<typeof directConditionIssueResult>
> {
  if (source.mechanics.family !== "activation") {
    return { tag: "notRepresented" };
  }
  const candidate = directConditionCandidate(source.mechanics);
  if (candidate === null) return { tag: "notRepresented" };
  const { mechanics, shape, phase, phaseIndex, phaseOrdinal } = candidate;
  const targetCount = directConditionPhaseTargetCount(phase, shape);
  const effect = directConditionEffectInspection(phase, phaseOrdinal);
  const issues = [
    ...directConditionHeaderIssues(mechanics, shape),
    ...directConditionDurationIssues(mechanics.duration, shape),
    ...directConditionPhaseIssues(mechanics, phaseIndex, phaseOrdinal),
    ...(targetCount === null
      ? [
          {
            failedFact: "attachment" as const,
            mechanicsPath: spellActivationAttachmentPath(phaseOrdinal),
          },
        ]
      : []),
    ...effect.issues,
  ];
  const nonEmptyIssues = spellProcedureNonEmpty(
    spellUniqueMechanicsIssues(issues),
  );
  if (nonEmptyIssues !== undefined) {
    const [first, ...rest] = nonEmptyIssues.map(directConditionIssueResult);
    return { tag: "unsupported", issues: [first, ...rest] };
  }
  const projection = directConditionSupportedProjection({
    candidate,
    targetCount,
    effect,
  });
  if (projection.tag === "unsupported") {
    return {
      tag: "unsupported",
      issues: [directConditionIssueResult(projection.issue)],
    };
  }
  const facts = {
    ...source.spellDefinitionRuleFacts,
    ...projection.value,
  } satisfies DirectConditionMechanicsFacts;
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: "directCondition",
      facts,
      evidence: directConditionMechanicsEvidence(
        mechanics,
        phaseOrdinal,
        phase,
      ),
      admit: (executionSource, ctx) =>
        admitDirectCondition(executionSource, ctx, facts),
    },
  };
}

function discoverDirectConditionCastAct(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<DirectConditionInvocation>,
): readonly BattleActDiscoveryCandidate[] {
  const { targeting } = invocation;
  if (targeting.kind === "self")
    return [
      actionSpellCastCandidate(actorId, invocation.sourceProcedureRef, []),
    ];
  const targetHole = spellTargetListHole(state, actorId, {
    ...invocation,
    targeting,
  });
  return actionSpellCastCandidatesForTargetHole(
    actorId,
    invocation.sourceProcedureRef,
    targetHole,
  );
}

function resolveDirectCondition(
  input: DirectConditionResolveInput,
): BattleResolutionResult {
  const { targeting } = input.invocation;
  if (
    targeting.kind === "self" &&
    !fillsBelongToSpellCastHoles(input.input.fills)
  ) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "This spell targets the caster.",
    );
  }
  const targetSelection =
    targeting.kind === "self"
      ? { tag: "selected" as const, targetIds: [input.actorId] }
      : selectSpellTargetList({
          state: input.input.state,
          subject: input.input.subject,
          fills: input.input.fills,
          fillSet: input.fillSet,
          actorId: input.actorId,
          invocation: { ...input.invocation, targeting },
          invalidFillMessage:
            "Direct condition spells use a target-list fill only.",
        });
  if (targetSelection.tag !== "selected") return targetSelection;
  const { targetIds } = targetSelection;

  const spellCastReactionWindow = maybeOpenConfiguredSpellCastReactionWindow({
    resolution: input,
    targetIds,
  });
  if (spellCastReactionWindow !== null) {
    return spellCastReactionWindow;
  }

  if (input.storedGlyphRelease !== undefined) {
    const effected = applyDirectConditionSpellEffects(
      input.input.state,
      input.actorId,
      targetIds,
      input.invocation,
    );
    return {
      tag: "resolved",
      state: effected,
      snapshot: snapshotBattle(effected),
    };
  }
  const resourced = spendConfiguredSpellCastResources({
    resolution: input,
    state: input.input.state,
  });
  if (resourced.tag === "invalid") {
    return resourced;
  }
  const effected = applyDirectConditionSpellEffects(
    resourced.state,
    input.actorId,
    targetIds,
    input.invocation,
  );
  return {
    tag: "resolved",
    state: effected,
    snapshot: snapshotBattle(effected),
  };
}

const DirectConditionInvocationSchema = spellProcedureExecutionSchema(
  Schema.Struct({
    access: LeveledSpellAccessSchema,
    resource: LeveledSpellInvocationResourceSchema,
    procedure: Schema.Literal("directCondition"),
    spellRuleFacts: SpellRuleExecutionFactsSchema,
    actionCost: Schema.Literal("magicAction"),
    targeting: Schema.Union([
      Schema.Struct({ kind: Schema.Literal("self") }),
      Schema.Struct({
        kind: Schema.Literal("targetList"),
        minTargets: Schema.Literal(1),
        maxTargets: Schema.Finite,
      }),
    ]),
    activeEffect: Schema.Struct({
      ...BattleEffectOccurrenceTemplateSchemaFields,
      kind: Schema.Literal("condition"),
      magical: Schema.Literal(true),
      sourceCombatantId: CombatantId,
      conditions: Schema.Tuple([Schema.Literal("invisible")]),
      end: Schema.Struct({
        kind: Schema.Literals(["targetAction", "expiry"]),
      }),
      turnStartDamage: Schema.Null,
      turnRestriction: Schema.Null,
      speed: Schema.Null,
      expiresAt: Schema.Struct({
        kind: Schema.Literal("concentration"),
        combatantId: CombatantId,
        durationTicks: ElapsedTimeTicksSchema,
      }),
    }),
    rangeFeet: MovementFeet,
  }),
).pipe(
  Schema.check(
    Schema.makeFilter(
      (invocation) =>
        invocation.targeting.kind !== "self" ||
        invocation.spellRuleFacts.castingSource.tag === "statBlock",
    ),
  ),
);
export const directConditionProfile: SpellProcedureDeclaration<
  "directCondition",
  DirectConditionInvocation,
  DirectConditionMechanicsFacts
> = {
  procedure: "directCondition",
  executionSchema: DirectConditionInvocationSchema,
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "unused",
  }),
  admitMechanics: admitDirectConditionMechanics,
  discoverCastAct: discoverDirectConditionCastAct,
  resolve: resolveDirectCondition,
};
