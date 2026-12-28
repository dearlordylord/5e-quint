# Train 75 API artifact RULE review

**ACCEPT — measured API artifact only.** Exact source `37a8441eb97aa880bb27bbd8aaf5bed6fba375d2`, tree `21c2d47764d48f4ba7d3230906571f7ef05d09f0`. CONTRIBUTING was read. No product, ledger, or other agent files were changed; no checks were launched.

I read the complete five declaration deltas and corresponding landing/reaction source. All 484 physical declaration bodies were hashed against the retained manifest and BASE; 479 are byte-identical, five change, none are added or removed. Total bytes decrease by 753 (11,172,132 → 11,171,379). These numbers count declaration files and bytes, not verified capabilities.

## Deliberate contract changes

1. `battle-execution-composition.d.ts` removes the old direct `resolveFallDamageLanding` facade and its import. The existing reaction-window and spell-mitigated landing procedures remain.
2. `battle-snapshot.d.ts` removes the old exported table-fall frame predicate. Its removal does not erase another interrupt alternative or a rule assertion.
3. `environmental-fall-procedures.d.ts` adds `battleStateAwaitingFallLanding(state,targetId,reductionAmount)`, changes the landing-hole helper to take the target, and uses `BattleFallDamageLandingFrame`. The obsolete direct state/result landing API disappears. This matches source: unanswered falls and closed reaction checkpoints queue landing; a spell-slowed descent is not forced to land immediately.
4. `battle-state-execution.d.ts` replaces reaction checkpoint landing-frame accumulation with a damage-reduction amount and replaces the old mitigation frame with a landing frame. The landing outcome keeps exactly target, effective damage, and Prone-prevention; it no longer depends on the removed tagged direct-call result. Source accumulates reaction reduction, transfers it to the queued landing, subtracts it with a zero floor, then applies further reduction/defenses and normal damage consequences. Prone is prevented when no damage is taken or condition immunity applies. The frame is removed on successful landing. This is an explicit procedure change, not a declaration-only invention.
5. `index.d.ts` removes only the obsolete result type and direct landing function from the public export lists. Other exports are retained.

No declaration introduces new Unit rules, broadens spell targeting, or changes the retained Silence, Phantasmal Force, Daylight, Suggestion, and charm contracts. Landing remains a shared Core procedure; the declaration does not claim automatic distance adjudication or that a spell-slowed fall has already reached the ground. Old-save compatibility is not required and no replacement compatibility facade is needed.

## Measured ledger and limits

The intentional update is only measured bytes `11171379` and content ledger `733d75484700f4fd3a6d790ae4dc5135ed349cca00fb4d849e38d7ab14a21b76`. File count 484 and path ledger `9ff2e4a8660fba8813c90651939182cabd542102fbb082ab1965cb069dbea622` stay unchanged; historical comparison-baseline fields stay unchanged.

Native 7.0.2 cache-MISS ordinary child exited **1** because the approved ledger still describes BASE; collection is not strict approval or PASS. Its retained elapsed time is 81.521880 seconds. This review justifies the exact measured update; it does not rewrite that result, execute the API check, qualify runtime behavior, establish proofs, or declare the batch ready. Full physical before/after hashes, changed-body hashes, source identity, and original evidence hashes are in `api-rule-binding.json`.
