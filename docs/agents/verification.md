# Focused verification

Use the owning pnpm scripts for the changed boundary. `pnpm typecheck:affected
--base REVISION` selects affected packages; proof and model-based lanes have
separate scripts and resource locks. A changed rules obligation needs its owning
semantic witness, not only an import or coverage receipt.

`pnpm typecheck` checks the Node packages as one program, defined by
[tsconfig.workspace.json](../../tsconfig.workspace.json), so shared sources are
checked once. A package outside that file is checked alone. Each package's own
`typecheck` script still works for focused checks, but the shared program
rejects unused locals and the scripts of battle-runtime,
character-battle-runtime, mcp and opaque-oracle do not, so a focused check can
pass where `pnpm typecheck` fails.

Type checking uses TypeScript 7.1. The alias `@typescript/native-7.0` keeps 7.0
for declaration emit, the npm distribution build and MCP operation accounting,
whose launcher internals and compiler APIs changed in 7.1; it can go once those
run on 7.1.

Direct Quint or filtered MBT work uses [the MBT lock](../../scripts/with-mbt-lock.sh).
After exit 137, inspect the named process and memory pressure before retrying;
another broad run can repeat or worsen the same resource failure.

CI runs only the three model-based files that run in
[hit-order-mbt.yml](../../.github/workflows/hit-order-mbt.yml). Whoever changes a
model, its driver or the runtime behavior it checks runs that model's file and
says in the PR which files ran. Some files already fail on master
([#1443](https://github.com/dearlordylord/5e-quint/issues/1443)): compare a failure
with the base before you change a driver or an expectation.

A result qualifies the inputs and scope it actually exercised. Before reusing it,
compare source, generated artifacts, configuration, dependencies, and any external
or session state. An unchanged source file alone does not establish that all those
inputs match. Keep accepted qualification separate from a diagnostic experiment.

[Verification commands](../../package.json), [resource locks](../../scripts/with-resource-lock.sh),
and the [Linux verification adapter](../../scripts/linux-verification/README.md)
own execution details. The [review tooling](../../scripts/semantic-review/README.md)
describes what report validation cannot establish.
