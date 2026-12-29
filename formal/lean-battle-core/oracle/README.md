# Oracle harness

Checks rule data in the Lean model against the production TypeScript engine, and primitive
functions against Quint. Production is the main repository in which this project lies as `formal/lean-battle-core/`, or the checkout that
`DND_REPO` names. It is only read. No commit is prescribed: a run prints the one it used and writes it to `oracle/.logs/commit`, and `bulk.py` puts it
in the first line of `bulk.tsv`.

Historical result at `9d9a6732a`: PASS, with 62 findings, F1 to F66 below (F49 and F57 to F59 are not used). This is not a current replay receipt. Where the content records leave something out is in `tools/port/gaps.json`. The [roadmap](../ROADMAP.md) tracks current replay work.

## Run

```sh
pnpm install --frozen-lockfile # once, at the root of the main repository
oracle/run.sh                  # everything
oracle/run.sh shield bane      # cases whose name starts so
oracle/run.sh quint:roll-mode  # one primitive
VERBOSE=1 oracle/run.sh shield # whole texts, and each engine's own words
```

A word that Lean does not know, in a case that the engine can run, is a DIFF: a rule was lost.
One line per case: `ok`, `DIFF` or `SKIP` with the reason. The exit status is 1 for a
disagreement or a SKIP that is not on record, because a case that was not played compares nothing. `known` in a case puts either on record, with its exact text. A case in which both sides refuse a command because an answer is awaited is a DIFF too, "the case is stuck": what comes after that
compares nothing. That check found 10 cases here and 11 of `bulk.py` that had been `ok` for no reason. A case that ends at a question is a DIFF as well, "the case ends at a question":
what the answer does was never compared. That found 11 more here. Normalized logs of both sides are in `oracle/.logs/<case>.ts.log`
and `<case>.lean.log`; `diff` them to see more than the first disagreement.

`oracle/.logs/manifest.json` lists the requested input files. The comparator writes one row per requested file to `oracle/.logs/ledger.ndjson`, with the checkout revision and one of `actual-agreement`, `known-divergence`, `new-divergence`, `skip` or `infrastructure-failure`. When `ORACLE_ENGINE` supplies another bundle, retain its own revision and hash alongside that checkout revision. A stale `known` text still fails the historical expectation check, but the ledger preserves actual agreement separately. Unsupported operations are skips; crashes, missing outputs, malformed states and incomplete replay evidence are infrastructure failures. Missing or mismatched input labels cannot establish agreement. A resource omitted by only one engine remains a visible difference.

