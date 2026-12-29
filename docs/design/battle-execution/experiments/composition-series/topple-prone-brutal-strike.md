# Topple changes the next Brutal Strike offer

This fixture asks whether a condition imposed by the first attack affects the
choice the player sees on the next attack. The first attack's Topple procedure
writes Prone on a failed save. The second attack's source query reads that live
condition and applies the shared Prone range rule at a supplied 10 feet.

The setup uses a level 9 Barbarian with Strength +4 and proficiency +4, a mastered
Lance, and two supplied Extra Attack attacks in the same turn. The caller
supplies Reckless Attack use and Brutal Strike availability. The 22 HP target
starts standing at AC 15. The first attack declines Brutal Strike, deals 4 Lance
damage, and uses Topple. The second attack declines another Topple in both cases.

[Topple](../../../../../.references/srd-5.2.1/equipment.md#L110) ·
[Lance](../../../../../.references/srd-5.2.1/equipment.md#L298) ·
[Prone](../../../../../.references/srd-5.2.1/rules-glossary.md#L1189) ·
[Weapon Mastery](../../../../../.references/srd-5.2.1/classes.md#L262) ·
[Reckless Attack](../../../../../.references/srd-5.2.1/classes.md#L274) ·
[Extra Attack](../../../../../.references/srd-5.2.1/classes.md#L290) ·
[Brutal Strike](../../../../../.references/srd-5.2.1/classes.md#L308)

## Observed at abe3d27632252a2ce7b288258c25890c40227ad3

| First Topple save | Next question | Second HP loss | Final target |
| --- | --- | --- | --- |
| Fails | `second attack`, one d20 | 4 | 14 HP, Prone, no Hamstring Blow |
| Succeeds | `second forgo Advantage for Brutal Strike (Hamstring Blow)?`, accepted before the one-d20 question | 10 | 8 HP, standing, Speed reduced by 15 feet |

Both branches observe 18 HP and exactly 4 HP lost to the first attack before
the next attack's first question. The one-die questions alone would miss the
difference. In the causal control, dropping just the test-local grant changed
question 7 of the failed-save branch to the Brutal Strike offer. The target
still passed the Prone, 18 HP and first-loss assertions at that question.

This is one new shared ordered-hit interaction set with two executed variants
and zero nested reaction depth. The mean level weight is 90.42 under
`100 − 70 × (level − 1) / 19` for Attack 1, Topple imposing Prone 1, Reckless
Attack 2, Extra Attack 5 and Brutal Strike 9. The fixture exercised no upgrades
or Wish. This run establishes dialogue and consequences for supplied
circumstances. Turn admission, spending availability, geometry, restore,
Quint MBT, and MCP are outside the fixture's evidence.

## Reproduction

One offload invocation used Node 24.22.3 and pnpm 10.29.3. It acquired the broad
lock on the execution host. The wrapper exited 0. Within that lock, the
[fixture](topple-prone-brutal-strike.ts) ran as follows.

```sh
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm exec tsx docs/design/battle-execution/experiments/composition-series/topple-prone-brutal-strike.ts
```

The normal execution exited 0. For the causal control, keep the Prone write
and query intact, temporarily replace
`return mode === "normal" ? [] : [{ source: "Prone target", mode }];` in the
fixture with `return [];`, and run the same command. It exited 1 at the first
question of the second attack with expected `second attack` and observed
`second forgo Advantage for Brutal Strike (Hamstring Blow)?`.

The original fixture SHA-256
`d9909afa1fde9b166f071a3d5cc3479cf6ab8ca7d2eee11e5ef393f483816beb`
was restored after the control. The mutated fixture hash was
`c9fad4cecf09f80303b06d91443ad461ebe4df19fec8ae11ff37b854a679038b`.
Core and rule file hashes matched before and after. The local raw log at
`/tmp/1349-topple-prone-evidence/offload.log` has SHA-256
`5b7b29ad475a5f47674a3d695a3a5071af50454050550810389176fd4fea0709`.
