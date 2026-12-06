import {
  linkSync,
  mkdtempSync,
  mkdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { Result, Schema } from "effect";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { PublicMcpConfigurationSchema } from "./public-configuration.ts";

const decode = Schema.decodeUnknownResult(PublicMcpConfigurationSchema);
function configuration(
  databasePath: string,
  authorizationDatabasePath: string,
) {
  return {
    toolSurface: "regular",
    databasePath,
    authorizationDatabasePath,
    authorizationSecret: "synthetic-configuration-secret-32-characters",
    hostname: "127.0.0.1",
    port: "8787",
    environment: "development",
    release: "synthetic",
    publisherName: "Synthetic Publisher",
    publicOrigin: "https://oracle.example.test",
  };
}

describe("public configuration storage ownership", () => {
  let scratch: string;
  beforeEach(() => {
    scratch = mkdtempSync(join(tmpdir(), "dnd-storage-identity-"));
  });
  afterEach(() => {
    rmSync(scratch, { recursive: true, force: true });
  });

  test("admits distinct existing files and distinct not-yet-created paths", () => {
    const first = join(scratch, "play.sqlite");
    const second = join(scratch, "auth.sqlite");
    expect(Result.isSuccess(decode(configuration(first, second)))).toBe(true);
    writeFileSync(first, "");
    writeFileSync(second, "");
    expect(Result.isSuccess(decode(configuration(first, second)))).toBe(true);
    expect(
      Result.isSuccess(
        decode(
          configuration(
            join(scratch, "future", "play.sqlite"),
            join(scratch, "future", "auth.sqlite"),
          ),
        ),
      ),
    ).toBe(true);
  });

  test("rejects identical, relative and dot-segment aliases before files exist", () => {
    const path = join(scratch, "play.sqlite");
    for (const alias of [
      path,
      relative(process.cwd(), path),
      `${scratch}/child/../play.sqlite`,
    ]) {
      const result = decode(configuration(path, alias));
      expect(Result.isFailure(result)).toBe(true);
      if (Result.isFailure(result))
        expect(result.failure.message).toContain("distinct SQLite databases");
    }
  });

  test("rejects symlink and hard-link aliases of an existing database", () => {
    const path = join(scratch, "play.sqlite");
    writeFileSync(path, "");
    const symlink = join(scratch, "symlink.sqlite");
    symlinkSync(path, symlink);
    const hardLink = join(scratch, "hardlink.sqlite");
    linkSync(path, hardLink);
    for (const alias of [symlink, hardLink])
      expect(Result.isFailure(decode(configuration(path, alias)))).toBe(true);
  });

  test("rejects aliases through a symlinked directory before database creation", () => {
    const directory = join(scratch, "actual");
    mkdirSync(directory);
    const alias = join(scratch, "alias");
    symlinkSync(directory, alias);
    expect(
      Result.isFailure(
        decode(
          configuration(
            join(directory, "future", "same.sqlite"),
            join(alias, "future", "same.sqlite"),
          ),
        ),
      ),
    ).toBe(true);
    expect(
      Result.isSuccess(
        decode(
          configuration(
            join(directory, "future", "play.sqlite"),
            join(alias, "future", "auth.sqlite"),
          ),
        ),
      ),
    ).toBe(true);
  });

  test("rejects a dangling symlink to the same not-yet-created database", () => {
    const target = join(scratch, "future.sqlite");
    const alias = join(scratch, "alias.sqlite");
    symlinkSync("future.sqlite", alias);
    expect(Result.isFailure(decode(configuration(target, alias)))).toBe(true);
  });

  test("resolves parent traversal after following a directory symlink", () => {
    const actual = join(scratch, "actual");
    const nested = join(actual, "nested");
    mkdirSync(nested, { recursive: true });
    const shortcut = join(scratch, "shortcut");
    symlinkSync(nested, shortcut);
    const target = join(actual, "same.sqlite");
    const alias = `${shortcut}/../same.sqlite`;
    expect(Result.isFailure(decode(configuration(target, alias)))).toBe(true);
    writeFileSync(target, "");
    expect(Result.isFailure(decode(configuration(target, alias)))).toBe(true);
  });

  test("rejects unresolved filesystem identities", () => {
    const loop = join(scratch, "loop");
    symlinkSync(loop, loop);
    expect(
      Result.isFailure(
        decode(configuration(join(scratch, "play.sqlite"), loop)),
      ),
    ).toBe(true);
  });
});
