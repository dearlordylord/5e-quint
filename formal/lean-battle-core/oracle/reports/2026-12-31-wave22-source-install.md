# Once-per-cast source installation experiment

Native Moonbeam now installs its lasting source once after successful payment, before announcements and shared target work. If Concentration ends between the initial recipients, both original saves still finish against their shared roll without recreating the beam. This is an isolated Lean experiment based on `e07f182133d348828b393fb526d293477469e1c4`; production TypeScript, translator, Quint and MBT are unchanged.

## Contract and alternatives

`ActionSpec.sourceEffect : Option EffectKind` defaults to absent. Successful `perform` pays, installs the supported effect on the caster using normalized cast level and existing lifetime clocks, then constructs frames from that state. It adds no choice, response, payment or cleanup. Native Moonbeam removes its target-body source application; its existing empty-area entry inherits the source hook and has an empty body.

A per-recipient announcement still repeats work, and an absent-effect guard cannot distinguish an ended source from a source never created. An unrestricted setup list would introduce unsupported scheduling. The selected single optional effect is the narrower contract. Well-formedness requires casting, registration, consistent Concentration, empty conditions/bars/pins, no during, lingering, tethering or clinging. Invalid authoring is rejected rather than partially interpreted. Callers must supply well-formed rules; public execution does not dynamically validate the entire ruleset.

A Concentration source requires a currently alive caster without Incapacitated at installation. Initial target work remains owed when that test fails. This observes current eligibility, not temporary earlier loss followed by recovery. Arbitrary later bodies and Reactions can still explicitly install effects; no universal non-recreation claim follows.

## Checked behavior

The corrected public Moonbeam histories reach both initial saves and the same Radiant pool of 12. Both recipients finish at 28 HP. When the source ended between recipients it remains absent through completion and the later trigger asks no area save. Intact controls retain the beam, ask the later save and apply half damage to reach 22 HP. Exact payments and recipient marks remain checked. Empty-area casting installs without invented recipients or damage. The independent Fireball control remains in the combined check.

Synthetic data with a stacking source detects duplicate installation by exact singleton equality across two recipients. It verifies normalized fourth-level facts despite supplied level 99/mundane facts, source and clock ownership, lifetime stamping, and an announcement that can observe the newly installed source. Public Counterspell cancellation and Incapacitated interruption controls retain accepted-step/run equalities and well-formed starting rules/states. Generic laws establish payment/install/frame ordering, unchanged default behavior, failed payment, cancellation and current eligibility.

Proof contracts now account for the source operation as well as target-body operations. Resource, roster, termination and preservation conclusions remain; the empty-target theorem states installed-state behavior, with a default-absent corollary retaining the old equation. `ActionSpec.instructions` is proof accounting, not an executable setup language.

## Evidence and reproduction

All raw commands, diagnostics and hashes are retained under `/tmp/lean-program30/wave22/`. Implementation source author `68d77ea96d9e63772d633f8204998a4ad63d832d` passed a fresh full `lake build`, ordinary `check.sh`, and strict changed-source compilation. `implementation/freeze.json` and `final-qualification.json` bind tracked and generated sources, actual Lean 4.37.1 binaries, standard roots and every fresh provider artifact. New checks use its immutable physical `implementation/frozen-library`, not the historical cache.

`laws/kernel3-command.sh` and `examples/kernel2-command.sh` passed ordinary Lean with `-j1 -DwarningAsError=true` and default limits, with before/after source/provider qualification. Earlier proof-construction diagnostics remain available. `check-prior-oracles.sh` passed five prior check groups: reactive armor, effect order, later eligibility, continuation retry and nearest caller. Five counts check groups, not rules, battles or coverage. The durable combined entry point is `oracle/check-cast-setup.sh`; it rebuilds native feature roots and all affected/new oracle roots into a complete private overlay.

Historical Wave20/21 source and logs are pinned in `examples/historical-pins.json`; corrected assertions replace obsolete bug expectations without erasing their evidence. Independent nonauthor review and combined-check results are recorded in `/tmp/lean-program30/wave22/review/` and the final `receipts/22.md` outside the repository.

No product defect, GH update, runtime, MCP or MBT result is claimed. The recorded Cloudkill limitation and adjacent Bane target-side lifetime risk are unchanged. Translator migration and general lifetime/history tracking require separate decisions. Supervisor review decides whether to accept this experimental contract.

Prove It Works selected actual public histories and freshly qualified imports. Laziness Protocol selected one optional effect instead of a general language. Boundary Discipline required explicit unsupported-shape rejection. Independent prediction, implementation, laws, examples and nonauthor review used separate Sol worktrees; review is same-family, not model diversity.
