import { Effect, Match, Option } from "effect";
import {
  closeSync,
  constants,
  fstatSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  renameSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

import {
  SRD_SURFACE_PUBLICATION_FILE_NAMES,
  SURFACE_PUBLICATION_MEMBERS,
  type SurfacePublicationArtifacts,
} from "./publication-members.ts";

import {
  PUBLICATION_LEAF,
  linuxPublicationLease,
  type PublicationLease,
  type LeaseFailure,
} from "./publication-lease.ts";
const STAGING_LINK = ".surface-publication-next";
const STAGED_MEMBER = ".surface-publication-member";
const SLOT_NAMES = [
  ".surface-publication-a",
  ".surface-publication-b",
] as const;
const OWNER_SUFFIX = ".owner";
const OWNER_VERSION = "srd-surface-publication:v2";
const ARTIFACT_NAMES = SURFACE_PUBLICATION_MEMBERS.map(
  (member) => SRD_SURFACE_PUBLICATION_FILE_NAMES[member],
);
const SLOT_MEMBER_NAMES = [...ARTIFACT_NAMES, STAGED_MEMBER] as const;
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
  readonly link: (target: string, path: string) => void;
  readonly swap: (from: string, to: string) => void;
  readonly unlink: (path: string) => void;
}

function readRegularFile(path: string): Uint8Array {
  const descriptor = openSync(
    path,
    constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
  );
  try {
    if (!fstatSync(descriptor).isFile()) {
      throw new Error("Expected a regular publication artifact");
    }
    return readFileSync(descriptor);
  } finally {
    closeSync(descriptor);
  }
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
  read: readRegularFile,
  readLink: (path: string) => readlinkSync(path),
  createDirectory: (path: string) => mkdirSync(path),
  write: (path: string, value: Uint8Array) =>
    writeFileSync(path, value, { flag: "wx" }),
  link: (target: string, path: string) => symlinkSync(target, path, "dir"),
  swap: (from: string, to: string) => renameSync(from, to),
  unlink: (path: string) => unlinkSync(path),
};

type FileSystemFailure = {
  readonly kind: "fileSystem";
  readonly operation: keyof PublicationFileSystem;
  readonly path: string;
  readonly cause: unknown;
};

type InvalidEntry = { readonly kind: "invalidEntry"; readonly path: string };

type PublicationStoreFailure<SourceFailure> =
  | FileSystemFailure
  | InvalidEntry
  | LeaseFailure
  | { readonly kind: "artifactSource"; readonly cause: SourceFailure };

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

const SLOT_STATES = ["empty", "reserved", "owned"] as const;
const [EMPTY, RESERVED, OWNED] = SLOT_STATES;
type SlotState =
  | { readonly kind: typeof EMPTY }
  | { readonly kind: typeof RESERVED }
  | { readonly kind: typeof OWNED; readonly members: readonly string[] };

const ownershipPath = (parent: string, slot: Slot) =>
  join(parent, slot + OWNER_SUFFIX);

const ownershipTarget = (slot: Slot) =>
  `${OWNER_VERSION}:${PUBLICATION_LEAF}:${slot}`;

function inspectReservation(
  fs: PublicationFileSystem,
  parent: string,
  slot: Slot,
) {
  return Effect.gen(function* () {
    const path = ownershipPath(parent, slot);
    const entry = yield* checkedEntry("inspect", path, () => fs.inspect(path));
    if (entry === undefined) return false;
    if (entry !== LINK) return yield* invalidEntry(path);
    const target = yield* checkedEntry("readLink", path, () =>
      fs.readLink(path),
    );
    if (target !== ownershipTarget(slot)) return yield* invalidEntry(path);
    return true;
  });
}

