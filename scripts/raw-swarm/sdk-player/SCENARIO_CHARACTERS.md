# Scenario character controller

Read `CAPABILITY_CONTEXT.md`, `SCENARIO.md`, `SCENARIO_REVIEW.json` and the
public declarations needed for `@dnd/scenario-character-sdk`. Edit the typed
starter in `characters.ts`.

Make coherent canonical Character Sheet choices for every sheet delegated to
you. Choose among the surfaced creation options rather than copying a preset
or fabricating a parallel build. Leave Initiative, starting positions, GM Table
Decisions and tactics to their owners. Explain the selected builds or the
precise public-SDK gap that prevents a required sheet.

Check and run the source with:

```sh
node tooling/typescript/bin/tsc --noEmit
node character-client.mjs characters.ts
```
