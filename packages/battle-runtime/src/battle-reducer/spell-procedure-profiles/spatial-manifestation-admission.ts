// What the spells that put a manifestation in an unoccupied space share in
// admission: Guardian of Faith's guardian, Conjure Animals' pack and Faithful
// Hound's watchdog. Each has its own operations, duration and invocation.
import { PositiveInteger, movementFeet } from "@dnd/shared/types";
import type { MovementFeet, ReadonlyNonEmptyArray } from "@dnd/shared/types";
import {
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellOngoingAttachmentPath,
  spellOngoingOperationEffectPath,
  spellOngoingOperationPath,
  type SpellMechanicsBranchPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { SpellMechanics } from "@dnd/surface/surface/types";

import {
  spellConsumedMaterialEvidencePaths,
  type SpellMechanicsAdmissionSource,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsFacts,
} from "./spell-mechanics-admission.ts";

export type ManifestationMechanics = Extract<
  SpellMechanics,
  { readonly family: "ongoing_effect" }
>;
type ManifestationAttachment = Extract<
  Extract<
    ManifestationMechanics["attachment"],
    { readonly kind: "hole" }
  >["value"],
  { readonly kind: "spell_spatial_manifestation" }
>;

type ManifestationFailure<FailedFact extends string> = {
  readonly failedFact: FailedFact;
  readonly mechanicsPath: SpellMechanicsBranchPath;
};

/** What one part of a record gives the spell, or the first fact it lacks. */
export type ManifestationCheck<FailedFact extends string, Value> =
  | { readonly tag: "held"; readonly value: Value }
  | {
      readonly tag: "failed";
      readonly failure: ManifestationFailure<FailedFact>;
    };

export function manifestationFailed<FailedFact extends string>(
  failedFact: FailedFact,
  mechanicsPath: SpellMechanicsBranchPath,
): Extract<ManifestationCheck<FailedFact, never>, { readonly tag: "failed" }> {
  return { tag: "failed", failure: { failedFact, mechanicsPath } };
}

/**
 * The manifestation the attachment puts in the unoccupied space its caster
 * sees and picks, or nothing.
 */
export function placedManifestation(
  attachment: ManifestationMechanics["attachment"],
): ManifestationAttachment["manifestation"] | undefined {
  return attachment.kind === "hole" &&
    attachment.value.kind === "spell_spatial_manifestation" &&
    attachment.value.placement.kind === "visible_unoccupied_space_within_range"
    ? attachment.value.manifestation
    : undefined;
}

/**
 * Whether the attachment is a Large manifestation of this appearance in the
 * unoccupied space its caster sees and picks.
 */
export function isLargeManifestation(
  attachment: ManifestationMechanics["attachment"],
  appearance: Extract<
    ManifestationAttachment["manifestation"],
    { readonly creatureSize: unknown }
  >["appearance"],
): boolean {
  const manifestation = placedManifestation(attachment);
  return (
    manifestation?.appearance === appearance &&
    manifestation.creatureSize === "large"
  );
}

/** A Magic action that reaches a point some feet away. */
export function manifestationRangeCheck({
  castingTime,
  range,
}: ManifestationMechanics): ManifestationCheck<
  "castingTime" | "range",
  { readonly rangeFeet: MovementFeet }
> {
  if (castingTime.kind !== "action") {
    return manifestationFailed(
      "castingTime",
      spellMechanicsHeaderPath("castingTime"),
    );
  }
  return range.kind === "point" && typeof range.feet === "number"
    ? { tag: "held", value: { rangeFeet: movementFeet(range.feet) } }
    : manifestationFailed("range", spellMechanicsHeaderPath("range"));
}

/** The facts both parts of a record give, or an issue for each part that fails. */
export function manifestationFacts<
  FailedFact extends string,
  Header extends object,
  Operations extends object,
>(input: {
  readonly source: SpellMechanicsAdmissionSource;
  readonly header: ManifestationCheck<FailedFact, Header>;
  readonly operations: ManifestationCheck<FailedFact, Operations>;
  /** The kind of area an issue names. */
  readonly areaName: string;
}):
  | {
      readonly tag: "held";
      readonly facts: SpellProcedureMechanicsFacts & Header & Operations;
    }
  | {
      readonly tag: "unsupported";
      readonly issues: ReadonlyNonEmptyArray<
        SpellProcedureAdmissionIssue<
          "persistentAreaSaveDamage",
          FailedFact,
          SpellMechanicsBranchPath
        >
      >;
    } {
  const { header, operations } = input;
  const issue = ({
    failedFact,
    mechanicsPath,
  }: ManifestationFailure<FailedFact>) => ({
    tag: "spellProcedureAdmissionIssue" as const,
    procedure: "persistentAreaSaveDamage" as const,
    failedFact,
    mechanicsPath,
    message: `Unsupported ${input.areaName} persistent-area mechanics fact: ${failedFact}.`,
  });
  if (header.tag === "failed") {
    return {
      tag: "unsupported",
      issues: [
        issue(header.failure),
        ...(operations.tag === "failed" ? [issue(operations.failure)] : []),
      ],
    };
  }
  return operations.tag === "failed"
    ? { tag: "unsupported", issues: [issue(operations.failure)] }
    : {
        tag: "held",
        facts: {
          ...input.source.spellDefinitionRuleFacts,
          ...header.value,
          ...operations.value,
        },
      };
}

/** The parts of the record the spell runs: its header, attachment and operations. */
export function manifestationConsumedPaths(
  mechanics: ManifestationMechanics,
): ReadonlyNonEmptyArray<SpellMechanicsBranchPath> {
  return [
    spellMechanicsHeaderPath("level"),
    spellMechanicsHeaderPath("school"),
    spellMechanicsHeaderPath("range"),
    spellMechanicsHeaderPath("components"),
    spellMechanicsHeaderPath("duration"),
    spellMechanicsHeaderPath("castingTime"),
    spellMechanicsHeaderPath("family"),
    spellDurationValuePath(),
    spellOngoingAttachmentPath(),
    ...mechanics.operations.flatMap((_, index) => [
      spellOngoingOperationPath(PositiveInteger(index + 1)),
      spellOngoingOperationEffectPath(PositiveInteger(index + 1)),
    ]),
    ...spellConsumedMaterialEvidencePaths(mechanics.components),
  ];
}