These counts describe saved case replays. Agreement covers the compared observations through the supplied inputs; it does not establish a completed battle or correct interpretation of every SRD rule. A setup failure provides no battle evidence. Run `node oracle/compare.test.mjs` to check missing-tail, missing-case, command-identity and malformed-output controls without running battles. See [#1754](https://github.com/dearlordylord/5e-quint/issues/1754).

`run.sh` first writes what git ignores (`tools/port/port.py --generate`, 1 minute if something has changed) and bundles the engine of the checkout
(`setup-ts.sh`, 1 second). `ORACLE_ENGINE` names a bundle that is there already, for a checkout without packages.

## Check a newly ported rule

1. Add the effect ids of the rule to `leanEffects` in `vocabulary.json` with the name the TypeScript
   side reports: the spell or feature id with dashes, plus conditions. `[]` is for a marker that is no
   rule text. An id that is missing shows up as `lean-effect-N` and gives a DIFF.
2. If no creature in `sheets.json` has the rule, add it to a sheet. The first line of every log compares
   Hit Points, AC, slots and uses, so a wrong sheet fails at once.
3. Write at least one case where the rule works, one where an input must be rejected, and one per number
   or duration in the rule text. A reject case alone proves little: a word that the TypeScript adapter
   cannot map is also "never offered".
4. Run `oracle/run.sh <prefix>`. Read `VERBOSE=1` for every DIFF and look the rule up in
   `.references/srd-5.2.1/`. Either engine can be wrong.
5. If the disagreement stays, give it a finding number here and put it into the case as
   `"known": {"finding": "F17", "says": "<text of the DIFF line from 'at input'>"}`. Another text, or
   agreement, is reported as new.

## Case format

```json
{
  "about": "+5 AC turns a hit into a miss.",
  "roster": [
    {"id": "goblin", "sheet": "goblin", "init": 25},
    {"id": "wizard", "sheet": "wizard5", "init": 18, "hp": 9, "tempHp": 0, "team": "party"}
  ],
  "inputs": ["attack wizard", "d20 12", "shield", "end"]
}
```

* `hp`, `tempHp` and `team` are optional. Lean needs a living creature in both teams. The TypeScript
  engine has no teams.
* Inputs: a rule's word with its targets, `d20 12`, `d20 12 7` for two dice, `d20 12 +3` with the extra
  dice, `dice 3 4` with every face, `decline`, `end`.
* A spell with several rays or darts has a target for each: `eldritch-blast a b a b`. `.again`, `.move` and `.moveOnto` behind a spell are what
  it lets its caster do on a later turn.
* `"complete": 7` in a case that has commands only: `node oracle/adapters/ts.mjs <engine> <case>` prints it as `completed`, with an answer to every question, rolled from that seed. See `METRICS.md`, "For the author of the fuzzer".
* A list instead of a string is a block: `["fireball a b", "dice ...", "d20 5", "d20 18"]`. Each side
  takes the answers in the order in which it asks. Use it when the engines ask in another order. What is
  asked inside a block is not compared.

* An answer in a block can say what it is for: `d20 7 for=ogre.dex` (the saving throw of the ogre), `d20 7 for=ogre.concentration`, `dice 3 for=ogre` (the dart at the ogre),
  `decline shield` (that one offer). With a `?` in front, `?decline counterspell`, it is for the engine that asks, and the other one passes it by. `oracle/fuzz` writes its cases so.

`adapters/ts.mjs` and `OracleRun.lean` turn a case into a raw log. `compare.mjs` turns both raw logs into
the same lines and reports the first disagreement.

## Rules that the translator writes

`tools/port` generates `Dnd/Content/`, and with it `sheets.generated.json` (a sheet `srd-<monster>` for each stat block, and
`caster-<class>` at level 17 with every translated spell of its list), `vocabulary.generated.json`, `status.generated.json` (how each record stands) and
`unasked.generated.json` (answers that only Lean asks for). Git ignores all of them.

* A sheet with `"content": …` uses only generated rules. A roster entry can change its sheet for one case:
  `{"id": "w", "sheet": "caster-wizard", "init": 25, "with": {"spells": ["fireball"], "cantrips": []}}`. Name only the
  spells that the case casts, because the engine refuses a character with one that it cannot run.
* `fireball/5` is cast with a level 5 slot, `lesser-restoration/poisoned` with that choice. `claw` and `claw-again` are attacks of a stat block.
* Fields of a sheet in `with` for the choices of a character: `"subclass": "ranger_hunter"`, `"species": "halfling"`,
  `"mastery": true` (of its weapons), `"offHandWeapon": "dagger"` (attack `#1`), `"huntersPrey"` and `"defense"` with the engine's
  own words, `"ammunition": "bolt"`, `"grip": "two_handed"`, `"answers": ["indomitable"]` for a use after a roll that the engine would
  offer in every case. `"features"` names the same for Lean.
* Who is in an area is said with the input: `end @ogre:in-srd-stinking-cloud.int`, `@rogue:in-srd-paladin-aura-of-protection`. The
  adapter gives it to the engine with its commands for areas and auras. `areaSaves` in `vocabulary.json` names the lifecycles that have the second command. Whom Cleave goes on to: `@bear:near-mastery-cleave`.
* `ORACLE_CONTENT=1 oracle/run.sh` runs all cases with the generated rules wherever there is one.
* `tools/port/bulk.py` makes a case for each attack, Multiattack, breath, spell, weapon and armor from the content records and
  runs them. `bulk.tsv` has the results: a difference has its finding in front, or `[news]`, and a skipped case one of the codes under
  "Why a bulk case is skipped". A run that ends with something not explained says so.
* `"with": {"choice": "acid"}` is what a stat block leaves open: the damage type of a Half-Dragon (also sent to the engine), a Size, a skill of the Commoner. In Lean it is
  `srd-half-dragon/acid`.
* `"items": ["ring-of-protection", "potion-of-resistance/fire", "armor-plus-1", "equipment-shield"]` puts magic items on a character. The adapter finds the record in the engine's catalog: a
  template changes the armor, weapon or shield of the sheet, anything else is worn, or held in the left hand if the record says so or if it is drunk. Who has an item that
  wants attunement is attuned to it. `potion-of-healing wizard` drinks or gives it, `wand-of-fireballs.fireball/4 a b` casts from it, `"uses": {"wand-of-fireballs": 7}` compares its charges.
* Words of `automatic` in `vocabulary.json` are input for Lean only: the engine does the same by itself. The other way round the adapter submits
  `executeCompelledGrovel` and rolls the direction of a confused creature, and logs that it did. The adapter gives the relations of the
  teams to everything that asks who is willing or an ally.
* `gore ogre:charged-elephant` says that the attacker moved straight toward the target, as far as the attack asks for. `"tacticalMaster": "slow"` on a sheet is
  the answer to Tactical Master, which the engine wants before the attack roll. Lean asks after the hit, and says `fighter-tactical-master/sap-slow`.
* `"lair": true` on a roster entry: the creature is in its lair (F62). `"inspired": true` on a sheet: Heroic Inspiration. `"picked": ["fighter_fighting_style:feat_archery", "cleric_blessed_strikes/divine_strike"]`:
  a feat that a feature lets somebody take, or the option of a feature. `"lineage": "drow/int"`, `"magicInitiate": {"list", "ability", "cantrips", "spell"}`, `"land": {"land": "arid"}`, `"resilience": "fire"` are the engine's facts about a
  species, a feat, a Druid's land and Fiendish Resilience. `"moreSaves": ["wis"]` is a proficiency that a feature gives: Lean has it by the feature.
* `"without": ["uncanny-dodge"]`: what the class has in the engine and the case leaves aside. The adapter declines it and says so in the raw log. In `bulk.py`, `leaves` does the same for a question of Lean.
* `hero:share-9` is a part of a pool (Preserve Life). `lands-aid ogre @hero:healed-by-…`, `bite-after-charge` (Allosaurus), `sacred-weapon.radiant`, `light-attack.modifier`, `abjure-foes/move` are words of Lean. The adapter knows what
  they mean for the engine, which asks for some of them at another time. Put them into a block with the command that they belong to.
* `target:far` in front of a ranged attack. The adapter puts such a target at 30 feet.

## What is hidden, and by which rule

| Rule | What the comparison does | Why |
|---|---|---|
| N1 | Hit Points, effects and economy are compared only when a command is finished. The verdict, the turn and what is asked next are always compared | The engine commits a command as a whole, Lean step by step |
| N2 | Reasons for a rejection are six classes: unexpected input, bad target, bad dice, bad roll shape, not available, battle finished | The engine says `staleSubject` or `invalidFill` for almost everything |
| N3 | Unconscious, Incapacitated and Prone are dropped while a creature is at 0 Hit Points | `life` says it |
| N4 | Only resources that the sheet lists under `uses` are compared, and spell slots | Lean has no Channel Divinity |
| N5 | The comparison stops where Lean declares the battle finished. In the step that ends it the verdict, who is down, Hit Points, Hit Point maximum, Armor Class, slots and uses are compared, and not Temporary Hit Points, the Reaction, effects, the economy, the turn or what is asked. If Lean ends the battle while the case still has answers for the same command, the engine takes those first, and then who is down and the Hit Points of everybody are compared | The engine has no end of battle: it finishes the area and begins the next turn. Until its command is finished it shows the numbers of before (N1) |
| N6 | Dodge is not reported while the dodger is Incapacitated | The engine keeps the flag and ignores it |
| N7 | `leanEffects: []` for id 1 | The shared Prone effect. Its condition is compared |
| N8 | While a Death Saving Throw, a recharge roll or the die of a confused creature is asked for, only whose it is, not the turn and the round | The engine asks before it commits the end of the last turn |
| N9 | The adapter ends the turn of a creature that is at 0 Hit Points | Lean passes it by itself, the engine waits |
| N10 | The Hit Point maximum of a dead creature is not compared | A maximum of 0 kills. Lean keeps the number on the sheet above 0 |
| N11 | The Invisible condition is dropped for whoever has Faerie Fire, Starry Wisp or Shining Smite on it | "Can't benefit from the Invisible condition". The engine keeps the condition and ignores it. Lean suppresses it |
| N12 | Action, Bonus Action and movement that an effect bars are not compared as numbers | The engine sets some of them to 0 and forbids others. Lean bars them. An attempt to use one is compared. The Speed of 0 that a condition brings is compared |
| N13 | The movement of a creature that hangs on somebody (Stirge, Cloaker, Darkmantle) is not compared as a number | The engine shows 0 (ASSUMPTIONS A154, F50), Lean leaves the number to the caller. `ask-attached-move` compares the attempt |
| N14 | Of a dead creature its effects, its Reaction and its Armor Class are not compared. That it is dead, its Hit Points, Temporary Hit Points, slots and uses are | Each engine leaves something else on it |

The TypeScript adapter also decides these things itself:

* Whether a save succeeds, and the total of an attack. The engine takes both from its caller. The adapter
  computes them from the sheet, the dice and the engine's own DC and attack bonus. So a wrong save
  modifier or a wrong use of a save bonus in Lean is compared with the adapter, not with the engine.
* The number of dice, the second d20 and the range of extra dice, from what the engine asks.
* A save that cannot fail or cannot succeed (`targetAutomaticSuccesses`, `targetAutomaticFailures`). The engine wants no die for it. Lean asks for one that
  changes nothing. The case gives it, and the adapter drops it.
* Optional uses that no case names are declined, and the raw log says so: `declined …` in `tableFacts`. Sculpt Spells protects nobody.
* An attack of a stat block is made with rolled damage. One without dice is made with the printed damage.
* A condition that a stat block's attack brings is reported as the condition. It has no spell or feature to be named after.
* The fixed numbers in a save that the engine names (`wornItem`, `exhaustion`) are added from its hole. A wrong bonus of a Ring of Protection in Lean is compared with the engine's.
* Dice that Lean rolls one after the other inside a block are kept until the engine has all it wants, and sorted by target for Magic Missile. Outside a block a short roll is refused as before.
* What the engine refuses of a stat block (an action, an immunity that comes from a spell, a Speed of another form) is taken off, so nothing about it is compared. The `start` line of
  the raw log lists it as `lacking`, with the engine's own reason.
* Whether a save has failed by 5 or more, from the roll and the DC (F53). Which Temporary Hit Points stay: the higher ones. That both wear the rings of Warding Bond and stand 5 feet apart. The d20 for the last charge of a wand: 20, or `"lastCharge": 1`
  of the sheet. It changes nothing in a battle, and Lean does not roll it (`ignore.json`).
* A second roll that no case names (Countercharm, Indomitable, Heroic Inspiration, Luck) is declined, and the raw log says so.
* The same dice for each creature that an area appears on, 1 for the hours of a potion, the way of a fleeing creature: always along the raw log as `tableFacts`.
* "Unexpected input", and which of `attack` and `attack-again`, or `rage` and `extend-rage`, is meant. The
  engine has one subject for each pair.
* Table facts: melee targets are 5 feet away, targets of ranged spell attacks 30 feet with no enemy near
  the caster, everybody sees everybody. Damage is ordinary, not a knock-out. Tactical Shift and similar
  optional uses are declined.

## What the log cannot see

* Rules that never show in Hit Points, effects, economy, the turn or the next question: a wrong duration
  that no case waits out, a damage type that nobody on the roster resists.
* The order of steps inside one command (N1).
* The reason for a rejection beyond its class (N2).
* Cover, long range, sight and position. The adapter always states the same facts.
* Facts in the words of the Lean side (`goblin:far`). The TypeScript side drops them and keeps to its own.
* Extra dice on a Death Saving Throw, as from Bless: SKIP.
* Rules that need two classes on one sheet, such as Action Surge not allowing the Magic action. The engine
  does restrict it (`exclude: ["magic"]`), Lean cannot say it, and no sheet here can show it.
* An Attack action taken while an attack is owed (`extra-attack-interleaved`, SKIP).

## Findings

Classes: **Lean** model wrong, **TS** engine wrong, **translator** or **adapter** of this repository wrong, **unsupported** by the engine and known to be,
**modelling** difference on purpose. No disagreement with Quint. Nothing was changed in the production engine. The last column is about
production at 9d9a6732a. `#N` is an issue of dearlordylord/5e-quint.

| Id | Class | Disagreement | Evidence | What should change | At 9d9a6732a |
|---|---|---|---|---|---|
| F1 | Lean | Guiding Bolt cannot be countered. Bless, Bane and Healing Word have the same gap | `counterspell-guiding-bolt`. `spell := true` is missing in those four files, so `.casts` does not fire | **Closed**: `ActionSpec.magic` has no default | Closed |
| F2 | Lean | Healing Word after Bless in one turn is accepted | `bless-then-slot`. SRD "One Spell with a Spell Slot per Turn". Only Healing Word sets and checks the marker | **Closed**: the slot in a price takes a mark by itself | Closed |
| F3 | Lean | A countered caster loses the slot | `counterspell-slot`. SRD "Counterspell": "the slot isn't expended". Stated as a simplification in `Counterspell.lean` | **Closed**: the slot is spent when the spell takes effect | Closed |
| F4 | Lean | Only enemies can counter | `counterspell-ally`. SRD: "when you see a creature ... casting" | **Closed**: `role := .other` | Closed |
| F5 | Lean | No automatic Critical Hit on a Paralyzed creature within 5 feet | `hold-person-critical`: 2d6 against 1d6. Stated in `HoldPerson.lean` | **Closed**: conditions as data: hits from within 5 feet are critical | Closed |
| F6 | Lean | Hold Person works on a goblin, which is no Humanoid | `hold-person-reject`. Stated in `HoldPerson.lean` | **Closed**: creature types and `targetRequires` | Closed |
| F7 | Lean | A goblin adds no 1d4 when its attack has Advantage | `goblin-advantage`. SRD "Goblin Warrior", Scimitar | **Closed**: a rider with `needs := .advantage` | Closed |
| F8 | modelling | A dying character takes a turn with a death save in TS, Lean skips it | `dying-turn`, `attack-dying`. `Core.lean`: death saves are out of scope | **Closed**: the adapters understand Death Saving Throws | Closed |
| F9 | Lean | A creature healed from 0 Hit Points is not Prone | `healing-word-dying`. Falling Unconscious causes Prone, and it stays | **Closed**: who drops to 0 falls Prone | Closed |
| F10 | TS | Hold Person opens no Counterspell window | `counterspell-hold-person`. `resolveSaveGateConditionSpellAct` in `battle-reducer/spells-resolve-save-gates.ts` never calls `maybeOpenSpellCastInterruptWindow`; the save-for-damage function in the same file does | Report to production | Still differs. Filed as #1240, wider than here: 22 spells |
| F11 | TS | Bless and Bane never end after 1 minute | `bless-duration`, `bane-duration`. `rollModifierActiveEffectExpiration` in `spell-procedure-profiles/roll-modifier.ts` drops `upTo` for Concentration. Hold Person carries `durationTicks: 10` and agrees with Lean. | Report to production | Still differs. Filed as #1241, wider than here: also Faerie Fire, Shield of Faith and others |
| F12 | TS | Asks a Concentration save from a creature that just fell to 0 Hit Points | `concentration-falls`. The answer does not matter, Concentration ends | Superfluous question. Low value | Still differs. Known upstream: #507, item 7 |
| F13 | modelling | TS accepts an attack on a dead goblin, Lean refuses | `attack-reject`. TS treats the dead as objects (`ASSUMPTIONS.md`), and it spends the action | None needed | Still differs, on purpose |
| F14 | Lean | Healing Word on a dead goblin is accepted, takes the slot and does nothing | `healing-word-reject`. The spell needs a creature, and the dead cannot regain Hit Points | An action accepts a target that cannot be affected, spends its price and does nothing to it | Still differs. Not a bug of the engine: SRD "Invalid Targets" says that nothing happens to the target and the slot is spent. **Lean is wrong** |
| F15 | modelling | Dodge comes back in TS when paralysis ends before the dodger's next turn, in Lean it is gone | `dodge-after-incapacitated`. SRD: "You lose these benefits if you have the Incapacitated condition". The text allows both readings | Decide once, then align | Still differs. Undecided, not filed |
| F16 | Lean | Hunter's Mark deals the weapon's damage type, not Force | `hunters-mark-force`: a Rage halves it. Stated in `HuntersMark.lean` | **Closed**: a rider with a damage type of its own | Closed |
| F17 | TS | A Grapple or Shove uses up the whole Attack action, also with Extra Attack | `grapple-extra-attack`. SRD "Unarmed Strike" is one attack of the Attack action. After it the engine offers no second attack, after a weapon attack it does | Report to production | **Fixed in production** (#1242, closed). The case agrees to the end and has no `known` mark |
| F18 | TS (Moonbeam), adapter (Cloudkill) | Moonbeam does nothing to the creatures in it when it appears or is moved onto them | `moonbeam-cast`. `isPersistentAreaSubjectAllowedOutsideCurrentActorTurn` in `battle-reducer/persistent-spatial-spell-procedures.ts` lets the save of a stationary area through in the caster's turn, not `movableZoneSave`: `wrongActor` | Report to production | Moonbeam still differs, known upstream: #1186. Cloudkill agrees: the adapter had sent the wrong trigger, already at the old pin |
| F19 | Lean | Standing up costs 15 feet, whatever the Speed | `port-stand-up`. `Basic.standUp` has a fixed price. SRD: half of the Speed | **Closed**: `Cost.halfSpeed` | Closed |
| F20 | TS | What a hit does besides damage is lost in an Opportunity Attack | `port-rider-opportunity-attack`: the Tree Club of a hill giant knocks Prone on every hit. In Lean it was lost too, also when somebody said `attack #1` in place of `claw` | Lean: **Closed** in wave 9, `Basic.onHit` answers every hit with that attack. TS: report to production | Fixed upstream (PR #1126), Lean closed in wave 9. What is left of the case is F39 |
| F21 | modelling | A spell that brings only a condition that the target is immune to: in Lean its effect lies on the target, suppressed, and the caster concentrates. In TS nothing happens | `port-immune-condition`: Hold Monster on an Animated Armor. SRD: "If you have Immunity to a damage type or a condition, it doesn't affect you in any way" (rules-glossary.md:909). Nothing says that the spell ends | Decide once | Still differs. Undecided, not filed |
| F22 | TS, modelling | Everybody makes the save against Bane or Entangle: TS keeps the caster concentrating, Lean has no effect left to concentrate on. With Hold Monster TS does not keep it either | `port-nobody-fails`, `port-nobody-fails-hold`. The caster may end its Concentration at any time, so the Lean battle is a possible one. Entangle's plants would stay | TS: one answer for both. Lean: Concentration without an effect on somebody | Still differs. Filed as #1244, as a decision: the engine is not consistent with itself |
| F23 | modelling | A healing spell for several creatures: one roll for all in TS, one for each in Lean | `port-mass-cure-wounds`. The SRD has "roll the damage once for all the targets" and nothing about healing | Decide once. A shared healing roll is no word of the vocabulary | Still differs. Undecided, not filed |
| F24 | Lean | A Sacred Flame target gained the bonus of cover | SRD: "The target gains no benefit from Half Cover or Three-Quarters Cover for this save". The adapter states no cover, so `scenarios/stat-block-hits` shows it | **Closed** in wave 9: `Op.saveRoll … (cover := false)` | Closed |
| F25 | adapter, unsupported | Some things are not offered at all | Attacks of a stat block that do a fixed number of damage (20 stat blocks), Heal, Lay on Hands (the character sheet runtime has it, the battle has not), and turning slots into Sorcery Points and back. Lean has them, with proofs and scenarios only | Report to production | Attacks with fixed damage: compared. Heal: not in the catalog, on purpose. Still not offered in a battle, each filed by production: Lay on Hands #1257, Font of Magic and Font of Inspiration #1264, Tireless #1262, the slot that Wild Resurgence creates #1263 |
| F26 | unsupported | A trait that the record has only as text does nothing in TS | `oracle/bulk.tsv`: `assassin--saves` (Evasion), `oni--saves` (Regeneration), `hobgoblin-captain--*` (Aura of Authority). Lean reads the text (`text_traits.py`), and the SRD agrees with Lean | The records need mechanics for these traits | Sunlight and Light Sensitivity, Evasion, Aura of Authority, Blood Frenzy, Greater Magic Resistance: fixed upstream, the records have data now. Absorption, Freeze, Regeneration and Corrosive Form still differ: not a bug, ADR 0003 allows text that nobody runs (direction in #695) |
| F27 | TS | Sacred Weapon uses up the whole Attack action, and no attack is left | `port-sacred-weapon`. SRD: "When you take the Attack action, you can expend one use of your Channel Divinity to imbue one Melee weapon". The attacks of that action remain. As F17 | Report to production | **Fixed in production** (#1243, closed). The case runs to the end and agrees, without a `known` mark. That it stopped at the questions after a hit was the case and the adapter: the character had no Divine Smite in Lean, and the engine asks about that spell once for each slot. `ask-sacred-weapon-radiant` has the Radiant damage |
| F28 | modelling | Nobody is asked about a changed outcome again | An answer that turns a miss into a hit (Bardic Inspiration) is not followed by Shield or Deflect Attacks against that hit. Lean only, no case | An answer that fires the trigger of the new outcome | Lean only, no case |
| F29 | modelling | The Speed is not halved inside Spirit Guardians | `port-spirit-guardians-enter`. SRD: "Any other creature's Speed is halved in the Emanation" | None needed | Still differs in how it is counted. Not a bug: ASSUMPTIONS A100, each foot costs 2 for a member that the table reports. The adapter reports the members now. Lean halves the Speed and then takes off what was moved. Both allow the same distance if nothing was moved before |
| F30 | TS | Fey Ancestry gives no Advantage against Hypnotic Pattern | `port-stake-charmed`. A failed save brings the Charmed condition. The same rule with the Poisoned condition agrees (`port-stake-poisoned`) | Report to production | Still differs. Filed as #1284, with Dwarven Resilience against Contagion |
| F31 | TS | Enlarge/Reduce does not change the damage of an attack of a stat block | `port-reduce-monster`. "The target's attacks with its enlarged weapons or Unarmed Strikes deal an extra 1d4 damage": the engine changes the attacks of characters only. Whether a printed attack is one with a weapon is a reading | Decide once, then report | Still differs. Filed as #1286, as a decision |
| F32 | modelling | Invisibility on several creatures: when one of them attacks, TS ends the spell for all, Lean for that one | `port-invisibility-attack`. SRD: "The spell ends early immediately after the target makes an attack roll, deals damage, or casts a spell". A higher slot has more targets, and the text does not say whether it ends for the others | Decide once | Still differs, deliberately: the unit matrix of production says "source-wide spell cleanup" |
| F33 | modelling | Command, "Grovel": TS ends the turn of the creature, in Lean the caller ends it. The creature can do nothing in between | `port-command-grovel` | None needed | Still differs, on purpose |
| F34 | modelling | A confused Fighter that has made its one attack still shows an attack of Extra Attack in the engine, and it is refused | `port-confusion-lash`. Everything after it agrees | None needed | Still differs, on purpose |
| F35 | TS | Confusion that a stat block casts never asks for the d10, so the creature acts as it likes | `port-confusion-monster`, `glabrezu--casts-confusion`. With the same spell cast by a character the engine asks. `spellProcedureBoundToOccurrenceSource` in `battle-reducer/spell-active-effect-binding.ts` returns `undefined` unless the source is a character, so `boundRolledTurnBehaviorEffect` drops the effect. All the other `bound…Effect` of `spell-modifier-binding.ts` go through the same function. I have not tried them | Report to production | Still differs. Filed as #1283, wider than here: also Darkness, Fog Cloud, Insect Plague, Faerie Fire. The Drider's Web is #1185 |
| F36 | TS | A failed check to escape a grapple offers no Tactical Mind and no Bardic Inspiration | `escape-tactical-mind`. SRD "Tactical Mind": "When you fail an ability check" | Report to production | Differs. Filed as #1285 |
| F37 | translator | A longsword whose Sap was replaced with Slow by Tactical Master did both. Topple had the same fault | `port-tactical-master`, which the adapter could not play before. Sap and Topple fired at the hit, together with the offer to replace them | They fire after the damage, as Slow and Vex | **Closed** |
| F38 | Lean | A body part that holds a creature can still be used against another one | `port-hit-grapples-one`. SRD "Grappling": "it can grapple only one creature at a time with that part, and the grappler can't use that part to target another creature unless it ends the grapple". The caller can say `out-of-range`, and the 19 stat blocks list it as left out | An attack that is refused while its grapples are used up | **Closed** in wave 12: `Weapon.grips`. While all parts of the body hold somebody the attack can be aimed at those only. `release` and `torn-away` end a grapple, and it ends with the grappler's Incapacitated condition |
| F39 | modelling | A creature that an Opportunity Attack knocks Prone: in TS its move is not made and costs nothing, in Lean the 5 feet are paid | `port-rider-opportunity-attack`. ASSUMPTIONS A160 of production. The SRD does not say what becomes of the declared move | None needed | Differs, on purpose |
| F14 (again) | Lean | Lean refused Healing Word on a dead creature, the engine accepts it and takes the slot | `healing-word-reject`. SRD spells.md, "Targets": "_Invalid Targets._ If you cast a spell on someone or something that can't be affected by it, nothing happens to that target, but if you used a spell slot to cast the spell, the slot is still expended." The engine was right | **Closed**: `State.invalid`. A spell at such a target is cast and runs for nobody. Range, Total Cover ("a caster must have a clear path to it") and the charmer of a Charmed caster still refuse it | Closed in Lean. What is left of the case is F41 |
| F40 | TS, needs a decision | A spell at a creature of the wrong type is refused | `hold-person-reject` (a goblin, which is a Fey), `port-animal-friendship` (an ogre). By the rule above the slot is gone and nothing happens. The adapter sends the target as an ordinary `targetChoice`, and the engine itself answers `invalidFill`. `ASSUMPTIONS.md` and `hold_person.dhall` do not say that this is on purpose. It may be: an interface that offers valid targets only | Decide in production | Differs, replayed at 69c1012c7. A decision for production, filed as #1329 |
| F41 | modelling | Healing at a dead creature: TS asks for the dice, Lean does not | `healing-word-reject`. "Nothing happens to that target", so the roll has no use | None needed | Differs, replayed at 69c1012c7 |
| | Lean, closed | Hand-written Shield, Counterspell, Hellish Rebuke and Divine Smite did not end Invisibility | `answers_cast_too` in `Combos.lean` is about every rule now, not only the generated ones | | Closed |
| | translator, closed | Three stat blocks that cast Command did not get it | `scenarios/command-list`: an action for each word that has a translation | | Closed |
| | Lean, closed | "Until the end of its next turn" ended with the turn in which the effect came, after an Opportunity Attack or a legendary action | `scenarios/next-turn`, `legendary`; law `next_turn_end`. `.endOfSource 1` and `.endOfBearer 1` mean the next turn whoever's turn it is, so data no longer writes 2 for its own turn | | Closed |
| | Lean, closed | Another caster's casting of the same spell took the place of the first | Effects that do the same twice (conditions, Advantage, Resistance, marks) lie side by side now, `perSource`. A number, as in Bless, would count twice, so there the newer one still replaces the older one | "The effect continues until the duration of the second" for numbers | Closed in wave 12 for numbers as well: all castings lie on the creature, and the most potent, or the newest of those, counts (`Creature.counting`) |
| F42 | modelling | After Steady Aim's Advantage is used, TS still lists "steady-aim", Lean does not | `port-steady-aim`. The engine keeps two effects of that name, the Advantage and the Speed of 0, and the adapter shows one word for both. The next input, `move`, is refused on both sides | None needed | **Closed** in wave 13, adapter: the Speed of 0 is an effect of its own in the engine, and `movement` compares it. The case has no `known` mark |
| F40 (more) | TS, needs a decision | Spare the Dying at a creature with Hit Points is never offered with that target | `port-spare-the-healthy`. The hole lists the creatures at 0 Hit Points only. The same question as Hold Person at a Goblin | | Differs, replayed at 69c1012c7. A decision for production, filed as #1329 |
| | Lean, closed | Whoever woke up stood up | `port-sleep`. SRD rules-glossary.md, "Unconscious": "When this condition ends, you remain Prone." The condition brought Prone with it and took it away again. Sleep and Sequester give Prone as an effect of its own now. **Open**: Sleep Breath of the Brass Dragons (`StatBlockAdultBrassDragon`, `Ancient…`, `Young…`, `…Wyrmling`), which `tools/port/prose` translates: after the op that applies the effect with `.unconscious` it needs `{ op := .applyEffect prone .target, guard := .if_ [.target (.has .unconscious)] }` | | Closed in wave 12: whatever brings Unconscious in the prose or the data of a stat block brings Prone as an effect of its own |
| F43 | TS | A Critical Hit of Spiritual Weapon cannot be finished | `ask-spiritual-weapon-critical`. The engine asks for 2d8 and refuses two dice: "filled dice count does not match current phase". `validateSpellDamageFill` in `battle-reducer/spells-damage-fills.ts` doubles the count for five procedures, and `spatialMeleeSpellAttackProxy` is not among them | Known upstream: #1020 | Differs |
| F44 | TS | Produce Flame goes out when it is hurled | `ask-produce-flame`. SRD: "Until the spell ends, you can take a Magic action to hurl fire", and it ends after 10 minutes or when it is cast again. `endHeldLightSpellEffect` in `battle-reducer/spells-active-effects.ts` takes it away after the attack. `unit-matrix.json` lists "hurl … cleanup of the held light emitter", so somebody meant it, but neither `ASSUMPTIONS.md` nor `produce_flame.dhall` gives a reason, and the record's `earlyEnd` has only the second cast | Report to production, as a bug against the text | Fixed upstream (#1328): the flame stays after the hurl, and the case agrees |
| F45 | translator | Fear leaves the weapon in the hand | `ask-fear-drops`. SRD: "drop whatever it is holding and have the Frightened condition". In TS the longsword lies on the ground and `attack` is not offered any more. `force_drop_item` in `tools/port/kinds/effect_deeds.py` is put into `ignored` because "what a creature holds is not part of the model", but a weapon that is gone is something a player sees | Report it as left out (`cut`) and not as ignored, for Fear and the Wand of Fear. Better: a word that bars the attacks with the weapon | Differs, and is listed now: `force_drop_item` is a `cut` of Fear and of the Wand of Fear |
| F46 | translator | Shield is not offered against Magic Missile | `ask-magic-missile-shield`. SRD: "when you are hit by an attack roll or targeted by the Magic Missile spell", and "you take no damage from _Magic Missile_". `status.json` lists it as left out because Magic Missile "is not in the model". It is now | Shield (and the Brooch of Shielding) with a trigger on the darts of `magic-missile`. The reason in the list is out of date | **Closed** in wave 12: Magic Missile announces itself once to each target (`announces`), `ReactionSpec` with that trigger, and `Like.under` of the spell |
| F47 | Lean | Rays that the caster does not name are lost | `ask-scorching-ray-two`: two targets for three rays. SRD: "You hurl three fiery rays". The engine asks for the third target and goes no further, Lean casts two rays. The same for Eldritch Blast and Magic Missile | `targeting := .creatures n (repeats := true)` should want exactly `n` targets | **Closed** in wave 12: `ActionSpec.exact`, law `as_many_as_darts` |
| F46 (more) | translator | A Brooch of Shielding halves the darts of Magic Missile and does not stop them | `ask-brooch-missiles`. SRD: "you have Immunity to damage from the _Magic Missile_ spell". Listed as left out, for the same reason that is out of date | As above | **Closed** in wave 12: `Like.knows` of the feature that the brooch gives |
| F48 | translator | Bracers of Defense count over a chain mail | `ask-bracers-armor`: Armor Class 18, and 16 in TS. SRD: "+2 bonus to Armor Class if you are wearing no armor and using no Shield". `tools/port/kinds/condition_equipment.py` reads `unarmored` and `not_wielding_shield` as something that the sheet sees to, and nothing says so in the list of what is left out | A contribution that asks for no armor, as `.unarmored` for Mage Armor. Or list the condition as the caller's | **Closed** in wave 12: `Creature.armored`, `heavy` and `shielded` come from the records of armor and Shield, and a passive asks for them (`Passive.whilst`). The same for Unarmored Movement, Fast Movement, Roving and Defense |
| F40 (closed) | TS, as a decision | A spell at a creature that it cannot affect is refused | Replayed with a control. `invalid-control`: Hold Person at a bandit agrees. The goblin beside it, with the same facts, is not among the `choices` of the hole, and an answer that names it is refused with the text about the range. `invalid-pair`: with a second, valid target the whole casting is refused. The filter is `spellTargetHasNonSpatialPrerequisites` in `battle-reducer/spell-target-prerequisites.ts`: the creature type, and 0 Hit Points for Spare the Dying. Not the adapter: it sends no creature type and the same distance for both. No choice is on record in `ASSUMPTIONS.md`, the record or the unit matrix, and healing the dead goes the other way (F41) | Decide in production: follow "Invalid Targets", or write down that only valid targets are offered, and let the refusal say why | Differs. Filed as #1329 |
| F41 (more) | modelling | Hold Monster and Cure Wounds at a dead creature: TS asks for its save or for the dice, Lean for nothing | `invalid-dead`, `invalid-dead-heal` | None needed | Differs |
| F33 (more) | modelling | Turn Undead: TS ends the turn of the turned creature after its move | `ask-turn-undead`. ASSUMPTIONS A96 of production: "its turn then ends" | None needed | Differs, on purpose |
| F13 (more) | modelling | A second ray at a creature that the first one killed: TS asks for its attack roll, Lean goes on with the next ray | `ask-scorching-ray-dead`. The dead are objects in TS | None needed | Differs, on purpose |
| F50 | modelling | Whoever hangs on somebody has movement left | `port-attached`, `port-attached-dies`, `port-attached-shares`, `port-covered`. ASSUMPTIONS A154 of production: "while it is attached it has no movement for anything but detaching", so TS shows a movement of 0. The SRD says it of the Darkmantle only ("Its Speed becomes 0"), and moving with the target is a matter of places: the caller does not let it move away. By eye the rest of the four logs agrees: damage, the shared half, Blinded, the slower Speed after suffocation, and that the hold ends with the monster | None needed, or a word for "no Speed except for one price" | On purpose. The number is not compared any more (N13), so the cases run to the end: damage, the shared half, Blinded, suffocation and the end of the hold agree. What is left is `ask-attached-move`, and `port-attached`, where both refuse a second attack for another reason |
| F51 | unsupported | A swarm regains Hit Points | `port-bloodied-swarm`. SRD "Swarm": "The swarm can't regain Hit Points or gain Temporary Hit Points." The record has the trait as text only, so the engine does nothing with it. The same as F26 | The records need mechanics for it | Differs, as F26 |
| F52 | modelling | Dice for darts that do nothing | `ask-magic-missile-shield`, `ask-brooch-missiles`. TS asks for the d4 of a dart that hits somebody who is safe from Magic Missile, and then nothing happens. Lean does not ask. The Hit Points are the same | None needed | Differs |
| F53 | harness | "Failure by 5 or more" | `port-margin`, `port-margin-small`. TS does not work out the margin: it wants to be told ("failed saving throw must say whether it failed by 5 or more"), and `adapters/ts.mjs` does not say it. Lean computes it from the roll | The adapter fills in `failedByFiveOrMore` | **Closed** in wave 13: the adapter says it. Both cases agree, and so do `homunculus--bite` and `homunculus--bite-close` |
| F54 | content | Incendiary Cloud burns at the start of a turn | `incendiary_cloud.json`: the operation's trigger is `on_attached_turn_start`. SRD: "when the Sphere moves into its space and when it enters the Sphere or ends its turn there", once per turn. The record's comment calls it PARTIAL and waits for a widening that Cloudkill already uses. The engine does not play the spell | Report to production | Filed as #1362. The record is the same on 9d9a6732a |
| F55 | content | Sunbeam grows with the slot | `sunbeam.json`: `linear_per_level` with 1d8 for each level, `startingAtLevel` 1. The SRD gives 6d8 and no "Using a Higher-Level Spell Slot" | None, it is on record | The same as #1234, which has Sunbeam |
| F56 | content | A Ring of Invisibility does not say how long it lasts, and Tireless not that it gives at least 1 | `magic_item_ring_of_invisibility.json`, `ranger_tireless.json`. SRD 5.2.1: the first "until the ring is removed or until you take a Bonus Action to become visible again" (not until an attack or a spell, that is the older text), the second "a minimum of 1". The ring's record names the gap itself and a proposal for it. For Tireless the sheet function has the minimum in code (`Math.max(1, …)` in `resources.ts`), and the battle does not offer it yet | The ring: none, the record says so. Tireless: the minimum belongs in the record | Not filed for the ring. Tireless: a comment on #1262, which is about its Temporary Hit Points in a battle |
| F26, F21, F50, F52, F53 (more, closed in wave 13: only `shield-guardian--saves` still differs) | as those rows | What `bulk.py` found in the records that wave 12 opened, 23 cases marked `news` in `bulk.tsv` because `EXPLAINED` in `bulk.py` does not name them yet | `shield-guardian--saves`: Regeneration is text (F26). `pit-fiend--bite`: the target is immune to the Poisoned condition, TS ends everything there, Lean asks for the repeated save (F21). `cloaker--attach`, `darkmantle--crush`, `stirge--proboscis` (F50). `brooch-of-shielding`: the bite has Advantage now (its case rolls one die). `homunculus--bite` (F53) | `spell-conjure-woodland-beings` wants an area fill of its own and `spell-warding-bond` the fact of two worn rings: the adapter does not give them. In the other cases both engines ask the same question, and the generated case answers in the old shape (dice of a Bloodied target, of a charge, of a grappled target, two d20) | `bulk.py` is left to its author |
| F60 | unsupported | Dispel Magic ends only a few spells | `port-dispel-magic`, `port-dispel-magic-high`, `ask-dispel-two` (Bless and Death Ward on one target: Bless stays). The engine keeps track of spell lights, Heat Metal, Spiritual Weapon, Haste and Death Ward, and its unit matrix lists the rest as deferred. Where it knows the spell it agrees with Lean, the check included: `ask-dispel-death-ward`, `ask-dispel-high-slot` | Known upstream: #1305 | Differs |
| F61 | TS | Magic Weapon goes on when it is cast again from a slot of another level, and a second casting at the same weapon is refused | `port-magic-weapon-again`, `ask-recast-magic-weapon-higher`. SRD: "The spell ends early if you cast it again." `resolveWeaponAttackDamageEnhancement` in `spell-procedure-profiles/weapon-attack-enhancement.ts` compares the procedure reference, and each slot level has one of its own. With slots of one level it agrees (`ask-recast-magic-weapon`), and so do Longstrider and Warding Bond with two levels | Report to production | Differs. Not filed |
| F62 | translator | A creature in its lair | `ask-lair`: the fourth use of Legendary Resistance. Listed as left out for each such stat block | A grant for the lair | Differs, listed |
| F63 | Lean | Whoever begins the battle has no start of its first turn | `ask-first-turn`: a Champion has no Heroic Inspiration in round 1. `Battle.begin` in `Start.lean` puts only the Death Saving Throw on the stack, and not what `.turnStarts` brings: Auras, Regeneration, Heroic Warrior. SRD "Heroic Warrior": "whenever you start your turn without it" | `begin` should run the start of the turn as every other turn does | Differs |
| F64 | Lean | Land's Aid does not heal the Druid | `druid-lands-aid--itself` of `bulk.py`. SRD: "One creature of your choice in that area regains 2d6 Hit Points". With a friend it agrees. `State.everybody` in `Step.lean` leaves out the source of the reaction (`t != r`) | The aim has to have the source among its choices | Differs |
| F65 | Lean | The beam of Moonbeam cannot be moved to where nobody stands | `ask-moonbeam-move`. The hand-written action wants a target, and only the hand-written module has a Moonbeam for an empty place. The generated one moves to an empty place and cannot be cast there. SRD: "you can take a Magic action on later turns to move the Cylinder up to 60 feet" (spells.md:3974) | One module with both | Differs |
| F66 | Lean | Superior Hunter's Prey does not see a Hunter's Mark that Favored Enemy has cast | Seen in the raw logs, no case: the adapter does not answer the engine's question for the second creature. The rule `second` in `RangerSuperiorHuntersPrey.lean` asks for the effect of the spell (35800), and the free cast has an effect of its own (55500). With a slot Lean asks, with the free cast it does not, and the engine asks both times | The rule should ask for both effects | Differs |
| F70 | content | Wall of Thorns asks for its save as often as somebody enters or ends a turn there | `wall_of_thorns.json`: neither operation has a `usageLimit`. SRD "Wall of Thorns": "A creature makes this save only once per turn." Wall of Fire and Web have the limit | Report to production. The record is blocked until then (`gaps.json`) | Not filed |
| F71 | content | Summon Dragon: too many attacks from a slot of level 7 on, and one Resistance for five | `summon_dragon.json`: `Rend` has the count 2, and 1 more per slot level. SRD "Draconic Spirit": "a number of Rend attacks equal to half the spell's level (round down)", which is 3 at level 7 and not 4. `resistances` is `choose_one_from`; the stat block has all five, and the caster shares one | Report to production | Not filed |
| F72 | content | Animate Objects counts by Charisma, whoever casts it | `animate_objects.json`: `capacity` is `caster_ability_modifier` with `cha`. SRD: "The maximum number of objects is equal to your spellcasting ability modifier", and it is a Wizard spell too | Report to production | Not filed |
| F73 | modelling | A second creature grapples one that is Grappled already | `port-grapple-two`. ASSUMPTIONS A128 of production: "A creature is in one grapple at a time", so TS refuses. The SRD does not say so, and here each grappler has its own grapple | None needed | Differs |

Rows from F14 (again) on are of wave 11, vocabulary. They were found at 58737ced6 and replayed at 9d9a6732a. A row without an id is a fault
of Lean or of the translator that the wave closed or left open. F43 to F49 are of wave 12, harness, F50 to F56 of wave 12, vocabulary, and F60 to F66 of wave 13, harness.

## What the harness could not ask before wave 12

Each of these was a fault of the adapter and no disagreement. All have a case now, `ask-…`.

| Words | What the adapter does now | Result |
|---|---|---|
| `vampiric-touch`, a `spell attack` with a range of touch | It said 30 feet for each target. It says `min(30, range)` | agrees, with the second attack of a later turn (`vampiric-touch.again`) |
| `shocking-grasp` at a creature with special senses | It sends the distance to every melee spell attack | agrees |
| `ice-knife` | The burst starts at the target of the knife. Who else is in it is said with `@giant:in-srd-ice-knife.int` | agrees, on a hit and on a miss |
| `scorching-ray`, `eldritch-blast` | The case names a target for each ray: `scorching-ray ogre giant ogre` | agrees. F47, F13 (more) |
| `magic-missile` | A target for each dart. The engine wants all the dice at once and sorted by target, Lean one after the other. The adapter collects and sorts them | agrees. F46 |
| `fear` | A creature of a stat block holds nothing that matters, the things of a character fall where it stands. `move` of the frightened creature is the engine's Flee. `@ogre:fear-out-of-sight` at the end of its turn asks for the save | agrees. F45 |
| `blight` at a Plant | A save that cannot succeed is answered without a die if the block has none for it. If only one side asked for the die, the next question would differ | agrees |
| `turn-undead` | Everybody it is used on is within its range | agrees until the creature flees: F33 (more) |
| Druids of level 17 | Eight Wild Shape forms and not six | agrees. Wild Shape itself has no translation (blocked: `transform_target`), so no case takes a form |
| Warlocks of level 17 | nothing: the pin of wave 11 had repaired it already | agrees |
| `flame-blade.again`, `produce-flame.again`, `call-lightning.again`, `spiritual-weapon.again`, `dancing-lights.move`, `gust-of-wind.move`, `flaming-sphere.move`, `flaming-sphere.moveOnto` | What a spell lets its caster do on a later turn is a command of its own to the engine: `laterActs` in `vocabulary.json` | agrees. F43, F44 |
| `insect-plague`, and Cloudkill on several creatures | A command for each creature that the area appears on. The first one rolls the damage, the others get the same dice (SRD "Damage Rolls": one roll for all), and the raw log says so | agrees |
| `misty-step`, `levitate`, `light`, `continual-flame`, `dancing-lights`, `thaumaturgy`, `darkness`, `conjure-animals`, `enhance-ability` in a higher slot | One fixed answer for each question about a place, a thing or a height, see `TABLE_FACTS` | agrees |

`ask-moonbeam-move` asks the engine for a later move of the beam. Lean has no word for one onto an empty place (F65).

Blink, Gaseous Form, Power Word Kill and Power Word Stun are "outside-battle-runtime" or wait for an owner in production's `unit-matrix.json`, and Maze and Power Word Heal are not in its
catalog at that commit. For these there are proofs and scenarios only (`away`, `deeds`, `guards`).

## Why a bulk case is skipped

The closed list is `REASONS` in `tools/port/bulk.py`. The counts are of the last run, see "Results".

| Reason | Cases | What it means |
|---|--:|---|
| `outside-battle` | 176 | Production keeps the spell out of the battle runtime: `battleReadinessClosure` in its `unit-matrix.json` for a character, the engine's own `dispatch.reason` for the spell list of a stat block. Two are missing facts of the SRD (`missingCasterAttackBonus`: Scorching Ray of the Brass Dragons, #588) |
| `no-owner-for-action` | 48 | The engine has no owner for a saving throw action of a stat block (`missingSaveProcedureOwner`): every breath. The adapter takes the action off the stat block, so everything else about the creature is compared |
| `not-in-catalog` | 60 | The engine's catalog has no such record: 14 spells such as Arcane Lock, Heal and Maze, the Breastplate, and 26 magic items such as the Ring of Warmth and the Staff of Fire |
| `supported-not-offered` | 3 | Dancing Lights of the Green Hag (#1179 is about the same two executions of one procedure), Lay on Hands (#1257), Font of Magic (#1264) |
| `no-translation` | 1 | Hex in a slot of level 5: `status.json` lists higher slots as left out. `ask-hex` casts it with level 1 |
| `creature-refused` | 0 | The engine refuses the whole stat block. The adapter takes off what it names, the Archmage's immunity while it has Mind Blank and the Speeds of another form of three lycanthropes. The model leaves out the same things |
| `area-not-placed` | 5 | Wall of Fire, Wind Wall and Spike Growth: the engine wants a wall, or ground that hurts by the feet, with facts of its own, and the adapter has none |
| `harness` | 0 | The harness cannot play it |

What was removed, and how: two dice for whoever has Advantage by its record (88 cases), `Hand Crossbow (Humanoid or Hybrid Form Only)` found by its name, a target of the creature type
that the spell wants, a dying one for Spare the Dying, the first option for each choice, the questions of the table above. Nine of the old DIFFs were targets too few for the rays.

## Does it catch wrong data?

I replaced one number, guard, duration, cost or target in the rule data at run time, 43 times over all rules
below, and compared again. 38 were caught at first. The other 5 had no case that could show them. Five
new cases catch those. A wrong critical threshold planted in a Quint expression is
reported as well. The mutants are not in the repository, because each needs a generic edit of
`allRules` and no edit of a rule file. The case list, not the harness, limits what is found.

## Time

The machine had a load of 60 to 110 on all measurements.

* Everything: 80 to 140 s wall, 40 to 60 s CPU.
* One rule: 5 to 15 s. Loading the engine takes 2 to 4 s of it, a case 0.1 to 3 s, Lean under 0.2 s.
* Quint: 5 s of CPU per primitive for loading the module, 10 to 50 s wall at this load. The number of rows hardly matters.

Cost to extend, measured on Hunter's Mark, which was added last:

* One more case for a rule that is there: 8 to 12 lines of JSON, about a minute.
* One more rule of a known shape (attack, save, area, buff, Reaction spell): one line in `vocabulary.json`, a sheet
  line if needed, and 2 or 3 cases.
* A rule that asks something new: also an entry in `TABLE_FACTS` or `SAVES` of `adapters/ts.mjs`, 5 to 15
  lines. The adapter stops with SKIP and prints the unknown hole. `ORACLE_DEBUG=1` prints every
  exchange. Hunter's Mark needed 8 lines, because the mark is stored on the caster and the Ranger has a
  free cast.
* One more primitive: an entry in `primitives.json` and one in `LeanPrimitives.lean`.

## The opaque oracle

It works in a copy with Linux `node_modules`: 12 of 12 traces of the committed corpus are reproduced exactly. It
failed before because the repo's `node_modules` hold `effect` 4.0.0-rc.112 and the lock file wants 4.1.4, and
because `dist/` was from September. Getting there took about 9 minutes, most of it the download:

```sh
cd <scratch>/tree/packages/opaque-oracle
node_modules/.bin/tsx scripts/build-distribution.ts <out>
node <out>/oracle.mjs stream < batch.ndjson
```

It is **not** the backend, although the kickoff asked for that if it works. Reasons:

* Its roster holds at most one character sheet (`OracleBattleRosterSchema`). Bless on a Fighter, two casters
  or a counterspell need two.
* Its trace has Hit Points, AC, conditions and what is asked. It has no slots, uses, Reaction, action
  economy, active effects or Concentration.
* Its inputs name procedures by internal reference, and its list of acts has no spell names. A neutral case
  cannot be translated without the engine's presentation layer.

The same copy gives the backend used here: `esbuild` bundles the engine into one file, and the adapter drives
`settleBattleRuntimeTransaction`, the engine's public transaction API. That load takes 2 to 4 s instead of 15 to 46 s
for the trace scout.

## Not done

* Rules without a case: Reckless Attack (the engine asks for it at the attack roll, Lean has a separate
  action) and Burning Hands beyond one block.
* Death saving throws against Quint.
* An unnumbered word takes the lowest slot, `/5` another one.
* Random battles are in [fuzz/](fuzz/README.md), with findings F74 to F111 in [fuzz/FINDINGS.md](fuzz/FINDINGS.md).
* No upload of F10, F11 and F14 to production.

## Results

Last full run (wave 13, harness, 9d9a6732a): 283 ok, 49 DIFF, all on record, 1 SKIP; 5 primitives ok. `bulk.py`: 1763 ok, 17 DIFF, all with a finding (F18 3, F22 1, F23 3, F25 2, F26 2, F30 1, F35 1, F36 1, F43 2, F64 1), 288 SKIP, 0 not explained. What moved is in `METRICS.md`, "Wave 13: harness".

Run at the pin 9d9a6732a (wave 13, before its authors): 267 ok, 47 DIFF, 46 on record and `port-sacred-weapon` with another text (F27), 5 SKIP; 5 primitives ok. `bulk.py`: 1514 ok, 36 DIFF, 292 SKIP, 34 not explained: the 32 of wave 12 and `spell-animal-friendship` twice, where the engine now asks for the save a second time.

Full run (wave 13, engine dab54723c, 157 commits after the pin of wave 12): 248 ok, 44 DIFF, all on record, 1 SKIP; 5 primitives ok. Every case has the verdict it had on 69c1012c7. The same with `ORACLE_CONTENT=1`. `bulk.py`: 1388 ok, 11 DIFF, all with a finding
(F18 3, F22 1, F23 3, F26 1, F35 1, F43 2), 266 SKIP, against 1094, 25, 387 before the wave. What moved is in `METRICS.md`, "Wave 12: harness". The table has the
cases of wave 7. The later ones say themselves what they check: `ask-…` what the adapter could not ask before, `invalid-…` the targets of F40, `port-…` those of the translator.

| Case | Result | TS or Quint ms | What it checks |
|---|---|---|---|
| `action-surge-extra` | ok | 386 | One more action. |
| `action-surge-reject` | ok | 123 | One use until a rest. |
| `attack-critical` | ok | 247 | A 20 hits and doubles the dice, a 1 misses. |
| `attack-dying` | ok | 465 | A dying creature is attacked with Advantage. A hit is a Critical Hit and two failed death saves. |
| `attack-hit` | ok | 152 | A hit is 1d8 + 3. A mace hurts a skeleton double. |
| `attack-reject` | DIFF F13 | 90 | No second Attack action, no attack on the dead, no roll out of turn. |
| `bane-attack` | ok | 387 | A failed Charisma save, then -1d4 on attacks. |
| `bane-duration` | DIFF F11 | 1075 | One minute is ten rounds. |
| `bane-reject` | ok | 110 | Bane costs the action. |
| `bane-save` | ok | 406 | -1d4 on a Dexterity save. |
| `bane-two` | ok | 683 | Two targets save one after the other. |
| `bear-multiattack` | ok | 186 | A Multiattack is one bite and one claw. The claw knocks Prone. |
| `bear-reject` | ok | 569 | Each owed attack is another one, and there is one action. |
| `bear-single` | ok | 228 | Each attack is also an action of its own, with its printed bonus. |
| `bless-attack` | ok | 321 | +1d4 on the attacks of the blessed. |
| `bless-concentration` | ok | 235 | Damage asks for a Constitution save with the 1d4. Failure ends it on everybody. |
| `bless-duration` | DIFF F11 | 753 | One minute is ten rounds. |
| `bless-reject` | ok | 361 | At most three targets, one slot per turn, no die out of range. |
| `bless-save` | ok | 1389 | +1d4 on a Dexterity save. |
| `bless-then-slot` | ok | 241 | One spell slot per turn. |
| `concentration-dc` | ok | 384 | 23 damage: DC 11, a total of 10 fails. |
| `concentration-falls` | DIFF F12 | 265 | Dropping to 0 Hit Points ends Concentration without a save. |
| `concentration-massive` | ok | 139 | DC is half the damage above 21. |
| `concentration-new-spell` | ok | 408 | A new Concentration spell ends the old one. |
| `counterspell-ally` | ok | 108 | Counterspell works on any creature that casts. |
| `counterspell-guiding-bolt` | ok | 200 | Guiding Bolt is a spell like any other. The countered caster keeps the slot. |
| `counterspell-hold-person` | DIFF F10 | 142 | Hold Person is a spell like any other. |
| `counterspell-reject` | ok | 154 | Only while a spell is being cast. |
| `counterspell-saved` | ok | 868 | The spell goes on after a success. |
| `counterspell-slot` | ok | 145 | The countered caster keeps its slot. |
| `counterspell-stops` | ok | 67 | A failed Constitution save wastes the action, not the slot. |
| `counterspell-then-cast` | ok | 112 | A countered spell keeps the slot, so another spell with a slot is still possible. |
| `dodge-after-incapacitated` | DIFF F15 | 272 | Whether Dodge comes back when the paralysis ends before the next turn. |
| `dodge-dex-save` | ok | 87 | The dodger has Advantage on Dexterity saves. |
| `dodge-disadvantage` | ok | 220 | Attacks against the dodger have Disadvantage until its next turn. |
| `dodge-incapacitated` | ok | 633 | Dodge does not help an Incapacitated dodger. |
| `dodge-reject` | ok | 69 | Dodge costs the action. |
| `dying-turn` | ok | 144 | A dying character rolls a death save on its turn. |
| `dying-twenty` | ok | 128 | A 20 brings a dying character back with 1 Hit Point, Prone, with its turn. |
| `extra-attack-interleaved` | SKIP | 106 | A new Attack action while an attack is still owed. |
| `extra-attack-reject` | ok | 141 | One attack at level 1. An owed attack is not an action. |
| `extra-attack-surge` | ok | 183 | Two Attack actions are four attacks. |
| `extra-attack-two` | ok | 100 | The Attack action has two attacks at level 5. |
| `fireball-area` | ok | 118 | One roll of 8d6, half on a success. |
| `fireball-reject` | ok | 389 | Two level 3 slots. |
| `goblin-advantage` | ok | 136 | A goblin adds 1d4 when its attack has Advantage. |
| `grapple-escape` | ok | 121 | Grapple: a save against 8 + Strength + Proficiency Bonus. An action and a check end it. |
| `grapple-extra-attack` | ok | 29 | A Grapple takes the place of one attack. |
| `guiding-bolt-advantage` | ok | 189 | 4d6 and Advantage for the next attack only. |
| `guiding-bolt-expires` | ok | 181 | The Advantage ends with the caster's next turn. |
| `guiding-bolt-reject` | ok | 128 | A slot and the action. |
| `healing-word-dying` | ok | 132 | A dying creature regains consciousness. |
| `healing-word-heals` | ok | 68 | 2d4 + 3, not above the maximum. The action stays. |
| `healing-word-reject` | DIFF F14 | 305 | Costs the Bonus Action. The dead cannot be healed. |
| `hellish-rebuke-dc` | ok | 114 | The DC is 8 + 2 + Charisma 3: 12 fails. |
| `hellish-rebuke-fail` | ok | 123 | 2d10 on a failed save. |
| `hellish-rebuke-half` | ok | 185 | Half on a success, rounded down. |
| `hellish-rebuke-kills` | ok | 433 | The attacker dies on its own turn. |
| `hellish-rebuke-reject` | ok | 450 | No offer without damage, none without a slot. |
| `hold-person-barred` | ok | 190 | A paralyzed creature cannot act. |
| `hold-person-critical` | ok | 124 | A hit from within 5 feet is a Critical Hit. |
| `hold-person-duration` | ok | 1252 | One minute is ten rounds, with a save each turn. |
| `hold-person-ends-dodge` | ok | 425 | Incapacitated creatures lose Dodge and Concentration. |
| `hold-person-reject` | ok | 82 | Only a Humanoid. |
| `hold-person-save` | ok | 175 | Paralyzed creatures do nothing and save at the end of each turn. |
| `hunters-mark-damage` | ok | 106 | +1d6 on a hit against the marked creature. |
| `hunters-mark-force` | ok | 153 | The extra damage is Force: a Rage does not resist it. |
| `hunters-mark-reject` | ok | 104 | A Bonus Action and a slot. |
| `legendary-resistance-damage` | ok | 692 | A failed save against damage can be made a success: half the damage. |
| `legendary-resistance-uses` | ok | 967 | Four uses on the sheet. The fifth failed save stands, and a made save asks nothing. |
| `life-drain` | ok | 471 | Life Drain lowers the maximum by the damage taken. Healing stops at the new maximum. |
| `life-drain-kills` | ok | 385 | A maximum of 0 kills, also a character that would otherwise be dying. |
| `monster-spells-area` | ok | 719 | Fireball from a spell list: level 4, DC 14, twice a day, no slot. |
| `monster-spells-condition` | ok | 232 | Hold Person from a spell list: DC 12, also for the repeated save, once a day. |
| `moonbeam-cast` | DIFF F18 | 217 | Moonbeam: each creature in it saves when it appears. |
| `moonbeam-zone` | ok | 769 | A save on ending a turn inside and on entering, once per turn. Gone with the Concentration. |
| `opportunity-disengage` | ok | 123 | Nobody may react after Disengage. |
| `opportunity-hit` | ok | 149 | Leaving a reach lets the creature attack. |
| `opportunity-rage` | ok | 213 | +2 also outside the own turn, and Rage is not extended by it. |
| `opportunity-reject` | ok | 180 | Only on offer. Declining keeps the Reaction. |
| `opportunity-spent` | ok | 83 | One Reaction per round. |
| `rage-ends` | ok | 80 | Ends at the end of the next turn without an attack. |
| `rage-reject` | ok | 70 | Not twice, not without the Bonus Action. |
| `rage-renewed` | ok | 124 | An attack on each turn keeps the Rage. |
| `rage-resistance` | ok | 105 | +2 damage, half of Slashing taken. |
| `rage-strength-only` | ok | 122 | Fire is not resisted. |
| `recharge-rock` | ok | 224 | Recharge 6: spent after one use, a 5 does not bring it back, a 6 does. |
| `recharge-unspent` | ok | 121 | No die is asked for while the ability is ready. |
| `second-wind-heals` | ok | 37 | 1d10 + 1 at level 1. |
| `second-wind-reject` | ok | 191 | A Bonus Action, two uses at level 1. |
| `shield-natural-20` | ok | 57 | A 20 hits whatever the Armor Class. The offer is made all the same. |
| `shield-no-reaction` | ok | 83 | One Reaction per round. |
| `shield-reject` | ok | 89 | No offer without a hit, none without a Reaction left. |
| `shield-saves` | ok | 133 | +5 AC turns a 16 into a miss. It lasts until the wizard's next turn. |
| `shield-too-weak` | ok | 102 | The hit stands if 5 more AC is not enough. |
| `shove-prone` | ok | 114 | Shove: Prone on a failed save. Not a creature two sizes larger. |
| `slot-reaction-own-turn` | ok | 190 | A slot on another creature's turn is another turn: Shield after a Fireball. |
| `smite-hit` | ok | 494 | Divine Smite after a hit: a Bonus Action, a slot, 2d8 Radiant, 1d8 more against the undead. |
| `sneak-attack-advantage` | ok | 1085 | Sneak Attack: 1d6 more at level 1 with Advantage, none without it. |
| `speed-fly` | ok | 585 | What is flown counts against the walking Speed, and the other way round. |
| `stand-half-speed` | ok | 130 | Standing up costs half the Speed: 20 feet for a bear with 40. |
| `temporary-hit-points` | ok | 44 | Temporary Hit Points go first. |
| `uncanny-dodge` | ok | 495 | Uncanny Dodge halves the whole damage of a hit, rounded down, for the Reaction. |
| `victory` | ok | 39 | The last foe falls. |
| `quint:roll-mode` | ok | 1392 | 16 rows |
| `quint:attack-outcome` | ok | 3247 | 112 rows |
| `quint:damage-adjustment` | ok | 3975 | 64 rows |
| `quint:hit-point-damage` | ok | 7004 | 396 rows |
| `quint:concentration-dc` | ok | 9299 | 11 rows |
