# Find Steed integration evidence — train 77

Qualified source: `b13c5e4ff6f9381493b453bd88a69d9842bc932d`, tree `84cb6ccf20db714c2caeddf70e211b58ef98e701`. It contains landed master `6e8294d5fc0d81aa16e34c810cb17419b1faef8a`; that normal join left the entire qualified tree unchanged before API ledger adoption. [Source manifest](source-manifest.json) binds the 135 paths changed against that master. [Artifact manifest](artifact-manifest.json) binds the reviews, raw results and finite old/new generated/API bodies.

## Behavior and limits

Find Steed is **profile-subset-supported**. Offered slot casting and Faithful Steed free casting create a typed inline steed; the table supplies its offered form, identity, unoccupied position and distance. The unridden creature has its own turn, attacks, and departs on its own zero HP, actual caster death or replacement. Tests include Shield, Hellish Rebuke, interrupted movement, later Scorching Ray targets and an Ice Knife burst after departure. A215 explicitly chooses the steed's turn immediately after its caster, including the first round; this is a documented interpretation of the initiative tie, not a new universal RAW claim.

Controlled riding, Life Bond healing, type-specific Bonus Actions, telepathy, between-battle companion persistence and Ready summoning are not claimed. A living caster at zero HP is not treated as dead. Existing Gaseous Form, falling, Silence, Phantasm, Daylight, Suggestion and Metamagic owners remain represented.

## Work performed and behavior verified

- Early public lint, one shared workspace typecheck and complexity passed. The typecheck took 94.723 seconds. Thirteen complete files passed 342 assertions: battle runtime 78, character runtime 11, Surface catalog 196 and MCP 57. MCP includes four complete files; the Find Steed file ran seven public scenarios on each surface through cleanup plus one recorder assertion, 15 total.
- Disabling only profile admission made the same two public cases fail at the offered acts. Exact restoration passed both. Thirteen unrelated cases were filtered in this causal check; the complete 15-case file passed separately. No tests were weakened.
- Strict contracts passed 22 assertions in three complete files without `--update`. Earlier update-mode evidence remains separate.
- The four existing report producers ran Unit→RAW→Rules→SDK once, all child exits zero. Thirty retained tracked candidates and 34 physical report bodies were independently reviewed; quarantine, approved restoration and final physical checks passed. Inventory numbers count registered owners/rows, not complete supported rules. All broad blocked gates remain explicit.
- Public `pnpm regenerate` ran all 14 stages twice: 251.480 seconds and 248.480 seconds. The first controller deliberately stopped with 78 for independent review and normal adoption of five derived files; its actual public child was zero. The second controller and child were zero, with all 11,452 source bodies and 34 report bodies byte-stable. No module/shared/index drift occurred. The complete Oracle suite then passed 111 assertions in 14 files, with no failures or skips, in 202.091 seconds.
- Fresh native 7.0.2 API emission produced 488 physical declarations: 468 unchanged, 17 changed, three new and none removed versus the accepted 485-file baseline. The first ordinary child remained exit 1 because its ledger was not yet approved. Independent CODE/RULE reviews accepted only this measured delta. After manual current-ledger adoption, a second fresh cache-miss ordinary emit passed on the final commit in 80.465 seconds: all 488 physical bodies equal the approved candidate, no declaration diff, full maps unchanged. The historical comparison baseline was preserved.

Independent non-author CODE and RULE reviews cover source, current composition, codec, contracts, report candidates, generated schemas/collision certificate and API declarations. The three generated schemas add only summoning placement; the lifecycle manifest changes two provenance hashes, and the collision certificate preserves 1,996 sites / 2,166 occurrences. Current A215 steed claim references replace two stale A211 references; Suggestion's separate A211 remains unchanged.

Exact-head canonical CI remains required before merge. Local passes and inventory labels do not establish whole capability or model agreement. Source PR #1733 is frozen; its source output/CI is not substituted for this composition's qualification.

## Reading retained artifacts

Original and published hashes are distinct where absolute machine paths are normalized to symbolic labels. Gzip decompresses to normalized text; game values are retained. The finite reviewed API declaration bodies are compressed to preserve their complete emitted text. No dependency caches or private executable helpers are included. Public source and ordinary commands remain the reproduction route. This package introduces no product change.
