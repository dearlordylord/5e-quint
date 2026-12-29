# Opening law reporting

An independent `LawViolation` thrown by `Duel.open` ends that seed as a new
opening finding, with no admitted battle. It does not retry a different roster. The driver prints the seed and
roster, saves the setup with no accepted inputs, and exits unsuccessfully even
when enough other seeds complete. Typed `Unsupported` or `Rejected` setup refusals may retry within the existing
eight-roster limit. Generic exceptions and comparator `SKIP` results remain
infrastructure failures; they cannot become invented rule signatures. Each
opening owns its setup and diagnostics separately from any later admission.

Run the focused reporting regression from the repository root:

```sh
pnpm exec node formal/lean-battle-core/oracle/fuzz/opening-law-report.test.mjs
```

This is a **test protocol fault**, not an engine or SRD fault qualification.
It copies the actual driver, `Duel.open`, laws, Reaction ledger, supervisor and
checkpoint into an isolated temporary directory. A test adapter gives one creature
no Reaction at the opening, which the actual ledger refuses; a test subclass supplies successful command protocol for the
other nineteen seeds. Nineteen of twenty requested seeds reach their command horizons, meeting the
95% threshold. The other seed has one opening-law probe and no admission;
`newOpenings` is one and `newBattles` is zero. Only the opening finding makes
the run fail. The saved empty-input
replay reproduces that opening exception. Separate controls check rosters with
no team, typed Unsupported/Rejected setup refusals, admission and fatal ordinary
exceptions. The accounting regression adds malformed/missing native records,
actual native process-error shapes, genuine well-formed opening differences and
a zero-command admitted law failure. These controlled records test reporting,
without claiming new production game-rule defects.

No generated oracle files, built engine or Lean binary are needed. The printed
temporary evidence directory contains child output, opening traces, checkpoints
and replay files. `pnpm test:formal-engine-controls` also runs this file, and the
separate nightly controls job runs that route. It does not qualify the Reaction ledger, an engine opening rule, or all of #1380.
