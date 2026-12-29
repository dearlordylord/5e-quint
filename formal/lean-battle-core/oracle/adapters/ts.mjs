// Case file -> production TypeScript engine -> raw observation log.
// Usage: node ts.mjs <engine.mjs> <case.json>...   One JSON document per case on stdout.
import fs from "node:fs";
import { isDeepStrictEqual as same } from "node:util";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
// `oracle/fuzz` imports the battle and says by ORACLE_ENGINE which engine it wants.
const ALONE = path.resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url);
const [enginePath, ...caseFiles] = ALONE ? process.argv.slice(2) : [process.env.ORACLE_ENGINE];
const { br, sdk, cc, types, gameFacts } = await import(pathToFileURL(path.resolve(enginePath)).href);
const read = (name) => JSON.parse(fs.readFileSync(path.join(here, "..", name), "utf8"));
const sheets = { ...read("sheets.generated.json"), ...read("sheets.json") };
const vocabulary = read("vocabulary.json");
const DEBUG = process.env.ORACLE_DEBUG === "1";

const ABILITIES = ["str", "dex", "con", "int", "wis", "cha"];
const must = sdk.requireSuccess;
const unit = (id) => gameFacts.unitId(id);
const snake = (word) => word.replaceAll("-", "_");

/** The engine refused the input. `reason` is the shared class, `raw` the engine's own words. */
class Rejected extends Error {
  constructor(reason, raw) {
    super(`${reason}: ${raw}`);
    Object.assign(this, { reason, raw });
  }
}
/** The adapter does not know how to drive the engine here. Never a verdict about a rule. */
class Unsupported extends Error {}

// ---------------------------------------------------------------- roster

const SPELLCASTING = {
  cleric: ["wis", "holy_symbol"],
  wizard: ["int", "arcane_focus"],
  sorcerer: ["cha", "arcane_focus"],
  warlock: ["cha", "arcane_focus"],
  bard: ["cha", "musical_instrument"],
  druid: ["wis", "druidic_focus"],
  ranger: ["wis", "druidic_focus"],
  paladin: ["cha", "holy_symbol"],
};

/** The magic items of a sheet, `"items": ["ring-of-protection", "potion-of-resistance/fire", "armor-plus-1"]`, by the engine's own catalog. A
template (`armor-plus-1`) changes the armor, weapon or shield of the sheet. Any other item is worn, or held in the left hand if its record asks
for that. Who has an item that wants attunement is attuned to it. */
function itemsOf(sheet) {
  const out = { variants: {}, instances: [], worn: [], attuned: [], held: undefined, shield: false };
  for (const [i, word] of (sheet.items ?? []).entries()) {
    const [name, choice] = word.split("/"), ids = [`magic_item_${snake(name)}`, snake(name)];
    if (name === "equipment-shield") { out.shield = true; continue; }
    const template = sdk.unitLibrary.listUnits().find((u) => u.variants?.some((v) => ids.includes(v.id)));
    if (template) {
      const variant = template.variants.find((v) => ids.includes(v.id));
      const slot = { any_armor_magic: "armor", any_weapon_magic: "weapon", shield_magic: "shield" }[template.template];
      out.variants[slot] = variant.id;
      if (slot === "shield") out.shield = true;
      if (variant.magic.attunement?.requiresAttunement) throw new Unsupported(`attunement to a template: ${word}`);
      continue;
    }
    const record = sdk.unitLibrary.listUnits().find((u) => ids.includes(u.id));
    if (!record) throw new Unsupported(`the engine's catalog has no ${word}`);
    const text = JSON.stringify(record.mechanics), instanceId = `item:${i}`, inHand = /"holding_item"|"consumable_/.test(text);
    const charges = Number(/"kind":"fixed","uses":(\d+)/.exec(text)?.[1] ?? 1);
    out.instances.push({ kind: "itemInstance", instanceId, definitionId: record.id, remaining: types.resourceCount(inHand ? charges : 0), ...(choice && { damageType: choice }) });
    if (record.requiresAttunement) out.attuned.push({ kind: "itemInstance", instanceId });
    if (inHand) out.held = { instanceId, hand: "left", name, charged: /_charge_pool/.test(text) };
    else out.worn.push(instanceId);
  }
  return out;
}

function characterBuild(sheet) {
  const magic = itemsOf(sheet);
  const item = (slot, id, variant) => cc.characterEquipmentItemId({ slot, unitId: must(cc.characterEquipmentItemUnitId(unit(id))),
    ...(variant && { magicVariantId: must(cc.characterEquipmentMagicVariantId(variant)) }) });
  const weapon = item("main", `weapon_${sheet.weapon}`, magic.variants.weapon);
  const other = sheet.offHandWeapon && item("off", `weapon_${sheet.offHandWeapon}`);
  const armor = sheet.armor && item("armor", `armor_${sheet.armor}`, magic.variants.armor);
  const shield = magic.shield && item("shield", "equipment_shield", magic.variants.shield);
  const classUnit = unit(`class_${sheet.class}`);
  const scores = Object.fromEntries(ABILITIES.map((a, i) => [a, sheet.abilities[i]]));
  const spells = (sheet.spells ?? []).map((s) => unit(snake(s)));
  const caster = SPELLCASTING[sheet.class];
  const level = (count, i) => ({ spellLevel: i + 1, count });
  return {
    development: undefined,
    progression: {
      startingClass: cc.classUnitId(classUnit),
      advancements: Array.from({ length: sheet.level - 1 }, () => ({
        classUnitId: cc.classUnitId(classUnit),
        hitPointRule: { tag: "fixedHigherLevelGain" },
        constitutionModifierAtGain: modifier(sheet, "con"),
      })),
    },
    // Human and Criminal add nothing that acts in battle.
    background: unit(`background_${sheet.background ?? "criminal"}`),
    species: unit(`species_${sheet.species ?? "human"}`),
    speciesSize: sheet.species === "halfling" ? "small" : "medium",
    // `"lineage": "drow/wis"`: the lineage of an elf, a gnome or a tiefling, and the ability for its spells.
    ...(sheet.lineage && { speciesChoiceFacts: { speciesLineage: { kind: "speciesLineage", lineageId: sheet.lineage.split("/")[0], spellcastingAbility: sheet.lineage.split("/")[1] } } }),
    ...(sheet.species === "dragonborn" && { speciesChoiceFacts: { draconicAncestry: { kind: "draconicAncestry", ancestorId: sheet.ancestry ?? "red" } } }),
    originLanguages: ["Common", "Dwarvish", "Goblin"],
    classFeatureLanguages: [],
    alignment: { order: "lawful", morality: "good" },
    abilityScores: must(cc.abilityScoreAssignment(scores)),
    proficiencyChoices: [],
    // A feature of a subclass: `"subclass": "wizard_evoker"`.
    features: [
      ...(sheet.subclass ? [{ kind: "selectedClassChoice", unitId: unit(`subclass_${sheet.subclass}`), selectedFromUnitId: cc.classUnitId(classUnit) }] : []),
      // `"mastery": true`: it has the mastery properties of its weapons.
      ...(sheet.mastery ? [sheet.weapon, sheet.offHandWeapon].filter(Boolean).map((w) => ({ kind: "selectedClassChoice", unitId: unit(`weapon_${w}`),
        selectedFromUnitId: unit(`${sheet.class}_weapon_mastery`) })) : []),
      // `"picked": ["fighter_fighting_style:feat_archery", "cleric_blessed_strikes/divine_strike"]`: a feat that a feature lets somebody take, or an option of a feature.
      ...(sheet.picked ?? []).map((word) => {
        const [from, feat] = word.split("/")[0].split(":"), optionId = word.split("/")[1];
        return { kind: "selectedClassChoice", unitId: unit(feat ?? from), selectedFromUnitId: unit(from), ...(optionId && { selectedOption: { kind: "classFeatureOption", optionId } }) };
      }),
      ...(sheet.huntersPrey ? [{ kind: "selectedClassChoice", unitId: unit("ranger_hunters_prey"), selectedFromUnitId: unit("ranger_hunters_prey"),
        selectedOption: { kind: "huntersPrey", selection: sheet.huntersPrey } }] : []),
      // A Sorcerer has to know some Metamagic. No case uses it.
      ...(sheet.class === "sorcerer" ? ["careful", "distant", "extended", "subtle", "twinned", "heightened"] : [])
        .slice(0, sheet.level < 2 ? 0 : sheet.level < 10 ? 2 : sheet.level < 17 ? 4 : 6)
        .map((o) => ({ kind: "selectedSorcererMetamagicOption", selectedFromUnitId: unit("sorcerer_metamagic"), optionId: `sorcerer_${o}_spell` })),
      ...(sheet.defense ? [{ kind: "selectedClassChoice", unitId: unit("ranger_defensive_tactics"), selectedFromUnitId: unit("ranger_defensive_tactics"),
        selectedOption: sheet.defense }] : []),
    ],
    // `"magicInitiate": {"list": "wizard", "ability": "int", "cantrips": [..., ...], "spell": ...}`
    magicInitiateSpellAccesses: sheet.magicInitiate ? [{ featUnitId: unit(`feat_magic_initiate_${sheet.magicInitiate.list}`), spellcastingAbility: sheet.magicInitiate.ability,
      cantrips: sheet.magicInitiate.cantrips.map((s) => unit(snake(s))), levelOneSpell: unit(snake(sheet.magicInitiate.spell)) }] : [],
    ...(caster && {
      spellcasting: {
        sources: [{
          sourceUnitId: classUnit,
          spellcastingAbility: caster[0],
          cantrips: (sheet.cantrips ?? []).map((s) => unit(snake(s))),
          spellbook: sheet.class === "wizard" ? spells : [],
          preparedSpells: spells,
          spellcastingFocuses: [caster[1]],
        }],
        slotPools: sheet.class === "warlock"
          ? { pactMagic: { kind: "pactMagic", slotLevel: sheet.slots.length, count: sheet.slots.at(-1) } }
          : { spellcasting: { kind: "spellcasting", slots: sheet.slots.map(level) } },
      },
    }),
    equipment: {
      startingEquipmentCurrencyRemainderCp: cc.copperPieceAmount(0),
      owned: [...[weapon, ...(armor ? [armor] : []), ...(other ? [other] : []), ...(shield ? [shield] : [])]
        .map((itemId) => ({ kind: "catalogItem", itemId, quantity: types.PositiveInteger(1) })), ...magic.instances],
      ...(magic.attuned.length && { attunements: magic.attuned }),
      loadout: { ...(magic.worn.length && { wornItems: magic.worn }), ...(magic.held && { heldItem: { instanceId: magic.held.instanceId, hand: magic.held.hand } }), ...(shield && { shield }), ...(armor && { armor }), weapon: { itemId: weapon, grip: sheet.grip ?? "one_handed" },
        ...(other && { offHandWeapon: { itemId: other } }) },
    },
  };
}

