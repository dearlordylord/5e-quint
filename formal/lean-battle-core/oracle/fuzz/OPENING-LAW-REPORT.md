# Opening law reporting

An independent `LawViolation` thrown by `Duel.open` ends that seed as a new
finding. It does not retry a different roster. The driver prints the seed and
roster, saves the setup with no accepted inputs, and exits unsuccessfully even
when enough other seeds complete. Other opening errors retain the existing
eight-roster retry limit.

Run the focused reporting regression from the repository root:

```sh
pnpm exec node formal/lean-battle-core/oracle/fuzz/opening-law-report.test.mjs
```

This is a **test protocol fault**, not an engine or SRD fault qualification.
It copies the actual driver, `Duel.open`, laws, Reaction ledger, supervisor and
checkpoint into an isolated temporary directory. A test adapter gives one creature
no Reaction at the opening, which the actual ledger refuses; a test subclass supplies successful command protocol for the
other nineteen seeds. Nineteen of twenty seeds reach the end, meeting the 95%
threshold, so only the opening finding makes the run fail. The saved empty-input
replay reproduces that opening exception. Separate controls check rosters with
no team and the existing Unsupported, admission and ordinary roster failures.

No generated oracle files, built engine or Lean binary are needed. The printed
temporary evidence directory contains child output, opening traces, checkpoints
and replay files. `pnpm test:formal-engine-controls` also runs this file, and the
separate nightly controls job runs that route. It does not qualify the Reaction ledger, an engine opening rule, or all of #1380.
