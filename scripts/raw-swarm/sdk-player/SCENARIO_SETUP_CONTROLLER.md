# Scenario setup controller

Read `CAPABILITY_CONTEXT.md`, `SCENARIO.md`, `SCENARIO_REVIEW.json`,
`CHARACTERS.json`, `SCENARIO_SETUP.md`, `NEUTRAL_SETUP.ts` and `setup.ts`.
Review the neutral source as the baseline and edit only its working `setup.ts`.

Supply only delegated pre-battle choices, including Initiative and delegated
starting placements, through the public SDK. Preserve fixed combatants,
completed sheets, arena, Illumination, environment and object facts. Do not
replace Stat Blocks, omit actors, alter resources or encode later tactics,
objective satisfaction or an ending interpretation in initial state. Do not
add a separate choice schema or rules model.

If no choice remains, leave the source byte-identical. Retain a precise
obstruction for a genuine public-SDK gap; do not call your own delegated choice
an unavailable capability. Run the typecheck in `SCENARIO_SETUP.md`.
