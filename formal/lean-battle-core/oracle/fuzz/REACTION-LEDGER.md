# Accepted Reactions: bounded law4 check

The ordinary Duel installs an immutable Reaction ledger on its Battle. Each
accepted engine operation borrows the previous offered mechanical frontier,
submitted operation, before/after states and returned frontier. Only its small
fold result survives. Rollback restores the prior value; forks share an immutable
prefix; Duel publishes only its adopted candidate. Existing laws and the positional
onAccepted callback remain in place.

An offered and uniquely matched accepted OA resolve spends one allowance, even
on a miss and before a later roll. A decline, refusal, replayed fill or ordinary
child/parent continuation spends none. A proven own turn start resets the ordinary
allowance to one. Marilith resets to one at every proven start. A pending actor
change or repeated root-state hole grants nothing. One returned operation that
combines a reset and that responder's Reaction cannot establish their order and
is reported uncovered.

The independent allowance comes from SRD5.2.1 playing-the-game Reactions and
Opportunity Attacks, and monsters-A-Z Marilith's Reactive. Supported ordinary
profiles are the twelve character classes and the explicit monster list in
reaction-ledger.mjs. Other monsters, including Hydra's Reactive Heads, are outside
this first ledger. Commanded payments, reaction modifiers, other spells, readied actions,
failed-save Reaction rerolls and forced Reaction movement are uncovered paths.
Classification comes from the sheet or submitted/ offered structured payment,
never from a disagreeing availability flag. An unexplained flag disagreement is a
finding; the first finding cannot be cleared by a later classification.

Retaliation is bounded to a level10+ Berserker with a longsword (SRD classes,
Retaliation: a damaging creature within5ft; playing-the-game Reach:5ft). The
controlled fixtures choose a genuine offered Retaliation with empty initial fills,
then answer its later fixed-target hole at5 or10ft. Five keeps the debit, even
on a miss. Ten requires child closure before an attack roll and restores exactly
the responder. This does not model a generated displacement or all refund causes.

## Run

Prepared Shield is additionally counted for an ordinary Wizard5 using a level1
spellcasting slot against an attack hit (SRD spells, Shield). The adapter copies
the canonical Shield Unit's admitted procedure, prepared access, class and slot
identity. The fold requires a unique complete issued choice in the attack-hit
frame and an exact accepted selection. It spends the existing independent
allowance at resolve, including a result that still asks for the parent attack's
damage. A later parent answer never spends it again. A hit of another creature's
Reaction attack, such as an Opportunity Attack, counts the same. Spell slots, AC and
reactionAvailable are observed consequences, never the source of that expectation.

Higher slots, pact/free/item/stat-block access, other levels/classes, Magic Missile,
commanded casting and Counterspell remain uncovered. The bounded engine fixture
has no Shield-leaf question; its critical-hit question belongs to the parent
attack. It does not qualify a general multiple-question Shield procedure, refunds,
all spell payments, public MCP play or a random campaign.

From the repository root, after a frozen dependency install:

```sh
export ORACLE_ENGINE="$PWD/formal/lean-battle-core/oracle/.engine/engine.mjs"
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm exec bash formal/lean-battle-core/oracle/setup-ts.sh
with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm exec python3 formal/lean-battle-core/tools/port/port.py --generate
with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm exec node formal/lean-battle-core/oracle/fuzz/reaction-ledger.test.mjs
with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm exec node formal/lean-battle-core/oracle/fuzz/reaction-engine.test.mjs
with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm exec node formal/lean-battle-core/oracle/fuzz/shield-ledger.test.mjs
with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm exec node formal/lean-battle-core/oracle/fuzz/shield-engine.test.mjs
```

The real-engine check covers OA miss/hit/resumption, own start and Marilith,
decline then resolve, invalid-fill recovery, automatic-refusal rollback, stale-act
probe restoration, pending-child sibling isolation, line/block replay, proposal
versus adoption, nested OA/Retaliation and the controlled5/10ft continuation.
It also creates four isolated engine bundles through esbuild's in-memory source
loader: missing OA debit, a second OA with unchanged false flag, missing refund
and spurious refund after a legal later target answer. Every plant requires one
source match, its actual executed branch and an accepted offered operation through
Duel.commit. In particular the missing debit is checked at the accepted pending
answer, before an incorrect engine can reoffer the same movement indefinitely.

Each plant fails the Reaction law with the ledger, passes with the new fold
disconnected and all old predicates retained, and makes the new expected-finding
assertion fail when disconnected. The source-off child is deliberately exit1;
setup errors do not count. Logs, hashes, actual exits and reached observations stay
in a unique oracle/.engine/reactions-* directory (about 50 MB a run, which
nothing removes). Production source bytes are
checked before/after; source variants never edit them or clone opaque sessions.

The Shield engine check retains complete raw operations and result tags in
`.engine/shield-*/`. It checks settled and pending-parent payment, decline,
wrong-answer recovery on the original transaction, late automatic-refusal rollback,
stale accepted-probe restoration, forks before and after Shield, discarded and
adopted branches, line/block replay, own-start reset and a real higher-slot exclusion.
An isolated in-memory plant omits only the admitted Shield Reaction debit while
preserving slot payment, effect and parent resumption. It must fail the new law;
the same plant with only Shield classification disabled must pass while old laws
and Opportunity Attack coverage stay enabled. The check then reruns the clean
engine and verifies production source bytes were unchanged.

`pnpm test:formal-engine-controls` runs the four checks in separate Node processes.
The separate nightly controls job runs that route and retains its logs; it keeps
`.engine/reactions-*` and `.engine/shield-*` only when it fails or is cancelled.

For generated encounter prefixes, create oracle/fuzz/.work, run pool.py with its
pool.json path there, then run reaction-generated.mjs FIRST LAST COMMANDS under
the same resource wrapper and ORACLE_ENGINE. It uses the existing Dice, roster,
Player and ordinary Duel.step. Its receipt retains adopted inputs and findings.
This measurement is not the supervised fuzz campaign or its completion threshold.

## What the numbers mean

- views: accepted engine views on the finally adopted branch, including ordinary
  continuations; not internal writes or constructor work.
- resolves / declines: explicit accepted interrupt decisions. Resolves include
  unqualified profiles and payments and therefore exceed qualified debits.
- debits: accepted uniquely matched decisions checked against a supported
  independent allowance. These are decisions, not battles or damage applications.
- resets: supported responder rows reset on evidenced starts; one turn can reset
  its actor and Marilith, so this is not a count of distinct turn boundaries.
- refunds: qualified later10ft Retaliation decisions restored after child closure.
- uncovered: profile/payment/boundary classification observations, not a count of
  resource uses. Only a later independently evidenced reset can restore a payment-
  uncertain row to its known profile.

The ordinal belongs to explicit decisions on the chosen branch, including
declines. It is not a global ID and replay fills are never scanned to create it.
Hidden double writes, an entire spend/refund inside one returned state, unexposed
refund causes and unclassified profiles remain gaps. The ledger does not check
that an Incapacitated creature takes no Reaction. The older Reaction law of
`laws.mjs` runs first and reports, in its own words, an early return that it sees. Generated prefixes show only
the paths and supported debits they actually reach. No result here establishes
all law4, whole #1380, Lean agreement, a completed battle or public MCP play.
