# Consilium question 3: build on the rule contract, and how does it meet the real battle?

READ ONLY. Do not edit files, run heavy commands or use git write commands. You answer alone; others get the same question.

## Where the project stands (BEDR, issue #1349)

Goal: Core procedures resolve D&D 5.2.1 rules in game order without knowing about saving, restarts or how play pauses; the right questions, lawful options, single consequences and costs survive a Reaction, a wrong answer and a restart; production readiness is proven by independent Quint model-based tests against production TypeScript and by play over MCP. Production is native and stays native until a cutover is proven. No families are being migrated.

## New evidence

- Contract (rule-contract/README.md): a rule is published data with a lifetime, made of five kinds of statement: give, before, change, after, end. Core alone collects, orders, asks, charges and restores. A question is identified by its cause, not its position.
- Second prototype (prototype/README.md, schema.ts, core.ts, truth.ts, world.ts, identity.ts): 23 of 23 frozen fight scenes, 9 of 10 hard rules (Counterspell, Fireball on several concentrating targets, Fire Shield, Feather Fall, Nick, Sanctuary, Relentless Endurance, Bless with Bane, Rebuke before an extra attack), 24,411 installation orders, 182 restarts in a new process, 40 broken Cores noticed, no rule named in Core. Core has 2,000 lines, twice the first version.
- Vocabulary (vocabulary/README.md): 59 words after 19 rules; a random sample suggests 270-410 for the 246 battle Units of levels 1-5, half of the words used once. The published Surface DSL needs a comparable number for the same Units (169 against 136 on 59 Units).
- An option with a price ("you can Dash as a Bonus Action") is written as a `give` that holds a price and operations. 12 of 63 sampled Units need it. If that is a sixth kind, a condition for rejecting the contract is met.
- Native Runtime plays nearly all the scenes that the OLD fixture Core got wrong (9 of 10 and 16 of 20), but has about 25 errors of its own at levels 1-5, many from stale facts, lost questions and special damage paths.
- Real integration so far: Runtime can pin one selected implementation for a Move's non-hit damage and for a readied Ray of Frost, refuse instead of falling back, and restore by ID. Public MCP plays both. The selected code there is a small callee (non-hit-damage.ts, ordered-hit.ts), not this contract.

## Answer

1. Is an option with a price a `give`, or a sixth kind? Decide, with the reason an outside author would accept, and say what that does to the overturn condition.
2. Is the vocabulary cost acceptable? What does the contract buy over the native reducer if words grow with the rules? Name the one measurement that would show it buys nothing.
3. Build on it, change it, or stop? One verdict.
4. If build: the first slice that connects this contract to the real Battle Runtime and MCP, in one lawful playable scene, without a second owner of state, costs, questions or saves. Which procedure, who owns what, what is data, how the route is pinned, what stays native, and how Quint and the public game would detect that the new Core did not run. Say what must NOT be connected yet.
5. What in Core (2,000 lines) should be deleted, split or moved to Runtime before that slice? What duplicates facts Runtime already owns (HP, conditions, Concentration, sight, turn order)?
6. The strongest counterexample against your plan and the cheap experiment that would falsify it within a day.
7. Which of tonight's native errors should be repaired in native code now, and which are better left as acceptance scenes for the new Core?
   Cite file:line where you read code; mark claims "read in code" or "inferred". Max 1100 words. One recommendation.
