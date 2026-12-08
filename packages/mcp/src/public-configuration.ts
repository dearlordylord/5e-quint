import { lstatSync, readlinkSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, isAbsolute, join, sep } from "node:path";
import { Option, Schema } from "effect";
import { MCP_TOOL_SURFACES } from "./mcp-tool-surface.ts";
import { PublicMcpOriginSchema } from "./public-origin.ts";
export const PUBLIC_MCP_DEPLOYMENT_ENVIRONMENTS = [
  "development",
  "staging",
  "production",
] as const;
export type PublicMcpDeploymentEnvironment =
  (typeof PUBLIC_MCP_DEPLOYMENT_ENVIRONMENTS)[number];

export const PublicMcpPublisherNameSchema = Schema.Trimmed.check(
  Schema.isNonEmpty(),
).pipe(Schema.brand("PublicMcpPublisherName"));
export type PublicMcpPublisherName = typeof PublicMcpPublisherNameSchema.Type;

export const PublicMcpConfigurationSchema = Schema.Struct({
  toolSurface: Schema.Literals(MCP_TOOL_SURFACES),
  authorizationDatabasePath: Schema.Trimmed.check(Schema.isNonEmpty()),
  authorizationSecret: Schema.Trimmed.check(Schema.isNonEmpty()).pipe(
    Schema.check(Schema.isMinLength(32)),
  ),
  databasePath: Schema.Trimmed.check(Schema.isNonEmpty()),
  hostname: Schema.Trimmed.check(Schema.isNonEmpty()),
  port: Schema.NumberFromString.pipe(
    Schema.check(Schema.isInt()),
    Schema.check(Schema.isBetween({ minimum: 1, maximum: 65_535 })),
  ),
  environment: Schema.Literals(PUBLIC_MCP_DEPLOYMENT_ENVIRONMENTS),
  release: Schema.Trimmed.check(Schema.isNonEmpty()),
  publisherName: PublicMcpPublisherNameSchema,
  publicOrigin: PublicMcpOriginSchema,
}).pipe(
  Schema.check(
    Schema.makeFilter(
      ({ databasePath, authorizationDatabasePath }) =>
        distinctSqliteDatabasePaths(databasePath, authorizationDatabasePath),
      {
        message:
          "Play Session and authorization storage must use distinct SQLite databases.",
      },
    ),
  ),
);

type DatabasePathIdentity =
  | {
      readonly tag: "existing";
      readonly path: string;
      readonly device: bigint;
      readonly inode: bigint;
    }
  | { readonly tag: "notYetCreated"; readonly path: string };

function databasePathIdentity(
  path: string,
): Option.Option<DatabasePathIdentity> {
  try {
    const canonicalPath = realpathSync.native(path);
    const status = statSync(canonicalPath, { bigint: true });
    return Option.some({
      tag: "existing",
      path: canonicalPath,
      device: status.dev,
      inode: status.ino,
    });
  } catch (cause) {
    if (!isMissingPath(cause)) return Option.none();
    try {
      if (!lstatSync(path).isSymbolicLink()) return Option.none();
      const target = readlinkSync(path);
      return databasePathIdentity(
        isAbsolute(target) ? target : `${dirname(path)}${sep}${target}`,
      );
    } catch (linkCause) {
      if (!isMissingPath(linkCause)) return Option.none();
    }
    const parent = dirname(path);
    if (parent === path) return Option.none();
    return Option.map(databasePathIdentity(parent), (identity) => ({
      tag: "notYetCreated" as const,
      path: join(identity.path, basename(path)),
    }));
  }
}

function distinctSqliteDatabasePaths(first: string, second: string): boolean {
  const firstIdentity = databasePathIdentity(first);
  const secondIdentity = databasePathIdentity(second);
  if (Option.isNone(firstIdentity) || Option.isNone(secondIdentity))
    return false;
  const left = firstIdentity.value;
  const right = secondIdentity.value;
  if (left.path === right.path) return false;
  return (
    left.tag !== "existing" ||
    right.tag !== "existing" ||
    left.device !== right.device ||
    left.inode !== right.inode
  );
}

function isMissingPath(cause: unknown): boolean {
  return cause instanceof Error && "code" in cause && cause.code === "ENOENT";
}
