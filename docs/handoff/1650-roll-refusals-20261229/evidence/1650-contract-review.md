# Independent SOURCE issue/SRD review — #1650

**SOURCE ACCEPT. No blocking findings.** Reviewer `/root/a1648_contract_review` authored none of these29 files. Reviewed current worktree against HEAD3b4e037f6e5259932a4eee4c9477313ce7088e03, including the complete caller inventory `/tmp/a1650-damage-callers.json`. No product tests, compiler, models, MCP calls, VM or generation executed by this reviewer.

## Contract and source findings

Read contributing/architecture/context contracts and localSRD: `spells.md:4632` Resistance reduces the chosen damage by1d4 once perturn; `spells.md:4499` Ray of Enfeeblement subtracts1d8 from damage rolls on its failed-save effect and repeats its save at the end of affected turns. Those mechanics, availability, consumption and damage calculations are unchanged here.

- Both adjustment producers distinguish an absent/stale/wrong-hole effect (`noMatchingEffect`) from a rejected supplied roll (`invalidDice`, retaining the exact existing validator message). Existing checks remain in the same order. The shared refusal selector exposes that cause only for invalidDice, retaining the historical caller-specific fallback for no effect and needs-holes cases. No new schema input or saved-data compatibility code appears.
- Read the direct-call forwarding changes and wrapper paths, including fall/poison, secondary damage, attack redirection, later damage, ordinary/reaction/save spell and opportunity attacks. The adjustment result remains attached to its original target/source and roll. Wrapper-created unmatched answers carry noMatchingEffect. The glyph lifecycle preserves its existing reason and transports optional diceRefusal through both result layers to replay; the prior explicit message still has priority. These changes forward a reason instead of weakening validation.
- Nearby-enemy qualification retains its initial exactly-one/scoped check and historical missing/mismatched qualification text. Repeated identities, attacker self-reference and unknown combatants are rejected individually before the unchanged spatial-consistency work. Each invalid list was already refused by the old combined predicate; only its explanation changes.
- Existing runtime fixtures retain absent effect/wrong hole controls, add exact wrong-die and wrong-count causes, check state/damage immutability and accept corrected dice. The nearby-enemy cases move the two old combined tests into explicit causes and add the unknown identity control; valid correction still reaches the attack roll.

## Public-play source review

The new complete MCP file authors six cases (three scenarios on each regular/ChatGPT surface), using Table.open, actual tools-created characters, public start_battle and offered acts. It does not use prepared Table.play state. Both dice scenarios read the actual pending hole, submit out-of-bounds and wrong-count dice, retain the same hole/envelope, correct the roll, verify the resulting HP and end/read-none.

Resistance is cast on the willing Ogre for Radiant damage, then two end-turns return the Cleric to a fresh turn before Divine Spark. Cleric2 Wisdom17 gives modifier3: die6+3 minus corrected reduction3 is6 damage. Ray is cast by Wizard3, the Ogre's own Greatclub is used on its next turn, its two rolled2s plus4 minus corrected penalty3 give5 damage; optional concentration and the affected creature's end-turn save are answered through existing helpers. Proximity errors are exercised at FireBolt's actual scoped target question, then corrected to the empty checked list, damage is verified and the battle ends. These are authored scenarios; actual run/type/creation-option results remain unproven by this review.

## Limits

This accepts source intent and contract preservation, not readiness or execution. Required focused types/lint/runtime/public plays, intended-old-behavior contrast, applicable existing model bridges, generation/API and CI remain pending owning evidence. The internal result union/exported helper and optional glyph refusal field can affect emitted declarations; actual API review must assess that output. No model/spec bridge was deleted or bypassed.

## Reviewed hashes

