# Wave 2: interrupted movement and damage boundaries

Goal: establish whether refused movement or interrupted attacks leak Reactions, movement, spell resources or Concentration.

No resource leak was observed in the qualified histories. One existing question defect, [#507 item 7](https://github.com/dearlordylord/5e-quint/issues/507#issuecomment-8034841437), reproduces through actual Hellish Rebuke. A checked Lean counterexample sharpens the Stable obstruction without changing its scheduler. The formerly missing `OracleRun.olean` source check now passes.

## Reached decisions

| Evidence | What ran | What it establishes |
| --- | --- | --- |
| [Movement and OA](2026-12-29-movement-reaction.md) | Four groups, five executions including a repeated direct control; three reached fault bundles | Cost-invalid threatened movement is refused without state/pending changes. Same-pending retry exactly matches direct play. Offer/decline preserve Reaction; taking the attack spends it. Surviving movement pays afterward; a downed mover's walk is canceled unpaid and End Turn works. |
| [Reaction damage](2026-12-29-concentration-reaction.md) | Eight SDK histories; six complete paired agreements; two known shared-prefix differences; three reached fault bundles | Positive damage absorbed by Temporary HP still asks Concentration; genuine zero damage does not. Failed saves remove the actual sourced effect. Surviving at 1 HP differs from dropping to 0. Paid slots and Reaction remain correct. |
| [Stable contract](2026-12-29-stable-contract.md) | Kernel-checked generic lemmas and a concrete well-formed selected-slot witness; targeted cache recovery and seven existing dice methods | Current Stable start frames suppress meaningful start dispatch and drain without ordinary readiness. Merely visiting that slot cannot establish readiness. Existing theorem statements and executable definitions remain unchanged. |

The movement rejection asserts detached copies of full pre-state and pending values, then proves exact final-state equality to a direct control without identifier normalization. This strengthens an initial live-reference assertion that could miss mutation; no production defect was inferred from that test gap. The retained movement MBT seed 2 passes but reaches no OA branch in its four traces of at most six steps. These new transaction histories supply that missing composition; they do not expand the Quint bridge's claims.

The damage pair actually pays False Life and Expeditious Retreat, then provokes and pays Hellish Rebuke. Legal dice plus a successful Dexterity save and Fire Resistance distinguish 1 damage entirely absorbed by Temporary HP from 0 resolved damage. The native profile uses existing strict translated content; this is a selected battle profile, not full character creation. Resource/cast ledgers explicitly exclude this profile; direct slot, Reaction, HP, Temporary HP and effect-identity assertions provide the stated coverage. Ledger-check counts include refused attempts and are not accepted-input counts.

In the two drop histories, both engines agree through 11 inputs. At input 12, `dice 10 10`, native commits 10 Fire damage against 6 Temporary HP and 2 HP, ends Concentration/Expeditious Retreat and reaches the Warlock's next turn. SDK asks an unnecessary DC 10 Concentration save before committing damage. Answering either 20 or 1 still ends the effect correctly. These are two reproductions of one known defect, not two complete paired agreements or new bugs. The earlier Reaction spend and its later own-turn refresh are recorded separately. Feature-damage [#1427](https://github.com/dearlordylord/5e-quint/issues/1427) and replacement-timing [#1454](https://github.com/dearlordylord/5e-quint/issues/1454) remain separate and unqualified here.

## Proof and provenance limits

Wave 2 baseline is `dc9cce40888f3d3f8bc0b52fb84399249461cc22`. Reused production engine `65a8e9eb93ebbea8f88319033e0ee3a96b636596620844ae055465c422f26c26` was built at `8158f86cc8788d4a13c3598961eedd832304cf08`; source/dependency equivalence is checked rather than relabeling that build. Native `cfc406afc4e60ac249a70579d0fb5a3e1a9d126ef330bf3630ca24d52d64e061` retains its 816 matching published inputs.

The Stable witness deliberately selects a Stable actor for a future scheduler. It is not a reachable old-scheduler history, a counterexample to existing theorems, a global traversal proof or a Heroism repair. Its state and synthetic forced-start rule satisfy their existing well-formedness predicates. Direct dispatch reaches a real question; normal startFrames suppresses it. Existing native behavior is unchanged.

Lake validated retained cache traces and rebuilt invalidated dependencies for `+OracleRun:olean`; no trace/source patch or native relink was used. The exact formerly failing parser method and all seven existing dice methods pass. The new Lean contract passes warnings-as-errors independently and from the integrated root source against the validated local overlay. No full Lean gate, native scenarios, broad workspace suite, new seeds or unchanged 384-case collection was repeated. No production, Quint, workflow or suppression was edited. No MCP readiness or general resource-conservation theorem is claimed.

## Evidence relevant to BEDR

A route proposal is not committed travel. Keep a recoverable ordinary checkpoint after refusal; distinguish offered versus taken Reactions, and resume from the resulting mover state. A160 cancels the entire untracked route debit when the interrupted walk becomes impossible. Incapacitated alone is insufficient; the tested drop causes Unconscious and Speed 0. A194 leaves coordinates and reach exits to the table; these observations establish no engine position.

HP unchanged does not mean no damage. Keep resolved damage, Temporary HP absorption, the actual Concentration question and sourced-effect cleanup distinct. Damage cleanup does not settle replacement-casting timing. This is a formal evidence note only; BEDR and its planner were not modified or contacted.

## Review and next tradeoff

Independent nonauthor rule and code/evidence reviewers inspected final source and raw transitions. Rules review independently ran the movement and complete damage/fault probes. Evidence review independently checked the Lean contract and recovered parser check, audited the final detached-copy correction and reconciled all seven source hashes. Full receipts and reviews are under `/tmp/lean-day29/wave2/`; each lane report gives portable rerun commands. Final publication, issue enrichment and trail audit are recorded in `/tmp/lean-day29/checkpoint.md`.

The few primary histories add new interaction reach; more ordinary survival cases or random seeds would add little. Next candidate is a paired two-reactor movement interruption, contrasting Prone/Speed-0 cancellation with Unconscious removal of remaining attacks. Stable implementation remains a separate proof-design choice: preserve readiness, terminal precedence and existing frame/fuel/turn/stack/no-end conclusions before changing traversal. No broad rewrite is proposed.
