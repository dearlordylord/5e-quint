# Semantic menu public driver — prepared, NOT EXECUTED

`play.mts` is notes-only. Production remains frozen at `7a1ac61d67c3a8de6220875f7055055119883b2d`. Parent PR1623 stays frozen and Draft with its historical global-menu failure. This preparation does not supersede that result.

The driver reads the actual `listTools` schemas before each kind of public call, supplies `playSessionId` only where admitted, and decodes fills with the frozen candidate's `BattleFillSchema`. ChatGPT choices use actual visible label/summary and the returned ready call. Canonical subjects are used only from the current public frontier. No source or procedure identifier is constructed.

Five fresh public character sessions/battles per surface cover equip Dagger off-hand before Quarterstaff attack, stow Quarterstaff before attack, drop Quarterstaff before attack, Dancing Lights separate lights, and Dancing Lights combined form. Attack rolls deliberately miss. This checks the weapon-change admission and consequence, not damage.

Every returned canonical or presented act frontier is logged and checked for equal label+summary pairs. A duplicate makes the final verdict sticky FAIL, including unrelated acts in the same turn. This is whole-frontier checking in these scenes, not universal uniqueness for every character/menu.

Weapon consequences are observed on the next caster turn, using the exact selected object ID. An equipped object must now be offered for stow/drop, without being offered for the same equip again. An unequipped object must no longer be stowable/droppable and must be offered to equip again. Ground pickup commands distinguish dropping from stowing. Both can be equipped again: equipping includes drawing or picking up. No name search or fabricated `objectCustody` public field is used. The frozen snapshot has no direct custody projection.

Light consequences use `checkpoint.combatants[].activeEffectOccurrences` and derived `checkpoint.lightEmitters`. A Character's light can derive from its active effect while `storedLightEmitters` is empty. The driver checks the selected form/count, dim radius, concentrating owner, public reread identity, offered Bonus Action reposition using actual `activeLightIds`, preserved effect/procedure/light identities, requested new positions, and offered end Concentration followed by no lights. Reread is within the existing connection. No process restart/persistent-host claim is made.

The table declares the Ogre 5 feet away in bright light with an open sight line and no cover, only when the corresponding attack question asks. Separate lights begin 10 feet from the caster and one another; combined form begins 10 feet away. Reposition is a declared 10-foot move to a position 20 feet from the caster. These answers are checked against the actual question's limits; no grid geometry is inferred. Position names are table declarations to an issued placement question. Unknown question shapes stop and save the complete actual boundary response.

Each completed scene ends its turn and battle, then asserts `read_play_session.projection.battleState.tag === 'none'`. On a failure, cleanup tries `end_battle` and verifies the same closed projection. A cleanup attempt alone is not a success claim.

## Execution route, not yet granted

Root must assign a supported owning route and freeze `source-binding.json` containing `head`, `driverSha256`, and a `paths` SHA256 map covering lockfile, source, generated/compiled runtime artifacts actually resolved on that host. Use an empty output directory. No existing remote lease is assumed after22:01 UTC.

From the frozen checkout under the agreed owning wrapper, with Node24.22.3 and project pnpm10.29.3:

```sh
SOURCE_ROOT=/absolute/frozen/checkout SOURCE_BINDING=/absolute/source-binding.json OUTPUT_DIR=/absolute/fresh/output node --import /absolute/frozen/checkout/node_modules/tsx/dist/loader.mjs /absolute/notes/play.mts regular
SOURCE_ROOT=/absolute/frozen/checkout SOURCE_BINDING=/absolute/source-binding.json OUTPUT_DIR=/absolute/fresh/output node --import /absolute/frozen/checkout/node_modules/tsx/dist/loader.mjs /absolute/notes/play.mts chatgpt
```

Run sequentially and capture each child exit separately. Workspace dependencies must already be installed from the pinned lockfile; `effect`, `tsx`, and the MCP SDK resolve through the candidate's package installation. `@dnd/*` exports and their compiled/generated artifacts must match that checkout. No dependency installation, compiler, server, driver or queue was started by this preparation.

The prior run2 notes driver took46.865s regular and48.230s ChatGPT, measured from first to last JSONL timestamp. Each covered one fresh character/battle, not these five scenes. Multiplying that setup scale gives roughly four minutes per surface, before new consequence calls or queue time. This is a planning estimate, not measured current-driver duration. A single bounded15-minute execution budget for both surfaces is a proposed ceiling for root's route, not a completion guarantee.

## Remaining qualification

No current execution result exists. Actual creation/frontier variants, next-turn custody offers, Light movement and ChatGPT ready calls must still be observed at this head. Unknown variants remain fail-closed adaptive work, not product failures by themselves.

The frozen7a1 source changes presentation only. Its27-entry nontext comparison retains subjects, holes and options and adds no questions. CONTRIBUTING requires wrong-answer recovery for each NEW question; it does not impose a new exhaustive replay of existing questions here. The earlier notes overstated that gate. Actual offered cancellation when pending, end battle and read-none cleanup remain required. Any unexpected actual question is retained as an adaptive boundary, not an automatic new product gate.

