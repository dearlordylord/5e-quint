// A new disagreement as a small case: fewer steps, creatures, features and items, and plain rolls, as long as the signature stays.
import { Duel, crashed } from "./duel.mjs";
import { Battle, Rejected, answerAll, apply, opening, play, vocabulary } from "../adapters/ts.mjs";

const ROLL = /^\??(d20|dice) /;
const optional = (saved, options) => saved.startsWith("decline") ? saved === "decline" || options.includes(saved.split(" ")[1]) : options.some((o) => saved === o || ["/", " ", "."].some((c) => saved.startsWith(o + c)));

/** The answers of before wherever they still fit what is asked, and plain ones elsewhere. `left` keeps what nobody has asked for. */
function refit(left) {
  const take = (fits) => { const i = left.findIndex((x) => fits(x.replace(/^\?/, ""))); return i < 0 ? undefined : left.splice(i, 1)[0].replace(/^\?/, ""); };
  return (battle) => {
    const top = battle.propose((sides) => sides, (options) => take((x) => !ROLL.test(x) && optional(x, options)) ?? "decline");
    if (!ROLL.test(top[0])) return top;
    const plain = battle.propose((sides) => (sides === 20 ? 10 : 1));
    return top.map((most, i) => {
      const shape = most.split(" ");
      return take((x) => { const own = x.split(" "); return own[0] === shape[0] && own.length === shape.length && ((own[0] === "d20" || shape.at(-1).startsWith("for=")) ? own.at(-1).startsWith("for=") === shape.at(-1).startsWith("for=") && (!shape.at(-1).startsWith("for=") || own.at(-1) === shape.at(-1))
        : own.every((n, k) => !k || Number(n) <= Number(shape[k]))); }) ?? plain[i];
    });
  };
}

/** Plays the steps in the engine, leaves out what does not work any more, and asks Lean at the end. The steps that are left if the disagreement is the same. */
async function replay(lean, setup, steps, wanted, levels) {
  const duel = new Duel(lean, setup, levels);
  try {
    if (!steps.length) { const got = await duel.open(); return got.sig === wanted ? { setup, steps: [], text: got.text, raw: got.raw } : null; }
    duel.battle = new Battle(setup);
  } catch { return null; }
  duel.log = [opening(duel.battle)];
  for (const [i, step] of steps.entries()) {
    const last = i === steps.length - 1, commands = step.commands ?? 1;
    if (String(duel.battle.actor) !== step.by) { if (last) return null; continue; }
    const log = duel.log, trial = duel.battle.fork(), lines = step.lines.slice(0, commands), asked = lines.map(() => null), left = step.lines.slice(commands);
    try {
      trial.brutal = left.some((x) => x.startsWith("brutal-strike/"));
      Object.assign(trial, { moreDice: false, radiant: false });
      for (const line of lines) apply(trial, line);
      const answers = refit(left);
      for (let n = 0; trial.pending; n++) {
        if (n > 80) return null;
        const ask = trial.ask(), more = answers(trial);
        lines.push(...more);
        asked.push(...more.map(() => ask));
        answerAll(trial, more);
      }
    } catch (e) {
      if (!last) continue;
      if (crashed(lines[0], e) === wanted) return { setup, steps: [...duel.steps.map((s, k) => ({ ...s, block: s.inputs.some(Array.isArray), commands: s.commands })), { ...step, lines }], text: `${lines[0]}: ${e.message.slice(0, 300)}` };
      if (!(e instanceof Rejected) || lines.length > commands) return null;
    }
    if (last) {
      const before = duel.steps.map((s) => ({ ...s, block: s.inputs.some(Array.isArray) })), got = await duel.settle(step.by, lines, asked, commands), same = got.diffs.find((d) => d.sig === wanted);
      // The steps before have to agree by themselves.
      if (same && before.length && (await duel.judge.call({ lean, setup, testCase: duel.testCase }, before.flatMap((s) => s.inputs), "", log)).status !== "ok") return null;
      return same ? { setup, steps: [...before, { by: step.by, commands, lines: same.lines, block: same.block }], text: same.text, raw: same.raw, context: same.context } : null;
    }
    // What Lean alone has asked about stays with it.
    if (step.block) lines.push(...left.filter((x) => x.startsWith("?") || vocabulary.automatic.includes(x.split("/")[0])));
    const real = duel.battle.fork(), inputs = step.block && lines.length > 1 ? [lines] : lines;
    let more;
    try { more = inputs.map((x) => play(real, x)); } catch { continue; }
    if (more.at(-1).result !== "accepted") continue;
    duel.log = [...duel.log, ...more];
    duel.battle = real;
    duel.steps.push({ by: step.by, commands, lines, inputs });
  }
  return null;
}

