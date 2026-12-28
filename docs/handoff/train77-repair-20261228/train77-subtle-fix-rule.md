# Train77 Find Steed Subtle fix — finite RULE review

**ACCEPT_SOURCE_DELTA_ONLY** for the uncommitted spells-resolve.ts body SHA256 `ce0db4191a3f742ab0c02c53accde35656b70a062252ebd3c1725d508441e9f5` on frozen current77 parent `b13c5e4ff6f9381493b453bd88a69d9842bc932d`. One field is added only to creatureSummoning's private dispatch input: metamagicApplications: resolutionOptions.metamagicApplications. Complete byte reconstruction confirms no other file-body delta in this fix. No product change was written and no test/compiler/generator/SDK/remote operation ran for this review.

## Actual rule and RED

Local SRD classes.md:7775–7779 makes Subtle Spell cost1 Sorcery Point and suppress Verbal/Somatic/Material components except consumed or priced Material components. The unchanged spell-dialogue/subtle-cast.test.ts checks every successful end against SORCERY_POINTS−1 and requires a nonempty set of ends. Actual canonical MCP job161738500826 reports Find Steed expected[4], received[5], with1 failed /2935 passed /4 skipped assertions in269 files. That original RED is retained; no expectation is weakened and no fixed-head PASS is claimed.

The profile already receives the configured resolution contract, opens the configured cast-reaction window, and calls spendConfiguredSpellCastResources once before installing its creature. The common dispatch had dropped the already admitted applications, so the shared payment helper received an empty set and spent no Sorcery Point. The new field passes those existing facts to both the reaction-window component/commitment calculation and ordinary cast payment. It adds no option, new effect kind, hardcoded cost, bypass or resource owner.

## Timing and single payment

Placement/form/range/id/fill validation remains before any window or payment; invalid answers still return the original state. Opening the configured reaction window returns before ordinary payment and summoning installation. Its frame preserves admitted applications, computes the component suppression using the existing Subtle projection, and retains the existing commitment. Successful continuation pays through the same one configured resource call; countered terminal casting uses the existing countered-spell metamagic commitment path instead of installing the summon. This patch adds no second spend call or early deduction. The shared resource owner still handles slots/free access, action or completed-long-cast resources, prior Concentration and Sorcery Points atomically; a failed spend returns errorState. Replay/handled-trigger ownership and countered payment code are unchanged.

Passing the facts also prevents a Subtle cast's absent V/S components from reappearing at the profile's reaction-frame stage. Consumed/priced Material exceptions continue to come from the existing spell component projection. Any other supported application retains its existing admission and cost; the fix does not broaden the procedure's metamagic whitelist. These are static source conclusions, not a new reaction or long-cast execution result.

## Contract/artifact scope

This is an implementation-body change in a private dispatch function using an already typed optional property consumed by the existing profile. No exported type, codec schema, source vocabulary, record, declaration ledger or snapshot is edited. There is no intended declaration/schema shape change or old-save compatibility requirement. Exact generated DTS/API/schema equality was not measured here and is not approved on that assumption; the owning repaired-source checks and normal integration route must provide their actual results. Frozen77 RED remains RED until a genuine repaired-head run passes. Prior Sphere/current77 qualifications are not borrowed.
