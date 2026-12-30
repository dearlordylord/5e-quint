#!/usr/bin/env bash
# Changes one admission rule at a time in a copy and reports which rows fail.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
experiments=docs/design/battle-execution/experiments
rows=$experiments/admitted-step-boundary/author-label-collision.ts
work=$(mktemp -d "$PWD/node_modules/.spark-controls-XXXXXX")
trap 'rm -rf "$work"' EXIT

copy() {
  rm -rf "${work:?}/tree"
  mkdir -p "$work/tree/$experiments/admitted-step-boundary/spark-admission" "$work/tree/packages/battle-runtime"
  cp -r "$experiments/ordered-hit" "$work/tree/$experiments/"
  cp "$rows" "$work/tree/$experiments/admitted-step-boundary/"
  cp "$experiments/admitted-step-boundary/spark-admission/owner.ts" "$work/tree/$experiments/admitted-step-boundary/spark-admission/"
  cp -r packages/battle-runtime/src packages/battle-runtime/package.json "$work/tree/packages/battle-runtime/"
  ln -s "$PWD/packages/battle-runtime/node_modules" "$work/tree/packages/battle-runtime/node_modules"
}

mutate() {
  python3 - "$work/tree/$experiments" "$1" <<'PY'
from pathlib import Path
import sys

root, control = Path(sys.argv[1]), sys.argv[2]
core = root / "ordered-hit/core.ts"
owner = root / "admitted-step-boundary/spark-admission/owner.ts"


def change(path, *pairs):
    source = path.read_text()
    for before, after in pairs:
        assert source.count(before) == 1, (path.name, source.count(before), before)
        source = source.replace(before, after)
    path.write_text(source)


settled_check = "  if (admission <= battle.settled)\n    return { kind: \"settled\", battle, world: battle.world };\n"
issued_check = "  if (!battle.waiting || admission !== nextAdmission(battle))\n    throw new Error(`Admission ${admission} was never issued`);\n  return advance(battle, battle.waiting.answers, procedure, options);\n"
revisit_runs = "  return advance(battle, battle.waiting?.answers ?? [], procedure, options);\n"


def identity(expression):
    # The owner forgets its number. A repeat is recognized from the damage itself.
    change(
        core,
        ("      checkHitPointAmount(amount);\n      const creature = world.creatures[target];\n",
         f"      checkHitPointAmount(amount);\n      const identity = {expression};\n      if (Object.hasOwn(world.losses, identity)) throw new Error(\"Repeated damage\");\n      const creature = world.creatures[target];\n"),
        ("losses: { ...world.losses, [id]: priorLoss + hpLoss }",
         "losses: { ...world.losses, [identity]: priorLoss + hpLoss }"),
    )
    change(
        owner,
        (settled_check, ""),
        (issued_check, revisit_runs),
        ("  const played = play(procedure, battle.world, answers, options);\n",
         "  let played;\n  try {\n    played = play(procedure, battle.world, answers, options);\n  } catch (error) {\n    if (!(error instanceof Error) || error.message !== \"Repeated damage\") throw error;\n    return { kind: \"settled\", battle, world: battle.world };\n  }\n"),
    )


match control:
    case "label":
        identity("id")
    case "payload":
        identity("JSON.stringify([source, target, amount])")
    case "finished-admission-runs-again":
        change(owner, (settled_check, ""), (issued_check, revisit_runs))
    case "finish-at-damage":
        # Written damage closes the admission although its response is owed.
        change(owner, ("battle: { ...battle, waiting: { answers } }",
                       "battle: JSON.stringify(world.losses) === JSON.stringify(battle.world.losses) ? { ...battle, waiting: { answers } } : { world, settled: admission }"))
    case "unchecked-answer":
        change(owner, ("    admission !== nextAdmission(battle) ||\n    !waiting ||\n    index !== waiting.answers.length\n",
                       "    !waiting\n"))
    case "none":
        pass
PY
}

expect() {
  local control=$1 first=$2 status=0 output
  copy
  mutate "$control"
  output=$(pnpm exec tsx "$work/tree/$rows" 2>&1) || status=$?
  printf '== %s (exit %s)\n%s\n' "$control" "$status" "$output"
  if [[ "$first" == none ]]; then
    [[ "$status" == 0 ]]
  else
    [[ "$status" != 0 && "$(grep -m1 '^FAIL' <<< "$output")" == "FAIL $first "* ]]
  fi
}

expect none none
expect label 1
expect payload 2
expect finished-admission-runs-again 1
expect finish-at-damage 3
expect unchecked-answer 5
echo "Every control failed first at its expected row."
