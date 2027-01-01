import { readFileSync } from "node:fs";

const prior = new URL("../bedr-authoring-resume/trial.mjs", import.meta.url);
const source = readFileSync(prior, "utf8");
const anchor = 'if (step === "dexSave")';
if (source.split(anchor).length !== 2) throw Error("Adapter changed");
const candidate = source
  .replace('"./host.mjs"', JSON.stringify(new URL("./host.mjs", prior).href))
  .replace(
    anchor,
    'if (step === "response") yield* respond(rules, host, grant, path, event); else ' +
      anchor,
  );
const code =
  "import { respond } from " +
  JSON.stringify(new URL("./respond.mjs", import.meta.url).href) +
  ";\n" +
  candidate;
export const { experiment } = await import(
  "data:text/javascript;base64," + Buffer.from(code).toString("base64")
);
