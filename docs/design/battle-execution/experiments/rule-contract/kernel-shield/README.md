# Can Battle Runtime play Shield from its rule file?

**Half of Shield, yes. The other half, no.** On one pinned implementation, the readied Ray of Frost, a kernel of 56 lines reads Shield from [its rule file](../prototype/rules/shield.json) and alone decides whether it answers the hit. The +5 reaches the battle as a value, counts in a later native attack of the same turn and ends at the start of the caster's next turn. The Quint bridges and public games that others wrote for this scene pass with no expectation changed. **"You take no damage from _Magic Missile_" is refused.** Runtime drops the name of a spell before play, so it can't say "this spell", and after the published Shield the darts still hurt. No stop condition of the experiment was met. But the slice needed no law of order and no question of the kernel's own. It shows that Runtime can be the host. It does not show that the kernel is worth having.

**Status.** Battle Runtime, Quint model-based testing (MBT) and public MCP games, all on a laboratory branch. The native route stays the default. Nobody has reviewed this, and I wrote both the code and the new scenes. It makes no claim about production.

## The question

[Step 1](../kernel/README.md) played rules from data against a pretended battle. That battle knew every distance and kept a list of the rules in force. Battle Runtime has neither. Step 2 takes one rule and one pinned implementation and asks whether Runtime itself can be the host.

```text
Runtime, pinned Ray                          the kernel
  12 + 5 = 17 hits Armor Class 10
  opens its one attack-hit window
    Cutting Words of the Bard: native
    Shield: does its rule answer? -------->  attack_hit, target "me": yes
    can it be paid? native
  the player takes Shield
  Reaction spent, Counterspell's window
    the casting stands: what begins? ----->  +5 to Armor Class until the start
                                  <--------  of the defender's next turn
  keeps it as an effect of its own, pays
  native again: does 17 hit 15?
```

The readied Ray hands the rules over together with its pause, in `CoreWaitBinding`. Runtime asks them only in the window which that pause opened. So the rules can't be lost apart from the Ray: without the implementation the release refuses, and a save refuses to open. Nothing falls back to native Shield.

Who has which rule is worked out from the battle at every question. Runtime already keeps a key for castings that don't combine (`spellCombiningKey`), and a rule file is matched to a spell by it. No list is stored.

## Predicted and real edits

The prediction was committed at `4a6161e715`, before any code. Lines are added plus removed, in `packages/battle-runtime/src/`.

| File                                                                                                 | Predicted | Real    |
| ---------------------------------------------------------------------------------------------------- | --------- | ------- |
| `rule-kernel.ts` (new)                                                                               | 90        | 56      |
| `rule-words.ts` (new): the words that Runtime can carry                                              | 100       | 97      |
| `battle-reducer/rule-reactions.ts` (new adapter)                                                     | 100       | 93      |
| `lab1349-paid-owner/rule-ray.ts` (new): reads the file, makes the implementation ID                  | 50        | 55      |
| `lab1349-paid-owner/candidate-ray.ts`                                                                | 20        | 64      |
| `lab1349-paid-owner/candidate-attack-execution.ts`                                                   | 4         | 4       |
| `battle-core-wait.ts`                                                                                | 5         | 19      |
| `battle-reducer/spell-attack-hit-window.ts`                                                          | 3         | 4       |
| `battle-reducer/interrupt-execution.ts`                                                              | 20        | 21      |
| `battle-reducer/reaction-triggered-spells.ts`                                                        | 45        | 35      |
| `battle-reducer/interrupt-lifecycle.ts`                                                              | 5         | 2       |
| `battle-reducer/dispatcher.ts`                                                                       | 5         | 13      |
| `battle-reducer/triggered-reaction-spell-procedures.ts`                                              | 30        | 43      |
| `battle-reducer/reaction-spell-resolution.ts`, `spell-procedure-profiles/triggered-armor-defense.ts` | 80        | 128     |
| Transaction, save format, Armor Class collector                                                      | 0         | 0       |
| **Existing files**                                                                                   | **217**   | **333** |
| **Everything but the kernel, its words and the rule**                                                | **367**   | **481** |

I named every file that had to change. I was wrong about the size of three, and my own sum of "about 320" was wrong too: the rows add up to 367. The largest item only moves code: 128 lines take the payment of a Reaction spell out of Shield's profile. Much of `candidate-ray.ts` is indentation. The largest edit foretold in step 1, `interruptChoices`, took 21 lines, because the pause carries the rules and the transaction need not know them.

`scripts/authored-id-collision-sites.jsonl` changed too. It fingerprints functions that contain the word "command", and four of them were edited. Only fingerprints differ.

## Where did it break?

