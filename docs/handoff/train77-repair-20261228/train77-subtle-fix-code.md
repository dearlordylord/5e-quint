# Train77 Subtle Spell repair — CODE review

**BLOCK the exact one-line candidate.** The forwarding addition is necessary, but the summoning procedure still discards admitted Metamagic before reaching it. No checks or gameplay were run in this review.

## Concrete finding

`spell-execution-facts.ts:343` declares `creatureSummoning` with only `executionClass: "actionCast"`. The predicate at lines465–474 therefore returns false. At `spells-resolve.ts:2853–2855`, the common profile caller consequently supplies `metamagicApplications: []`, rather than `invocationAdmission.applications`. The new line1005 forwards that empty array. Subtle Spell's one Sorcery Point remains absent from the shared resource spend.

The same missing opt-in also makes `creatureSummoning` absent from `SpellProcedureAcceptingMetamagicApplications` (facts lines418–426). `resolution-contract.ts:111–115` consequently gives this procedure `metamagicApplications?: never`. The new property conflicts with the correlated source contract; this is a static finding, not a claimed compiler result.

Required finite correction: opt this procedure into the existing Metamagic application resolution contract as well as forwarding the admitted applications. Do not introduce another local debit or weaken the unchanged test. Review the resulting exact delta before running the owning checks.

## Shared ownership and neighboring behavior

The summoning profile validates the offered placement before opening its configured spell-cast reaction window, then spends configured cast resources before adding the summoned creature (`creature-summoning.ts:350–405`). The configured helpers pass resolution applications into the existing reaction frame and shared spell-resource owner. That owner handles action/slot costs and Metamagic spending centrally. The proposed forwarding line itself does not add another debit, alter placement, invent a new use budget, or change cancellation. Once the missing opt-in is supplied, this existing ownership is the appropriate route; reaction-frame preservation must remain intact.

The existing CI failure is concrete: job161738500826 lines3404 onward reports Find Steed cast with Subtle Spell retaining5 Sorcery Points instead of4 at `subtle-cast.test.ts:66`. That unchanged test sweeps offered Subtle casts and checks every reached end. The job reports269 files (268 passed,1 failed),2940 cases (2935 passed,1 failed,4 skipped). These are historical CI counts, not results of the repair.

## Scope and binding

Read CONTRIBUTING, the complete relevant dispatch/profile/payment/reaction/type paths and unchanged Subtle test, plus the existing failure. The binding records the frozen parent, exact one-file diff and all relevant body hashes. This verdict does not approve generated artifacts, current composite readiness, or a passing compiler/test run.
