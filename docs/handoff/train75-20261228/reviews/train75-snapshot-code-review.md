# Train 75 — four tool-context snapshot CODE artifact review

**ACCEPT_EXACT_FOUR_SNAPSHOT_CANDIDATES** from the existing producer at `cf544182fa4e5471e831b9c3a4794b4f4b9a5a1c`. The companion binding records all four old/new SHA-256 values and complete changed rows.

Read all four candidate files against their exact HEAD versions. Each retains every tool name, ordering, tool count and definition count. Each has exactly two changed lines: aggregate byte totals and the one affected tool row.

- Hosted and local-process **regular**: only `fill_battle_hole` changes; input/total/response bytes increase by **673**. This is the newly carried fall-landing instruction explaining that the battle applies the reported damage, handles its listed defenses/Slow Fall, and allows Warding Bond separation before landing. The tool's own description length, output bytes and definition count stay unchanged.
- Hosted and local-process **ChatGPT**: only `resolve_fall_damage_landing` changes; description/total/response bytes increase by **28**, while input bytes and definitions stay unchanged. The source description now says that landing applies damage, rather than merely reporting mitigation.

These are the expected differences from the two accepted source instructions. Every other snapshot row is byte-identical to HEAD, including the existing contracts associated with Silence, Daylight, the newer lasting-spell damage owner and Rebuke. The snapshots contain hashes/byte summaries, so this establishes retained tool-context records, not execution of those neighboring capabilities. No tool is removed and no broad snapshot relaxation is introduced.

The actual exported stage has child exit 0 and **22 passed / 0 failed / 0 pending** tests across its three selected files. It explicitly ran `--update`: that is successful snapshot production and related assertions, **not** a strict snapshot replay. `settlement.exit` is `original=0 finalguard=0`.

Independently compared the complete before/after captures: Git/index, module-root metadata, all 52,238 module entries, shared/critical maps, versions and source head/tree are identical. Of 11,416 source entries, exactly these four snapshot bodies change, matching `changed-paths.json`; no other source change is present. The frozen source input hashes are bound separately.

No test, SDK, compiler, generator or other execution was performed by this reviewer. Approval is limited to the exact four output bodies for deliberate adoption. It does not approve a complete capability, coverage/pin/API changes, or substitute for later strict owning checks.
