import {
  Console,
  Context,
  Effect,
  Layer,
  Match,
  Option,
  Runtime,
} from "effect";
import { CliError, Command, Flag } from "effect/cli";
import { NodeRuntime, NodeServices } from "@effect/platform-node";

import { SURFACE_PUBLICATION_MEMBERS } from "../packages/surface/src/surface/publication-members.ts";
import { makeSurfacePublicationStore } from "../packages/surface/src/surface/publication-store.ts";

const acquireArtifacts = Effect.gen(function* () {
  const [{ srdSurface }, producer] = yield* Effect.tryPromise({
    try: () =>
      Promise.all([
        import("../packages/surface/src/surface/surface-catalog.ts"),
        import("./srd-surface-publication-artifacts.ts"),
      ]),
    catch: (cause) => ({
      kind: "catalogUnavailable" as const,
      message: cause instanceof Error ? cause.message : String(cause),
    }),
  });
  const publication = producer.buildSrdSurfacePublication({
    surface: srdSurface,
  });
  if (publication.tag === "invalid") {
    return yield* Effect.fail({
      kind: "publicationBuild" as const,
      issues: publication.issues.map(
        producer.describeSurfacePublicationBuildIssue,
      ),
    });
  }
  return publication.bytes;
});

type ArtifactSourceFailure = Effect.Error<typeof acquireArtifacts>;

class SurfacePublication extends Context.Service<
  SurfacePublication,
  {
    readonly store: (
      parent: string,
    ) => ReturnType<typeof makeSurfacePublicationStore<ArtifactSourceFailure>>;
    readonly acquireArtifacts: typeof acquireArtifacts;
  }
>()("dnd/SurfacePublicationCli") {}

const livePublication = Layer.succeed(SurfacePublication, {
  store: (parent) => makeSurfacePublicationStore({ parent, acquireArtifacts }),
  acquireArtifacts,
});

const storeFlags = {
  parent: Flag.String("store-parent").pipe(
    Flag.withDescription("Existing directory that owns the live publication"),
  ),
};

type Store = ReturnType<
  typeof makeSurfacePublicationStore<ArtifactSourceFailure>
>;
type StoreOperation = Parameters<Store>[0];
type StoreFailure = Effect.Error<ReturnType<Store>>;

function reportStoreFailure(failure: StoreFailure) {
  return Match.value(failure).pipe(
    Match.when({ kind: "fileSystem" }, ({ kind, operation, path, cause }) => ({
      kind,
      operation,
      path,
      message: cause instanceof Error ? cause.message : String(cause),
    })),
    Match.when({ kind: "lease" }, (failure) => {
      if (failure.cause.kind !== "system") return failure;
      const { kind, operation, error } = failure.cause;
      return {
        ...failure,
        cause: {
          kind,
          operation,
          message: error instanceof Error ? error.message : String(error),
        },
      };
    }),
    Match.when(
      { kind: Match.is("invalidEntry", "artifactSource") },
      (failure) => failure,
    ),
    Match.exhaustive,
  );
}

const diagnostic = (detail: object) => Console.error(JSON.stringify(detail));
const useStore = Effect.fn("SurfacePublicationCli.useStore")(function* (
  parent: string,
  operation: StoreOperation,
) {
  const { store } = yield* SurfacePublication;
  return yield* store(parent)(operation).pipe(
    Effect.tapError((failure) => diagnostic(reportStoreFailure(failure))),
  );
});

const loadPair = Effect.fn("SurfacePublicationCli.loadPair")(function* (
  parent: string,
  operation: "read" | "inspect",
) {
  const result = yield* useStore(parent, operation);
  if (result.kind === "read" && Option.isSome(result.artifacts)) {
    return result.artifacts.value;
  }
  const missing = { kind: "missingPublication" as const, parent };
  yield* diagnostic(missing);
  return yield* Effect.fail(missing);
});

const publish = ({ parent }: { readonly parent: string }) =>
  useStore(parent, "publish").pipe(Effect.asVoid);

const generate = Command.make("generate", storeFlags, publish).pipe(
  Command.withAlias("write"),
  Command.withDescription("Generate and publish the SRD artifact pair"),
);
const recover = Command.make("recover", storeFlags, ({ parent }) =>
  useStore(parent, "recover").pipe(Effect.asVoid),
).pipe(Command.withDescription("Clean up interrupted publication work"));
const read = Command.make("read", storeFlags, ({ parent }) =>
  loadPair(parent, "read").pipe(
    Effect.flatMap((pair) =>
      Console.log(
        JSON.stringify({
          aggregate: Buffer.from(pair.aggregate).toString("base64"),
          schema: Buffer.from(pair.schema).toString("base64"),
        }),
      ),
    ),
  ),
).pipe(
  Command.withDescription(
    "Read the pair as one JSON object with base64 members",
  ),
);
const check = Command.make("check", storeFlags, ({ parent }) =>
  Effect.gen(function* () {
    const actual = yield* loadPair(parent, "inspect");
    const service = yield* SurfacePublication;
    const expected = yield* service.acquireArtifacts.pipe(
      Effect.tapError(diagnostic),
    );
    const stale = SURFACE_PUBLICATION_MEMBERS.filter(
      (member) => !Buffer.from(actual[member]).equals(expected[member]),
    );
    if (stale.length > 0) {
      const failure = { kind: "stalePublication" as const, members: stale };
      yield* diagnostic(failure);
      return yield* Effect.fail(failure);
    }
  }),
).pipe(
  Command.withDescription("Compare the live pair to deterministic generation"),
);

const command = Command.make("surface-publication").pipe(
  Command.withDescription(
    "Operate the Linux (util-linux flock) publication store",
  ),
  Command.withSubcommands([generate, read, recover, check]),
);

NodeRuntime.runMain(
  Command.run(command, { version: "1.0.0" }).pipe(
    Effect.mapError((failure) =>
      CliError.isCliError(failure)
        ? failure
        : { ...failure, [Runtime.errorReported]: false },
    ),
    Effect.provide(livePublication),
    Effect.provide(NodeServices.layer),
  ),
);