Source tests/types/complexity/source-off and the27-entry nontext comparison remain the prior qualified evidence; none were rerun here. Two final independent reviews and source/combined CI binding remain root-owned. Driver authorship and even future exit0 do not by themselves assert READY.

## Local resumed attempts

The authored driver has now had two bounded local attempts, each under the frozen7a1 source with Node24.22.3/pnpm10.29.3. `local-resume/attempt-receipt.json` and `local-resume2/attempt-receipt.json` preserve the raw input/installed-artifact maps, separate child exits, JSONL hashes, execution snapshots, and limits. Both wrappers returned1 and both surface children returned1. Source and55762 installed-file maps remained unchanged. No production edits occurred.

Attempt1 (`ba7fdc...`) reached each initial99-entry caster menu without a duplicate, then failed in the notes driver before submitting an attack fill because `cover: 'none'` is not a RuledCover value. No cover must be omitted. Regular cleanup reached battle none; ChatGPT cleanup initially failed because it skipped the actual offered cancellation. This is a harness error, not product RED or completed play.

Attempt2 (`175820...`) corrected no-cover omission and cancellation. Both surfaces completed equip, actual next-turn custody-admission assertions, and successful end battle/read none. They then stopped at a notes selector error in the stow scene: the actual offered attacks after stowing Quarterstaff use Unarmed Strike or thrown Dagger. The current authored selector (`c4781f17c4e9dd1201248d9e41350ccfa6707656e04da51de32c9d04f73537a1`) now selects the actual Unarmed Strike choice for stow/drop. That version has NOT executed.

Attempt2 also found a real sticky whole-frontier failure on the opponent Ogre turn. Greatclub, melee Javelin and ranged Javelin each have a rolled/static damage pair with the same label and summary. Exact actual subjects differ only in damage selection notation. See `local-resume2/regular-actual-duplicate-groups.json` and `chatgpt-actual-duplicate-groups.json`. Repeated observations and canonical/presented copies are not additional distinct defects. No BASE runtime or exemption is claimed. B's separate attack-presentation scope must be coordinated by root; this notes worker makes no production repair.

Both attempt2 failure cleanups reached battle none. Stow/drop and light consequences remain unfinished. The earlier all-existing-question wrong-answer gate was incorrect and is withdrawn; this source introduces no new questions. No third job was queued by this worker after the second settled; the current prepared driver awaits root's continuation route.

## Final authorized local attempt

`local-resume3/attempt-receipt.json` binds the actual c478 driver, frozen7a1 source, all11230 tracked files and55762 installed dependency/artifact files before/after. Owning job24241 acquired22:11:21Z after72ms and settled exit1; both child exits are1. Source and dependency maps stayed byte-equal. No compiler, Vitest, build, remote host or persisted user DB was used. No jobs remain active.

All five scenes completed on BOTH surfaces. This means ten fresh character/battle scenes reached the selected offered act, asserted the weapon custody-admission or Light create/reread/move/end-Concentration consequences, and finished end battle/read-none. No failure cleanup was needed on this attempt. First-to-last JSONL times were13.626s regular and11.677s ChatGPT; these exclude wrapper acquisition and before/after map hashing and are not general performance claims.

The ONLY failing assertion on each surface is `all-discovered-menus-unique`. The three opponent Ogre rolled/static pairs remain real and separate from the current source scope, with PR1628 a composition dependency. There is also a fourth label/summary duplicate group on the caster's next turn after stow/drop: `Attack` / `Take the Attack action by throwing Dagger. Equip Dagger in the main hand before the attack.` The two actual subjects have the same actor, attack, dex/piercing/thrown selection and exact object/slot weapon change, but different procedure references (ordinals2/3). See `local-resume3/remaining-character-dagger-pair.json` for exact both-surface canonical subjects, holes, and raw JSONL hashes. This pair is not explained by stat-block damage notation and needs its own bounded #1218 diagnosis by root. No BASE behavior is claimed.

Capability readiness remains FALSE for these real duplicate menus. Positive scene completion is not a waiver. No extra all-existing-question wrong-answer gate applies: no new question is introduced by this presentation-only source. No production repair, new lane, source-off rerun, CI or independent review was performed by this public-driver task. Root must resolve/compose the remaining menu defects and bind normal final reviews/CI before readiness.

The subsequent read-only Dagger diagnosis is saved in `local-resume3/read-only-dagger-diagnosis.md`, with actual finalized-build/attack-ref extraction and hashed source chain. It finds a meaningful physical-copy difference: first throw uses the Dagger just equipped; second draws/throws another carried copy while retaining the equipped one. These alternative future custody outcomes are source-derived, not two additional runtime plays. Preserve both acts; root can add meaningful role text through the existing typed selected-attack lookup in private presentation composition. The report identifies the general no-weapon-change case and exact B9ad functions to avoid. No production edits, queues, new plays, builds or independent review were added during that diagnosis.