function inspectSlot(fs: PublicationFileSystem, parent: string, slot: Slot) {
  return Effect.gen(function* (): Effect.fn.Return<
    SlotState,
    FileSystemFailure | InvalidEntry
  > {
    const directory = join(parent, slot);
    const entry = yield* checkedEntry("inspect", directory, () =>
      fs.inspect(directory),
    );
    const reserved = yield* inspectReservation(fs, parent, slot);
    if (entry === undefined) return { kind: reserved ? RESERVED : EMPTY };
    if (entry !== DIRECTORY || !reserved) return yield* invalidEntry(directory);
    const entries = yield* checkedEntry("list", directory, () =>
      fs.list(directory),
    );
    const unexpectedMember = entries.find(
      (member) =>
        member.kind !== FILE ||
        !SLOT_MEMBER_NAMES.some((name) => name === member.name),
    );
    if (unexpectedMember !== undefined)
      return yield* invalidEntry(join(directory, unexpectedMember.name));
    return { kind: OWNED, members: entries.map((member) => member.name) };
  });
}

function validateComplete(parent: string, slot: Slot, state: SlotState) {
  return Effect.gen(function* () {
    if (state.kind !== OWNED) return yield* invalidEntry(join(parent, slot));
    if (state.members.includes(STAGED_MEMBER))
      return yield* invalidEntry(join(parent, slot, STAGED_MEMBER));
    for (const name of ARTIFACT_NAMES) {
      if (!state.members.includes(name))
        return yield* invalidEntry(join(parent, slot, name));
    }
  });
}

function inspectStaging(
  fs: PublicationFileSystem,
  parent: string,
  path: string,
  slot: Slot,
  previous: SlotState,
) {
  return Effect.gen(function* () {
    const staged = yield* inspectLink(fs, path);
    if (Option.isNone(staged)) return staged;
    if (staged.value !== slot) return yield* invalidEntry(path);
    yield* validateComplete(parent, slot, previous);
    return staged;
  });
}

function inspectInactive(
  fs: PublicationFileSystem,
  parent: string,
  active: Option.Option<Slot>,
) {
  return Effect.gen(function* () {
    const slot = Option.contains(active, SLOT_NAMES[0])
      ? SLOT_NAMES[1]
      : SLOT_NAMES[0];
    const previous = yield* inspectSlot(fs, parent, slot);
    const standby = Option.isNone(active)
      ? Option.some(yield* inspectSlot(fs, parent, SLOT_NAMES[1]))
      : Option.none<SlotState>();
    const stagingPath = join(parent, STAGING_LINK);
    const staged = yield* inspectStaging(
      fs,
      parent,
      stagingPath,
      slot,
      previous,
    );
    return { slot, previous, standby, stagingPath, staged };
  });
}

function recover(
  fs: PublicationFileSystem,
  parent: string,
  active: Option.Option<Slot>,
) {
  return Effect.gen(function* () {
    const inactive = yield* inspectInactive(fs, parent, active);
    yield* removeStaging(fs, inactive);
    yield* discardPartialArtifacts(
      fs,
      parent,
      inactive.slot,
      inactive.previous,
    );
    if (Option.isSome(inactive.standby)) {
      yield* discardPartialArtifacts(
        fs,
        parent,
        SLOT_NAMES[1],
        inactive.standby.value,
      );
    }
  });
}

function removeStaging(
  fs: PublicationFileSystem,
  inactive: {
    readonly stagingPath: string;
    readonly staged: Option.Option<Slot>;
  },
) {
  const { stagingPath, staged } = inactive;
  return Option.isSome(staged)
    ? checkedEntry("unlink", stagingPath, () => fs.unlink(stagingPath))
    : Effect.void;
}

function clearSlotArtifacts(
  fs: PublicationFileSystem,
  directory: string,
  members: readonly string[],
) {
  return Effect.gen(function* () {
    for (const name of SLOT_MEMBER_NAMES) {
      if (!members.includes(name)) continue;
      const path = join(directory, name);
      yield* checkedEntry("unlink", path, () => fs.unlink(path));
    }
  });
}

function discardPartialArtifacts(
  fs: PublicationFileSystem,
  parent: string,
  slot: Slot,
  state: SlotState,
) {
  if (
    state.kind !== OWNED ||
    (!state.members.includes(STAGED_MEMBER) &&
      ARTIFACT_NAMES.every((name) => state.members.includes(name)))
  ) {
    return Effect.void;
  }
  return clearSlotArtifacts(fs, join(parent, slot), state.members);
}