const without = (list, i) => list.filter((_, k) => k !== i);
const mentions = (line, id) => new RegExp(`(^|[ @])${id}(?![\\w-])`).test(line);

function* smaller({ setup, steps }) {
  const last = steps.length - 1;
  for (let size = Math.floor(last / 2); size >= 1; size = Math.floor(size / 2))
    for (let at = last - size; at >= 0; at -= size) yield { setup, steps: steps.filter((_, i) => i < at || i >= at + size) };
  for (const e of setup.roster) {
    if (setup.roster.filter((x) => x.team === e.team).length < 2 && setup.roster.length < 3) continue;
    const drop = (line) => line.split(" ").filter((w, i) => !i || !mentions(w, e.id)).join(" ");
    if (steps[last] && steps[last].by === e.id) continue;
    yield { setup: { ...setup, roster: setup.roster.filter((x) => x !== e) }, steps: steps.filter((s) => s.by !== e.id).map((s) => ({ ...s, lines: s.lines.map(drop) })) };
  }
  const change = (e, next) => ({ setup: { ...setup, roster: setup.roster.map((x) => (x === e ? next : x)) }, steps });
  for (const e of setup.roster) {
    const quiet = !steps.some((s) => s.by === e.id && s.lines[0] !== "end");
    if (quiet && e.sheet !== "srd-ogre") yield change(e, { id: e.id, sheet: "srd-ogre", init: e.init, team: e.team });
    for (const k of ["hp", "tempHp"]) if (k in e) { const { [k]: _, ...rest } = e; yield change(e, rest); }
    for (const [k, v] of Object.entries(e.with ?? {})) {
      // The engine has all that a class gives, and Lean what `features` says: without one of those a battle differs for no reason.
      if (["features", "without", "answers", "picked", "subclass", "species", "content", "class", "level", "abilities", "saves", "ac", "maxHp", "speed", "slots", "weapon", "armor", "weaponUse", "grip"].includes(k)) continue;
      const put = (value) => { const { [k]: _, ...rest } = e.with; return change(e, { ...e, with: value === undefined ? rest : { ...rest, [k]: value } }); };
      if (Array.isArray(v)) { if (v.length > 1) yield put([]); for (let i = v.length - 1; i >= 0; i--) yield put(without(v, i)); }
      else if (k === "uses") { for (const w of Object.keys(v)) { const { [w]: _, ...rest } = v; yield put(rest); } }
      else yield put(undefined);
    }
  }
  if (setup.leanDeclines?.length) yield { setup: { ...setup, leanDeclines: [] }, steps };
  for (const [i, s] of steps.entries()) {
    const words = s.lines[0].split(" ");
    if ((s.commands ?? 1) === 1 && words.length > 2) for (let k = 1; k < words.length; k++) yield { setup, steps: steps.map((x, n) => (n === i ? { ...s, lines: [without(words, k).join(" "), ...s.lines.slice(1)] } : x)) };
    for (const [k, line] of s.lines.entries()) {
      if (!ROLL.test(line)) continue;
      const dice = line.includes("dice"), plain = line.split(" ").map((w, n) => (!n || /^([+-]|for=)/.test(w) ? w : dice ? "1" : "10")).join(" ");
      if (plain !== line) yield { setup, steps: steps.map((x, n) => (n === i ? { ...s, lines: s.lines.map((y, m) => (m === k ? plain : y)) } : x)) };
    }
  }
}

const weight = ({ setup, steps }) => JSON.stringify([setup, steps.map((s) => s.lines)]).length;

/** `found`: {setup, steps: [{by, lines, block}], sig}. The last step is the one that differs. */
export async function shrink(lean, found, levels, limit = { tries: 500, seconds: 60 }) {
  const until = Date.now() + limit.seconds * 1000;
  let best = await replay(lean, found.setup, found.steps, found.sig, levels), tries = 0;
  if (!best) return { ...found, shrunk: false, tries: 0 };
  const seen = new Set();
  for (let again = true; again && tries < limit.tries && Date.now() < until;) {
    again = false;
    for (const next of smaller(best)) {
      const key = JSON.stringify([next.setup, next.steps.map((s) => s.lines)]);
      if (seen.has(key)) continue;
      seen.add(key);
      if (++tries > limit.tries || Date.now() > until) break;
      const got = await replay(lean, next.setup, next.steps, found.sig, levels);
      // A plainer roll is no shorter, so only what has not been seen counts as progress.
      if (got && weight(got) <= weight(best) + 4) { best = got; again = true; break; }
    }
  }
  return { ...found, ...best, shrunk: true, tries };
}
