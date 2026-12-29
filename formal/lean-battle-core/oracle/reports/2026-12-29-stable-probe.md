# Stable Heroism start: measured formal blocker

One complete-profile combat history actually reached the remaining Stable-turn gap. The TypeScript SDK granted Heroism's 3 Temporary HP at the Stable target's next turn; the immutable A2 native left Temporary HP at 0. Both engines agreed on the complete opening and preceding 17 inputs. Input 18, the hostile creature's `end`, produced only this compared difference: `TS [fighter.tempHp: 0 -> 3] Lean []`.

This is a measured remaining **formal scheduler blocker**, not a repaired Stable capability or a production defect. The same history ran twice, once through the ordinary engine and once through a transparent transaction recorder. Both results matched. These are two executions of one history, zero finished battles, zero setup/infrastructure failures, zero suppression retirements and zero MCP/MBT coverage claims.

## Lawful admitted history

The exact roster and all 18 inputs are in the companion JSON and `/tmp/lean1229/stable-probe/minimal-replay.json`. The caster is the already admitted complete Bard 1 profile: CHA16, CON14, maxHP10, Dexterity/Charisma saves, Bardic Inspiration3, all four prepared spells Heroism/Cure Wounds/Healing Word/Thunderwave, Dancing Lights/Vicious Mockery, and two level-1 slots. A hostile Fighter5, Fighter1 target at HP3/maxHP12 and living allied Fighter1 remain present. Complete observed opening profiles agree; no class feature was omitted to admit the spell.

The Bard initially ends without Heroism. The actual hostile attack requests a normal attack roll 15 and an actual d8 damage roll 1 (+3), downing the target to HP0. Three successive **actually offered** Death Saves are answered15. SDK lifecycle snapshots show one success, two successes, then `stable`; no further injury occurs. All living turns are ended through actual commands.

On round4 the Bard actually casts Heroism on that Stable same-party target. The SDK requests a real `targetChoice`, offers `fighter`, and asks for range5ft/cover/known willingness. The unchanged adapter submits that exact target and procedure identity, cover `none`, and `spellTargetKnownWilling`. The scenario explicitly assumes a willing ally; unconsciousness is not treated as consent. No measured geometry or separate distance fact is claimed. The recorder delegates unchanged inputs/results and retains the exact requested hole and submitted fill, not reconstructed questions.

The real cast consumes one slot (2→1), starts the Bard's Concentration and binds `turnStartTemporaryHitPoints`, source `bard`, amount3. Target Temporary HP remains0 until the intended next start. After Bard end and hostile end, the SDK target has HP0, Temporary HP3, lifecycle `stable`, and Incapacitated/Prone/Unconscious. It asks no fourth Death Save or ordinary target command. The unchanged adapter's recorded automatic `fighter` end completes that quiet slot and reaches Friend's command. The native also reaches Friend but retains target Temporary HP0. Its exact internal Death Save counters are not public; the three accepted Death15 continuations and agreeing prefix are observed directly.

## Rule and owning boundary

SRD `.references/srd-5.2.1/playing-the-game.md:879`: “During a round, each participant in a battle takes a turn.” Third-success stabilization is at `:1235`. At `:1247`: “A Stable creature doesn't make Death Saving Throws even though it has 0 Hit Points, but it still has the Unconscious condition.” Heroism's start-of-turn Temporary HP rule is at `spells.md:3160`. Temporary HP does not restore consciousness at HP0 (`playing-the-game.md:1269`). This history introduces no damage after stabilization; damage would remove Stable even if Temporary HP absorbed it (A72, `docs/assumptions/turns-conditions-and-life.md:147–151`).

At the executed model source, `Dnd/Core.lean:1156` defines `Creature.acts` to exclude Stable dying creatures; shared `Turn.lean:44–50` selects turns through that predicate. The next design wave must separate taking a turn from readiness for a voluntary command and from Death Save eligibility, with bounded traversal of quiet Stable starts/ends. No scheduler implementation, proof change, fault mutation or rebuild was attempted here. No broad F85 predicate or saved expectation was changed.

## Exact execution and retained evidence

Production revision `45e71b9e65b80655e34725479f20d581596dd6d5`, engine SHA-256 `37ae1468615ad2d584d2074dd4e5f5b5ce7eedfb0339804f33c184fe4a168be3`; model source `f39ac1ba5225213c5f757ea10939be6ef5ff9821`, native SHA-256 `cfc406afc4e60ac249a70579d0fb5a3e1a9d126ef330bf3630ca24d52d64e061`. No bytes of those inputs changed. The first run froze826 inputs; the recording repeat additionally froze its recorder and imported setup helper,828 inputs. Both before/after sets matched exactly. All raw artifact hashes and the full recorded input map are in the companion JSON.

```bash
cd /tmp/lean1229/dying-end-tests-worktree
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-broad-workspace-lock.sh \
  bash /tmp/lean1229/stable-probe/run.sh > /tmp/lean1229/stable-probe/run.log 2>&1
with_resource_lock_owner scripts/with-broad-workspace-lock.sh \
  bash /tmp/lean1229/stable-probe/run-2.sh > /tmp/lean1229/stable-probe/run-2.log 2>&1
```

Raw ordinary evidence is `/tmp/lean1229/stable-probe/receipt.json`; recorded repeat is `run-2/receipt.json` under that same directory. Scripts, recorder and exact minimal replay are retained there. Only these two reports are permanent additions. No malformed-input controls, absent-Heroism/ended-Concentration Stable siblings or terminal campaign were run; none is implied by this bounded counterexample.
