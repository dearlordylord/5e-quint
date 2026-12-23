// Admission checks shared by the profiles of a lingering area that is cast as
// an action at a point and lasts with Concentration (Black Tentacles, Wall of
// Fire, Wind Wall). Each profile names its own level, range, duration and
// operations.
import { PositiveInteger } from "@dnd/shared/types";
import {
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellOngoingAttachmentPath,
  spellOngoingAuthoredConditionalMechanicPath,
  spellOngoingInitialPhasePath,
  spellOngoingOperationEffectPath,
  spellOngoingOperationPath,
  type SpellMechanicsBranchPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { SpellMechanics } from "@dnd/surface/surface/types";

import {
  spellConsumedMaterialEvidencePaths,
  spellDurationChildCoordinates,
  spellDurationChildPath,
  type SpellOngoingMechanics,
  type SpellOngoingOperationOccurrence,
} from "./spell-mechanics-admission.ts";

type OngoingOperation = SpellOngoingMechanics["operations"][number];

export type LingeringAreaFailure<FailedFact extends string> = {
  readonly failedFact: FailedFact;
  readonly mechanicsPath: SpellMechanicsBranchPath;
};

export function failureUnless<const FailedFact extends string>(
  supported: boolean,
  failedFact: FailedFact,
  mechanicsPath: SpellMechanicsBranchPath,
): readonly LingeringAreaFailure<FailedFact>[] {
  return supported ? [] : [{ failedFact, mechanicsPath }];
}

export function lingeringAreaHeaderFailures(
  mechanics: SpellOngoingMechanics,
  supported: { readonly level: number; readonly rangeFeet: number },
) {
  return [
    ...failureUnless(
      mechanics.level === supported.level,
      "level",
      spellMechanicsHeaderPath("level"),
    ),
    ...failureUnless(
      mechanics.castingTime.kind === "action",
      "castingTime",
      spellMechanicsHeaderPath("castingTime"),
    ),
    ...failureUnless(
      isPointRange(mechanics.range, supported.rangeFeet),
      "range",
      spellMechanicsHeaderPath("range"),
    ),
    ...(mechanics.authoredConditionalMechanics ?? []).map(
      (_mechanic, index) => ({
        failedFact: "authoredConditionalMechanics" as const,
        mechanicsPath: spellOngoingAuthoredConditionalMechanicPath(
          PositiveInteger(index + 1),
        ),
      }),
    ),
  ];
}

function isPointRange(range: SpellMechanics["range"], feet: number): boolean {
  return range.kind === "point" && range.feet === feet;
}

export function concentrationMinutesFailures(
  duration: SpellMechanics["duration"],
  minutes: number,
) {
  return [
    ...failureUnless(
      duration.kind === "concentration" &&
        duration.upTo.unit === "minute" &&
        duration.upTo.amount === minutes,
      "durationValue",
      spellDurationValuePath(),
    ),
    ...spellDurationChildCoordinates(duration).map((child) => ({
      failedFact: "durationEnding" as const,
      mechanicsPath: spellDurationChildPath(child),
    })),
  ];
}

/**
 * One operation a profile expects, found by its trigger, and by its effect too
 * where several share that trigger.
 */
export type LingeringAreaOperationRole = {
  readonly trigger: OngoingOperation["trigger"]["kind"];
  readonly effect?: OngoingOperation["effect"]["kind"];
  readonly failedFact: string;
  readonly supports: (operation: OngoingOperation | undefined) => boolean;
};

type LingeringAreaOperation<Role extends LingeringAreaOperationRole> = {
  readonly role: Role;
  readonly occurrence: SpellOngoingOperationOccurrence | undefined;
  /** Where the operation is, or where this spell authors it when it is missing. */
  readonly ordinal: PositiveInteger;
};

export function lingeringAreaOperations<
  Role extends LingeringAreaOperationRole,
>(
  roles: readonly Role[],
  occurrences: readonly SpellOngoingOperationOccurrence[],
): readonly LingeringAreaOperation<Role>[] {
  return roles.map((role, index) => {
    const occurrence = occurrences.find(
      ({ operation }) =>
        operation.trigger.kind === role.trigger &&
        (role.effect === undefined || operation.effect.kind === role.effect),
    );
    return {
      role,
      occurrence,
      ordinal: occurrence?.ordinal ?? PositiveInteger(index + 1),
    };
  });
}

/** The roles no operation fills, and the operations that fill no role. */
export function lingeringAreaOperationFailures<
  Role extends LingeringAreaOperationRole,
>(
  roles: readonly Role[],
  occurrences: readonly SpellOngoingOperationOccurrence[],
): readonly LingeringAreaFailure<Role["failedFact"] | "operationCount">[] {
  const operations = lingeringAreaOperations(roles, occurrences);
  return [
    ...operations.flatMap(({ role, occurrence, ordinal }) =>
      failureUnless<Role["failedFact"]>(
        role.supports(occurrence?.operation),
        role.failedFact,
        spellOngoingOperationEffectPath(ordinal),
      ),
    ),
    ...occurrences
      .filter(
        (candidate) =>
          !operations.some(({ occurrence }) => occurrence === candidate),
      )
      .map(({ ordinal }) => ({
        failedFact: "operationCount" as const,
        mechanicsPath: spellOngoingOperationPath(ordinal),
      })),
  ];
}

/** The parts of the record a lingering area's admission has read. */
export function lingeringAreaConsumedPaths(
  mechanics: SpellOngoingMechanics,
  occurrences: readonly SpellOngoingOperationOccurrence[],
) {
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
    spellOngoingInitialPhasePath(),
    ...occurrences.flatMap(({ ordinal }) => [
      spellOngoingOperationPath(ordinal),
      spellOngoingOperationEffectPath(ordinal),
    ]),
    ...spellConsumedMaterialEvidencePaths(mechanics.components),
  ] as const;
}
