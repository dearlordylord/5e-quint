// What a random battle does next. Everything comes from one stream of random numbers, so a seed is a battle.
import { REACTIONS } from "../adapters/ts.mjs";

export class Dice {
  constructor(seed) { this.state = Math.imul(seed, 0x9e3779b1) >>> 0; }
  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  }
  below(n) { return Math.floor(this.next() * n); }
  chance(p) { return this.next() < p; }
  pick(list) { return list[this.below(list.length)]; }
  weighted(pairs) {
    let at = this.next() * pairs.reduce((n, [, w]) => n + w, 0);
    return (pairs.find(([, w]) => (at -= w) < 0) ?? pairs.at(-1))[0];
  }
}

const clamp = (n) => Math.min(20, Math.max(1, n));

/** Not uniform: 1, 20, just enough and one less, and the lowest and the highest damage. */
export function face(dice, sides, needed) {
  if (sides === 20) return dice.weighted([[1, 12], [20, 12], [clamp(needed ?? 10), 27], [clamp((needed ?? 10) - 1), 27], [1 + dice.below(20), 22]]);
  return dice.weighted([[1, 35], [sides, 35], [1 + dice.below(sides), 30]]);
}

const TOUGHNESS = (kit) => kit.hp ?? kit.entry.with?.maxHp ?? 25;

/** 2 to 4 creatures in two teams, of about the same strength. */
export function roster(dice, pool) {
  const size = dice.weighted([[2, 25], [3, 40], [4, 35]]), teams = size === 2 ? ["party", "foes"] : size === 3 ? ["party", "party", "foes"] : ["party", "party", "foes", dice.pick(["foes", "party"])];
  if (size === 3 && dice.chance(0.4)) teams[1] = "foes";
  const kits = [];
  for (const team of teams) {
    const kind = dice.weighted(team === "party" ? [["people", 78], ["old", 14], ["monsters", 8]] : [["people", 25], ["old", 8], ["monsters", 67]]);
    let kit = null;
    for (let i = 0; i < 40; i++) {
      kit = dice.pick(pool[kind]);
      if (team === "party" && kit.hostile) continue; // Lean has the hand-written stat blocks among the foes
      const ratio = kits.length ? TOUGHNESS(kit) / TOUGHNESS(kits[0].kit) : 1;
      if (ratio > 0.4 && ratio < 3 && (dice.chance(0.4) || kit.tags?.some((t) => /spells|aura|trait|item/.test(t)))) break;
    }
    kits.push({ kit, team });
  }
  const inits = [25, 20, 15, 10].slice(0, size), used = {};
  return kits.map(({ kit, team }) => {
    const base = kit.entry.with?.class ?? kit.entry.sheet.replace(/^(srd|caster)-/, "").replace(/[^a-z]/g, "");
    used[base] = (used[base] ?? 0) + 1;
    const id = used[base] > 1 ? `${base}${String.fromCharCode(96 + used[base])}` : base;
    const entry = { id, ...structuredClone(kit.entry), init: inits.splice(dice.below(inits.length), 1)[0], team };
    const full = TOUGHNESS(kit);
    // An item that changes the Constitution changes the maximum, and Lean the Hit Points with it.
    if ((kit.entry.with?.maxHp || kit.hp) && !/amulet-of-health|draconic-resilience|dwarven-toughness/.test([kit.entry.with?.items, kit.entry.with?.features])) if (dice.chance(0.25)) entry.hp = Math.max(1, Math.floor(full * dice.pick([0.3, 0.5, 0.5, 0.8])));
    if (kit.hp && dice.chance(0.1)) entry.tempHp = 5; // the engine's test support gives a character none
    return { entry, kit };
  });
}

// What opens the Attack action in Lean, and the engine does with the first attack.
const OPENS = ["reckless-attack", "sacred-weapon", "attack-action"];
const RAYS = new Set(["scorching-ray", "magic-missile"]);
const ZONES = ["stinking-cloud", "cloudkill", "insect-plague", "flaming-sphere", "gust-of-wind", "spirit-guardians"];
const GENERIC = [["dodge", 3], ["dash", 1], ["disengage", 2], ["grapple {foe}", 3], ["shove-prone {foe}", 2], ["move", 1], ["leave-reach {foe}", 4], ["stand-up", 8], ["escape", 6]];
const baseOf = (word) => word.split(" ")[0].split("/")[0];

