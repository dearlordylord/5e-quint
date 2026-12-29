# Independent code review — #1650

## Verdict: SOURCE ACCEPT

Non-author review against current HEAD3b4e037f6e5259932a4eee4c9477313ce7088e03; live issue1650 read. No compiler, tests, MCP play, model run, VM or heavy command executed. No product files edited. Read inherited current AGENTS/CONTRIBUTING/architecture and relevant damage/proximity/public-table contracts.

The invalid result now distinguishes noMatchingEffect from invalidDice. The validation message is retained only after the effect and exact roll-hole identity match; absence/stale/wrong-hole retains each caller’s original fallback. Dice validation still precedes reduction, effect consumption and changed damage values. The new helper formats messages without changing admission, resources or returned state.

Reviewed inventory37 direct calls plus9 FromRolls wrapper calls: two direct calls are internal wrapper delegates, hence44 external call sites, not44 independently executed scenarios. Direct rejection callers now forward the typed reason; FromRolls and secondary-damage adapters preserve that union to their existing invalid-result boundary. Projection-only spellDamageApplication and later-damage application paths retain their existing behavior; upstream refusal/phase checks carry the new reason. Typed wrapper narrowing and existing noMatchingEffect returns are consistent.

Glyph lifecycle/application/release invalid branches carry optional diceRefusal only on invalid results and forward it through replay fallback. Existing witness reason and all successful/stored-state shapes remain unchanged; no codec/schema edit or new stored field was introduced. Optional metadata is emitted only when present.

Proximity qualification preserves missing/wrong-scope fallback first, then distinguishes duplicate, self and unknown combatants in that deterministic order. It preserves the existing later geometry/sight consistency and disadvantage calculation. The regression cases moved out of the generic refusal loop retain invalidity and recovery assertions instead of deleting coverage.

Tests reviewed: damage helper exact invalid tags/messages, wrong-count state-preservation and correction; ranged nearby-enemy exact reasons and same snapshot/recovery; new complete MCP file has six authored cases (three scenarios on each surface), tools-created characters/public battle start, wrong faces/counts or enemy lists, corrected consequence, end battle/readnone. These are source-reviewed scenarios, not passing results. The public cleric and wizard assumptions about chosen options, Wisdom modifier, active effects and actual offered prompts still require normal execution.

No blocking source finding identified. Readiness remains dependent on ordinary lint/types/focused tests, actual both-surface play, applicable model preservation, source-off contrast, generated/API review and final CI as assigned. No claim of API compatibility or already-completed gameplay.

## Exact reviewed file hashes

```json
{
  "packages/mcp/src/precise-damage-refusals-played.test.ts": "30a6115a94075951578bdb84bcf75f2a1f460d59fa195da08a2bd05adaa5f1bb",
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
  "packages/battle-runtime/src/battle-runtime-ranged-close-combat.test.ts": "ea671fb5beb1f48ec7e53933d5f136621ef16c9fee42d5bd3d3ae612f8d771a5"
}
```

## Finite merge carry of final1648

SOURCE ACCEPT for staged prospective tree `2b58a23c96db97bbb684c2694eb04000b0ba9517`, source1650 `2cfd1efe3e2346c3bf4a71a3634aa78043c882cd` plus final1648 `23fe174d19cb9dc68daba664de367e711886845e`. Inspected exact staged four-path diff. Verified28 of29 reviewed1650 paths remain byte-identical; the only combined path attack-burst retains both original reviewed dice-reason forwarding sites plus the private cover-reason helper extraction. Rings priority/stored-glyph fallback, duplicate-fact test corrections and sole baseline decrease59→58 match the independently reviewed1648 final changes. No conflicts or loss of either feature identified. No checks executed; this is source carry only.

```json
{
  "cyclomatic-complexity-baseline.json": "d15c142ef6e2f769f20a8399264f7ab9cae8c05263e1b9ce3ee476653af4a07f",
  "packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/linked-defense-damage-share-profile.ts": "700a1f2d1f315e1b7e21979bb218d802dfed76d47a6de513f30f9bc353106dff",
  "packages/battle-runtime/src/battle-reducer/spells-resolve-attack-burst.ts": "e0c989b15250747975f1d1626729678f6dd23daf094c73f410547f6e9e0468fb",
  "packages/battle-runtime/src/total-cover-refusals.test.ts": "194423961b0164faf9319ae740c97c109a3de681a698f21e8c9591b3001483f2"
}
```

## Finite #1650 complexity repair

**SOURCE ACCEPT.** Read /tmp/1650-complexity.patch and both current source bodies. glyphDamageReductionRefusal is private and returns the same invalid tag/reason, adding diceRefusal only for an invalidDice result. The lifecycle invalid branch still precedes and remains distinct from needsHoles; apply's non-ok branch retains the same behavior for both variants. optionalProperty still omits an absent message. The helper performs no state mutation, damage calculation, spending or admission; success paths remain unchanged.

