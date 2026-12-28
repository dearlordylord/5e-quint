# Train77 Subtle Spell repair — final CODE supplement

**ACCEPT the exact two-file source correction.** This removes the static blocker in the retained original report; it does not establish passing execution.

The new `creatureSummoning.resolution: METAMAGIC_APPLICATION_RESOLUTION` adds this procedure to both the runtime predicate and the correlated `SpellProcedureAcceptingMetamagicApplications` union. The common profile caller now selects `invocationAdmission.applications` instead of the empty fallback. The unchanged forwarding addition passes those admitted applications into the summoning resolution input. Its conditional resolution contract now requires that field rather than forbidding it.

The summoning profile still validates placement, opens its configured reaction window, then calls the shared configured resource owner before installing the creature. Both configured paths retain the supplied applications: the interrupt frame can use their component changes, and the resource owner performs the existing Sorcery Point debit. This repair adds neither a local debit nor a new budget. It changes no placement answers, cancellation, slot expenditure or creature lifecycle code.

The chosen constant contains only `acceptsMetamagicApplications: true`. It does **not** enable action-cost override or Quickened action-cost rewriting. The neighboring predicates remain false for those capabilities; other procedures and shared payment/reaction code are byte-identical to the reviewed parent.

## Declaration impact and required verification

The exported derived Metamagic-accepting procedure union now includes `creatureSummoning`; correlated profile input declarations consequently accept/require the application list. No explicit public export, schema, codec or generated declaration was edited by this finite correction. Actual emitted declarations/API comparison remain the owning qualification's responsibility, as do compilation and the unchanged Subtle Cast failure and reaction neighbors. No declaration output or compiler result is approved here.

The original one-line BLOCK and CI RED remain unchanged historical evidence. This review reread the exact two-file diff, facts/predicate/type contract and shared reaction/payment flow; it ran no tests, compiler, generation or gameplay. The binding records parent and all relevant body hashes, including unchanged consumers.
