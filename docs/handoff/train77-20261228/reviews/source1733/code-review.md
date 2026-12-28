# PR1733 independent CODE source review

Verdict: **ACCEPT WITH NOTES — SOURCE ONLY**. No concrete newly introduced, reachable CODE defect identified.

Head `9b0c07968ba0911aedfe0329ad311c6e1f15533a`, authored merge base `f0b60162f34bb9c4e73f2e358e2ea1a69a19849b`, tree `d23e8af82ef017e855f15e2e70b626c3f4ab7caf`. The later PR API base is not used to define this authored delta. The clean checkout and all 135 changed paths match the supplied manifest. `code-binding.json` records every old/new SHA-256 and Git blob ID, with null old values for additions.

## What was inspected

Read CONTRIBUTING and ARCHITECTURE; the authored production/test/model delta; full new summoning profile, preparation/projection/allocation/template/departure helpers, new runtime/MCP/MBT tests and Quint modules. Traced the existing spell resource/reaction boundary, combatant admission/removal, completed-procedure cleanup, attack-sequence and burst-origin handling, Initiative advance, context/presentation updates and placement schema/continuation routes. Existing large modules were inspected through their complete changed functions and relevant callers, not represented as a fresh whole-file audit of unrelated bodies. Derived declarations, schemas, snapshots, coverage/evidence ledgers and pins are hash-bound only.

This was source/artifact inspection. No compiler, tests, install, SDK play, regeneration, remote actions or CI run was performed, and no prior PASS is promoted into a fresh result.

## Concrete behavior and code assessment

The spell profile admits the supported instantaneous, printed-creature summoning contract, records departure rules, and requires a character caster whose summonable Stat Blocks can be prepared before battle. Its placement question carries the admitted range and actual forms. The schema requires a positive form ordinal, nonnegative distance, a position and unoccupied space; resolution checks that the form exists, the distance is in range and the id is free except for the caster's own replaced steed. Repeated/wrong fills fail before payment or roster mutation.

The existing spell-cast interruption opens while the prior steed is still present. Only after that route settles does shared payment spend the chosen slot or Faithful Steed use, followed by replacement and insertion. Replacement is scoped by caster and the spell-combining key, so the free and slotted castings replace the same caster's steed without replacing another caster's. Reusing the old id retires its prior execution scope and allocates a new scope. The new steed is full-health and receives its own turn directly after its summoner, following recorded A215.

The precomputed catalog is per admitted procedure, slot/access and form; settled AC/HP/speed/attack/damage numbers derive from authored mechanics and caster numbers before reducer execution. Runtime retains templates rather than raw authored records, while presentation remains in context. Context updates resolve newly summoned/replaced identities and preserve the surviving steed's presentation when a living caster is removed. Attunement replacement facts include the prepared catalog.

The shared Stat Block extraction preserves procedure/resource allocation order, shared-versus-each pools, thrown-gear pools, legendary and failed-save uses, group child ownership and scope cursor progression. The meaningful change from object-keyed Multiattack lookup is an Actions-only ordinal map: admitted dispatches already select Actions attacks by ordinal, and serialized templates need not preserve object identity. This does not allocate a fresh resource pool per Multiattack strike. Ordinary combatant admission now uses the same template/allocation boundary.

A summoned creature whose stay has ended is immediately treated as off the battlefield and unable to act or take another turn. Physical removal waits until interrupt/subject continuations settle. Consequently later rays skip a vanished target; an attack-burst still originates where it was without forcing that vanished creature into the save targets. Removing it at that boundary avoids cancelling another creature's still-open movement or spell. Caster unconsciousness is distinguished from death through the existing zero-HP lifecycle. The no-living-participant case deliberately retains the current actor pending table intervention; this is not claimed as a disappeared living combatant.

## Tests and model boundaries

The new runtime test programs inspect forms and slot scaling, action/payment and free casting, placement refusals, turn order, attacks, replacement/id reuse, save/reopen, Counterspell decline, zero HP versus knockout and caster death versus merely dropping to zero. Both-surface saved MCP programs create characters through tools, summon from offered acts, exercise Shield, attack and replace, finish multi-ray/burst spells after a steed disappears, resume movement after nested reactions, reject wrong placement answers, cancel, advance the turn and finish the battle. Their sheet assertion distinguishes Faithful Steed from slot expenditure. These are inspected programs, not results executed by this reviewer.

The independent Quint summoning algebra owns placement legality, replacement, Initiative insertion and departure. The selected-identity witness is a bounded scenario replay, not a general multi-step exploration. A separate two-caster MBT replays production casts/refusals/cancellations, attacks and turns with evolving roster state against Quint expectations. Its strike step sets target HP to one as explicit preparation before a real attack; it checks departure/turn consequences, not a general damage-formula equivalence. Generic aggregate MBT explicitly rejects the new placement hole instead of silently pretending to model it.

## Notes and limitations

The source implements a profile subset: riding, Life Bond, the type-specific Bonus Action, and durable ownership after the battle do not run. The changelog retains these limits. A215 defines the otherwise discretionary same-Initiative order and living-caster removal behavior; table geometry remains caller-owned. Projection does not authorize arbitrary unsupported printed-creature mechanics or Stat Block spellcasting summons.

This review does not approve regenerated artifacts, API body/ledger freshness, saved-format compatibility, canonical CI or today's-master integration. Independent rule review and actual owning checks/play remain their own evidence. No whole Find Steed capability readiness is claimed by this source verdict.
