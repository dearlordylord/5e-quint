# Can a paid hit resume an authored branch?

**Yes for the save. Movement needs one more host operation.** The same [Dhall decision](../bedr-authoring-survey/tables.dhall) ran on the [BEDR rule-contract test host](../../docs/design/battle-execution/experiments/rule-contract/kernel/fake-host.ts) at 6457ee0065. The host replays accepted answers from a settled world. A new adapter connects the decision to that replay. This is an isolated experiment. It exercises neither production Battle Runtime nor publication through Surface.

Run from the repo root with Node 26.13.1, pnpm and dhall-to-json 1.7.12.

```sh
pnpm exec node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON .artifacts/bedr-authoring-resume/check.mjs
```

## What happened

A pays one use on a hit against B. After damage from that hit, B spends its Reaction to move if available. Otherwise B makes a Dexterity save. The synthetic rule specifies no further consequence of the save. B begins with 30 HP at (5, 0). The attacker stands at (0, 0).

| Case                                                                  | Questions answered in fresh processes | Result                                                                                                                 |
| --------------------------------------------------------------------- | ------------------------------------: | ---------------------------------------------------------------------------------------------------------------------- |
| B uses Uncanny Dodge on a nested attack                               |                                     8 | 6 becomes 3. The original attack deals 4. B has 23 HP and makes one save after the original damage.                    |
| B uses Uncanny Dodge on the original attack                           |                                     6 | 6 becomes 3. B has 27 HP and makes one save.                                                                           |
| A declines payment, B declines Dodge                                  |                                     4 | B has 24 HP and retains its Reaction. A still has one use.                                                             |
| [Separate push variant](variant.dhall), B declines Dodge              |                                     6 | The existing push operation changes B's position to (10, 0).                                                           |
| Original rule with [movement enabled](movement.txt), B declines Dodge |                                     6 | B has 24 HP, spends its Reaction and chooses (10, 0). The same saved question also accepts (5, 5) and rejects (99, 0). |

The [driver](check.mjs) submits each answer with the previous save to a [fresh Node process](resume.mjs) and compares the entire returned save, world, facts and next question with the same host in process. It also checks the expected outcomes above. Each saved history contains the original world and accepted answers. The host reconstructs the payment on replay. The final world reflects one charge. Replaying a generator can repeat code, so this says nothing about external side effects.

Both attacks use the same attacker, target and weapon. The two damage questions have the same text. An answer addressed to the child fails at the parent's question. A fractional save roll fails and reopening still gives the same question. Answering after settlement also fails. Two deliberately broken adapters show what information matters.

- Accepting any hit asks for the save after the child's damage, before the parent's damage roll.
- Reading Reaction availability at payment chooses movement even though Uncanny Dodge has already spent it.

## Who did the work?

- **Author.** Dhall supplied the existing three-input table. It knows nothing about replay. The choice to insert a second attack belongs to the fixture.
- **[Adapter](trial.mjs).** A wrapper around the kernel's event callback binds the outer hit, charges a use through the host, invokes the nested attack, reads the actual damage event and checks current Reaction eligibility. It handles one pending payment and one target. The fixture attaches the table and destinations to a synthetic instance with a Graze fallback. These extra fields survive this host's save format. The rule schema does not validate them. A separate author could change the table within these operations. Changing the trigger or adding a second pending payment would require more work here.
- **Existing BEDR code.** The host and kernel run both attacks, Uncanny Dodge, damage, costs, the Dexterity save, question identity, answer validation and replay. They expose a push and ordinary on-turn movement. Neither supplies voluntary movement as a Reaction.
- **[Experimental extension](host.mjs).** The original host fails at the missing operation. A second import inserts one operation in memory. The identical save then reaches a destination question after paying the Reaction. A fixture supplies legal five-foot destinations. The operation checks distance and Speed, moves B and rechecks ending effects. It leaves A's movement budget alone. It does not model routes, hazards or Opportunity Attacks. No BEDR file changed.

**Implication for BEDR.** A continuation can retain the paid hit while a later question reads live eligibility. This example needed no additional replay history in the author code. The host already retains the action's accepted answers. Compare the same nested payment on a native return path before drawing conclusions about which implementation costs less.