```json
{
  "packages/battle-runtime/src/battle-reducer/attack-damage-redirect.ts": "7490a45a78823b95fbc6f0c82590acd7e40e84fecc0d9f5525cc27a5ce71dc55",
  "packages/battle-runtime/src/battle-reducer/attack-main.ts": "b2c439b1b0ff73b042f40270fecd2255e843fe8c6c00d43a9b698537d8ffd052",
  "packages/battle-runtime/src/battle-reducer/blocked-teleportation-arrival.ts": "3584ce3081bdd155d7d64e153b0dc20ed7c0755bf022fde12b83e649f0eaf0e0",
  "packages/battle-runtime/src/battle-reducer/damage-helpers.test.ts": "79f4878fdaff97177dd89279f67259e972cd810247dba719539be9c44ca6937b",
  "packages/battle-runtime/src/battle-reducer/damage-helpers.ts": "4b11ff5a8c660e8ed7ee3f57c6de720d88bfa46fcf91c449a674e095afff726d",
  "packages/battle-runtime/src/battle-reducer/environmental-fall-procedures.ts": "38793b1b6c496d8b94ac0733a175ba68339e227e033ac348dcaa9ccf23d39cde",
  "packages/battle-runtime/src/battle-reducer/glyph-durable-occurrence.ts": "3a88c4acb75bd933d4f2cb0c8035bdbdb4d807a9f529291ef5d10c6efe51087c",
  "packages/battle-runtime/src/battle-reducer/granted-area-save-damage.ts": "ee8f3fdde26a90a51ad0299836fdeb4dfad6c666450cd9de5312a80a91aa931d",
  "packages/battle-runtime/src/battle-reducer/held-potion-poison.ts": "75885db9b9a8dd92207ff35c14377ad5bc6bbd39aabacb64b4e27a4420166e9b",
  "packages/battle-runtime/src/battle-reducer/later-spell-damage-application.ts": "8c4f28f3b7563109c07acfae408b7f54a55de454dd8f3c8ae8e79234db3cb353",
  "packages/battle-runtime/src/battle-reducer/later-spell-damage.ts": "32ee64dcf643b37d9089bf449e3fac20b85aaa53b02ddd64fdb56fac75253062",
  "packages/battle-runtime/src/battle-reducer/marked-secondary-damage.ts": "00af3ffcfa4c96372bb9151b854fc8ac7b8965b2c8b4920e460311b7278494cd",
  "packages/battle-runtime/src/battle-reducer/opportunity-attacks.ts": "482bcc31a2761fcfdaad165786af81ba20ed398b665f44584812b12a07988b15",
  "packages/battle-runtime/src/battle-reducer/ranged-attack-close-combat.ts": "e9460e6f7b9b1fc2fab48b58ebb0eed1223c1914a898f1a7111a5c9332184a04",
  "packages/battle-runtime/src/battle-reducer/replay-continuation.ts": "bc04d46bcd68384277b42003286f3972b5729435adee9da015bb7ca282c8b66b",
  "packages/battle-runtime/src/battle-reducer/restore-or-save-damage.ts": "3fad5fc3abd2396285254ecf09055cdc3082e29360b2474376915aad8bd41258",
  "packages/battle-runtime/src/battle-reducer/spells-resolve-attack-burst.ts": "2fa02bf68bc0b69ab0509cfb13ba2222ec1b252a0046202bff4f8c653ef45afa",
  "packages/battle-runtime/src/battle-reducer/spells-resolve-attack-sequence.ts": "5fb879c4b10d440e0c71444ca202b1e26ad34d578d69ccd4a31de2fa8a8248c7",
  "packages/battle-runtime/src/battle-reducer/spells-resolve-chained.ts": "d727cf54688a0a7fcf9e7d4eb08ab72cceb5e325f181dd3bb7dfb3c018099d0b",
  "packages/battle-runtime/src/battle-reducer/spells-resolve-object-contact-damage.ts": "9f9d896716425dd4b1b00bed5ae0f6db0e9374d07513efbf689afd18a5bb1e82",
  "packages/battle-runtime/src/battle-reducer/spells-resolve-object-target.ts": "202a2f9587fa6d96d90cd45f87f654b84a3dfb2eb6c7c707007c7a6a3522bb57",
  "packages/battle-runtime/src/battle-reducer/spells-resolve-prepared-slot.ts": "229d2e647f3c494f60b366c35cf3dc01301f5d0ed247971e2f58afcf0a3cbe39",
  "packages/battle-runtime/src/battle-reducer/spells-resolve-release.ts": "fc6475ab911aad5bf968f20d2e00c6777c7080c02cad8b08614d8b1c59345a77",
  "packages/battle-runtime/src/battle-reducer/spells-resolve-save-gates.ts": "9005a5224fde28d554b23d0e054cd43099c8c708474ac813d15e6d00c53ddd38",
  "packages/battle-runtime/src/battle-reducer/spells-resolve.ts": "77505c498314a82303784bfeac6b560aa612268adfad5e916d2387a430ef3246",
  "packages/battle-runtime/src/battle-reducer/triggered-reaction-spell-procedures.ts": "0edb5a8a10bf4962b5491e5228617ebbef1d4e987ebb9d444accc64ac128b344",
  "packages/battle-runtime/src/battle-reducer/unit-features.ts": "5a265e659bd0a01f4cad350290c9421ab663f9e3cee211a2cb853c0e61c55f2b",
  "packages/battle-runtime/src/battle-runtime-ranged-close-combat.test.ts": "ea671fb5beb1f48ec7e53933d5f136621ef16c9fee42d5bd3d3ae612f8d771a5",
  "packages/mcp/src/precise-damage-refusals-played.test.ts": "30a6115a94075951578bdb84bcf75f2a1f460d59fa195da08a2bd05adaa5f1bb"
}
```

