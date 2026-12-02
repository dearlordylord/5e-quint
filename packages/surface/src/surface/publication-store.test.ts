import { Effect, Option, Result, Semaphore } from "effect";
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
} from "./publication-members.ts";
import { makeSurfacePublicationStore } from "./publication-store.ts";
import { PUBLICATION_LEAF, LEASE_FAILURE_PHASES } from "./publication-lease.ts";

type StoreInput = Parameters<typeof makeSurfacePublicationStore>[0];
type FileSystem = NonNullable<StoreInput["fileSystem"]>;
type MemoryEntry =
  | { readonly kind: "directory" }
  | { readonly kind: "file"; readonly contents: Buffer }
  | { readonly kind: "link"; readonly target: string };
const ROOT = "/store";
const PUBLIC_PATH = join(ROOT, "publication");
const STAGING_PATH = join(ROOT, ".surface-publication-next");
const STAGED_MEMBER = ".surface-publication-member";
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
  };
  return { fileSystem, entries };
}

const memoryLease = Semaphore.makeUnsafe(1);

const memoryStore = (
  fileSystem: FileSystem,
  artifacts: SurfacePublicationArtifacts,
) =>
  makeSurfacePublicationStore({
    parent: ROOT,
    fileSystem,
    lease: {
      hold: (_identity, operation) => memoryLease.withPermits(1)(operation),
    },
    acquireArtifacts: Effect.succeed(artifacts),
  });

