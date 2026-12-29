# Trip, Ray, and Rebuke public play

Frozen candidate `0e6d3d15f2c247a37ce74560d488dfbb13ee2de3`, tree `1b01e9e92cf3666090c83242de16f5f747132cbf`, branch `1349-mcp-trip-dodge-fixture`. Base `3be48e97026a238354890e0de29fb355a39c3d24`. The only edit is `packages/mcp/src/trip-ray-rebuke-public.test.ts`. See `frozen.diff`.

The preserved original log shows the first test expected a damage roll after the corrected Ray hit. The public frontier offered a Reaction to the Rogue with an `attackHit` trigger and a single `halfDamage` choice. The prepared character has five Rogue levels and one Warlock level (`trip-ray-rebuke-public.test-support.ts:39–49`). SRD 5.2.1 `classes.md:7087` says, “When an attacker that you can see hits you with an attack roll, you can take a Reaction to halve the attack's damage against you (round down).” The hit is eligible for Uncanny Dodge in this prepared scene. The fixture omitted the choice.

The test checks the specific offer, explicitly declines on the initiated public tool surface, and checks the Rogue's Reaction remains available. It retains the subsequent damage, suspended Trip, Rebuke, spending, End Turn, and end-battle checks.

The exact command is in `run.sh`. Its offload uses Node 24 and takes the broad lock inside the server before Vitest. The log includes revision, tree and tool versions.

## Observed results

- Draft `cb0bf1a7e59f9e84ec6decc63851512b6340b62f` reached the specific offer in all four scenarios and failed because an incidental assertion expected `initialHoles` at the wrong level. See `draft-offload.log`, `draft-revision.txt`, and `draft-frozen.diff`. The frozen candidate drops that incidental assertion.
- At `0e6d3d15f2c247a37ce74560d488dfbb13ee2de3`, the regular and ChatGPT zero-Temporary-HP scenarios passed. The SSH client exited 255 with a broken pipe before the 10 and 18 Temporary HP scenarios reported outcomes. Both are **unobserved**. See `offload-disconnect.log`.
- The remote worktree no longer has the test process. The offload output ref was updated at 17:38:35 UTC and is descended from the frozen candidate's uploaded snapshot, but this ref stores a tree without test status. The only server-side launcher log is `/srv/logs/_tmp_1349_mcp_trip_dodge_fixture.install.log`. The Vitest cache file predates the frozen run and belongs to the draft. No final test reporter output was recovered. See `remote-inspection.log`.
