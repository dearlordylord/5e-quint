# Battle Execution #1349: resume after reboot

The user requested immediate shutdown on 29 December 2026. No new checks were started after that request. The dedicated ARM offload server will be deleted; do not assume `/workspace/.bedr-offload/offload` is available after reboot. Do not create a replacement server without authorization. Preserve ordinary resource locks and all MBT/MCP gates.

## Source to resume

- New combined candidate: branch `exp/1349-movement-unified-candidate`, commit `e04b43de28e2e031ece5e3f1a43280ca0b15a24b`, tree `b2463575679eca9f573af5e4ab6ab10ddd6df86b`, clean worktree `/tmp/1349-movement-unified-candidate`. Runtime source includes `ef19b369acf2c94cdfd3bd37243500a7e4c45743`, official MCP codec and reviewed generated certificate. This candidate has NOT been promoted.
- Previously qualified research: `research/1349-consequence-integrated` at `a7229dc2dd8a6c5f6f40d65688e6cf50785bdc81`, `/tmp/dnd-1349-current-replay`. Packages/scripts are byte-identical to qualified `eb1351d274afedc19a1f1ca5ab51f0fc1248a0fe`, based on origin/master `822b65e5d7f3d407da07ce1b04589af0aa1dac74`.
- Root `master` contains the evidence and ROADMAP, not the new movement implementation. Never merge all of root master into the research branch: unrelated divergent production history causes conflicts. Transfer only owned evidence paths or docs-only commits.
- Foreign dirty root files must remain untouched: CLAUDE.md; BEDR README.md, migration.md, procedures.md; local untracked BEDR AGENTS.md; unrelated .artifacts, docs/research, experiments and output files.

## What passed on e04

All heavy checks below ran on the dedicated ARM server with normal locks, Node 24.22.3 and pnpm 10.29.3.

| Evidence branch / commit                                                                                 | Observation                                                                                                                                                             | Limit                                                                                                                                               |
| -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `research/1349-final-runtime-e04` / `3b31e60264`                                                         | Full Runtime types; 471 tests in 30 files; complexity 447 existing violations in 198 files, no cycles or new table-fact exceptions, authored-ID check passed            | Includes the five new movement Runtime cases; do not add them again                                                                                 |
| `exp/1349-movement-final-mbt-evidence` / `0c6461811d9178ba463f0d4669968230fb14c38b` (includes `85b2dc4`) | 53/53 actual Rust Quint-to-Runtime replays: 39 historical, nine current, five new; inventory and proof closure passed                                                   | Driver closure FAILED; no readiness claim                                                                                                           |
| `exp/1349-final-four-series-e04` / `7dc6dbc1cedab11ad1b744aa038ee188ce73d0c0`                            | All four cheap runner outputs byte-identical to eb135 and 1060                                                                                                          | Zero new sets, depth or closed failures; Spark remains known failure                                                                                |
| `evidence/1349-final-mcp-e04b-incomplete` / `5c3c484fb834f5e54f9302ebc52e0acedfb5224e`                   | Full MCP types and official codec byte check passed; source hashes unchanged                                                                                            | Nine-file 40-case suite stopped at user request; supervisor exit 70; no finalized test counts or assertion failure reported. INCOMPLETE, not passed |
| `evidence/1349-ready-move-prior-turn` / `9cbd64d8e8d090d4743cd273d5faf0a2bca35365`                       | One additional Runtime scene passes: prior own-turn B Move stays separate; returned movements are Fighter 10 then reaction B 5, B turn debit remains 5 through End Turn | Separate test-only exploration, one pass/five intentionally unselected; not part of e04's 471 or formal bridge                                      |

Historical 502 counts distinct reached non-init action labels summed per replay, omitting repeats. It is NOT the total transitions. Nine fixed current walks check 95 transitions and five new walks check 116. Do not sum historical labels with transition counts.

Cheap fixture counts remain: ordered hit 488/488 cases and 32/32 fully passing configured sets; primitives 65/66 and 5/6 sets; pressure 11,160 executions, 133 dialogues, 24 used sets; diverse 41 cases / four curated sets. These are different measurements, not additive distinct-set counts. Renamed Spark still yields 14 HP instead of 18 before an answer; caller-minted identity duplication remains open.

## First next action: repair model closure

`check:mbt-driver-closure` rejects `packages/battle-runtime/battle-runtime-ready-movement-unopposed.mbt.qnt` because it imports `battle-runtime-ordinary-move-spike-ray.mbt.qnt`, which declares state and actions. This is a real gate failure despite successful behavioral replay. The repair had NOT begun before shutdown: the model worker completed its previous task and messages did not wake it. No unverified patch is being represented as complete.

Create a fresh branch from e04. Make the fifth model standalone, or import only stateless SRD modules. Change only that model and its driver binding if the namespace changes. Preserve its 23 checked transitions, expected HP, resources, movement ordering, restored retry, actual Runtime calls and End Turn. Keep the other four model/driver blobs unchanged. Do not modify the checker, exceptions, allowlists, production Runtime or generated files to bypass the rejection.

Use independent Sol source review of the repair (the previous independent reviewer was `/root/ready_defense_source_sol`; model author `/root/ready_shield_touch_quint_sol`). Then run inventory, driver closure, proof closure and focused Quint typing/model smoke. After Runtime types, run the fifth strict actual Runtime walk and the producer-only negative control. Freeze the repaired combined source and repeat the appropriate final qualification on that exact revision. Preserve all e04 receipts as e04 results; do not relabel them as new-SHA runs.

Required final gates still include 53 real Rust replays, full Runtime types/tests/quality, full MCP types/codec and the nine-file 40-case public suite, four cheap outputs, and two full byte-stable regenerations. Existing runner: `../offload-qualification/movement-final-mbt/run-locked.sh`. No outer broad lock around `pnpm regenerate` (it owns its lock). Do not cut the bridge or raise budgets to obtain green.

## Shutdown evidence

The current MCP command was terminated through its own Vitest coordinator; offload `--pull` completed. Its interrupted receipt is archived beside this handoff. The first e04 regeneration was interrupted during the authored-ID certificate writer; it did not report completion of all fourteen writers. Its automatic pull failed because the offload-out ref was absent. A separate SSH inspection found the remote tracked/untracked status clean and no remaining remote-run, Vitest or regenerate process; the local worktree also remained clean at e04/tree b246. The partial [raw log](regeneration/first-interrupted-arm.log) is retained. No successful byte-stability result is claimed. The second regeneration was held and never started. Raw `/srv/logs` files are copied into [server-logs](server-logs/), separate from behavior receipts. No credentials or environment files are included.

No production switch, new family migration or user decision is pending. After final qualification, continue general Core composition and remaining admission/Spark counterexamples under ROADMAP and migration.md. Do not expand the old route matrix merely to increase counts.

At shutdown, local process inspection found no remaining offload command or SSH remote-run. All worker tasks are being stopped; the coordinator will not start more work before reboot.
