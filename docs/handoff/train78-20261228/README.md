# Resilient Sphere integration evidence (train78)

This packet records the bounded integration of Resilient Sphere with the current battle runtime. It separates the source change, observed checks, table plays, generated artifacts and declaration measurement. The capability remains **profile-subset-supported**. Strict ordinary API confirmation passed on the adopted head; exact final-head CI is still pending.

The accepted author source is `4e8cac645793da543b471780cd2cf0db7d758aab` from PR1734, including the resisted-recast correction. The integration preserves current Find Steed, Gaseous Form, fall damage, Silence, Daylight, Phantasmal Force and the shared reaction/resource owners. It also carries the reviewed two-file Subtle Spell correction: summoning opts into admitted Metamagic applications and forwards them to the existing reaction/payment owner. It adds neither another Sorcery Point debit nor Quickened action-cost rewriting.

## What the spell does in this subset

The authored Surface record supplies level4, range30feet, Large-or-smaller target, Dexterity save and Concentration up to1minute. A willing target, including the caster, needs no save; an unwilling target is enclosed only on failure. Core owns the shared barrier procedure and its interactions. The barrier separates its occupant from other creatures' attacks, spells, effects, auras, grapples, shared damage and Reactions. The occupant can spend an action to roll the sphere up to half its Speed. The procedure retains the current damage, fall and resource lifecycle rather than installing a second owner for them.

The spell ends with its Concentration, by Dispel Magic, when the occupant teleports out, or when another barrier replaces it. The corrected recast ends the prior barrier even when the new target succeeds on its save. An occupant does not gain ordinary movement merely because it is in mist form; the current mist-action guard explicitly permits the existing magical roll-barrier action.

This does not implement general spatial geometry. The table answers only the current offered questions about range, cover, routes and positions. Source data describing an object or a future spell is not a claim that every such mechanic is executable.

## Owning checks:786 cases in21 files

On source `47bb5e5b69285794a0d03eaa7e77ac25d2cb2173`, the retained owning results consist of:

| Group                             | Files | Passed cases |
| --------------------------------- | ----: | -----------: |
| Battle runtime                    |    13 |          381 |
| Character runtime consumer        |     1 |            8 |
| Surface reader/admission consumer |     1 |          196 |
| Sphere public-play contract       |     1 |           15 |
| MCP neighboring consumers         |     5 |          186 |
| Total owning checks               |    21 |          786 |

No owning case is skipped. These totals combine completed stages from the original attempt and its bounded continuation; they are not a claim that one new monolithic job ran786 cases. The first15 files/585 cases had already passed. A CPU-profile smoke setup assertion then stopped before running the Sphere product cases because Vitest adds effective coverage exclusions. The original failure is retained. The final continuation completed the remaining6 files/201 cases, explicit profile export and complexity check. It did not relabel the stopped attempt as success or rerun those585 cases for a new report.

The final continuation and preserved stages have exact source/body, Git/index, module and shared-input guards. Complexity passed against the existing exact baseline. Profile export proves that the requested profile was actually stopped and written; no performance improvement is inferred from that export.

The Sphere file contains seven actual games on each tool surface plus one recorder check:14 games +1 recorder assertion =15 cases. The games keep an Ogre out of the fight while another creature attacks and the caster uses Shield; enclose the caster or another willing creature without a save; teleport out; accept a successful save with no barrier; dispel the sphere from outside; and reject wrong answers/cancel the relevant selection. They use the existing public table helpers and continue through battle completion. The raw result files identify which assertions passed;15 is not a count of15 different mechanics or15 games per surface.

## Independent model checks

Ten named Quint examples passed. They cover willing/failed-save enclosure, size, separation in both directions, two enclosed creatures, areas, movement/rolling, teleporting out, one barrier per caster/creature, resisted recast and the Dispel boundary.

The focused runtime-versus-model check passed one test with **4 sampled traces**, Rust backend, at most14steps and200samples, seed `0xdf634d08ea2c`. The independent model supplies expected state; the runtime is replayed against it. This is sampled agreement, not exhaustive exploration and not a replacement for public play. The four traces are not four additional public games.

