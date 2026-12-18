import { type ElapsedTimeTicks } from "@dnd/shared/elapsed-time";
import {
  PositiveInteger,
  type CharacterLevel,
  type MovementFeet,
  type ReadonlyNonEmptyArray,
  type SpellSlotLevel,
} from "@dnd/shared/types";
import type { UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
import { type SpellMechanicsBranchPath } from "@dnd/surface/surface/spell-mechanics-path";
import type {
  Attachment,
  Components,
  DurationEndTrigger,
  DurationValue,
  SpellMechanics,
  TargetSelection,
  TimedPermanentAfter,
} from "@dnd/surface/surface/types";
import type {
  BattleSpellExecutionSource,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import type { BattleSpellProcedureKey } from "../../character-execution.ts";
import type { SpellDefinitionRuleFacts } from "../../procedure-execution/spell-rule-facts.ts";
import type { SpellAdmissionContext } from "./profile.ts";
import { Result } from "effect";
import type { StaticSpellMechanicsOwnerKey } from "../../spell-mechanics-owner.ts";
export {
  STATIC_SPELL_MECHANICS_OWNER_KEYS,
  type StaticSpellMechanicsOwnerKey,
} from "../../spell-mechanics-owner.ts";
/**
 * Static admission receives only the already-decoded mechanics graph and the
 * common Definition projection. Authored identity and all cast-time state are
 * deliberately absent from this carrier.
 */
export type SpellMechanicsAdmissionSource = {
  readonly mechanics: SpellMechanics;
  readonly spellDefinitionRuleFacts: SpellDefinitionRuleFacts;
};
/**
 * A profile's static projection has to account for at least one owned path.
 * An empty `unowned` tuple is the type-level complete-root guarantee; a
 * non-empty tuple is the type-level partial-root guarantee.
 */
export type CompleteSpellProcedureMechanicsEvidence = {
  readonly consumed: ReadonlyNonEmptyArray<SpellMechanicsBranchPath>;
  readonly unowned: readonly [];
};
export type PartialSpellProcedureMechanicsEvidence = {
  readonly consumed: ReadonlyNonEmptyArray<SpellMechanicsBranchPath>;
  readonly unowned: ReadonlyNonEmptyArray<SpellMechanicsBranchPath>;
};
export type SpellProcedureMechanicsEvidence =
  | CompleteSpellProcedureMechanicsEvidence
  | PartialSpellProcedureMechanicsEvidence;
/**
 * Material children are part of the canonical spell-mechanics admission
 * boundary. Generic priced material is a cost branch; explicit consumption is
 * a separate branch. Structured material components carry cost semantics but
 * do not imply consumption.
 */
export declare function spellConsumedMaterialEvidencePaths(
  components: Components,
): readonly SpellMechanicsBranchPath[];
/** Project a fixed point range into the branded execution distance. */
export declare function spellDefinitionPointRangeFeet(
  range: SpellDefinitionRuleFacts["range"],
): MovementFeet | undefined;
/**
 * A parsed DurationValue has positive integral units at the Surface boundary.
 * Carrying that proof lets execution derive elapsed time without reparsing or
 * falling back to an empty invocation list.
 */
export type SpellCanonicalDurationValue = Omit<DurationValue, "amount"> & {
  readonly amount: PositiveInteger;
};
export declare function isSpellCanonicalDurationValue(
  value: DurationValue,
): value is SpellCanonicalDurationValue;
/** Parse a positive Surface number once before it enters procedure facts. */
export declare function spellPositiveIntegerFromSurface(
  value: number,
): PositiveInteger | undefined;
/** Parse a Surface spell-slot threshold without the clamping constructor. */
export declare function spellSlotLevelFromSurface(
  value: number,
): SpellSlotLevel | undefined;
/** Parse a Surface character-level threshold without the clamping constructor. */
export declare function spellCharacterLevelFromSurface(
  value: number,
): CharacterLevel | undefined;
export declare function spellDurationTicksFromCanonicalValue(
  value: SpellCanonicalDurationValue,
): ElapsedTimeTicks;
/**
 * Duration child coordinates are traversed once for every profile. Values
 * are retained for ending discrimination while coordinates retain authored
 * ordinals, including concentration upcast tiers.
 */
export type SpellDurationEnding =
  | {
      readonly kind: "earlyEnd";
      readonly trigger: DurationEndTrigger;
    }
  | {
      readonly kind: "permanentAfter";
      readonly transition: TimedPermanentAfter;
    }
  | {
      readonly kind: "permanentIfMaintainedFull";
    }
  | {
      readonly kind: "endsOn";
      readonly trigger: NonNullable<
        Extract<
          SpellMechanics["duration"],
          {
            readonly kind: "permanent";
          }
        >["endsOn"]
      >[number];
    };
export type SpellDurationChild =
  | {
      readonly branch: "extension";
      readonly ordinal: PositiveInteger;
    }
  | {
      readonly branch: "ending";
      readonly ordinal: PositiveInteger;
      readonly ending: SpellDurationEnding;
    };
export type SpellDurationChildFailedFact =
  | "durationExtension"
  | "durationEnding";
export declare function spellDurationChildFailedFact(
  child: SpellDurationChild,
): SpellDurationChildFailedFact;
export declare function spellDurationChildCoordinates(
  duration: SpellMechanics["duration"],
): readonly SpellDurationChild[];
export declare function spellDurationChildPath(
  child: SpellDurationChild,
): SpellMechanicsBranchPath;
/** The duration value branch exists for timed, concentration, and tiered forms. */
export declare function spellDurationValueEvidencePaths(
  duration: SpellMechanics["duration"],
): readonly SpellMechanicsBranchPath[];
/** Project the complete canonical duration evidence shape in one place. */
export declare function spellDurationEvidencePaths(
  duration: SpellMechanics["duration"],
): readonly SpellMechanicsBranchPath[];
/** Surface Touch has one canonical movement-distance projection. */
export declare function spellTouchRangeFeet(): MovementFeet;
export type SpellOngoingMechanics = Extract<
  SpellMechanics,
  {
    readonly family: "ongoing_effect";
  }
>;
export type SpellOngoingOperationOccurrence = {
  readonly operation: SpellOngoingMechanics["operations"][number];
  readonly ordinal: PositiveInteger;
};
/** Preserve the authored operation ordinal alongside its narrowed operation. */
export declare function spellOngoingOperationOccurrences(
  mechanics: SpellOngoingMechanics,
): readonly SpellOngoingOperationOccurrence[];
export declare const SPELL_ONGOING_OPERATION_UNSUPPORTED_FACTS: readonly [
  "predicate",
  "targetLimit",
  "usageLimit",
];
export type SpellOngoingOperationUnsupportedFact =
  (typeof SPELL_ONGOING_OPERATION_UNSUPPORTED_FACTS)[number];
/** Project every operation constraint that the runtime profiles do not own. */
export declare function spellOngoingOperationUnsupportedFacts(
  operation: SpellOngoingOperationOccurrence["operation"],
): readonly SpellOngoingOperationUnsupportedFact[];
/**
 * Target-selection procedures own only these selection fields. Callers pass the
 * subset consumed by their procedure-specific cardinality and disposition
 * witness; every other field is rejected by the target-attachment admission
 * below.
 */
type UnionKeys<Value> = Value extends unknown ? keyof Value : never;
declare const SPELL_TARGET_SELECTION_FIELDS: readonly [
  "mode",
  "targetKinds",
  "typeFilter",
  "creatureSizeFilter",
  "visibility",
  "relativePosition",
  "objectFilter",
  "creatureDisposition",
  "objectOrLocationMaxDimensionFeet",
  "count",
  "repeatsAllowed",
  "castingRequirement",
  "stateFilter",
  "disposition",
];
type SpellTargetSelectionField = (typeof SPELL_TARGET_SELECTION_FIELDS)[number];
type SpellAreaAttachmentValue = Extract<
  Attachment,
  {
    readonly kind: "area";
  }
>;
declare const SPELL_AREA_ATTACHMENT_REQUIRED_FIELDS: readonly [
  "kind",
  "shape",
  "origin",
];
type SpellAreaAttachmentRequiredField =
  (typeof SPELL_AREA_ATTACHMENT_REQUIRED_FIELDS)[number];
type SpellAreaAttachmentField = Exclude<
  keyof SpellAreaAttachmentValue,
  SpellAreaAttachmentRequiredField
>;
type SpellAreaHoleAttachment = Extract<
  Attachment,
  {
    readonly kind: "hole";
  }
> & {
  readonly value: SpellAreaAttachmentValue;
};
type SpellAreaAttachmentValueWithAllowedFields<
  AllowedAreaFields extends SpellAreaAttachmentField,
> = SpellAreaAttachmentValue & {
  readonly [Field in Exclude<
    SpellAreaAttachmentField,
    AllowedAreaFields
  >]?: never;
};
type AdmittedSpellAreaAttachmentValue<
  AllowedSelectionFields extends SpellTargetSelectionField,
  AllowedAreaFields extends SpellAreaAttachmentField,
> = SpellAreaAttachmentValueWithAllowedFields<AllowedAreaFields> &
  ("selection" extends AllowedAreaFields
    ? {
        readonly selection?: AdmittedSpellTargetSelection<AllowedSelectionFields>;
      }
    : {
        readonly selection?: never;
      });
type AdmittedSpellAreaHoleAttachment<
  AllowedSelectionFields extends SpellTargetSelectionField,
  AllowedAreaFields extends SpellAreaAttachmentField,
> = Omit<SpellAreaHoleAttachment, "value"> & {
  readonly value: AdmittedSpellAreaAttachmentValue<
    AllowedSelectionFields,
    AllowedAreaFields
  >;
};
type AdmittedSpellTargetSelection<
  AllowedFields extends SpellTargetSelectionField,
> = TargetSelection & {
  readonly [Field in Exclude<
    UnionKeys<TargetSelection>,
    AllowedFields
  >]?: never;
};
type SpellTargetHoleAttachment = Extract<
  Attachment,
  {
    readonly kind: "hole";
  }
>;
type SpellTargetAttachmentValue = Extract<
  SpellTargetHoleAttachment["value"],
  {
    readonly kind: "target";
  }
>;
type SpellTargetAttachment = Omit<SpellTargetHoleAttachment, "value"> & {
  readonly value: SpellTargetAttachmentValue;
};
declare const SPELL_ATTACHMENT_VALUE_FIELDS: readonly [
  "kind",
  "selection",
  "rangeOrigin",
  "shape",
  "origin",
  "occupantDispositionFilter",
  "occupantPerceptionFilter",
  "excludedAreas",
  "unaffectedCreatures",
];
type SpellAttachmentValueField = (typeof SPELL_ATTACHMENT_VALUE_FIELDS)[number];
export type SpellAttachmentRejectionFact =
  | "attachment"
  | "selection"
  | "rangeOrigin"
  | SpellTargetSelectionField
  | Exclude<SpellAttachmentValueField, "kind">;
export type SpellAttachmentRejectionCoordinate =
  | {
      readonly kind: "wrapper";
      readonly field: PropertyKey;
    }
  | {
      readonly kind: "value";
      readonly field: PropertyKey;
    }
  | {
      readonly kind: "selection";
      readonly field: PropertyKey;
    };
export type SpellAttachmentRejection = {
  readonly failedFact: SpellAttachmentRejectionFact;
  readonly coordinate: SpellAttachmentRejectionCoordinate;
};
type AdmittedSpellTargetAttachment<
  AllowedFields extends SpellTargetSelectionField,
> = Omit<SpellTargetAttachment, "value"> & {
  readonly value: Omit<
    SpellTargetAttachmentValue,
    "rangeOrigin" | "selection"
  > & {
    readonly selection: AdmittedSpellTargetSelection<AllowedFields>;
  };
};
export type SpellTargetAttachmentAdmissionResult<
  AllowedFields extends SpellTargetSelectionField,
> =
  | {
      readonly tag: "admitted";
      readonly attachment: AdmittedSpellTargetAttachment<AllowedFields>;
    }
  | {
      readonly tag: "rejected";
      readonly reason:
        | "targetAttachmentMissing"
        | "targetAttachmentConstraint"
        | "targetSelectionConstraint";
      readonly rejections: ReadonlyNonEmptyArray<SpellAttachmentRejection>;
    };
/**
 * Keep authored branch ownership explicit at the static mechanics boundary.
 * Surface schemas normally reject or strip unknown fields, but admission
 * tests and future decoders can still present a typed branch with an optional
 * field that a procedure does not consume. Own-key inspection makes that
 * omission fail closed instead of silently projecting a partial branch.
 */
export declare function spellMechanicsObjectHasOnlyKeys<
  const Value extends object,
>(value: Value, allowedFields: readonly (keyof Value)[]): boolean;
export declare function spellHasOnlyNamedFields<const Value extends object>(
  value: Value,
  allowedFields: readonly (keyof Value)[],
): boolean;
/**
 * Validate an unordered authored table against one fixed rule table and return
 * the authored entries in rule order. Equal cardinality plus both-way matching
 * rejects duplicates while retaining parsed source values for execution.
 */
export declare function spellMechanicsFixedTableEntries<Actual, Expected>(
  actualEntries: readonly Actual[],
  expectedEntries: readonly Expected[],
  matches: (actual: Actual, expected: Expected) => boolean,
): readonly Actual[] | undefined;
/**
 * Admit the complete target-hole shape consumed by a target-selection
 * procedure. The attachment/value key sets deliberately exclude rangeOrigin,
 * while the caller's selection field list makes procedure ownership explicit.
 * Own-key inspection keeps a future Surface schema field from being silently
 * dropped.
 */
export declare function admitSpellTargetAttachment<
  const AllowedFields extends readonly SpellTargetSelectionField[],
>(
  attachment: Attachment | undefined,
  allowedSelectionFields: AllowedFields,
): SpellTargetAttachmentAdmissionResult<AllowedFields[number]>;
export type SpellAreaAttachmentAdmissionResult<
  AllowedSelectionFields extends SpellTargetSelectionField,
  AllowedAreaFields extends SpellAreaAttachmentField,
> =
  | {
      readonly tag: "admitted";
      readonly attachment:
        | AdmittedSpellAreaAttachmentValue<
            AllowedSelectionFields,
            AllowedAreaFields
          >
        | AdmittedSpellAreaHoleAttachment<
            AllowedSelectionFields,
            AllowedAreaFields
          >;
    }
  | {
      readonly tag: "rejected";
      readonly reason:
        | "areaAttachmentMissing"
        | "areaAttachmentConstraint"
        | "areaSelectionConstraint";
      readonly rejections: ReadonlyNonEmptyArray<SpellAttachmentRejection>;
    };
/**
 * Admit the area attachment shape consumed by a save-gate procedure. The
 * caller names every optional area field it projects; unknown or future
 * fields, including range-origin metadata, are rejected unless explicitly
 * owned. A target-selection field list is required whenever `selection` is
 * part of the admitted area shape.
 */
export declare function admitSpellAreaAttachment<
  const AllowedSelectionFields extends readonly SpellTargetSelectionField[],
  const AllowedAreaFields extends readonly SpellAreaAttachmentField[],
>(
  attachment: Attachment,
  allowedSelectionFields: AllowedSelectionFields,
  allowedAreaFields: AllowedAreaFields,
): SpellAreaAttachmentAdmissionResult<
  AllowedSelectionFields[number],
  AllowedAreaFields[number]
>;
/** Stable issue identity: only the failed fact and its exact source path. */
export declare function spellMechanicsIssueKey(issue: {
  readonly failedFact: string;
  readonly mechanicsPath: UnitMechanicsPath;
}): string;
/** Dedupe only exact failed-fact/path pairs while preserving discovery order. */
export declare function spellUniqueMechanicsIssues<
  Issue extends {
    readonly failedFact: string;
    readonly mechanicsPath: UnitMechanicsPath;
  },
>(issues: readonly Issue[]): readonly Issue[];
/**
 * Facts are the source-free Definition projection carried by a static
 * profile. Profile owners may refine this type with additional static facts;
 * the registry keeps the procedure-discriminated admitted union intact.
 */
export type SpellProcedureMechanicsFacts = SpellDefinitionRuleFacts;
export type SpellMechanicsOwnerKey =
  | BattleSpellProcedureKey
  | StaticSpellMechanicsOwnerKey;
type SpellProcedureMechanicsFactsConstraint = object;
type SpellProcedureMechanicsFactsByProcedureConstraint = {
  readonly [P in BattleSpellProcedureKey]: SpellProcedureMechanicsFactsConstraint;
};
export type SpellProcedureMechanicsFactsByProcedure = {
  readonly [P in BattleSpellProcedureKey]: object;
};
export type SpellProcedureMechanicsInvocation<
  P extends BattleSpellProcedureKey,
> = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: P;
  }
>;
export type SpellProcedureAdmissionIssue<
  P extends SpellMechanicsOwnerKey = SpellMechanicsOwnerKey,
  FailedFact extends string = string,
  MechanicsPath extends UnitMechanicsPath = UnitMechanicsPath,
> = {
  readonly tag: "spellProcedureAdmissionIssue";
  readonly procedure: P;
  readonly failedFact: FailedFact;
  readonly mechanicsPath: MechanicsPath;
  readonly message: string;
};
export type AdmittedStaticSpellMechanics<
  P extends StaticSpellMechanicsOwnerKey,
  Facts extends object,
> = {
  readonly binding: "static";
  readonly procedure: P;
  readonly facts: Facts;
  readonly evidence: SpellProcedureMechanicsEvidence;
};
export type StaticSpellMechanicsInspection<
  P extends StaticSpellMechanicsOwnerKey,
  Facts extends object,
  Issue extends SpellProcedureAdmissionIssue<P> =
    SpellProcedureAdmissionIssue<P>,
> =
  | {
      readonly tag: "notRepresented";
    }
  | {
      readonly tag: "supported";
      readonly admitted: AdmittedStaticSpellMechanics<P, Facts>;
    }
  | {
      readonly tag: "unsupported";
      readonly issues: ReadonlyNonEmptyArray<Issue>;
    };
export type StaticSpellMechanicsAdmissionDeclaration<
  P extends StaticSpellMechanicsOwnerKey,
  Facts extends object,
  Issue extends SpellProcedureAdmissionIssue<P> =
    SpellProcedureAdmissionIssue<P>,
> = {
  readonly admitMechanics: (
    source: SpellMechanicsAdmissionSource,
  ) => StaticSpellMechanicsInspection<P, Facts, Issue>;
};
/**
 * A supported static projection binds its contextual admission operation to
 * the exact procedure facts it just produced. This is the parse-once seam:
 * contextual admission receives only the mechanics-free execution source and
 * context, never the authored mechanics graph.
 */
export type AdmittedSpellProcedureMechanics<
  P extends BattleSpellProcedureKey,
  Facts extends SpellProcedureMechanicsFactsConstraint,
  Invocation extends SupportedSpellInvocation =
    SpellProcedureMechanicsInvocation<P>,
> = {
  readonly binding: "ready";
  readonly procedure: P;
  readonly facts: Facts;
  readonly evidence: SpellProcedureMechanicsEvidence;
  readonly admit: (
    source: BattleSpellExecutionSource,
    ctx: SpellAdmissionContext,
  ) => readonly Invocation[];
};
export type SpellProcedureMechanicsInspection<
  P extends BattleSpellProcedureKey,
  Facts extends SpellProcedureMechanicsFactsConstraint =
    SpellProcedureMechanicsFacts,
  Invocation extends SupportedSpellInvocation =
    SpellProcedureMechanicsInvocation<P>,
  Issue extends SpellProcedureAdmissionIssue<P> =
    SpellProcedureAdmissionIssue<P>,
> =
  | {
      readonly tag: "notRepresented";
    }
  | {
      readonly tag: "supported";
      readonly admitted: AdmittedSpellProcedureMechanics<P, Facts, Invocation>;
    }
  | {
      readonly tag: "unsupported";
      readonly issues: ReadonlyNonEmptyArray<Issue>;
    };
/**
 * Static owner hook required on every authored Spell Procedure Declaration.
 * It is the only owner of the procedure's Surface mechanics recognition.
 */
export type SpellProcedureMechanicsAdmissionDeclaration<
  P extends BattleSpellProcedureKey,
  Facts extends SpellProcedureMechanicsFactsConstraint =
    SpellProcedureMechanicsFacts,
  Invocation extends SupportedSpellInvocation =
    SpellProcedureMechanicsInvocation<P>,
  Issue extends SpellProcedureAdmissionIssue<P> =
    SpellProcedureAdmissionIssue<P>,
> = {
  readonly admitMechanics: (
    source: SpellMechanicsAdmissionSource,
  ) => SpellProcedureMechanicsInspection<P, Facts, Invocation, Issue>;
};
/**
 * Heterogeneous static reader view derived from the canonical declaration
 * table. The mapped union preserves each reader's procedure/facts relation;
 * there is no independently writable procedure field beside the admitted
 * value's discriminator.
 */
export type SpellMechanicsInspectionView<
  Admitted extends AdmittedSpellMechanicsView = AdmittedSpellMechanicsView,
  Issue extends SpellProcedureAdmissionIssue = SpellProcedureAdmissionIssue,
> =
  | {
      readonly tag: "notRepresented";
    }
  | {
      readonly tag: "supported";
      readonly admitted: Admitted;
    }
  | {
      readonly tag: "unsupported";
      readonly issues: ReadonlyNonEmptyArray<Issue>;
    };
export type AnySpellProcedureMechanicsAdmission<
  Admitted extends AdmittedSpellMechanicsView = AdmittedSpellMechanicsView,
  Issue extends SpellProcedureAdmissionIssue = SpellProcedureAdmissionIssue,
> = {
  readonly admitMechanics: (
    source: SpellMechanicsAdmissionSource,
  ) => SpellMechanicsInspectionView<Admitted, Issue>;
};
export type AdmittedSpellProcedureMechanicsView<
  FactsByProcedure extends SpellProcedureMechanicsFactsByProcedureConstraint =
    SpellProcedureMechanicsFactsByProcedure,
> = {
  readonly [P in BattleSpellProcedureKey]: AdmittedSpellProcedureMechanics<
    P,
    FactsByProcedure[P],
    SpellProcedureMechanicsInvocation<P>
  >;
}[BattleSpellProcedureKey];
export type AdmittedSpellMechanicsView<
  FactsByProcedure extends SpellProcedureMechanicsFactsByProcedureConstraint =
    SpellProcedureMechanicsFactsByProcedure,
> =
  | AdmittedSpellProcedureMechanicsView<FactsByProcedure>
  | AdmittedStaticSpellMechanics<StaticSpellMechanicsOwnerKey, object>;
export type SpellProcedureMechanicsInspectionView<
  FactsByProcedure extends SpellProcedureMechanicsFactsByProcedureConstraint =
    SpellProcedureMechanicsFactsByProcedure,
  Issue extends SpellProcedureAdmissionIssue = SpellProcedureAdmissionIssue,
> =
  | {
      readonly tag: "notRepresented";
    }
  | {
      readonly tag: "supported";
      readonly admitted: AdmittedSpellProcedureMechanicsView<FactsByProcedure>;
    }
  | {
      readonly tag: "unsupported";
      readonly issues: ReadonlyNonEmptyArray<Issue>;
    };
/**
 * Authored mechanics facets that leave a spell without a Battle owner unless
 * a procedure applies them.
 * - deathAftermath: no Battle procedure owns what follows a death.
 * - saveCoverBenefit: a save gate denies its target the benefit of cover, and
 *   an admitted procedure doesn't carry that denial to its saving throw.
 */
export declare const UNOWNED_SPELL_MECHANICS_FACETS: readonly [
  "deathAftermath",
  "saveCoverBenefit",
];
export type UnownedSpellMechanicsFacet =
  (typeof UNOWNED_SPELL_MECHANICS_FACETS)[number];
export type BattleSpellMechanicsAdmission<
  Admitted extends AdmittedSpellMechanicsView = AdmittedSpellMechanicsView,
  Issue extends SpellProcedureAdmissionIssue = SpellProcedureAdmissionIssue,
> =
  | {
      readonly tag: "notBattleOwned";
      readonly reason:
        | {
            readonly kind: "noMatchingBattleProcedure";
          }
        | {
            readonly kind: "unownedMechanicsFacet";
            readonly facet: UnownedSpellMechanicsFacet;
          };
    }
  | {
      readonly tag: "admitted";
      readonly procedures: ReadonlyNonEmptyArray<Admitted>;
    }
  | {
      readonly tag: "rejected";
      readonly issues: ReadonlyNonEmptyArray<Issue>;
    };
export declare function spellProcedureNonEmpty<T>(
  values: readonly T[],
): ReadonlyNonEmptyArray<T> | undefined;
export type SpellProcedureValidation<Value, Issue> = Result.Result<
  Value,
  ReadonlyNonEmptyArray<Issue>
>;
export declare function combineSpellProcedureValidations<
  Left extends object,
  Right extends object,
  Issue,
>(
  left: SpellProcedureValidation<Left, Issue>,
  right: [keyof Left & keyof Right] extends [never]
    ? SpellProcedureValidation<Right, Issue>
    : never,
): SpellProcedureValidation<Left & Right, Issue>;
/**
 * Named admission policies keep the witness count and tolerated loss coupled.
 * The policy names and tuple shapes prevent a caller-provided threshold from
 * disagreeing with the admitted loss. Named witnesses are required so one
 * domain fact cannot be counted twice under different labels.
 */
export type SpellProcedureSignatureWitness = {
  readonly name: string;
  readonly present: boolean;
};
export type SpellProcedureRedundantSignaturePolicy =
  | {
      readonly kind: "oneWitnessMayBeMissing";
      readonly witnesses: readonly [
        SpellProcedureSignatureWitness,
        SpellProcedureSignatureWitness,
        SpellProcedureSignatureWitness,
      ];
    }
  | {
      readonly kind: "oneOfFiveWitnessesMayBeMissing";
      readonly witnesses: readonly [
        SpellProcedureSignatureWitness,
        SpellProcedureSignatureWitness,
        SpellProcedureSignatureWitness,
        SpellProcedureSignatureWitness,
        SpellProcedureSignatureWitness,
      ];
    }
  | {
      readonly kind: "twoWitnessesMayBeMissing";
      readonly witnesses: readonly [
        SpellProcedureSignatureWitness,
        SpellProcedureSignatureWitness,
        SpellProcedureSignatureWitness,
        SpellProcedureSignatureWitness,
        SpellProcedureSignatureWitness,
      ];
    };
export declare function spellProcedureHasRedundantSignature(
  policy: SpellProcedureRedundantSignaturePolicy,
): boolean;
/** Require every independent structural witness when the characteristic
 * effect is absent, so an empty/mutated branch remains owned without creating
 * a broad collision candidate for another profile. */
export declare function spellProcedureHasCompleteSignature(
  witnesses: readonly SpellProcedureSignatureWitness[],
): boolean;
export declare function spellProcedureMapNonEmpty<T, U>(
  values: ReadonlyNonEmptyArray<T>,
  map: (value: T, index: number) => U,
): ReadonlyNonEmptyArray<U>;
/**
 * Compose static readers from a canonical declaration view. The injected
 * `admissions` parameter makes the fold independently testable without
 * introducing a production registry or status table; production callers use
 * the declaration-derived view from admission-registry.ts.
 */
type SpellMechanicsInspectionFor<
  Admissions extends readonly AnySpellProcedureMechanicsAdmission[],
> = ReturnType<Admissions[number]["admitMechanics"]>;
type AdmittedMechanicsFor<Inspection> = Inspection extends {
  readonly tag: "supported";
  readonly admitted: infer Admitted extends AdmittedSpellMechanicsView;
}
  ? Admitted
  : never;
type AdmissionIssueFor<Inspection> = Inspection extends {
  readonly tag: "unsupported";
  readonly issues: ReadonlyNonEmptyArray<
    infer Issue extends SpellProcedureAdmissionIssue
  >;
}
  ? Issue
  : never;
export declare function admitBattleSpellMechanicsFrom<
  const Admissions extends readonly AnySpellProcedureMechanicsAdmission[],
>(
  source: SpellMechanicsAdmissionSource,
  admissions: Admissions,
): BattleSpellMechanicsAdmission<
  AdmittedMechanicsFor<SpellMechanicsInspectionFor<Admissions>>,
  AdmissionIssueFor<SpellMechanicsInspectionFor<Admissions>>
>;