## Finite carry of reviewed1648 final into1650

**SOURCE ACCEPT.** Independently read carry JSON and full patch; staged tree equals `2b58a23c96db97bbb684c2694eb04000b0ba9517`, patchSHA `33cff978dd1ce8e76b5e07c0b036f8a5e030d323e81b04f37c4e63f4eacc47e2`. Verified28/29 owned1650 bodies byte-equal to checkpoint `2cfd1efe3e2346c3bf4a71a3634aa78043c882cd`. The shared attack-burst file now contains both the previously reviewed private target-refusal extraction and1650 damage-cause forwarding; target admission precedes damage exactly as before and the two explanations operate in separate existing invalid branches. Stored-glyph targeting fallback, exact target arguments and reduction cause precedence remain intact.

The other three incoming paths exactly carry the reviewed1648 linked-defense diagnostic extraction, observed chained baseline59→58, and duplicate-distance test expectations. Their hashes match the carry manifest. No guard is loosened, threshold raised or previously passing result asserted for this new composition. No tests/compiler/VM executed by this reviewer.

Carry body hashes:

```json
{
  "cyclomatic-complexity-baseline.json": "d15c142ef6e2f769f20a8399264f7ab9cae8c05263e1b9ce3ee476653af4a07f",
  "packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/linked-defense-damage-share-profile.ts": "700a1f2d1f315e1b7e21979bb218d802dfed76d47a6de513f30f9bc353106dff",
  "packages/battle-runtime/src/battle-reducer/spells-resolve-attack-burst.ts": "e0c989b15250747975f1d1626729678f6dd23daf094c73f410547f6e9e0468fb",
  "packages/battle-runtime/src/total-cover-refusals.test.ts": "194423961b0164faf9319ae740c97c109a3de681a698f21e8c9591b3001483f2"
}
```

## Finite complexity-only private helper extraction

