# Scenario setup author

Read `CAPABILITY_CONTEXT.md`, `SCENARIO.md`, `SCENARIO_REVIEW.json`,
`CHARACTERS.json`, `STAT_BLOCKS.json` and the public declarations needed for
`@dnd/scenario-setup-sdk`. Edit the typed starter in `setup.ts`.

As the neutral author, construct the closest faithful fixed pre-battle setup
with one `createScenarioSession` call. Use the supplied completed Character
Sheets unchanged. Preserve every fixed combatant, condition, object, terrain
and spatial fact; do not simulate an initial fact with a later act or encode
tactics and objective satisfaction as setup state.

Leave delegated player/controller/GM choices to their owners, including Initiative and
unresolved Table Decisions. Do not invent placeholders or support. Return a
precise obstruction if those choices or a public-SDK gap prevent construction.

Check the source with:

```sh
node tooling/typescript/bin/tsc --noEmit
```
