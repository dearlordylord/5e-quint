// Which finding a disagreement belongs to: the first entry of known.json that fits. `match` is for the signature and `on` for what lies on the table.
// `test` names one of the conditions below, for a finding whose signature says too little: who loses how many Hit Points in each engine.
import fs from "node:fs";

// `f.hp`: the creatures whose Hit Points differ after the step, with what each engine takes from them (Temporary Hit Points included, less than 0 is healing).
const more = (f, fits) => f.hp.length > 0 && f.hp.every((c) => fits(c.lean - c.ts, c));
/** A last hit takes only what is left, so the difference can be smaller for who is at 0 Hit Points in one engine. */
const clipped = (c, off, most) => c.down && off > 0 && off < most;

export const TESTS = {
  // 1d4 more or less for a hit, twice that for a Critical Hit, of a stat block that is enlarged or reduced: whose turn it is, or who attacks as a Reaction.
  // More only if somebody has been enlarged before, and less only if somebody has been reduced.
  "enlarged-attacker": (f) => f.attackRoll && f.enlarged.some((id) => (id === f.by || f.reaction) && f.hp.every((c) => c.id !== id)) && f.hp.every((c) => {
    const off = c.lean - c.ts, die = f.critical ? 8 : 4;
    return Math.abs(off) <= die && f.before.some((x) => (off < 0 ? /^enlarge-reduce\/reduce/ : /^(enlarge-reduce\/enlarge|potion-of-growth)/).test(x));
  }),
  // The Intelligence modifier once, whole or halved by a save.
  "one-intelligence": (f) => f.features.includes("empowered-evocation") && more(f, (off, c) => [f.modifiers.int, Math.floor(f.modifiers.int / 2), Math.ceil(f.modifiers.int / 2)].includes(off) || clipped(c, off, f.modifiers.int)),
  // The Charisma modifier for each ray that hits after the first one.
  "charisma-each-ray": (f) => f.features.some((x) => x.startsWith("elemental-affinity/")) && more(f, (off, c) => {
    const most = f.modifiers.cha * (f.command.split(" ").length - 2);
    return off > 0 && off <= most && off % f.modifiers.cha === 0 || clipped(c, off, most);
  }),
  // Dice for a spell from which every save has saved: the engines agree about all that came of it.
  "nobody-hurt": (f) => f.agreed && f.saves,
  // 2 and the level of the slot, for the caster alone.
  "healer-alone": (f) => f.hp.length === 1 && f.hp[0].id === f.by && f.hp[0].ts - f.hp[0].lean > 0 && f.hp[0].ts - f.hp[0].lean <= 2 + f.healer,
  // Half of the damage in Lean, or nothing. Other damage of the same hit is halved too.
  "half-in-lean": (f) => more(f, (_, c) => c.ts > c.lean && (c.lean === 0 || c.lean >= Math.floor(c.ts / 2) || c.down)),
  "more-in-lean": (f) => more(f, (off) => off > 0),
  // Twice the damage at most, and for the Rakshasa alone.
  "rakshasa-doubled": (f) => more(f, (off, c) => c.sheet === "srd-rakshasa" && off < 0 && c.ts <= 2 * c.lean),
  // An area that Lean stops when its first victims have ended the battle: whoever of the winners stands in it too.
  "winner-in-area": (f) => f.winner !== null && more(f, (off, c) => c.team === f.winner && c.named && c.lean === 0 && off < 0),
};

export const known = JSON.parse(fs.readFileSync(new URL("known.json", import.meta.url), "utf8")).map((k) => {
  if (k.test && !TESTS[k.test]) throw new Error(`known.json: no test ${k.test}`);
  return { ...k, match: new RegExp(k.match), on: k.on && new RegExp(k.on), test: TESTS[k.test] };
});

/** `f`: a disagreement with `sig`, `context` and `facts` of `duel.mjs`. A crash has no facts. */
export const findingOf = (f) => known.find((k) => k.match.test(f.sig) && (!k.on || k.on.test(f.context ?? "")) && (!k.test || f.facts && k.test(f.facts)))?.finding;
