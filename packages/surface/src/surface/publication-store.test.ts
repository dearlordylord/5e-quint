import { Effect, Option, Result } from "effect";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  SRD_SURFACE_PUBLICATION_FILE_NAMES,
  type SurfacePublicationArtifacts,
} from "./publication-artifacts.ts";
import {
  LEASE_FAILURE_PHASES,
  makeSurfacePublicationStore,
} from "./publication-store.ts";

type StoreInput = Parameters<typeof makeSurfacePublicationStore>[0];
type FileSystem = NonNullable<StoreInput["fileSystem"]>;
type MemoryEntry =
  | { readonly kind: "directory" }
  | { readonly kind: "file"; readonly contents: Buffer }
  | { readonly kind: "link"; readonly target: string };
const ROOT = "/store";
const PUBLIC_PATH = join(ROOT, "publication");
const STAGING_PATH = join(ROOT, ".surface-publication-next");
const OLD_ARTIFACTS = {
  aggregate: Buffer.from("old aggregate"),
  schema: Buffer.from("old schema"),
} satisfies SurfacePublicationArtifacts;
const NEW_ARTIFACTS = {
  aggregate: Buffer.from("new aggregate"),
  schema: Buffer.from("new schema"),
} satisfies SurfacePublicationArtifacts;

function memoryFileSystem() {
  const entries = new Map<string, MemoryEntry>([[ROOT, { kind: "directory" }]]);
  const lookup = (path: string) => {
    const entry = entries.get(path);
    if (entry === undefined) throw new Error(`missing ${path}`);
    return entry;
  };
  const insert = (path: string, entry: MemoryEntry) => {
    if (lookup(dirname(path)).kind !== "directory" || entries.has(path)) {
      throw new Error(`cannot insert ${path}`);
    }
    entries.set(path, entry);
  };
  const list: FileSystem["list"] = (path) => {
    if (lookup(path).kind !== "directory")
      throw new Error(`invalid directory ${path}`);
    return [...entries]
      .filter(([key]) => dirname(key) === path)
      .map(([key, entry]) => ({ name: basename(key), kind: entry.kind }));
  };
  const fileSystem: FileSystem = {
    canonicalize: (path) => path,
    inspect: (path) => entries.get(path)?.kind,
    list,
    read: (path) => {
      const entry = lookup(path);
      if (entry.kind !== "file") throw new Error(`invalid file ${path}`);
      return Buffer.from(entry.contents);
    },
    readLink: (path) => {
      const entry = lookup(path);
      if (entry.kind !== "link") throw new Error(`invalid link ${path}`);
      return entry.target;
    },
    createDirectory: (path) => insert(path, { kind: "directory" }),
    write: (path, contents) =>
      insert(path, { kind: "file", contents: Buffer.from(contents) }),
    link: (target, path) => insert(path, { kind: "link", target }),
    swap: (from, to) => {
      entries.set(to, lookup(from));
      entries.delete(from);
    },
    unlink: (path) => {
      if (lookup(path).kind === "directory")
        throw new Error(`cannot unlink ${path}`);
      entries.delete(path);
    },
    removeDirectory: (path) => {
      if (list(path).length > 0)
        throw new Error(`cannot remove populated directory ${path}`);
      entries.delete(path);
    },
  };
  return { fileSystem, entries };
}

const memoryStore = (
  fileSystem: FileSystem,
  artifacts: SurfacePublicationArtifacts,
) =>
  makeSurfacePublicationStore({
    parent: ROOT,
    fileSystem,
    acquireArtifacts: Effect.succeed(artifacts),
  });

