#!/usr/bin/env bash
# Changes one admission rule at a time in a copy and checks where each one is caught.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
experiments=docs/design/battle-execution/experiments
rows=$experiments/admitted-step-boundary/author-label-collision.ts
work=$(mktemp -d "$PWD/node_modules/.spark-controls-XXXXXX")
trap 'rm -rf "$work"' EXIT

copy() {
  rm -rf "${work:?}/tree"
  mkdir -p "$work/tree/$experiments/admitted-step-boundary/spark-admission" "$work/tree/packages/battle-runtime"
  cp -r "$experiments/ordered-hit" "$experiments/composition-series" "$work/tree/$experiments/"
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


runs = "  const played = play(procedure, from, answers, options);\n"
settles = "  if (!waiting || admission <= settled) return { kind: \"settled\", battle };\n"
runs_again = "  if (!waiting)\n    return advance(battle, { from: battle.world, answers: [] }, procedure, options);\n"
waits = "battle: { ...battle, world, waiting: { from, answers } }"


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
        (settles, runs_again),
        (runs, "  let played;\n  try {\n    played = play(procedure, from, answers, options);\n  } catch (error) {\n    if (!(error instanceof Error) || error.message !== \"Repeated damage\") throw error;\n    return { kind: \"settled\", battle };\n  }\n"),
    )


match control:
    case "label":
        identity("id")
    case "payload":
        identity("JSON.stringify([source, target, amount])")
    case "finished-admission-runs-again":
        change(owner, (settles, runs_again))
    case "finish-at-damage":
        # Written damage closes the admission although its response is owed.
        change(owner, (waits, "battle: JSON.stringify(world.losses) === JSON.stringify(from.losses) ? { ...battle, world, waiting: { from, answers } } : { world, settled: admission }"))
    case "unchecked-answer":
        change(owner, ("    !waiting ||\n    admission !== nextAdmission(battle) ||\n    index !== waiting.answers.length\n",
                       "    !waiting\n"))
    case "waiting-shows-the-admitted-world":
        change(owner, (waits, "battle: { ...battle, waiting: { from, answers } }"))
    case "refusal-shows-the-admitted-world":
        change(owner, ("return { kind: \"refused\", battle };",
                       "return { kind: \"refused\", battle: { ...battle, world: waiting?.from ?? battle.world } };"))
    case "admission-zero-is-settled":
        change(owner, ("!Number.isInteger(admission) || admission < 1 || ", ""))
    case "answer-ignores-the-admission":
        change(owner, ("    admission !== nextAdmission(battle) ||\n", ""))
    case "revisit-ignores-the-admission":
        change(owner, (settles, settles.replace(" || admission <= settled", "")))
    case "admit-over-a-waiting-one":
        change(owner, ("  if (battle.waiting) throw new Error(\"An earlier admission is still waiting\");\n", ""))
    case "return-at-another-position":
        change(owner, ("returned = isDeepStrictEqual(position(world), position(battle.world));", "returned = true;"))
    case "return-without-the-question":
        change(owner, ("let returned = false;", "let returned = true;"))
    case "question-label-must-match":
        change(owner,
               ("Readonly<{ from: World; answers: readonly unknown[] }>", "Readonly<{ from: World; answers: readonly unknown[]; prompt?: string }>"),
               ("  const { waiting } = battle;\n  if (\n", "  const { waiting } = battle;\n  if (waiting?.prompt !== prompt) return { kind: \"refused\", battle };\n  if (\n"),
               ("{ admission, index }: QuestionId", "{ admission, index, prompt }: Question"),
               (waits, "battle: { ...battle, world, waiting: { from, answers, prompt } }"))
    case "position-before-saving":
        change(owner, ("return JSON.parse(JSON.stringify({ ...world, losses: undefined }));", "return { ...world, losses: undefined };"))
    case "settled-reported-as-waiting":
        change(owner, (settles, settles.replace("\"settled\"", "\"waiting\" as never")))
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

# Another program that revisits an admission must stop at its own check.
expect_program() {
  local control=$1 check=$2 status=0 output
  shift 2
  copy
  mutate "$control"
  output=$(pnpm exec tsx "$work/tree/$experiments/$1" "${@:2}" 2>&1) || status=$?
  printf '== %s in %s (exit %s)\n' "$control" "$1" "$status"
  if [[ "$check" == none ]]; then
    [[ "$status" == 0 ]]
  else
    [[ "$status" != 0 ]]
    grep -m1 -F -- "$check" <<< "$output"
  fi
}

expect none none
expect label 1
expect payload 2
expect finished-admission-runs-again 1
expect finish-at-damage 3
expect unchecked-answer 5
expect waiting-shows-the-admitted-world 3
expect refusal-shows-the-admitted-world 5
expect admission-zero-is-settled 6
expect answer-ignores-the-admission 7
expect revisit-ignores-the-admission 7
expect admit-over-a-waiting-one 7
expect return-at-another-position 8
expect return-without-the-question 8
expect question-label-must-match 9
expect position-before-saving 10

series=(composition-series/run.ts --only admission --runs 0)
expect_program none none "${series[@]}"
expect_program finished-admission-runs-again '"label":"author rename repeats damage after reload","actual":14,"expected":18' "${series[@]}"
expect_program settled-reported-as-waiting '"label":"revisited Spark","actual":"waiting","expected":"settled"' "${series[@]}"
expect_program none none ordered-hit/trial.ts
expect_program finished-admission-runs-again 'The finished maul ran again' ordered-hit/trial.ts
expect_program finish-at-damage 'The maul lost an owed question' ordered-hit/trial.ts
echo "Every control was caught first at its expected check."
