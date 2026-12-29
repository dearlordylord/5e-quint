# Hand-off: extending the translator

`tools/port/port.py` turns the authored content of the production project (the repository around this folder, or `DND_REPO`) into the Lean
modules of `Dnd/Content/`. It is closed-world: a record that has a field or node kind which no mapper reads and
`ignore.json` does not name is `blocked`, with the list of what is missing. So work on the port is work on that list.

Read `tools/port/STATUS.md` for the counts. The tables below are written by the translator.

## Rules

* A record is `ported` if every node and field was mapped or stands in `ignore.json` with a reason.
* It is `partial` if something was cut. Only what a creature **may** do can be cut: every battle of the model must
  still be a battle of the rule. A trait that always holds, or a restriction, blocks the record.
* No approximate mapping. If the vocabulary cannot say it, raise `Missing("slot:kind(detail)", "why")`.
* A mapper says what the record says. If the record is wrong or silent, quote the SRD in `gaps.json`,
  `one_round.json` or `directions.json`, and report it.

## (a) A mapper worker

You may touch these files and no others:

| File | Change |
|---|---|
| `tools/port/kinds/<slot>_<kind>.py` | new, one for each node kind |
| `tools/port/ignore.json` | a line for a word that means nothing in a battle, with the reason |
| `tools/port/traits.json` | a line for a trait of stat blocks, `ignore` or `cut` |
| `oracle/cases/port-<name>.json` | new cases |

A mapper is a function under a decorator that names the position and the kind:

```python
from core import Missing, maps

@maps("effect", "modify_ac")          # position and node kind
def modify_ac(node, place):           # reading node["x"] accounts for the field x
    n, dice = signed(node["delta"])
    place.effect("modify_ac").add("acBonus", n)
```

| Position | Arguments | Gives |
|---|---|---|
| `record` | node, module | writes into the module |
| `feature` | node, module | the mechanics of a feature, item, feat or trait |
| `family`, `phase` | node, rule | a phase gives (targets, shared damage, instructions) |
| `effect` | node, place | writes into `place`: `packets`, `effect(…)`, `op(…)`, `lasting(…)` |
| `operation` | trigger, operation, place | the same for a spell that goes on. `later.py` has the helpers for zones and later turns |
| `hit` | node, module | what follows a hit: the fields of a `ReactionSpec` |
| `casting`, `trigger`, `duration`, `early`, `attachment`, `dc`, `amount`, `repeat` | node, rule | see the files |
| `procedure`, `onHit`, `limit`, `speed`, `trait` | node, monster, … | parts of a stat block |

`rule.py` has `Rule` (an action or reaction), `Place` (who gets what after which roll) and `Eff` (a lasting effect).
A passive feature brings a `SheetPlace`, which takes the same calls.

The loop, for the word `early:caster_recasts_spell`:

```sh
tools/port/port.py --kind early:caster_recasts_spell    # who needs it, and what else they need
# write tools/port/kinds/early_caster_recasts_spell.py
tools/port/port.py --record light                          # ported? with its Lean text, or what is still missing
tools/port/port.py                                         # writes Dnd/Content, STATUS.md, status.json, the census, the tables here
./check.sh                                                 # builds, 1 minute
oracle/run.sh port-<name>                                  # your cases, see oracle/README.md
tools/port/bulk.py <prefix of the case names>              # a case for each attack, spell, weapon and armor of the content
```

**Commit your mapper, your lines and your cases, not what the translator writes.** Git ignores `Dnd/Content/*` (but `Support.lean`, which is written by
hand) and `oracle/*.generated.json`. `check.sh`, `scenarios/run.sh`, `oracle/run.sh` and `bulk.py` write them first, with `tools/port/port.py --generate`; after a
fresh clone run that before `lake build`. The snapshot (see "When the content moves") is the output of one run over all mappers: whoever merges
runs `port.py` once and commits it. `ids.json` only grows, when a record needs more than 100 ids.

Before you report: one case where the rule works, one refused input, and one for each number and duration, as
`PORTING.md` says. Then break your mapper on purpose and see a case fail: `tools/port/mutate.py` shows how.

### The other work that many can do at once

504 of 989 monster procedures and 253 of 337 traits are text only in production, in 219 stat blocks. `tools/port/prose/` reads 432 of the procedures from
their sentences (its README.md and CENSUS.md say which, and which word the others wait for). For the rest no mapper helps: somebody has to
write them in the content language first, and then the translator takes them. The best place is production, so that both
engines have them. Until then the 74 stat blocks whose attacks are all text wait for that or for step 1 of (b).

## (b) The author of the vocabulary

One person at a time, because each step changes `Core.lean`, the interpreter and its theorems. After a step: write
the mapper for its words, run `port.py`, and take the rule out of `tools/port/missing.json` if nothing waits for it.

## What is left

<!-- generated by tools/port/port.py -->
### (a) Words that need only a mapper

"Alone" counts the records that need nothing but this word. Sorted by it.