describe("Surface publication store", () => {
  it.skipIf(process.platform !== "linux")(
    "writes alternating owned directories and resolves the public pair",
    async () => {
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
    },
  );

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
              Buffer.from(bytes).equals(NEW_ARTIFACTS.schema)
            ) {
              throw new Error(point);
            }
            fileSystem.write(path, bytes);
          },
          swap: (from, to) => {
            if (operation !== "swap" || to !== PUBLIC_PATH) {
              fileSystem.swap(from, to);
              return;
            }
            if (point === "after swapping the public link")
              fileSystem.swap(from, to);
            throw new Error(point);
          },
        },
        NEW_ARTIFACTS,
      );
      const result = await Effect.runPromise(Effect.result(faulty("publish")));
      expect(Result.isFailure(result) && result.failure).toMatchObject({
        kind: "fileSystem",
        operation,
      });

      await expect(Effect.runPromise(original("inspect"))).resolves.toEqual({
        kind: "read",
        artifacts: Option.some(visible),
      });
      expect(entries.has(STAGING_PATH)).toBe(
        point === "before swapping the public link",
      );
      await expect(Effect.runPromise(original("read"))).resolves.toEqual({
        kind: "read",
        artifacts: Option.some(visible),
      });
      expect(entries.has(STAGING_PATH)).toBe(false);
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
        swap: (from, to) => {
          if (to === PUBLIC_PATH) throw new Error("interrupted swap");
          fileSystem.swap(from, to);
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
      Effect.result(failingRecovery("recover")),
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

  it("resumes a reserved slot after interruption before directory creation", async () => {
    const { fileSystem, entries } = memoryFileSystem();
    const original = memoryStore(fileSystem, OLD_ARTIFACTS);
    await Effect.runPromise(original("publish"));
    const alternate = join(ROOT, ".surface-publication-b");
    const interruptedSetup = memoryStore(
      {
        ...fileSystem,
        createDirectory: () => {
          throw new Error("interrupted before directory creation");
        },
      },
      NEW_ARTIFACTS,
    );
    const result = await Effect.runPromise(
      Effect.result(interruptedSetup("publish")),
    );
    expect(Result.isFailure(result) && result.failure).toMatchObject({
      kind: "fileSystem",
      operation: "createDirectory",
    });
    expect(entries.has(alternate)).toBe(false);
    expect(entries.has(alternate + ".owner")).toBe(true);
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
      path: join(ROOT, inactive),
    });
    expect(entries).toEqual(savedEntries);
    await expect(
      Effect.runPromise(Effect.result(original("inspect"))),
    ).resolves.toEqual(result);
    expect(entries).toEqual(savedEntries);
  });

  it("preserves an inactive slot whose ownership metadata names another slot", async () => {
    const { fileSystem, entries } = memoryFileSystem();
    const store = memoryStore(fileSystem, OLD_ARTIFACTS);
    await Effect.runPromise(store("publish"));
    const inactive = ".surface-publication-b";
    const marker = join(ROOT, inactive + ".owner");
    const activeMarker = fileSystem.readLink(
      join(ROOT, ".surface-publication-a.owner"),
    );
    fileSystem.link(activeMarker, marker);
    fileSystem.createDirectory(join(ROOT, inactive));
    fileSystem.write(
      join(ROOT, inactive, SRD_SURFACE_PUBLICATION_FILE_NAMES.aggregate),
      NEW_ARTIFACTS.aggregate,
    );
    fileSystem.link(inactive, STAGING_PATH);
    const malformed = new Map(entries);

    const result = await Effect.runPromise(Effect.result(store("recover")));
    expect(Result.isFailure(result) && result.failure).toEqual({
      kind: "invalidEntry",
      path: marker,
    });
    expect(entries).toEqual(malformed);
    await expect(
      Effect.runPromise(Effect.result(store("inspect"))),
    ).resolves.toEqual(result);
    expect(entries).toEqual(malformed);
  });

  it("rejects an unowned second slot before the first publication", async () => {
    const { fileSystem, entries } = memoryFileSystem();
    const store = memoryStore(fileSystem, OLD_ARTIFACTS);
    const standby = join(ROOT, ".surface-publication-b");
    fileSystem.createDirectory(standby);
    fileSystem.write(join(standby, STAGED_MEMBER), Buffer.from("foreign"));
    const before = new Map(entries);

    for (const operation of ["inspect", "publish", "recover"] as const) {
      const result = await Effect.runPromise(Effect.result(store(operation)));
      expect(Result.isFailure(result) && result.failure).toEqual({
        kind: "invalidEntry",
        path: standby,
      });
      expect(entries).toEqual(before);
    }
  });

  it("inspects the staging link without changing it", async () => {
    const { fileSystem, entries } = memoryFileSystem();
    const store = memoryStore(fileSystem, OLD_ARTIFACTS);
    await Effect.runPromise(store("publish"));
    fileSystem.link(fileSystem.readLink(PUBLIC_PATH), STAGING_PATH);
    const before = new Map(entries);

    const result = await Effect.runPromise(Effect.result(store("inspect")));
    expect(Result.isFailure(result) && result.failure).toEqual({
      kind: "invalidEntry",
      path: STAGING_PATH,
    });
    expect(entries).toEqual(before);
  });

  it.each(["aggregate", "schema"] as const)(
    "recovers a partial %s write without discarding a complete standby",
    async (interruptedMember) => {
      const { fileSystem, entries } = memoryFileSystem();
      const original = memoryStore(fileSystem, OLD_ARTIFACTS);
      const replacement = memoryStore(fileSystem, NEW_ARTIFACTS);
      await Effect.runPromise(original("publish"));
      const interrupted = memoryStore(
        {
          ...fileSystem,
          write: (path, bytes) => {
            if (Buffer.from(bytes).equals(NEW_ARTIFACTS[interruptedMember])) {
              fileSystem.write(path, bytes.subarray(0, 4));
              throw new Error("interrupted member write");
            }
            fileSystem.write(path, bytes);
          },
        },
        NEW_ARTIFACTS,
      );
      const result = await Effect.runPromise(
        Effect.result(interrupted("publish")),
      );
      expect(Result.isFailure(result) && result.failure).toMatchObject({
        kind: "fileSystem",
        operation: "write",
      });
      const standby = join(ROOT, ".surface-publication-b");
      const beforeInspection = new Map(entries);
      await expect(Effect.runPromise(original("inspect"))).resolves.toEqual({
        kind: "read",
        artifacts: Option.some(OLD_ARTIFACTS),
      });
      expect(entries).toEqual(beforeInspection);

      await expect(Effect.runPromise(original("recover"))).resolves.toEqual({
        kind: "recovered",
      });
      expect(fileSystem.list(standby)).toEqual([]);
      expect(entries.has(standby + ".owner")).toBe(true);
      await expect(Effect.runPromise(original("read"))).resolves.toEqual({
        kind: "read",
        artifacts: Option.some(OLD_ARTIFACTS),
      });

      await Effect.runPromise(replacement("publish"));
      const completePair = new Map(entries);
      await expect(Effect.runPromise(replacement("recover"))).resolves.toEqual({
        kind: "recovered",
      });
      expect(entries).toEqual(completePair);
      await expect(Effect.runPromise(replacement("read"))).resolves.toEqual({
        kind: "read",
        artifacts: Option.some(NEW_ARTIFACTS),
      });
    },
  );

  it("propagates a typed lease failure before file access or artifact acquisition", async () => {
    const { fileSystem, entries } = memoryFileSystem();
    const denied = {
      kind: "lease",
      phase: LEASE_FAILURE_PHASES[0],
      cause: { kind: "contended", milliseconds: 10 },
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
        hold: (identity) => {
          expect(identity).toEqual({
            canonicalParent: ROOT,
            logicalLeaf: PUBLICATION_LEAF,
          });
          return Effect.fail(denied);
        },
      },
    });
    await expect(
      Effect.runPromise(Effect.result(store("publish"))),
    ).resolves.toEqual(Result.fail(denied));
    expect(entries.size).toBe(1);
  });

  it.skipIf(process.platform !== "linux")(
    "leaves unknown and linked entries untouched",
    async () => {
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
          path: slot,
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
    },
  );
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

  it("rejects a regular file in the ownership metadata path", async () => {
    const { fileSystem, entries } = memoryFileSystem();
    const store = memoryStore(fileSystem, OLD_ARTIFACTS);
    const marker = join(ROOT, ".surface-publication-b.owner");
    fileSystem.write(marker, Buffer.from("unowned"));
    const before = new Map(entries);

    const result = await Effect.runPromise(Effect.result(store("inspect")));
    expect(Result.isFailure(result) && result.failure).toEqual({
      kind: "invalidEntry",
      path: marker,
    });
    expect(entries).toEqual(before);
  });

  it.each([SRD_SURFACE_PUBLICATION_FILE_NAMES.aggregate, STAGED_MEMBER])(
    "refuses to remove linked %s in an owned standby slot",
    async (name) => {
      const { fileSystem, entries } = memoryFileSystem();
      const original = memoryStore(fileSystem, OLD_ARTIFACTS);
      const replacement = memoryStore(fileSystem, NEW_ARTIFACTS);
      await Effect.runPromise(original("publish"));
      await Effect.runPromise(replacement("publish"));
      const source = join(
        ROOT,
        ".surface-publication-b",
        SRD_SURFACE_PUBLICATION_FILE_NAMES.aggregate,
      );
      const link = join(ROOT, ".surface-publication-a", name);
      if (entries.has(link)) fileSystem.unlink(link);
      fileSystem.link(source, link);
      const before = new Map(entries);

      const result = await Effect.runPromise(
        Effect.result(replacement("recover")),
      );
      expect(Result.isFailure(result) && result.failure).toEqual({
        kind: "invalidEntry",
        path: link,
      });
      expect(entries).toEqual(before);
    },
  );

  it("rejects a staged member in the active slot without discarding it", async () => {
    const { fileSystem, entries } = memoryFileSystem();
    const store = memoryStore(fileSystem, OLD_ARTIFACTS);
    await Effect.runPromise(store("publish"));
    const path = join(ROOT, fileSystem.readLink(PUBLIC_PATH), STAGED_MEMBER);
    fileSystem.write(path, Buffer.from("partial bytes"));
    const before = new Map(entries);

    for (const operation of [
      "read",
      "inspect",
      "recover",
      "publish",
    ] as const) {
      const result = await Effect.runPromise(Effect.result(store(operation)));
      expect(Result.isFailure(result) && result.failure).toEqual({
        kind: "invalidEntry",
        path,
      });
      expect(entries).toEqual(before);
    }
  });

  it("rejects a regular file occupying the inactive slot path", async () => {
    const { fileSystem, entries } = memoryFileSystem();
    const store = memoryStore(fileSystem, OLD_ARTIFACTS);
    await Effect.runPromise(store("publish"));
    const inactive = join(ROOT, ".surface-publication-b");
    fileSystem.write(inactive, Buffer.from("unowned"));
    const before = new Map(entries);

    const result = await Effect.runPromise(Effect.result(store("publish")));
    expect(Result.isFailure(result) && result.failure).toEqual({
      kind: "invalidEntry",
      path: inactive,
    });
    expect(entries).toEqual(before);
  });

  it("reports artifact acquisition failure without changing either slot", async () => {
    const { fileSystem, entries } = memoryFileSystem();
    const old = memoryStore(fileSystem, OLD_ARTIFACTS);
    await Effect.runPromise(old("publish"));
    const before = new Map(entries);
    const error = { kind: "invalidSource" } as const;
    const rejected = makeSurfacePublicationStore({
      parent: ROOT,
      fileSystem,
      lease: {
        hold: (_identity, operation) => memoryLease.withPermits(1)(operation),
      },
      acquireArtifacts: Effect.fail(error),
    });

    await expect(
      Effect.runPromise(Effect.result(rejected("publish"))),
    ).resolves.toEqual(Result.fail({ kind: "artifactSource", cause: error }));
    expect(entries).toEqual(before);
  });
});
