#!/usr/bin/env bash
set -euo pipefail
content=packages/surface/content
membership=packages/surface/src/surface/srd-unit-publication-membership.json
aggregate=packages/surface/src/surface/generated/srd-unit-aggregate.ts
publication=packages/surface/publication/srd-surface.json
play=packages/mcp/src/srd-authored-sneak-source-experiment
source=rogue_sneak_attack
alias=rogue_slate_sneak_attack
changed=(
  "$content/class_rogue.dhall" "$content/class_rogue.json"
  "$content/rogue_cunning_strike.dhall" "$content/rogue_cunning_strike.json"
  "$membership" "$aggregate" "$publication" "${publication%.json}.schema.json"
)
git diff --quiet HEAD -- "${changed[@]}"
for new_file in "$content/$alias.dhall" "$content/$alias.json" "$play.test.ts"; do
  test ! -e "$new_file"
done
cleanup() {
  git restore -- "${changed[@]}"
  rm -f -- "$content/$alias.dhall" "$content/$alias.json" "$play.test.ts"
}
trap cleanup EXIT

echo "SRD authoring: rename Unit, change class grant and follow-up source"
sed -e "s/$source/$alias/g" -e 's/name = "Sneak Attack"/name = "Slate Sneak Attack"/' \
  "$content/$source.dhall" > "$content/$alias.dhall"
sed -i "s/$source/$alias/g" "$content/class_rogue.dhall" \
  "$content/rogue_cunning_strike.dhall" "$membership"
for edited in "$alias" class_rogue rogue_cunning_strike; do
  dhall-to-json --omit-empty --file "$content/$edited.dhall" --output "$content/$edited.json"
done
echo "SRD publication: strict JSON peer selection and public aggregate"
pnpm generate:surface-unit-aggregate
pnpm exec tsx scripts/generate-surface-publication.ts
echo "MCP: production SRD catalog, character creation, native battle admission and play"
cp "$play.test-support.ts" "$play.test.ts"
pnpm --dir packages/mcp exec vitest run --bail 1 --reporter verbose src/srd-authored-sneak-source-experiment.test.ts