export class Player {
  constructor(dice, creatures, pool) {
    Object.assign(this, { dice, holds: new Set(pool.holds), levels: pool.levels });
    this.kits = Object.fromEntries(creatures.map(({ entry, kit }) => [entry.id, kit]));
    // Who stands in an Aura of Protection, once and for all, and in the areas of spells, from their casting on.
    this.areaWords = new Set(pool.areaWords);
    this.slotWords = new Set(pool.slotWords);
    this.senses = Object.fromEntries(creatures.map(({ entry, kit }) => [entry.id, kit.senses ?? 0]));
    this.near = Object.fromEntries(creatures.map(({ entry }) => [entry.id, dice.chance(0.6)]));
    this.people = new Set(creatures.filter(({ entry }) => !entry.sheet.startsWith("srd-")).map(({ entry }) => entry.id));
    this.said = {};
    this.zones = {};
    this.teams = Object.fromEntries(creatures.map(({ entry }) => [entry.id, entry.team]));
  }

  /** What only the table knows, in Lean's words, behind a command: who is in which area, and who sees what is Invisible. The adapter reads the areas too. */
  placed(line, battle, state) {
    const me = String(battle.actor), words = line.split(" "), facts = [], moves = /^(move|leave-reach)$/.test(words[0]);
    const invisible = (id) => state.creatures[id]?.effects.includes("invisible");
    const told = words.map((w, i) => {
      const id = w.split(":")[0];
      if (!i || !state.creatures[id] || id === me) return w;
      const feet = w.includes(":far") ? 30 : 5;
      // Mirror Image does nothing against Blindsight and Truesight.
      if (words[0] !== "leave-reach" && state.creatures[id].effects.includes("mirror-image") && this.senses[me] >= feet) w += ":exempt";
      if (words[0] === "leave-reach" && invisible(me) && this.senses[id] < 5 && !state.creatures[id].effects.includes("see-invisibility")) w += ":no-opportunity-attack";
      if (words[0] !== "leave-reach" && invisible(id) && this.senses[me] >= feet) w += ":seen-though-invisible";
      if (words[0] !== "leave-reach" && invisible(me) && this.senses[id] >= feet) w += ":sees-invisible-source";
      return w;
    });
    if (state.creatures[me].effects.includes("see-invisibility"))
      told.forEach((w, i) => { if (i && invisible(w.split(":")[0]) && !w.includes("seen-though")) told[i] = `${w}:seen-though-invisible`; });
    for (const a of battle.auras()) for (const id of Object.keys(this.teams))
      if (battle.sheets[a.originId].class === "paladin" && id !== String(a.originId) && !state.creatures[id].effects.includes("banishment") && this.teams[id] === this.teams[a.originId] && this.near[id] && battle.sheets[a.originId].features?.includes("aura-of-protection"))
        facts.push(`@${id}:in-srd-paladin-aura-of-protection`);
    facts.splice(0, facts.length, ...new Set(facts)); // of two Paladins one Aura counts
    this.auraFacts = facts.join(" ");
    for (const [caster, c] of Object.entries(state.creatures)) for (const spell of ZONES) {
      const key = `${caster} ${spell}`, sheet = battle.sheets[caster];
      if (sheet.monster || !this.said[key] || !c.effects.includes(spell)) { delete this.zones[key]; continue; }
      const rest = this.said[key]?.split("/").slice(1) ?? [], stem = `srd-${spell}.${{ cleric: "wis", druid: "wis", ranger: "wis", wizard: "int" }[sheet.class] ?? "cha"}`;
      const area = [stem + rest.map((x) => `/${x}`).join(""), stem].find((w) => this.areaWords.has(`in-${w}`));
      if (!area) continue;
      const inside = this.zones[key] ??= new Set(Object.keys(this.teams).filter((id) => id !== caster && this.dice.chance(0.6)));
      if (words[0] === "move" && this.areaWords.has(`into-${area}`) && !inside.has(me) && me !== caster && this.dice.chance(0.4)) { inside.add(me); facts.push(`@${me}:into-${area}`); }
      if (words[0] === "end" || spell === "spirit-guardians") for (const id of inside) if (state.creatures[id].life !== "dead" && !state.creatures[id].effects.includes("banishment") && !(moves && facts.includes(`@${id}:into-${area}`))) facts.push(`@${id}:in-${area}`);
    }
    // The words of the pool are of another class.
    const own = { cleric: "wis", druid: "wis", ranger: "wis", wizard: "int" }[battle.sheets[me].class] ?? "cha";
    for (let i = 1; i < told.length; i++) told[i] = told[i].replace(/(:in-srd-[a-z-]+)\.(int|wis|cha)/, `$1.${own}`);
    if (ZONES.includes(baseOf(line))) this.said[`${me} ${baseOf(line)}`] = words[0];
    return [...told, ...facts].join(" ");
  }

