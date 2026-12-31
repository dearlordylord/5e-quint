# Movement and Ready return order

Two fixed Quint walks specify what the Runtime should publish when one
Ready movement interrupts another movement. The Tactical Shift walk has
27 operations after initialization and the ordinary Move walk has 25.
The [Quint model][model] was frozen at
`aab02bd074754066ff20180e48a691c15829cab1` before candidate assignment.
Its blob is `414e6a19c71d599e3922a79942e7628847d11c9a`. Quint type
checking and one model-only TypeScript simulation per initializer
reached the terminal witness on the dedicated ARM server with Node 24.
Those simulations establish reachability in the model. [ARM model log](aab0-model-arm.log)

## Qualified Runtime revision

The dedicated ARM server ran Node 24.22.3. Full Battle Runtime
package types and four strict Rust Quint-to-Runtime walks passed.
Each used seed 1349 and requested one trace and one sample. Each
checked every step against live Runtime responses and reached
its final End Turn.

| Scene                                                                        | Checked operations after initialization | Final operation |
| ---------------------------------------------------------------------------- | --------------------------------------: | --------------- |
| Ordinary Move, primary                                                       |                                      17 | `endMover`      |
| Ordinary Move with post-path Ready movement and declined Opportunity Attack  |                                      24 | `endMover`      |
| Tactical Shift with post-path Ready movement and declined Opportunity Attack |                                      27 | `endFighter`    |
| Ordinary Move with Ready movement before the Fighter leaves reach            |                                      25 | `endFighter`    |

The 93 operations count four fixed scenes. The Tactical Shift
case observed 17 HP in the Core Ray result and 23 HP in the
completed Second Wind. The two expected movement orders both
passed. The run covers the experimental route and these four
scenes. [ARM log](15a6-strict-arm.log) · [Reached operations](15a6-reach.jsonl)

| Item                            | Object                                                                                 |
| ------------------------------- | -------------------------------------------------------------------------------------- |
| Runtime source                  | `ef19b369acf2c94cdfd3bd37243500a7e4c45743`                                             |
| Combined commit and remote HEAD | `15a6f7b1ab1e4abb499d6a737996b73768eea204`                                             |
| Local and remote tree           | `14942d0768c187b7b429bf3b5f3b4e801bd565f3`                                             |
| Ordinary Move model and driver  | `ad856bae74cac97cc9d40c5d52fd77f0f8c4dcda`, `f3ab8015e1fece1ed2b1f7333a04121d9e863cea` |
| Movement order model and driver | `414e6a19c71d599e3922a79942e7628847d11c9a`, `64322f39111262e4ef475a1621c123cdd9afd3a4` |

The combined tree adds only the four frozen model and driver files
to the Runtime source. The ARM log prints the same tree before
and after the run.

## Tactical Shift moves before Second Wind heals

The independent profile is a level 5 Fighter with Constitution 10,
24 current and maximum HP, no temporary HP, Speed 30, and AC 13 from
leather and Dexterity 14. The fixture uses 10 HP at level 1 and d10
rolls of 3, 3, 4, and 4 for levels 2–5. The driver checks the decoded
HP, class level, AC and three canonical Second Wind uses.
This is a separate profile from the earlier authored Runtime fixture.
[Level 1 HP][hit-points] · [Later level gains][later-hp] · [Fighter table][fighter-table]

The Fighter chooses to move first when using Tactical Shift. The
movement travels 5 feet through Spike Growth at a cost of 10 feet
and leaves the Fighter at 20 HP. Tactical Shift permits up to 15 feet
at Speed 30, provokes no Opportunity Attack, and leaves the Fighter's
turn movement unused. The Fighter's visible recoil from the thorns
triggers the two prepared Responses. The Fighter orders B's movement
first. B moves 5 feet on clear ground, away from the Ogre. The Ogre
sees B leave its reach and declines the Opportunity Attack. A's Ray
is then offered again.
[Tactical Shift][tactical] · [Difficult Terrain][terrain] ·
[Spike Growth][spike] · [Simultaneous Effects][simultaneous]

The selected Core Ray deals 3 Cold damage, leaving 17 HP and
Speed 20. Then Second Wind restores 6 HP from a d10 roll of 1
plus Fighter level 5. The expected result is 23 HP. Healing before
Ray would cap at 24 and leave 21 after the same damage. One Bonus
Action and one Second Wind use are spent. The completed action
reports `[Fighter 10, B 5]` in that order. The Fighter can still
take an ordinary Move of 5 feet through the thorns for 10 feet of
turn movement, dropping to 19 HP.
[Second Wind][second-wind] · [Healing cap][healing] · [Ray of Frost][ray]

## Ready movement during a pre-movement Opportunity Attack

The ordinary Move uses a level 3 Fighter with Constitution 10,
22 HP, Speed 30 and the same AC 13. The fixture uses 10 HP at
level 1 and the fixed Fighter gain of 6 at each later level. The
Fighter begins within the Ogre's reach and is about to move beyond
it, toward the center of Spike Growth. Before the step, the
Fighter makes the agreed visible raised-hand cue for B. The
original Opportunity Attack has been offered and the Fighter
has yet to move or take Spike Growth damage.
[Level 1 HP][hit-points] · [Later level gains][later-hp] · [Opportunity Attack][opportunity]

