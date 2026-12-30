# Can a second author publish the damage dice that pay for Trip?

Yes, the Dhall publication retains the new source ID. The first execution-facing
Unit decoder rejects the collection member because it expects provenance on
each Unit. The Mushroom publication declares provenance once for the collection.

## What the rule requires

The SRD says, “Each effect has a die cost, which is the number of Sneak Attack
damage dice you must forgo to add the effect.” The same paragraph places payment
before the damage roll and the consequence immediately after damage. Trip costs
1d6 and a Large or smaller target makes a Dexterity save against Prone. An
unrelated contribution such as Fire’s Burn cannot pay for Trip. The name or ID
of a synthetic source can change while that source still supplies the qualifying
Sneak Attack mechanic. [SRD 5.2.1 Rogue class](../../../../../.references/srd-5.2.1/classes.md#L7073)

## What the author edits

The [probe](../../../../../packages/surface/src/mushroom-hit-dice-installation.test.ts)
starts with the [authored collection](../../../../../packages/surface/fixtures/hit-dice-relation/units.dhall)
introduced in `71f40077e8`. It renames the Reef Edge and Reef Follow-up
collection keys and display names to Slate Edge and Slate Follow-up and
updates the follow-up’s `mechanics.trigger.sourceUnitId` to
`synthetic_slate_edge`. The trigger kind stays `deal_sneak_attack_damage`.
The publisher derives member IDs from collection keys. The source reference
names the Unit. Its role as an eligible Sneak Attack damage pool is checked
at battle admission. [Source admission](../../../../../packages/battle-runtime/src/character-execution-admission.ts#L676)

## What ran

One focused test passed on `998e266461aedbfa0d89679b62abb03fcb46a22d`,
on the 16-core ARM offload server with Node 24.22.3 and dhall-to-json 1.7.12.
The test uses a temporary authoring directory. Its newly rendered JSON decodes
into the Mushroom collection, whose catalog contains the new source and
follow-up with the exact authored reference. Unchanged Slate Edge then fails
`decodeUnitRecordSync` on missing member `provenance`. The test stops at
that refusal. It uses the native publisher and decoder and no fixture Unit
conversion. [Publisher](../../../../../packages/surface/src/mushroom-publication.ts#L184)

```sh
/workspace/.bedr-offload/offload --node 24 bash -c '
  . scripts/resource-lock-owner.sh &&
  with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --dir packages/surface exec vitest run src/mushroom-hit-dice-installation.test.ts
'
```

The production Unit catalog builder accepts SRD collections, and the MCP
composition root supplies only the SRD collection. A reusable next seam would
be typed installation of collection-owned members in the composed catalog
while retaining ownership at collection level. Character acquisition would
still need a supported grant. The existing public-tool fixture supplies the
grants in its test host. [Catalog builder](../../../../../packages/surface/src/surface/unit-catalog-core.ts#L625) · [MCP composition](../../../../../packages/mcp/src/composition-root.ts#L65)

## What earlier play establishes

The [independent tool run](https://github.com/dearlordylord/5e-quint/blob/34ed9f993ba2614020925b348cd92e61b8348415/docs/design/battle-execution/experiments/contract-checks/README.md) already establishes
exact payment and refusal of an unrelated optional 3d6 source on both MCP
surfaces using fixture installation. The fixture attaches synthetic member
provenance and sets Rogue grants in TypeScript. The
[Quint bridge](../../../../../packages/battle-runtime/src/cunning-strike-source-pools.mbt.test.ts)
also attaches synthetic member provenance before production Runtime replay.
That parity evidence comes from the checked-in publication. This probe
establishes fresh Dhall publication and its first native boundary. It adds
no Core, Quint, or MCP play result.

## What should the repository's SRD entry do?

The SRD experiment renames the member ID and display name, replaces the ID in
the publication membership, and points the level-1 Rogue grant and Cunning
Strike trigger at it. The source retains its genuine per-member SRD citation.
Publication must install that member in the ordinary catalog. The level-5
Rogue must receive the renamed 3d6 rider, pay one of its dice for Trip and
roll the remaining 2d6. With weapon and damage dice showing 2, Dexterity +3
gives 9 damage. The Ogre fails its one Trip save and becomes Prone. End Turn
must hand initiative to the ally, then End Battle must succeed. The experiment
uses the production MCP catalog without a test-host grant override.

Both cases passed on `4b3826f4354c41c5145adb4a47c3cb04cf2d4ab5`.
The existing SRD publisher installed Slate Sneak Attack with the original SRD
citation. The regular and ChatGPT tool surfaces each created and equipped the
Rogue through their normal character entry, started battle using the default
application catalog and then reached every expected consequence. Each tool
case checked that Trip named the procedure reference offered for Slate Sneak
Attack. Each damage question contained one 2d6 rider pool and the hit removed
9 HP. The single failed save made the Ogre Prone. Initiative passed to the
ally, and End Battle succeeded. No test host supplied member provenance or
changed the Rogue grant in TypeScript.

One test file ran two cases, one per surface, in 39.72 seconds. The guarded
experiment took 55 seconds on the 16-core ARM server with Node 24.22.3 and
dhall-to-json 1.7.12. The positive native run exercises the normal Runtime
attack. The prior unrelated-source refusal and Quint comparison still come
from the separately scoped fixture. This run does not exercise the experimental
common Core attack, add native-catalog MBT, or change the shipped corpus.

Run from an isolated checkout. The script temporarily stages the authored
inputs and generated SRD files there, then restores the tracked inputs and
outputs and deletes the temporary alias peer and test entry.

```sh
/workspace/.bedr-offload/offload --node 24 bash -c '
  . scripts/resource-lock-owner.sh &&
  with_resource_lock_owner scripts/with-broad-workspace-lock.sh bash docs/design/battle-execution/experiments/surface-second-author/run-srd-alias.sh
'
```

## Repository qualification

The [qualification transcript](qualification.log) records the first two
failures. The initial checkout inherited a handwritten Tactical Shift table
fact. The independently fixed fact was cherry-picked from `7b2f4eac0e`
as `cb6380dc21`. The next table-facts check passed, then Surface typechecking
caught two test calls using a plain string for a catalog keyed by branded
Unit IDs. The test uses `UnitId.make` at both lookups in `e2b816cd9d`.
Neither correction changed a baseline or authored gameplay.

The qualification stages a copy of the SRD experiment with the `.test.ts`
suffix to include it in the table-facts scan and typechecks. It does not run
the MCP scenarios again. The initial [Mushroom transcript](mushroom-publication.log)
and [native SRD play transcript](srd-alias-play.log) preserve console output
from the earlier runs.

```sh
/workspace/.bedr-offload/offload --node 24 bash -c '
  . scripts/resource-lock-owner.sh &&
  with_resource_lock_owner scripts/with-broad-workspace-lock.sh bash -euc "$1"
' _ '
  entry=packages/mcp/src/srd-authored-sneak-source-experiment
  test ! -e "$entry.test.ts"
  trap "rm -f -- \"$entry.test.ts\"" EXIT
  cp "$entry.test-support.ts" "$entry.test.ts"
  pnpm check:test-table-facts
  pnpm --filter @dnd/surface typecheck
  pnpm --filter @dnd/mcp typecheck
  pnpm --dir packages/surface exec vitest run src/mushroom-hit-dice-installation.test.ts
'
```

The final guarded run on `e2b816cd9d` completed in 151 seconds. The
table-facts check reported no additions and nine existing refused-fact
exceptions. Surface and MCP typechecks passed, including the MCP
continuation-codec check. The focused Mushroom test passed again.
