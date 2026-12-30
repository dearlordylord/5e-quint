set -uo pipefail
E=docs/design/battle-execution/experiments
bad=0
phase() { local n=$1; shift; "$@" > "$out/$n.log" 2>&1; local s=$?; echo "$n $s" | tee -a "$out/exits.txt"; [ $s = 0 ] || bad=1; }
phase composition-series pnpm exec tsx $E/composition-series/run.ts --seed 1349 --runs 512 --list-interactions
phase ordered-hit-pressure pnpm exec tsx $E/ordered-hit/pressure.ts
phase diverse-pending-work pnpm exec tsx $E/composition-series/diverse-pending-work.ts --seed 1349 --runs 32
phase ordered-hit-authority pnpm exec tsx $E/ordered-hit/authority-trial.ts
phase roll-mode-probe pnpm exec tsx $E/ordered-hit/roll-mode-probe.ts
phase brutal-strike-roll-sources pnpm exec tsx $E/ordered-hit/brutal-strike-roll-sources.ts
phase aura-shield-after-spikes pnpm exec tsx $E/composition-series/aura-shield-after-spikes.ts
phase aura-replacement-ray-shield pnpm exec tsx $E/composition-series/aura-replacement-ray-shield.ts
phase topple-prone-brutal-strike pnpm exec tsx $E/composition-series/topple-prone-brutal-strike.ts
phase ordered-hit-trial pnpm exec tsx $E/ordered-hit/trial.ts
phase spark-rows pnpm exec tsx $E/admitted-step-boundary/author-label-collision.ts
phase aura-sighted pnpm exec tsx $E/composition-series/aura-blinded-rebuke.ts sighted
phase aura-blinded pnpm exec tsx $E/composition-series/aura-blinded-rebuke.ts blinded
phase rebuke-self-source pnpm exec tsx $E/composition-series/rebuke-self-source-control.ts
phase rebuke-sight-per-source pnpm exec tsx $E/composition-series/rebuke-sight-per-source.ts
phase spark-controls bash $E/admitted-step-boundary/spark-admission/controls.sh
phase rebuke-sight-per-source-control bash $E/composition-series/rebuke-sight-per-source-control.sh
# Without the live Blinded source the second attack must stop at its question.
pnpm exec tsx $E/composition-series/aura-blinded-rebuke.ts drop-live-source > "$out/aura-drop-live-source.log" 2>&1; s=$?
echo "aura-drop-live-source $s, expected 1" | tee -a "$out/exits.txt"; [ $s = 1 ] || bad=1
exit $bad
