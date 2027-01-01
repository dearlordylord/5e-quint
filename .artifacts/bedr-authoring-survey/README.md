# What must an author know after a procedure returns?

**Keep the result, the earlier choice and the current observation distinguishable.** A caller can then decide which consequence it owes. The evidence concerns the information available to the caller. Both native code and a shared return mechanism could supply it.

Run from the repository root with pnpm, Node and dhall-to-json on PATH.

```sh
pnpm exec node .artifacts/bedr-authoring-survey/check.mjs --trace
```

I used Node 26.13.1 and dhall-to-json 1.7.12 at 13e1a50be7. The [Echo probe](../bedr-authoring-level3/README.md) still ran there. Its adapter already handles choosing, paying, scheduling and repeating on matching dice. Here the question is what a subsequent decision can observe. This is a throwaway experiment outside Surface, admission and battle execution. No production coverage or Quint parity follows.

## Where does a decision lose information?

[Rules](rules.dhall) take typed records and return lists of next-step labels. [Cases](cases.mjs) specifies the expected labels by hand. Each row contains the expectation, result, current observation, retained context and origin, omitting unused trailing fields. The [driver](check.mjs) evaluates the functions in Dhall and then groups examples of the same rule by the inputs that remain visible. A conflict means two identical visible inputs need different answers. Changing the packaging of facts changes these counts.

| Visible inputs                                          | Clauses with a conflict in 62 observations |
| ------------------------------------------------------- | ------------------------------------------ |
| Selected result record                                  | 9 of 24                                    |
| Add current observations                                | 6 of 24                                    |
| Also retain earlier context                             | 1 of 24, Turn Undead                       |
| Also identify the damage source                         | 0 of 24                                    |
| Keep everything but replace the Orb dice with their sum | 1 of 24, Chromatic Orb                     |

The sample deliberately includes difficult pairs. It gives no estimate of how many rules a language covers. A result can already contain rich facts, such as whether movement entered a radius. A fixture can also hide substantial work, such as deciding that a trigger matched. Zero conflicts only describes the listed examples.

- **Trip.** On a Large or smaller target, the same completed hit calls for a Dexterity save if this hit paid for Trip. Payment on a different hit buys nothing here. Echo already models this obligation. A caller can carry it in its continuation.
- **Dissonant Whispers.** The same four damage can follow either save outcome. Keep the outcome and check Reaction availability at the decision. The probe places this decision after damage. The sentence alone does not specify a general checkpoint protocol.
- **Turn Undead.** Four damage can end the effect or leave it active. The exception belongs to the Sear Undead contribution from this use. A changed use ID is an adversarial binding check. This does not establish that two such effects can coexist. The source flag assumes someone has already resolved the authored relationship. It does not test catalog linking.
- **Chromatic Orb.** Both 2,5,2 and 2,3,4 total nine. Only the first permits the leap. A source-specific pair bit suffices for this decision. The author need not receive the whole roll history.

## Can the author supply the branch as data?

[Three decisions](decisions.dhall) use two or three Boolean facts each. [Tables](tables.dhall) evaluates every combination at build time. The JSON contains the fact selectors and possible next steps. The driver serializes the table with the earlier binding, reads it back, then supplies the result and current observations. All 11 decisions match the fixture. Overwriting the retained binding with a constant breaks one example per rule. The interpreter reads selectors. It never sees a Unit name.

A [synthetic fourth rule](tables.dhall) combines payment on this hit with Reaction availability. After damage, request movement if the Reaction is available and a Dexterity save otherwise. A different hit gets neither. The same saved value produces all three branches with the same reader. This is the new composition the author could supply without changing that reader.

The price is a table with 2^n leaves for n Boolean inputs. Its selector order is manual. The type checker cannot detect two swapped Boolean inputs. The reader assumes trusted, correctly scoped records, uses numbers for occurrence IDs and emits labels. It supplies no authorization, targeting, execution, consumption, replay protection or battle restoration. For example, damageCasterByAmountTaken leaves the amount and recipient to an executor. Most of the 24 clauses only run as functions applied to concrete inputs in Dhall. Only the three above and the synthetic example have a data representation here.

**Next experiment.** In an existing BEDR comparison, restore a paid hit after a nested action and vary the current observation while keeping the payment fixed. Then switch just the hit identity. Ask whether the caller can issue the correct next request exactly once without inspecting replay history. Compare the same observations on both implementations. Defer a general table format or a new language until a second author actually needs one.

## Scope of each example

Line numbers refer to the local [SRD 5.2.1](../../.references/srd-5.2.1/). Assume all unrelated prerequisites, resources, legal targets and timing windows. Offers stop before the player's choice. Labels for modifiers omit duration and stacking. List order records the fixture's output convention.

| Source                | Name                 | Decision sampled                                           |
| --------------------- | -------------------- | ---------------------------------------------------------- |
| spells.md 1060–1062   | Command, Approach    | End turn on entering five feet                             |
| spells.md 1845        | Dissonant Whispers   | Require Reaction movement after failed save if available   |
| spells.md 977–981     | Chromatic Orb        | First leap with three dice and a legal new target          |
| spells.md 5020–5022   | Sleep                | Second save only, while effect persists                    |
| spells.md 4163        | Polymorph            | End at zero temporary HP                                   |
| spells.md 5880–5882   | Warding Bond         | Trigger damage to caster on damage taken                   |
| spells.md 1329–1333   | Contingency          | Trigger already adjudicated, release once then end         |
| spells.md 3129–3134   | Hellish Rebuke       | Offer against visible damaging creature within range       |
| classes.md 310        | Forceful Blow        | Offer movement after push, with premature offer as control |
| classes.md 315        | Relentless Rage      | Already eligible and chose the save, replace HP on success |
| classes.md 1745       | Peerless Skill       | Spend only if modified test succeeds                       |
| classes.md 2225, 2237 | Turn Undead          | Early end from damage with Sear exception                  |
| classes.md 5178–5180  | Deflect Attacks      | Offer redirection at zero remaining damage                 |
| classes.md 5200       | Stunning Strike      | Both branches of the Constitution save                     |
| classes.md 7073–7081  | Cunning Strike, Trip | Require save after paid damage on eligible size            |
| classes.md 9747       | Dark One's Blessing  | Enemy drops to zero, distinguish who did it and distance   |
| equipment.md 98       | Cleave               | Offer second attack after melee hit if unused this turn    |
| equipment.md 100      | Graze                | Offer damage on miss                                       |
| equipment.md 104      | Push                 | Offer push on hit against eligible size                    |
| equipment.md 106      | Sap                  | Schedule next-roll disadvantage on hit                     |
| equipment.md 108      | Slow                 | Offer speed reduction on damaging hit                      |
| equipment.md 110      | Topple               | Offer Constitution save on hit                             |
| equipment.md 1542     | Manacles             | Bind eligible target after successful check                |
| feats.md 49           | Savage Attacker      | Offer two weapon damage rolls on hit if unused this turn   |
