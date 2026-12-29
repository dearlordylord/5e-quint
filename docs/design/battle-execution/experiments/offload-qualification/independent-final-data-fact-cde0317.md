# Bounded data and source review: #1349

Final revision: `cde0317b475ef31e87addf8a73a5ffd59138b11a`. No blocker found within the reviewed data and source. This is not an execution, full generator review, rules review, MBT or MCP play.

## Collision site fingerprints

Compared `44c12eabd4332cbc7f5e61a18eaaae048bfec4c6` with `7580abf05d` by parsing both JSONL files. Each has 2,009 site records and 2,183 counted occurrences. The multiset of `(relativePath, spellId, role, identifier, count)` is identical; exactly four records change fingerprint, with no other changes. Both commits' relevant runtime source files are identical, and the final revision includes the generated commit.

- `attack-main.ts`: the existing Knock Out diagnostic, count 1, function fingerprint changes.
- `damage-apply.ts`: the existing `BattleFlySpeedGrantEndFallCleanupFrame` type import, count 1, import fingerprint changes.
- `triggered-reaction-spell-procedures.ts`: the existing `command` identifier and `runtimeCommand` literal, each count 1, share a changed function fingerprint.

The changed records still describe the same collision sites; the generated commit changes only this JSONL, not an exemption or allowlist. This comparison does not independently execute the collision checker or prove the fingerprint algorithm.

## Public movement fact

Compared `7b2f4eac0e` against `7580abf05d` for `packages/mcp/src/tactical-shift-return-public.test.ts`; the sole change replaces the literal `kind` at line 206 with `area.kind`. `area` comes from the movement hole's `factRequests`, selected by `kind === "areaDifficultTerrain"`; `spikes` comes from that request's sources. The selected kind is therefore the same literal and the change adds no answer property or unasked fact. The final revision includes this change. This finding concerns the changed fact, not a fresh review of the entire scenario.

The reported remote Node 24 regeneration, typechecks, public games and earlier causal controls were not independently rerun or verified in this review.
