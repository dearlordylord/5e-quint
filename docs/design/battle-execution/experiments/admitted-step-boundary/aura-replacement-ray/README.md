# New Aura survives the old Aura's cleanup before Ray

Source is archived at `e194f9ba66b8a85cd4a5cf426adb138cf8cb11c4`, branch `exp/1349-aura-replacement-ray`, based on the previous 4257 fixture source. [Source snapshot](fixture.ts.txt) adds one independent configured set with two passing variants and no failed variants. No common Core or Runtime source changes are committed. This is a synchronous fixture, not a replacement casting or Ready admission implemented in Runtime.

The pre-code expectation was Spike dice [2,2], supplied failed Aura I Concentration, then an explicit synthetic offer to install Aura II. A stale `endAura(I)` follows before the author projects the current Aura into the shared attack's roll mode.

| Replacement answer | After stale cleanup | Shared Ray and defense                                                                            | Final HP and resources             |
| ------------------ | ------------------- | ------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Accept             | Aura II remains     | Disadvantaged natural 8 and 2 plus 8 misses AC 15. No Shield question.                            | 18 HP, Reaction and slot retained  |
| Decline            | No Aura             | Normal natural 8 plus 8 hits AC 15; Shield raises current AC to 20 and changes the hit to a miss. | 18 HP, one Reaction and slot spent |

[The guarded run](run.log) asserts the exact questions, Aura I to absent to II/absent at each prompt, only four Spike HP loss, and all resource results. [Controls](check.sh) remove the fixture's Aura identity guard and separately force a miss inside the actual shared ordered-hit function. Unguarded cleanup produces the normal Ray question instead of Disadvantage. Forced shared miss skips the required Shield question, leaving an unused answer. Both controls fail as predicted. The two touched source hashes are restored and checked; the positive fixture passes again afterward. The first [fixture setup mismatch](initial-fixture-mismatch.log) omitted explicit `dead:false`; initialization was corrected before the passing run. This is not a product bug closure.

The four earlier curated sets and the previous Aura/Shield set were not rerun by this command. This adds one distinct set and two variants, zero depth and no restoration, Runtime, Quint MBT, MCP or Surface-authoring evidence. Synthetic replacement is a supplied rule with unknown level and receives no level weight. The other behavior levels remain Spike Growth 3, Holy Aura 15, attack and Shield 1. As in the earlier fixture, the author projects attack roll mode from current Aura. This does not establish generic rule-driven projection or generic application identity and does not fix Spark.

Reproduce in the source checkout with `pnpm exec tsx docs/design/battle-execution/experiments/composition-series/aura-replacement-ray-shield.ts`, or the control script under the normal broad resource lock after sourcing `scripts/resource-lock-owner.sh`. The recorded run preceded the commit; no clean e194 rerun is claimed solely from the source archive. Source range, visibility, area geometry and synthetic replacement timing are supplied facts.

[Independent source review](independent-review.md) allows the bounded synthetic fixture result and both controls, while preserving the pre-commit execution and supplied-rule limitations. No tests were executed in that review.
