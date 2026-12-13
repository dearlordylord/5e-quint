import { traverseValidation } from "@dnd/shared/validation";
import { Result, Schema } from "effect";

import {
  CollectionOwnedStatBlockRecordSchema,
  CollectionOwnedUnitRecordSchema,
} from "./schema.ts";
import { walkSurfaceSchemaValue } from "./surface-relations-internal.ts";

const strict = { onExcessProperty: "error", errors: "all" } as const;
const MUSHROOM_PROVENANCE = "mushroom-playbook";

function withoutProse<A>(schema: Schema.Schema<A>) {
  return Schema.makeFilter<A>((record) => {
    const prose: string[] = [];
    const issues = walkSurfaceSchemaValue(schema, record, (path, _, role) => {
      if (role.category === "prose") prose.push(path);
    });
    const messages = [
      ...prose.map((path) => `Prose is forbidden at ${path}`),
      ...issues.map((issue) => issue.message),
    ];
    return messages.length === 0 ? undefined : messages.join("\n");
  });
}

const Unit = CollectionOwnedUnitRecordSchema.check(
  withoutProse(CollectionOwnedUnitRecordSchema),
);
const StatBlock = CollectionOwnedStatBlockRecordSchema.check(
  withoutProse(CollectionOwnedStatBlockRecordSchema),
);

function uniqueMembers(records: readonly { readonly id: string }[]) {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const { id } of records) {
    if (seen.has(id)) duplicates.add(id);
    seen.add(id);
  }
  return duplicates.size === 0
    ? undefined
    : `Duplicate collection members: ${[...duplicates].sort().join(", ")}`;
}

function mushroomIdentityIssue(input: {
  readonly units: readonly { readonly id: string }[];
  readonly statBlocks: readonly { readonly id: string }[];
}) {
  const issue = uniqueMembers([...input.units, ...input.statBlocks]);
  return issue === undefined
    ? undefined
    : `Mushroom Unit and Stat Block collections: ${issue}`;
}

const UniqueUnits = Schema.Array(Unit)
  .check(Schema.makeFilter(uniqueMembers))
  .pipe(Schema.brand("UniqueMushroomUnits"));
const UniqueStatBlocks = Schema.Array(StatBlock)
  .check(Schema.makeFilter(uniqueMembers))
  .pipe(Schema.brand("UniqueMushroomStatBlocks"));

const MushroomCollectionsSchema = Schema.Struct({
  unitCollection: Schema.Struct({
    provenance: Schema.Literal(MUSHROOM_PROVENANCE),
    units: UniqueUnits,
  }),
  statBlockCollection: Schema.Struct({
    provenance: Schema.Literal(MUSHROOM_PROVENANCE),
    statBlocks: UniqueStatBlocks,
  }),
}).check(
  Schema.makeFilter(({ unitCollection, statBlockCollection }) =>
    mushroomIdentityIssue({
      units: unitCollection.units,
      statBlocks: statBlockCollection.statBlocks,
    }),
  ),
);

export type MushroomCollections = typeof MushroomCollectionsSchema.Type;

export const decodeMushroomCollections = Schema.decodeUnknownResult(
  MushroomCollectionsSchema,
  strict,
);

export const encodeMushroomCollections = Schema.encodeResult(
  MushroomCollectionsSchema,
  strict,
);

const decodeSource = Schema.decodeUnknownResult(
  Schema.Record(Schema.String, Schema.Record(Schema.String, Schema.Unknown)),
  strict,
);

function decodeMembers<S extends Schema.Decoder<unknown>>(
  schema: S,
  raw: unknown,
) {
  const source = decodeSource(raw);
  if (Result.isFailure(source)) {
    return Result.fail([String(source.failure)] as const);
  }
  const decode = Schema.decodeUnknownResult(schema, strict);
  return traverseValidation(Object.keys(source.success).sort(), (id) => {
    const member = source.success[id];
    if (Object.hasOwn(member, "id")) {
      return Result.fail(`${id}: author the id only as the collection key`);
    }
    return Result.mapError(
      decode({ ...member, id }),
      (issue) => `${id}: ${issue}`,
    );
  });
}

export function projectMushroomCollections(input: {
  readonly units: unknown;
  readonly statBlocks: unknown;
}): Result.Result<MushroomCollections, readonly string[]> {
  const units = decodeMembers(Unit, input.units);
  const statBlocks = decodeMembers(StatBlock, input.statBlocks);
  if (Result.isFailure(units) || Result.isFailure(statBlocks)) {
    return Result.fail([
      ...(Result.isFailure(units)
        ? units.failure.map((issue) => `Unit source: ${issue}`)
        : []),
      ...(Result.isFailure(statBlocks)
        ? statBlocks.failure.map((issue) => `Stat Block source: ${issue}`)
        : []),
    ]);
  }
  const identityIssue = mushroomIdentityIssue({
    units: units.success,
    statBlocks: statBlocks.success,
  });
  if (identityIssue !== undefined) return Result.fail([identityIssue]);

  // decodeMembers visits each source key once and uses that key as its ID.
  return Result.succeed({
    unitCollection: {
      provenance: MUSHROOM_PROVENANCE,
      units: UniqueUnits.make(units.success),
    },
    statBlockCollection: {
      provenance: MUSHROOM_PROVENANCE,
      statBlocks: UniqueStatBlocks.make(statBlocks.success),
    },
  });
}

export function mushroomCollectionFacts({
  unitCollection,
  statBlockCollection,
}: MushroomCollections) {
  return {
    units: familyFacts(unitCollection.units),
    statBlocks: familyFacts(statBlockCollection.statBlocks),
  };
}

function familyFacts<Member extends { readonly id: string }>(
  records: readonly Member[],
): {
  readonly manifest: readonly Member["id"][];
  readonly catalog: ReadonlyMap<Member["id"], Member>;
  readonly count: number;
} {
  return {
    manifest: records.map(({ id }) => id),
    catalog: new Map(records.map((record) => [record.id, record])),
    count: records.length,
  };
}
