# Light prerequisite restoration audit

Read-only audit; no source changes, public writes, installs or check queues. Read worker instructions and current origin/master CONTRIBUTING. No new independent review or READY verdict.

## Public cold start

Fetch `origin/checkpoint/igor-1558-d9a70b8d` at exact `d9a70b8d02c2be24dd5ab1c0cc39837830b4ee7a`. Its parent is private-named merge `afcc5ca910277d06b40842c0e4d3e5a29bc39a96`, whose parents are `e10621bf0231fa855e987220a1bf4637f7b72c33` and `769c0518aa8923031bd3c4585d6bc3bbdcc340d4`. All these objects are therefore reachable from the published Light checkpoint; private naming does not mean missing source. `git ls-remote` independently confirmed both checkpoint and `origin/igor/1179-1373-hag-and-plays` (769c) exact tips. No additional publication is required to recover source.

Actual merge base e106/769c is `ce45550a8ce7c49a72a1db4df573ed911538e5be`. Do not cherry-pick 769c alone as the identity repair: it adds only two collision-site rows. Identity is `fb8efa10be02db9b072262496042e75bb287e5fe` (seven files), followed by form presentation `ceb8f227dde1138fbce6c4a825fc4140cd17f50f` (two files). Later `7cd18a397b048ff6485b85659b2e3abc60b36814` renames identity/dispatch helpers; 769c records its collision sites. The intervening 244a..aa881 commits are #1373 created-character play tests/records, not additional identity mechanics. The full published ancestry preserves them without requiring a new synthetic source chain.

Live GitHub issue1179 is OPEN and describes Green Hag snapshot reference collision/start failure. `gh pr list --state all --head igor/1179-1373-hag-and-plays` returned no PR. This is source preservation, not landing or current-CI proof.

## Existing evidence and limits

All paths below are under `/home/node/.claude/orchestrate/planned-igor/`.

- `1179-committed-checkpoint.json`: exact fb8 seven committed bytes match the last seven identity tests and battle-runtime typecheck. `1179-red.log` / `1179-postmerge-focused-types.log` preserve original rejection and fixed owning run. Earlier 32 tests are historical, not seven independent games.
- `1179-fb8-independent-code-review.md` and `1179-fb8-independent-rule-review.md`: two nonauthor reviews accept bounded identity repair, explicitly not readiness. `1179-ceb8-independent-label-review.md` reviews bounded label fix and carries prior identity assessment.
- `1179-label-checkpoint.json`, `1179-label-red.log`, `1179-label-final-checks.log`: previous two public-surface label tests fail; fixed two pass; runtime typecheck passes. The chained job EXIT1 is MCP continuation-codec precheck failure BEFORE MCP compiler, not MCP typecheck PASS.
- `1179-native-final-summary.json`, `1179-native-attempt-corrected.log`, `1179-chat-native-final.log`: each form on each surface reaches resolved cast/end; range refusal/cancel is observed. Concentration true but zero emitters/no reposition is the actual #1558 boundary, not a successful light lifecycle. `1179-full-menu-pairs.json`: four initial22-act menus still duplicate Claw/Dash; scoped form uniqueness does not prove whole-menu uniqueness.
- `1373-7cd-neutral-naming-independent-review.md` and `1373-769c-independent-generated-review.md`: later naming/generated receipt reviews exist. They are not a substitute for original two identity reviews, and not whole1179/1373 qualification.
- Light's later evidence is in `1558-statblock-lights/`: `full-code-review.md`, `full-rule-review.md`, subsequent candidate/certificate deltas, `owning-typechecks-receipt.json`, `runtime-green-owning-receipt.json`, remote-runtime12 public/runtime receipts, `public-declaration-semantic-review.md`, `declarations-confirm-final18/receipt.json`, and `soft-stop-final18-receipt.json`. Final18 receipt records 480 declarations compared (473 same/7 reviewed), cache confirmation actual0/13.422s and 18 hashes. Those are later stacked-Light evidence, not executions of standalone769c or today's master. Initial pre-fix zero-emitter observations remain historical RED.

## Net merge source binding

Net e106→afcc has16 files/1384 insertions/62 deletions; it includes both1179 and1373. The table hashes exact net-afcc contents and checks whether the entire file equals769c. False means inherited e106/composition differences; do not silently carry an earlier whole-file execution claim across them.

