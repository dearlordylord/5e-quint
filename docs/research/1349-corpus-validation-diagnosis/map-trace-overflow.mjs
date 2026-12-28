import { readFileSync } from "node:fs";
import { validateOraclePublicationSchemaBytes } from "../../../packages/opaque-oracle/scripts/oracle-publication-validation.ts";

const packageDirectory = new URL(
  "../../../packages/opaque-oracle/",
  import.meta.url,
);
const corpus = JSON.parse(
  readFileSync(
    new URL("corpus/oracle-evaluation-corpus.json", packageDirectory),
    "utf8",
  ),
);
const schemaBytes = readFileSync(
  new URL("publication/oracle-trace.schema.json", packageDirectory),
);
const trace = corpus.traces[5];

// Capture the exact source Ajv hands to Function. Restore Function before running any validator.
const nativeFunction = globalThis.Function;
const sources = new Map();
globalThis.Function = new Proxy(nativeFunction, {
  construct(target, args, newTarget) {
    const code = args[2];
    const name =
      typeof code === "string"
        ? /\breturn function (validate\d+)\(/.exec(code)?.[1]
        : undefined;
    if (name !== undefined) sources.set(name, code);
    return Reflect.construct(target, args, newTarget);
  },
});
let publication;
try {
  publication = validateOraclePublicationSchemaBytes("trace", schemaBytes);
} finally {
  globalThis.Function = nativeFunction;
}
if (publication.tag !== "valid")
  throw new Error(JSON.stringify(publication.issues));

const validate = publication.validate;
const references = new Map();
references.set(validate.name, { ref: validate.schema.$id, validate });
for (const [ref, environment] of Object.entries(validate.schemaEnv.refs)) {
  if (environment.validate !== undefined)
    references.set(environment.validate.name, {
      ref,
      validate: environment.validate,
    });
}

const holeReference =
  validate.schema.$id + "#/$defs/BattleMechanicalOrdinaryHole";
const holeName = [...references].find(
  ([, value]) => value.ref === holeReference,
)?.[0];
const memberSizes = [...references].flatMap(([name, value]) => {
  const source = sources.get(name);
  return value.ref.startsWith(holeReference + "/anyOf/") && source !== undefined
    ? [{ ref: value.ref, characters: source.length }]
    : [];
});
console.log(
  JSON.stringify({
    holeReference,
    unionCharacters: sources.get(holeName)?.length,
    members: memberSizes.length,
    largestMember: memberSizes.sort(
      (left, right) => right.characters - left.characters,
    )[0],
  }),
);

const battle = trace.creation.outcome.sheet.battle;
const continuation = battle.segment.outcome.continuation;
const holes = continuation.frontier.holes;
console.log(
  JSON.stringify({
    path: "/traces/5/creation/outcome/sheet/battle/segment/outcome/continuation/frontier/holes/0",
    steps: [battle.segment.outcome.tag, continuation.segment.outcome.tag],
    holeCount: holes.length,
    hole: holes[0],
  }),
);

try {
  console.log(
    JSON.stringify({ traceAccepted: validate(trace), errors: validate.errors }),
  );
} catch (error) {
  console.log(JSON.stringify({ error: error.message }));
  const stack = [
    ...error.stack.matchAll(/\bat (validate\d+).+<anonymous>:(\d+):(\d+)\)/g),
  ];
  for (const [, name, line, column] of stack) {
    const source = sources.get(name);
    console.log(
      JSON.stringify({
        name,
        ref: references.get(name)?.ref,
        line: Number(line),
        column: Number(column),
        sourceLength: source?.length,
        codeAtFrame: source?.slice(
          Math.max(Number(column) - 50, 0),
          Number(column) + 190,
        ),
      }),
    );
  }

  const failingReference = references.get(stack[0]?.[1]);
  if (failingReference === undefined) throw error;

  try {
    const accepts = failingReference.validate(holes[0], {
      instancePath:
        "/creation/outcome/sheet/battle/segment/outcome/continuation/frontier/holes/0",
      parentData: holes,
      parentDataProperty: 0,
      rootData: trace,
      dynamicAnchors: {},
    });
    console.log(
      JSON.stringify({
        directRef: failingReference.ref,
        originalHoleAccepted: accepts,
        errors: failingReference.validate.errors,
      }),
    );
  } catch (directError) {
    console.log(
      JSON.stringify({
        directRef: failingReference?.ref,
        directError: directError.message,
      }),
    );
  }
  process.exitCode = 1;
}
