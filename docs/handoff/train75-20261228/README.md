# Fall landing integration evidence — train 75

Qualified source: `7aa14d6091499d09ad7ec89dfa45ff0c33893ec5`, based on master `355cd848cd2ea535eeb7a91cedaccf53b5f89173`.

Falls now finish through the offered landing question after fall Reactions settle. The landing applies Slow Fall and other reductions, defenses, Temp HP/HP, concentration and zero-HP consequences, and Prone while preserving other queued falls. Feather Fall does not ask for damaging landing input. This composes #1720 with the current #1727 source ancestry and retains the shared spell-damage consequence owner from master.

Actual integration validation:

- Public tools created a Sorcerer, offered Fly and End Concentration, asked for the fall disposition, then accepted landing damage 7: HP fell by 7 and Prone appeared. Both regular and ChatGPT surfaces finished the turn and ended the battle. The new recorder captures that route.
- 21 complete test files: 453 assertions passed, including 56 reaction-neighbor assertions. Workspace types, early lint and complexity passed. Four tool-context snapshots were separately reviewed; strict checks passed 22 assertions in three files.
- Switching only committed fall damage to zero made both public cases fail at HP (37 instead of 30); the recorder also failed downstream. Exact restoration passed all three assertions. That recorder failure is not a third independent negative control.
- The complete public regeneration command ran twice (255.966s and 251.853s); final 11,416 source bodies and 34 generated reports were byte-stable. Oracle checks passed 111 assertions across 14 files.
- Fresh native 7.0.2 API emission measured 484 declaration files: 479 unchanged, five deliberately changed. Independent CODE and RULE reviewers approved the measured delta and its manual ledger update. Final fresh confirmation on `7aa14d6091499d09ad7ec89dfa45ff0c33893ec5` passed with all 484 approved physical bodies equal, empty declaration diff, and unchanged full source/dependency/Git maps (83.403s).

Independent reviews accepted the complete source, conflict resolution, new public play, codec, snapshots, recorder, report candidates, collision-site certificate and API artifacts. Original failed collection/guard results remain disclosed: a new recorder artifact required separate review and adoption; report collection retained all candidates before an AGENTS symlink-baseline mismatch. Neither was silently rewritten as a successful original run. A CPU-profile diagnostic produced no native profile despite the test passing; no performance improvement is claimed and no extra run was made for it.

Scope: `profile-subset-supported`. The table still supplies fall damage and adjudicates water/distance. The original manual-fall route is regular-only; the new offered flight-end route is played on both surfaces. Environmental Stone Endurance remains unsupported (A201). Model Slow Fall checks do not prove HP consequences. Existing unrelated known MBT differences remain explicit; current exact-head CI is required before merge.

Refs #1720, #1727.

## Reading the artifacts

[Artifact manifest](artifact-manifest.json) records every original and published hash. Absolute local path prefixes are replaced with symbolic labels; this normalization is explicit and does not change game values. Gzip files decompress to normalized text. Review reports are in `reviews/`; original test output and JSON, negative/restored evidence, canonical generation results and API comparisons are grouped by their owning stage. Public test source and its recorded play are on the qualified source commit.

The first canonical run intentionally stopped for collision-site certificate review. The second completed with identical bytes. Candidate API exit 1 remains recorded separately from final strict exit 0. Original recorder and report-collector guard failures are retained and reconciled rather than relabelled. CPU capture produced no native profile, so the successful 56-test run establishes no performance gain. These local results do not substitute for exact-head CI.