rangedEnemyIdentityIssue is private and preserves duplicate→self→unknown ordering, with the same messages and exact input state/scope. It remains after missing/scoped qualification guards and before attackSpatialConsistencyIssue; success still returns the original qualification. No export, public result shape, baseline or threshold changes. No execution performed; complexity/type success requires the normal subsequent owning check.

Reviewed glyph-durable-occurrence.ts SHA256 `1d7abf3879520a8f7d87e445fc6f8479b913931896b3d3f85026586da0422f5e`; ranged-attack-close-combat.ts SHA256 `61647f177d303299bb263711db3475e0077955fca51f66328a43ca19451de1b6`.

## Finite typed replay refusal closure

**SOURCE ACCEPT.** Read /tmp/1650-replay-typed-message.patch and current stored-Glyph replay/producer branches. The sole deleted expression reflectively probed diceRefusal on invalidWitness even though this stored-spell result carries optional typed message. Replay dispatches input.execution.releaseStoredGlyph; stored-spell invalid resolution is already mapped to invalidWitness with message: invalid.message in glyph-durable-occurrence.ts:1182–1191. Replay retains invalid.message first, then the identical generic reason fallback. Explosive-rune diceRefusal comes from a different result producer and is not an additional message channel on this witness. No reason/message loss on this typed path, no assertion/cast/reflective compatibility workaround, no state/order/export changes.

Reviewed replay-continuation.ts SHA256 `7487a3ccd9939e525c45eddd48cb340e27ff717551966ab3e0fe2de66abd7e1e`. No compiler or tests run; actual subsequent owning validation remains separate.

## Finite later-damage Resistance expectation repair

**SOURCE ACCEPT.** Inspected the sole dirty-file diff and retained runtime-refusals stderr/stdout. Each retained failure shows the new face-validator message instead of the old generic effect-mismatch text. The repair now distinguishes [5] on d4 (`filled die roll 5 is outside d4`) from two results on the single-die question (`filled dice count does not match current phase`), consistent with existing damage-helper validator tests. Fifteen authored cases remain; no case is deleted or skipped. Valid [3] recovery, exact damage/HP/resource consumption, already-used and foreign damage-type controls remain unchanged. Loop elements infer number[] and string, so destructuring wrong/message introduces no optional or unknown value or cast; the same existing damageRollFillWithGroups input remains number[][]. Removed generic constant import is now unused. No production or expectation auto-generation changes.

Reviewed later-damage-resistance-die.test.ts SHA256 `7628b943c46821b1eebef9b67779721d0adfaac7787687e0f2c2c5f6540014a3`. Retained 168PASS/12FAIL and prior typecheck belong to the pre-repair run; no execution performed here and no post-repair PASS claimed.

## Finite two-file MCP fixture carry

**SOURCE ACCEPT.** later-damage-resistance-play.test.ts replaces only four ordered generic-message pairs with the exact d4 face/count errors. Existing WRONG_D4 is [[5],[1,2]], matching that ordering. Refusal recovery, cannot-cancel, resource/HP and continuation/end assertions remain intact on both surfaces.

precise-damage-refusals-played.test.ts adds only Wizard spellbook byQuestion answers: six distinct level-1 initial spells, two distinct level-1 additions at level 2, Ray of Enfeeblement plus Acid Arrow at level 3, and separate level-2 evocations Scorching Ray/Shatter for Evocation Savant. Sets are mutually disjoint; cardinalities remain six/two/two/two. Existing answered helper uses holeId.endsWith(key); the scoped class/feature and progression suffixes distinguish these questions without changing shared helper behavior. Existing prepared-spell options remain, including Ray, and all six public plays and their refusal/recovery/end assertions are unchanged. No invented character state, prebuilt spellbook or direct mutation added. These are source-correct creation answers, not an observed creation PASS.

Reviewed SHA256: later-damage-resistance-play.test.ts `9231807021d27f33460e454f68a7d837207aa0a69b0a4662466009dd50e0516c`; precise-damage-refusals-played.test.ts `e1ad2a71ca8b37b11ec91ed8c57dd8e3c5cf26b8f4026267fd6b9bd0e9a68719`. No execution performed.

## Correction and finite cumulative Wizard creation carry

**Qualified SOURCE ACCEPT; prior six/two/two public-creation assumption withdrawn.** The actual v4 rejection proves this creation route asks a single cumulative class_wizard:c:wizard_spellbook_choices question with exactly ten choices, not separate :g:2/:g:3 questions. My earlier source acceptance failed to establish the actual creation contract. Original rejection remains evidence, not a successful Ray play.

Inspected current one-file delta and actual-wizard-spellbook-refusal.json: the initial class answer now contains all ten mutually distinct spells, each present in the retained actual option list, and removes nonexistent progression question entries. Existing answered() suffix lookup selects this class answer for the exact retained question. Ray of Enfeeblement remains selected/prepared for the same public scenario. Savant now uses the unsuffixed feature question and two distinct level-2 evocations (Scorching Ray/Shatter), both disjoint from all ten class choices; authored wizard_evocation_savant acquisition grants choiceCount=2, school evocation, maximumSpellLevel=2. This Savant contract is source-based: its later actual question is not present in the retained rejection and remains to be checked by the ordinary full-file run. No shared helper or scenario/refusal/recovery/end assertions change.