| Word | Needed by | Alone | Records |
|---|--:|--:|---|
| `duration:slot_tiered` | 1 | 0 | bestow_curse |
| `field:selection.comprehension` | 1 | 0 | suggestion |
| `field:selection.maxCreatureSize` | 1 | 0 | resilient_sphere |
| `value:target_effect_escape_action.actor="target_or_creature_within_reach"` | 1 | 0 | ensnaring_strike |

All of them together open 0 records.

### (b) Changes of the vocabulary, in order

One author, one after the other. The order is greedy: each step opens the most records, if (a) and the steps before it
are done. "Needed by" counts all blocked records that wait for it, also those that wait for more.

| Step | Primitive | Opens | Sum | Needed by | What it carries | When it acts | Words |
|--:|---|--:|--:|--:|---|---|---|
| 1 | something happens when a creature drops to 0 | 2 | 2 | 3 | stat blocks only: heads that die and grow, limbs that become creatures, a shape instead of dropping | after `dealDamage` | `trait:Multiple Heads`, `trait:Reactive Heads`, `field:multiattack.perLivingHead`, `trait:Loathsome Limbs (4/Day)`, … |
| 2 | damage and healing at a turn boundary | 2 | 4 | 2 | the Troll and its limbs: at 0 Hit Points they are not dead and make no Death Saving Throws, and a battle in which one could still get up is not over | start or end of a turn of the bearer or the source | `trait:Regeneration` |
| 3 | another shape chosen from the content | 2 | 6 | 4 | a table of shapes in the `RuleSet` and `Op.transform` with a number that the player says, for a target too. One action for each Beast, ability and slot would be some 1,500 actions | an operation of a body | `effect:transform_target` |
| 4 | a second set of targets | 2 | 8 | 2 | `Deed.announce` with `Others.targetAnd` is there. Chromatic Orb leaps if two of its dice show the same number: the caller gives sums only | after the first body | `field:attack_roll.continue`, `phase:second target set` |
| 5 | the rest of the riders on a hit | 1 | 9 | 2 | Open Hand Technique waits for Flurry of Blows: owed attacks that have to be Unarmed Strikes | after the attack roll | `feature:open_hand_technique`, `hit:damage type` |
| 6 | save that some creatures fail or make by themselves | 1 | 10 | 1 | `Deed.settle` is there. Animal Messenger asks for the Challenge Rating, and no sheet has it | instead of the d20 | `feature:spell_save_protected_creatures` |
| 7 | reviving and stabilizing | 1 | 11 | 1 | `Deed.stabilize` is there. The frame admits reviving (`Evolves`), and `Op.revives` waits for it. Left: the turn on which each creature died (A126), a dead target, the spirit's answer | an operation of a body | `target:dead`, `effect:revive_dead_creature` |
| 8 | images that take hits | 1 | 12 | 1 | `Deed.divert` is there. The Tarrasque is about being targeted, before any roll | after a hit | `trait:Reflective Carapace` |
| 9 | a summoned creature with a sheet of its own | 1 | 13 | 1 | `Op.summon` with numbers of the caster, and several creatures of sizes that the caster divides up | an operation of a body | `family:templated_multi_spawn` |
| 10 | a body that depends on the target | 1 | 14 | 5 | `Like.hpAtMost`, `Guard.if_` are there. Left: a save of the *attacker* before it attacks or casts (Sanctuary), and what a failure does to its attack | when the operation is reached | `predicate:has_condition`, `predicate:at_hp_threshold`, `predicate:table_witnessed_attachment_within_spell_range`, `operation:on_attached_targeted` |
| 11 | Hit Point maximum for a while | 1 | 15 | 2 | `Packet.drainsTo` is there. Aid: `EffectKind.maxHp : Nat`, taken back by whatever ends an effect (`endOn`, `loseEffect`, `unfocus`, `tick`), or a maximum that is computed and `hp_le` with it | an operation or an effect | `effect:modify_max_hp(for a while)`, `effect:block_max_hp_reduction` |
| 12 | Dash, Disengage and Dodge as operations | 1 | 16 | 1 | `Amount.halfSpeed`, `Requirement.unmoved` are there, Disengage and Dodge are borrowed. Instinctive Pounce waits for the record of Rage only | an operation of a body | `feature:ongoing_feature_activation_movement_rider` |
| 13 | repeated save with a difference | 0 | 16 | 1 | stages, Advantage, and only out of sight are there. Compulsion: after a movement that the caster directs | a forced reaction | `repeat:after_caster_directed_movement` |
| 14 | orders that a creature must follow | 1 | 17 | 1 | Compulsion: a Bonus Action of the caster gives a direction each turn, and the creature has to use its movement | at the start of its turn | `effect:caster_directed_movement` |

### (c) Records that no step above opens

