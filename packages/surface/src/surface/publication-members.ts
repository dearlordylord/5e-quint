export const SURFACE_PUBLICATION_MEMBERS = ["aggregate", "schema"] as const;
export type SurfacePublicationMember =
  (typeof SURFACE_PUBLICATION_MEMBERS)[number];
export type SurfacePublicationArtifacts = Readonly<
  Record<SurfacePublicationMember, Uint8Array>
>;

export const SRD_SURFACE_PUBLICATION_FILE_NAMES = {
  aggregate: "srd-surface.json",
  schema: "srd-surface.schema.json",
} as const satisfies Readonly<Record<SurfacePublicationMember, string>>;