1. **Not where I feared most.** I expected native Shield to come back when Runtime works out the choices a second time. It would have. But Runtime does that only while another creature in the window is still to be asked, so my first test could not notice it. With the rules taken away at that point every test stayed green. The scene now has two Bards, and with the rules taken away it turns red. Without that control the hole in the test would have stayed.
2. **Magic Missile broke as expected.** See below.
3. **The judges name their implementation.** Their drivers now run once with the Core and once with the rule file. No expectation, model or step changed. They contain no miss, so I added scenes that do.

## The refused half

`spells.md:4914` to `4915`: "Until the start of your next turn, you have a +5 bonus to AC, including against the triggering attack, and you take no damage from _Magic Missile_."

In Runtime the second half is the flag `negatesRepeatedDamageAllocation` on Shield's Armor Class bonus. To set it from the adapter would be to mirror one effect of one spell, which the experiment forbids. The general form is "no damage from this spell". It needs the identity of a spell at the moment of damage. Runtime projects a spell into a procedure and leaves its name behind on purpose; Magic Missile's procedure carries no key to compare. `spellRuleFacts`, which every casting carries, could hold one. But damage by a spell is worked out in ten places besides Magic Missile's own, 14 test files write those facts by hand, and a word that only some spells obey would fail in silence for the others. That isn't small, so I stopped there.

The refusal is open in two ways:

- **A rule file with an unknown word doesn't load.** Whoever publishes it must name each place that Runtime leaves out. A place that Runtime could carry can't be named. For Shield there are two: the negation, and the second statement, which answers the casting of Magic Missile. This route proposes no casting, so native Shield still answers that one.
- **A test records the wrong game.** Three darts after the published Shield deal 6 damage. After native Shield they deal none. The row is called "WRONG".

## Every place where the code knows Shield

