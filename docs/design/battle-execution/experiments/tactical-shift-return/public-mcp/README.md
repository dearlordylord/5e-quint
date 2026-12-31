# Can the table finish Second Wind after the readied Ray?

The regular and ChatGPT MCP tool surfaces each played one game on candidate
`85895f5caa7b9fbab7bb45308e7a9276ac87742f`. Both created the characters and
started the battle through the tools. Both closed the MCP host and SQLite
connection at Ray's attack roll and opened a new host and connection in the
same Node process. After an invalid answer, the table corrected the roll using
the question returned by the refusal. Both games advanced initiative and
reached `end_battle`. [Scenario][test]

## What the table saw

The Druid casts Spike Growth and ends their turn. The Wizard uses Ready to hold
Ray of Frost until they see the thorns injure the Fighter. The Fighter starts
at full HP, as reported by the created character's sheet. Their Second Wind
die is 1, so a level 5 Fighter can heal 6 HP. They choose to move first with
Tactical Shift. [Second Wind][wind], [Tactical Shift][shift], [Ready][ready],
[Spike Growth][spikes], [Ray of Frost][ray].

| Last answer or operation                                  | Next question or consequence                                                                                                                                       |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Choose a 5-foot path through the thorns                   | The path costs 10 of Tactical Shift's 15 feet and provokes no Opportunity Attacks. The table rolls 2d4 Piercing.                                                   |
| Give the Spike Growth dice as 2 and 2                     | The Fighter loses 4 HP and still owes the heal. The Wizard can release their readied Ray.                                                                          |
| Release Ray and choose the Fighter 30 feet away           | The table receives Ray's attack roll. SQLite retains the selected implementation, the original 10-foot movement cost and the pending Second Wind die.              |
| Reopen SQLite and send a roll with a Seeking Spell choice | The tool rejects the unsupported choice and returns the same attack question. The saved continuation and accepted operations agree with the record before refusal. |
| Correct to a 19 on the d20 plus the offered bonus         | The selected Ray asks for 1d8 Cold damage. The Fighter still has 4 HP missing.                                                                                     |
| Give a 3 for the Cold damage                              | Ray slows the Fighter to 20 feet. Second Wind heals from the post-Ray HP, leaving the Fighter 1 HP below maximum and normal movement unspent.                      |
| End Turn, then End Battle                                 | The Druid takes the next turn and Slow remains. The Fighter's returned sheet still has 1 HP missing and one Second Wind use expended.                              |

Second Wind spends the Bonus Action and one of three uses by the time Ready
is offered. The Wizard releases the cantrip with their Reaction and ends the
Concentration that held it. The Druid keeps Concentration on Spike Growth.
Healing before the Ray would leave 3 HP missing. Skipping Ray damage or
healing twice would leave the Fighter at full HP, and applying Ray damage
twice would leave 4 HP missing. The earlier capped run used a Second Wind die
of 3 and reached full HP. The die of 1 distinguishes these outcomes in the
public reply. [Healing cap][healing]

## How the forced miss distinguishes the selected resolver

With the game's adapter and deployment ID, a temporary source change sent a
would-be hit to the miss branch inside `resolveOrderedHit`. The same restored
Ray roll produced no Cold damage question. Second Wind brought the Fighter to
full HP, Speed stayed at 30, and End Turn passed to the Druid.

The first old-resolver substitution failed after the corrected attack roll by
returning a pending question where the witness expected available acts. Its
assertion output only showed the kind of response, so the result validator
could not check the question's label. A second substitution printed the
question and identified it as the Wizard's `Spell damage (1d8-cold)`. The
table supplied no later answer. The script restored both source files after
the controls. [Control recipe](controls.sh)

## Run record