  /** Names for the roles of a line, as `me` sees them. */
  aim(line, me, state, not) {
    const { dice, teams } = this, alive = (id) => state.creatures[id].life !== "dead" || dice.chance(0.04);
    if (/^(magic-weapon|enlarge-reduce)/.test(line)) return line.replace(/\{\w+\}/, dice.pick(Object.keys(teams).filter((id) => teams[id] === teams[me] && this.people.has(id)))); // a weapon of a character, and F31
    const others = Object.keys(teams).filter((id) => id !== me && id !== not);
    const weight = (id) => (state.creatures[id].life === "dying" ? 0.3 : 1) * (state.creatures[id].concentrating || state.creatures[id].effects.includes("concentrating") ? 3 : 1);
    const draw = (ids) => ids.length ? dice.weighted(ids.map((id) => [id, weight(id)])) : null;
    const foes = others.filter((id) => teams[id] !== teams[me] && alive(id)), friends = others.filter((id) => teams[id] === teams[me] && alive(id));
    const names = { self: me };
    const wrong = dice.chance(0.06) && !line.startsWith("abjure-foes");
    names.foe = draw(wrong && friends.length ? friends : foes) ?? foes[0];
    names.ally = dice.chance(0.5) ? draw(friends) ?? me : me;
    if (line.includes(":healed-by") && !friends.length) return null; // F64: Lean does not heal the Druid itself
    if (line.includes(":healed-by")) names.ally = draw(friends);
    names.foe2 = draw([...foes, ...(dice.chance(0.2) ? friends : [])].filter((id) => id !== names.foe));
    names.ally2 = draw([me, ...friends].filter((id) => id !== names.ally));
    const rays = (line.match(/\{foe\}/g) ?? []).length > 1;
    // SRD "Eldritch Blast": two beams at level 5, three at 11, four at 17.
    if (line.startsWith("eldritch-blast")) line = `eldritch-blast${" {foe}:far {foe2}:far".repeat(2).split(" ").slice(0, 2 + [5, 11, 17].filter((n) => n <= (this.kits[me].entry.with?.level ?? 1)).length).join(" ")}`;
    const out = line.split(" ").flatMap((word) => {
      const role = /\{(\w+)\}/.exec(word);
      if (!role) return [word];
      const name = names[role[1]] ?? (rays ? names.foe : null);
      return name ? [word.replace(/\{\w+\}/, name)] : [];
    });
    return out.length < 2 && line.includes("{") ? null : out.join(" ");
  }

  /** The commands that the engine offers and both sides have a word for, with a weight. */
  commands(battle, state) {
    const me = String(battle.actor), kit = this.kits[me], acts = battle.acts(), sheet = battle.sheets[me];
    const offered = (word) => { try { return acts.some((a) => battle.matches(a, word)); } catch { return false; } };
    const resources = battle.owed();
    const out = [];
    for (const line of new Set([...kit.words, ...GENERIC.map(([w]) => w)])) {
      let [word, ...rest] = line.split(" ");
      word = word.replace(/^[a-z-]+:/, "");
      // While it lasts the same act of the engine ends it. A Dragonborn breathes in the place of an attack.
      if (word === "sacred-weapon" && state.creatures[me].effects.includes(word) || word.startsWith("species-dragonborn-breath")) continue;
      // The adapter knows one area of each spell.
      if (ZONES.includes(baseOf(word)) && Object.entries(state.creatures).some(([id, c]) => id !== me && c.effects.includes(baseOf(word)))) continue;
      if (OPENS.includes(word) && (resources.extra || !state.action || !offered("attack"))) continue;
      if (word.endsWith("-again") || REACTIONS.includes(word) || REACTIONS.includes(word.split("/")[0]) || /-after-charge$|\.radiant$|\.save$/.test(word)) continue;
      if (word === "attack" && !rest[0]?.endsWith(":far") && kit.words.some((w) => w.startsWith("attack {foe}:far"))) continue;
      const own = !GENERIC.some(([w]) => w === line);
      if (word === "attack") { if (resources.extra) word = "attack-again"; } else if (/^(grapple|shove-prone)$/.test(word) && resources.extra) word += "-again"; else if (resources.multi && sheet.monster && own) {
        if (!offered(word)) continue;
        out.push([[`${word}-again`, ...rest].join(" "), 6]);
        continue;
      }
      if (!["reckless-attack", "attack-action"].includes(word) && !offered(word === "attack-again" ? "attack" : word)) continue;
      const attack = word.startsWith("attack") || sheet.monster && own;
      const again = this.holds.has(baseOf(word)) && state.creatures[me].effects.includes("concentrating");
      out.push([[word, ...rest].join(" "), own ? (word === "multiattack" ? 8 : attack ? 4 : 5) + (again ? 3 : 0) : GENERIC.find(([w]) => w === line)[1] * 0.5]);
    }
    return out;
  }

  command(battle, state) {
    const said = [this.wish(battle, state)].flat();
    return [this.placed(said[0], battle, state), ...said.slice(1).map((x) => this.placed(x, battle, state))];
  }