## Causal contrast and retained failed experiment

The credited contrast omits only the enclosing-effect application callback, leaving admission, save and resource code intact. On both unchanged public-surface cases, casting succeeds and the subsequent no-Move assertion fails because the barrier is absent. Restoring the source gives2passes. Thirteen other cases are explicitly filtered for this contrast and are not counted as exercised by it. Guards confirm source and dependencies restored exactly.

An earlier attempted inversion of the family-admission predicate is **invalid causal evidence**: it admitted unrelated nonactivation mechanics and failed during setup with undefined.find. Both its mutant failure and restored results remain retained, but the failure is not credited as proof of Sphere behavior. The valid effect-omission contrast supersedes it without erasing that history.

## Reports and two-pass generation

Four actual preparatory report producers completed successfully. Independent CODE and RULE reviews accepted24 changed report/manifest candidates only after matching34 physical Markdown bodies to their exact pins. Registered obligations rise295→296 and covered obligations278→279; catalog Units598→599 and profiles372→373. These count linked source/evidence records, not freshly executed proofs. Sphere stays subset-supported and the aggregate evidence gates remain blocked where other obligations are open. Existing profile/obligation identities and metric definitions are preserved.

The first canonical `pnpm regenerate` completed all14 generators in309.643seconds. Its five reviewed output changes are the three opaque Oracle schemas, lifecycle-owner manifest and authored-identity collision certificate. The schemas add only the typed roll-barrier subject and ongoing-barrier effect. The lifecycle manifest adds the corresponding owners/fixture; its provenance hashes match the input bodies. The certificate retains all old identity/count entries, adds two real lexical sites, and does not add exemptions.

After deliberate artifact adoption, the second canonical run on `3e20d9f5c30473a6c6c4fdce30d2ee4a300d55cb` completed all14 generators in285.174seconds with an empty generated diff. Both runs retain34 matching report bodies and exact module/Git/index guards. Generation stability verifies reproducible derived bytes; it does not approve an API baseline or prove spell behavior by itself.

## Opaque consumers are a separate result

The complete Opaque consumer selection passed **111cases in14files**, with no failures or pending cases, in231.603seconds on the same generated source. This is separate from the786 owning cases/21files. It checks downstream Oracle consumers and schemas; it is not111 additional Sphere games and is not merged into the owning total.

## Declaration measurement and strict confirmation

Ordinary native7.0.2 emission on a cache miss produced489 declarations. Compared with the retained488-file strict BASE,467 bodies are identical,21 change, one enclosing-barrier profile declaration is added, and none is removed; total bytes rise15430 to11208840. Independent reviewers compared every physical body/manifest and the22 changed/added contracts with source. The four measured current values were approved for manual adoption; the historical comparisonBaseline remains unchanged.

The measurement's child exit1 is retained because the old reviewed ledger did not match. Successful collection was not a strict API pass. The ledger was adopted in normal head `b3ac72996250ed0e8be09d974209caf843465727`. Strict ordinary confirmation then passed: native7.0.2, cache miss, child exit0 in91.387722seconds; all489 physical declarations match, the complete diff is empty and full guards remain exact. Exact final-head CI is still **pending**.

## Explicit limitations

Object containment and deciding what lies inside/outside remain table-owned. Other creatures carrying the weightless sphere remain table-adjudicated. Disintegrate is not installed as an executable owner, and Antimagic suppression of the barrier is not implemented by the tracked-occurrence suppression subset. An enclosed caster's lasting area that would remain inside is not offered. These limitations remain visible in the generated support claims. No old-save compatibility code, invented geometry, default asked-fact answer or blanket baseline waiver is introduced.

The manifest binds62 selected artifacts by original and published SHA256. Copies marked redacted replace machine paths with stable hashed placeholders; their published hashes intentionally differ. Dependency caches, full workspace captures, giant maps and duplicate archives are excluded. This packet preparation publishes nothing and changes no product file.