describe("Surface publication store", () => {
  it("writes alternating owned directories and resolves the public pair", async () => {
    const parent = mkdtempSync(join(tmpdir(), "surface-publication-"));
    try {
      const first = makeSurfacePublicationStore({
        parent,
        acquireArtifacts: Effect.succeed(OLD_ARTIFACTS),
      });
      const next = makeSurfacePublicationStore({
        parent,
        acquireArtifacts: Effect.succeed(NEW_ARTIFACTS),
      });
      await expect(Effect.runPromise(first("read"))).resolves.toEqual({
        kind: "read",
        artifacts: Option.none(),
      });
      await Effect.runPromise(first("publish"));
      const publicPath = join(parent, "publication");
      const firstTarget = readlinkSync(publicPath);
      await Effect.runPromise(next("publish"));
      expect(readlinkSync(publicPath)).not.toBe(firstTarget);
      expect(
        readFileSync(
          join(publicPath, SRD_SURFACE_PUBLICATION_FILE_NAMES.schema),
        ),
      ).toEqual(NEW_ARTIFACTS.schema);
      await expect(Effect.runPromise(next("read"))).resolves.toEqual({
        kind: "read",
        artifacts: Option.some(NEW_ARTIFACTS),
      });
      await Effect.runPromise(first("publish"));
      expect(readlinkSync(publicPath)).toBe(firstTarget);
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  it.each([
    ["before slot completion", "write", OLD_ARTIFACTS],
    ["before swapping the public link", "swap", OLD_ARTIFACTS],
    ["after swapping the public link", "swap", NEW_ARTIFACTS],
  ] as const)(
    "preserves a complete pair after a failure %s",
    async (point, operation, visible) => {
      const { fileSystem, entries } = memoryFileSystem();
      const original = memoryStore(fileSystem, OLD_ARTIFACTS);
      await Effect.runPromise(original("publish"));
      const faulty = memoryStore(
        {
          ...fileSystem,
          write: (path, bytes) => {
            if (
              operation === "write" &&
              basename(path) === SRD_SURFACE_PUBLICATION_FILE_NAMES.schema
            ) {
              throw new Error(point);
            }
            fileSystem.write(path, bytes);
          },
          swap: (from, to) => {
            if (point === "after swapping the public link")
              fileSystem.swap(from, to);
            if (operation === "swap") throw new Error(point);
            fileSystem.swap(from, to);
          },
        },
        NEW_ARTIFACTS,
      );
      const result = await Effect.runPromise(Effect.result(faulty("publish")));
      expect(Result.isFailure(result) && result.failure).toMatchObject({
        kind: "fileSystem",
        operation,
      });

      await expect(Effect.runPromise(original("read"))).resolves.toEqual({
        kind: "read",
        artifacts: Option.some(visible),
      });
      expect(entries.has(STAGING_PATH)).toBe(
        point === "before swapping the public link",
      );
      await Effect.runPromise(
        memoryStore(fileSystem, NEW_ARTIFACTS)("publish"),
      );
      expect(entries.has(STAGING_PATH)).toBe(false);
      await expect(Effect.runPromise(original("read"))).resolves.toEqual({
        kind: "read",
        artifacts: Option.some(NEW_ARTIFACTS),
      });
      expect(entries.has(PUBLIC_PATH)).toBe(true);
    },
  );

  it("reports interrupted recovery without losing the old pair", async () => {
    const { fileSystem, entries } = memoryFileSystem();
    const original = memoryStore(fileSystem, OLD_ARTIFACTS);
    await Effect.runPromise(original("publish"));
    const unpublished = memoryStore(
      {
        ...fileSystem,
        swap: () => {
          throw new Error("interrupted swap");
        },
      },
      NEW_ARTIFACTS,
    );
    const publication = await Effect.runPromise(
      Effect.result(unpublished("publish")),
    );
    expect(Result.isFailure(publication)).toBe(true);
    const failingRecovery = memoryStore(
      {
        ...fileSystem,
        unlink: () => {
          throw new Error("interrupted recovery");
        },
      },
      NEW_ARTIFACTS,
    );
    const recovery = await Effect.runPromise(
      Effect.result(failingRecovery("publish")),
    );
    expect(Result.isFailure(recovery) && recovery.failure).toMatchObject({
      kind: "fileSystem",
      path: STAGING_PATH,
      operation: "unlink",
    });
    expect(entries.has(STAGING_PATH)).toBe(true);
    await expect(Effect.runPromise(original("read"))).resolves.toEqual({
      kind: "read",
      artifacts: Option.some(OLD_ARTIFACTS),
    });
  });

  it("cleans up a partial ownership marker from its own failed creation", async () => {
    const { fileSystem, entries } = memoryFileSystem();
    const original = memoryStore(fileSystem, OLD_ARTIFACTS);
    await Effect.runPromise(original("publish"));
    const alternate = join(ROOT, ".surface-publication-b");
    const truncatedMarker = memoryStore(
      {
        ...fileSystem,
        write: (path, bytes) => {
          fileSystem.write(path, bytes.subarray(0, 3));
          throw new Error("interrupted marker write");
        },
      },
      NEW_ARTIFACTS,
    );
    const result = await Effect.runPromise(
      Effect.result(truncatedMarker("publish")),
    );
    expect(Result.isFailure(result) && result.failure).toMatchObject({
      kind: "fileSystem",
      operation: "write",
    });
    expect(entries.has(alternate)).toBe(false);
    await expect(Effect.runPromise(original("read"))).resolves.toEqual({
      kind: "read",
      artifacts: Option.some(OLD_ARTIFACTS),
    });
    await Effect.runPromise(memoryStore(fileSystem, NEW_ARTIFACTS)("publish"));
    await expect(Effect.runPromise(original("read"))).resolves.toEqual({
      kind: "read",
      artifacts: Option.some(NEW_ARTIFACTS),
    });
  });

  it("preflights both the inactive slot and staging link before recovery", async () => {
    const { fileSystem, entries } = memoryFileSystem();
    const original = memoryStore(fileSystem, OLD_ARTIFACTS);
    await Effect.runPromise(original("publish"));
    const inactive = ".surface-publication-b";
    fileSystem.createDirectory(join(ROOT, inactive));
    fileSystem.link(inactive, STAGING_PATH);
    const savedEntries = new Map(entries);
    const result = await Effect.runPromise(Effect.result(original("publish")));
    expect(Result.isFailure(result) && result.failure).toEqual({
      kind: "invalidEntry",
      path: join(ROOT, inactive, ".surface-publication-owner"),
    });
    expect(entries).toEqual(savedEntries);
    await expect(Effect.runPromise(original("read"))).resolves.toEqual({
      kind: "read",
      artifacts: Option.some(OLD_ARTIFACTS),
    });
    expect(entries).toEqual(savedEntries);
  });

  it("propagates a typed lease failure before file access or artifact acquisition", async () => {
    const { fileSystem, entries } = memoryFileSystem();
    const denied = {
      kind: "lease",
      phase: LEASE_FAILURE_PHASES[0],
      cause: "denied",
    } as const;
    const store = makeSurfacePublicationStore({
      parent: ROOT,
      acquireArtifacts: Effect.succeed(OLD_ARTIFACTS),
      fileSystem: {
        ...fileSystem,
        inspect: () => {
          throw new Error("unexpected publication inspection");
        },
      },
      lease: {
        hold: (canonicalParent) => {
          expect(canonicalParent).toBe(ROOT);
          return Effect.fail(denied);
        },
      },
    });
    await expect(
      Effect.runPromise(Effect.result(store("publish"))),
    ).resolves.toEqual(Result.fail(denied));
    expect(entries.size).toBe(1);
  });

  it("leaves unknown and linked entries untouched", async () => {
    const parent = mkdtempSync(join(tmpdir(), "surface-publication-"));
    try {
      const store = makeSurfacePublicationStore({
        parent,
        acquireArtifacts: Effect.succeed(OLD_ARTIFACTS),
      });
      const slot = join(parent, ".surface-publication-a");
      mkdirSync(slot);
      const unrelated = join(slot, "unrelated");
      writeFileSync(unrelated, "untouched");
      const state = await Effect.runPromise(Effect.result(store("publish")));
      expect(Result.isFailure(state) && state.failure).toEqual({
        kind: "invalidEntry",
        path: unrelated,
      });
      expect(readFileSync(unrelated, "utf8")).toBe("untouched");
      symlinkSync(slot, join(parent, "publication"), "dir");
      const linked = await Effect.runPromise(Effect.result(store("read")));
      expect(Result.isFailure(linked) && linked.failure).toEqual({
        kind: "invalidEntry",
        path: join(parent, "publication"),
      });
      expect(readlinkSync(join(parent, "publication"))).toBe(slot);
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });
  it.each([
    ["directory", ROOT + "/publication"],
    ["dangling", ROOT + "/.surface-publication-a"],
    [
      "missing schema",
      ROOT + "/.surface-publication-a/srd-surface.schema.json",
    ],
  ] as const)(
    "rejects a %s public entry without changing the store",
    async (scenario, path) => {
      const { fileSystem, entries } = memoryFileSystem();
      const store = memoryStore(fileSystem, OLD_ARTIFACTS);
      const slot = ".surface-publication-a";
      if (scenario === "directory") {
        fileSystem.createDirectory(PUBLIC_PATH);
      } else if (scenario === "dangling") {
        fileSystem.link(slot, PUBLIC_PATH);
      } else {
        await Effect.runPromise(store("publish"));
        fileSystem.unlink(path);
      }
      const before = new Map(entries);

      const result = await Effect.runPromise(Effect.result(store("read")));
      expect(Result.isFailure(result) && result.failure).toEqual({
        kind: "invalidEntry",
        path,
      });
      expect(entries).toEqual(before);
    },
  );

  it.each(["file", "wrong owner", "staging points at active"] as const)(
    "preserves the active pair when the inactive publication state contains a %s",
    async (scenario) => {
      const { fileSystem, entries } = memoryFileSystem();
      const original = memoryStore(fileSystem, OLD_ARTIFACTS);
      const next = memoryStore(fileSystem, NEW_ARTIFACTS);
      await Effect.runPromise(original("publish"));
      const inactive = join(ROOT, ".surface-publication-b");
      const marker = join(inactive, ".surface-publication-owner");
      let rejectedPath: string;
      if (scenario === "file") {
        fileSystem.write(inactive, Buffer.from("unowned"));
        rejectedPath = inactive;
      } else if (scenario === "wrong owner") {
        fileSystem.createDirectory(inactive);
        fileSystem.write(
          marker,
          fileSystem.read(
            join(ROOT, ".surface-publication-a", ".surface-publication-owner"),
          ),
        );
        rejectedPath = marker;
      } else {
        entries.set(STAGING_PATH, {
          kind: "link",
          target: fileSystem.readLink(PUBLIC_PATH),
        });
        rejectedPath = STAGING_PATH;
      }
      const before = new Map(entries);

      const result = await Effect.runPromise(Effect.result(next("publish")));
      expect(Result.isFailure(result) && result.failure).toEqual({
        kind: "invalidEntry",
        path: rejectedPath,
      });
      expect(entries).toEqual(before);
      await expect(Effect.runPromise(original("read"))).resolves.toEqual({
        kind: "read",
        artifacts: Option.some(OLD_ARTIFACTS),
      });
    },
  );

  it.each(["absent", "foreign link"] as const)(
    "preserves the marker write failure when its cleanup observes %s",
    async (scenario) => {
      const { fileSystem, entries } = memoryFileSystem();
      const cause = new Error("ownership write failed");
      const slot = join(ROOT, ".surface-publication-a");
      const marker = join(slot, ".surface-publication-owner");
      const foreign = join(ROOT, "foreign");
      fileSystem.write(foreign, Buffer.from("foreign"));
      const store = memoryStore(
        {
          ...fileSystem,
          write: () => {
            if (scenario === "foreign link") {
              entries.set(marker, { kind: "link", target: foreign });
            }
            throw cause;
          },
        },
        OLD_ARTIFACTS,
      );
      const writeFailure = {
        kind: "fileSystem",
        operation: "write",
        path: marker,
        cause,
      };

      const result = await Effect.runPromise(Effect.result(store("publish")));
      if (scenario === "absent") {
        expect(Result.isFailure(result) && result.failure).toEqual(
          writeFailure,
        );
        expect(entries.has(slot)).toBe(false);
      } else {
        expect(Result.isFailure(result) && result.failure).toEqual({
          kind: "markerCleanup",
          writeFailure,
          cleanupFailure: { kind: "invalidEntry", path: marker },
        });
        expect(fileSystem.readLink(marker)).toBe(foreign);
      }
      expect(entries.has(PUBLIC_PATH)).toBe(false);
      expect(fileSystem.read(foreign).toString()).toBe("foreign");
    },
  );

  it("reports artifact acquisition failure without changing either slot", async () => {
    const { fileSystem, entries } = memoryFileSystem();
    const old = memoryStore(fileSystem, OLD_ARTIFACTS);
    await Effect.runPromise(old("publish"));
    const before = new Map(entries);
    const error = { kind: "invalidSource" } as const;
    const rejected = makeSurfacePublicationStore({
      parent: ROOT,
      fileSystem,
      acquireArtifacts: Effect.fail(error),
    });

    await expect(
      Effect.runPromise(Effect.result(rejected("publish"))),
    ).resolves.toEqual(Result.fail({ kind: "artifactSource", cause: error }));
    expect(entries).toEqual(before);
  });
});
