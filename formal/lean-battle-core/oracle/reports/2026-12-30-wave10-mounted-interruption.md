# Wave 10: mounted movement interrupted by a lethal attack

Check the smallest mounted lethal Opportunity Attack composition on production `b0ef1e8a3d9bf1c5431c34233e8cd9db1ae1dbf2`. Three author histories, exact-byte typecheck, independent Phantom replay and the reached movement-owner fault pass their intended checks. Corrected source-bound Quint MBT also passes. Final publication is recorded separately in the checkpoint.

## Actual behavior

The [probe](../mounted-interruption.probe.ts) initializes ordinary runtime test profiles, then changes state only through offered battle-runtime commands and answers. The caster is also the rider; the mount moves and the hostile Fire Giant reacts. Phantom Steed uses one real start-casting action and nine continuation actions across turns. Neither casting time nor mount HP is patched. Both fresh mounts are placed and legally mounted; each rider pays 15 feet and requests the same affordable 10-foot mount departure.

The actual session-context Flame Sword presentation matches the offered mount-targeted attack. Its asked +11 and natural 15 give an ordinary hit, total 26. Asked dice of four sixes plus 7 Slashing and three sixes Fire give 49. Each lethal history answers the actual attacker-to-mount damage-disposition question with ordinary damage. There is one observed attack-roll, damage-dice and disposition question/fill per lethal history. HP reaches 0; overkill cannot independently measure hidden damage-application multiplicity.

| History | Submitted / accepted / refused requests | Observed consequence |
| --- | --- | --- |
| Find Steed, lethal OA | 13 / 12 / 1 | Mount disappears; rider is on foot with its prior 15-foot payment preserved. An actual 5-foot rider move succeeds, bringing payment to 20. Hostile Reaction stays spent. |
| Phantom Steed, lethal OA | 59 / 58 / 1 | Original mount remains at 0 HP with movement spent 0 and its rider retained. Twenty actual end-turn commands advance round 10 to the original fade deadline, round 20; removal leaves rider on foot without Prone. |
| Find Steed, declined OA | 8 / 8 / 0 | Mount survives at 25 HP and pays 10 feet. Hostile Reaction stays available. Actual dismount spends the rider's remaining 15 feet, bringing its payment to 30. |

These are **three unique histories, 80 submitted requests, 78 accepted requests and two expected wrong-responder refusals**, with zero completed battles. Each refusal preserves detached full state and the pending request, followed by successful retry by the offered responder. No disappearance-only Dexterity save is asked. Deleted Find Steed state does not expose its final movement counter; the retained Phantom counter and completed control supply the cost comparison.

The host answers asked appearance/reach facts and reports that the departure leaves the giant's reach. The recovery route reports no provoked attack. This establishes the declared route, not a geometric map or character creation. These are direct runtime transactions, not SDK or MCP play.

## Independent expectations and checks

Expectations were challenged before outcomes using SRD `playing-the-game.md:1100,1108`, `spells.md:2316,4076`, `monsters-A-Z.md:6206` and rulings A160, A213 and A223. The mount provokes; the carried rider does not. Find Steed disappears at 0 HP. Any positive damage ends Phantom Steed and begins its one-minute fade; its dead body retains the rider but cannot move or act. The specific disappearance routes do not add a saving throw or Prone. Cancellation does not refund a spent Reaction. There is no once-per-turn mounting restriction in the cited SRD.

Two nonauthors review rules and code/raw provenance. The independent Phantom execution reproduces all 59 requests and the entire raw JSON byte for byte, including refusal and full expiry. It is a repeated execution of the same history, not a fourth unique history. The inherited recorder checks imported production bytes against the named Git revision; all 1,819 loaded production file pins verify independently. The author's wider 9,662 source/SRD/root pins and final probe hash remain unchanged. These are file counts, not game coverage.

## Reached fault

A private Vite transform bypasses the actual post-interruption movement guard in `packages/battle-runtime/src/battle-reducer/battle-movement.ts` only for an existing 0-HP mover. It edits no production file. One actual hit records the original mount ID, HP 0, prior movement spent 0 and intended cost 10. The Phantom test fails at its intended movement assertion, expected 0, received 10.

