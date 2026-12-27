# Bounded accepted Second Wind ledger

`accepted-ledgers.mjs` connects this detector to the existing Battle/Duel fold as
`{ reaction, resource }`. Reaction retains its fifth Shield-admission argument;
`onAccepted` retains five arguments. It adds no production rule, runtime state,
API or save field. Final source CI and integration qualification remain separate;
whole resource law6, public-capability readiness and #1380 are not claimed.

`resource-ledger.mjs` keeps one immutable row for one level-1 Fighter's Second
Wind pool. The allowance is independently two and a completed occurrence costs
one (SRD 5.2.1 `classes.md:4794–4800`; Fighter table `4645–4650`). Pending roots and
continuations cost nothing. Every accepted boundary compares the observed balance
with the independently owed balance; turn and round changes grant no credit.
The counter is not derived from healing, a Bonus Action flag or pool deltas.

`secondWindBinding` checks the admitted record contract, then copies only scalar
actor/procedure/pool identities. Its caller must first prove the actual owned
resource and offered procedure match. The pure occurrence input deliberately does
not claim engine acceptance. Missing or ambiguous runtime ownership, an unknown
record, nested/interrupted children and unmatched roots must produce explicit
uncovered evidence in the accepted-history projection, never a guessed debit or a product
crash. TypeErrors here diagnose malformed scalar test inputs, including non-integer
balances, and remain immediate programming errors. Opening and advancement stage
the first discrepancy in frozen `firstMismatch` evidence; later discrepancies
cannot replace it. `assertResourceLedger` throws its LawViolation only at the
candidate commit boundary, after a later refused automatic step can discard the
candidate. Its evidence retains the original expected/actual balance and ordinal.

Run these lightweight checks from the repository root with Node24.22.3:

```sh
pnpm exec node formal/lean-battle-core/oracle/fuzz/resource-ledger.test.mjs
pnpm exec node formal/lean-battle-core/oracle/fuzz/resource-ledger-source-plants.test.mjs
```

The first tests two pure completed occurrences, pending continuation identity,
immutable sibling values, staged earliest mismatch and candidate discard,
explicit commit assertion, ordinary no-credit boundaries, an excess third debit
and balances that the old nonnegative-origin predicates accept. They do not test
Battle/Duel adoption, refusal rollback or opaque-token replay. The second reads
production source without editing or executing it. It checks one scoped branch
per isolated source transform and rejects missing/duplicate matches and stacked
plants. A source match is not branch reach.
The refill transform also checks `combatant.combatantId`: its extracted static
predicate accepts only the requested actor and pool, rejecting a second owner
with the same pool identity. This synthetic predicate control executes no engine
branch and supplies no runtime reach or actor-isolated battle evidence.

`test-support/resource-ledger-second-wind.json` remains an **unexecuted** historical Goblin fixture
with no use-count override, no attacks, no rests and no Tactical Mind. Its string
commands still need actual offered-subject/hole inspection before they count as
engine evidence. A final third attempt is expected to be absent/refused, not a
third accepted use.

The three isolated test-build transforms live in
`test-support/resource-ledger-source-plants.mjs`: no payment, extra credit at
completion and premature own-turn refill. Pool/actor identities must come from a
healthy real fixture. Re-export the named probe from the affected module through
each isolated engine entry and assert its reached count after an actual operation.
The healthy engine and each fault require separate builds. These helpers do not
build anything, mutate returned state, install a callback or counterfeit acceptance.

## Bounded accepted-history integration

The connected fixture is the wounded Fighter1/explicit-team Skeleton setup in
`test-support/resource-engine-cases.mjs`. Admission requires the owner's started
turn, unique current offer, canonical SDK Unit, full procedure/pool ownership,
and no pending/interrupted work or resource override. Transient submission context
distinguishes fresh roots from continuations. Unsupported history suspends the
Resource value permanently without seeding an observed balance. No act, token,
session or Battle reference is retained in the ledger.

`accepted-ledgers.test.mjs` checks the composed scalar boundary.
`resource-engine.test.mjs` needs the owning `ORACLE_ENGINE` bundle, fresh port
generated sheets and `pool.py` setup, under the owning resource wrapper. Its
engine controls passed on the composed candidate:

- Opening2, pending2, paid1, next own start1, second pending1, paid0, later own
  start0 and no third offer; two adopted ordinals, nextOrdinal3.
- Try/commit does not double debit; line/block whole-fold replay agrees.
- Paying discarded siblings leave the parent untouched; invalid die/hole retries
  retain the original live transaction and whole accepted-prefix pointer.
- Each isolated source plant has clean0 → intended Resource assertion1 → same
  plant with only Resource disconnected0 → clean restoration0. Observations are
  expected1 versus actual2/3/2. Refill is reached on the owner's return after a
  real debit, beyond its opening probe. Reaction, Shield and old laws remain on;
  production source hashes are unchanged.

Unchanged Reaction and Shield engine suites also passed through the composition,
including their separate late-refusal and stale-probe controls. Resource-specific
late automatic refusal and accepted stale-probe coverage are not established by
this fixture. Inherited rollback controls do not fill those gaps.

Root owns the shared check queue, independent reviews and exact source/integration
gates. Regeneration follows current CONTRIBUTING conditions; these fixtures do not
create a universal two-regeneration requirement. No full regeneration pair or MCP
play is claimed by these engine checks.

Spell slots, item charges, Tactical Mind, real rests/refunds, higher-level Second
Wind and Legendary Actions remain uncovered. Whole law6 and #1380 remain open.
