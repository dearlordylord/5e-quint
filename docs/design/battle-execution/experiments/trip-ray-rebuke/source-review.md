# Independent review of the integrated damage result

Read-only Sol review compared `eb4762dec7a7fd080ea627dcbeaf7f43aef90bd5` against byte-stable `dff94402e894be33b82c76f61d992500535cf553`. It found no change-induced static blocker in the assigned production diff. It ran no Runtime, MBT or MCP games. Whitespace checking passed.

The canonical prepared damage calculation distinguishes post-mitigation damage, including Temporary HP, from ordinary HP decrease. Actual primary hits and the selected Core Ray carry Hit; save-gated retaliation does not invent one. The existing interrupt owner retains the remaining event sequence through the child and resumes the original response before later ordered work. Generic save-gated retaliation uses the same application path. The MCP descriptor carries the optional result on both stored events and the current afterDamage checkpoint. An existing optional push-distance field now requires a number when present; current producers omit it or supply MovementFeet.

Coverage is partial. Deferred marked secondary damage, linked sharing and some resumed legacy attack damage still omit the advisory result. This review does not certify general composition of all consequences or authorize migration.

## Open inherited recovery candidate, tracked under #1349

Source inspection of both revisions finds a Ranger 11/Rogue 5 case: an attack on Hunter's Mark accepts Superior Hunter's Prey for a second target, Trip fails and another creature's Ready opens saveFailed. The checkpoint carries deferred marked work, but restoration accepts that work only in its primary afterDamage context and rejects it with `Saved marked damage work does not belong to its primary damage Reaction.` Creation is in `attack-main.ts:3733–3766`; validation is in `battle-runtime-transaction.ts:1160–1164,1187–1193`. It already exists at the base revision. Status: source-traced, not executed; require an executable counterexample before repair. It is not a regression attributed to the new result fields.