| Waits for | Records | |
|---|--:|---|
| the spells that an item casts | 7 | nothing: it opens with the spells |
| words of the SRD that the record leaves out | 40 | the record has to be completed in production first (`gaps.json` quotes the text) |
| barriers and objects | 8 | nothing, if the caller can say it with `out-of-range`, `total-cover` and `move`; a table of objects with Hit Points if not |
| one record's own rule | 43 | used by one record: look at the record first |
<!-- end -->

## When the content moves

Production changes every day, and nothing here prescribes a commit. The translator reads the content of the repository around this folder, or of the
checkout in `DND_REPO`. A record that it can no longer say becomes `blocked`, also if a mapper crashes on it, and the rest goes on.

The committed snapshot says how things stood when somebody last looked: `ids.json`, `status.json`, `STATUS.md`, `census.tsv`, `CENSUS.md`, `prose/status.json`,
`prose/unasked.json`, the tables above, and `checked.txt` with the commit. Builds and oracle runs read nothing of it but `ids.json`: a record keeps its ids, and
a new one gets the next free block until the snapshot is written again. `oracle/bulk.tsv` belongs to it too, but only `bulk.py` can check it.

* `tools/port/port.py --check` compares the snapshot, and nothing else, with the content at hand and names the files that differ.
* `tools/port/drift.py` says what the difference means: records that changed, came or went, status changes in both directions, new missing words, and lines of
  `gaps.json` and the like that were written for the old text of a changed record. Its exit status is 1 if there is any difference.
* The nightly workflow `lean-battle-core.yml` runs `drift.py` as a job of its own and puts the report on the page of the run. That job fails until somebody writes
  the snapshot again, and does not turn the run red. The job beside it builds and compares with the content of the day and does not look at the snapshot, so a drift never hides a
  disagreement. Neither is a required check, and neither runs on a pull request.

To close a drift:

```sh
tools/port/drift.py                       # 1. what has changed. Read the named lines of gaps.json again: a gap that the record has closed would block it for ever
tools/port/port.py                        # 2. writes the snapshot and checked.txt
./check.sh && ./scenarios/run.sh
oracle/run.sh; tools/port/bulk.py; tools/port/port.py          # 3. then the Findings table in oracle/README.md, and commit
tools/port/prose/compare.py <commit>      # 4. a second reading: what was text at that commit of this folder and is data now
```

* Replay a finding on today's production before it goes there as an issue: it may be fixed already.
* A new word with a mapper to write costs minutes. One without a word in Lean blocks its records, and that is a state to commit.
* A new kind of `compare.py` needs a line in `prose/data_forms.py`. Both readings agree or the SRD says who is wrong. The data wins where there is data.
* Do not edit a shell script while it runs: bash reads it line by line.
* A stat block that got fuller asks about more: a scenario then needs a `decline`. Change the input, and look that nothing else in the output is different.
* Outside the main repository, on the branch where this project grew up, set `DND_REPO` to a checkout with its packages installed.
* The main repository keeps this folder out of its searches (`.rgignore`). In here use `rg --no-ignore-parent`.

## Things to know

* A spell is there once for each spellcasting ability and slot level: `srd-fireball.int`, `srd-fireball.int/5`. A choice
  comes first: `srd-blindness-deafness.wis/blinded/3`. In an oracle case the sheet knows the ability: `fireball/5`.
* `srd-brown-bear` is a grant that puts the whole stat block on a creature. `srd-brown-bear.claw` is an attack that does more
  than damage. The others are `attack #0` and `attack-again #1`, and `bite` and `bite-again` in an oracle case.
* The spells of a stat block are the rules of the spell modules with another price (`ActionSpec.innate`), and their effects are
  `borrows`. The DC and the attack bonus are `Creature.casting`. So a spell that gets a mapper gets to its monsters by itself.
* A modifier of ability checks may only be ignored if no rule tests that skill (`TESTED` in `rolls.py`). Whoever adds a rule
  that tests another skill adds it there, and `port.py` then says which records are wrong.
* `status.json` says for each record which oracle cases agree (`oracle`), and what no engine has checked
  (`proofsAndScenariosOnly`). It reads `oracle/bulk.tsv`, so run `bulk.py` before the last `port.py`.
* An effect has one id for all casters, so two castings of Bane do not add up. If a repeated save needs the ability of the
  caster, or a choice belongs to the effect, there is one id for each, and two different ones can lie on one creature.
* A spell from an item, or cast for free, is a rule of the item with an effect id of its own. Next to the same spell cast
  with a slot it counts twice, unless Concentration ends one of them. Today all of them need Concentration or leave no numbers.
* `ORACLE_CONTENT=1 oracle/run.sh` runs all cases with the generated rules, also those written for the hand-written ones.
* A translator mutant has to read the same fields as the mapper that it breaks. If it does not, the translator refuses the record,
  the rule is gone, and the oracle skips it instead of failing.
* What `Passive.whilst` asks must not depend on what passives do. The size, for one, depends on effects, so `Like` has no size.
* The hand-written modules stay in the registry. Their words have no `srd-` in front.
