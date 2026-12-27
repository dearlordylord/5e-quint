# Sourced: `repo` is the checkout of the main repository, `pin` the commit it is at. Nothing is pinned any more, a run only says what it used.
# The same rule as in tools/port/content.py: DND_REPO, or else the repository in which this project is formal/lean-battle-core/.
repo="${DND_REPO:-$(dirname "${BASH_SOURCE[0]}")/../../..}"
[[ -d $repo/packages/surface/content ]] || { echo "no packages/surface/content in $repo: set DND_REPO to a checkout of dearlordylord/5e-quint"; exit 2; }
repo="$(cd "$repo" && pwd)"
pin="$(git -C "$repo" rev-parse --short=9 HEAD)"
[[ -z $(git -C "$repo" status --porcelain -- packages .references/srd-5.2.1) ]] || pin+="+changes"