Final precise-damage-refusals-played.test.ts SHA256 `afc6c1399fe9536dbdfbe10c907726e5876f3f44e4a579449e219c3c84b61e77`. No execution performed and no public creation PASS claimed.

## Finite Ray penalty-question answer routing repair

**SOURCE ACCEPT.** The sole local answer now returns undefined when the actual hole carries sourceDamageRollPenalty; all other questions delegate unchanged to rollsTwos. damage-helpers.ts:606 constructs exactly that owned rolledDice question with sourceDamageRollPenalty and no ordinary damageDice, whereas rollsTwos decodes damageDice.groups for every rolledDice hole. Thus the guard prevents an invalid ordinary-damage decode and leaves the actual Ray d8 question open for the existing actsUpTo/RAY assertion and subsequent wrongDice(table,8) refusal/recovery steps. Json hole property membership is valid for this object-based answer contract; no cast, inferred mechanics or shared-helper change. Other ordinary dice still receive the original answers. Existing HP/effect/end assertions remain unchanged.

Reviewed precise-damage-refusals-played.test.ts SHA256 `2bf9ca2f60011707e76917075528f13cd9cab78aecb7403c5382e7b31f908171`. Actual earlier Wizard creation/Ray cast success belongs to the retained parent run; no new execution or completed Ray-play PASS claimed by reviewer.

## Finite FIRST generated collision-site fingerprint review

**ACCEPT, generated artifact only.** Parsed complete old/candidate JSONL: 2008 rows each; exactly 3 changed rows ([81, 1638, 1644]). Only siteFingerprint changes; every path, spellId, role, identifier and count remains identical, with no row additions/removals or broadened identity allowance. One fingerprint belongs to resolveSelectedAttackBeforeDamage in attack-main.ts, whose reviewed invalid branches now call damageRollAdjustmentRefusal. Two rows share the enclosing resolveTriggeredReactionSaveGatedDamage fingerprint in triggered-reaction-spell-procedures.ts, whose source-penalty invalid branch now calls the same helper. The identifiers “Knock Out…” and command/runtimeCommand are pre-existing lexical collisions; they have not become new rule dispatch. Producer collisionSiteFingerprint hashes the printer-normalized enclosing statement, so these function-body changes explain all three fingerprint updates.

Old body SHA256 `3cb50acfbf8f719574ac04414060e3c15e420d5f28f78b9c8d0172e0cfb5220c`; candidate `8352353374d0d261ed2c8de8c05078d5a85f72d51f322f7de9a80ab5832c5dca`. Parent owns actual public14 result and physical source/report map validation. No generator, compiler, tests, protected-pin changes or broad payload audit performed by reviewer.

## Finite actual API declaration review

**ACCEPT the two emitted declaration changes.** Read complete-declarations.diff/comparison and current source contracts. Damage helpers now expose the existing reviewed discriminated invalid outcome: noMatchingEffect requires reason; invalidDice requires reason plus message. Four result signatures refer to that type; new exported damageRollAdjustmentRefusal consumes it or needsHoles and returns string. Glyph explosive-rune invalidWitness adds optional diceRefusal, matching the private invalidDice forwarding; stored-spell replay retains its distinct typed message channel. No success-result shapes or other signatures change.

This is NOT purely additive source compatibility: code constructing/implementing the former bare {tag:"invalid"} damage-helper outcome must now provide its discriminant reason (and message for invalidDice). Read-only consumers of tag remain able to narrow; no old-save migration is introduced. Optional glyph diceRefusal alone is additive.

Of 492 emitted files, 490 are byte-identical, two changed, no additions/removals. Permit ONLY ledger measure.bytes=11406275 (+370) and contentLedgerSha256=02b906c837244a1e1085b0f63710a2b39d2ae1b00e0de57fb063b90f8bcd99b0. Keep files=492, path ledger cbb2e5880b0eb2752c34a4b5d7b70695aab16bd466bb86d10dfcb16c8e4ee9fa and historical comparisonBaseline untouched. Parent owns independent all-body hashes/full maps and subsequent ordinary strict confirmation; no execution performed by reviewer.

- `packages/battle-runtime/src/battle-reducer/damage-helpers.d.ts` BASE `e5311fbd74ffb2fefda7ad534bf24d087e211342a07a67edbb7e02246758af20`; HEAD `c5d276dad4cf3dec08aab1924b4a0a3952a15bad5acf0f93840b61259d963ea8`.
- `packages/battle-runtime/src/battle-reducer/glyph-durable-occurrence.d.ts` BASE `489cb9c33815d9c44406252845f5796f31684633e8665ed656c05dbf23ab01f1`; HEAD `1ab1a516b74a893639c773c61e8957482b8b376a71c57e2027b5a94114f78e4a`.
- Exact complete diff SHA256 `a9029ffbd42c3678a20b48cab6bdbfbce88f6e7c0b56e594d8ae442f56f267bd`.
