# Contributing

## When A Capability Is Ready

A capability is ready when the table has played it itself. The table is whoever
runs the game, a person or an AI host.

Played means through the MCP tools, on both tool surfaces, from the act the
tools offer to its last consequence: `end_battle` for a battle, the changed
sheet for a character. The play answers what the tools ask and volunteers no
fact that they don't ask for. A capability that needs a direct call, a prepared
draft or a volunteered fact isn't ready, whatever its model and its runtime
tests say. No scope is too small for this.

Play doesn't replace model-based testing (MBT), and MBT doesn't replace play.
Play shows that the table can use the capability. MBT shows that the runtime
follows its Quint spec. A change to behavior that has a spec needs both.
[Verification](docs/agents/verification.md) says how to run its MBT files.

## Before Opening A PR

Each of these would have caught something we had to repair.

- The capability is played as [the section above](#when-a-capability-is-ready)
  says. In a battle, a Reaction such as Shield comes in the middle.
- A newly supported record has its play on record, as
  [the registry's README](plans/unit-profile-coverage/README.md#played-by-the-table)
  says.
- Each new question gets every wrong answer once, then `cancel_battle_action`,
  `end_turn` and `end_battle`. The battle never gets stuck.
- No two acts of a turn have the same label and summary.
- Every "that you can see" and "within ... feet" of the rule has a test, and
  every number in a new record has its SRD line.
- With the feature switched off, the new tests fail.
- The touched packages pass on today's master, and `pnpm check:complexity`
  passes.
- Every touched package passes its typecheck, tests included, for example
  `pnpm --filter @dnd/battle-runtime typecheck`.
- Independent agents that wrote none of the PR have reviewed it, one against the
  rule text and the issue, one for the code and its tests. The PR says what they
  found and what you did about it.
- The PR lists what doesn't run. A feature that runs only in part is claimed as
  `profile-subset-supported`.

## Generated Files

After merging master or changing generator inputs, run `pnpm regenerate` from
the repository root. It refreshes tracked derived artifacts in dependency order
under the existing heavy-work lock and stops at the first failed generator,
naming it. Review and commit the generated diff, then run the owning checks.
A second run must leave the same bytes.
It also stops at the portable cases when the independently authored pins are
stale; [refresh those by hand](docs/agents/regeneration.md#what-a-merge-can-still-need-by-hand)
after review, then run it again.

Install the pinned `dhall-to-json` compiler from
[`packages/surface/dhall-json-toolchain.json`](packages/surface/dhall-json-toolchain.json)
and the workspace dependencies first. Independent expectations, reviewed API
declarations, semantic evidence and test snapshots still require their own review;
regeneration does not approve new behavior. The
[generator inventory](docs/agents/regeneration.md) lists the outputs, dependency
order and checks, including inputs that this command cannot refresh.

## Old Saves

Old saves never block a change. Add no compatibility shims, migrations or legacy
replay rules for them. In a review, don't ask for any of these or for a release
note about the break, and don't hold a PR for them.
[Saved Data](ARCHITECTURE.md#saved-data) has the design decision behind this.