| Run                                                         | Source                                     | Dedicated server snapshot                  | Result                                                                                                                                                                    |
| ----------------------------------------------------------- | ------------------------------------------ | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Regular, capped die of 3                                    | `f9fd872d356de4bd45db34d210a595c1a37a6c04` | `3ab31e60447bc9a1fcbded76304fb233a42b900f` | One game passed. [Log](baseline-regular.log)                                                                                                                              |
| Regular, die of 1                                           | `85895f5caa7b9fbab7bb45308e7a9276ac87742f` | `bff643740afba07c755922420ccfda3b28200bcb` | One game passed. MCP type checking, checked-in continuation descriptor and focused lint passed. [Log](regular.log)                                                        |
| ChatGPT, die of 1                                           | `85895f5caa7b9fbab7bb45308e7a9276ac87742f` | `8dc59a83f3f4e228e49daf22b373450edb8ccf8a` | One game passed. [Log](chatgpt.log)                                                                                                                                       |
| Regular, shared Core forced miss and first substitution     | `85895f5caa7b9fbab7bb45308e7a9276ac87742f` | `e0da61a785e5071275aeb10fe61efc15cabd6bd3` | Forced miss passed in one game. The old resolver returned a question, which the assertion summarized without its label. The wrapper exited 1. [Log](controls-initial.log) |
| Regular, old resolver substitution with question diagnostic | `85895f5caa7b9fbab7bb45308e7a9276ac87742f` | `dd6a4e372cce642ed5daee4f736fe2fe9da522fc` | The one game failed on the expected Cold damage question and the control wrapper exited 0. [Log](legacy-diagnostic.log)                                                   |

The games ran on `bedr-offload-1` using Node 22.22.2 and pnpm 10.29.3.
The test filters ran one game per surface. This witness covers one Fighter
moving through Spike Growth and one available readied Ray. It covers a new
host in the same process. Cold process recovery and broader movement and
Reaction combinations remain open.

From the repository root on an isolated checkout, run the games and then the
controls on the dedicated server.

```sh
OFFLOAD_TIMEOUT=600 /workspace/.bedr-offload/offload --node 22 bash -c '
  set -eu
  export DND_VERIFICATION_BUDGET_GIB=22 DND_VERIFICATION_COMMANDS=2
  . scripts/resource-lock-owner.sh
  for surface in regular chatgpt; do
    with_resource_lock_owner scripts/with-broad-workspace-lock.sh \
      pnpm --filter @dnd/mcp exec vitest run src/tactical-shift-return-public.test.ts \
      --pool=threads --maxWorkers=1 -t "^$surface "
  done
'
OFFLOAD_TIMEOUT=600 /workspace/.bedr-offload/offload --node 22 \
  env DND_VERIFICATION_BUDGET_GIB=22 DND_VERIFICATION_COMMANDS=2 bash \
  docs/design/battle-execution/experiments/tactical-shift-return/public-mcp/controls.sh
```

[test]: https://github.com/dearlordylord/5e-quint/blob/85895f5caa7b9fbab7bb45308e7a9276ac87742f/packages/mcp/src/tactical-shift-return-public.test.ts
[wind]: ../../../../../../.references/srd-5.2.1/classes.md#L4794
[shift]: ../../../../../../.references/srd-5.2.1/classes.md#L4830
[ready]: ../../../../../../.references/srd-5.2.1/rules-glossary.md#L1199
[spikes]: ../../../../../../.references/srd-5.2.1/spells.md#L5136
[ray]: ../../../../../../.references/srd-5.2.1/spells.md#L4501
[healing]: ../../../../../../.references/srd-5.2.1/playing-the-game.md#L1207

An independent replay on unified research `5332652b16eb6e90b3c9a0f6351528367042f5cb` passes both public games and the committed control wrapper on the dedicated server with Node 24.22.3. The regular forced miss passes; the old resolver fails at the expected extra Cold question. The wrapper exits zero only after detecting that question and restoring both changed files. Their before/after SHA-256 values match and the worktree is clean. [Independent full log](independent-5332652-node24.log). This is MCP execution, not a Quint replacement, and the new-host restoration remains within one OS process.

## Public reply qualification

On `7b2f4eac0e`, the [Node 24 server check](qualification-7b2f4eac0e-node24.log) passes table facts, full MCP types and both public Tactical games. The reply takes `area.kind` from the requested area. No new facts are invented. This later bounded qualification does not rewrite the independent `5332652b16` run.
