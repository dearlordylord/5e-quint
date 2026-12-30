# Two Hounds after a Reaction

This checks the existing start-turn repair in `36b60fdfe431ff7003ccf8cec1d912829f9f0e52`, followed by tests in `9c188caf14426f86742110fe945122fc80a16fcc` and shipped in [PR1770](https://github.com/dearlordylord/5e-quint/pull/1770). It adds regression evidence, not a production fix.

Two Hounds are actually cast on separate turns. Another creature actually Readies Ray of Frost. The first failed Hound save opens an offered Reaction: one history accepts it and the paired history declines. A second Hound then bites a different enemy. Existing Hound tests decline their windows; the source-turn-strike MBT explicitly excludes these Reaction compositions.

| Revision | Result for the same two histories |
| --- | --- |
| Parent `b0954f013bc025935839b86aa8d89d2111b6a156` | Both fail behaviorally after successful setup. The first enemy takes 8 instead of the supplied 4 damage. The declined route also refuses the second Hound's damage answer. |
| Repair `36b60fdfe431ff7003ccf8cec1d912829f9f0e52` | Both pass. |
| Current `89c8833be7fc414f01d96e567ba70a9f3e22aad5` | Both pass. |

Each successful pair submits 52 runtime operations: 50 accepted and two intentional wrong-responder refusals, each followed by the legal retry. Both enemies lose exactly 4 HP. Accepting the Ray costs only its owner's Reaction, removes its held spell and Concentration, damages the Hound caster once, and slows it by 10 feet. Declining retains the response for the second window. Both Hound effect identities survive, the two casting slots are not charged again, pending work closes, and End Turn reaches the responder's legal next turn with Reaction refresh and the appropriate spell/effect expiry.

Run from the repository root with installed dependencies and a fresh output directory:

```sh
START_TURN_EVIDENCE=/tmp/start-turn-regression \
  bash formal/lean-battle-core/oracle/start-turn-reaction-run.sh
```

The runner uses the resource guard, a focused current TypeScript check, real historical git worktrees, and separate Vitest processes. Cached external dependencies are shared only after lock/workspace/package-resolution equality checks; workspace links point inside each historical checkout. The recorder verifies imported repository TS/JSON bytes against git blobs. The identical probe reaches two histories at each revision; the parent must reproduce the specific repeated-damage/refusal witnesses, not merely fail.

Expectations: SRD `spells.md:2239` (Hound's 4d8), `spells.md:4510` (Ray damage/slowing), `rules-glossary.md:1197,1201–1208` (Reaction/Ready); A219 in `docs/assumptions/space-sight-movement-and-areas.md:233` supplies the two-Hound ordering/target ruling. Perceivability of the failed save is an explicit table premise for the supported mechanical trigger. Initialization is a configured runtime profile, not character creation: Wizard9 with proficiency4 and two available level4 slots; Wizard1 responder; configured HP. No battle state is edited after initialization.

Evidence, failed harness attempts, imported-file hashes, matched setup and independent current replay are retained under `/tmp/lean-day29/wave6/production/`. Parent and repair setup states match exactly; current adds only an empty `movementCostAreas` field. The historical and current closures contain 1,794 and 1,809 imported files, respectively; these are provenance counts, not rule coverage. Two distinct histories are replayed at three revisions; independent replay repeats the current pair.

This is direct production `discoverBattleActs`/`settleBattleRuntimeTransaction` evidence. It does not qualify SDK/MCP, character creation, Lean/native parity, new MBT coverage, unconscious/Stable actors, or source-ending Cloudkill. It does not close the broader [#1333](https://github.com/dearlordylord/5e-quint/issues/1333). No cached Wave5 engine or broad formal-control rerun is claimed.