All 39 submitted fault inputs match the clean prefix, including the real damage choices and spent Reaction. The first 38 complete raw rows and the final pre-state match. The final state changes only the mount's movement counter, 0 to 10, and its mount-turn-used flag, false to true. The fault run contains 38 accepted requests and one expected refusal; it stops before expiry. The declined negative control passes all eight requests, matches its clean raw JSON and has zero fault hits. Both runs verify the 1,819 original production input pins. This is a planted fault detected by the test, not a discovered production defect.

## Quint MBT and provenance repair

The initial canonical command passed three selected owners with eight traces each, but inherited dependency links later caused the pinned fault runner to reject a foreign workspace source before any test. Its two failed starts had zero tests and zero owner hits. The initial MBT pass remains diagnostic because its imported runtime provenance was incomplete.

Only local dependency links were repaired. The same three owners pass once through filtered Vitest under the MBT lock, seed 10, eight traces per owner and sample cap 200: three tests and 24 actual traces. All recorded package-source pins and local workspace links match before and after. No extra seeds or broad sweep are added. Excluding initialization, named-action reach is 16/20 mounted, 7/8 fading and 4/5 selected identity. Mounted enclosure, end-enclosure, save and teleport-along actions are unreached; fading Dispel and Find Steed past-range rejection are unreached. Action-name reach does not prove every parameter choice. The sample cap is not a trace count.

The relevant owners are `mounted-combat.mbt.test.ts`, `fading-mount.mbt.test.ts` and `find-steed-selected-identity.mbt.test.ts`. None declares an OA interrupting mounted departure. The fading driver uses explicit HP fixtures and shortened duration ticks; selected-identity scenarios use fixture helpers. Their traces do not establish the fresh casting or unshortened expiry above. No specification or driver is removed or weakened.

The first public entrypoint also warmed 186 specifications in 142.042 seconds. Those are compilations, not 186 MBT executions. That single-run startup cost had poor marginal return; the corrected focused run avoids it. Step maxima are bounds, not recorded transition totals. Timings are run costs, not performance comparisons.

## Reproduction and evidence

From the repository root with installed dependencies and verified local workspace links:

```sh
source scripts/resource-lock-owner.sh
export START_TURN_REVISION=b0ef1e8a3d9bf1c5431c34233e8cd9db1ae1dbf2
export START_TURN_EVIDENCE=/tmp/mounted-interruption-replay
DND_VERIFICATION_NEED_GIB=4 with_resource_lock_owner scripts/with-broad-workspace-lock.sh \
  pnpm exec tsc --noEmit -p formal/lean-battle-core/oracle/mounted-interruption.tsconfig.json
DND_VERIFICATION_NEED_GIB=15 with_resource_lock_owner scripts/with-broad-workspace-lock.sh \
  pnpm exec vitest run --config formal/lean-battle-core/oracle/mounted-interruption.config.mjs
```

Frozen probe SHA256 is `2345e121312a4fc28a79aac9882dd147cc0d3bcc63f5a514b3a86f21d8fca209`. Local receipts are under `/tmp/lean-day29/wave10/`: `production/third`, `production/typecheck-final.*`, `production/runtime-summary.json`, `production/root-readback.json`, `rules/factual-review.md`, `review/independent-phantom`, and `mbt/fault-verification.json`, and `mbt/local-linked/{report.md,coverage.json}`. Private fault config, transform/hit receipts, logs and raw prefixes remain with `mbt/fault-{reached,negative}`. Earlier registry/type errors and the unanswered disposition attempt remain archived as harness failures, with no positive credit.

Only formal verification artifacts are authored. No production behavior, Lean model, Quint specification, workflow, BEDR or suppression changes are made. Lean/native qualification from Wave 9 is accepted and not repeated. No current production defect is observed on these histories; no GitHub issue or comment is created. MCP readiness is not established.

Stop expanding this mounted pair after final qualification. More permutations or unchanged saved-corpus sweeps have poor returns. A further campaign needs a concrete new interaction absent from existing checks.
