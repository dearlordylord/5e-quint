# A Ready Ray asks Runtime to apply its damage

The [selected Ray adapter][ray] used to yield an arbitrary `finishAttack` callback. It now validates the answers and prepares the native damage input in the trusted adapter. The [request handled by the host][host] carries source, target and amount. The host compares those facts with its prepared input and consumes that input for this evaluation. It applies the damage with the existing rule procedure and returns the receipt to the original after-damage path. The active Runtime continuation still owns the battle change, the response and the paused action.

The admission boundary here covers the damage request of one selected ranged cantrip against one creature. A Unit author still describes the spell's attack, damage and rider. The tested adapter owns the source and target binding. Its other requests still include a trusted state query and an ordinary procedure result. The queries read the driver's starting state and the tested Ray uses them before damage. A query after application, other kinds of Core state change and an independently published second Unit remain open.

## Two uses and one restored answer

The [Runtime test][tactical] starts a prepared Fighter 5 / Warlock 1 at 22 HP with a legal Hellish Rebuke response to a visible Wizard. The Fighter's total level gives a +3 Proficiency Bonus. Tactical Shift crosses Spike Growth before applying Second Wind. Spike Growth leaves 18 HP. The Wizard releases a legally readied Ray of Frost. A natural 15 hits with total 20, and four Cold damage leave 14 HP and Speed 20 with the Fighter's response still open. The receipt contains 4 damage, 4 HP loss and the hit. [Multiclass Proficiency Bonus][multiclass]

Cloning the native continuation and restoring with the selected Ray dependency reproduces the same request on the same Runtime route from 18 HP. The restored state has 14 HP and the original response. Repeating the Ray damage answer is refused. Declining from the returned transaction adds no damage request and resumes Tactical Shift. The Fighter heals 8 HP, spends one Second Wind use and one Bonus Action, and moves 5 feet through Difficult Terrain at a cost of 10 feet. End Turn passes to the Druid.

After the Druid ends their turn, the Wizard's new turn restores their Reaction and the Fighter's Speed is 30. The Wizard takes Ready again. On the Fighter's turn another Tactical Shift through the same area permits the same kind of Ray release. The new Runtime route uses the same mechanical request and rolls. It leaves 14 HP and Speed 20 before the new response, then returns to healing and another real End Turn. [Ray of Frost's duration][srd] ends the first Speed reduction at the start of the Wizard's turn.

- Sending a request for 5 while the trusted input permits 4 refuses the request before damage is applied. A resolver that applied damage directly without this request would fail this check even if its HP were otherwise right.
- Sending the same matching request back to its host immediately after success is rejected because the prepared application has been consumed. Omitting only `preparedDamage = undefined` lets the second call through. The focused mutation run failed at that second call with `expected [Function] to throw an error`, exit 1. The control restored the source and checked the worktree diff before the remaining checks.
- Supplying the already damaged target at 14 HP as the input to the new application during recovery produces 10 HP. Restore rejects the reconstructed result. The unmodified recovery eventually gives the player the same 14-HP response, then resumes the parent without applying again.

## Where the earlier rename stops

The [scripted label collision](author-label-collision.md) is still reproducible. On `0b69ca780b`, the first Runtime attempt to pass the authored display name into the structured request failed before the request with `Cannot read properties of undefined (reading 'name')`. [The executable projection][projection] carries the procedure reference and its effect's combining key. The authored display record belongs to the presentation context. The combining key has a rules use and changing it would change a mechanical input. The Runtime run establishes a distinct admitted application of one hit on each of two Ready releases. The same-label versus renamed Spark case still needs a live nonattack application path.

On ARM `cbe3b7c15c`, the original Tactical test passed and the new test reached the first response. The assertion initially looked for `naturalD20` above `d20TestRoll`. The corrected assertion on `6a70128cd3` reached restore setup, where raw JSON had discarded the continuation's Maps. The actual run uses `structuredClone` and the normal Runtime restore function. Its prepared characters exercise Battle Runtime. This encounter does not exercise character finalization, the MCP storage codec, a cold process, or concurrent publication.

