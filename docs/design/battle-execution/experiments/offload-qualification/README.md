# Dedicated-server qualification

The user-provided `bedr-offload` server has 16 ARM cores and 30 GB. The repository's unchanged guard reports a 22-GiB budget and two simultaneous commands there. Each command acquires its resource owner and lock on that server. None of these results are relabeled as local runs.

The [first container-to-server smoke](smoke-node22.log) passes all 13 ability-check/Cutting Words tests on source `82295074d7`, Node 22.22.2. It verifies the route and is not a new Core composition case.

On source `093e632525`, the [server command](types-and-descriptor-node22.log) generates the MCP continuation descriptor, passes the full Runtime package typecheck, then passes the MCP descriptor check and full package typecheck. The generated file is returned with `--pull` and committed as `f6c736a1d6`. It contains 13,752 descriptors, 65 refinements and 2,380,790 bytes. This is one generated-file update, not full regeneration or byte-stability qualification. New public test files added later require their own type qualification.

[Independent descriptor review](descriptor-review.txt) and its [comparison script](descriptor-compare.py) map all 13,748 former nodes across the four-node insertion. Only the expected optional completion on both after-damage sequence variants changes the former graph. Existing fields, references, predicates and strict extra-key rejection are preserved. This data review does not execute a game.

The [first local full Runtime typecheck](first-local-runtime-types-822.log) failed on the missing Directed Move damage-result forwarding and two test type errors. Follow-ups `8abe4b15c7` and `005c97fdda` fix those three diagnostics; the server result is a later qualification, not a rewritten first run. No windows or other movement callers are migrated by the forwarding fix.

The already-running [independent combined Rust check](independent-822-mbt.log) finishes locally on exact `82295074d7`: seven files, 42 scenarios, zero skips, one seed-1349 trace and production replay each. [Reach](independent-822-reach.jsonl) is archived. It includes the new three Tactical Shift walks and the two old Movement/Reactions lanes. It does not close the failed typecheck on that same revision. Future heavy runs use the dedicated server.

Production defaults and family-migration gates remain unchanged. Full regeneration and a second byte-stable run on the final source, final-source public play and the remaining general-composition admission conditions stay separate.

The independent [Node 24 MCP receipt](independent-923-mcp-node24.md) and [full log](independent-923-mcp-node24.log) record 22/22 existing cases on exact `923679023b9628290918b7a2cf984828f6f07fb4`: ten Ready Ray, four Trip and eight Grease/Shield. Both regular and ChatGPT cold runs terminate the producer with SIGKILL and restore in a different consumer process. The server uses Node 24.22.3; no timeout changes, retries or skips. These later passes do not establish why the earlier local timeouts occurred. The new Tactical public test was merged after this revision and has a separate independent check.

On unified `5332652b16`, [independent Node 24 qualification](independent-533-quality-node24.log) passes both full Runtime and MCP typechecks, then fails complexity at three new or increased functions. The baseline is unchanged. Table-fact checking and all four planned Runtime regression files are unrun in this stopped batch.

The [first full regeneration attempt](first-533-regeneration-node24.log) completes the earlier generators and stops at the final authored-id certificate: the local boolean `healAfterMovement` is classified as the authored Heal spell. Its expression tests movement result and order; the viewed code has no Heal-specific lookup. The command exits one after 568 seconds, `--pull` returns no changed files, and the second full run is unrun. A bounded source simplification and clearer pending-healing name are in progress without certificate exemptions or baseline increases. Full regeneration and byte stability remain open.

## Later bounded qualification

The [full Node 24 regeneration log](full-758-regeneration-twice-node24.log) records two successful runs on `7580abf05d`. All 11,568 tracked files retain identical hashes on the second run. The certificate changes four existing owner fingerprints, with no source-ID, count or exemption changes. [Independent data and fact review](independent-final-data-fact-cde0317.md) finds no bounded blocker. The earlier `5332652b16` failures above remain historical evidence.

The [independent ARM Rust receipt](independent-758-rust-node24.md), [log](independent-758-rust-node24.log) and [42 reach records](independent-758-rust-reach.jsonl) preserve 42 passing traces and production replays without skips on `7580abf05d`. The reach file was retrieved without repeating execution. These checks preserve the Quint-to-TypeScript bridge. Production migration stays paused.
