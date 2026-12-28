# Referenced ordinary hole alternatives

The prototype at `cb0aee1dabb445805ee4ea347b985adcd4d25da3` validates the Trace
that stopped [the original corpus generator](README.md). It places the
152 existing members of the published `BattleMechanicalOrdinaryHole` union
behind references. Each member lives in its own `anyOf` branch's `$defs`.
The branch points at that member with a document-local JSON Pointer.

This placement changes the Oracle Trace publication, where the failure
occurred. Naming the shared Battle codec members would affect every
projection of those codecs. Keeping each member under its own branch also
avoids reserving names in the root definitions.

Expanding those 152 references reproduced the exact original Trace schema
object. The Case schema, Evaluation Batch schema, and committed corpus had
the same bytes as the baseline.

| Generated JavaScript                   | Baseline characters | Prototype characters |
| -------------------------------------- | ------------------: | -------------------: |
| Ordinary hole union validator          |          15,263,497 |               59,017 |
| Largest individually referenced member |                     |              447,926 |

The stack mapper counts JavaScript source characters including Ajv's scope
bindings. The candidate uses the same Ajv options and the same unchanged
Trace. It accepts the ordinary movement question at the path that previously
overflowed.

## Checks

The two focused suites passed all 25 tests. The production publication
validator accepts both the initial Trace and the exact pending movement
Trace. It rejects a movement budget of `-1` with a `minimum` error at the
movement question's field. The Trace parity vectors read the checked-in Trace
publication and compare the production Ajv validator with the Effect document
decoder. Both reject an ordinary-hole continuation with a negative movement
budget.

Type-aware lint for the two edited TypeScript files and the Opaque Oracle
typecheck passed. The package's schema generator wrote the candidate Trace
schema. These checks used Node 22.22.2, pnpm 10.29.3, and Ajv 8.18.0.

```bash
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-broad-workspace-lock.sh \
  pnpm --filter @dnd/opaque-oracle run test \
  src/oracle-publication.test.ts src/oracle-document.test.ts --maxWorkers=1
with_resource_lock_owner scripts/with-broad-workspace-lock.sh \
  pnpm exec tsx docs/research/1349-corpus-validation-diagnosis/map-trace-overflow.mjs
```

The package's read-only generator built and validated all 12 Cases and 12
Traces. It exited 0 and emitted 2,207,113 bytes. The comparison with the
committed corpus also exited 0.

```bash
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-broad-workspace-lock.sh \
  pnpm --silent --filter @dnd/opaque-oracle generate:corpus \
  > /tmp/1349-corpus-prototype-generated.json
cmp /tmp/1349-corpus-prototype-generated.json \
  packages/opaque-oracle/corpus/oracle-evaluation-corpus.json
```

See [the verification output](prototype-observed.txt).

## Baseline execution contexts

The file-based probe in the original diagnosis reproduced the stack
overflow at Trace 5. An independent inline TSX control on the same baseline
accepted both Trace 0 and Trace 5. The control reported the same corpus and
Trace hashes as the file-based probe. The direct call can therefore succeed
in an execution context where the original writer and file-based probe
exhausted the stack.

An independent run of the unmodified baseline no-write corpus command
exited 1 with the same generated validator stack. The candidate's no-write
command exited 0 and emitted the tracked corpus byte for byte.
