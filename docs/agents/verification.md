# Focused verification

Use the owning pnpm scripts for the changed boundary. `pnpm typecheck:affected
--base REVISION` selects affected packages; proof and model-based lanes have
separate scripts and resource locks. A changed rules obligation needs its owning
semantic witness, not only an import or coverage receipt.

`pnpm typecheck` checks the Node packages as one program, defined by
[tsconfig.workspace.json](../../tsconfig.workspace.json), so shared sources are
checked once. A package outside that file is checked alone. Each package's own
`typecheck` script still works for focused checks.

Direct Quint or filtered MBT work uses [the MBT lock](../../scripts/with-mbt-lock.sh).
After exit 137, inspect the named process and memory pressure before retrying;
another broad run can repeat or worsen the same resource failure.

A result qualifies the inputs and scope it actually exercised. Before reusing it,
compare source, generated artifacts, configuration, dependencies, and any external
or session state. An unchanged source file alone does not establish that all those
inputs match. Keep accepted qualification separate from a diagnostic experiment.

[Verification commands](../../package.json), [resource locks](../../scripts/with-resource-lock.sh),
and the [Linux verification adapter](../../scripts/linux-verification/README.md)
own execution details. The [review tooling](../../scripts/semantic-review/README.md)
describes what report validation cannot establish.
