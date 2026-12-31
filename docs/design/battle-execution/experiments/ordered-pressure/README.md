# Ordering three shared-Core consequences

Research `b4c39711dbd4de33a4a64b5933683c4f09da485d` replaces the shared Core's two-item limit with a validated permutation of admitted consequences. The fixture keeps its existing two-item question; the real Ray adapter still has one item and asks no ordering question. Production selection remains native.

Independent [pressure execution](pressure-pass.log) completes all six orders of damage, Topple and Holy Aura at two registration orders, two previous pair cases, a same-label identity case and five rejected malformed permutations. Topple can call a readied Ray immediately after its failed save. Holy Aura retains its captured save even if Concentration has ended before its place in the order. These are synthetic eligible melee fixtures, not three-item public MCP play.

The shortbow series completes 11,160 executions: 93 state/choice configurations times 120 registration orders. It records 133 different question-and-answer dialogues, 11,027 repeated dialogues and 24 sets of actually used behaviors. In 720 rows the dialogue contains both nested Ray and Rebuke. Maximum attack nesting is two Core invocations. These counts describe different dimensions of one series; they must not be added to the configured interaction counts of another runner.

[Reinstating the old limit](old-limit.log) exits 1 immediately after the attack roll, before offering an order. [Validating but ignoring the selected order](disregard-order.log) exits 1 at question 3: damage was asked instead of Topple. Neither control receives an answer at the divergent question. Restored source produces [identical pressure output](pressure-restored.log); its SHA-256 is recorded in the manifest.

The existing [trial](trial-pass.log) has byte-identical output to its [pre-change baseline](trial-baseline.log). The [authority trial](authority-trial-pass.log) still exposes repeated damage after a caller renames Spark. Strict fixture TypeScript passes independently. The author also passes one regular public MCP Ready Ray hit case, with nine cases filtered; that confirms the existing one-item path. No new Quint or public three-item proof is claimed.

The first imported script had two stale expected labels, `Cunning Strike Trip?` instead of the established `Trip?`. The mismatch was reproduced before answering, compared with the pre-existing trial and corrected only in the new script. This is distinct from the repaired two-item Core limit.

Reproduce in a separate checkout at the pinned research revision under Node 22:

```sh
pnpm exec tsx docs/design/battle-execution/experiments/ordered-hit/pressure.ts
pnpm exec tsx docs/design/battle-execution/experiments/ordered-hit/trial.ts
pnpm exec tsx docs/design/battle-execution/experiments/ordered-hit/authority-trial.ts
pnpm exec tsc --noEmit --strict --types node --skipLibCheck --module NodeNext --moduleResolution NodeNext docs/design/battle-execution/experiments/ordered-hit/*.ts
```

For the first control, insert the old greater-than-two guard immediately after collecting `offered` in `packages/battle-runtime/src/ordered-hit.ts`. For the second, replace `items = positions.map((position) => offered[position]);` with `items = offered;`. Apply each separately, run pressure and restore before the next. The archived output removes trailing blank lines only.

This closes the admitted-list ordering regression. General damage receipts, notification of non-hit damage, suppression of repeated admitted steps after loading, independent movement admission and the production migration gates remain open.
