# Scoped non-hit Move, Quint to Runtime

The authored model and driver are the only added files on
`1349-scoped-nonhit-quint-sol`, based on `eae87c9966`. The model uses pure
Quint rules for temporary HP absorption and damage, movement cost, Spike
Growth damage, and attack hit determination. The driver supplies supported
fills discovered from actual battle questions. It calls the production plain
transaction entry with the selected Move damage Core and the selected Ready
Ray procedure, and asserts that these delegates actually run.

The model starts with 22 HP and 4 Temp HP. Druid casts Spike Growth, Wizard
Readies Ray, mover crosses the area. A damage amount of 4 consumes only Temp
HP and still offers Ready. The mover spends 10 feet. Decline preserves the
Wizard's held Ray, Concentration and Reaction. A new five-foot crossing
costs another 10 feet and removes 4 ordinary HP. The wizard releases Ray.
Natural 10 + 5 hits AC 13, 4 cold damage lands once, Speed drops to 20,
and remaining HP is 14. The Action-cost check occurs on the Wizard's earlier
turn. The Druid remains concentrating with its slot spent and the Wizard
uses no slot. The driver checks one published movement on each settled Move
and an actual End Turn that makes the Druid current.

The A-decline adapter separately verifies retained state without the
dependency fails, restore with it calls the selected damage procedure once
and preserves state and frontier, and a duplicate damage fill is refused
on the restored transaction. The driver declines using the returned
transaction without calling the damage procedure again. These are protocol
assertions around the modeled decline, outside the rules model.

Expectations are frozen in `/tmp/1349-core-nonhit-independent-expectations.md`
and the standalone plan in `/tmp/1349-core-nonhit-quint-plan.md`. The one
fixed trace covers this scene, including supplied geometry and Ready cue.
It adds no public MCP, save migration, varied input or integration evidence.

## First passing trace

At `15411793700ea05914d3bfba9968bd9e81389125`, Node 24.22.3 and pnpm 10.29.3,
the locked run exited 0. Quint typecheck, sampled simulation, inventory,
driver closure and Vitest MBT passed. Seed 1349 reached all 17 named driver
actions, counting init plus 16 semantic transitions. The log shows the actual
action order and its passed results. The local log `bridge.log` has SHA-256
`26d8b45cb1a0b823be3b58fab731b7d883d86c11f7dfbbb2f69a2a2e266caaac`.
The initial model parser rejection is retained separately in `model.log`.

## Final freeze

Commit c4fb01562bac132d1ca3aa3e551c2c7af046974e projects a missing Runtime
damage source explicitly. Quint still requires the Druid as the source.
The package typecheck, Quint typecheck, inventory, driver-closure gates,
sampled simulation, and the one 17-action Runtime trace all exited 0 on
this commit under the offload host's MBT lock. See final.sh, final.log,
and final-reach.jsonl in this directory. The final log SHA-256 is e7d47f454d731ce4f794513cc657ca02aacc5f0a9eeb54e526ca579c615a2db5.