  wish(battle, state) {
    // The one attack of the confused has a word of its own in Lean.
    if (state.creatures[battle.actor].effects.includes("confusion")) return "end";
    const { dice } = this, me = String(battle.actor), spent = state.action === 0 && state.attacks === 0;
    if (dice.chance(0.02)) return this.aim(this.upcast(dice.pick([...this.kits[me].words.filter((w) => !OPENS.includes(w) && !/\.radiant/.test(w)), "dash"]).replace(/^[a-z-]+:/, ""), state.creatures[me], battle.sheets[me]), me, state) ?? "end";
    const list = this.commands(battle, state);
    for (let i = 0; i < 10; i++) {
      const line = dice.weighted([...list, ["end", spent ? 12 : state.attacks ? 1.5 : 2]]);
      if (line === "end") return "end";
      const said = this.aim(this.upcast(line, state.creatures[me], battle.sheets[me]), me, state);
      // F73: production has one grapple for each creature, Lean one for each grappler.
      // Production wants a free hand for a Grapple, and keeps it busy (its A15).
      if (!said || said.startsWith("grapple") && (battle.sheets[me].grip === "two_handed" || battle.sheets[me].offHandWeapon || battle.held[me])) continue;
      if (said.startsWith("grapple") && state.creatures[said.split(" ")[1]?.split(":")[0]]?.effects.includes("grappled")) continue;
      return this.whole(said, me, state);
    }
    return "end";
  }

  /** Lean opens the Attack action with some features, and the engine makes the first attack with them. */
  whole(said, me, state) {
    if (!OPENS.includes(said)) return said;
    const next = said === "attack-action" ? this.dice.pick(this.kits[me].words.filter((w) => w.startsWith("species-dragonborn-breath"))) : "attack-again {foe}";
    const more = next && this.aim(next, me, state);
    return more ? [said, more] : "end";
  }

  /** The slot of a spell: its own level without a word, and a higher one now and then or if there is no other. */
  upcast(line, c, sheet) {
    const word = line.split(" ")[0], spell = word.split("/")[0], level = this.levels[spell];
    if (!sheet.content || !sheet.spells?.includes(spell) || !level || !this.slotWords.has(spell) || /\/\d$/.test(word)) return line;
    const free = c.slots.map((n, i) => (n > 0 ? i + 1 : 0)).filter((n) => n >= level), higher = free.filter((n) => n > level);
    const slot = !free.includes(level) ? free[0] : higher.length && this.dice.chance(0.2) ? this.dice.pick(higher) : level;
    if (!slot || slot === level) return line;
    // Who is in an area is said with the slot too, and a ray or a dart more needs a target more.
    const more = RAYS.has(spell) ? (spell === "scorching-ray" ? " {foe}:far" : " {foe}").repeat(slot - level) : "";
    return line.replace(word, `${word}/${slot}`).replace(/(:in-srd-\S+)/, `$1/${slot}`) + more;
  }

  /** What a creature does about an offer: one of its own words for it, or nothing. */
  choose(options, by, state, battle) {
    const { dice } = this;
    // The engine lets a Bard cut the words of its own roll.
    if (options.every((o) => o.startsWith("cutting-words")) && by === String(state.actor)) return "decline";
    // Two that could counter one spell: the engines ask them in another order.
    const word = ["counterspell", "cutting-words"].find((w) => options.includes(w));
    if (word && Object.entries(battle.sheets).some(([id, x]) => id !== by && state.creatures[id].reaction && [...(x.spells ?? []), ...(x.features ?? [])].includes(word))) return "decline";
    // The adapter gives no facts for a Retaliation against an Opportunity Attack.
    if (options.includes("retaliation") && /^(leave-reach|move)/.test(battle.pending.word)) return "decline";
    if (dice.chance(0.3)) return "decline";
    const option = dice.pick(options), forms = this.kits[by]?.words.filter((w) => w === option || w.split(" ")[0].startsWith(`${option}/`) || w.startsWith(`${option} `)) ?? [];
    // A save against a Reaction spell is made in the same aura.
    if (option === "opportunity-attack" && state.creatures[state.actor].effects.includes("mirror-image") && this.senses[by] >= 5) return `${option} @${state.actor}:exempt ${this.auraFacts}`.trim();
    if (["counterspell", "hellish-rebuke", "opportunity-attack", "retaliation"].includes(option) && this.auraFacts) return `${option} ${this.auraFacts}`;
    return forms.length ? this.aim(dice.pick(forms), by, state, battle.pending?.targets?.[0]) ?? "decline" : option;
  }

  answers(state) { return (battle) => battle.propose((sides, needed) => face(this.dice, sides, needed), (options, by) => this.choose(options, by, state, battle)); }
}