function prepareSlot(
  fs: PublicationFileSystem,
  parent: string,
  slot: Slot,
  previous: SlotState,
) {
  const directory = join(parent, slot);
  const owner = ownershipPath(parent, slot);
  return Match.value(previous).pipe(
    Match.when({ kind: OWNED }, ({ members }) =>
      clearSlotArtifacts(fs, directory, members),
    ),
    Match.when({ kind: RESERVED }, () =>
      checkedEntry("createDirectory", directory, () =>
        fs.createDirectory(directory),
      ),
    ),
    Match.when({ kind: EMPTY }, () =>
      checkedEntry("link", owner, () =>
        fs.link(ownershipTarget(slot), owner),
      ).pipe(
        Effect.andThen(
          checkedEntry("createDirectory", directory, () =>
            fs.createDirectory(directory),
          ),
        ),
      ),
    ),
    Match.exhaustive,
  );
}

function publish<SourceFailure>(
  fs: PublicationFileSystem,
  parent: string,
  active: Option.Option<Slot>,
  acquireArtifacts: Effect.Effect<SurfacePublicationArtifacts, SourceFailure>,
) {
  return Effect.gen(function* () {
    const inactive = yield* inspectInactive(fs, parent, active);
    const { slot, previous, stagingPath } = inactive;
    const directory = join(parent, slot);
    const artifacts = yield* acquireArtifacts.pipe(
      Effect.mapError((cause) => ({ kind: "artifactSource", cause }) as const),
    );
    yield* removeStaging(fs, inactive);
    yield* prepareSlot(fs, parent, slot, previous);
    const stagedMemberPath = join(directory, STAGED_MEMBER);
    for (const member of SURFACE_PUBLICATION_MEMBERS) {
      const path = join(directory, SRD_SURFACE_PUBLICATION_FILE_NAMES[member]);
      yield* checkedEntry("write", stagedMemberPath, () =>
        fs.write(stagedMemberPath, artifacts[member]),
      );
      yield* checkedEntry("swap", stagedMemberPath, () =>
        fs.swap(stagedMemberPath, path),
      );
    }
    yield* checkedEntry("link", stagingPath, () => fs.link(slot, stagingPath));
    yield* checkedEntry("swap", stagingPath, () =>
      fs.swap(stagingPath, join(parent, PUBLICATION_LEAF)),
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

const OPERATIONS = ["publish", "read", "recover", "inspect"] as const;
type Operation = (typeof OPERATIONS)[number];
const [PUBLISH, READ, RECOVER, INSPECT] = OPERATIONS;
type PublicationStoreResult =
  | {
      readonly kind: "read";
      readonly artifacts: Option.Option<SurfacePublicationArtifacts>;
    }
  | { readonly kind: "published" }
  | { readonly kind: "recovered" };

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
  const lease: PublicationLease = input.lease ?? linuxPublicationLease;

  const withStore = <A, E>(
    use: (parent: string, active: Option.Option<Slot>) => Effect.Effect<A, E>,
  ) =>
    Effect.gen(function* () {
      const parent = yield* checkedEntry("canonicalize", input.parent, () =>
        fs.canonicalize(input.parent),
      );
      return yield* lease.hold(
        { canonicalParent: parent, logicalLeaf: PUBLICATION_LEAF },
        Effect.gen(function* () {
          const active = yield* inspectLink(fs, join(parent, PUBLICATION_LEAF));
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
        withStore((parent, active) =>
          recover(fs, parent, active).pipe(
            Effect.andThen(read(fs, parent, active)),
          ),
        ).pipe(
          Effect.map((artifacts) => ({ kind: "read", artifacts }) as const),
        ),
      ),
      Match.when(INSPECT, () =>
        withStore((parent, active) =>
          inspectInactive(fs, parent, active).pipe(
            Effect.andThen(read(fs, parent, active)),
          ),
        ).pipe(
          Effect.map((artifacts) => ({ kind: "read", artifacts }) as const),
        ),
      ),
      Match.when(RECOVER, () =>
        withStore((parent, active) => recover(fs, parent, active)).pipe(
          Effect.as({ kind: "recovered" } as const),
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
