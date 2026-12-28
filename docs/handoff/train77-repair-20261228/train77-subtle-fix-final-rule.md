# Train77 — final two-file Subtle RULE supplement

**ACCEPT_TWO_FILE_SOURCE_FIX_ONLY** for spells-resolve.ts SHA256 `ce0db4191a3f742ab0c02c53accde35656b70a062252ebd3c1725d508441e9f5` plus spell-execution-facts.ts SHA256 `a49dca918eb8eda71cc37de064c5be2a30350c17cdf244a9c5a8abdc215a8eac`, against frozen current77 parent b13. No test/compiler/generator/remote operation or product write was performed here.

## Correction of the earlier review

The earlier one-line dispatch review missed the upstream opt-in and was not a sufficient fix. At the old policy, spellProcedureAcceptsMetamagicApplications(creatureSummoning) was false; the common resolution call at spells-resolve.ts:2853–2855 therefore explicitly supplied [] even after dispatch learned to forward the field. That one-line body alone does not repair the reported cost failure. The earlier report and original actual CI RED remain historical, not execution evidence or final acceptance. This supplement supersedes its claim that dispatch alone restored payment.

## Complete admitted-facts path

The second exact delta adds resolution:METAMAGIC_APPLICATION_RESOLUTION only to creatureSummoning's existing actionCast entry. That constant declares acceptsMetamagicApplications:true. The type guard now takes the admitted applications branch, rather than []; the unchanged dispatchce0 forwards them; the existing creatureSummoning profile passes them to the configured reaction window and its one configured resource-payment call.

Before that policy gate, admitSpellInvocationForResolution still invokes admitSpellMetamagicApplications, checks source/actor/subject, and returns a concrete admission error for invalid applications. This fix does not bypass ownership, affordability, component, application selection/count or supported-option checks. The opt-in means this existing profile consumes the admitted facts; it creates no new Metamagic option or blanket whitelist. Subtle's action-time/component projection checks remain, including consumed/priced Material exceptions.

SRD classes.md:7775–7779 gives Subtle Spell cost1 Sorcery Point. The unchanged MCP assertion expects5→4; its actual1failure/2935PASS/4SKIP log remains a genuine RED. The final two-file source now connects that existing selected Subtle fact to the existing one-point spend owner, rather than silently dropping it at either boundary. No successful fixed run is inferred.

## Reaction and resource timing

Placement/form/range/id/fill checks stay before reaction opening and payment. The profile returns an opened reaction window before installing a summon or executing ordinary payment. Its existing frame uses the same admitted facts for component suppression and payment commitment. Successful continuation reaches the one shared payment call; the countered terminal route retains its separate existing commitment payment and no summon installation. No new spend call, early charge, replay marker, effect install or resource owner is added. Slot/free-access/Action/long-cast and Concentration handling remain with the shared resource owner, including invalidResult(errorState) on failed spend. This is a static ownership/timing review, not a new reaction/replay proof.

## No Quickened or artifact overclaim

METAMAGIC_APPLICATION_RESOLUTION contains neither acceptsActionCostOverride nor quickenedActionCostRewrite. The procedure remains actionCast; its two distinct override/rewrite predicates remain false. This fix makes no new Quickened Spell, Bonus Action, Ready, long-casting or whole Find Steed promise, and changes none of their gates.

Unlike the initial body-only delta, the policy change can alter exported conditional aliases, notably SpellProcedureAcceptingMetamagicApplications, and correlated profile-resolution unions by adding creatureSummoning to the accepting set. Such measured DTS fanout may be intentional; this report does not claim byte-equal declarations, unchanged codec artifacts or approve a ledger refresh. Root's actual declaration/schema measurement must identify any output delta. No public record/schema file, test expectation, pin, warning suppression or threshold is edited by this two-file source fix. Current-head focused checks and actual integration/CI remain required by their owning route; no old-save compatibility condition is added.
