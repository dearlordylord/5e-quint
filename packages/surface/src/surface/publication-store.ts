import { Effect, Match, Option, Semaphore } from "effect";
import {
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  renameSync,
  rmdirSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

import {
  SRD_SURFACE_PUBLICATION_FILE_NAMES,
  SURFACE_PUBLICATION_MEMBERS,
  type SurfacePublicationArtifacts,
} from "./publication-artifacts.ts";

const PUBLIC_LINK = "publication";
const STAGING_LINK = ".surface-publication-next";
const SLOT_NAMES = [
  ".surface-publication-a",
  ".surface-publication-b",
] as const;
const OWNER_FILE = ".surface-publication-owner";
const OWNER_VERSION = "srd-surface-publication:v1";
const ARTIFACT_NAMES = SURFACE_PUBLICATION_MEMBERS.map(
  (member) => SRD_SURFACE_PUBLICATION_FILE_NAMES[member],
);
type Slot = (typeof SLOT_NAMES)[number];

const ENTRY_KINDS = ["directory", "link", "file", "other"] as const;
type EntryKind = (typeof ENTRY_KINDS)[number];
const [DIRECTORY, LINK, FILE, OTHER] = ENTRY_KINDS;

function entryKind(entry: {
  isDirectory(): boolean;
  isSymbolicLink(): boolean;
  isFile(): boolean;
}): EntryKind {
  if (entry.isDirectory()) return DIRECTORY;
  if (entry.isSymbolicLink()) return LINK;
  if (entry.isFile()) return FILE;
  return OTHER;
}

interface PublicationFileSystem {
  readonly canonicalize: (path: string) => string;
  readonly inspect: (path: string) => EntryKind | undefined;
  readonly list: (path: string) => readonly {
    readonly name: string;
    readonly kind: EntryKind;
  }[];
  readonly read: (path: string) => Uint8Array;
  readonly readLink: (path: string) => string;
  readonly createDirectory: (path: string) => void;
  readonly write: (path: string, value: Uint8Array) => void;
  readonly link: (target: Slot, path: string) => void;
  readonly swap: (from: string, to: string) => void;
  readonly unlink: (path: string) => void;
  readonly removeDirectory: (path: string) => void;
}

const nodeFileSystem: PublicationFileSystem = {
  canonicalize: (path: string) => realpathSync(path),
  inspect: (path: string) => {
    const entry = lstatSync(path, { throwIfNoEntry: false });
    return entry === undefined ? undefined : entryKind(entry);
  },
  list: (path: string) =>
    readdirSync(path, { withFileTypes: true }).map((entry) => ({
      name: entry.name,
      kind: entryKind(entry),
    })),
  read: (path: string) => readFileSync(path),
  readLink: (path: string) => readlinkSync(path),
  createDirectory: (path: string) => mkdirSync(path),
  write: (path: string, value: Uint8Array) =>
    writeFileSync(path, value, { flag: "wx" }),
  link: (target: Slot, path: string) => symlinkSync(target, path, "dir"),
  swap: (from: string, to: string) => renameSync(from, to),
  unlink: (path: string) => unlinkSync(path),
  removeDirectory: (path: string) => rmdirSync(path),
};

type FileSystemFailure = {
  readonly kind: "fileSystem";
  readonly operation: keyof PublicationFileSystem;
  readonly path: string;
  readonly cause: unknown;
};

type InvalidEntry = { readonly kind: "invalidEntry"; readonly path: string };

export const LEASE_FAILURE_PHASES = ["acquire", "hold", "release"] as const;
type LeaseFailure = {
  readonly kind: "lease";
  readonly phase: (typeof LEASE_FAILURE_PHASES)[number];
  readonly cause: unknown;
};

type PublicationStoreFailure<SourceFailure> =
  | FileSystemFailure
  | InvalidEntry
  | {
      readonly kind: "markerCleanup";
      readonly writeFailure: FileSystemFailure;
      readonly cleanupFailure: FileSystemFailure | InvalidEntry;
    }
  | { readonly kind: "artifactSource"; readonly cause: SourceFailure }
  | LeaseFailure;

interface PublicationLease {
  readonly hold: <A, E>(
    canonicalParent: string,
    operation: Effect.Effect<A, E>,
  ) => Effect.Effect<A, E | LeaseFailure>;
}

const processLease = Semaphore.makeUnsafe(1);
const nodeLease: PublicationLease = {
  hold: (_canonicalParent, operation) => processLease.withPermits(1)(operation),
};

const marker = (slot: Slot) =>
  Buffer.from(`${OWNER_VERSION}:${PUBLIC_LINK}:${slot}\n`);

function checkedEntry<A>(
  operation: keyof PublicationFileSystem,
  path: string,
  action: () => A,
) {
  return Effect.try({
    try: action,
    catch: (cause): FileSystemFailure => ({
      kind: "fileSystem",
      operation,
      path,
      cause,
    }),
  });
}

const invalidEntry = (path: string) =>
  Effect.fail({
    kind: "invalidEntry",
    path,
  } satisfies InvalidEntry);

function inspectLink(fs: PublicationFileSystem, path: string) {
  return Effect.gen(function* () {
    const entry = yield* checkedEntry("inspect", path, () => fs.inspect(path));
    if (entry === undefined) return Option.none<Slot>();
    if (entry !== LINK) return yield* invalidEntry(path);
    const target = yield* checkedEntry("readLink", path, () =>
      fs.readLink(path),
    );
    const slot = SLOT_NAMES.find((name) => name === target);
    if (slot === undefined) return yield* invalidEntry(path);
    return Option.some(slot);
  });
}

function inspectSlot(fs: PublicationFileSystem, parent: string, slot: Slot) {
  return Effect.gen(function* () {
    const directory = join(parent, slot);
    const entry = yield* checkedEntry("inspect", directory, () =>
      fs.inspect(directory),
    );
    if (entry === undefined) return Option.none<readonly string[]>();
    if (entry !== DIRECTORY) return yield* invalidEntry(directory);
    const entries = yield* checkedEntry("list", directory, () =>
      fs.list(directory),
    );
    const unexpectedMember = entries.find(
      (member) =>
        member.kind !== FILE ||
        (member.name !== OWNER_FILE &&
          !ARTIFACT_NAMES.some((name) => name === member.name)),
    );
    if (unexpectedMember !== undefined)
      return yield* invalidEntry(join(directory, unexpectedMember.name));
    const markerPath = join(directory, OWNER_FILE);
    if (!entries.some((member) => member.name === OWNER_FILE)) {
      return yield* invalidEntry(markerPath);
    }
    const bytes = yield* checkedEntry("read", markerPath, () =>
      fs.read(markerPath),
    );
    if (!marker(slot).equals(bytes)) return yield* invalidEntry(markerPath);
    return Option.some(entries.map((member) => member.name));
  });
}

function validateComplete(
  parent: string,
  slot: Slot,
  entries: Option.Option<readonly string[]>,
) {
  return Effect.gen(function* () {
    if (Option.isNone(entries)) return yield* invalidEntry(join(parent, slot));
    for (const name of ARTIFACT_NAMES) {
      if (!entries.value.includes(name))
        return yield* invalidEntry(join(parent, slot, name));
    }
  });
}

function initializeSlot(
  fs: PublicationFileSystem,
  directory: string,
  slot: Slot,
) {
  const markerPath = join(directory, OWNER_FILE);
  return Effect.gen(function* () {
    yield* checkedEntry("createDirectory", directory, () =>
      fs.createDirectory(directory),
    );
    yield* checkedEntry("write", markerPath, () =>
      fs.write(markerPath, marker(slot)),
    ).pipe(
      Effect.catch((writeFailure) =>
        Effect.gen(function* () {
          // This directory was created exclusively by this attempt under the lease.
          const entry = yield* checkedEntry("inspect", markerPath, () =>
            fs.inspect(markerPath),
          );
          if (entry === FILE) {
            yield* checkedEntry("unlink", markerPath, () =>
              fs.unlink(markerPath),
            );
          } else if (entry !== undefined) {
            return yield* invalidEntry(markerPath);
          }
          yield* checkedEntry("removeDirectory", directory, () =>
            fs.removeDirectory(directory),
          );
        }).pipe(
          Effect.mapError(
            (cleanupFailure) =>
              ({
                kind: "markerCleanup",
                writeFailure,
                cleanupFailure,
              }) as const,
          ),
          Effect.andThen(Effect.fail(writeFailure)),
        ),
      ),
    );
  }).pipe(Effect.uninterruptible);
}

function inspectStaging(
  fs: PublicationFileSystem,
  parent: string,
  path: string,
  slot: Slot,
  previous: Option.Option<readonly string[]>,
) {
  return Effect.gen(function* () {
    const staged = yield* inspectLink(fs, path);
    if (Option.isNone(staged)) return staged;
    if (staged.value !== slot) return yield* invalidEntry(path);
    yield* validateComplete(parent, slot, previous);
    return staged;
  });
}

function publish<SourceFailure>(
  fs: PublicationFileSystem,
  parent: string,
  active: Option.Option<Slot>,
  acquireArtifacts: Effect.Effect<SurfacePublicationArtifacts, SourceFailure>,
) {
  return Effect.gen(function* () {
    const slot = Option.contains(active, SLOT_NAMES[0])
      ? SLOT_NAMES[1]
      : SLOT_NAMES[0];
    const directory = join(parent, slot);
    const previous = yield* inspectSlot(fs, parent, slot);
    const stagingPath = join(parent, STAGING_LINK);
    const staged = yield* inspectStaging(
      fs,
      parent,
      stagingPath,
      slot,
      previous,
    );
    const artifacts = yield* acquireArtifacts.pipe(
      Effect.mapError((cause) => ({ kind: "artifactSource", cause }) as const),
    );
    if (Option.isSome(staged)) {
      yield* checkedEntry("unlink", stagingPath, () => fs.unlink(stagingPath));
    }
    if (Option.isSome(previous)) {
      for (const name of ARTIFACT_NAMES) {
        if (!previous.value.includes(name)) continue;
        const path = join(directory, name);
        yield* checkedEntry("unlink", path, () => fs.unlink(path));
      }
    } else {
      yield* initializeSlot(fs, directory, slot);
    }
    for (const member of SURFACE_PUBLICATION_MEMBERS) {
      const path = join(directory, SRD_SURFACE_PUBLICATION_FILE_NAMES[member]);
      yield* checkedEntry("write", path, () =>
        fs.write(path, artifacts[member]),
      );
    }
    yield* checkedEntry("link", stagingPath, () => fs.link(slot, stagingPath));
    yield* checkedEntry("swap", stagingPath, () =>
      fs.swap(stagingPath, join(parent, PUBLIC_LINK)),
    );
  });
}

function read(
  fs: PublicationFileSystem,
  parent: string,
  active: Option.Option<Slot>,
) {
  return Effect.gen(function* () {
    if (Option.isNone(active))
      return Option.none<SurfacePublicationArtifacts>();
    const base = join(parent, active.value);
    const aggregatePath = join(
      base,
      SRD_SURFACE_PUBLICATION_FILE_NAMES.aggregate,
    );
    const schemaPath = join(base, SRD_SURFACE_PUBLICATION_FILE_NAMES.schema);
    const aggregate = yield* checkedEntry("read", aggregatePath, () =>
      fs.read(aggregatePath),
    );
    const schema = yield* checkedEntry("read", schemaPath, () =>
      fs.read(schemaPath),
    );
    return Option.some({
      aggregate,
      schema,
    } satisfies SurfacePublicationArtifacts);
  });
}

const OPERATIONS = ["publish", "read"] as const;
type Operation = (typeof OPERATIONS)[number];
const [PUBLISH, READ] = OPERATIONS;
type PublicationStoreResult =
  | {
      readonly kind: "read";
      readonly artifacts: Option.Option<SurfacePublicationArtifacts>;
    }
  | { readonly kind: "published" };

export function makeSurfacePublicationStore<SourceFailure>(input: {
  readonly parent: string;
  readonly acquireArtifacts: Effect.Effect<
    SurfacePublicationArtifacts,
    SourceFailure
  >;
  readonly fileSystem?: PublicationFileSystem;
  readonly lease?: PublicationLease;
}) {
  const fs = input.fileSystem ?? nodeFileSystem;
  const lease: PublicationLease = input.lease ?? nodeLease;

  const withStore = <A, E>(
    use: (parent: string, active: Option.Option<Slot>) => Effect.Effect<A, E>,
  ) =>
    Effect.gen(function* () {
      const parent = yield* checkedEntry("canonicalize", input.parent, () =>
        fs.canonicalize(input.parent),
      );
      return yield* lease.hold(
        parent,
        Effect.gen(function* () {
          const active = yield* inspectLink(fs, join(parent, PUBLIC_LINK));
          if (Option.isSome(active)) {
            const members = yield* inspectSlot(fs, parent, active.value);
            yield* validateComplete(parent, active.value, members);
          }
          return yield* use(parent, active);
        }),
      );
    });

  return (
    operation: Operation,
  ): Effect.Effect<
    PublicationStoreResult,
    PublicationStoreFailure<SourceFailure>
  > =>
    Match.value(operation).pipe(
      Match.when(READ, () =>
        withStore((parent, active) => read(fs, parent, active)).pipe(
          Effect.map((artifacts) => ({ kind: "read", artifacts }) as const),
        ),
      ),
      Match.when(PUBLISH, () =>
        withStore((parent, active) =>
          Effect.gen(function* () {
            yield* publish(fs, parent, active, input.acquireArtifacts);
            return { kind: "published" } as const;
          }),
        ),
      ),
      Match.exhaustive,
    );
}
