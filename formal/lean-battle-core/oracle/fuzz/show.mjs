// A case on one screen, with what each side says at the end: `node oracle/fuzz/show.mjs <case.json>...`
import fs from "node:fs";
for (const file of process.argv.slice(2)) {
  const c = JSON.parse(fs.readFileSync(file, "utf8"));
  console.log(`== ${file}\n   ${c.about}`);
  for (const { id, sheet, init, team, with: w = {}, ...rest } of c.roster) {
    const { content, abilities, saves, ac, maxHp, speed, slots, class: cls, level, ...more } = w;
    console.log(`   ${id} (${team}, ${init}): ${sheet} ${cls ? `${cls} ${level}` : ""} ${JSON.stringify(more)} ${Object.keys(rest).length ? JSON.stringify(rest) : ""}`);
  }
  for (const i of c.inputs) console.log(`   > ${[i].flat().join(" & ")}`);
}