| Path | SHA256 at afcc | byte equal769c |
|---|---|---|
| `packages/battle-runtime/src/battle-act-composition.ts` | `ff7e984b1328629b11281a342a6f349c305c15c3ff636184cf5aa5c9b1d34851` | True |
| `packages/battle-runtime/src/battle-reducer/battle-codecs.ts` | `d805f87e6ea719d6a774c5d2b154a7370b91542bcd633f5c5168cda10563b72b` | False |
| `packages/battle-runtime/src/identity.ts` | `7c168f0205c4492e1fcb4571cba476cdca036befe677c196f7c26975cb823b84` | True |
| `packages/battle-runtime/src/stat-block-dancing-lights-identity.test.ts` | `ca4eeecc3624880ddea816229d351feaebeed3e72abbe3cfffad48ac23b86536` | True |
| `packages/battle-runtime/src/stat-block-spell-invocation-admission.ts` | `69b0e39d9f611cbceefe4581d76c918a7949d2b74745354d0316301b5e3fee08` | True |
| `packages/battle-runtime/src/stat-block-spell-invocation-dispatch.ts` | `ff6b99daaf38751d37bb24867720a77e21e98a11538aeb143dd3e0fe89672e9d` | True |
| `packages/battle-runtime/src/stat-block-spell-invocation-selection.ts` | `f23281374603e2b6fb516c67834def0298e93a629d6ce7c7c3c68f4b84a55806` | True |
| `packages/mcp/src/created-battle-features-play.test.ts` | `4ba81ec9e8b56b6c0628d125cee9d5ae14d8db7e2c9decbe7d031475f9a8541e` | True |
| `packages/mcp/src/fixed-damage-created-play.test.ts` | `e903c45a191211039547136aa9557b568e8f88f027acbccaa260d616d8109813` | True |
| `packages/mcp/src/green-hag-form-play.test.ts` | `f5acd1f33589e48c7aab57d37a5eb6c9b8722600b9b747c2db1e0e08e6ad2d03` | True |
| `packages/mcp/src/named-hit-uses-play.test.ts` | `6a6fef8b77cf1b7e8465203cd5dcf121e3cfa8ca722228ee41abbc19c16ee2f5` | True |
| `packages/mcp/src/saved-stat-block-battles.test.ts` | `69228d22ab6caaeed792182a059627ef8ba048a0fb168f587b2ee232f596e105` | True |
| `plans/unit-profile-coverage/plays/created-battle-features-play.json` | `b0575f26d9a4eca00d911839ec53abfeebd9def024a436f5f6a12d619a3c9e7a` | True |
| `plans/unit-profile-coverage/plays/fixed-damage-created-play.json` | `f9fed1f08795585276c1971f407bf90d6dd223a2d4dd13312b9adcddf56d56f9` | True |
| `plans/unit-profile-coverage/plays/named-hit-uses-play.json` | `8c80d2d424a1f5c54384ba4faade66c0b6f0ff5d5dc7f0dfb84a1e9510fead77` | True |
| `scripts/authored-id-collision-sites.jsonl` | `7ecc5ea0c521873aca0a5e29dfa98bfd3456114ef6f0fb38f7707b72d68fee96` | False |

## Remaining actions

1. Recover existing checkpoint directly from its public ref and retain its exact parent chain; no source is missing/unpublished. A standalone1179 PR would require explicit scope separation from1373 rather than treating final769c as one repair commit.
2. Reuse saved Light proof only at the bound input hashes and record precise carry to any successor composition. No fresh full regeneration or current-head run was performed or asserted by this audit.
3. Whole-menu duplication remains a concrete prerequisite to readiness under current CONTRIBUTING; separate Menu/B label work must supply its actual combined-menu result. No policy waiver follows from saved identity or Light proof.
4. Neither1179 nor Light has an associated ready source PR established here; exact-head source/combined CI and integration carry are NOT VERIFIED by this audit. Existing historical MCP precheck failure is not converted into a fresh current failure; later Light typing must be read from its own receipt.
5. Source is publicly cold-startable, but the original review/run files cited here remain private local evidence unless separately attached/published. Preserve/publish the bounded receipts when preparing the source handoff; do not imply their existence in remote Git merely because source commits are remote.
