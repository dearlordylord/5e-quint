import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { validateOraclePublicationSchemaBytes } from "../../../packages/opaque-oracle/scripts/oracle-publication-validation.ts";

const packageDirectory = new URL(
  "../../../packages/opaque-oracle/",
  import.meta.url,
);
const corpusBytes = readFileSync(
  new URL("corpus/oracle-evaluation-corpus.json", packageDirectory),
);
const schemaBytes = readFileSync(
  new URL("publication/oracle-trace.schema.json", packageDirectory),
);
const publication = validateOraclePublicationSchemaBytes("trace", schemaBytes);
if (publication.tag !== "valid")
  throw new Error(JSON.stringify(publication.issues));

const { traces } = JSON.parse(corpusBytes.toString("utf8"));
const index = Number(process.argv[2] ?? 5);
const trace = traces[index];
if (trace === undefined) throw new Error("Expected a zero-based Trace index.");

console.log(
  JSON.stringify({
    path: "/traces/" + index,
    corpusSha256: createHash("sha256").update(corpusBytes).digest("hex"),
    traceSha256: createHash("sha256")
      .update(JSON.stringify(trace))
      .digest("hex"),
  }),
);
const accepted = publication.validate(trace);
console.log(JSON.stringify({ accepted, errors: publication.validate.errors }));
if (!accepted) process.exitCode = 1;
