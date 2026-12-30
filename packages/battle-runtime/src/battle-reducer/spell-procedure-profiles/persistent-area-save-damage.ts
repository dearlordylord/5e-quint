import { Match, Schema } from "effect";
import type {
  SpellInvocationAdmittedByRegisteredProcedure,
  SpellProcedureDeclaration,
} from "./profile.ts";
import type {
  SpellMechanicsAdmissionSource,
  SpellProcedureMechanicsFacts,
  SpellProcedureMechanicsInvocation,
  SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";
import {
  resolveTranslatingPersistentAreaAreaHazard,
  sourceTurnTranslationPersistentAreaSaveDamageProfile,
} from "./source-turn-translation-persistent-area-save-damage.ts";
import {
  collisionRepositionPersistentAreaSaveDamageProfile,
  resolveRamMovablePersistentArea,
} from "./collision-reposition-persistent-area-save-damage.ts";
import {
  resolveStationaryPersistentAreaAreaHazard,
  stationaryPersistentAreaSaveDamageProfile,
} from "./stationary-persistent-area-save-damage.ts";
import {
  originAttachedPersistentAreaSaveDamageProfile,
  resolveOriginAttachedPersistentAreaAreaHazard,
} from "./origin-attached-persistent-area-save-damage.ts";
import { deflectingWallPersistentAreaSaveDamageProfile } from "./deflecting-wall-persistent-area-save-damage.ts";
import { restrainingPersistentAreaSaveDamageProfile } from "./restraining-persistent-area-save-damage.ts";
import { wallPersistentAreaSaveDamageProfile } from "./wall-persistent-area-save-damage.ts";
import {
  directedRepositionPersistentAreaSaveDamageProfile,
  resolveMovablePersistentArea,
} from "./directed-reposition-persistent-area-save-damage.ts";

import {
  resolveSourceTurnStrikePersistentArea,
  sourceTurnStrikePersistentAreaSaveDamageProfile,
} from "./source-turn-strike-persistent-area-save-damage.ts";
import {
  casterMovedPackPersistentAreaSaveDamageProfile,
  resolveCasterMovedPackPersistentArea,
} from "./caster-move-reposition-persistent-area-save-damage.ts";
import {
  resolveSpatialManifestationPersistentArea,
  spatialManifestationPersistentAreaSaveDamageProfile,
} from "./spatial-manifestation-persistent-area-save-damage.ts";

type PersistentAreaSaveDamageAdmissionResult =
  | ReturnType<
      typeof sourceTurnTranslationPersistentAreaSaveDamageProfile.admitMechanics
    >
  | ReturnType<
      typeof collisionRepositionPersistentAreaSaveDamageProfile.admitMechanics
    >
  | ReturnType<typeof stationaryPersistentAreaSaveDamageProfile.admitMechanics>
  | ReturnType<typeof restrainingPersistentAreaSaveDamageProfile.admitMechanics>
  | ReturnType<typeof wallPersistentAreaSaveDamageProfile.admitMechanics>
  | ReturnType<
      typeof deflectingWallPersistentAreaSaveDamageProfile.admitMechanics
    >
  | ReturnType<
      typeof directedRepositionPersistentAreaSaveDamageProfile.admitMechanics
    >
  | ReturnType<
      typeof originAttachedPersistentAreaSaveDamageProfile.admitMechanics
    >
  | ReturnType<
      typeof spatialManifestationPersistentAreaSaveDamageProfile.admitMechanics
    >
  | ReturnType<
      typeof casterMovedPackPersistentAreaSaveDamageProfile.admitMechanics
    >
  | ReturnType<
      typeof sourceTurnStrikePersistentAreaSaveDamageProfile.admitMechanics
    >;
type PersistentAreaSaveDamageAdmissionIssue = Extract<
  PersistentAreaSaveDamageAdmissionResult,
  { readonly tag: "unsupported" }
>["issues"][number];

function persistentAreaSaveDamageMechanicsAdmission(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  "persistentAreaSaveDamage",
  SpellProcedureMechanicsFacts,
  SpellProcedureMechanicsInvocation<"persistentAreaSaveDamage">,
  PersistentAreaSaveDamageAdmissionIssue
> {
  const inspections: readonly PersistentAreaSaveDamageAdmissionResult[] = [
    sourceTurnTranslationPersistentAreaSaveDamageProfile.admitMechanics(source),
    collisionRepositionPersistentAreaSaveDamageProfile.admitMechanics(source),
    stationaryPersistentAreaSaveDamageProfile.admitMechanics(source),
    restrainingPersistentAreaSaveDamageProfile.admitMechanics(source),
    wallPersistentAreaSaveDamageProfile.admitMechanics(source),
    deflectingWallPersistentAreaSaveDamageProfile.admitMechanics(source),
    directedRepositionPersistentAreaSaveDamageProfile.admitMechanics(source),
    originAttachedPersistentAreaSaveDamageProfile.admitMechanics(source),
    spatialManifestationPersistentAreaSaveDamageProfile.admitMechanics(source),
    casterMovedPackPersistentAreaSaveDamageProfile.admitMechanics(source),
    sourceTurnStrikePersistentAreaSaveDamageProfile.admitMechanics(source),
  ];
  const issues: PersistentAreaSaveDamageAdmissionIssue[] = [];
  for (const inspection of inspections) {
    if (inspection.tag === "unsupported") {
      issues.push(...inspection.issues);
    }
  }
  if (issues.length > 0) {
    const [firstIssue, ...remainingIssues] = issues;
    if (firstIssue !== undefined) {
      return { tag: "unsupported", issues: [firstIssue, ...remainingIssues] };
    }
  }
  const supported = inspections.find(
    (inspection) => inspection.tag === "supported",
  );
  if (supported?.tag === "supported") {
    return supported;
  }
  return { tag: "notRepresented" };
}

export const persistentAreaSaveDamageProfile: SpellProcedureDeclaration<
  "persistentAreaSaveDamage",
  SpellInvocationAdmittedByRegisteredProcedure<"persistentAreaSaveDamage">,
  SpellProcedureMechanicsFacts,
  PersistentAreaSaveDamageAdmissionIssue
> = {
  procedure: "persistentAreaSaveDamage",
  executionSchema: Schema.Union([
    sourceTurnTranslationPersistentAreaSaveDamageProfile.executionSchema,
    collisionRepositionPersistentAreaSaveDamageProfile.executionSchema,
    stationaryPersistentAreaSaveDamageProfile.executionSchema,
    restrainingPersistentAreaSaveDamageProfile.executionSchema,
    wallPersistentAreaSaveDamageProfile.executionSchema,
    deflectingWallPersistentAreaSaveDamageProfile.executionSchema,
    directedRepositionPersistentAreaSaveDamageProfile.executionSchema,
    originAttachedPersistentAreaSaveDamageProfile.executionSchema,
    spatialManifestationPersistentAreaSaveDamageProfile.executionSchema,
    casterMovedPackPersistentAreaSaveDamageProfile.executionSchema,
    sourceTurnStrikePersistentAreaSaveDamageProfile.executionSchema,
  ]),
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "unused",
  }),
  admitMechanics: persistentAreaSaveDamageMechanicsAdmission,
  discoverCastAct:
    sourceTurnTranslationPersistentAreaSaveDamageProfile.discoverCastAct,
  resolve: (input) =>
    Match.value(input.invocation).pipe(
      Match.when(
        { lifecycle: { kind: "sourceTurnTranslation" } },
        (invocation) =>
          resolveTranslatingPersistentAreaAreaHazard({
            ...input,
            invocation,
          }),
      ),
      Match.when({ lifecycle: { kind: "stationary" } }, (invocation) =>
        resolveStationaryPersistentAreaAreaHazard({
          ...input,
          invocation,
        }),
      ),
      Match.when({ lifecycle: { kind: "originAttached" } }, (invocation) =>
        resolveOriginAttachedPersistentAreaAreaHazard({
          ...input,
          invocation,
        }),
      ),
      Match.when(
        { lifecycle: { kind: "spatialManifestation" } },
        (invocation) =>
          resolveSpatialManifestationPersistentArea({
            ...input,
            invocation,
          }),
      ),
      Match.when({ lifecycle: { kind: "sourceTurnStrike" } }, (invocation) =>
        resolveSourceTurnStrikePersistentArea({
          ...input,
          invocation,
        }),
      ),
      Match.when(
        { lifecycle: { kind: "casterMoveReposition" } },
        (invocation) =>
          resolveCasterMovedPackPersistentArea({
            ...input,
            invocation,
          }),
      ),
      Match.when(
        {
          lifecycle: {
            kind: "casterActionReposition",
            collisionDisposition: "stopAndAffectAdjacent",
          },
        },
        (invocation) =>
          resolveRamMovablePersistentArea({
            ...input,
            invocation,
          }),
      ),
      Match.when(
        {
          lifecycle: {
            kind: "casterActionReposition",
            collisionDisposition: "ignoreObstacles",
          },
        },
        (invocation) =>
          resolveMovablePersistentArea({
            ...input,
            invocation,
          }),
      ),
      Match.exhaustive,
    ),
};
