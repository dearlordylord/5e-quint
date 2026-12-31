# Does the integrated candidate finish all ten public MCP games?

The full MCP typecheck and ten public games passed on
`c9158d5670fce044e6c3f40aeaaaa260b817fff6` (tree
`11b3b6c8a8271b94b66084601657f70d32b43499`). The games count five scenarios
played once on each of the regular and ChatGPT surfaces. They start with
public character creation and run through End Turn and End Battle. The source
was clean at the start of the ARM run. [Raw ARM log](c9158d5670-arm.log)

| Scenario                             | What survived the pause and reply                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |   Regular |   ChatGPT |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------: | --------: |
| One Ready Ray                        | The reopened attack roll rejected the unsupported Seeking Spell answer. The accepted correction dealt 3 Cold damage and slowed the Fighter. The waiting Second Wind healed 6 HP, leaving 1 HP missing. [Test][tactical]                                                                                                                                                                                                                                                                                  |  26.008 s |  27.435 s |
| One Ready Ray, native Hellish Rebuke | The Fighter's Rebuke offer survived reopening. A repeated Ray damage answer was refused. Rebuke spent the Fighter's Reaction and free use, dealt 2 Fire damage to the Wizard after the failed Dexterity save, and returned to Second Wind. [Test][tactical]                                                                                                                                                                                                                                              |  37.006 s |  42.114 s |
| Two Ready Rays, B misses             | The reopened second attack rejected the stale damage fill. B's natural 1 returned the original Rebuke offer for A's 3 Cold damage. Declining A's offer let the Fighter heal once. [Test][miss]                                                                                                                                                                                                                                                                                                           |  54.093 s |  54.633 s |
| Two Ready Rays, both hit             | After the producer process exited, the consumer recovered B's Rebuke offer. B's stale dice were refused, then declining B returned A's earlier offer. Declining A healed the Fighter from 33 to 39 HP. [Test][cold]                                                                                                                                                                                                                                                                                      | 163.479 s | 153.662 s |
| Ready Ray, free Shield               | The restored hit offered the Fighter's actual Magic Initiate free Shield. The old Ray roll was refused without changing the saved revision, accepted history or continuation. The same selected Core Ray resumed after Shield. The Fighter spent one Reaction and one free use, gained +5 AC, and took neither Cold damage nor Slow. Second Wind healed 6 of the original 8 Spike Growth damage. End Battle reported one use each of Shield and Second Wind and an empty spell-slot list. [Test][shield] |  24.884 s |  26.163 s |

All five scenarios advanced from the Fighter to the Druid and completed End
Battle. The cold games sent SIGKILL to the producers and awaited stdio closure
before starting distinct consumers. The regular consumer opened revision 72
(PIDs 1242756 and 1266447), and ChatGPT opened revision 74 (PIDs 1280303 and
1300271). The other eight games reopened SQLite under a new MCP host in the
same OS process. Shield remains open for a fresh OS-process play. The stale
roll and stale damage refusals exercise the public tool guards.
The first row also exercises correction of an unsupported option at the
restored attack question.

The continuation codec check reported 13,752 descriptors and 65 refinements.
Vitest 4.1.11 used one worker with stop-on-first-failure enabled and completed
in 643.23 seconds, including 609.48 seconds in the tests. The locked ARM
offload returned exit 0 after 784 seconds. This evidence commit records the
public games and the MCP package checks for the experimental candidate.

## Reproduce

Run from an isolated checkout of the stated source on the dedicated ARM
runner. The normal workspace lock is acquired inside the remote process. The
recorded toolchain was Node 24.22.3 and pnpm 10.29.3.

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash -c '
  git rev-parse HEAD && node --version && pnpm --version && uname -m &&
  git status --short && . scripts/resource-lock-owner.sh &&
  with_resource_lock_owner scripts/with-resource-lock.sh broad bash -c "
    pnpm --filter @dnd/mcp typecheck &&
    pnpm --dir packages/mcp exec vitest run       src/tactical-shift-return-public.test.ts src/two-core-rays-public.test.ts       src/two-core-rays-cold-public.test.ts src/ready-ray-shield-public.test.ts       --maxWorkers=1 --bail=1 --reporter=verbose
  "
'
```

[tactical]: https://github.com/dearlordylord/5e-quint/blob/c9158d5670fce044e6c3f40aeaaaa260b817fff6/packages/mcp/src/tactical-shift-return-public.test.ts
[miss]: https://github.com/dearlordylord/5e-quint/blob/c9158d5670fce044e6c3f40aeaaaa260b817fff6/packages/mcp/src/two-core-rays-public.test.ts
[cold]: https://github.com/dearlordylord/5e-quint/blob/c9158d5670fce044e6c3f40aeaaaa260b817fff6/packages/mcp/src/two-core-rays-cold-public.test.ts
[shield]: https://github.com/dearlordylord/5e-quint/blob/c9158d5670fce044e6c3f40aeaaaa260b817fff6/packages/mcp/src/ready-ray-shield-public.test.ts