/** `Hand Crossbow (Humanoid or Hybrid Form Only)` is `hand-crossbow` in a case, as in `bulk.py` and in the translator. */
const dash = (name) => name.toLowerCase().split(" (")[0].replace(/[',]/g, "").replaceAll(" ", "-");

/** Parts of a stat block, other than actions, for which the engine refuses the whole. The model leaves them out as well (`cut` in
`status.json`), so the battle is about the rest. */
const PARTS = {
  unsupportedQualifiedConditionImmunity: { what: "immunity-with-a-spell", without: ({ immunities: { qualifiedConditions, ...immunities }, ...sb }) => ({ ...sb, immunities }) },
  // "Climb or Fly 20 ft. (GM's choice)": the first one, as in the model.
  unresolvedGmSpeedChoice: { what: "another-speed-by-choice", without: (sb) => ({ ...sb, speeds: sb.speeds.map((x) => (x.kind === "gm_choice" ? x.alternatives[0] : x)) }) },
  unsupportedFormRestrictedSpeed: { what: "speed-in-another-form", without: (sb) => ({ ...sb, speeds: sb.speeds.filter((x) => x.availability?.kind !== "forms_only") }) },
};

const without = (record, refused, named) => !named ? record : ({ ...record, statBlock: Object.fromEntries(
  Object.entries(record.statBlock).map(([k, v]) => [k, Array.isArray(v) && k.endsWith("ctions")
    ? v.filter((a) => !refused.includes(`${k}:${a.procedureOrdinal}`)) : v])) });

const modifier = (sheet, ability) => Math.floor((sheet.abilities[ABILITIES.indexOf(ability)] - 10) / 2);
const proficiency = (sheet) => 2 + Math.floor((sheet.level - 1) / 4);

// ---------------------------------------------------------------- one battle

class Battle {
  constructor(testCase) {
    this.roster = testCase.roster;
    this.sheets = {};
    this.teams = {};
    this.held = {};
    let characters = [], monsters = [];
    for (const entry of testCase.roster) {
      if (!sheets[entry.sheet]) throw new Unsupported(`no sheet ${entry.sheet}`);
      // `with` changes fields of the sheet for this case.
      const sheet = { ...sheets[entry.sheet], ...entry.with };
      this.sheets[entry.id] = sheet;
      this.teams[entry.id] = entry.team;
      const id = br.combatantId(entry.id);
      if (sheet.monster) {
        const statBlock = sdk.srdStatBlock(gameFacts.statBlockId(`stat_block_${sheet.monster}`));
        monsters.push({
          ...sdk.monsterBattleInput(id, entry.init, statBlock, { tempHp: entry.tempHp }),
          // The sheet decides what the stat block leaves open: `"choice": "small"`, or the damage type of a Half-Dragon.
          inLair: entry.lair ?? false,
          ...(typeof statBlock.statBlock.size !== "string" && { size: statBlock.statBlock.size.options.find((o) => o === sheet.choice) ?? sheet.size ?? statBlock.statBlock.size.options[0] }),
          ...(DAMAGE_TYPES.has(sheet.choice) && { chosenDamageType: sheet.choice }),
          ...(entry.hp !== undefined && { currentHp: types.Hp(entry.hp) }),
        });
      } else {
        this.held[entry.id] = itemsOf(sheet).held;
        characters.push(sdk.characterSheet({
          characterIdText: `character:${entry.id}`,
          build: characterBuild(sheet),
          combatantId: id,
          initiative: entry.init,
          ...(entry.hp !== undefined && { currentHp: entry.hp }),
          // No case uses Wild Shape, but a Druid has to know some forms.
          ...(sheet.class === "druid" && sheet.level >= 2 && {
            druidWildShapeKnownFormStatBlockIds: [...sdk.levelFiveDruidWildShapeKnownFormStatBlockIds,
              ...["mastiff", "camel"].map((f) => gameFacts.statBlockId(`stat_block_${f}`))].slice(0, sheet.level < 4 ? 4 : sheet.level < 8 ? 6 : 8),
          }),
          ...(entry.tempHp !== undefined && { tempHp: entry.tempHp }),
          // `"inspired": true`: it has Heroic Inspiration.
          ...(sheet.inspired && { heroicInspiration: { tag: "available" } }),
          ...(sheet.resilience && { fiendishResilience: { damageType: sheet.resilience } }),
          ...(sheet.land && { druidCircleLand: sheet.land }),
        }));
      }
    }
    this.ids = testCase.roster.map((e) => e.id);
    // Plenty of ammunition: the model does not count it.
    const ammunitionStocksByCombatant = new Map(testCase.roster.filter((e) => this.sheets[e.id].ammunition).map((e) =>
      [br.combatantId(e.id), [br.battleAmmunitionStock(this.sheets[e.id].ammunition, 20)]]));
    this.session = null;
    /** What the engine cannot run of these stat blocks, by its own words: `monster` -> `Acid Breath` or a spell -> reason. */
    this.lacking = {};
    for (let i = 0; !this.session; i++) {
      try {
        this.session = sdk.battleSessionFromSheets({ battleIdText: "battle:oracle", characters, monsters, ammunitionStocksByCombatant });
      } catch (e) {
        // A stat block with a procedure that the engine cannot run is refused as a whole. Take it without.
        const refused = [...String(e.message).matchAll(/"section":"(\w+)","procedureOrdinal":(\d+)/g)].map((m) => `${m[1]}:${m[2]}`);
        if (DEBUG) console.error("refused", refused, String(e.message).slice(0, 3000));
        const part = Object.keys(PARTS).find((k) => String(e.message).includes(k));
        if (part && i < 9) {
          monsters = monsters.map((m) => {
            if (!String(e.message).includes(`"${m.combatantId}"`)) return m;
            (this.lacking[m.combatantId] ??= {})[PARTS[part].what] = part;
            return { ...m, statBlock: { ...m.statBlock, statBlock: PARTS[part].without(m.statBlock.statBlock) } };
          });
          continue;
        }
        if (!refused.length || i > 9) throw e;
        const reason = /"reason":"(\w+)","issues"/.exec(e.message)?.[1] ?? "refused";
        monsters = monsters.map((m) => {
          const named = String(e.message).includes(`"${m.combatantId}"`);
          if (named) for (const [section, list] of Object.entries(m.statBlock.statBlock)) if (Array.isArray(list)) for (const a of list)
            if (refused.includes(`${section}:${a.procedureOrdinal}`)) (this.lacking[m.combatantId] ??= {})[dash(a.procedure?.name ?? a.name)] = `${a.procedure?.kind ?? a.kind}: ${reason}`;
          return { ...m, statBlock: without(m.statBlock, refused, named) };
        });
      }
    }
    for (const m of monsters) for (const { procedure } of this.session.state.combatants.get(m.combatantId).origin.execution.procedureBindings) if (procedure.kind === "spellcasting") {
      const listed = m.statBlock.statBlock[procedure.section].find((a) => a.procedureOrdinal === procedure.procedureOrdinal).procedure.groups;
      for (const g of procedure.groups) for (const i of g.invocations) if (i.dispatch.kind === "unsupported")
        (this.lacking[m.combatantId] ??= {})[dash(listed[g.groupOrdinal].spells[i.invocationOrdinal].spellId.replaceAll("_", "-"))] = i.dispatch.reason;
    }
    if (DEBUG) console.error("lacking", JSON.stringify(this.lacking));
    /** An unfinished transaction of the engine: `{transaction, frontier, word, targets, saves}`. */
    this.pending = null;
    this.targets = new Map();
    /** Subjects seen on offer, so that a later refusal comes from the engine itself. */
    this.seen = new Map();
    /** What the adapter answered on its own since the last observation. */
    this.auto = [];
    /** Steps that follow when the present one is settled. */
    this.queue = [];
    /** Whom the case puts out of sight of what it fears. */
    this.outOfSight = [];
    // Who gains something when a turn starts (Heroic Warrior) gains it before the first command.
    const opening = testCase.probe ? undefined : this.acts().find((a) => a.subject.command === "startTurn");
    if (opening) this.submit({ word: "start-turn", targets: [] }, opening.subject);
  }

  get actor() { return br.snapshotBattle(this.session.state).currentActorId; }

  // ---- finding the subject for a command word

  /** An attack of a stat block is offered with rolled and with printed damage, and one without dice only with that. The rolled one goes first. */
  acts() {
    const printed = (a) => (a.subject.statBlockDamageSelection ?? []).filter((d) => d.notation !== "rolled").length;
    return [...br.discoverBattleActs(this.session)].sort((a, b) => printed(a) - printed(b));
  }

  matches(act, word) {
    // The one attack of the confused is the Attack action to the engine.
    if (word === "lash-out") word = "attack";
    const s = act.subject, p = act.presentation;
    if (word === "attack")
      return s.tag === "action" && s.action === "attack" && !s.weaponDelivery && !s.weaponChange
        // `Longsword +2`: an item of the sheet has changed it.
        && snake(dash(p.name.replace(/ \+\d$/, ""))) === this.sheets[this.actor].weapon
        && [undefined, "two-handed", s.attackAbility].includes(this.sheets[this.actor].weaponUse)
        && (!this.radiant || s.attackDamageType === "radiant");
    const strike = { grapple: "grapple", "shove-prone": "shove", escape: "escapeGrapple" }[word.replace(/^(grapple|shove-prone)-again$/, "$1")];
    if (strike) return s.tag === "action" && s.action === strike && (s.skill === undefined || s.skill === ["athletics", "acrobatics"][this.way ?? 0]);
    if (["dodge", "disengage", "dash", "multiattack"].includes(word)) return s.tag === "action" && s.action === word;
    // A named attack of a stat block: `claw`, or `claw-again` for one that a Multiattack owes.
    if (s.tag === "action" && s.action === "attack" && this.sheets[this.actor].monster)
      return dash(p.name) === word.replace(/-again$/, "");
    // `light-attack.modifier`: with the ability modifier in the damage, by Two-Weapon Fighting.
    word = word.replace(/^(light-attack.*)\.modifier$/, "$1");
    if (word === "light-attack") return s.tag === "bonusAction" && s.action === "offHandAttack" && [undefined, "dex"].includes(s.attackAbility);
    if (word === "light-attack.nick") return s.tag === "attackActionOffHandAttack" && [undefined, "dex"].includes(s.attackAbility);
    // `cunning-action.dash`, `conjure-woodland-beings.disengage`: an action at the price of a Bonus Action.
    const cheap = /\.(dash|disengage|hide)$/.exec(word);
    if (cheap) return s.tag === "bonusActionStandardAction" && s.action === cheap[1] && [undefined, "walk"].includes(s.speedKind);
    if (word.startsWith("monks-focus/")) return s.tag === "monkFocusOption" && s.mode === FOCUS[word.split("/")[1]];
    // A spell that a species, a feat or a feature lets somebody cast without a slot: `species-elf-elven-lineage.misty-step`.
    const free = FREE_CASTS.exec(word);
    if (free) return p.kind === "spell" && p.invocation.tag === "spellAccessFreeCast" && p.invocation.spellId === snake(free[1].split("/")[0]);
    if (word === "stand-up") return s.tag === "runtimeCommand" && s.command === "standFromProne";
    // The way of a creature that flees (Fear, Turn Undead) is a command of its own to the engine, and the only one that it offers then.
    if (word === "leave-reach" || word === "move") return s.tag === "runtimeCommand" && ["move", "executeCompelledFlee"].includes(s.command);
    // `vampiric-touch.again`: what the spell lets its caster do on a later turn.
    const later = vocabulary.laterActs[word.split("/")[0]];
    if (later) return (later === s.command || later === s.tag && p.invocation?.spellId === snake(word.split(".")[0])) && (!s.targetId || String(s.targetId) === this.aimed);
    if (LATER.test(word)) return p.kind === "spell" && !casts(p, p.invocation.spellId) && p.invocation.spellId === snake(spellWord(word).spell.replace(LATER, ""));
    // `potion-of-healing`, `wand-of-paralysis`, and a spell from a wand: `wand-of-fireballs.fireball/4`.
    const held = this.held[this.actor];
    if (held && word.split("/")[0] === held.name) return ["consumeHeldPotion", "activateHeldItemCharge"].includes(s.command);
    if (held && word.startsWith(`${held.name}.`)) {
      const { spell, slot } = spellWord(word.slice(held.name.length + 1));
      return p.kind === "spell" && p.invocation.tag === "heldItemCharges" && p.invocation.spellId === snake(spell) && s.mode?.tag === "cast"
        && (slot ? Number(p.invocation.slotLevel ?? p.invocation.castLevel) === Number(slot) : true);
    }
    if (p.kind === "spell") {
      const { spell, slot } = spellWord(word);
      // What a running spell lets its caster do is another act, with a word of its own: the Dash of Expeditious Retreat, moving the Dancing Lights.
      const later = ["again", "move"].some((x) => vocabulary.laterActs[`${spell}.${x}`] === s.tag);
      if (later || s.tag === "bonusActionStandardAction" || (s.mode?.tag ?? "cast") !== "cast") return false;
      return casts(p, spell) && (p.invocation.slotLevel ?? 0) === (slot ? Number(slot) : this.lowestSlot(spell));
    }
    const name = snake(word.split("/")[0]);
    return p.kind === "unit" && (p.unitId === name || p.unitId.endsWith(`_${name}`));
  }

  lowestSlot(word) {
    const levels = [...this.acts(), ...this.seen.values()]
      .filter((a) => casts(a.presentation, word))
      .map((a) => a.presentation.invocation.slotLevel ?? 0);
    return Math.min(...levels);
  }

  /** Reactions to a command need facts that only the table has, and the engine does not ask for them:
  whose reach is left, who sees the caster. The adapter offers them. If the engine refuses the
  command with them, it is tried once more without. */
  command(word, targets) {
    // What Lean asks for, because it has a price that cannot be declined, and the engine does by itself.
    if (vocabulary.automatic.includes(word.split("/")[0])) return;
    if (this.pending) throw new Rejected("unexpected-input", "adapter: an answer is awaited");
    const facts = word === "leave-reach" || this.reactionSpells("counterspell", this.actor).length > 0;
    try {
      return this.use(word, targets, facts);
    } catch (e) {
      if (!facts || !(e instanceof Rejected)) throw e;
      this.use(word, targets, false);
      this.auto.push(`no reaction to ${word}: ${e.raw}`);
    }
  }

  /** The engine has a command of its own for each creature that a zone acts on, which the table gives when
  it happens. The case says it with the command that brings it about. */
  effects() { return this.ids.flatMap((id) => this.session.state.combatants.get(id).activeEffects); }

  zoneSave(target, trigger) { return this.automatically(() => this.automaticZoneSave(target, trigger)); }

  automaticZoneSave(target, trigger) {
    const effect = this.effects().find((e) => e.areaId === AREA);
    const wind = this.acts().find((a) => a.subject.command === "directionalPersistentAreaSave" && String(a.subject.actorId) === target);
    if (wind && trigger === "endsTurnInArea") return this.submit({ word: "zone", targets: [target] }, wind.subject);
    if (!effect) return this.drain();
    try {
      const { areaId, effectRef } = effect, actorId = br.combatantId(target);
      if (DEBUG) console.error("zone", trigger, JSON.stringify(effect));
      this.submit({ word: "zone", targets: [target], trigger }, effect.kind === "persistentAreaSaveDamage" && vocabulary.areaSaves.includes(String(effect.lifecycle))
        ? { tag: "runtimeCommand", actorId, command: "persistentAreaSaveDamageSave",
          areaMembershipTrigger: { kind: { endsTurnInArea: "turnEndInArea", entersArea: "firstEntryOnTurn", appearsInArea: "appearsInArea" }[trigger], areaId, effectRef } }
        : { tag: "runtimeCommand", actorId, command: "movableZoneSave", areaId, effectRef,
          // Flaming Sphere burns whoever ends a turn beside it.
          trigger: effect.lifecycle === "collisionReposition" && trigger === "endsTurnInArea" ? "endsTurnWithinFiveFeetOfSphere" : trigger });
    } catch (e) {
      if (!(e instanceof Rejected)) throw e;
      this.auto.push(`no zone save of ${target}: ${e.raw}`);
      this.drain();
    }
  }

  /** What still has to be given to the engine for the command of the case. */
  drain() { if (!this.pending) this.automatically(() => this.queue.shift()?.call(this)); }

  use(word, targets, facts) {
    const cloud = this.effects().find((e) => e.kind === "persistentAreaSaveComposite" && e.areaId === AREA);
    if (word === "end" && cloud) {
      // The save is due when the turn of the next creature starts, and the engine has a command for it.
      this.queue = [function () {
        const live = this.effects().find((e) => e.effectRef === cloud.effectRef);
        if (live && this.zoneFacts.some((z) => z.target === this.actor))
          this.submit({ word: "zone", targets: [this.actor] }, { tag: "runtimeCommand", actorId: br.combatantId(this.actor),
            command: "persistentAreaSaveCompositeSave", areaMembershipTrigger: { kind: "turnStartInArea", areaId: AREA, effectRef: cloud.effectRef } });
      }];
      return this.submit({ word, targets, facts }, { tag: "runtimeCommand", actorId: this.actor, command: "endTurn" });
    }
    const zone = (this.zoneFacts ?? []).filter((z) => z.target === this.actor && !z.zone.includes("aura"));
    if (vocabulary.zones.includes(word.split("/")[0])) {
      this.areaDice = undefined;
      this.queue = targets.map((t) => function () { return this.zoneSave(t, "appearsInArea"); });
      targets = [];
    } else if (word === "end" && zone.length && !this.zoneDone) {
      const actor = this.actor;
      // The engine ends the turn with the save. If it refuses the save, the turn is still to be ended.
      this.queue = [function () { this.zoneDone = true; if (this.actor === actor) this.use("end", [], facts); }];
      return this.zoneSave(this.actor, "endsTurnInArea");
    } else if (word === "move" && zone.length) {
      this.queue = zone.map((z) => function () { return this.zoneSave(z.target, "entersArea"); });
    }
    // The engine has one Attack subject and picks the action or an owed attack itself. The case says which.
    if (word === "attack-again" && this.reckless) word = "attack";  // Reckless Attack has opened the Attack action in Lean only
    if (word === "attack" || word === "attack-again") {
      const owed = br.snapshotBattle(this.session.state).turn.actionResources.map((r) => r.source === "classFeatureExtraAttack");
      if (owed.length && !owed.includes(word === "attack-again"))
        throw new Rejected("not-available", `adapter: ${word === "attack" ? "only an owed attack is left" : "no attack is owed"}`);
      if (word === "attack" && owed.includes(true))
        throw new Unsupported("the engine makes an owed attack first, a new Attack action cannot be asked for");
      word = "attack";
    }
    // The same for a Grapple or a Shove in the place of an attack: `grapple-again` with one that is owed.
    if (/^(grapple|shove-prone)(-again)?$/.test(word)) {
      const { extra } = this.owed(), again = word.endsWith("-again");
      if (extra !== again) throw new Rejected("not-available", `adapter: ${again ? "no attack is owed" : "only an owed attack is left"}`);
    } else if (word !== "multiattack" && this.sheets[this.actor].monster) {
      const owed = br.snapshotBattle(this.session.state).turn.actionResources.some((r) => r.source === "statBlockMultiattack");
      if (word.endsWith("-again") && !owed) throw new Rejected("not-available", "adapter: no attack is owed");
      if (owed && this.acts().some((a) => a.subject.action === "attack" && this.matches(a, word)) && !word.endsWith("-again"))
        throw new Rejected("not-available", "adapter: only an owed attack is left");
    }
    if (word === "end")
      return this.submit({ word, targets, facts }, { tag: "runtimeCommand", actorId: this.actor, command: "endTurn" });
    // Two words of the case can be one act of the engine, told apart by an effect on the actor.
    const alias = vocabulary.tsWords[word];
    if (alias) {
      const active = this.observe().creatures[this.actor].effects.includes(alias.effect);
      if (active !== alias.active) throw new Rejected("not-available", `adapter: ${alias.effect} is ${active ? "" : "not "}active`);
      word = alias.act;
    }
    this.aimed = targets[0];
    const acts = this.acts();
    for (const act of acts) this.seen.set(JSON.stringify(act.subject), act);
    const act = acts.find((a) => this.matches(a, word));
    if (act && word === "bardic-inspiration")
      return this.submit({ word, targets, facts }, act.subject, [{ kind: "targetChoice", holeId: act.initialHoles?.[0]?.holeId ?? act.holes?.[0]?.holeId, value: br.combatantId(targets[0]), spatialFacts: [
        { kind: "bardicInspirationTargetWithinRange", bardId: br.combatantId(this.actor), sourceProcedureRef: act.subject.procedureRef, targetId: br.combatantId(targets[0]), rangeFeet: types.movementFeet(60) },
        { kind: "bardicInspirationTargetCanHear", bardId: br.combatantId(this.actor), sourceProcedureRef: act.subject.procedureRef, targetId: br.combatantId(targets[0]) }] }]);
    // Without a way the engine takes it that there is nowhere to flee to, so the way comes with the command.
    if (act?.subject.command === "executeCompelledFlee")
      return this.submit({ word, targets, facts }, act.subject, [TABLE_FACTS.movement(act.initialHoles.find((h) => h.kind === "movement"), { targets, facts, frontier: { replaySubject: act.subject } }, this)]);
    if (act) return this.submit({ word, targets, facts }, act.subject, facts ? this.castingFacts(act.subject) : []);
    const old = [...this.seen.values()].find((a) => a.subject.actorId === this.actor && this.matches(a, word));
    const why = this.lacking[this.actor]?.[word.split("/")[0].replace(/-again$/, "")];
    if (!old) throw new Rejected("not-available", why ? `engine: ${why}` : "adapter: never offered by discoverBattleActs");
    const session = this.session, acceptedFold = this.acceptedFold;
    try {
      this.submit({ word, targets, facts }, old.subject);
    } catch (e) {
      if (e instanceof Rejected) throw new Rejected("not-available", e.raw);
      throw e;
    }
    Object.assign(this, { session, pending: null, acceptedFold });
    throw new Unsupported(`${word}: not offered by discoverBattleActs, but the engine takes it when submitted`);
  }

  // ---- resolution loop

  /** One operation, then answers to table facts until the engine wants dice or a choice.
  A refusal leaves the battle as it was. */
  submit(p, subject, fills = []) { this.settle(p, { kind: "ordinarySubject", subject, fills }); }

  settle(p, operation) {
    this.transact(p, operation);
    return this.automatically(() => this.continueSettlement(p));
  }

  /** Everything after the supplied operation is automatic, including recursive submissions. */
  continueSettlement(p) {
    const aside = this.reactionChoices();
    if (aside.length && aside.every((c) => (this.sheets[c.responder].without ?? []).includes(c.word) || this.fromHigherSlot(c.choice.subject?.procedureRef))) {
      this.auto.push(`declined ${aside.map((c) => c.word)}`);
      return this.decide({ kind: "decline", responderId: aside[0].responder }, this.pending);
    }
    if (!this.pending && this.queue.length) {
      const before = this.session;
      this.drain();
      if (this.pending || this.session !== before) return;  // else there was nothing to do
    }
    // What the target's spell does to whoever has hit it (Fire Shield) is a command of its own.
    const due = !this.pending && this.acts().find((a) => a.subject.command === "resolveMeleeHitRetaliatoryDamage");
    if (due) return this.submit({ word: "retaliation", targets: [String(due.subject.targetId)] }, due.subject);
    // SRD "Regaining Charges": who expends the last charge rolls 1d20, and on a 1 the item is destroyed. A wand without charges does nothing more in a
    // battle either way, and Lean does not roll. `"lastCharge": 1` on a sheet is the unlucky roll.
    const spent = !this.pending && this.acts().find((a) => a.subject.command === "rollHeldItemDestruction");
    if (spent) {
      const face = this.sheets[String(spent.subject.actorId)].lastCharge ?? 20;
      this.auto.push(`${face} for the last charge`);
      return this.submit({ word: "last-charge", targets: [] }, spent.subject, [sdk.damageRollFillWithGroups(spent.initialHoles[0], [[face]])]);
    }
    // Neither does it carry out a Command by itself, though the creature has no say in it.
    const ordered = !this.pending && this.acts().find((a) => a.subject.command === "executeCompelledGrovel");
    if (ordered) {
      this.auto.push("executeCompelledGrovel");
      return this.submit({ word: "grovel", targets: [] }, ordered.subject);
    }
    // When the actor dies on its own turn, the engine wants to be told that the next turn starts.
    const next = !this.pending && this.acts().find((a) => a.subject.command === "startTurn");
    if (next) {
      this.auto.push("startTurn");
      this.transact({ word: "start-turn", targets: [] }, { kind: "ordinarySubject", subject: next.subject, fills: [] });
    }
    // N9: a creature at 0 Hit Points can do nothing more with its turn, but the engine waits for the end of it.
    // With nobody left who is up, the turns of the stable and the dead would follow each other without an end.
    if (!this.pending && !next && this.observe().creatures[this.actor].life === "dying" && Object.values(this.observe().creatures).some((c) => c.life === "alive")) {
      this.auto.push("endTurn");
      this.settle({ word: "end", targets: [] },
        { kind: "ordinarySubject", subject: { tag: "runtimeCommand", actorId: this.actor, command: "endTurn" }, fills: [] });
    }
  }

  /** Keep origin explicit across direct, queued and recursive continuations. */
  automatically(work) {
    const previous = this.automaticOrigin;
    this.automaticOrigin = true;
    try { return work(); } finally { this.automaticOrigin = previous; }
  }

  transact(p, operation) {
    const before = { session: this.session, pending: this.pending, targets: new Map(this.targets), acceptedFold: this.acceptedFold };
    try {
      for (let i = 0; i < 40 && operation; i++) {
        const { again, reroll, ...plain } = operation;
        if (this.automaticOrigin || i > 0) {
          this.automaticWork = (this.automaticWork ?? 0) + 1;
          this.onAutomaticWork?.(this.automaticWork);
        }
        this.onOperation?.("begin", { kind: plain.kind, automatic: Boolean(this.automaticOrigin || i > 0) });
        const submission = this.acceptedFold ? this.resourceSubmission(plain) : undefined;
        const r = br.settleBattleRuntimeTransaction({
          session: this.session, transaction: this.pending?.transaction ?? null, operation: plain,
        });
        this.onOperation?.("end", { tag: r.tag });
        if (DEBUG) console.error(p.word, JSON.stringify(operation.fills ?? operation.fill).slice(0, 700), "->", r.tag, frontierText(r));
        if (r.tag === "invalid") throw new Rejected(invalidClass(operation), `${r.resolution.reason}: ${r.resolution.message}`);
        if (r.tag === "settled") {
          this.accept(r.session.state, plain, { tag: "settled" }, submission);
          Object.assign(this, { session: r.session, pending: null, targets: new Map() }); return;
        }
        if (r.tag !== "needsHoles") throw new Unsupported(`transaction ${r.tag}: ${JSON.stringify(r.defect)}`);
        this.accept(r.resolution.session.state, plain, { tag: "needsHoles", frontier: r.frontier }, submission);
        this.session = r.resolution.session;
        // The mechanical frontier names the subject. The envelope keeps the labels of its holes.
        const holes = r.resolution.envelope.frontier.holes;
        this.pending = { ...p, transaction: r.transaction, frontier: { ...r.frontier, ...(holes && { holes }) }, saves: undefined };
        this.pending.targets = this.targetsOf(r.frontier.replaySubject, p.interrupted && !r.frontier.replaySubject?.reactorId ? p.interrupted : p.targets);
        operation = this.tableFact(this.pending);
        // The answer that the engine has now, with what the adapter has added to it.
        if (operation?.again) p = { ...p, failedSave: operation.fills[0] };
        if (operation?.reroll) p = { ...p, rolledFill: operation.fills[0] };
      }
      if (operation) this.onQuestionCount?.(41, 40);
    } catch (e) {
      Object.assign(this, before);
      throw e;
    }
  }

  resourceOpening() {
    return { pending: Boolean(this.pending), acts: this.acts(),
      snapshot: br.snapshotBattle(this.session.state),
      unit: sdk.unitLibrary.listUnits().find((record) => record.id === "fighter_second_wind") };
  }

  resourceSubmission(operation) {
    const transaction = Boolean(this.pending?.transaction), frontier = Boolean(this.pending?.frontier);
    const relevant = operation.kind === "ordinarySubject" && (operation.subject?.tag === "unitFeature"
      || operation.subject?.tag === "action" && operation.subject.action === "dodge"
        && Object.keys(operation.subject).length === 3);
    const kind = transaction !== frontier ? "unknown" : transaction ? "pending" : relevant ? "fresh" : "other";
    return { kind, ...(kind === "fresh" && { acts: this.acts() }), sheets: this.sheets,
      unit: sdk.unitLibrary.listUnits().find((record) => record.id === "fighter_second_wind"),
      cast: this.castSubmission(operation) };
  }

  castSubmission(operation) {
    const transaction = Boolean(this.pending?.transaction), frontier = Boolean(this.pending?.frontier);
    if (transaction !== frontier) return { kind: "unknown" };
    if (transaction) return { kind: "pending" };
    if (operation.kind !== "ordinarySubject" || operation.subject?.tag !== "actionSpell") return { kind: "other" };
    const matches = this.acts().filter((act) => same(act.subject, operation.subject));
    if (matches.length !== 1) return { kind: "unknown" };
    const subject = operation.subject;
    const invocation = br.battleSelectedSpellInvocationForProcedure(this.session, subject.actorId, subject.procedureRef);
    const origin = this.session.state.combatants.get(subject.actorId)?.origin;
    if (!invocation || origin?.kind !== "character") return { kind: "unknown" };
    return { kind: "fresh", subject: JSON.parse(JSON.stringify(matches[0].subject)),
      admission: { spellId: invocation.spell.id, procedure: invocation.procedure,
        access: invocation.access.tag, resource: invocation.resource.tag,
        slotPool: invocation.resource.slotPool, slotLevel: Number(invocation.resource.slotLevel),
        className: invocation.spell.castingSource.className, scopeRef: origin.execution.scopeRef } };
  }

  accept(after, operation, outcome, submission) {
    const before = this.session.state, beforeSnapshot = br.snapshotBattle(before), afterSnapshot = br.snapshotBattle(after);
    this.onAccepted?.(before, after, operation, beforeSnapshot, afterSnapshot);
    if (this.acceptedFold) {
      const { value, advance } = this.acceptedFold;
      this.acceptedFold = { advance, value: advance(value, { before, after, beforeSnapshot, afterSnapshot,
        offered: this.pending?.frontier ?? null, operation, outcome, submission }) };
    }
  }

  /** A Reaction interrupts a subject and the subject comes back later, so each keeps its own targets. */
  targetsOf(subject, otherwise) {
    if (!subject) return otherwise;
    const key = JSON.stringify(subject);
    if (!this.targets.has(key)) this.targets.set(key, otherwise);
    return this.targets.get(key);
  }

  /** The operation that answers the next hole if it only asks the table, else null. */
  tableFact(p) {
    if (p.frontier.kind === "interruptDecision") return null;
    const [hole] = p.frontier.holes;
    // In which direction the confused walk is for the table.
    if (hole.holeId?.startsWith("battle:rolled-turn-behavior:direction:")) {
      this.auto.push("direction");
      return { kind: "ordinarySubject", subject: p.frontier.replaySubject, fills: [sdk.damageRollFillWithGroups(hole, [[1]])] };
    }
    // A save at the end of the turn for whoever does not see the caster any more: the case says who that is.
    const fear = hole.conditionEndTurnSave;
    if (fear?.onlyWithoutLineOfSightToSource && !this.outOfSight.includes(String(fear.targetId))) {
      this.auto.push(`${fear.targetId} sees the caster`);
      return { kind: "ordinarySubject", subject: p.frontier.replaySubject, fills: [{ kind: hole.kind, holeId: hole.holeId, value: { outcomes: [], lineOfSightToSource: "withinLineOfSight" } }] };
    }
    // What can be done about a failed save and no case names: Countercharm of a Bard, Indomitable, Heroic Inspiration.
    const leftOut = p.failedSave && !this.choiceOf(hole) && AFTER_FAILURE.find(([list]) => hole[list]?.length);
    if (leftOut) {
      const [list, field] = leftOut, [option] = hole[list];
      const undecided = (hole.undecidedRollerIds ?? [option.rollerId ?? this.pending.rolled?.id]).map(String);
      this.auto.push(`declined ${option.effectKind}`);
      const outcomes = p.failedSave.value.outcomes.map((o) => undecided.includes(String(o.targetId))
        ? { ...o, [field]: [...(o[field] ?? []), { kind: "decline", effectKind: option.effectKind, ...(option.procedureRef && { procedureRef: option.procedureRef }) }] } : o);
      return { kind: "ordinarySubject", subject: p.frontier.replaySubject, again: true, fills: [{ ...p.failedSave, value: { ...p.failedSave.value, outcomes } }] };
    }
    // The same for an attack roll and for the save against a Grapple or a Shove: Heroic Inspiration, Luck. Lean has them for saving throws.
    const again = p.rolledFill?.holeId === hole.holeId && AFTER_FAILURE.find(([list]) => hole[list]?.length);
    if (again) {
      const [list, field] = again, [option] = hole[list], { value } = p.rolledFill;
      this.auto.push(`declined ${option.effectKind}`);
      return { kind: "ordinarySubject", subject: p.frontier.replaySubject, reroll: true, fills: [{ ...p.rolledFill, value: { ...value,
        [field]: [...(value[field] ?? []), { kind: "decline", effectKind: option.effectKind, ...(option.procedureRef && { procedureRef: option.procedureRef }) }] } }] };
    }
    // How many hours a potion lasts (Diminution) cannot be seen in a battle.
    if (hole.kind === "rolledDice" && /^battle:held-potion:.*"duration"/.test(hole.holeId)) {
      this.auto.push("1 for the hours of the potion");
      return { kind: "ordinarySubject", subject: p.frontier.replaySubject, fills: [sdk.damageRollFillWithGroups(hole, [[1]])] };
    }
    // SRD "Damage Rolls": one roll for all that a spell hits at once. The engine asks at each creature that the area appears on.
    if (hole.kind === "rolledDice" && p.trigger === "appearsInArea" && this.areaDice) {
      this.auto.push(`the same dice for ${p.targets[0]}`);
      return { kind: "ordinarySubject", subject: p.frontier.replaySubject, fills: [sdk.damageRollFillWithGroups(hole, this.areaDice)] };
    }
    if (ROLLS.has(hole.kind) || this.choiceOf(hole)) return null;
    const answer = TABLE_FACTS[hole.kind];
    if (!answer) throw new Unsupported(`hole ${JSON.stringify(hole)}`);
    this.auto.push(hole.kind);
    return { kind: "ordinarySubject", subject: p.frontier.replaySubject, fills: [answer(hole, p, this)] };
  }

  get hole() { return this.pending?.frontier.kind === "ordinaryHoles" ? this.pending.frontier.holes[0] : null; }
  answer(fill) { this.submit({ ...this.pending, failedSave: fill.kind === "savingThrowOutcome" ? fill : undefined, rolledFill: ["attackRoll", "grappleOutcome", "shoveOutcome", "concentrationSavingThrow"].includes(fill.kind) ? fill : undefined }, this.pending.frontier.replaySubject, [fill]); }

  // ---- dice

  /** A save that cannot come out otherwise is made without a die when the case has none for it (Blight at a Plant, where Lean asks for none either).
  If one engine alone asks, the next question differs. */
  settleSure() { return this.automatically(() => this.automaticSure()); }

  automaticSure() {
    for (let hole = this.hole; hole?.kind === "savingThrowOutcome" && !this.choiceOf(hole); hole = this.hole) {
      const id = this.saver(hole);
      if (!surely(hole.targetAutomaticSuccesses, id) && !surely(hole.targetAutomaticFailures?.map((f) => f.targetId), id)) return;
      SAVES.savingThrowOutcome(this, hole, { face: 1, extra: 0 });
    }
  }

  /** A Grapple, a Shove or an escape: who rolls, for what, and with which circumstances. Who may choose
  between two abilities is told by the case, `rogue:way-1`. The first is the default. */
  strikeTest(hole) {
    if (!["grappleOutcome", "shoveOutcome"].includes(hole?.kind)) return null;
    if (hole.mode === "escapeCheck") {
      const skill = this.pending.frontier.replaySubject.skill;
      return { kind: "check", by: rollerOf(this.pending), ability: skill, stat: skill === "athletics" ? "str" : "dex", from: hole };
    }
    const from = hole.targetSavingThrowChoices[this.way ?? 0];
    return { kind: "save", by: hole.targetId, ability: from.ability, stat: from.ability, from };
  }

  d20(faces, extra) {
    const hole = this.hole;
    if (this.pending?.after) {
      if (this.pending.after.kind !== "reroll") throw new Rejected("unexpected-input", "adapter: a die is awaited");
      if (faces.length !== 1) throw new Rejected("bad-roll-shape", "adapter: one die is rolled again");
      return this.rollAgain(faces[0]);
    }
    if (!hole || hole.kind === "rolledDice" || hole.kind === "statBlockRechargeRoll")
      throw new Rejected("unexpected-input", `adapter: awaiting ${hole?.kind ?? "a command"}`);
    if (hole.kind !== "attackRoll" && !SAVES[hole.kind]) throw new Rejected("unexpected-input", `adapter: awaiting ${hole.kind}`);
    const roll = this.rollShape(hole);
    this.onRoll?.(this.session.state, hole, roll.mode, rollerOf(this.pending), this.brutal ? undefined : this.activation(hole)?.rollMode);
    if ((faces.length === 2) !== (roll.mode !== "normal"))
      throw new Rejected("bad-roll-shape", `adapter: the hole asks for ${roll.mode}`);
    if (roll.extra.length === 0 ? extra !== 0 : extra < roll.lo || extra > roll.hi)
      throw new Rejected("bad-dice", `adapter: extra dice within ${roll.lo}..${roll.hi}`);
    const face = roll.mode === "advantage" ? Math.max(...faces) : Math.min(...faces);
    const d20TestRoll = roll.mode === "normal"
      ? { tag: "single", naturalD20: types.DieRollResult(face) }
      : { tag: "multiple", first: types.DieRollResult(faces[0]), second: types.DieRollResult(faces[1]), rollMode: roll.mode };
    if (hole.kind === "attackRoll") {
      const fill = sdk.attackRollFill(hole, { naturalD20: face, total: face + hole.attackBonus + extra }), reckless = this.activation(hole);
      const whole = { ...fill, value: { ...fill.value, d20TestRoll, ...(reckless && { activatedOngoingFeatureProcedureRef: reckless.procedureRef }) } };
      this.reckless = false;
      // Boon of Combat Prowess: the engine wants to know with the roll whether a miss shall hit. Lean asks after the miss.
      const target = this.pending.targets[rayOf(hole) ?? 0], by = rollerOf(this.pending);
      const missed = face === 1 || face < 20 && fill.value.total < Number(br.snapshotBattle(this.session.state).combatants.find((c) => String(c.combatantId) === target).armorClass);
      if (missed && hole.missToHitReplacements && (this.sheets[by].answers ?? []).includes("boon-of-combat-prowess")) {
        this.pending = { ...this.pending, after: { kind: "missToHit", word: "boon-of-combat-prowess", by, fill: whole, ref: hole.missToHitReplacements[0].procedureRef } };
        return;
      }
      return this.answer(whole);
    }
    // The dice of the case and the numbers that the engine names. An attack has them in its bonus.
    return SAVES[hole.kind](this, hole, { face, extra: extra + (hole.kind === "deathSavingThrow" ? 0 : roll.fixed), d20TestRoll });
  }

  /** Reckless Attack, which the engine takes with the attack roll and Lean as an action that opens the Attack action. */
  activation(hole) { return this.reckless ? hole.ongoingFeatureActivations?.[0] : undefined; }

  /** Advantage, Disadvantage and extra dice, as the hole states them. */
  rollShape(hole) {
    const test = this.strikeTest(hole);
    if (test) hole = test.from;
    const target = test ? test.by : this.saver(hole);
    const only = (l) => (l ?? []).filter((x) => x.targetId === undefined || x.targetId === target);
    // Brutal Strike gives up the Advantage of Reckless Attack. Explicit normal already contains opposing sources.
    const activationMode = this.brutal ? undefined : this.activation(hole)?.rollMode;
    const activatedMode = activationMode === "advantage" && ["normal", "disadvantage"].includes(hole.rollMode)
      ? "normal" : activationMode ?? hole.rollMode;
    const modes = new Set(
      [activatedMode, ...only(hole.targetRollModes).map((m) => m.rollMode)].filter((m) => m && m !== "normal"));
    const mode = modes.size === 1 ? [...modes][0] : "normal";
    const extra = [...only(hole.d20RollModifiers), ...only(hole.targetBonuses), ...only(hole.targetRollModifiers)]
      .map((m) => m.delta ?? m.bonus ?? m).filter((d) => d.dieSize ?? d.dice);
    // Whole numbers that the engine names: a Ring of Protection, Exhaustion. The one of an aura is counted in `auraBonus`.
    const fixed = [...only(hole.d20RollModifiers), ...only(hole.targetBonuses), ...only(hole.targetRollModifiers)]
      .filter((m) => ["wornItem", "exhaustion"].includes(m.source) && m.delta.kind === "fixedNumber")
      .reduce((n, m) => n + (m.delta.sign === "-" ? -1 : 1) * Number(m.delta.amount), 0)
      // Warding Bond: "a +1 bonus to AC and saving throws".
      + only(hole.targetBonuses).reduce((n, m) => n + (m.kind === "effect" && typeof m.bonus === "number" ? m.bonus : 0), 0);
    let lo = 0, hi = 0;
    for (const d of extra) {
      const count = Number(d.dice?.dice ?? d.dice ?? 1), sides = Number(d.dice?.dieSize ?? d.dieSize);
      if (d.sign === "-") { lo -= count * sides; hi -= count; } else { lo += count; hi += count * sides; }
    }
    return { mode, extra, lo, hi, fixed };
  }

  castingAbility() {
    const [ability] = SPELLCASTING[this.sheets[rollerOf(this.pending)].class] ?? [];
    if (!ability) throw new Unsupported("an ability check of a stat block for a spell");
    return ability;
  }

  /** Who makes the save. A hole for several targets is answered one target at a time. */
  saver(hole) {
    if (hole.kind === "attackRoll") return undefined;
    const nested = Object.values(hole).find((v) => v?.targetId && !Array.isArray(v));
    return hole.combatantId ?? hole.targetId ?? nested?.targetId ?? this.saversOf(hole)[this.pending.saves?.length ?? 0];
  }

  /** All that save for one hole. A burst around the target of an attack (Ice Knife) has the target and whom the case puts beside it. */
  saversOf(hole) {
    const { targets } = this.pending;
    return !burst(hole) ? targets : [targets[0], ...this.zoneFacts.filter((z) => z.how === "in" && z.zone.startsWith("srd-")).map((z) => z.target)];
  }

  saveDc(hole) {
    if (typeof hole.dc === "number") return hole.dc;
    if (hole.dc?.kind === "fixed") return Number(hole.dc.dc);
    const nested = Object.values(hole).find((v) => v?.sourceCombatantId && !Array.isArray(v));
    // A stat block prints the DC with the spell list, so the engine needs to know which spell it is.
    const ref = nested?.sourceProcedureRef ?? hole.sourceProcedureRef ?? this.pending.frontier.replaySubject.procedureRef;
    // Whose spell it is says the reference itself: whoever ends a turn in somebody else's wind is not its caster.
    const owner = typeof ref === "string" ? JSON.parse(JSON.parse(ref).scopeRef).combatantId : undefined;
    const dc = br.spellSaveDcForCaster(this.session.state, nested?.sourceCombatantId ?? owner ?? rollerOf(this.pending), ref);
    if (dc === null) throw new Unsupported(`no save DC for ${JSON.stringify(hole)}`);
    return Number(dc);
  }

  /** The caller of the engine decides whether a save succeeds, so this arithmetic is the adapter's. */
  saveBonus(id, ability) {
    const sheet = this.sheets[id];
    const aura = this.auraBonus(id);
    if (sheet.saveModifiers) return sheet.saveModifiers[ability] + this.abilityModifier(id, ability) - modifier(sheet, ability) + aura;
    // `moreSaves`: a proficiency that comes from a feature. Lean has it by the feature and not from the sheet.
    return this.abilityModifier(id, ability) + ([...(sheet.saves ?? []), ...(sheet.moreSaves ?? [])].includes(ability) ? proficiency(sheet) : 0) + aura;
  }

  /** With what an item has made of the score, as an Amulet of Health: the engine keeps those next to the sheet's own. */
  abilityModifier(id, ability) {
    const { monster } = this.sheets[id];
    const live = this.session.state.combatants.get(id), own = monster ? modifier(this.sheets[id], ability) : Number(live.armorClass.abilityModifiers[ability]);
    // A Potion of Giant Strength is an effect.
    return Math.max(own, ...live.activeEffects.filter((e) => e.kind === "abilityScoreFloor" && e.ability === ability).map((e) => Math.floor((Number(e.score) - 10) / 2)));
  }

  auras() { return br.snapshotBattle(this.session.state).emanationAuras; }

  /** An Aura of Protection is the engine's: whose it is, whether it is active, and who is in it. Two do not add up. */
  auraBonus(id) {
    return Math.max(0, ...this.auras().filter((a) => a.active && this.sheets[a.originId].class === "paladin" && (String(a.originId) === String(id) || a.memberIds.map(String).includes(String(id))))
      .map((a) => Math.max(1, modifier(this.sheets[a.originId], "cha"))));
  }

  /** The engine keeps who is in an aura until the table says something else. A case says it with each command. */
  reportAuras() { return this.automatically(() => this.automaticAuras()); }

  automaticAuras() {
    for (const aura of this.auras()) {
      // Of the others (Aura of Authority, Conjure Animals) no case says who is in one.
      if (this.sheets[aura.originId].class !== "paladin" && this.sourceName(aura.auraRef) !== "spirit-guardians") continue;
      // Who steps in is a member from the next command on, because the table reports members between moves (A100 of the production project).
      const inside = this.zoneFacts.filter((z) => this.sourceName(aura.auraRef) === "spirit-guardians"
        ? z.how === "in" && z.zone.startsWith("srd-spirit-guardians") : z.zone === "srd-paladin-aura-of-protection").map((z) => z.target);
      const memberIds = inside.filter((id) => id !== String(aura.originId));
      if (memberIds.join() === aura.memberIds.join()) continue;
      this.submit({ word: "aura", targets: [] }, { tag: "runtimeCommand", actorId: this.actor, command: "reportEmanationAuraMembers",
        originId: aura.originId, auraRef: aura.auraRef, memberIds: memberIds.map((id) => br.combatantId(id)) });
    }
  }

  dice(faces) {
    this.settleSure();
    const hole = this.hole;
    const validFaces = faces.every((n) => Number.isInteger(n) && n > 0);
    if (this.pending?.after) {
      const { after, rolled } = this.pending;
      if (after.kind === "reduce") {
        if (!validFaces || faces.length !== 1 || faces[0] > Number(after.option.dieSize)) throw new Rejected("bad-dice", "adapter: one die asked");
        const { responderId, modifier } = after, p = { ...this.pending, after: undefined };
        return this.decide({ kind: "resolve", responderId, choice: { kind: "reactionRollOrDamageReduction", procedureRef: modifier.procedureRef,
          modifierKind: modifier.kind, fills: [sdk.damageRollFillWithGroups({ kind: "rolledDice", holeId: "battle:reaction:modifier-roll" }, [faces])] } }, p);
      }
      if (after.kind !== "addDie") throw new Rejected("unexpected-input", "adapter: a d20 is awaited");
      if (!validFaces || faces.length !== 1 || faces[0] > Number(after.option.dieSize)) throw new Rejected("bad-dice", "adapter: one die asked");
      const succeeded = rolled.face + rolled.extra + rolled.bonus + faces[0] >= rolled.dc;
      return this.decideRoll({ kind: "addDie", dieRoll: types.DieRollResult(faces[0]), succeeded }, succeeded);
    }
    if (hole?.kind === "statBlockRechargeRoll") {
      if (!validFaces || faces.length !== hole.rechargeTargets.length || faces.some((n) => n < 1 || n > 6))
        throw new Rejected("bad-dice", `adapter: ${hole.rechargeTargets.length} d6 asked`);
      return this.answer({ kind: hole.kind, holeId: hole.holeId, value: hole.rechargeTargets.map((target, i) => ({ target, roll: faces[i] })) });
    }
    if (hole?.kind !== "rolledDice") throw new Rejected("unexpected-input", `adapter: awaiting ${hole?.kind ?? "a command"}`);
    if (!faces.length || !validFaces) throw new Rejected("bad-dice", "adapter: positive whole-number die faces asked");
    const groups = this.diceGroups(hole);
    // Inside a block Lean may roll one after the other what the engine wants at once: the darts of Magic Missile, in the order of the targets of the
    // case and not sorted by target, or the d4 that Reduce takes away. What is there is kept until all of it is.
    const wanted = groups?.reduce((n, g) => n + g.dice, 0);
    if (this.moreDice || this.pending.collected) faces = [...(this.pending.collected ?? []), ...faces];
    if (this.moreDice && faces.length < wanted) { this.pending = { ...this.pending, collected: faces }; return; }
    if (this.pending.collected && hole.allocatedDamageDice)
      faces = hole.allocatedDamageDice.groups.flatMap((g) => faces.filter((_, i) => this.pending.targets[i] === String(g.targetId)));
    if (groups) {
      const count = groups.reduce((n, g) => n + g.dice, 0);
      if (faces.length !== count) throw new Rejected("bad-dice", `adapter: ${count} dice asked`);
    }
    let at = 0;
    const split = groups ? groups.map((g) => faces.slice(at, (at += g.dice))) : [faces];
    if (this.pending.trigger === "appearsInArea") this.areaDice = split;
    // "You can add your modifier to one damage roll": who has it always does.
    const add = (this.sheets[this.actor].answers ?? []).includes("spell-damage") && hole.spellDamageRollAbilityModifiers;
    // Two-Weapon Fighting: "you can add your ability modifier". The case says it with `.modifier`.
    const own = hole.attackDamageAbilityModifierChoice;
    return this.answer({ ...sdk.damageRollFillWithGroups(hole, split), ...(own && { attackDamageAbilityModifierChoice: { procedureRef: own.procedureRefs[0], selection: this.pending.word.endsWith(".modifier") ? "apply" : "decline" } }),
      ...(add && { spellDamageRollAbilityModifiers: add.map((o) => ({ procedureRef: o.procedureRef, groupIndex: o.groupIndex })) }) });
  }

  diceGroups(hole) {
    const groups = hole.damageDice?.groups ?? hole.allocatedDamageDice?.groups;
    if (groups) return groups.map((g) => ({ dice: Number(g.dice), dieSize: Number(g.dieSize) }));
    const zone = hole.movableZone?.damage?.expr;
    if (zone) return [{ dice: Number(zone.dice), dieSize: Number(zone.dieSize) }];
    const text = [...(hole.label ?? "").matchAll(/(\d+)d(\d+)/g)];
    return text.length ? text.map((m) => ({ dice: Number(m[1]), dieSize: Number(m[2]) })) : null;
  }

  // ---- reactions

  get offer() { return this.pending?.frontier.kind === "interruptDecision" ? this.pending.frontier : null; }

  reactionChoices() {
    return (this.offer?.choices ?? []).map((choice) => ({
      choice, responder: br.interruptChoiceResponderId(choice), word: this.reactionWord(choice),
    }));
  }

  reactionAdmissions() {
    const shield = sdk.unitLibrary.listUnits().find((u) => u.id === "shield" && u.kind === "spell");
    const admissions = [];
    for (const [id, combatant] of this.session.state.combatants) {
      const origin = combatant.origin;
      if (!shield || this.sheets[id].class !== "wizard" || this.sheets[id].level !== 5 || origin.kind !== "character"
        || origin.classLevels.length !== 1 || origin.classLevels[0].className !== "wizard" || Number(origin.classLevels[0].level) !== 5) continue;
      for (const binding of origin.execution.procedureBindings) {
        if (binding.procedure.kind !== "spellInvocation") continue;
        const invocation = br.battleSelectedSpellInvocationForProcedure(this.session, id, binding.procedureRef);
        if (invocation?.spell.id !== shield.id
          || invocation.procedure !== "triggeredArmorDefense" || invocation.access.tag !== "prepared"
          || invocation.resource.tag !== "spellSlot" || invocation.resource.slotPool !== "spellcasting" || Number(invocation.resource.slotLevel) !== 1
          || invocation.spell.castingSource.tag !== "classSpellcasting" || invocation.spell.castingSource.className !== "wizard") continue;
        admissions.push({ responder: id, procedureRef: binding.procedureRef, scopeRef: origin.execution.scopeRef,
          spellId: shield.id, access: invocation.access.tag, slotPool: invocation.resource.slotPool,
          slotLevel: Number(invocation.resource.slotLevel), className: "wizard", classLevel: 5 });
      }
    }
    return admissions;
  }

  /** A spell that answers something has a word in Lean for its own level only: `status.json` lists the higher slots as left out. So the adapter
  declines them, and the raw log says so. */
  fromHigherSlot(ref) {
    const spell = ref && br.battleAdmittedSpellPresentations(this.session).find((p) => p.procedureRef === ref)?.invocation;
    return spell?.slotLevel > (sdk.unitLibrary.listUnits().find((u) => u.id === spell?.spellId)?.mechanics.level ?? 9);
  }

  reactionWord(choice) {
    if (choice.kind === "reactionModifier") {
      if (this.sheets[choice.responderId].class === "monk") return "deflect-attacks";
      return vocabulary.tsReactions[choice.modifier.kind] ?? choice.modifier.kind;
    }
    const s = choice.subject;
    if (s.command === "retaliationAttack") return "retaliation";
    return this.sourceName(s.procedureRef) ?? camelToKebab(s.command ?? s.tag);
  }

  /** The word of an optional use after a roll, if the cases know it. Other uses are declined. */
  choiceOf(hole) {
    if (this.pending?.after?.kind === "missToHit") return this.pending.after.word;
    // The engine asks the save again, with the choice added to the answer that it has got.
    if (hole?.failedSavingThrowSuccesses && (this.pending.failedSave || this.pending.rolledFill)) return "legendary-resistance";
    if (hole?.kind === "attackDamageDisposition") {
      return hole.choices.some((c) => c.kind === "zeroHitPointReplacement")
        && (this.sheets[hole.targetId].answers ?? []).includes("relentless-endurance") ? "relentless-endurance" : undefined;
    }
    if (hole && this.pending?.failedSave && this.afterFailure(hole)) return this.afterFailure(hole).word;
    if (hole?.kind === "selfRestorationChoice") return (this.sheets[this.actor].answers ?? []).includes("self-restoration") ? "self-restoration" : undefined;
    // Cleave and Horde Breaker are asked in a way of their own.
    if (hole?.kind === "unitFeatureDecision" && hole.holeId.includes("mastery-cleave")) return "mastery-cleave";
    if (hole?.kind === "unitFeatureDecision" && hole.label === "Use Horde Breaker") return "hunters-prey.horde";
    if (hole?.kind !== "triggeredUseDecision") return undefined;
    const word = this.sourceName(hole.useRef);
    // `"without"` on a sheet: what the class has and the case leaves aside.
    if ((this.sheets[hole.actorId ?? rollerOf(this.pending)].without ?? []).includes(word)) return undefined;
    // The engine asks for each slot level and each smite. One of them has the Bonus Action, so the others are declined.
    if (word?.endsWith("-smite") && (this.pending.smitten || this.pending.unwanted?.includes(word) || this.fromHigherSlot(hole.useRef))) return undefined;
    return vocabulary.choices.includes(word) || (this.sheets[hole.actorId ?? rollerOf(this.pending)].answers ?? []).includes(word) ? word : undefined;
  }

  /** What else can be done about a failed save, if the case has the feature: another roll of the d20, or a die more. */
  afterFailure(hole) {
    const open = (list, word, field, kind) => list?.length && this.pending.rolled &&
      (this.sheets[this.pending.rolled.id].answers ?? []).includes(word) ? { word, field, kind, option: list[0] } : undefined;
    return open(hole.failedSavingThrowRerolls, "indomitable", "d20TestRerolls", "reroll")
      ?? open(hole.d20TestNaturalOneRerolls, "luck", "d20TestRerolls", "reroll")
      ?? open(hole.heroicInspirationRerolls, "resourceful", "d20TestRerolls", "reroll")
      ?? open(hole.heroicInspirationRerolls, "heroic-warrior", "d20TestRerolls", "reroll")
      ?? open(hole.bardicInspirationDice, "bardic-inspiration", "d20TestAddedDice", "addDie")
      // The engine offers it after a success too, and Lean only where it can change something.
      ?? (this.pending.rolled?.succeeded ? undefined : open(hole.d20TestFeatureDice, "dark-ones-own-luck", "d20TestAddedDice", "addDie"));
  }

  /** The answer to the save again, with one decision more about its d20. */
  decideRoll(decision, succeeded) {
    const { field, option } = this.pending.after ?? this.afterFailure(this.hole), { rolled, failedSave: fill } = this.pending;
    const whole = { effectKind: option.effectKind, ...(option.procedureRef && { procedureRef: option.procedureRef }), ...decision };
    const outcomes = fill.value.outcomes.map((o) => o.targetId === rolled.id ? { ...o, [field]: [...(o[field] ?? []), whole] } : o);
    this.submit({ ...this.pending, after: undefined, failedSave: succeeded ? undefined : { ...fill, value: { ...fill.value, outcomes } } },
      this.pending.frontier.replaySubject, [{ ...fill, value: { ...fill.value, outcomes } }]);
  }

  /** The d20 that is rolled again: the lower one of two. */
  rollAgain(face) {
    const { rolled, after } = this.pending, first = rolled.d20TestRoll;
    const level = after.word === "indomitable" ? this.sheets[rolled.id].level : 0;
    const total = (n) => n + rolled.extra + rolled.bonus + level >= rolled.dc;
    if (first.tag === "single") {
      const succeeded = total(face);
      return this.decideRoll({ kind: "reroll", replacement: { succeeded, d20TestRoll: { tag: "single", naturalD20: types.DieRollResult(face) } } }, succeeded);
    }
    const die = first.first <= first.second ? "first" : "second";
    const pair = { ...first, [die]: types.DieRollResult(face) };
    const succeeded = total(first.rollMode === "advantage" ? Math.max(pair.first, pair.second) : Math.min(pair.first, pair.second));
    return this.decideRoll({ kind: "rerollRolledDie", replacement: { die, result: { succeeded, d20TestRoll: pair } } }, succeeded);
  }

  decideUse(value) {
    const hole = this.hole;
    if (this.pending.after?.kind === "missToHit") {
      const { fill, ref } = this.pending.after;
      this.pending = { ...this.pending, after: undefined };
      return this.answer({ ...fill, value: { ...fill.value, ...(value === "use" && { missToHitReplacementProcedureRef: ref }) } });
    }
    if (hole.kind === "attackDamageDisposition")
      return this.answer({ kind: hole.kind, holeId: hole.holeId, value: hole.choices.find((c) => c.kind === (value === "use" ? "zeroHitPointReplacement" : "ordinaryDamage")) });
    const after = this.pending.failedSave && !hole.failedSavingThrowSuccesses && this.afterFailure(hole);
    if (after) {
      if (value !== "use") return this.decideRoll({ kind: "decline" }, false);
      this.pending = { ...this.pending, after };
      return;
    }
    if (hole.failedSavingThrowSuccesses) {
      const { rollerId } = hole.failedSavingThrowSuccesses[0], fill = this.pending.failedSave ?? this.pending.rolledFill;
      const decision = { kind: value === "use" ? "succeed" : "decline" };
      // The save against a Grapple or a Shove, and for Concentration, is of one creature.
      if (!fill.value.outcomes) return this.answer({ ...fill, value: { ...fill.value, failedSavingThrowSuccess: decision } });
      return this.answer({ ...fill, value: { ...fill.value, outcomes: fill.value.outcomes.map((o) =>
        o.targetId === rollerId ? { ...o, failedSavingThrowSuccess: decision } : o) } });
    }
    if (hole.kind === "selfRestorationChoice") return this.answer({ kind: hole.kind, holeId: hole.holeId, value: value === "use" ? { kind: "remove", condition: this.condition } : { kind: "decline" } });
    // Blessed Strikes and Elemental Fury: the use is one of the damage types.
    // Brutal Strike: `forceful` is `forceful_blow`.
    if (value === "use" && this.condition) value = hole.choices?.find((c) => c === this.condition || String(c).startsWith(`${this.condition}_`)) ?? value;
    if (value === "use" && this.choiceOf(hole)?.endsWith("-smite")) this.pending = { ...this.pending, smitten: true };
    // One answer for all slots of the same smite, as in Lean.
    if (value === "decline" && this.choiceOf(hole)?.endsWith("-smite")) this.pending = { ...this.pending, unwanted: [...(this.pending.unwanted ?? []), this.choiceOf(hole)] };
    return this.answer({ kind: hole.kind, holeId: hole.holeId, value });
  }

  react(word) {
    const own = this.choiceOf(this.hole);
    if (own) {
      if (own !== word.replace(/\.save$/, "")) throw new Rejected("unexpected-input", `adapter: offered ${own}`);
      return this.decideUse("use");
    }
    const choices = this.reactionChoices().sort((a, b) => this.fromHigherSlot(a.choice.subject?.procedureRef) - this.fromHigherSlot(b.choice.subject?.procedureRef));
    if (!choices.length) throw new Rejected("unexpected-input", "adapter: no reaction is offered");
    const found = choices.find((c) => c.word === word);
    if (!found) throw new Rejected("not-available", `adapter: offered ${choices.map((c) => c.word)}`);
    if (found.choice.kind === "reactionModifier") {
      const { responderId, modifier } = found.choice;
      const dieSize = modifier.reduction?.dieSize;
      if (dieSize) {
        // The engine wants the die together with the decision.
        this.pending = { ...this.pending, rolled: { id: responderId }, after: { kind: "reduce", option: { dieSize }, responderId, modifier } };
        return;
      }
      return this.decide({ kind: "resolve", responderId, choice: {
        kind: "reactionRollOrDamageReduction", procedureRef: modifier.procedureRef, modifierKind: modifier.kind, fills: [],
      } }, this.pending);
    }
    const { subject } = found.choice;
    const choice = ["opportunityAttack", "retaliationAttack"].includes(subject.command)
      ? { kind: subject.command, selection: this.weaponSelection(found.responder), fills: [] }
      : { kind: subject.command, procedureRef: subject.procedureRef, fills: [] };
    // The reaction is a procedure of its own: the interrupted actor is its target.
    this.decide({ kind: "resolve", responderId: found.responder, choice },
      { ...this.pending, reaction: word, interrupted: this.pending.interrupted ?? this.pending.targets, targets: [this.actor] });
  }

  decline() {
    if (this.choiceOf(this.hole)) return this.decideUse("decline");
    if (!this.offer) throw new Rejected("unexpected-input", "adapter: no reaction is offered");
    this.decide({ kind: "decline", responderId: this.reactionChoices()[0].responder }, this.pending);
  }

  /** How a creature attacks with its weapon. The engine only tells it on the creature's own turn, so
  this asks a second battle in which that creature goes first. Procedure references are equal in both. */
  weaponSelection(id) {
    const first = new Battle({ roster: this.roster.map((e) => ({ ...e, init: e.id === id ? 99 : e.init })) });
    const word = Object.keys(this.sheets[id].attacks ?? {})[0] ?? "attack", act = first.acts().find((a) => first.matches(a, word));
    if (!act) throw new Unsupported(`no ${word} of ${id} for an Opportunity Attack`);
    const { procedureRef, attackAbility, attackDamageType, statBlockDamageSelection, statBlockAttackType } = act.subject;
    return JSON.parse(JSON.stringify({ procedureRef, attackAbility, attackDamageType, statBlockDamageSelection, statBlockAttackType }));
  }

  /** The bindings of a Reaction spell, except those of the creature that triggers it. */
  reactionSpells(spellId, except) {
    return br.battleAdmittedSpellPresentations(this.session)
      .filter((p) => p.invocation.spellId === spellId)
      .map((p) => ({ ref: p.procedureRef, reactorId: JSON.parse(JSON.parse(p.procedureRef).scopeRef).combatantId }))
      .filter(({ reactorId }) => reactorId !== except);
  }

  /** Everybody sees the caster and is within 60 feet of it. */
  castingFacts(subject) {
    if (!["actionSpell", "bonusActionSpell"].includes(subject.tag)) return [];
    return [{
      kind: "targetSpatialFacts", holeId: "battle:spell-cast:reaction-facts",
      spatialFacts: this.reactionSpells("counterspell", subject.actorId).map(({ reactorId, ref }) => ({
        kind: "spellCasterWithinReactionRange", reactorId, casterId: subject.actorId,
        sourceProcedureRef: ref, rangeFeet: types.movementFeet(60), reactorCanSeeCaster: true,
      })),
    }];
  }

  /** Hellish Rebuke's existing in-range convention answers only currently requested reactions. */
  damageFacts(hole) {
    const rebukes = this.reactionSpells("hellish_rebuke");
    return (hole.damageTakenReactionRequests ?? [])
      .filter((request) => rebukes.some(({ ref, reactorId }) => reactorId === request.reactorId && ref === request.sourceProcedureRef))
      .map(({ kind, reactorId, damageSourceId, sourceProcedureRef, rangeFeet }) => ({
        kind, reactorId, damageSourceId, sourceProcedureRef, rangeFeet, reactorCanSeeSource: true,
      }));
  }

  decide(value, p) {
    this.settle(p, { kind: "interruptDecision", fill: { kind: "interruptDecision", holeId: this.offer.decisionHole.holeId, value } });
  }

  // ---- observation

  /** The Unit that owns a resource, without its class: `rage`, `second-wind`. */
  resourceName(id, resource) {
    const owner = this.session.context.characters.get(id)?.resourceOwnership
      .find((o) => o.resourcePoolRef === resource.resourcePoolRef);
    return owner ? withoutClass(owner.unit.id) : "unnamed-resource";
  }

  /** The spell or feature a procedure of any combatant belongs to. */
  sourceName(ref) {
    if (!ref) return undefined;
    const spell = br.battleAdmittedSpellPresentations(this.session).find((p) => p.procedureRef === ref);
    if (spell) return spell.invocation.spellId.replaceAll("_", "-");
    // What a potion or a wand has done.
    const item = Object.entries(this.held).find(([id, held]) => held && this.session.state.combatants.get(id).origin.execution.procedureBindings
      .some((b) => b.procedureRef === ref && b.procedure.instanceId === held.instanceId));
    if (item) return item[1].name;
    const owner = [...this.session.context.characters.values()].flatMap((c) => c.unitProcedureOwnership)
      .find((o) => o.procedureRef === ref);
    return owner && withoutClass(owner.unitId);
  }

  effectName(effect) {
    if (DEBUG) console.error("effect", JSON.stringify(effect).slice(0, 700));
    return this.sourceName(effect.sourceProcedureRef ?? effect.source?.procedureRef) ?? camelToKebab(effect.kind);
  }

  observe() {
    const snap = br.snapshotBattle(this.session.state);
    const creatures = {};
    const active = this.ids.flatMap((owner) =>
      this.session.state.combatants.get(owner).activeEffects.map((e) => ({ ...e, owner })));
    for (const id of this.ids) {
      const c = snap.combatants.find((x) => x.combatantId === id);
      const live = this.session.state.combatants.get(id);
      const z = c.zeroHpLifecycle;
      const dead = z.policy === "diesAtZeroHp" ? z.dead : z.deathSaves.tag === "dead";
      creatures[id] = {
        hp: Number(c.hp), maxHp: Number(c.maxHp), tempHp: Number(c.tempHp), ac: Number(c.armorClass),
        life: dead ? "dead" : c.hp > 0 ? "alive" : "dying",
        reaction: c.reactionAvailable,
        effects: [...new Set([
          ...c.conditions,
          // A mark is stored on the creature that made it and reported on the marked one.
          // A condition from a stat block has no spell or feature to be named after: `conditions` says it.
          // The Speed of 0 of Steady Aim is an effect of its own, and `movement` says it.
          ...active.filter((e) => !(e.kind === "speedModifier" && this.sourceName(e.sourceProcedureRef) === "steady-aim") && !(e.kind === "condition" && !this.sourceName(e.sourceProcedureRef)) && (e.targetCombatantId ?? e.holderCombatantId ?? (e.kind === "vexNextAttackRoll" ? e.targetId : e.owner)) === id).map((e) => this.effectName(e)),
          ...[...live.activeOngoingFeatureOccurrences.keys()].map((ref) => this.sourceName(ref) ?? "unnamed-feature"),
          // A light on a thing is reported at whoever made it, because things have no line of their own.
          ...this.session.state.lightEmitters.filter((e) => e.attachment?.kind === "object" && e.sourceCombatantId === id).map((e) => this.effectName(e)),
          ...(c.concentrating ? ["concentrating"] : []),
          // N6: the engine keeps the flag of an Incapacitated dodger and ignores it.
          // What suffocation has brought is a level and no condition in the snapshot.
          ...(Number(live.exhaustionLevel) > 0 ? ["exhaustion"] : []),
          ...(c.dodging && !c.conditions.includes("incapacitated") ? ["dodge"] : []),
          ...(snap.turn.disengaged && id === snap.currentActorId ? ["disengage"] : []),
        ])].sort(),
        slots: slotsOf(c.origin.spellcasting?.spellSlots ?? []),
        uses: Object.fromEntries([
          // This numeric projection reports finite counts only. Unlimited use-count resources have no remaining count;
          // their usedThisTurn flag and native marks are outside this observation schema.
          ...(live.origin.resources ?? []).filter(({ resource }) => resource.kind !== "use_count" || resource.cap.kind !== "unlimited")
            .map((r) => [this.resourceName(id, r), br.characterBattleResourceIsPointPool(r) ? r.pointsRemaining : r.usesRemaining]),
          ...(live.origin.execution?.resourcePools ?? []).filter((r) => r.kind === "failedSavingThrowSuccess")
            .map((r) => ["legendary-resistance", Number(r.usesRemaining)]),
          // N4: only if the sheet lists it.
          ...(this.held[id] ? [[this.held[id].name, this.itemUses(live)]] : []),
        ]),
      };
    }
    const resources = snap.turn.actionResources;
    const extra = resources.filter((r) => r.source === "classFeatureExtraAttack");
    // An attack that a hit has earned (Allosaurus) may wait for the end of the turn in the engine. Lean asks for it at once: `bite-after-charge`.
    const earned = resources.filter((r) => r.source === "statBlockHitGrantedAttack");
    const named = resources.filter((r) => r.source === "statBlockMultiattack");
    return {
      round: Number(snap.round), actor: snap.currentActorId,
      action: resources.length - extra.length - named.length - earned.length,
      movement: Number(snap.combatants.find((c) => c.combatantId === snap.currentActorId).movement.remainingFeet),
      attacks: extra.reduce((n, r) => n + r.remainingAttacks, 0) + named.length, bonusAction: snap.turn.bonusActionQuotaAvailable ? 1 : 0,
      ask: this.ask(), creatures,
      // N13
      hangs: active.some((e) => e.kind === "attachedMonster" && String(e.sourceCombatantId) === String(snap.currentActorId)),
    };
  }

  /** The lowest d20 that succeeds at what is asked, before extra dice. 10 for a Death Saving Throw. */
  needed() {
    const hole = this.hole, test = this.strikeTest(hole);
    if (hole.kind === "deathSavingThrow") return 10;
    if (hole.kind === "attackRoll") {
      const target = String(hole.targetId ?? this.pending.targets[rayOf(hole) ?? 0]);
      return Number(br.snapshotBattle(this.session.state).combatants.find((c) => String(c.combatantId) === target)?.armorClass ?? 10) - Number(hole.attackBonus);
    }
    const { fixed } = this.rollShape(hole);
    if (test) return Number(hole.dc) - fixed - (test.kind === "save" ? this.saveBonus(test.by, test.stat) : this.abilityModifier(test.by, test.stat));
    if (hole.kind === "spellcastingAbilityCheck") return Number(hole.dc ?? 10) - this.abilityModifier(rollerOf(this.pending), this.castingAbility());
    return this.saveDc(hole) - fixed - this.saveBonus(this.saver(hole), hole.kind === "concentrationSavingThrow" ? "con" : hole.ability);
  }

  /** The lines of a case that answer whatever is asked, or null if a command is awaited. The one place that knows every shape of question: `face(sides, needed)`
  rolls a die, for a d20 with the lowest one that succeeds, and `choose(options, by)` takes an optional use by its word or `decline`. A use with a choice
  (`blessed-strikes/radiant`) needs the whole word. */
  propose(face, choose = () => "decline") {
    const ask = this.ask(), rolls = (groups) => [`dice ${groups.flatMap((g) => Array.from({ length: g.dice }, () => face(g.dieSize))).join(" ")}`];
    if (ask.kind === "command") return null;
    if (ask.kind === "reaction") { const word = choose(ask.options, String(ask.by)); return [word === "decline" ? `decline ${this.offer ? this.reactionChoices()[0].word : ask.options[0]}` : word]; }
    if (ask.kind === "reroll") return [`d20 ${face(20, 10)}`];
    if (this.pending.after) return rolls([{ dice: 1, dieSize: Number(this.pending.after.option.dieSize) }]);
    if (ask.kind === "recharge") return rolls([{ dice: this.hole.rechargeTargets.length, dieSize: 6 }]);
    const darts = this.hole.allocatedDamageDice?.groups;
    if (darts) {  // the engine has the dice sorted by target, and a case has a line for each dart in the order of its targets
      const own = Object.fromEntries(darts.map((g) => [String(g.targetId), Array.from({ length: Number(g.dice) }, () => face(Number(g.dieSize)))]));
      return this.pending.targets.map((t) => `dice ${own[t].shift()} for=${t}`);
    }
    if (this.hole.kind === "rolledDice") return rolls(this.diceGroups(this.hole));
    const { mode, extra } = this.rollShape(this.hole);
    const more = extra.reduce((n, d) => n + (d.sign === "-" ? -1 : 1) * Array.from({ length: Number(d.dice?.dice ?? d.dice ?? 1) }, () => face(Number(d.dice?.dieSize ?? d.dieSize))).reduce((a, b) => a + b, 0), 0);
    const needed = this.needed() - more;
    return [`d20 ${face(20, needed)}${mode === "normal" ? "" : ` ${face(20, needed)}`}${extra.length ? ` ${more < 0 ? "" : "+"}${more}` : ""}${ask.kind === "save" ? ` ${whoseSave(ask)}` : ""}`];
  }

  /** Whether an attack of the Attack action or of a Multiattack is still to be made. */
  owed() {
    const sources = br.snapshotBattle(this.session.state).turn.actionResources.map((r) => r.source);
    return { extra: sources.includes("classFeatureExtraAttack"), multi: sources.includes("statBlockMultiattack") };
  }

  /** A battle that goes on from here by itself. The engine's sessions are never changed. */
  fork() {
    const twin = Object.assign(Object.create(Battle.prototype), this);
    return Object.assign(twin, { pending: this.pending && { ...this.pending }, targets: new Map(this.targets), seen: new Map(this.seen), queue: [...this.queue], auto: [], automaticWork: 0, automaticOrigin: false });
  }

  /** Charges of what is held, or 1 for a potion that is still there. */
  itemUses(live) {
    const pool = live.origin.heldItemChargePool;
    return pool ? Number(pool.disposition?.remaining ?? 0) : live.origin.heldConsumable?.disposition.kind === "intact" ? 1 : 0;
  }

  ask() {
    const p = this.pending;
    if (!p) return { kind: "command" };
    if (p.after?.kind === "missToHit") return { kind: "reaction", by: p.after.by, options: [p.after.word] };
    if (p.after) return p.after.kind === "reroll" ? { kind: "reroll", by: p.rolled.id, mode: "normal", extra: [0, 0] }
      : { kind: "dice", dice: `1d${p.after.option.dieSize}`, extra: [0, 0] };
    if (this.offer) {
      const choices = this.reactionChoices();
      return { kind: "reaction", by: choices[0].responder, options: [...new Set(choices.map((c) => c.word))].sort() };
    }
    const hole = this.hole;
    if (this.choiceOf(hole)) return { kind: "reaction", by: hole.kind === "attackDamageDisposition" ? hole.targetId : (this.choiceOf(hole) === "legendary-resistance" ? hole.failedSavingThrowSuccesses[0].rollerId : hole.actorId) ?? p.rolled?.id ?? rollerOf(p), options: [this.choiceOf(hole)] };
    if (hole.kind === "statBlockRechargeRoll") return { kind: "recharge", by: hole.combatantId, dice: `${hole.rechargeTargets.length}d6` };
    const behaves = /^battle:rolled-turn-behavior:behavior:([^:]+):/.exec(hole.holeId ?? "");
    if (behaves) return { kind: "die", by: behaves[1], dice: `1d${this.diceGroups(hole)[0].dieSize}` };
    if (hole.kind === "rolledDice") {
      const [first, ...rest] = this.diceGroups(hole) ?? [];
      if (!first) throw new Unsupported(`dice of hole ${JSON.stringify(hole)}`);
      return { kind: "dice", dice: `${first.dice}d${first.dieSize}`,
        extra: [rest.reduce((n, g) => n + g.dice, 0), rest.reduce((n, g) => n + g.dice * g.dieSize, 0)] };
    }
    const { mode, lo, hi } = this.rollShape(hole);
    const test = this.strikeTest(hole);
    if (test) return { kind: test.kind, by: test.by, ability: test.ability, mode, extra: [lo, hi] };
    if (hole.kind === "attackRoll") {
      let against = hole.targetId;
      const followUp = /^battle:(hunters-prey:horde-breaker|weapon-mastery-cleave):attack-roll$/.test(hole.holeId);
      if (against === undefined && followUp) {
        // This accepted target belongs to the additional attack; the replay subject still names the original attack.
        const targetHole = hole.holeId.replace(/:attack-roll$/, ":target");
        const targets = p.frontier.acceptedFills.filter((fill) => fill.kind === "targetChoice" && fill.holeId === targetHole);
        if (targets.length !== 1) throw new Unsupported("follow-up attack roll without one accepted target");
        against = targets[0].value;
      }
      return { kind: "attack-roll", by: rollerOf(p), against: against ?? p.targets[rayOf(hole) ?? 0], mode, extra: [lo, hi] };
    }
    if (hole.kind === "spellcastingAbilityCheck") return { kind: "check", by: rollerOf(p), ability: this.castingAbility(), mode, extra: [lo, hi] };
    if (hole.kind === "deathSavingThrow") return { kind: "death-save", by: hole.combatantId ?? hole.actorId, mode, extra: [lo, hi] };
    return { kind: "save", by: this.saver(hole), ability: hole.kind === "concentrationSavingThrow" ? "con" : hole.ability ?? hole.kind, mode, extra: [lo, hi],
      ...(hole.kind === "concentrationSavingThrow" && { concentration: true }) };
  }
}

/** What is left at each level from 1 on. Pact Magic has slots of one level only. */
const slotsOf = (slots) => Array.from({ length: Math.max(0, ...slots.map((s) => Number(s.spellLevel))) }, (_, i) =>
  slots.filter((s) => Number(s.spellLevel) === i + 1).reduce((n, s) => n + s.count - s.expended, 0));

/** `fireball/5` is cast with a level 5 slot, `lesser-restoration/poisoned` with that choice. */
const spellWord = (word) => {
  const [spell, ...rest] = word.split("/");
  return { spell, slot: rest.find((x) => /^\d$/.test(x)), choice: rest.find((x) => !/^\d$/.test(x)) };
};
const chosen = (hole, p) => {
  const value = spellWord(p.word).choice;
  if (!value) throw new Unsupported(`the case does not say the ${hole.kind}`);
  return { kind: hole.kind, holeId: hole.holeId, value };
};

const withoutClass = (unitId) =>
  unitId.replace(/^(fighter|barbarian|cleric|wizard|warlock|sorcerer|bard|druid|monk|paladin|ranger|rogue)_/, "").replaceAll("_", "-");
/** A free cast of the same spell (Favored Enemy) is another act. A case means the spell slot, or the
spell list of a stat block. */
const casts = (p, word) =>
  p.kind === "spell" && p.invocation.spellId === snake(word) && ["spellSlot", "cantrip", "statBlock"].includes(p.invocation.tag);
const camelToKebab = (word) => word.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const rollerOf = (p) => p.frontier.replaySubject.reactorId ?? p.frontier.replaySubject.actorId;
const frontierText = (r) => JSON.stringify(r.frontier ?? r.resolution?.message ?? "",
  (k, v) => (["holeInstanceKey", "procedureRef", "acceptedFills", "pendingProcedure"].includes(k) ? undefined : v)).slice(0, 2500);

/** The engine calls every bad fill `invalidFill`. The class is the kind of the fill it refused. */
function invalidClass(operation) {
  const last = operation.fills?.at(-1)?.kind;
  if (last === "targetChoice" || last === "spellTargetList") return "bad-target";
  return last === "rolledDice" || last === "attackRoll" ? "bad-dice" : "not-available";
}

const AFTER_FAILURE = [["failedSavingThrowReactionRerolls", "d20TestRerolls"], ["failedSavingThrowRerolls", "d20TestRerolls"], ["d20TestNaturalOneRerolls", "d20TestRerolls"],
  ["heroicInspirationRerolls", "d20TestRerolls"], ["bardicInspirationDice", "d20TestAddedDice"], ["d20TestFeatureDice", "d20TestAddedDice"]];
const DAMAGE_TYPES = new Set(["acid", "cold", "fire", "lightning", "poison"]);
const REACTIONS = [...vocabulary.reactions, ...vocabulary.choices, "searing-smite", "shining-smite", "mastery-topple", "self-restoration", "boon-of-combat-prowess", "heroic-warrior", "blessed-strikes",
  "elemental-fury", "brutal-strike", "grappler", "empowered-strikes", "retaliation", "superior-hunters-prey"];
const ROLLS = new Set(["grappleOutcome", "shoveOutcome", "statBlockRechargeRoll", "attackRoll", "rolledDice", "savingThrowOutcome", "concentrationSavingThrow", "deathSavingThrow", "spellcastingAbilityCheck"]);

const spellTargetIdentity = (hole, p, targetId) => ({
  casterId: rollerOf(p), targetId,
  sourceProcedureRef: hole.sourceProcedureRef ?? p.frontier.replaySubject.procedureRef,
});

/** Every target is within range. Only a question asking its exact distance gets that number;
cover and the attacker's cover are separate requests, including for a Touch spell. */
function spellTarget(hole, p, targetId) {
  const request = hole.spellTargetSpatialFactRequest ?? {};
  const asks = (field) => hole.spellAttackFactRequests?.some((r) => r.kind === "spellTarget" && r.field === field);
  return { kind: "spellTarget", ...spellTargetIdentity(hole, p, targetId),
    ...((request.requiresExactDistance || request.endsReactionIfImpossible || asks("distanceFeet"))
      && { distanceFeet: types.movementFeet(Math.min(30, request.rangeFeet ?? 30)) }),
    ...((request.asksForCover || request.endsReactionIfImpossible || asks("cover")) && { cover: "none" }),
    ...(asks("attackerCover") && { attackerCover: "none" }),
  };
}

/** A same-team assumption can answer willingness only when the current question asks for it. */
function willingSpellTarget(hole, p, targetId, battle) {
  const request = hole.spellTargetSpatialFactRequest ?? {};
  const asked = hole.requiresKnownWillingTargets || hole.requiresKnownWillingTarget || hole.asksWhetherTargetIsWilling
    || request.requiresKnownWillingTarget || request.asksWhetherTargetIsWilling;
  const casterId = rollerOf(p);
  const willing = targetId === casterId || (battle.teams[casterId] !== undefined && battle.teams[targetId] === battle.teams[casterId]);
  return asked && willing ? [{ kind: "spellTargetKnownWilling", ...spellTargetIdentity(hole, p, targetId) }] : [];
}

/** Ranged weapons that lie somewhere after the attack. */
const THROWN = new Set(["dart"]);
/** Scorching Ray and Eldritch Blast ask for a target for each ray. The case names them in that order. */
const PROXIES = new Set(["spiritual-weapon"]);
const FREE_CASTS = /^(?:species-[a-z-]+|feat-magic-initiate-[a-z]+|(?:druid-)?natural-recovery|(?:ranger-)?favored-enemy)\.(.+)$/;
const FOCUS = { "patient-defense": "freeDisengage", "patient-defense-focus": "focusDisengageDodge", "step-of-the-wind": "freeDash", "step-of-the-wind-focus": "focusDisengageDash" };
const LATER = /\.(again|move|moveOnto)(?=\/|$)/;
const rayOf = (hole) => { const m = /attack-sequence-part-(?:target|attack-roll):\w+:(\d+)$/.exec(hole.holeId); return m ? Number(m[1]) : undefined; };
const IN_PLAIN_VIEW = { distanceFeet: types.movementFeet(30), cover: "none", hasSightLine: true, illumination: "brightLight" };
const AREA = "area:oracle", PROXY = "force:oracle";

/** An optional use that no case names is declined, and the log says so (`VERBOSE=1`). `"tacticalMaster": "slow"` on a sheet answers for
Tactical Master, which the engine asks before the attack roll and Lean after the hit. */
function declined(hole, p, battle) {
  // Brutal Strike gives the Advantage up before the roll. The case names it behind the hit.
  if (hole.holeId.includes(":brutal-strike:") && battle.brutal) return { kind: hole.kind, holeId: hole.holeId, value: "use" };
  const own = hole.holeId.includes(":tactical-master:") && battle.sheets[rollerOf(p)].tacticalMaster;
  if (!own) battle.auto.push(`declined ${hole.label ?? hole.holeId.replace("battle:unit-feature:", "")}`);
  return { kind: hole.kind, holeId: hole.holeId, value: own || "decline" };
}

const inOrder = (hole) => ({ kind: hole.kind, holeId: hole.holeId, value: { occurrenceIds: hole.occurrences.map((o) => o.occurrenceId) } });

/** Answers to holes that ask the table and not the dice. */
const TABLE_FACTS = {
  /** A zone somewhere on the map. Who is in it is told by the case. */
  spellAreaChoice(hole, p) {
    const originAnchor = { kind: "tableSelectedPoint" }, answer = (value) => ({ kind: hole.kind, holeId: hole.holeId, value: { areaId: AREA, ...value } });
    if (DEBUG) console.error("area", JSON.stringify(hole));
    const { kind } = hole.area;
    // Whom the caster has left out is not said to be inside.
    if (kind === "selfOriginEmanation") return answer(p.word.startsWith("conjure-woodland-beings") ? { kind: "selfEmanationArea" }
      : { kind: "casterDesignatedSelfEmanationArea", unaffectedCreatureIds: [] });
    // The caster sees the place where it puts something.
    if (kind === "unoccupiedSpaceOriginEmanation") return answer({ kind: "unoccupiedSpaceOriginEmanationArea", casterSightFacts: IN_PLAIN_VIEW });
    // Dark over nobody: who cannot see whom has no word here.
    if (hole.holeId.includes(":magicalDarkness")) return answer({ kind: "magicalDarknessArea", originAnchor, spellCreatedLightOverlaps: [] });
    // The storm cloud of Call Lightning.
    if (hole.holeId.endsWith(":repeatableAreaSaveDamage")) return answer({ kind: "unanchoredPointOriginCylinderArea", casterSightFacts: IN_PLAIN_VIEW });
    return answer({ originAnchor, kind: { pointOriginCylinder: "anchoredPointOriginCylinderArea", pointOriginSphereDiameter: "pointOriginSphereDiameterArea" }[kind]
      ?? (/persistentAreaSave(Damage|Composite)$/.test(hole.holeId) ? "anchoredPointOriginSphereArea" : "persistentAreaTraitArea") });
  },
  targetChoice(hole, p, battle) {
    const ray = rayOf(hole);
    // Land's Aid: the one that is healed.
    if (battle.healed.length && p.word === "lands-aid") return { kind: "targetChoice", holeId: hole.holeId, value: br.combatantId(battle.healed[0]), spatialFacts: [] };
    if (ray === undefined ? p.targets.length !== 1 : !p.targets[ray])
      throw new Rejected("bad-target", ray === undefined ? "adapter: this takes one target" : `adapter: the case names no target for ray ${ray + 1}`);
    const actorId = rollerOf(p);
    if (battle.second) {
      const [firstTargetId, second] = [p.targets[0], battle.second].map((t) => br.combatantId(t));
      battle.second = undefined;
      if (DEBUG) console.error("second", JSON.stringify(hole));
      const { selection } = br.attackExecutionSelection?.(p.frontier.replaySubject) ?? {};
      return { kind: "targetChoice", holeId: hole.holeId, value: second, spatialFacts: [
        { ...sdk.attackTargetFill({ ...hole, attack: hole.attack ?? battle.lastAttack }, actorId, second, (hole.attack ?? battle.lastAttack).selection, []).spatialFacts[0] },
        hole.holeId.includes("cleave")
          ? { kind: "cleaveSecondTargetWithin5FeetOfFirstTarget", attackerId: actorId, firstTargetId, secondTargetId: second }
          : { kind: "hordeBreakerSecondTargetEligible", attackerId: actorId, sourceProcedureRef: hole.procedureRef, originalTargetId: firstTargetId, secondTargetId: second },
        ...battle.damageFacts(hole)] };
    }
    const targetId = br.combatantId(p.targets[ray ?? 0]);
    if (hole.attack) {
      battle.lastAttack = hole.attack;
      const { selection } = hole.attack, far = hole.attack.targetConstraint, feet = hole.attack.straightMovementRiderMinimumFeet;
      const charged = battle.charged && feet ? [{ kind: "attackerMovedStraightTowardTarget", attackerId: actorId, targetId, movedFeet: feet }] : [];
      // A ranged weapon attack is made from 30 feet, or as far as the weapon goes, with no enemy near.
      if (far?.kind !== "rangedRange") return sdk.attackTargetFill(hole, actorId, targetId, selection, [...battle.damageFacts(hole), ...charged]);
      const { procedureRef } = p.frontier.replaySubject;
      return sdk.attackTargetFill(hole, actorId, targetId, selection, [...battle.damageFacts(hole),
        { kind: "rangedAttackEnemyProximity", attackerId: actorId, enemies: [], procedureRef },
        ...(THROWN.has(battle.sheets[actorId].weapon) ? [{ kind: "thrownWeaponLanding", attackerId: actorId, procedureRef, positionId: "there" }] : [])],
        types.movementFeet(Math.min(30, far.normalFeet)));
    }
    const strike = { grapple: ["grappleTargetWithinReach", "grapplerId"], shove: ["shoveTargetWithinReach", "shoverId"] }[p.frontier.replaySubject.action];
    if (strike) return { kind: "targetChoice", holeId: hole.holeId, value: targetId, spatialFacts: [{ kind: strike[0], [strike[1]]: actorId, targetId }] };
    // What fights in the caster's place (Spiritual Weapon) stands beside the target.
    if (!hole.spellTargetSpatialFactRequest && battle.acts && p.frontier.replaySubject.tag.endsWith("Spell") && !hole.attack && PROXIES.has(spellWord(p.word).spell.replace(LATER, "")))
      return { kind: "targetChoice", holeId: hole.holeId, value: targetId, spatialFacts: [{ kind: "spatialMeleeSpellAttackProxyTargetWithinReach", casterId: actorId, targetId,
        sourceProcedureRef: hole.procedureRef, forcePositionId: PROXY, reachFeet: types.movementFeet(5) }] };
    return { kind: "targetChoice", holeId: hole.holeId, value: targetId, spatialFacts: [
      spellTarget(hole, p, targetId),
      ...willingSpellTarget(hole, p, targetId, battle),
      // Nobody hostile stands within 5 feet of the caster.
      ...(hole.spellTargetSpatialFactRequest?.requiresEnemyProximityQualification
        ? [{ kind: "rangedAttackEnemyProximity", attackerId: actorId, enemies: [],
          procedureRef: hole.spellTargetSpatialFactRequest.sourceProcedureRef }] : []),
      ...battle.damageFacts(hole),
      // "You both wear the rings", and nobody has walked off.
      ...(p.word.startsWith("warding-bond") ? [{ ...spellTarget(hole, p, targetId), kind: "linkedEffectPairedWornComponents" }, { kind: "linkedEffectCreaturesDistance",
        casterId: actorId, targetId, sourceProcedureRef: spellTarget(hole, p, targetId).sourceProcedureRef, distanceFeet: types.movementFeet(5) }] : []),
    ] };
  },
  /** The cloud drifts 10 feet away from its caster and rolls over nobody new. */
  persistentAreaSourceTurnTranslation: (hole) => ({ kind: hole.kind, holeId: hole.holeId, value: { affectedCombatantIdsInResolutionOrder: [] } }),
  spellTargetList(hole, p, battle) {
    // Sculpt Spells may protect nobody.
    if (hole.holeId.includes(":save-protected-creatures:")) return { kind: "spellTargetList", holeId: hole.holeId, value: { targetIds: [] }, spatialFacts: [] };
    const value = (p.targets.length ? p.targets : [rollerOf(p)]).map((t) => br.combatantId(t));
    return { kind: "spellTargetList", holeId: hole.holeId, value: { targetIds: value }, spatialFacts: [
      ...(hole.spellTargetSpatialFactRequest ? value.map((t) => spellTarget(hole, p, t)) : []),
      ...value.flatMap((t) => willingSpellTarget(hole, p, t, battle)),
      // All targets are in one area.
      ...(hole.sphereTargetsFactRequest ? [{ ...hole.sphereTargetsFactRequest, targetIds: value, areaId: "area" }] : []),
    ] };
  },
  /** Magic Missile: the case names a target for each dart, as for a ray. */
  spellTargetAllocation(hole, p) {
    if (p.targets.length !== hole.allocationCount) throw new Rejected("bad-target", `adapter: ${hole.allocationCount} darts`);
    const ids = [...new Set(p.targets)];
    return { kind: hole.kind, holeId: hole.holeId, value: { allocations: ids.map((id) => ({ targetId: br.combatantId(id), count: p.targets.filter((t) => t === id).length })) },
      spatialFacts: ids.map((id) => spellTarget(hole, p, br.combatantId(id))) };
  },
  /** What a creature of a stat block holds is for the table: nothing that the rules need. A character's own things fall where it stands. */
  /** Who swallows a potion: its holder, or somebody within 5 feet. */
  consumableRecipient: (hole, p) => ({ kind: hole.kind, holeId: hole.holeId, value: { swallowed: true, recipient: p.targets[0] === rollerOf(p) ? { kind: "drink" }
    : { kind: "administer", targetId: br.combatantId(p.targets[0]), distanceFeet: types.movementFeet(5) } } }),
  heldObjectFacts: (hole) => ({ kind: hole.kind, holeId: hole.holeId, value: { objectIds: [], ...(hole.countedThrownGear?.length && { droppedThrownGear: [] }) } }),
  compelledDropPosition: (hole) => ({ kind: hole.kind, holeId: hole.holeId, value: { positionId: "space:" + hole.actorId } }),
  attackDamageDisposition: (hole) => ({ kind: hole.kind, holeId: hole.holeId, value: { kind: "ordinaryDamage" } }),
  /** 5 feet of walking that leaves the reach of one creature. */
  movement(hole, p, battle) {
    const provoked = !p.facts || p.word !== "leave-reach" ? [] : [{
      reactorId: br.combatantId(p.targets[0]), distanceFeet: types.movementFeet(5), ...battle.weaponSelection(p.targets[0]),
    }];
    return { kind: hole.kind, holeId: hole.holeId, value: {
      speedKind: battle.speedKind, // Who is Prone crawls.
      path: br.ordinaryMovementPath(types.movementFeet(5)).map((x) => (battle.observe().creatures[rollerOf(p)].effects.includes("prone") ? { ...x, activity: "crawling" } : x)), provokedOpportunityAttacks: provoked,
      // Who is Frightened goes no nearer.
      ...(hole.frightenedSourceIds?.length && { frightenedSourceApproaches: hole.frightenedSourceIds.map((sourceId) => ({ sourceId, movesCloser: false })) }),
      ...(p.frontier.replaySubject.command === "executeCompelledFlee" && { compelledFlee: { kind: "compelledFleeFastestAvailableRouteAwayFromSource" } }),
    } };
  },
  /** Dispel Magic: on whom the spells lie that shall end. */
  ongoingSpellTargetChoice(hole, p) {
    const target = hole.choices.find((c) => c.kind === "combatant" && String(c.combatantId) === p.targets[0]);
    if (!target) throw new Rejected("bad-target", "adapter: not among the choices");
    return { kind: hole.kind, holeId: hole.holeId, value: target,
      spatialFacts: [{ kind: "ongoingSpellTargetWithinRange", casterId: hole.casterId, sourceProcedureRef: hole.procedureRef, rangeFeet: hole.rangeFeet, target }] };
  },
  /** Who has Temporary Hit Points already keeps the better ones, as Lean has it. */
  temporaryHitPointChoice(hole, p, battle) {
    const value = Number(hole.grantedTemporaryHitPoints) > Number(hole.existingTemporaryHitPoints) ? "replaceWithGranted" : "keepExisting";
    battle.auto.push(value);
    return { kind: hole.kind, holeId: hole.holeId, value };
  },
  /** Of several things that happen when a turn starts or ends the engine wants the order. They come as it lists them, and Lean has an order of its own: in a block the answers go
  to whatever is asked. */
  startTurnOccurrenceOrder: inOrder,
  endTurnOccurrenceOrder: inOrder,
  /** Heroic Warrior: "you can give yourself Heroic Inspiration" when the turn starts. It always does. */
  turnStartHeroicInspirationChoice: (hole) => ({ kind: hole.kind, holeId: hole.holeId, value: "giveHeroicInspiration" }),
  /** Potent Spellcasting from level 14 on may give Temporary Hit Points to somebody. The translation leaves it out. */
  cantripDamageTemporaryHitPointsRecipient(hole, p, battle) {
    battle.auto.push("nobody gets the Temporary Hit Points of the cantrip");
    return { kind: hole.kind, holeId: hole.holeId, value: { kind: "decline" } };
  },
  /** Preserve Life: `friend:share-9 hero:share-5`. */
  hitPointHealingDistribution: (hole, p, battle) => ({ kind: hole.kind, holeId: hole.holeId,
    value: { allocations: p.targets.map((t) => ({ targetId: br.combatantId(t), hitPoints: types.Hp(battle.shares[t] ?? 0) })) },
    spatialFacts: p.targets.map((t) => ({ ...hole.targetSpatialFactRequest, targetId: br.combatantId(t) })) }),
  /** Magic Weapon goes to the weapon in the hand of the target. */
  weaponAttackDamageEnhancementTargetItem(hole, p, battle) {
    const [holder] = p.targets, weapon = battle.session.state.combatants.get(holder)?.origin.selectedLoadout?.weapon;
    if (!weapon) throw new Rejected("bad-target", `adapter: ${holder} holds no weapon of a character`);
    return { kind: hole.kind, holeId: hole.holeId, value: { kind: "nonmagicalWeaponItem", holderCombatantId: br.combatantId(holder), itemId: weapon.itemId } };
  },
  /** Heroic Inspiration may roll one damage die again. Lean has it for saving throws only. */
  heroicInspirationDamageDieDecision: (hole) => ({ kind: hole.kind, holeId: hole.holeId, value: { kind: "keep" } }),
  conditionChoice: chosen,
  skillChoice: (hole, p) => { const fill = chosen(hole, p); return { ...fill, value: fill.value.replaceAll("-", "_") }; },
  // `weapon`: the normal type of the weapon.
  damageTypeChoice: (hole, p) => {
    const fill = chosen(hole, p);
    // Fire Shield is named after the shield, and the engine asks what the attacker takes.
    if (fill.value in { warm: 0, chill: 0 }) return { ...fill, value: { warm: "fire", chill: "cold" }[fill.value] };
    return fill.value === "weapon" ? { ...fill, value: hole.choices.find((c) => c !== "radiant") } : fill;
  },
  abilityChoice: chosen,
  /** One ability for each target. The case has one word for all of them, as Lean has. */
  targetAbilityChoices: (hole, p) => ({ kind: hole.kind, holeId: hole.holeId, value: { choices: p.targets.map((t) => ({ targetId: br.combatantId(t), ability: chosen(hole, p).value })) } }),
  /** The one-minute effects of Thaumaturgy that are there. */
  temporaryAbilityCheckRollModeActiveEffectCount: (hole, p, battle) => ({ kind: hole.kind, holeId: hole.holeId, value: {
    activeOneMinuteEffectCount: battle.session.state.combatants.get(rollerOf(p)).activeEffects.filter((e) => battle.effectName(e) === "thaumaturgy").length } }),
  /** Light falls on a small thing that nobody holds. */
  objectTargetChoice(hole, p) {
    if (!hole.holeId.endsWith(":objectLight")) throw new Unsupported(`hole ${JSON.stringify(hole)}`);
    const fact = { kind: p.word.startsWith("light") ? "spellObjectLightTarget" : "spellTouchedObjectTarget", casterId: rollerOf(p), objectId: "object:oracle", sourceProcedureRef: hole.sourceProcedureRef };
    return { kind: hole.kind, holeId: hole.holeId, value: "object:oracle", spatialFacts: [fact.kind === "spellObjectLightTarget" ? { ...fact, size: "small", wornOrCarried: { kind: "nobody" } } : fact] };
  },
  /** 30 feet away, or as far as the hole goes: a step, a floating weapon, a rise. */
  teleportDestination: (hole) => ({ kind: hole.kind, holeId: hole.holeId, value: { kind: "unoccupiedVisibleDestination", actorId: hole.actorId, sourceProcedureRef: hole.sourceProcedureRef,
    destinationId: "there", distanceFeet: types.movementFeet(30), magicSuppressionTransit: [] } }),
  spatialMeleeSpellAttackProxyPosition: (hole) => ({ kind: hole.kind, holeId: hole.holeId, value: hole.mode === "cast"
    ? { mode: "cast", positionId: PROXY, distanceFromCasterFeet: types.movementFeet(30) } : { mode: "reposition", positionId: PROXY, moveDistanceFeet: types.movementFeet(0) } }),
  controlledVerticalSuspensionInitialRise: (hole) => ({ kind: hole.kind, holeId: hole.holeId, value: { distanceFeet: hole.maxDistanceFeet } }),
  movableZoneRamMovement: (hole) => ({ kind: hole.kind, holeId: hole.holeId, value: { moveFeet: types.movementFeet(30) } }),
  movableZoneRepositionMovement: (hole) => ({ kind: hole.kind, holeId: hole.holeId, value: { moveFeet: types.movementFeet(30) } }),
  directionalPersistentAreaDirectionChoice: (hole) => ({ kind: hole.kind, holeId: hole.holeId, value: { directionId: "direction:other" } }),
  movableLightPlacement: (hole) => ({ kind: hole.kind, holeId: hole.holeId, value: { mode: hole.mode, form: hole.form, lights: (hole.activeLightIds.length ? hole.activeLightIds : [1, 2]).map((id, n) => ({
    positionId: `light:${n}`, distanceFromCasterFeet: types.movementFeet(30), nearestSiblingDistanceFeet: types.movementFeet(10),
    ...(hole.mode === "reposition" && { lightId: id, moveDistanceFeet: types.movementFeet(10) }) })) } }),
  compelledBehaviorOptionChoice: chosen,
  toolPossessionFacts: (hole) => ({ kind: hole.kind, holeId: hole.holeId, value: { toolIdsOnPerson: hole.toolIds } }),
  cunningStrikeOption(hole, p, battle) {
    const option = hole.options.find((o) => o.optionId === battle.cunning);
    return { kind: hole.kind, holeId: hole.holeId, value: option
      ? { kind: "use", option: { procedureRef: option.procedureRef, optionId: option.optionId } } : { kind: "decline" } };
  },
  /** "Until you or your allies damage it": allies are of one `team`, which the case has to say for everybody. */
  damageRelationshipDecisions: (hole, p, battle) => ({ kind: hole.kind, holeId: hole.holeId, answers: hole.questions.map((q) => {
    // Dark One's Blessing: "when you reduce an enemy to 0 Hit Points".
    if (q.kind === "enemyZeroHitPointTemporaryHitPoints") return { questionId: q.questionId, answer: battle.teams[q.beneficiaryId] !== battle.teams[q.targetId] };
    if (q.kind !== "targetDamagedByCasterOrAlly") throw new Unsupported(`hole ${JSON.stringify(q)}`);
    const [by, caster] = [hole.damageSourceId, q.effectSourceId].map((id) => battle.teams[id]);
    if (!by || !caster) throw new Unsupported("the case does not say who is in which team");
    return { questionId: q.questionId, answer: by === caster };
  }) }),
  /** The choices about a hit come before its damage, as in Lean. */
  simultaneousEffectOrder: (hole) => ({ kind: hole.kind, holeId: hole.holeId, value: { effects:
    [...hole.effects].sort((a, b) => (a.kind === "attackDamage") - (b.kind === "attackDamage")).map(({ label, ...ref }) => ref) } }),
  targetSpatialFacts(hole, p, battle) {
    // Land's Aid: who is in the Sphere, those that are hurt and the one that is healed.
    if (hole.sphereFactRequest) {
      const targetIds = [...new Set([...p.targets, ...battle.healed])].map((t) => br.combatantId(t));
      return { kind: hole.kind, holeId: hole.holeId, spatialFacts: [{ ...hole.sphereFactRequest, targetIds }] };
    }
    if (hole.sizeChangeSpaceRequest) return { kind: hole.kind, holeId: hole.holeId, spatialFacts: [{ ...hole.sizeChangeSpaceRequest, bigEnough: true }] };
    if (hole.holeId.endsWith(":attack-hit-spell-cast:reaction-facts")) return { kind: hole.kind, holeId: hole.holeId, spatialFacts: battle.castingFacts({ tag: "actionSpell", actorId: rollerOf(p) })[0].spatialFacts };
    if (!hole.meleeAttackerDistanceRequest) throw new Unsupported(`hole ${JSON.stringify(hole)}`);
    return { kind: hole.kind, holeId: hole.holeId, spatialFacts: [{ ...hole.meleeAttackerDistanceRequest, distanceFeet: types.movementFeet(5) }] };
  },
  unitFeatureDecision: declined,
  triggeredUseDecision: declined,
};

/** What some areas want to know besides who is in them. Nobody can be pushed: there is a wall. */
const AREA_FACTS = {
  visiblePointSphereArea: () => ({ kind: "visiblePointSphereArea", casterSightFacts: IN_PLAIN_VIEW }),
  persistentAreaSaveConditionArea: () => ({ kind: "persistentAreaSaveConditionArea", areaId: AREA }),
  directionalPersistentAreaArea: (outcomes) => ({ kind: "directionalPersistentAreaArea", areaId: AREA, directionId: "direction:oracle",
    creaturePushes: outcomes.filter((o) => !o.succeeded).map((o) => ({ targetId: o.targetId, disposition: {
      kind: "blocked", reason: "noLegalDestination", distanceFeet: types.movementFeet(15), provokesOpportunityAttacks: false } })) }),
  selfOriginCubePushArea: (outcomes) => ({ kind: "selfOriginCubePushArea",
    creaturePushes: outcomes.filter((o) => !o.succeeded).map((o) => ({ targetId: o.targetId, disposition: {
      kind: "blocked", reason: "noLegalDestination", distanceFeet: types.movementFeet(10), provokesOpportunityAttacks: false } })),
    unsecuredObjectPushes: [], audibleBoom: { sound: "thunderous boom", audibleRadiusFeet: types.movementFeet(300) } }),
  saveGatedAreaControlArea: (outcomes) => ({ kind: "saveGatedAreaControlArea", cubeSideFeet: 30,
    affectedCreatureWitnesses: outcomes.map((o) => ({ targetId: o.targetId, inCube: true, canSeePattern: true })) }),
};

const strikeOutcome = (battle, hole, { face, extra, d20TestRoll }) => {
  const { kind, by, stat } = battle.strikeTest(hole);
  const bonus = kind === "save" ? battle.saveBonus(by, stat) : battle.abilityModifier(by, stat);
  const succeeded = face + extra + bonus >= Number(hole.dc);
  // The engine wants to see the die of a save, and not that of the check of an escape.
  const roll = { succeeded, ...(kind === "save" && { d20TestRoll }) };
  const value = succeeded || hole.kind === "grappleOutcome" ? roll : { ...roll, failedEffect: { kind: "prone" } };
  const facts = hole.relationshipFactRequest && [{ kind: "savingThrowTargetIsEnemy", actorId: hole.relationshipFactRequest.actorId, targetId: hole.targetId, targetIsEnemy: true }];
  return battle.answer({ kind: hole.kind, holeId: hole.holeId, value, ...(facts && { relationshipFacts: facts }) });
};

const burst = (hole) => hole.holeId.endsWith(":attackBurstSaveDamage");
const surely = (ids, id) => (ids ?? []).some((t) => String(t) === String(id));

const SAVES = {
  grappleOutcome: strikeOutcome,
  shoveOutcome: strikeOutcome,
  savingThrowOutcome(battle, hole, { face, extra, d20TestRoll }) {
    const p = battle.pending, id = battle.saver(hole);
    // The engine wants no die for a save that cannot fail, or cannot succeed. Lean asks for one that decides nothing.
    const sure = surely(hole.targetAutomaticSuccesses, id), lost = surely(hole.targetAutomaticFailures?.map((f) => f.targetId), id);
    const succeeded = !lost && (sure || face + extra + battle.saveBonus(id, hole.ability) >= battle.saveDc(hole));
    p.rolled = { id, face, extra, d20TestRoll, bonus: battle.saveBonus(id, hole.ability), dc: battle.saveDc(hole), succeeded };
    // Some hits do more to who fails by 5 or more, and the engine wants to be told.
    const margin = hole.statBlockAttackHitSave?.failureByFiveOrMoreIsWorse && !succeeded && !lost
      && { failedByFiveOrMore: face + extra + p.rolled.bonus <= p.rolled.dc - 5 };
    const outcomes = [...(p.saves ?? []), { targetId: br.combatantId(id), succeeded, ...margin, ...(sure || lost ? { withoutRoll: true } : { d20TestRoll }) }];
    const inSphere = hole.holeId.endsWith(":saving-throws") && p.word === "lands-aid";
    const inArea = hole.outcomeTargeting === "area" || hole.areaInput?.kind === "areaMembership" || hole.areaInput?.kind === "visiblePointSphereArea";
    if (inArea || inSphere || hole.outcomeTargeting === "targetList") {
      if (outcomes.length < battle.saversOf(hole).length) { battle.pending = { ...p, saves: outcomes }; return; }
    }
    const fill = sdk.savingThrowOutcomeFill(hole, outcomes);
    if (hole.conditionEndTurnSave?.onlyWithoutLineOfSightToSource)
      return battle.answer({ ...fill, value: { ...fill.value, lineOfSightToSource: "outOfLineOfSight" } });
    // The save against a wind that blows already names the wind.
    if (hole.holeId.includes(":directional-persistent-area-line-save:"))
      return battle.answer({ ...fill, value: { area: { originAnchorId: battle.effects().find((e) => e.kind === "directionalPersistentArea").sourceCombatantId,
        affectedTargetIds: outcomes.map((o) => o.targetId), ...AREA_FACTS.directionalPersistentAreaArea(outcomes) }, outcomes } });
    // Everybody that a feature is used on is within its range.
    if (hole.targetSpatialFactRequest) {
      if (outcomes.length < p.targets.length) { battle.pending = { ...p, saves: outcomes }; return; }
      return battle.answer({ ...fill, spatialFacts: outcomes.map((o) => ({ ...hole.targetSpatialFactRequest, targetId: o.targetId })) });
    }
    if (!inArea) return battle.answer(fill);
    const affectedTargetIds = outcomes.map((o) => o.targetId);
    const area = hole.areaInput.kind === "pointOriginSphereSaveDamageArea"
      ? { kind: hole.areaInput.kind, originAnchor: { kind: "tableSelectedPoint" }, objectIgnitionFacts: [], affectedTargetIds }
      : { originAnchorId: burst(hole) ? br.combatantId(p.targets[0]) : rollerOf(p), affectedTargetIds, ...AREA_FACTS[hole.areaInput.kind]?.(outcomes) };
    return battle.answer({ ...fill, value: { area, outcomes } });
  },
  // The engine takes the face. It rolls extra dice, as from Bless, in a fill of their own.
  deathSavingThrow(battle, hole, { face, extra }) {
    if (extra !== 0) throw new Unsupported("extra dice on a Death Saving Throw");
    return battle.answer({ kind: hole.kind, holeId: hole.holeId, value: types.DieRollResult(face) });
  },
  /** The check of Dispel Magic against a spell of a higher level, with the ability that its caster casts with. */
  spellcastingAbilityCheck(battle, hole, { face, extra, d20TestRoll }) {
    return battle.answer({ kind: "abilityCheck", holeId: hole.holeId, value: { total: face + extra + battle.abilityModifier(rollerOf(battle.pending), battle.castingAbility()), d20TestRoll } });
  },
  concentrationSavingThrow(battle, hole, { face, extra, d20TestRoll }) {
    const succeeded = face + extra + battle.saveBonus(battle.saver(hole), "con") >= battle.saveDc(hole);
    return battle.answer({ kind: hole.kind, holeId: hole.holeId, value: { succeeded, d20TestRoll } });
  },
};

// ---------------------------------------------------------------- running a case

function apply(battle, text, index = null) {
  battle.onLine?.("begin", index, text);
  const second = battle.second;
  let result;
  try {
    result = applyInput(battle, text);
  } catch (error) {
    if (error instanceof Rejected) battle.second = second;
    throw error;
  }
  battle.onLine?.("end", index, text);
  return result;
}

function applyInput(battle, text) {
  let [said, ...args] = text.trim().split(/\s+/);
  // `mage:fireball` is the Lean side's word for the entry of a spell list.
  const own = said.replace(/^[a-z-]+:/, "");
  // Lean asks after the hit whether the damage of Sacred Weapon is Radiant. The engine has an attack for each type, so the block says it before.
  if (said === "sacred-weapon.radiant") return;
  if ((vocabulary.leanWords[own] ?? own) === "reckless-attack") { battle.reckless = true; return; }
  // Abjure Foes: "it can do only one of these things on its turn". Lean asks when the turn starts, the engine sees what the creature does first.
  if (/^(srd-paladin-)?abjure-foes\/(move|action|bonus-action)$/.test(said)) return;
  const word = vocabulary.leanWords[own] ?? own;
  if (!["d20", "dice", "decline"].includes(word)) {
    battle.way = Number(/:way-(\d)/.exec(text)?.[1] ?? 0);
    battle.speedKind = / by-(\w+)/.exec(text)?.[1] ?? "walk";
    // `ogre:charged-elephant`: as far as the attack asks for, straight toward the target.
    battle.charged = /:charged-/.test(text);
    battle.healed = [...text.matchAll(/@([\w-]+):healed-by-/g)].map((m) => m[1]);
    battle.shares = Object.fromEntries([...text.matchAll(/([\w-]+):share-(\d+)/g)].map((m) => [m[1], Number(m[2])]));
    battle.outOfSight = [...text.matchAll(/@([\w-]+):fear-out-of-sight/g)].map((m) => m[1]);
    // An answer in the middle of a command says nothing new about who is where.
    if (!battle.pending) battle.zoneFacts = [...text.matchAll(/@?([\w-]+):(in|into)-([\w-]+)/g)].map((m) => ({ target: m[1], how: m[2], zone: m[3] }));
    if (!battle.pending) battle.reportAuras();
    battle.zoneDone = false;
  }
  if (word === "end") return battle.command("end", []);
  if (word === "decline") {
    if (!answers(battle.ask(), [word, ...args].join(" ")))
      throw new Rejected("unexpected-input", `adapter: awaiting ${battle.ask().kind}, not ${text}`);
    return battle.decline();
  }
  // `dice 3 for=ogre`: the dart that hits the ogre. The engine has all darts at once, in the order of the targets of the case.
  if (word === "dice") return battle.dice(args.filter((a) => !a.startsWith("for=")).map(Number));
  if (word === "d20") {
    args = args.filter((a) => !a.startsWith("for="));
    const signed = args.filter((a) => /^[+-]/.test(a));
    return battle.d20(args.filter((a) => !/^[+-]/.test(a)).map(Number), signed.reduce((n, a) => n + Number(a), 0));
  }
  // `cunning-strike/trip`: the engine asks about the Sneak Attack first and then what else it does.
  battle.cunning = /^cunning-strike\/(\w+)$/.exec(word)?.[1];
  if (battle.cunning) return battle.react("sneak-attack");
  // Whom another attack goes to: `mastery-cleave @bear:near-mastery-cleave`.
  battle.second = /@([\w-]+):near-(?!marked)/.exec(text)?.[1] ?? battle.second;
  battle.condition = word.split("/")[1];
  if (REACTIONS.includes(word)) return battle.react(word);
  if (REACTIONS.includes(word.split("/")[0])) return battle.react(word.split("/")[0]);
  const earned = /^([a-z-]+)-after-charge$/.exec(word);
  if (earned) return battle.command(earned[1], [battle.aimed]);
  // Facts in the words of the Lean side (`goblin:far`, `@goblin:unseen`, `#1`) are not for the engine: the
  // adapter has table facts of its own, and a case may only say what agrees with them.
  return battle.command(word, args.filter((a) => !/^([@#]|by-)/.test(a)).map((a) => a.split(":")[0]));
}

const ANSWERS = {
  dice: (word) => word === "dice",
  recharge: (word) => word === "dice",
  save: (word) => word === "d20",
  check: (word) => word === "d20",
  "death-save": (word) => word === "d20",
  "attack-roll": (word) => word === "d20",
  reaction: (word) => word === "decline" || word.startsWith("cunning-strike/") || REACTIONS.includes(word.split("/")[0]),
};

/** The lines that `propose` has given for one question. */
function answerAll(battle, lines, offset = 0) {
  lines.forEach((line, i) => { battle.moreDice = i < lines.length - 1; apply(battle, line, offset + i); });
}

const whoseSave = (ask) => `for=${ask.by}.${ask.concentration ? "concentration" : ask.ability}`;

/** Whether a line answers what is asked. `decline shield` declines that one offer, and `d20 7 for=ogre.dex` is a saving throw of the ogre,
`for=ogre.concentration` the one for its Concentration. */
function answers(ask, line) {
  const [word, ...rest] = line.trim().split(/\s+/), whose = rest.find((x) => x.startsWith("for="));
  if (!ANSWERS[ask.kind]?.(word)) return false;
  if (whose) return ask.kind === "dice" || ask.kind === "save" && whose === whoseSave(ask);
  return word !== "decline" || !rest.length || ask.options.includes(rest[0]);
}

/** A case with commands only, `"complete": <seed>`, gets its answers here: each command becomes a block with the answers that the engine asked for. The same seed
gives the same dice. `node ts.mjs <engine> <case>` prints the whole case as `completed`, ready for both engines. */
function complete(testCase) {
  let state = testCase.complete >>> 0;
  const random = () => { state = (state + 0x6d2b79f5) >>> 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
  const battle = new Battle(testCase), inputs = [];
  for (const command of testCase.inputs) {
    const block = [command];
    Object.assign(battle, { auto: [], moreDice: false, brutal: false, radiant: false });
    try {
      apply(battle, command);
      for (let i = 0; i < 60; i++) {
        const lines = battle.propose((sides) => 1 + Math.floor(random() * sides));
        if (lines === null) break;
        block.push(...lines);
        answerAll(battle, lines);
      }
    } catch (e) { if (!(e instanceof Rejected)) throw e; }
    inputs.push(block.length === 1 ? command : block);
  }
  const { complete: seed, ...rest } = testCase;
  return { ...rest, inputs };
}

/** The first line of the log of a battle. */
const opening = (battle) => ({ input: null, result: "start", ...(Object.keys(battle.lacking).length && { lacking: battle.lacking }), state: battle.observe() });

/** One input of a case: a line, or a block of a command and its answers. Its line of the log. */
function play(battle, input, offset = 0) {
  battle.auto = [];
  battle.moreDice = false;
  battle.brutal = [input].flat().some((x) => x.startsWith("brutal-strike/"));
  battle.radiant = [input].flat().includes("sacred-weapon.radiant");
  const parts = [input].flat().map((text, index) => ({ text, index: offset + index })), line = { input: parts.map((part) => part.text).join(" & "), result: "accepted" };
  try {
    const first = parts.shift();
    apply(battle, first.text, first.index);
    // The answers of one block go to whatever is asked, in the engine's own order.
    while (parts.length) {
      const at = parts.findIndex((x) => answers(battle.ask(), x.text.replace(/^\?/, "")));
      const source = parts.splice(Math.max(at, 0), 1)[0], part = source.text.replace(/^\?/, (mark) => (at < 0 ? mark : ""));
      // `?decline shield`: for the engine that asks about it, and nothing to the other one.
      if (part.startsWith("?")) continue;
      if (at < 0 && /^decline |for=/.test(part)) throw new Rejected("unexpected-input", `adapter: awaiting ${battle.ask().kind}, not ${part}`);
      battle.moreDice = part.startsWith("dice") && parts.some((x) => x.text.startsWith("dice"));
      apply(battle, part, source.index);
    }
    if (Array.isArray(input)) battle.settleSure();
  } catch (e) {
    if (!(e instanceof Rejected)) throw e;
    Object.assign(line, { result: "rejected", reason: e.reason, raw: e.raw });
  }
  return { ...line, ...(battle.auto.length && { tableFacts: battle.auto }), state: battle.observe() };
}

function run(testCase, log) {
  const battle = new Battle(testCase);
  log.push(opening(battle));
  for (const input of testCase.inputs) {
    log.push(play(battle, input));
    if (process.env.ORACLE_OFFERS && !battle.pending) console.error("full", battle.acts().map((a) => JSON.stringify({ s: { ...a.subject, procedureRef: undefined }, p: a.presentation, l: a.label })).join("\n     "));
    if (DEBUG && !battle.pending) console.error("offers", battle.acts().map((a) => a.subject.command === "movableZoneSave" ? JSON.stringify(a.subject) : `${a.label} (${[a.subject.tag, a.subject.command ?? a.subject.action, a.presentation.kind, a.presentation.invocation?.tag].filter(Boolean)})`).join(" | "));
  }
}

for (const file of caseFiles) {
  const started = performance.now();
  const out = { case: path.basename(file, ".json"), log: [] };
  try {
    const testCase = JSON.parse(fs.readFileSync(file, "utf8"));
    if (testCase.complete === undefined) run(testCase, out.log);
    else out.completed = complete(testCase);
  } catch (e) {
    out.error = `${e instanceof Unsupported ? "unsupported" : "crash"}: ${e.message}`;
    if (DEBUG) console.error(e);
  }
  out.ms = Math.round(performance.now() - started);
  console.log(JSON.stringify(out));
}

export { Battle, REACTIONS, Rejected, Unsupported, answerAll, apply, modifier, opening, play, vocabulary };
