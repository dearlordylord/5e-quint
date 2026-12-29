# Reanimated movement and automatic starts

Five production histories exercise a Skeleton made by Animate Dead, Plant Growth movement prices, and Heroism at the start of an ordered or unordered turn. This adds automatic-start composition to the existing separate movement and reanimation checks. It changes no production rule or Lean model.

Production revision `8158f86cc8788d4a13c3598961eedd832304cf08` is frozen. The [test](../movement-orders.test.ts) imports production source and battle-play helpers from the same isolated checkout. It does not use the bundled oracle engine. The [fault configuration](../movement-orders.config.mjs) changes uniquely matched source expressions in memory. The [runner](../movement-orders-run.sh) retains the executable method. Raw snapshots, source hashes, results and logs are in `/tmp/lean-day29/interactions/reviewed/`.

## Reached behavior

All histories complete the real ten-turn Animate Dead casting. The caller reports bones at the actual reanimation question. This creates a new Skeleton, not the revival of a Stable creature. Each history then casts Plant Growth and Heroism. The caller explicitly answers the requested geometry and willing-target facts. Willingness is a premise, not inferred from creature type or allegiance.

The caster's expended third-level slots progress from one after Animate Dead to two after Plant Growth. Heroism spends the one first-level slot. A real order consumes the available Bonus Action.

| History | Reached consequence |
| --- | --- |
| Ordinary route | The ordered Skeleton travels ten feet outside the plants and spends ten feet. Its attack reduces enemy HP from 100 to 93. |
| Overgrown route | The same ten-foot route inside the plants would cost forty feet against a budget of thirty. Production refuses it with an unchanged complete public battle snapshot. Cancellation and a five-foot retry spend twenty feet. The attack also reduces enemy HP from 100 to 93. |
| Next-turn order | The attack deals seven damage. The order becomes `none` when that Skeleton turn ends. At its next start, Heroism asks the genuine existing-three versus granted-three Temporary HP choice. The Skeleton has not Dodged before the answer. After the answer, it Dodges and has no Action or attack offer. Its Reaction remains available. |
| General order | Only order duration changes. `untilComplete` survives the turn ending. After the same next-start Heroism choice, the Skeleton retains its Action and attack offer and does not automatically Dodge. |
| No order | Only the order is omitted from the same spell prefix. At the first affected start, Heroism grants Temporary HP from zero to three, and the Skeleton automatically Dodges. Only movement and ending the turn are offered. Its Reaction remains available. |

The route pair changes only the reported crossing of the existing area before the refusal. The order pair changes only order duration. The five-foot retry is a recovery control, not a matched ten-foot route. Refusal equality covers the public snapshot, not the entire internal BattleState.

## Rule basis

- `.references/srd-5.2.1/spells.md:386` makes a Skeleton from bones. Line 388 grants Bonus Action orders, next-turn or general commands, default Dodge, and continued obedience until the task is complete.
- `docs/assumptions/turns-conditions-and-life.md:75` records A216's next-turn order expiry with that creature's turn. Line 76 places automatic Dodge after start occurrences and preserves Reactions. The spell does not specify that timing.
- `.references/srd-5.2.1/spells.md:4135` prices each foot through Plant Growth at four feet of movement.
- `.references/srd-5.2.1/spells.md:3160` grants Heroism's spellcasting-modifier Temporary HP at each affected start. This caster's modifier is three.
- `.references/srd-5.2.1/rules-glossary.md:754` ends the previous Dodge at the next start. Sight-dependent attack Disadvantage and Dexterity-save coverage are not exercised.

## Fault controls

The runner requires the exact failed-test set, five collected tests, a uniquely matched source expression and a nonzero runtime fault counter. An unrelated import failure cannot count as fault detection. Production files retain their original bytes.

| Fault | Detection | Matched control |
| --- | --- | --- |
| Remove Plant Growth's extra charge | The overgrown ten-foot route is wrongly accepted and fails its refusal assertion. | The ordinary route passes. |
| Retain next-turn orders | The next-turn history fails its immediate expiry assertion. | The general order passes. |
| Omit automatic Dodge | Expired-order and no-order histories fail their observed Dodge assertions. | The general order passes. |

These are three planted faults, not production defects. No production defect was found in these histories.

## Existing MBT and limits

The owning commands `pnpm --filter @dnd/battle-runtime test:mbt:movement-cost-area` and `pnpm --filter @dnd/battle-runtime test:mbt:reanimated-creatures` each passed once under their existing resource locks. Logs are `/tmp/lean-day29/interactions/movement-mbt.log` and `reanimation-mbt.log`. Defaults request four traces each, with maximum trace lengths twenty and twenty-four respectively. Successful runs do not retain their randomly chosen seeds. These observations establish that those focused MBT runs passed. They do not establish every declared action was reached or every trace used its maximum length.

The existing movement MBT already compares production movement, overlapping area reports and Difficult Terrain to its Quint expectations. Reanimation MBT compares actual creation, orders, turn endings, Dodge and attack offers. Its spec has no Heroism or pending start occurrence. The new value is the real start-effect question composed with automatic Dodge and expiry, plus the movement boundary on a genuinely created creature. The probes supplement that bridge.

Lean cannot replay these histories today. The port inventory marks `plant_growth` blocked, and the native command grammar and adapter do not expose reanimation, order selection or movement-cost-area answers. No translation was broadened. These histories qualify only direct production behavior against the stated SRD and A216 expectations. They are neither Lean proofs, native comparisons, completed battles nor MCP capability qualification.

The initial exploratory run passed movement and the first start grant but stopped at the genuine second Temporary HP choice. The driver was corrected to answer that exact requested frontier. That unsupported driver advance was not classified as a production defect.

## Replay

Install the pinned workspace dependencies with `pnpm install --frozen-lockfile` in the desired checkout. Run `bash formal/lean-battle-core/oracle/movement-orders-run.sh /absolute/path/to/new-evidence-directory`. The directory must not contain a prior `steps.tsv`. The runner takes the broad resource lock, records the revision and source hashes, typechecks the probe with the battle-runtime compiler settings, runs the five clean histories, rejects three reached faults, and verifies production bytes are unchanged.
