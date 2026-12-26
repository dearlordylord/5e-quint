# Dodge and Reckless Attack qualification

This standalone fixture checks one supported Advantage/Disadvantage combination
through real offered engine actions and accepted transactions. Its actors are
synthetic sheets constructed by the oracle's existing test SDK. It does not test
public character creation or MCP play.

From the repository root, with Node 24 and frozen pnpm dependencies installed:

```sh
pnpm exec bash formal/lean-battle-core/oracle/setup-ts.sh
pnpm exec python3 formal/lean-battle-core/tools/port/port.py --generate
export ORACLE_ENGINE="$PWD/formal/lean-battle-core/oracle/.engine/engine.mjs"
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-broad-workspace-lock.sh \
  pnpm exec node formal/lean-battle-core/oracle/fuzz/opposed-sources-engine.test.mjs
```

Run setup under the same resource lock when sharing the machine. The test needs
the generated sheets and a bundle of the source tree being qualified. A matching
commit label alone does not establish matching dirty source or dependencies.

The four controls are plain, Dodge only, Reckless only, and both. Their expected
roll shapes follow the accepted Dodge action and the legal activation selected
in the submitted roll. They are not calculated from the engine's roll-mode
fields. The initial opposed question legitimately names baseline Disadvantage;
the selected Reckless activation then requires a single d20. The accepted fill
and the committed ongoing feature occurrence establish that activation happened.

The chosen Strength 16 is synthetic fixture data: its modifier is +3 and the
level 2 proficiency bonus is +2. The Strength longsword attack is therefore +5.
Against the Fighter's Chain Mail AC 16, single 12 hits and die 1 plus Strength 3
deals 4 damage, reducing HP 12 to 8. The one-sided pair 2/18 hits with Advantage
and misses with Disadvantage. These expectations come from the rule and chosen
inputs, not the engine's damage calculator.

The local SRD passages are `classes.md:272` (Reckless Attack),
`rules-glossary.md:752` (Dodge), and `playing-the-game.md:400-409` (two dice and
cancellation), under `.references/srd-5.2.1/`. The fixture keeps both creatures
healthy, mobile, visible, and in ordinary melee reach; it does not qualify the
exceptions for Incapacitated, zero Speed, unseen attackers or other sources.

Six wrong shapes are submitted directly through the real transaction API,
bypassing the adapter's roll-shape validation. Each must be refused without
changing the pending session, then recover with the legal shape. Plain rolls
have no such refusal requirement: without a mechanical source the engine allows
the table to supply circumstances. Fresh direct-fill replay compares accepted
operations and final observations; forked recovery cannot spend the source
battle's action.

The test facade calls the real engine and confirms accepted Dodge set its flag
before deleting only that flag from the returned session. Subsequent real
source collection then loses Dodge: the expected single d20 is refused while an
unopposed advantaged pair is accepted. The independent acceptance check must
report this planted source omission. A later healthy replay must still agree.

This file is not invoked by `pnpm test:formal-laws` or the existing fuzz wrapper.
To make it canonical, a later coordinated change can invoke the standalone test
after the wrapper has built the engine and generated sheets. That integration
is separate from this additive fixture. No new CI coverage is claimed here.

The existing adapter's Reckless roll-shape calculation replaces its baseline
Dodge mode, so its ordinary `d20` command currently cannot replay this opposed
single-d20 sequence; [#1576](https://github.com/dearlordylord/5e-quint/issues/1576)
tracks that repair. This fixture uses direct fills and makes no adapter replay
claim. The existing random law 5 check still derives its sources from the same
engine question. A general independent source ledger, other source combinations,
and whole #1380 remain unfinished.