SOURCE ACCEPT. glyphDamageReductionRefusal retains identical invalid reason and optional diceRefusal: present only for invalid/invalidDice, absent for needsHoles/noMatchingEffect. Existing invalid versus needsHoles branches and mutation/damage execution order remain unchanged. rangedEnemyIdentityIssue preserves duplicate→self→unknown precedence and exact payload strings, then the original spatial-consistency check and qualified result; no state mutation or new admission. No baseline increase. Read exact /tmp/1650-complexity.patch; no runtime/check execution. Final SHA256: {'packages/battle-runtime/src/battle-reducer/glyph-durable-occurrence.ts': '1d7abf3879520a8f7d87e445fc6f8479b913931896b3d3f85026586da0422f5e', 'packages/battle-runtime/src/battle-reducer/ranged-attack-close-combat.ts': '61647f177d303299bb263711db3475e0077955fca51f66328a43ca19451de1b6'}

## Finite stored-spell replay typed-message correction

SOURCE ACCEPT. Read exact /tmp/1650-replay-typed-message.patch and actual producer: releaseGlyphStoredSpell converts stored-spell resolution invalid into invalidWitness with `message: invalid.message`. The replay consumer retains that typed message first and the same generic reason fallback second. Removed reflective diceRefusal lookup belongs to explosive-rune lifecycle/application result owners, not this stored-spell witness result; no legitimate typed precision is lost here. Branch matching, state, error order and other mechanics remain unchanged; no casts/assertions/compatibility or type widening introduced. Final replay-continuation.ts SHA256 `7487a3ccd9939e525c45eddd48cb340e27ff717551966ab3e0fe2de66abd7e1e` matches. This is source closure of the reported TS2345 cause, not a claim of a passing compiler/test rerun. No execution.

## Finite later-damage Resistance expectation correction

SOURCE ACCEPT. Exact diff only replaces old generic refusal expectations with the existing runtime-dice-algebra owner messages: face 5 on d4 → `filled die roll 5 is outside d4`; two values for one requested die → `filled dice count does not match current phase`. Both match owner validation order and the retained actual runtime-refusals.stderr observations for bad faces. All authored cases, invalid tags, recovery with valid 3, absent/stale/foreign inputs, damage/state assertions and resolution paths remain unchanged. Unused old generic constant import removed; no production change. Final SHA256 `7628b943c46821b1eebef9b67779721d0adfaac7787687e0f2c2c5f6540014a3` matches. Prior run 168 PASS/12 FAIL remains historical evidence; this review claims no passing rerun. No execution.

## Combined finite MCP fixture correction

SOURCE ACCEPT. Resistance public file changes only four ordered refusal pairs to existing d4 face-5/count messages and removes unused MISMATCH import; valid correction, cancellation/state checks, both surfaces and cleanup remain. Wizard Ray fixture now supplies distinct explicit spellbook choices through existing public byQuestion suffix matching: six initial level-one spells, two additional level-one spells at level 2, Ray of Enfeeblement/Acid Arrow at level 3, and two distinct evocation spells Scorching Ray/Shatter for Savant. Spell IDs occur in authored Wizard spell catalog at the corresponding levels; lists are disjoint and cardinalities 6/2/2/2 are retained. Exact suffixes distinguish class and Savant choices. No shared helper changed or injected state: normal creation still validates offered options, and the actual offered Ray cast, bad-d8 refusal, valid correction, five-damage consequence and end cleanup remain unchanged. This is source acceptance, not an actual creation/play PASS. Final hashes: later-damage-resistance-play.test.ts `9231807021d27f33460e454f68a7d837207aa0a69b0a4662466009dd50e0516c`; precise-damage-refusals-played.test.ts `e1ad2a71ca8b37b11ec91ed8c57dd8e3c5cf26b8f4026267fd6b9bd0e9a68719`. No execution.

## Correction of prior Wizard creation assumption

The previous 6/2/2 gain-hole acceptance was incorrect: I inferred gain-specific question identities without verifying current cumulative public discovery. Retained actual-wizard-spellbook-refusal.json requires exactly TEN class spellbook choices from 66 offered options in the single unsuffixed class_wizard question; no g:2/g:3 holes were observed.