| Place                                                 | What it knows                                                                                                                                                                                                           |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rule-ray.ts`                                         | Which file to read, and its two refused places. This is the publication itself                                                                                                                                          |
| `spell-procedure-profiles/triggered-armor-defense.ts` | Native. Turns Shield's Surface record into something that can be cast and paid for. **A rule file without such a native profile could not be cast at all**                                                              |
| `reaction-triggered-spells.ts`                        | Native. Only Reaction spells with an admitted profile are considered. Of the four kinds two carry the key that a rule file is matched by. The other is the damage of Hellish Rebuke, whose effect would still be native |
| `rule-reactions.ts`                                   | Writes `negatesRepeatedDamageAllocation: false`, because the effect requires the field. This is a trace of one spell in the general adapter, although it says "no"                                                      |
| `reaction-spell-routes.ts`                            | Native. Names the reducer route by the profile                                                                                                                                                                          |

The kernel, the words, the adapter and the edits of the window contain neither the name of the spell nor its number.

## What had the pretended host hidden?

- **That there is one window.** The kernel of step 1 asked one creature after another. Runtime offers everything at once and native Reactions stand beside published ones. `ask`, `pay`, `canPay` and the loop of `before` fell away, and with them every law of order. Of 649 lines 56 were needed.
- **That a rule is several offers.** The defender may cast Shield from a slot or from Magic Initiate. The pretended host had one price. Runtime asks the kernel once for each way to pay.
- **That names must be matched.** There a rule simply was on a creature. Runtime can match only what kept a key, and most procedures kept none.
- **That offers are worked out twice, and the effect a third time.** Each needs the rules again, also after a restart.
- **That paying and beginning were one step natively.** They had to be separated before a value could take the place of Shield's own effect.

Two fears did not come true. No condition was needed, so `holds` was not tested at all. And no position was asked for.

## What ran?

**The full set ran at `30e0f1d8e0`. It is being repeated at the last commit of the code, `d4b7c8930d`.** Between the two one local name in `reaction-triggered-spells.ts` came back, because the complexity check knows a function by it, and one fingerprint changed. Nothing else in `packages/` differs.

| Check                                                                                                                                                                                       | Result                                                                                                                                                 | Where                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| Quint: all ten drivers that play a pinned readied Ray, four traces each. The older judges run on the rule file and on the Core                                                              | 61 of 61. The base has 48 of 48                                                                                                                        | `/srv/logs/1349-claude-ks-f1-mbt`                  |
| Public games on both surfaces, on the rule file and on the Core: the older judge, a miss, and Shield with two later native attacks                                                          | 12 of 12                                                                                                                                               | `/srv/logs/1349-claude-ks-f1-mutants`, part `none` |
| Battle Runtime: Counterspell with either save, Cutting Words before and after Shield, Reaction spent, no slot, unseen attacker, another or no implementation, a restart in the same process | 24 of 24                                                                                                                                               | The same run                                       |
| The base `d59cf9c8e3`                                                                                                                                                                       | 317 Runtime, 70 public and 48 Quint tests pass. Three static checks are red there already: table facts, import ownership, the inventory of MBT scripts | `/srv/logs/1349-claude-ks-base2-*`                 |

**Controls**, all in `/srv/logs/1349-claude-ks-f1-mutants`:

| Broken                                                    | Quint                               | Public                            | Runtime |
| --------------------------------------------------------- | ----------------------------------- | --------------------------------- | ------- |
| The published Shield gives 1 and not 5                    | 5 red, among them both older judges | 4 red, among them the older judge | 8 red   |
| Shield is offered on a miss                               | 2 red, new scenes only              | 4 red, new scenes only            | 2 red   |
| At the second question Runtime has no rules               | **Green**                           | **Green**                         | 1 red   |
| The casting begins native Shield's effect, not the rule's | **Green**                           | **Green**                         | 2 red   |

The older judges contain no miss, so they stay green when Shield is offered on one. That mutant is made in `ordered-hit.ts`. The kernel is never asked about a miss, so it can't offer one by itself. The last two rows show what Quint and the public games can't see here: native Shield does the same as the published one, so only a changed rule file tells them apart.

**A new process for every question.** On both surfaces the public game was played with ten processes, one for each input. After each of them a server without the implementation tried to open the save. It is refused from the release of the Ray until the turn's own act ends, and opens before and after. 2 of 2 alone, in this container, at `4ee4e6d95e`. A first form with 19 processes ran out of its 600 seconds under load, so that run is no result.

**Static checks.** Both typechecks with the save codec, `circular`, the authored-ID check, test support, Quint inventory and driver closure pass at `30e0f1d8e0`. Complexity was red there through the lost name and passes at `d4b7c8930d`. Table facts, import ownership and the script inventory are red exactly as on the base, on the same lines and files.

**Not yet seen:** the 13 public test files of the readied Ray together, on this code. On the base they pass.

## What will the next rule cost?

Another spell like Shield (a Reaction to a hit that changes Armor Class until a turn starts) should be a file and one line of publication, if it has a native profile that keeps its key. The [Surface](../../../../../../packages/surface) has no second one, so this is untested.

**Uncanny Dodge needs more than a file.** I did not start it. Beyond the data it needs:

1. **An identity.** A class feature is a `unitFeature` procedure with `source: "intrinsic"`. Nothing in the battle says which feature it is, so a rule file can't be matched to it. Step 1 did not see this. Runtime must keep a key when it admits the feature, which changes the save.
2. **Words**: a rule that is no spell, `after` an attack hit, `if` with `sees`, the price "reaction" alone, `this_attack`, and half damage from it.
3. **The kernel**: a condition whose answer can be "the table has to state it", and a change that lasts one attack.
4. **`reactionRollOrDamageReductionChoices`** must leave published reductions out, as the reaction spells now do. It is called in two places. The second, in `resolveAdmittedInterruptModifier`, looks the chosen reduction up again and would find the native one.
5. **An offer that is no casting.** Published offers are built as spells today. A reduction is a `reactionModifier` with its own way of paying.
6. **The refusals of any reduction on a readied spell**: `readiedSpellReplayRejectsDamageReduction` in `interrupt-lifecycle.ts`, and `defend` and `prepareCoreAttack` in `candidate-ray.ts`. The native release keeps its own.
7. **`damageRollAnswer`** has to halve before the target's own adjustments.
8. **Sight**: the choice must ask for the facts, and the answer must be checked, as `reactionSightIssue` does natively.

Items 1, 2, 3 and 5 are general words and would serve later rules. Freeze them before the file is added, or the measure "only data changed" means nothing.

## What does this not settle?

- **Whether the kernel buys anything.** What it does here is one comparison of a pattern with an event. The gains that step 1 found, fewer questions about order and one collector, did not occur.
- **Conditions.** `holds` is still the operation to watch.
- **The whole of Shield.** A player would lose a sentence of the spell.
- **The ID.** It holds a digest of the kernel, its words and the rule file. A change of the adapter or of `candidate-ray.ts` does not change it.

**My reading for the next step.** The boundary holds, so the experiment need not stop. But the cost that matters is not in the kernel. It is that Runtime forgets which rule a procedure came from. I would settle that first, because Magic Missile and Uncanny Dodge both failed on it.

## Reproduce

```sh
cd packages/battle-runtime
pnpm exec vitest run src/lab1349-paid-owner/rule-ray.test.ts
QUINT_SEED=1349 MBT_TRACES=1 pnpm exec vitest run src/ready-ray-shield-later-attack.mbt.test.ts \
  src/touch-ready-ray-shield.mbt.test.ts src/tactical-shift-core-return.mbt.test.ts -t Shield
cd ../mcp
pnpm exec vitest run src/ready-ray-shield-public.test.ts src/rule-ray-shield-public.test.ts
```
