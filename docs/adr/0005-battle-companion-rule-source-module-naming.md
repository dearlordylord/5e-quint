# Companion rule-source names and generic vocabulary

The June 2026 review kept Find Familiar naming where it identified the source of
lifecycle and Pact mechanics. It chose one generic companion state vocabulary
instead of duplicate aliases. Renaming for symmetry alone would obscure the
rule trace and churn the coverage registry. Distinct mechanics from a second
source were a reason to revisit shared transitions.

[Later changes](https://github.com/dearlordylord/5e-quint/commit/68687725a)
gave the TypeScript modules and shared lifecycle core generic names. The
[Find Familiar Quint slice](../../packages/battle-runtime/battle-runtime-find-familiar.qnt)
still identifies its rule source. The earlier TypeScript naming decision is
historical, not a requirement to rename those modules back. The available record
does not establish a separate rationale for the later rename.
