# Why does the native Ray answer after Shield?

A battle can give the release of a readied spell to a selected implementation. The rule is the one [decided for a Move](../scoped-non-hit/opportunity-attack-fallback/consilium/README.md): an implementation once selected applies its step or refuses it, and no other one takes its place. This did not hold after a Reaction inside the release. It holds since `45dbf99f31`, with [one refusal that should be play](#what-is-still-refused). The setting is research that is off by default. Production selects nothing.

## What the registry is for

The spell execution registry turns a procedure into its execution. It guarantees three things:

- one entry. Reducer code calls `executionFor(...)` and nothing else, and `check:battle-runtime-import-ownership` holds it to that;
- one execution for each declared procedure, which the types make complete;
- a snapshot that the runtime made from the returned state, not one that the execution reports.

Since `71b659c56d` the dispatcher called `route.resolve(...)` itself. The check has been red since then. The loss was not the snapshot: the session makes a new one, so a player cannot see that. The loss was the single entry. The dispatcher looked for the selected route on one way into a release. The other way did not look.

## The counterexample

The mover has 22 HP and AC 13. The spikes deal 2 + 2. A Wizard then releases _Ray of Frost_ at a roll of 13, which hits. The selected implementation makes every step up to here and refuses every later one. The mover is offered _Shield_: `.references/srd-5.2.1/spells.md:4915` gives it "bonus to AC, including against the triggering attack". The next step belongs to the Ray, so only a refusal is right.

| Answer to Shield | Before the repair                                                      | Now                        |
| ---------------- | ---------------------------------------------------------------------- | -------------------------- |
| Declined         | implementation not asked; the native release asks for the damage       | refused, Shield open again |
| Used, AC 18      | implementation not asked; the native release misses and spends the Ray | refused, Shield open again |

```text
Release selected: the checkpoint keeps the route ID
  first step            active interrupt        looked at the ID      selected
  hit                   Shield window opens and closes
  release goes on       replay continuation     did not look          native
  next answer           active interrupt        looked at the ID      selected
```

An implementation can be of two kinds, and only one shows the fault. One that waits for its own window (`resolveCoreReadiedSpell`) goes on by itself when the window closes. One that leaves the runtime to replay the release is replaced. Earlier tests used the first kind, or an implementation that opens no window at the hit (`resolveCandidateReadiedSpell`).

## The repair

The dispatcher has one function that every resolution passes. There it reads from the battle whether a checkpoint gave this subject to an implementation. If so, it asks the registry: `executionFor({ checkpoint, route }).resolve(...)`. The registry compares the route with the ID in the checkpoint, calls it, or refuses with "The selected procedure route is unavailable." The separate branch for the active interrupt is gone.

Because the ID is read from the battle, a caller that forgets the route gets a refusal and never the native release. Inside the dispatcher the route is also a required value, so a continuation that omits it does not compile. The callers outside it (`battle-execution-composition.ts`, `battle-session-execution.ts`, `battle-runtime-transaction.ts`) still pass it as an optional value. There the refusal is the only guard.

`executionFor` takes the selected release as a second kind of request. A new method on the registry would have needed new entries in the public operation accounting of `mcp`, for something that no tool offers.

## What is tested

`packages/battle-runtime/src/selected-release-route.test.ts`, Battle Runtime layer. The expected HP were written by hand before the first run. The order of the questions was read from a first run on the code before the repair, where native play and both kinds gave the same order.

- Five scenes, each with both kinds of implementation except for [the last](#what-is-still-refused): directly after the spikes, after a declined Opportunity Attack, at the damage of an Opportunity Attack, against Shield, and with a second Ray at the hit of the first. A second Ray at the damage of the first makes depth two.
- Each game is played live, with a restore before every answer of the first Ray, and with one before every answer of the second.
- At every step that asks the implementation it refuses once, live and after a restore. The question stays open, nothing is spent, and the same answer is taken later.
- No save opens without the implementation. Native play gives the same numbers.

On the dispatcher before the repair 80 of the 179 cases of the first version (`7b7f7687ef`) fail, all with the replayed kind. The version at `a5c5a5570e` has 190 cases, and all pass.

Controls, each a change to the dispatcher at `a5c5a5570e`:

| Change                                                       | Result                                                                                  |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| Call the route directly again                                | the ownership check fails and names `dispatcher.ts`                                     |
| Lose the route in the replay continuation                    | 87 of 190 cases fail, among them "directly after the spikes, live: it makes every step" |
| The same, and let a missing route pass to the native release | 135 of 190 cases fail                                                                   |
| Omit the route in one call that builds a continuation        | does not compile (TS2554)                                                               |

Other runs at `a5c5a5570e`. The Runtime ones ran in the container, the MBT ones on the server.

- Battle Runtime: 109 files with the 30 of the earlier qualification, the Move route files and the files about readied spells. 2,816 of 2,817 cases pass. The failure is `casting-reactions.test.ts`, "each open once when a spell released at the casting hits first".
- Quint MBT: all 9 files that use a selected route or a readied spell, 48 cases.
- Public MCP: 44 files, 480 of 482 cases, and `move-selection-public.test.ts` of `claude/1349-move-mcp`, 18 cases. The two failures are `countercharm-play.test.ts`, "keeps the new roll when the save's Disadvantage ends in the Reaction window".
- Types of `battle-runtime` and of `mcp` with its codec, import ownership, circular imports, complexity, table facts, authored-ID dispatch: green.

The three failures are at `5155aac409` too. The record on `claude/1349-baseline-suite` calls them stale expectations: the tests do not count the Shield that a readied Ray now offers.

## What is still refused

A transaction remembers one selected release. If a second selected Ray is released at the hit of a replayed first Ray, the second displaces the first. When the second is done, the first has nobody left. Its Shield answer is refused, and the window cannot be closed. Before the repair the native release answered here. If Shield was declined, the roll of the damage was then refused for the same missing route, and that game did not end either. If Shield was used, the native miss ended it, which is the fault above.

The implementation that waits is not affected. No replayed implementation exists outside the test.

The cause is in `battle-runtime-transaction.ts`: the child's route replaces the parent's. A disposable patch ([enclosing-route.patch](enclosing-route.patch)) lets a route keep the one it interrupted. With it the nested scene plays to its end for both kinds, live and restored. Only the four cases that hold today's refusal fail, and nine other files with selected routes stay green. The patch is a proposal. It changes the transaction, which was outside this repair, and nobody has reviewed it.

## Next

Decide whether a route keeps the one it interrupted. If so, apply the patch, remove the four cases, and make the route a required value in the three callers outside the dispatcher.
