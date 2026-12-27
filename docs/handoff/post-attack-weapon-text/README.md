# Weapon changes after an attack

Source commit `9c9a2d3fb641f055753ef18ce34d759a56165266` is based on `7b6252fdcbcbf6fc3bf53778e9be69e516a64608`. The five source paths and artifact hashes are in [manifest.json](manifest.json).

Commands now name the weapon, held hand, and grounded pickup or carried draw. Offered subjects, physical identities, ordering, mechanics, asked landing facts, and presentation failures remain unchanged. This addresses the five distinct post-attack choices observed in #1218. It does not close all of #1218 or #220.

Two independent reviewers accepted the source and final guard delta. Read [CODE](code-complexity-carry.md) and [rule review](rule-complexity-carry.md), with their earlier linked reports beside them.

Actual owning runtime and MCP typechecks and canonical complexity passed on the exact five source files. [The owning receipt](types-combined-02/receipt.json) preserves the following setup failure: the runner called nonexistent `test:table-facts`. The continuation corrected it to `check:test-table-facts` without repeating the successful compilers.

[The continuation](types-remaining-01/receipt.json) passed table-facts and formatting checks, one affected server case, one affected vertical case, all 48 cases in attacks-in-a-turn-play.test.ts, and both public throw cases. The other server and vertical cases were filtered. The two Expertise cases in the borrowed numeric driver were filtered. Source and installed-input maps were stable.

Both public interfaces rejected the out-of-range throw, canceled it, reopened the saved retry, resolved damage through a Reaction, advanced the turn, and ended the battle. The observed complete menus had no repeated label/summary pairs. The compressed regular and ChatGPT files contain 28 and 30 wrapped tool calls. They are not complete SDK transcripts. Decompress them with `gzip -dc regular-throw.json.gz` or `gzip -dc chatgpt-throw.json.gz`.

The numeric play driver was copied unchanged from commit `6169452c1866219c5790b3adfbd461b31b86ffd6`, then removed after verification. It is not a sixth product change. This UI branch does not include the seven numeric schema changes.

The earlier three-case causal sequence passed clean, failed three intended assertions with only the base presentation file substituted, then passed after exact restoration. Its wrapper exited 90 because a postprocessor expected unabridged JSON assertion text. The full [omitted log](causal-01/omitted.log) and child receipts preserve the intended failures. This is not a wrapper exit-0 claim.

Current-master composition, applicable regeneration, combined CI, and merge readiness remain pending. Compose normally with the current source after the existing integration units, preserve the five reviewed source deltas, and run the applicable checks on that combined commit. Do not borrow the old base's CI or close whole issues from this bounded evidence.
