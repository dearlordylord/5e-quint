# Preserving fresh work after Concentration loss

Wave25 asks whether an ended casting's pending lasting work can be revoked without deleting fresh work by the same caster. Base is `343e413a55c76cd2217bf2efaf4e5cf17a8210cf`. This is a bounded oracle experiment and reached ownership evidence, not an installed interpreter repair.

## Reached distinction

Bane applies before the spell ends (`.references/srd-5.2.1/spells.md:695–697`). Concentration loss ends its effect; another Concentration effect ends the previous one (`rules-glossary.md:453–455`). A190 preserves owed immediate work but keeps lasting effects ended. A230 separates genuine loss from an empty lapse (`docs/assumptions/rolls-hits-and-reactions.md:525–527,915–920`).

[FreshLifetimeWork](../FreshLifetimeWork.lean) casts native Bane against three recipients. The first fails and establishes Concentration. After the second fails, the caster accepts a paid synthetic source-role response. It ends old Concentration and installs a fresh synthetic self effect granting `+1d6` on attacks. Public steps start from WF/Ready. Checked answer/runAuto/unwind equations expose the actual loss and fresh suffix. Old caller and fresh response share source0.

The response spends one Reaction, one synthetic resource use and its mark, without a second spell slot. Concentration well-formedness requires a fresh installer to end its own source first. The equal-price intact control therefore has no fresh suffix. Wave24's no-fresh never-established history remains the normative A230 control. The new empty-lapse-plus-fresh variant preserves current execution only; A230 does not settle every later interaction after activation of a different Concentration effect.

Current execution recreates later old Bane penalties after genuine loss while retaining the fresh effect. Subsequent accepted attack steps observe both old `−1d4` and fresh `+1d6`, with exact payments and marks. These are synthetic Lean interruptions, not production intertarget execution.

## Bounded continuation experiment

[OwnedLifetimeContinuation](../OwnedLifetimeContinuation.lean) keeps the current automatic response procedure separate from an explicitly supplied old-casting continuation. It resolves the actual loss subject, checks the guard and pre-event Concentration, and invalidates pending Concentration installers only in that bounded old segment. It runs the response unchanged and resumes ordinary `unwind`. There is no new State field, pre-save active marker or spell-name branch.

The segment premise matters. The prototype does not discover ownership from source equality or arbitrary stack position. Its scope is one automatic response procedure, an identified native Bane caller, no fresh response siblings in that caller and no summoned leavers. Generic response holes, cancellation, nested casting and other loss routes remain unproved.

Checked laws preserve current response execution, other-source caller procedures, and the order of retained saves, immediate damage and marks. Damage preservation is structural; these Bane histories execute no damage. Reached examples retain the fresh response and attack bonus while removing the old later Bane penalty. Original Wave24 genuine-loss, no-fresh never-established and intact paths preserve exact costs. A later native recast from the repaired result remains lawful. There is no permanent ban on the caster.

## Independent contrary histories

[LifetimeOwnershipControls](../LifetimeOwnershipControls.lean) supplies two separately authored controls. Each reaches the destructive rewrite before checking a subsequent accepted attack.

First, a paid source-role response ends old Bane and installs a fresh synthetic `−1d6` attack penalty on recipient2. Filtering every pending instruction by source deletes it. Preserving the response retains it. Both variants remove old Bane installers, retain recipient3's owed save and preserve payment/HP. Recipient2's later attack asks for `−1d6` only when fresh work survives.

Second, a paid `Aim.each (.targetAnd .exempt)` response reaches an accepted volley answer and expands into fresh procedures for recipients2/3. Only recipient2 has the feature guarding the loss instruction, so recipient3 does not end the fresh effects again. A fresh sibling is already in suspended rest at the first loss. Preserving only the current procedure deletes recipient3's fresh installer. Preserving the whole explicit response group retains it. Recipient3's later attack exposes `−1d6` versus none, while HP, payment, recipient2's fresh effect and the owed save agree.

These are two reached model counterexamples, not product defects or completed battles. They disprove blanket source filtering and the assumption that everything below the current procedure belongs to the old casting. They do not refute the single-procedure prototype within its premise.

## Recommendation and limits

Keep the whole response group distinct from the interrupted casting through volley expansion. Carry that construction boundary to the loss handler or prove equally strong ownership. `runAuto` owns current instructions and `unwindWith` owns remaining frames (`Dnd/Step.lean:1869–1873,1967–1985`). Editing stale State.stack inside exec cannot replace them. Response creation and the volley answer create the group boundary (`:1317–1326,2278–2280`).

No general ownership representation or epoch is selected. Next retain the response group while it expands and pauses, then test a nested new casting. Death, Incapacitated, replacement and summoned-leaver cleanup need their own pre-event evidence. Target-local expiry is not automatically source loss. Do not install this bounded prototype as a universal repair.

Historical Wave23/24 counterexamples stay on unchanged interpreter sources. There are no Dnd, production, translator, Quint/MBT or workflow edits. Wave23 production grouped-outcome obstruction and postcast controls are not repeated. There is no new confirmed product defect, GitHub action or readiness claim.

## Verification

Permanent focused entrypoint is `oracle/check-owned-lifetime.sh`. Run it through the normal resource guard with 15 GiB declared before acquisition; supply a complete qualified prerequisite library through `LEAN_PATH` or build it first. The exact qualified rerun is `/tmp/lean-program30/wave25/review/check-command.sh`. The entrypoint privately rebuilds Basic/Bane, accepted lifetime dependencies and the three new oracle roots using ordinary `lean -j1 -DwarningAsError=true`, default limits and the repository resource guard. The unchanged accepted Wave22 prerequisite library is reused only after source, generated-origin, artifact and Lean/lake/standard-root qualification. This is not a fresh whole-library gate.

Exact author commands and failed development diagnostics are retained under `/tmp/lean-program30/wave25/{fresh,owner,controls}/`. Independent nonauthor review, final command/exit, before/after qualification, source freeze and publication are in `review/` and `receipts/25.md`. No assertion or limit was weakened. Verification planning executes no workspace checks. No runtime, MCP, Quint/MBT or full-battle run occurs in this wave.

Prove It Works selected accepted histories and later attack questions after the actual rewrite. Separate Before Serializing Shared State gave witness, prototype, controls and nonauthor review separate worktrees. Sol review is independent authorship, not model diversity.
