# PR1722 independent SOURCE CODE review

**SOURCE ACCEPT** at head 71de43a543c906f62c9c82bca3877413e1109566, tree b207315cc1bd25f3509f504d7c4c0fce81b1cad4, base/merge-base 8d9a4a1f0699683180502cabfd43627b4623b70c. No concrete authored correctness defect found. All 119 changed paths are independently SHA256/blob-bound in source1722-code-binding.json. This is not current-composition, generated-output, API-ledger or execution approval.

I authored none of the product. CONTRIBUTING, ARCHITECTURE, worker instructions, PR body, full new runtime/profile/model/tests and changed integration seams were read. Large structured artifacts were parsed completely; a truncated giant text diff was not treated as inspection.

## Runtime correctness

Admission follows the authored Surface shape, not spell identity. It checks one seen creature, action casting, concentration duration, supported save/illusion phase, one Study operation ending the effect, and fixed unmodified damage. Range, duration, save ability, check and dice flow from the record. Surface's existing phantasm_damage schema fixes dangerous source, optional caster choice, each-caster-turn timing, reach interpretation, Psychic type and illusion perception. Consequently reading its typed fields does not admit an arbitrary different trigger. Unsupported mechanics produce admission issues.

Casting retains existing target witnesses, save validation, spell-resource spending and reaction owners. A failed-save continuation does not reopen the casting window. Quickened, Heightened and Careful integrations are explicit; Ready casting remains deliberately excluded. Successful and failed saves do not allocate the same effect.

Phantasms retain occurrence identity, source caster/procedure, source spell level, combining key, cast turn, per-turn damage marker and concentration expiry. Study binds its own actor's exact occurrence, spends Study, compares the actual check total against the caster's DC and tears down source concentration on success. The DC fallback is guarded by admitted retained-caster state; no reachable valid concentration occurrence without its caster/DC was found.

Damage is offered on the caster's turn for a live/present target, applicable perceived occurrence and unused damage marker. Reach answers must name the exact caster, target and procedure exactly once. Harmless/out-of-reach attempts refuse without consuming damage. The marker is in the state committed with completed damage, so an unanswered roll or cancellation cannot spend it. Antimagic and overlapping equal-potency castings follow explicit A207.

The Fire Shield extraction preserves dice validation, source penalties, curses, target reductions, resistance/disposition, concentration/zero-HP lifecycle, damage relationships, feature uses, distinct consumed fills and after-damage reactions. Fire Shield keeps its attacker-distance gate and removes its retaliation frame only in committed resolution. The new caller supplies the phantasm target and turn-marker state. No eager mutation while another question remains unanswered was found.

Dispel runtime and checkpoint codec share the explicit target-ended effect list: Death Ward protection and phantasm, with existing target-state handling. Magical-effect targeting stays occurrence-scoped; creature targeting matches the occurrence owner, not its caster. The contested source spell level remains checked. Death Ward's repair accepts the previously inconsistent valid target association; it does not bypass ownership/reference validation.

The two new variants are consistently carried through subject identity, actor/effect ownership, dispatcher, eligibility, cancellation, suppression/away policies, schema vocabulary and asked-fact accounting. Phantasm is non-spatial: neither map geometry nor the target's behavior is inferred.

## MCP, tests and independent model

Both surfaces expose the same operations. ChatGPT requires the pinned reach request and permits damage-reaction facts beside it when the question asks for them. Existing one-fact families retain their path. Regular fill instructions, named ChatGPT registration/accounting, saved reach/damage references and exact Study occurrence references agree.

The complete new admission tests, 1006-line runtime fixture, 435-line both-surface play fixture, MBT driver/spec and pure Quint model/examples were inspected. Coverage includes cast/save/resources, 60/61-foot range, Study success/failure/action spending, per-caster-turn damage, 0/5/6-foot and harmless cases, wrong/duplicate/absent answers, expiry, combination, antimagic, reaction ordering, concentration, both Dispel target forms and checked higher-level Phantasm. Death Ward explicitly checks the saved pending ability-check envelope.

The MCP fixture creates characters over tools, uses offered acts and requested facts, and runs through the shared Table path. Shield and Hellish Rebuke are actual intervening operations in its code; cancellation/progress are asserted. These are inspected executable tests, not tests or plays I ran. The fourteen-step MBT compares action availability, caster identities, damage, refusals and turn/action state to the independent model. It does not model every damage relationship or reaction; focused tests own those branches.

Local SRD Phantasmal Force, Combining Spell Effects, Dispel Magic and Fire Shield passages were read. A207 records timing/combining/suppression choices; RULE is independently reviewed. The subset leaves rationalized target behavior to the table. Ready support, current-composition menus and complete gameplay readiness are not promoted by this verdict.

## Complete derived/policy scope

All 119 candidate bodies and their base bodies are bound. Complete repeated JSON reports were parsed: the three changed spell-pressure rows are Phantasmal Force on Bard/Sorcerer/Wizard lists, not three new spells. Claims remain profile-subset-supported. The profile, obligation, QNT roles and witnesses point to the inspected implementation. Original-base obligations 289→290 adds one Phantasm obligation; accounting is not proof. Dispel plays-owed/evidence points to the new fixture and does not claim implementation of every generic ongoing effect.

Full structural comparisons of all three Oracle publication schemas equal their respective baselines after removing only new Phantasm Study/damage/reach variants and effect-kind alternatives, with equivalent literal unions normalized on BOTH inputs. The duplicated Death Ward literal in expanded anyOf is idempotent, not a new rule or removed constraint.

The continuation graph parses to 13440 versus 13387 nodes. Only five new literal identities appear: phantasm, saveGatedPhantasm, studyPhantasm, dealPhantasmDamage, phantasmReach; none disappear. Schema-refinement identities remain; the spell-level/DC refinement import positions swap with traversal order. New procedure/occurrence/hole fields and inferred union fanout match source. This is structural inspection, not a generator run.

All four snapshots independently reconcile tool count, definition sum, tool bytes plus JSON separators/envelope, and response bytes. ChatGPT adds only study_phantasm/deal_phantasm_damage, retaining every existing tool row. Regular changes only fill_battle_hole instructions/bytes/hash. No budget/assertion was relaxed.

Complexity dispatcher allowance decreases 60→59. Collision sites were compared with fingerprints separated from semantic site identity: new ordinary command/discriminant sites and runtimeCommand count explain changes, with no spell-name dispatch. Every generated report pin and API ledger is bound. API source measurements are 481 files/11030493 bytes with new path/content digests, consistent with the added extracted module; no emitted declaration corpus was supplied for this review, so those measurements are not approved for a different composition.

## Integration limits

Suggestion/Dispel71 and Daylight72 belong to the destination. Their shared dispatcher/profile/ongoing-effect/MCP/coverage changes must survive normal composition. Do not whole-file overwrite destination derived artifacts/pins/API with this older parent's versions. Its 289→290 denominator cannot be assumed on a destination already carrying another new obligation. Re-derive and qualify the combined source.

No tests, compiler, lint, complexity, install, MBT/QNT, generation, API extraction, MCP play, remote execution or GitHub mutation were performed. No fresh PASS, current CI or whole-capability readiness is claimed. Old saves impose no compatibility/migration requirement.
