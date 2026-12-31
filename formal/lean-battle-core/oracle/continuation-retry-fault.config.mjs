import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { defineConfig } from "vitest/config";
import baseline from "./continuation-retry.config.mjs";

const revision = "6b376c872a130387a73894ea99a4675412b9f512";
const file = "packages/battle-runtime/src/battle-runtime-transaction.ts";
const seam = "    { ...input, operation: acceptedOperation },";
const name = process.env.CONTINUATION_RETRY_FAULT;
if (name !== undefined && name !== "lose-accepted-order")
  throw new Error(`Unknown continuation retry fault: ${name}`);
const receipt = process.env.CONTINUATION_RETRY_FAULT_RECEIPT;
if (name && !receipt)
  throw new Error("CONTINUATION_RETRY_FAULT_RECEIPT is required for a fault run");
if (name) {
  fs.mkdirSync(path.dirname(receipt), { recursive: true });
  fs.writeFileSync(
    receipt,
    JSON.stringify({ kind: "armed", name, revision, file, hits: 0 }) + "\n",
  );
}

const changedOperation = `    {
      ...input,
      operation: (() => {
        if (
          input.operation.kind !== "ordinarySubject" ||
          !input.operation.fills.some(fill => fill.kind === "concentrationSavingThrow") ||
          !acceptedOperation.fills.some(fill => fill.kind === "simultaneousEffectOrder")
        ) return acceptedOperation;
        globalThis.__continuationRetryFaultHits =
          (globalThis.__continuationRetryFaultHits ?? 0) + 1;
        const event = {
          kind: "hit",
          name: "lose-accepted-order",
          hits: globalThis.__continuationRetryFaultHits,
          submitted: input.operation.fills.map(fill => fill.kind),
          acceptedBefore: acceptedOperation.fills.map(fill => fill.kind),
          removed: acceptedOperation.fills.filter(fill => fill.kind === "simultaneousEffectOrder"),
          frontier: resolution.envelope.frontier.kind,
        };
        process.getBuiltinModule("node:fs").appendFileSync(
          ${JSON.stringify(receipt)}, JSON.stringify(event) + "\\n",
        );
        console.log("CONTINUATION_RETRY_FAULT_HIT", JSON.stringify(event));
        return {
          ...acceptedOperation,
          fills: acceptedOperation.fills.filter(fill => fill.kind !== "simultaneousEffectOrder"),
        };
      })(),
    },`;

export default defineConfig({
  ...baseline,
  plugins: [
    ...(baseline.plugins ?? []),
    ...(name
      ? [{
          name: "continuation-retry-lost-accepted-order",
          enforce: "pre",
          transform(source, id) {
            const loaded = id.split("?")[0];
            if (loaded !== path.resolve(file)) return;
            const expected = execFileSync("git", ["show", `${revision}:${file}`], {
              maxBuffer: 20 * 1024 * 1024,
            });
            const original = fs.readFileSync(loaded);
            if (!original.equals(expected))
              throw new Error(`Changed fault source: ${revision}:${file}`);
            const matches = source.split(seam).length - 1;
            if (matches !== 1)
              throw new Error(`Expected one invalid-tail retry seam, got ${matches}`);
            fs.writeFileSync(
              `${receipt}.patch.json`,
              JSON.stringify({
                name,
                revision,
                file,
                matches,
                originalSha256: createHash("sha256").update(original).digest("hex"),
                priorTransformSha256: createHash("sha256").update(source).digest("hex"),
                scope: "accepted order only, invalid Concentration tail only",
              }, null, 2) + "\n",
            );
            return { code: source.replace(seam, changedOperation), map: null };
          },
        }]
      : []),
  ],
});