SOURCE ACCEPT the finite correction: the same ten distinct class selections now occupy that actual cumulative question, including owned Ray of Enfeeblement and Acid Arrow, and the unobserved gain-specific suffixes are removed. Existing byQuestion endsWith routing now matches the observed class question. Savant uses its unsuffixed source identity and two separate evocation selections, Scorching Ray/Shatter, consistent with existing supported-progression fixture and bonus-learning owner; this Savant question is source-supported only, NOT observed in retained raw. Actual following whole-file execution must establish that creation route. Ray preparation/discovery/casting, wrong-d8 refusal/correction, damage and cleanup assertions are unchanged; no state injection/shared-helper change. Final frozen precise-damage-refusals-played.test.ts SHA256 `afc6c1399fe9536dbdfbe10c907726e5876f3f44e4a579449e219c3c84b61e77`. No execution or actual creation PASS claimed.

## Finite Ray penalty answer separation

SOURCE ACCEPT. The actual sourceDamageRollPenaltyRollHole owner emits rolledDice with sourceDamageRollPenalty and no ordinary damageDice field. Local Greatclub answer now leaves precisely that question unanswered instead of applying ordinary rollsTwos decoding to it. Ordinary weapon dice still use rollsTwos. Existing actsUpTo result must equal RAY before wrong-d8 face/count probes, followed by explicit valid penalty 3, expected five HP loss, end-turn save and cleanup. Thus the penalty is deferred for deliberate validation, not bypassed or silently omitted. No shared helper/mechanics change. Final SHA256 `2bf9ca2f60011707e76917075528f13cd9cab78aecb7403c5382e7b31f908171` matches; actual v5 failure remains historical, no rerun executed by reviewer.

## Actual FIRST collision-site artifact

ACCEPT. Parsed complete before/after JSONL: 2008 rows retained in order; exactly three rows change only siteFingerprint. Paths, spell IDs, roles, identifiers and counts are identical. One containing attack-main function and one triggered-reaction function (two existing sites) now forward precise damage-adjustment refusals in previously reviewed invalid branches; producer fingerprints the printed containing declaration, so these body changes require new hashes. No collision removed, rule exemption or semantic waiver introduced. Candidate SHA256 `8352353374d0d261ed2c8de8c05078d5a85f72d51f322f7de9a80ab5832c5dca`; old body SHA256 `3cb50acfbf8f719574ac04414060e3c15e420d5f28f78b9c8d0172e0cfb5220c`. Parent owns actual public14 result/full physical maps; no duplicated audit, generator or tests run here.

## Actual emitted two-declaration API contract review

ACCEPT. Complete actual diff matches reviewed source: damage-helper invalid results now expose required reason discriminator noMatchingEffect versus invalidDice, with required message only on invalidDice; the helper forwards that message or existing fallback. Glyph explosive-rune invalid witness adds optional diceRefusal, matching that distinct producer, not the stored-spell replay owner. No other callable parameter or state/schema change appears in this diff.

Compatibility implication is explicit: consumers constructing/mocking the old bare {tag:invalid} return shape must now supply reason, and invalidDice additionally requires message. This is NOT additive-only compatibility; existing callers merely narrowing tag can still read the enriched result. Optional glyph diagnostic remains optional. Permit only current bytes 11405905→11406275 and current contentLedgerSha256 `02b906c837244a1e1085b0f63710a2b39d2ae1b00e0de57fb063b90f8bcd99b0`; files492/path ledger unchanged, historical comparisonBaseline untouched. Actual counts 490 equal/two changed/no additions or removals are parent-retained evidence. Diff artifact SHA256 `a9029ffbd42c3678a20b48cab6bdbfbce88f6e7c0b56e594d8ae442f56f267bd`. No tests/compile/generation or duplicate physical declaration audit by reviewer.
