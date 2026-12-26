// Bounded generated encounter prefixes through the normal Duel, not completed games.
import assert from "node:assert/strict";
import fs from "node:fs";
import { Duel } from "./duel.mjs";
import { Dice, Player, roster } from "./generate.mjs";

const pool = JSON.parse(fs.readFileSync(new URL("./.work/pool.json", import.meta.url), "utf8"));
const first = Number(process.argv[2] ?? 1), last = Number(process.argv[3] ?? 24), maximum = Number(process.argv[4] ?? 8);
const receipt = { mode: "engine-only-generated-prefixes", first, last, commandLimit: maximum, node: process.version,
  seeds: [], adopted: { views: 0, resolves: 0, declines: 0, debits: 0, resets: 0, refunds: 0 }, uncovered: {}, failures: [] };
try {
  for (let seed = first; seed <= last; seed++) {
    const dice = new Dice(seed), creatures = roster(dice, pool);
    const setup = { about: `Reaction ledger generated prefix ${seed}`, leanDeclines: [...new Set([...pool.unasked, ...creatures.flatMap((c) => c.kit.leaves ?? [])])], roster: creatures.map((c) => c.entry) };
    const duel = new Duel(null, setup, pool.levels), own = { seed, roster: setup.roster, attempts: 0, refused: 0, unsupported: 0 };
    receipt.seeds.push(own);
    try {
      assert.equal((await duel.open()).status, "ok");
      const player = new Player(dice, creatures, pool);
      while (duel.steps.length < maximum && own.attempts < maximum + 12) {
        const state = duel.battle.observe(), by = String(state.actor), command = player.command(duel.battle, state);
        own.attempts++;
        const result = await duel.step(by, command, player.answers(state));
        if (result.status === "crash") {
          receipt.failures.push({ seed, setup, inputs: duel.inputs, command, result });
          throw Error(result.text);
        }
        if (result.status === "refused") own.refused++;
        if (result.status === "unsupported") own.unsupported++;
        if (result.finished) { own.finished = true; break; }
      }
      own.committedCommands = duel.steps.length;
      own.adopted = duel.battle.acceptedFold.value.counts;
      own.uncovered = duel.battle.acceptedFold.value.uncovered;
      own.inputs = duel.inputs;
      for (const key of Object.keys(receipt.adopted)) receipt.adopted[key] += own.adopted[key];
      for (const [reason, count] of Object.entries(own.uncovered)) receipt.uncovered[reason] = (receipt.uncovered[reason] ?? 0) + count;
    } catch (error) {
      own.error = error.message;
      if (duel.battle) { own.committedCommands = duel.steps.length; own.inputs = duel.inputs; }
      receipt.failures.push({ seed, error: error.message });
    }
  }
  assert.equal(receipt.failures.length, 0, JSON.stringify(receipt.failures));
  assert.ok(receipt.adopted.debits > 0, "generated prefixes must actually adopt supported accepted Reaction decisions");
} finally {
  const file = new URL("./.work/reaction-generated.json", import.meta.url);
  fs.writeFileSync(file, `${JSON.stringify(receipt, null, 2)}\n`);
  console.log(JSON.stringify({ receipt: file.pathname, mode: receipt.mode, seeds: receipt.seeds.length,
    committedCommands: receipt.seeds.reduce((n, seed) => n + (seed.committedCommands ?? 0), 0), adopted: receipt.adopted,
    uncovered: receipt.uncovered, failures: receipt.failures.length }));
}
