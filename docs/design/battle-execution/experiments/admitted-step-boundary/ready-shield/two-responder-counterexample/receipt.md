# Ready Ray · Deflect Energy and Cutting Words

This witness isolates the first response to an attack hit with two eligible defenders. Runtime stays at `51e9e2c2bc8ccdff2f941845d127a7868038e13d`. The first Wizard uses the offered Ready action. The second Wizard's actual casting opens the Ready choice. The selected Core release targets Monk 13, hits on 20 and offers Deflect Energy. The scene also has a separate Lore Bard 3 who can see the attacking Wizard in bright light at 30 feet. See the [pre-run expectation](expectations.md) for the source rules and where play stops.

## Repeat the focused check

From the isolated worktree at the revision being tested:

```bash
/workspace/.bedr-offload/offload --node 24 --pull bash -c 'git rev-parse HEAD && node --version && pnpm --version && uname -m && . scripts/resource-lock-owner.sh && with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --dir packages/battle-runtime exec vitest run src/lab1349-paid-owner/ready-defense-two-responders.test.ts --maxWorkers=1 --reporter verbose'
```

## First run

The dedicated ARM host used Node v24.22.3, pnpm 10.29.3, Vitest 4.1.11 and one worker under the broad workspace lock. One test failed in 27 seconds at `d1cfbfbe2092f4a21d7e38441d1ef431c8dde373`. The selected Ready Ray reached `attackHit` and did offer its Monk 13 the Cold damage reduction. The first assertion failure was in the fixture's Dex modifier. The reduction offered was 1d10 + 13, while the fixture expected 1d10 + 16. The test stopped before submitting Deflect Energy. This run supplies no result about the publication of its costs or the following Bard question. [Raw ARM log](d1cf-arm.log).

`characterSeed` accepts separate `d20Statistics` and armor-class ability modifiers. Deflect Attacks reads Dex through `characterAbilityModifier`, which reads the second. The first fixture supplied Dex 16 only to the former. Test-only `39f564a645d91aadbd6bfe7cda209a86e2e9783a` supplies the same +3 to the armor-class ability modifiers.

## Second run

The same focused command on `39f564a645d91aadbd6bfe7cda209a86e2e9783a` failed in 25 seconds. The Monk's actual Deflect Energy offer matched 1d10 + 16. The test next found that the hit offered only the Monk's response, so it stopped before any response. The Bard's catalog reference provided presentation but did not create the executable class feature. Cutting Words uses the separate Bardic Inspiration pool. `e9a323aff17fad4483891b10b548458a6c7d8ad2` supplies the canonical Cutting Words feature through the same class-feature fixture API as Deflect Energy. [Raw ARM log](39f-arm.log).

## First published mismatch

At `e9a323aff17fad4483891b10b548458a6c7d8ad2`, the same one-test ARM run acquired the lock after 9 seconds and exited 1 after 34 seconds. Both actual responses were offered at the same hit. Deflect Energy belonged to the Monk and quoted 1d10 + 16. Cutting Words belonged to the Bard and asked about sight to the attacking Wizard within 60 feet. The test submitted only the offered Monk modifier and a die of 4.

| Visible result in Runtime  | Before Deflect Energy              | First result after the answer          |
| -------------------------- | ---------------------------------- | -------------------------------------- |
| Public question            | `attackHit`, Monk and Bard choices | `attackHit`, Bard's Cutting Words only |
| Monk Reaction              | Available                          | Spent                                  |
| Monk HP and Focus          | 30 HP, 13 Focus                    | 30 HP, 13 Focus                        |
| Bard Reaction and resource | Available, 1 Bardic Inspiration    | Available, 1 Bardic Inspiration        |
| Retained attack reductions | None                               | One from the Monk for 20               |
| Submission                 | Pending                            | Accepted and returned a new session    |

The experiment requires a refusal that preserves the pre-answer session while the reduction is unsupported. The first legal choice instead publishes the Reaction cost before the remaining responder answers. The test stops at that first discrepancy. No Cutting Words reply, Cold roll, redirect, later settlement, restore, MCP publication, or second write was exercised. This is a Runtime transaction witness for the selected Core Ready Ray. [Raw ARM log](e9a-arm.log).

The observed checkpoint agrees with the source boundary. Runtime spends the Reaction before advancing to the next responder. The selected Core Ray rejects pending damage reductions when that native window closes, which has not happened while Cutting Words is still available. No Runtime code was changed in the witness.
