import { SrdSurfaceJsonSchema } from "./schema.ts";

export {
  SRD_SURFACE_PUBLICATION_FILE_NAMES,
  SURFACE_PUBLICATION_MEMBERS,
} from "./publication-members.ts";

export const SRD_SURFACE_PUBLICATION_SCHEMA_ARTIFACT = SrdSurfaceJsonSchema;

export const SURFACE_SCHEMA_BOUND_MEASURES = ["definitions", "bytes"] as const;
export type SurfaceSchemaBoundMeasure =
  (typeof SURFACE_SCHEMA_BOUND_MEASURES)[number];

export const SRD_SURFACE_SCHEMA_BOUNDS = {
  definitions: 10_000,
  bytes: 5_000_000,
} as const satisfies Readonly<Record<SurfaceSchemaBoundMeasure, number>>;

export function surfacePublicationSchemaDefinitionCount(schema: {
  readonly $defs?: object;
}): number {
  return Object.keys(schema.$defs ?? {}).length;
}

export const SRD_SURFACE_SCHEMA_SIZE = {
  definitions: surfacePublicationSchemaDefinitionCount(
    SRD_SURFACE_PUBLICATION_SCHEMA_ARTIFACT,
  ),
  bytes: serializeSurfacePublicationArtifact(
    SRD_SURFACE_PUBLICATION_SCHEMA_ARTIFACT,
  ).byteLength,
} as const satisfies Readonly<Record<SurfaceSchemaBoundMeasure, number>>;

export function serializeSurfacePublicationArtifact(value: unknown): Buffer {
  // The generated schema is intentionally compact: Effect's encoded union
  // graph is large enough that pretty-print indentation exceeds Node's string
  // size limit without changing the language-neutral contract.
  return Buffer.from(`${JSON.stringify(value)}\n`, "utf8");
}
