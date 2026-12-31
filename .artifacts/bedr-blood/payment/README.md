# Spell payment ownership

Run `./run.sh /absolute/path/to/blood` with the compiler's matching standard
store beside it. The runner verifies each build or program's exit status, and
checks the diagnostic code for each intended refusal. Captured results are in
`verification.txt`. This run used Blood 0.0.26 (`be87d287`), store `33f2e756`.
Source documentation was inspected at `5a7af90`, a different revision.

- `base` settles a payment after returning its same handle for retry. The slot
  stays available during retry, then the successful settlement spends it.
- `runtime` rejects a payment for another caster and one superseded by a newer
  payment. These are checks written in the fixture against caller identity and
  generation. The ownership checker does not infer either check.
- `duplicate` reuses a moved handle. `missing`, `discard-retry`,
  `discard-payload`, and `wildcard` try four ways of losing a live handle.
  `clone-linear` tries to clone it.
- `forge` tries to construct a handle outside the owning namespace. The
  owning namespace can construct or destructure it and has to implement the
  game rules. The compiler requires consumption, which can include forwarding,
  returning, or destructuring a handle. It does not require a particular
  settlement function or prove a slot was spent.
- `cross-namespace` shows the consuming match of the custom linear outcome was
  refused outside its owning namespace despite explicitly public variants and
  payload. `opt-retry` proves an outside caller can consume and retry a
  standard `Option<Payment>`. That adapter conflates rejection with successful
  settlement and serves only as an ownership probe.
- `affine` proves an unmarked handle can be cloned and dropped. It compiles
  and runs while consuming two clones and leaving another handle unused.
- `duplicate-issuer` deliberately shows provenance is a separate concern.
  Two independently constructed slot objects using the same caster and
  generation can accept each other's handles. A production design needs
  authoritative issuer identity or equivalent validation.

These are standalone checked programs. No D&D production code, Quint models,
persistence, synchronization, or distributed retries were tested.
