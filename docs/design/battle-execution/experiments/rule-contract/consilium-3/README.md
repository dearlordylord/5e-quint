# Do we build on the rule contract, and where does it meet the real battle?

Fable, Gemini Neon and Astra answered [one question](question.md) separately ([Fable](fable.md), [Neon](neon.md), [Astra](astra.md)). This time all three saw the code. All three say: build, narrowly, and not with the prototype as it is.

**Decision.** The prototype's Core is a second game with its own creatures, turns, costs and saves. Only a kernel may meet Battle Runtime. Given an event and the rules in force, the kernel says who may answer, at what price, in what order, and which question that is. It holds no state and writes nothing. Runtime keeps Hit Points, Armor Class, Reactions, slots, sight, turn order, accepted answers, the open question and the save. The first scene is a readied Ray of Frost, because it already runs through a pinned implementation on both MCP surfaces.

## The sixth kind

"You can Dash as a Bonus Action" was written as a `give` that holds a price and operations. Astra accepts that. Fable and Neon do not: every other `give` is a fact, and this one is something a player starts. The coordinator sides with the two. It becomes a sixth statement, `can`.

**The condition "a sixth kind of statement" for rejecting the contract is therefore met as it was written.** The count of five came from five rules that all react to something; none is an action a player chooses. The condition is replaced by what it stood for. The contract fails if a new kind of statement needs a new moment in play, a new law of order or a new way to identify a question. `can` needs none of them.

## The first slice, in this order

1. **The kernel alone**, against a pretended host. It fails if fewer than a third of the law scenes pass with the host owning the state, or if the host needs more than 15 operations.
2. **Shield from data** on the pinned readied Ray. The existing Quint bridge and public games for Shield on this route were written earlier by others and are the judges. The hardest point is Neon's counterexample: Shield's +5 must still count in a later _native_ attack that turn, without the adapter naming Shield.
3. **Uncanny Dodge by adding only data**, beside Shield, in one fight. This measures what the contract is for: how much code outside the rule must change for the next rule.

Fable and Neon proposed Shield first, Astra Uncanny Dodge. Shield comes first because its judges already exist and because it is the case that can break the boundary.

**Proof that the new code ran.** Without the implementation play refuses. A kernel that offers Shield on a miss, and a rule file with +1 instead of +5, must each turn the Quint bridge and the public game red.

**Not now:** casting and Counterspell, several targets, movement, falling, Concentration, options, the end of a turn, a Surface compiler, any family, production.

## Result of step 1

[The kernel](../kernel/README.md) passes the test as fixed: 37 of 37 law scenes and 13 host operations. The pass is weak. If each condition and price passed through counts as an operation there are 25, over the limit. The pretended host also knew every distance and kept a list of the rules in force, and Runtime has neither. The coordinator keeps the count that was fixed in advance and goes on to step 2, because only a real host can answer the two open points. Two limits are added. If Runtime needs a list of rules in force that must be kept in step with its own state, or if `holds` needs positions, the slice stops there. Runtime keeps its one window for Shield and Uncanny Dodge; choosing one of them declines the other.

## What would stop this

- The kernel fails step 1. Then repair native code and drop the contract.
- The adapter must name a rule, mirror a native effect per spell, rebuild the history of native Reactions or keep a second pending question.
- After step 3, new randomly drawn Units need changes to the laws of order, identity or payment as often as native code would.

## Native errors

Stale facts, lost questions and dead ends are repaired in native code now, because Runtime owns them under either design. Orders between simultaneous responders and special damage paths are also frozen as acceptance scenes for the kernel.
