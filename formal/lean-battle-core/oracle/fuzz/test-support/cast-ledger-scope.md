# Bounded Bless occurrence ledger: integration still pending

`../cast-ledger.mjs` is an immutable pure model of one caster, one selected
Bless procedure and one target per completed cast. Its ordinals come from
explicit accepted root facts. Payload references witness cleanup; they never
establish that casting was accepted. Unknown or interrupted roots increment
`uncovered`; they do not receive supported-cast credit. The first mismatch is
retained across later observations.

`../cast-ledger.test.mjs` exercises normalized inputs only. It does not establish
that any adapter can currently produce those inputs. In particular `offered`,
`noPriorPending`, `rootKey`, `matchingHole` and `settledRoot` are obligations of
future transport, not facts inferred by this model. A compound accepted
operation may need to emit ordered root/targets/completion facts. No adapter or
Duel currently imports this module, and no new observer lifecycle is installed.

`../cast-ledger-healthy-diagnostic.mjs` drives the landed engine through real
Battle submissions, genuine turns, a same-selected-subject A-to-B Bless recast
and an actually offered End Concentration. It records actual offered subjects,
returned pending frontiers and state payloads. Explicit distinct fixture teams
avoid the current adapter volunteering known-willing facts that Bless does not
ask for. Bless permits any creatures; no hostility rule is being added.
This workaround does not qualify the friendly-target Bless path. The initial
equal/undefined-team attempt genuinely refused the unasked willingness fact;
the refusal is preserved separately from the successful distinct-team run.
The diagnostic does not attach the ledger or an acceptance observer. It is
neither a planted-engine negative nor an MCP capability play.

The SRD authorities are `rules-glossary.md:451` Concentration (another
Concentration effect ends the former when casting starts, voluntary ending
needs no action) and `spells.md:800` Bless (Action, range 30 feet, up to three
targets, Concentration up to one minute). This bounded no-interruption fixture
checks completed casts, not universal start-of-casting timing. The adapter
supplies requested spatial facts; this model introduces no numerical rule.

Next: after law4 actually lands and root hands over shared files, inspect its
final acceptedFold contract and compose one immutable value beside Reaction.
Qualify actual root/target/completion binding, failed-transaction rollback,
forks, losing candidates, stale acceptance probes and replay. Then qualify
old-A retention and no-op accepted ending engine plants, including fold-off
contrasts, plus ordinary orphan cleanup. Keep all old laws enabled. Obtain
independent reviews and required generators/checks on the final frozen source.

Areas, objects, light, summons, interrupted casts, damage/incapacitation endings,
general spell coverage and universal law2 remain uncovered. The pure model and
healthy diagnostic alone do not qualify #1380 law2.