The `ecace88a4e` behavior run passed both Tactical tests and all 44 Cunning Strike tests. The first full type check exposed that the test's post-application HP substitution could break the knocked-out creature type. `131dbc0960` limits the substitution to the ordinary-HP branch of the Fighter's state. The implementation files are identical across those two runs.

The `131dbc0960` ARM run passed full Battle Runtime types, the targeted lint, table facts, workspace complexity, and the same 46 tests. The author and independent ARM runs on `052f5625967932887355f2a387fc0b371552be8e` each passed 46 tests with the corrected Fighter Proficiency Bonus and matching-request resubmission check. The author run also passed full Battle Runtime types, lint for the three changed TypeScript files, the table-facts checker and workspace complexity. The complexity checker found its baseline of 448 existing violations across 199 files. The worktree was clean after the source control and at the end of the run. These counts are test cases and checker findings. The two Ready casts are episodes in one new Runtime scenario and the earlier Tactical test remains.

## Reproduce

The dedicated ARM server used Node 24.22.3, pnpm 10.29.3 and Vitest 4.1.11 with the broad resource lock. Run on a clean checkout of the source revision.

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash -c '
  . scripts/resource-lock-owner.sh &&
  with_resource_lock_owner scripts/with-resource-lock.sh broad bash -c "
    set -e
    node scripts/run-oxlint.mjs \
      packages/battle-runtime/src/lab1349-paid-owner/candidate-attack-execution.ts \
      packages/battle-runtime/src/lab1349-paid-owner/candidate-ray.ts \
      packages/battle-runtime/src/tactical-shift-core-return.test.ts
    pnpm --filter @dnd/battle-runtime test \
      src/tactical-shift-core-return.test.ts src/battle-runtime-cunning-strike.test.ts
    pnpm --filter @dnd/battle-runtime run typecheck
    pnpm check:test-table-facts
    pnpm check:complexity
  "
'
```

For the source control, remove the single assignment `preparedDamage = undefined` from [the application handler][ray] in a disposable checkout. Run `pnpm --filter @dnd/battle-runtime test src/tactical-shift-core-return.test.ts -t 'restored Ready Ray asks'` under the same offload and lock. Expect the second submission assertion to fail. Restore the file before any clean-source qualification.

[ray]: https://github.com/dearlordylord/5e-quint/blob/052f5625967932887355f2a387fc0b371552be8e/packages/battle-runtime/src/lab1349-paid-owner/candidate-ray.ts#L368
[host]: https://github.com/dearlordylord/5e-quint/blob/052f5625967932887355f2a387fc0b371552be8e/packages/battle-runtime/src/lab1349-paid-owner/candidate-attack-execution.ts#L20
[tactical]: https://github.com/dearlordylord/5e-quint/blob/052f5625967932887355f2a387fc0b371552be8e/packages/battle-runtime/src/tactical-shift-core-return.test.ts#L592
[projection]: https://github.com/dearlordylord/5e-quint/blob/052f5625967932887355f2a387fc0b371552be8e/packages/battle-runtime/src/battle-state-execution.ts#L5534
[srd]: ../../../../../.references/srd-5.2.1/spells.md#L4510
[multiclass]: ../../../../../.references/srd-5.2.1/character-creation.md#L905

This main-checkout archive records experimental source on `research/1349-core-admission-minimal`, qualified source `052f562596`, merged as research `202b72c024`. Production defaults are unchanged. [Full author qualification](author-052-qualification.log), [independent 46-test receipt](independent-052-runtime-receipt.md), [independent test review](structured-ray-witness-review-052f56.md), and [three existing Rust model traces with production replay](independent-052-rust-receipt.md) have separate scopes. The three model scenarios do not cover the new two-release A/B episode.
