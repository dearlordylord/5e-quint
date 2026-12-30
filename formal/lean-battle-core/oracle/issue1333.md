# #1333: Sphere End Turn into Cloudkill start

Current production `0b267d62fb1c88222f5fcc25e2b41047332665b8`: **ISSUES**, with a reproducible diagnostic. Eight distinct routes produce three RAW passes and five failures; independent replay reproduces all eight raw receipts byte for byte. Five routes settle and accept the next End Turn from A to B. Three remain pending at refused Concentration answers.

A casts Cloudkill, B casts Flaming Sphere, C Readies Ray of Frost, and D ends immediately before A starts. These are separate Concentration owners. Setup uses offered casts/Ready and `settleBattleRuntimeTransaction`, with no state edits after normal runtime-profile initialization. A is a level 9 Wizard with proficiency bonus +4; B is level 3; C/D are level 1, all configured with 100 HP. The table supplies only asked facts: D ends within 5 feet of Sphere; Cloud moves into the listed creatures; C has legal range/sight to the Ray target outside fog on accepted-Ray routes. Perceivability of the supported failed-save trigger is an explicit scene premise.

| Route | Current result |
| --- | --- |
| `sphere-loss` | PASS: Ray hits B, Concentration ends Sphere; D still takes Sphere 2 then Cloud 5. |
| `sphere-kept` | PASS: B preserves Sphere; same D damage, one Ray and one Reaction. |
| `two-zone-declined` | Settles, but 3 windows instead of 2; D ends at 89 HP instead of 93. One Sphere 2 fill and one Cloud 5 fill were supplied. |
| `cloud-loss` | Settles after Ray hits A and ends Cloud; D96 instead of RAW93. Known Cloud 5 cancellation alone predicts 98; the additional 2 loss is separate. |
| `cloud-kept` | Refuses B's legitimate Sphere-Concentration answer after Cloud damage. Checkpoint D85/B100; no final-result credit. |
| `cloud-two-declined` | Same refusal at B's Concentration answer; checkpoint D83/B100. No final-result credit. |
| `cloud-three-declined` | D/B/C fail Cloud saves; refuses C's held-Ready Concentration answer. D/B95 are reached; C's damage remains unfinished. |
| `two-zone-no-ready` | PASS control: no windows, D93. |

For `two-zone-declined`, D98 becomes96 on an extra declined Cloud window, before any Cloud damage roll; the sole Cloud 5 answer then changes96 to89, another 7 rather than 5. This accounts for 4 excess damage beyond Sphere 2+Cloud 5. For `cloud-loss`, D98 becomes96 when A's Concentration-loss answer settles, without any Cloud damage roll. The retained Sphere 2 prefix is being applied again; this is distinct from A190's documented Cloud source-loss limit. Original play1 is repaired on this route, while the mixed decline behavior remains wrong. The three-target route includes the Ready owner's real Concentration obligation; it does not establish the outcome for three nonconcentrating victims.

Eight routes submit 155 operations: 152 accepted and 3 refused. Those refusals are defects under investigation, not intentional negative controls. RAW assertions remain failing; `.probe.ts` runs only through its explicit diagnostic config, outside default test discovery. No bad result is converted to an expected pass. Slots, zone/effect identities, Reaction/held spell ownership, pending closure and next-turn checks pass on the five settled routes; refused prefixes do not reach those final assertions.

Replay from a checkout with these production bytes and installed dependencies; the command currently exits 1:

```sh
. scripts/resource-lock-owner.sh
START_TURN_REVISION=0b267d62fb1c88222f5fcc25e2b41047332665b8 START_TURN_EVIDENCE=/tmp/issue1333-replay \
  with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm exec vitest run \
  --config formal/lean-battle-core/oracle/issue1333.config.mjs
```

The thin config reuses the unchanged Wave6 recorder: actual imported repository TS/JSON must match git blobs. The final closure has 1,806 files, a provenance count, not rule coverage. Focused TypeScript checking passed on the exact probe bytes before the filename-only rename; the retargeted include was checked afterward. No bundle, historical/Hound matrix, broad suite or production edit was needed. Raw evidence, frozen hashes, typecheck equivalence and independent receipts are under `/tmp/lean-day29/wave7/production/` and `/tmp/lean-day29/wave7/review/`.

Expectations come from SRD `spells.md:2526` (Sphere 2d6), `spells.md:1034–1036` (Cloud 5d8 and start movement), `rules-glossary.md:457,1197,1201–1208` (Concentration/Reaction/Ready), and A190 at `docs/assumptions/rolls-hits-and-reactions.md:503–513`. A190 explicitly labels canceled first-failed Cloud damage an implementation limit, not a RAW exception. This adds evidence to existing [#1333](https://github.com/dearlordylord/5e-quint/issues/1333), not a production fix or closure. Direct runtime only: no SDK/MCP, save/load, Lean/native or new MBT qualification.
