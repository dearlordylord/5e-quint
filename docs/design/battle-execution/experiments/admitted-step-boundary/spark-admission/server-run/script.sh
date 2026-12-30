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
phase spark-rows pnpm exec tsx $E/admitted-step-boundary/author-label-collision.ts
phase spark-controls bash $E/admitted-step-boundary/spark-admission/controls.sh
# The proposed call-site change, in a disposable copy.
W=$PWD/node_modules/.spark-callsites
mkdir -p $W/$E/admitted-step-boundary $W/packages/battle-runtime
cp -r $E/ordered-hit $E/composition-series $W/$E/; cp -r $E/admitted-step-boundary/spark-admission $W/$E/admitted-step-boundary/
cp -r packages/battle-runtime/src packages/battle-runtime/package.json $W/packages/battle-runtime/
ln -s $PWD/packages/battle-runtime/node_modules $W/packages/battle-runtime/node_modules
phase call-sites-apply bash -c "cd $W && patch -p1 < $PWD/$E/admitted-step-boundary/spark-admission/call-sites.patch"
phase call-sites-series pnpm exec tsx $W/$E/composition-series/run.ts --seed 1349 --runs 512 --list-interactions
phase call-sites-trial pnpm exec tsx $W/$E/ordered-hit/trial.ts
tail -2 "$out/call-sites-trial.log"
rm -rf $W
exit $bad
