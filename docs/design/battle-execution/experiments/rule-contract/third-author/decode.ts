// Decodes what the drawn rules became and compares their quotes with the SRD.
// rules/ and near/ must decode. refused/ holds the whole rules, written with the words
// that I lacked, and must not. Exits 1 on a difference.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { decodeRule } from "../prototype/schema";

const here = new URL(".", import.meta.url);
const srd = new URL("../../../../../../.references/srd-5.2.1/", here);
const read = (url: URL) => readFileSync(url, "utf8");
let failed = 0;
const report = (ok: boolean, line: string) => {
  if (!ok) failed += 1;
  console.log(`${ok ? "ok  " : "FAIL"} ${line}`);
};
for (const folder of ["rules", "near", "refused"])
  for (const file of readdirSync(new URL(`${folder}/`, here))) {
    const json = JSON.parse(read(new URL(`${folder}/${file}`, here)));
    let complaint: string | undefined;
    try {
      decodeRule(json);
    } catch (error) {
      complaint = String(error);
    }
    const places = complaint?.match(/at \[[^\n]*\]/g);
    const whole =
      folder === "refused" || !existsSync(new URL(`refused/${file}`, here));
    report(
      (complaint === undefined) === (folder !== "refused"),
      `${folder}/${file} ${complaint === undefined ? (whole ? "decodes whole" : "decodes in part") : `does not decode, ${places?.length ?? 0} complaints, first ${places?.[0] ?? complaint}`}`,
    );
    for (const { quote, at } of json.srd) {
      const [name, line] = at.split(":");
      const text = read(new URL(name, srd)).split("\n")[Number(line) - 1]!;
      report(text.includes(quote), `${file} quotes ${at}`);
    }
  }
process.exitCode = failed ? 1 : 0;
