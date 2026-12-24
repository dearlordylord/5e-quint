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

## Old Saves

Old saves never block a change. Add no compatibility shims, migrations or legacy
replay rules for them. In a review, don't ask for any of these or for a release
note about the break, and don't hold a PR for them.
[Saved Data](ARCHITECTURE.md#saved-data) has the design decision behind this.