B starts on the clear side of the same Ogre, in its reach. B's
5-foot step away remains entirely outside the spell area. The
Ogre declines that Opportunity Attack and can still decline the
one against the Fighter when the original offer returns. The
Fighter then travels the original 5 feet at a cost of 10, taking
4 Spike Growth damage. The Fighter's visible recoil triggers
the prepared Ray, which deals 3 Cold damage and leaves 15 HP
and Speed 20. The original Move reports `[B 5, Fighter 10]`
in actual movement order. The Fighter spends the remaining
10 feet on a second 5-foot step through the thorns, takes
another 4 damage, and ends at 11 HP with 20 feet spent.
[Ready and Reaction][ready] · [Spike Growth][spike] · [Ray of Frost][ray]

## Shared observations

- Both walks use the offered Ready Ray and the selected Core
  resolver. The driver restores the session while the Ray asks
  for its attack roll, refuses the unavailable Seeking Spell
  choice, and corrects the answer through the session,
  transaction and question returned by the refusal.
- A's Ray and B's movement each use one Reaction. The Ogre retains
  its Reaction after declining. A releases Concentration on the
  held Ray and spends zero spell slots. The Druid remains
  Concentrating on Spike Growth with one 2nd-level slot expended.
- Each completion reports its own movement list. B's Ready
  movement uses zero movement from the Fighter's turn. The
  second Move reports only the Fighter. An offered End Turn
  advances initiative to the Druid.
- The [Runtime driver][driver] was frozen at
  `69ee0e1f0aab94f31cce8b56077a459696fd996d`, blob
  `d71c793df4310507b5f2ccf12457cfaa1847bad7`. Both earlier
  [ordinary Move walks][ordinary] retain their original model and driver.

## Driver type checks before replay

Full Runtime package types on the pre-assignment branch stopped at
the Second Wind balance. The generic resource record allows an
unlimited pool, so its remaining use count may be absent. The first
combined attempt had already started and stopped on the same driver
type. No play began in either attempt. [729c types](729c-types-arm.log) ·
[c691 combined types](c691-types-arm.log)

The driver requires the observed Second Wind balance to exist before
comparing it with the model count. This change was frozen at
`16232738f706b4d00d03a649f5b5c529b64878ea`, blob
`64322f39111262e4ef475a1621c123cdd9afd3a4`. The Quint model and
the required counts stayed the same.

## Reproduce

Check out the combined commit. The command runs package types
first and starts strict replay only when types pass. Replay bails
on the first failure and prints its reach rows.

```sh
OFFLOAD_TIMEOUT=900 /workspace/.bedr-offload/offload --pull --node 24 bash -c '
  set -eu
  uname -m
  node --version
  git rev-parse HEAD HEAD^ HEAD^{tree}
  . scripts/resource-lock-owner.sh
  with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm --filter @dnd/battle-runtime typecheck
  reach_file=$(mktemp /tmp/movement-order-quint-reach.XXXXXX)
  trap "rm -f -- \"$reach_file\"" EXIT
  rc=0
  QUINT_SEED=1349 MBT_BACKEND=rust MBT_TRACES=1 MBT_MAX_SAMPLES=1 MBT_REACH_FILE="$reach_file" with_resource_lock_owner scripts/with-mbt-lock.sh pnpm --dir packages/battle-runtime exec vitest run src/ordinary-move-spike-ray.mbt.test.ts src/movement-return-order.mbt.test.ts --no-file-parallelism --bail=1 || rc=$?
  cat "$reach_file"
  git status --short
  git rev-parse HEAD^{tree}
  exit "$rc"
'
```

[model]: https://github.com/dearlordylord/5e-quint/blob/aab02bd074754066ff20180e48a691c15829cab1/packages/battle-runtime/battle-runtime-movement-return-order.mbt.qnt
[driver]: https://github.com/dearlordylord/5e-quint/blob/15a6f7b1ab1e4abb499d6a737996b73768eea204/packages/battle-runtime/src/movement-return-order.mbt.test.ts
[ordinary]: ../ordinary-move-quint/README.md
[hit-points]: ../../../../../../.references/srd-5.2.1/character-creation.md#L594-L613
[later-hp]: ../../../../../../.references/srd-5.2.1/character-creation.md#L775-L794
[fighter-table]: ../../../../../../.references/srd-5.2.1/classes.md#L4660-L4678
[tactical]: ../../../../../../.references/srd-5.2.1/classes.md#L4830-L4832
[terrain]: ../../../../../../.references/srd-5.2.1/rules-glossary.md#L725
[spike]: ../../../../../../.references/srd-5.2.1/spells.md#L5136-L5147
[simultaneous]: ../../../../../../.references/srd-5.2.1/rules-glossary.md#L1297
[second-wind]: ../../../../../../.references/srd-5.2.1/classes.md#L4794-L4800
[healing]: ../../../../../../.references/srd-5.2.1/playing-the-game.md#L1207
[ray]: ../../../../../../.references/srd-5.2.1/spells.md#L4501-L4512
[opportunity]: ../../../../../../.references/srd-5.2.1/playing-the-game.md#L1094-L1100
[ready]: ../../../../../../.references/srd-5.2.1/rules-glossary.md#L1197-L1208
