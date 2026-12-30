// Decodes every rule file with the contract's own schema.
// `rules` and `wrong` must decode, `refused` must not.
import { readdirSync, readFileSync } from "node:fs";
import { decodeRule } from "../prototype/schema.ts";

const here = new URL(".", import.meta.url);
const srd = new URL(
  "../../../../../../.references/srd-5.2.1/",
  import.meta.url,
);
let bad = 0;
for (const folder of ["rules", "wrong", "refused"]) {
  for (const file of readdirSync(new URL(`${folder}/`, here)).sort()) {
    const json: unknown = JSON.parse(
      readFileSync(new URL(`${folder}/${file}`, here), "utf8"),
    );
    for (const { at, quote } of (
      json as { srd: { at: string; quote: string }[] }
    ).srd) {
      const [name = "", line] = at.split(":");
      const text = readFileSync(new URL(name, srd), "utf8").split("\n")[
        Number(line) - 1
      ];
      if (!text?.includes(quote)) {
        bad += 1;
        console.log(`${folder}/${file}: the quote is not at ${at}`);
      }
    }
    let refusal: string | undefined;
    try {
      decodeRule(json);
    } catch (error) {
      refusal = String(error).split("\n").slice(0, 2).join(" ").slice(0, 160);
    }
    if ((refusal === undefined) === (folder === "refused")) bad += 1;
    console.log(`${folder}/${file}: ${refusal ?? "decodes"}`);
  }
}
if (bad > 0) {
  console.log(`${bad} problems`);
  process.exitCode = 1;
}
