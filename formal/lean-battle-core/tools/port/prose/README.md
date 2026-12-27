# Reading the prose of the stat blocks

504 procedures of the production content are `textOnly`: the record holds the sentences of the SRD and nothing else. `prose.executable` (called once in
`port.py`) reads them with a closed grammar and puts an executable entry in the place of each one that it understands and that Lean can say. The rest
stays text. `CENSUS.md` has the numbers, `status.json` says for each entry what became of it.

| File | |
|---|---|
| `text.py` | where the prose stands, sentences, labelled segments (`Hit:`, `Failure:`), the SRD source |
| `grammar.py` | the named patterns, one for each clause |
| `entry.py` | an entry: heading, segments, targets of a save, cross-checks, the procedure |
| `shapes.py` | mappers of the forms that the production content does not have |
| `census.py` | writes `CENSUS.md` |
| `golden.py`, `golden.json` | the intermediate form of all 504 entries; `golden.py` says what a change of the grammar changes |
| `compare.py`, `data_forms.py` | the parser against the entries that production has as structure. With a commit: only those that were text then |
| `sample.json`, `hand.py`, `handcheck.py` | 40 entries by hand, seed 20261224 |
| `perturb.py`, `mutate.py` | is every word read, is every pattern checked |
| `movement.py` | record statuses and cut facets against a commit |
| `unasked.json` | answers that only Lean asks for; `bulk.py` declines them |

## The rules

* A sentence is read only if a pattern fits all of it, or patterns with `and` or a comma between them fit all its pieces. Two readings are an error.
* An entry is read only if every segment, every sentence and every bracket is.
* The creature's own name in the prose (`the devil`) has to be made of words of its name or its type (`entry.self_names`). Names of attacks
  and spells are looked up in closed lists.
* The text has to be that of the SRD (`.references/srd-5.2.1`), and the heading there has to agree with `resourceRefs`.
* Checked where the prose says it twice: average against dice; attack bonus and the fixed damage against ability and Proficiency Bonus; spell save DC.
  A save DC or an escape DC names no ability, so it is only noted if no ability gives it.
* The parser does not ask whether Lean has a word. It gives a node, and a node without a mapper is a missing word. An entry is put in only if nothing new is
  missing with it.

A new pattern: write it under `@says(name, contexts, regex)`, run `golden.py` to see what else it changes, `perturb.py`, then `golden.py --write`.

## The intermediate form

What the production language can say comes out in its form: `attack_roll`, `save` (area, one packet of damage), `multiattack`, `spellcasting`, `action_option`,
and on a hit `damage`, `apply_condition`, `apply_condition_if_target_size_at_most`, `conditional_bonus_damage`, `decrease_hit_point_maximum_by_damage_taken`. It has no shape for these, which are new:

| Form | Where the language stops |
|---|---|
| `save_with_effects`: `targets`, `onFail`, `onSecondFail`, `onSuccess`, `inAnyCase` as lists | `save` has an area and one node each |
| `conditions`: several, with `escapeDc`, `repeatSave`, `repeatOnce`, `whileItLasts`, `endsOn` | `apply_condition` has one condition and an end |
| `if_target_size_at_most` and `if_charged` around any nodes; `save` on a hit | only a condition can depend on the size |
| `forced_movement`, `cannot_use`, `speed`, `next_attack_roll`, `curse`, `damage_unless`, `ignored` with the reason | |
| `multiattack_with_options`: `uses`, `replacements`, `alternatives` | `dispatches` name attacks only |
| `make_attack`, `use_action`, `cast`, `oncePerRound` | legendary actions have no procedure at all |
| `movement`, `area_damage`, `boon`, `standard_actions`, `reaction`, `shape_shift` | |
| `advantageWhen`, `onlyInForm`, `requiresObject` on a procedure | nothing |

In Lean all of it is data. Two things may surprise. What is no attack gets a number in the Multiattack, that of a `limited` attack that nobody can make, so no attack
can be made in its place. And `cast`, `use_action` and the parts of a Multiattack are the action itself with another price.

## The check by hand

For 40 entries, drawn from the 429 that were read then, the intermediate form and the Lean fields were written from the prose first (`hand.py`).
First run: **7 of 40 different**, four causes, all on the side of the parser:

| Entries | Cause | |
|--:|---|---|
| 2 | Cold Gale: `only` in `Half damage only` was read and dropped | repaired |
| 2 | Bearded Devil, Otyugh: the Multiattack counted as translated, but the mapper of the production form had cut all of it | repaired: refused, and tried with options |
| 1 | Erinyes: `can use` was taken for `uses`, so a missing Entangling Rope refused the whole Multiattack | repaired, new field `optional` |
| 2 | Mage, Sphinx of Lore: limited uses were refused by `record_statBlock` | repaired |

Now 1 of 40. Ocean Spear of the Merfolk: by hand it is a Strength attack, because it is a spear. The numbers fit Intelligence as well and `Ocean Spear` is no weapon of
the tables, so the parser refuses.

The same person wrote the parser and the 40 entries. More independent is `compare.py`: the SRD has the prose of the 485 entries that production has as
structure, and the parser has never seen that structure. **445 are the same**, 8 different, 8 refused because the numbers do not decide or do not fit, 24 not read.
The differences: 5 attacks of lycanthropes and the spell id, which are production's mistakes, below; 2 forms of one spell.

Then all Lean records of the new forms were read against the prose once, one for each shape. That found what the sample had missed: a legendary action that uses an
action or a spell took over an end `at the end of its next turn` that is counted from its own turn, so it lasted one turn too long (Guiding Light four times, Glare). These are refused now.

`perturb.py`: 15,195 changes, a word left out, a number one higher or a sentence more. All added sentences are refused. 374 words and 8 numbers make no difference: `and`, `the`, `a`, `it`
in front of a clause and `makes` in Multiattack, and numbers in what is ignored (days, light).
`mutate.py`: 18 changes of the grammar, all noticed. For 10 of them only the golden forms notice, which say that something changed and not that it is wrong.

## What is only nearly right

* A grapple does not end when the grappler is Incapacitated, dead or too far away, as in `Dnd/Features/Grapple.lean`. 14 entries. They are listed as cut, so no such stat block is `ported`.
* `Until the end of its next turn` on a hit is counted from the monster's own turn. After an Opportunity Attack it is the wrong turn: the paralysis of the Ghast ends with the turn in which the target has
  left its reach. The same holds for five attacks that production has as structure (`EXPIRY` in `kinds/onHit_apply_condition.py`). Here: Ghast, Ettin, Fire Giant.
* One minute from a legendary action ends up to a round early (Blinding Gaze).
* Movement, places, who is in the area, who is an enemy and who sees whom is the caller's business, as everywhere.

## Where it ends

67 entries have a sentence that nobody reads. Nearly every one needs patterns of its own: swallowing (7), splitting, possession, whirlwinds, songs, attached creatures, wounds. A pattern that serves one entry is
a record written by hand with a regular expression in front. The parser is the right tool as long as a pattern serves three entries or more, and that point is reached.
