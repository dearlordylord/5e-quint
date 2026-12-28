#!/usr/bin/env python3
"""Breaks the mappers one at a time and says whether an oracle case notices. Works on a copy of the tree.

  tools/port/mutate.py <empty folder> [--first] [name...]     writes tools/port/mutants.tsv (those that ran; it keeps the others)

Four nets: the scenarios of generated rules, for what the engine cannot run, the cases `port-*`, all cases with the generated
rules (ORACLE_CONTENT=1), and bulk.py. `--first` stops at the first net that notices.
"""
import os
import subprocess
import sys

from content import REPO, ROOT
from core import HERE


# name, what it breaks, file under tools/port/kinds, old text, new text
MUTANTS = [
    ("cantrip-dice", "a cantrip always rolls one die", "amount.py", 'return ".cantrip", sides', 'return "(.flat 1)", sides'),
    ("upcast-dropped", "a higher slot adds no dice", "amount.py", "if rule.reaction or not more:", "if True:"),
    ("die-size", "a die with two more sides", "amount.py", 'return dice, sides, flat, mod', 'return dice, sides + 2, flat, mod'),
    ("damage-type", "Fire becomes Cold", "damage_type.py", 'return f".{value}"', 'return ".cold" if value == "fire" else f".{value}"'),
    ("half-dropped", "a successful save takes no damage", "phase_save_gate.py", 'half = success.kind == "half_damage"', "half = False"),
    ("save-ability", "every save is a Dexterity save", "phase_save_gate.py", 'ability = node["ability"]', 'ability = node["ability"] and "dex"'),
    ("bonus-action", "a Bonus Action spell costs an action", "casting_action.py", 'rule.cost = {"bonusActions": 1}', 'rule.cost = {"actions": 1}'),
    ("condition-dropped", "the condition node is read and dropped", "effect_apply_condition.py",
     'place.effect("condition").put("conditions", *terms)', 'place.effect("condition").put("bars")'),
    ("repeat-at-start", "the repeated save comes at the start of the turn", "repeat_end_of_target_turn.py", 'return ".turnEnds"', 'return ".turnStarts"'),
    ("minute", "a minute is nine rounds", "duration_timed.py", '"minute": 10', '"minute": 9'),
    ("sign", "a penalty die becomes a bonus die", "numbers.py", "'plus' if sign == '+' else 'minus'", "'plus' if sign == '+' else 'plus'"),
    ("target-count", "a higher slot reaches no more targets", "selection.py",
     "return f\"({base} + {'' if per == 1 else f'{per} * '}(slot - {level}))\"", "return str(base)"),
    ("next-turn-end", "\"end of your next turn\" is the end of this one", "effect_apply_condition.py", '"end_of_caster_next_turn": ".endOfSource 1"', '"end_of_caster_next_turn": ".endOfTurn"'),
    ("printed-bonus", "the printed attack bonus is one more", "procedure_attack_roll.py",
     "record.number(node['attackBonus'])", "record.number(node['attackBonus']) + 1"),
    ("second-type-dropped", "the second damage type of a stat block is lost", "procedure_attack_roll.py", "if riders:", "if False:"),
    ("multiattack-count", "a Multiattack forgets how often", "procedure_multiattack.py", "for o in ordinals])] * n", "for o in ordinals])]"),
    ("size-limit", "a creature of any size is knocked Prone", "onHit_apply_condition.py",
     "monster, node['maxCreatureSize'])", "monster, node['maxCreatureSize'] and None)"),
    ("save-proficiency", "a stat block has no save proficiencies", "record_statBlock.py", "saves.append(f\".{s['ability']}\")", "pass"),
    ("healing-level", "Second Wind adds 1, not the level", "amount.py", '''base["dieSize"], ".level"''', '''base["dieSize"], "(.flat 1)"'''),
    ("armor-class", "+2 AC is +1", "effect_modify_ac.py", 'add("acBonus", n)', 'add("acBonus", n - 1)'),
    ("recharge", "Recharge 6 becomes Recharge 5", "limit_recharge.py", "{node['minimumRoll']}", "{node['minimumRoll'] - 1}"),
    ("speed-dropped", "a stat block has no Fly Speed", "speeds.py", "monster.speeds.append((node.kind, feet // 5))",
     "node.kind == 'fly' or monster.speeds.append((node.kind, feet // 5))"),
    ("later-damage", "the damage at the end of the next turn comes at the start", "../rule.py",
     'self.forced(".turnEnds", k, [f"{{ op := .damage [{packet}]', 'self.forced(".turnStarts", k, [f"{{ op := .damage [{packet}]'),
    ("rule-lost", "Vitriolic Sphere has no translation any more", "effect_damage.py",
     'node["timing"] == "end_of_next_turn" and place.guard', 'node["timing"] == "end_of_next_turn" and False'),
    ("fail-again", "a second failed save against Phantasmal Killer does nothing", "phase_save_gate.py",
     'return [f"{{ op := .damage [{packet}], guard := .notSaved }}"]', "return []"),
    ("sneak-occasion", "Sneak Attack without Advantage or an ally", "feature_on_hit_trigger.py",
     'for w in ([".advantage"], [".told .allyNear", ".noDisadvantage"])', "for w in ([],)"),
    ("spell-list-uses", "a stat block casts its daily spells at will", "procedure_spellcasting.py", 'use = f"some {uses}" if uses else "none"', 'use = "none"'),
    ("breath-dc", "the DC of a breath is one more", "procedure_save.py", "(.flat {node['dc']['dc']})", "(.flat {node['dc']['dc'] + 1})"),
    ("ignored-kind", "a change of the Speed is read and dropped", "effect_modify_speed.py",
     'shift(node, place)["plus"] = delta // 5', 'shift(node, place)["plus"] = 0'),
    # Wave 9
    ("indomitable-bonus", "Indomitable adds no level", "feature_answers.py", 'more = "[.level]"', 'more = "[]"'),
    ("luck-face", "the Luck of a Halfling is about a 2", "feature_answers.py", 'occasions="[[.face 1]]"', 'occasions="[[.face 2]]"'),
    ("answer-die", "a die of an answer has two more sides", "answers.py", "{expr['dieSize']})", "{expr['dieSize'] + 2})"),
    ("inspiration-die", "the die of a Bard does not grow", "answers.py", 'count, t["override"]["dieSize"]', "count, sides"),
    ("evasion-ability", "Evasion is about Strength saves", "feature_answers.py", "{t['ability']} := 1", "{t['ability'] and 'str'} := 1"),
    ("potent-dropped", "Potent Cantrip does nothing", "feature_answers.py", 'always(out, "potent := 1")', 'always(out, "potent := 0")'),
    ("endurance-dropped", "Relentless Endurance leaves no Hit Point", "feature_answers.py", 'alters="[.spare]"', 'alters="[]"'),
    ("blessing-least", "Dark One's Blessing gives no Temporary Hit Points for a low score", "feature_answers.py", "{amount['minimum']}", "0"),
    ("vex-anybody", "Vex is not used up", "feature_on_hit_trigger.py", '"endsOn": "[.attackedBySource]"', '"endsOn": "[]"'),
    ("vex-time", "Vex ends with this turn", "feature_on_hit_trigger.py", '("own", ".ownTurn", 2)', '("own", ".ownTurn", 1)'),
    ("cleave-modifier", "Cleave adds the ability modifier", "feature_on_hit_trigger.py", '"negative_only": ".weaponRest"', '"negative_only": ".weaponAbility"'),
    ("graze-nothing", "Graze does no damage", "feature_hunter.py", "bonus := .weaponModifier", "bonus := .flat 0"),
    ("slayer-always", "Colossus Slayer also against a creature without a wound", "feature_hunter.py", 'targetRequires="[.hurt]"', 'targetRequires="[]"'),
    ("cunning-dice", "Cunning Strike costs no die", "feature_hunter.py", "(2 * n + 1, n, 6)", "(2 * n + 1, n + 1, 6)"),
    ("cunning-repeat", "the poison of Cunning Strike ends with a failed save", "feature_hunter.py", "guard := .saved }", "guard := .notSaved }"),
    ("aura-least", "the Aura of Protection goes by Strength", "feature_emanation_aura.py", ".ability .{amount['ability']}", ".ability .str"),
    ("points-for-slot", "a slot gives one Sorcery Point whatever its level", "feature_exchange.py", "1 {term} {l} (some .level)", "1 {term} 1 (some .level)"),
    ("slot-price", "a slot costs one point less", "feature_exchange.py", 'f".exchange {term} {c[\'pointCost\']}', 'f".exchange {term} {c[\'pointCost\'] - 1}'),
    ("mends", "Disciple of Life adds the level of the slot only", "feature_exchange.py", "{bonus['flat']}", "0"),
    ("lay-on-hands", "Lay on Hands heals one more than it costs", "effect_heal_hp.py", "(.flat {x})", "(.flat ({x} + 1))"),
    ("true-strike-dice", "True Strike does not grow", "feature_attack_action.py", 't["override"]["dice"]', 'a["base"]["dice"]'),
    ("sacred-least", "Sacred Weapon has no least bonus", "feature_attack_action.py", "least := some {bonus['minimum']}", "least := some {bonus['minimum'] - 1}"),
    ("horde-mode", "Escape the Horde gives Advantage", "feature_attack_action.py", "Opportunity.steps, {{ dis := 1 }}", "Opportunity.steps, {{ adv := 1 }}"),
    ("multi-defense", "Multiattack Defense lasts into the next turn", "feature_attack_action.py", '"expiry": ".endOfTurn", "sourceModes"', '"expiry": ".endOfSource 1", "sourceModes"'),
    ("grappler-mode", "a Grappler has no Advantage", "feature_attack_action.py", "(.grappled, {{ adv := 1 }})", "(.grappled, {{ }})"),
    ("deflect-level", "Deflect Attacks leaves the level out", "feature_reaction_roll_or_damage_reduction.py", "[.ability .{reduction['ability']}, .level]", "[.ability .{reduction['ability']}]"),
    ("cutting-raise", "Cutting Words helps the attacker", "feature_reaction_roll_or_damage_reduction.py", ".adjust .lower", ".adjust .raise"),
    ("evocation-any", "Empowered Evocation for any school", "feature_spell_damage.py", "[.cast, .school .{which['school']}]", "[.cast{which['school'][:0]}]"),
    ("affinity-type", "Elemental Affinity for any type of damage", "feature_spell_damage.py", "deals := some .{which['damageType']}", "deals := none"),
    ("death-ward-stays", "Death Ward does not end", "effect_death_ward.py", ', { op := .endEffect (.kind §0§.id) .target }]"', ']"'),
    ("spell-dc", "Innate Sorcery raises the DC by one more", "effect_modify_save_dc.py", ".spell_dc = n", ".spell_dc = n + 1"),
    ("pack-far", "Pack Tactics is about a creature that is near", "trait_attack_roll_advantage_ally_near.py", "with allyNear :=", "with near :="),
    ("magic-resistance", "Magic Resistance against everything", "trait_saving_throw_advantage_against_spell_or_other_magical_effect.py", '"magicModes"', '"saveModes"'),
    ("cloud-end", "a cloud acts at the end of a turn inside", "operation_zone.py", '"atStart", ".turnStarts"', '"atStart", ".turnEnds"'),
    ("aura-dc", "the DC of a Stench is one more", "text_traits.py", "(.flat {m['dc']}) }}\", f\"{{ op := .applyEffect {bad}", "(.flat ({m['dc']} + 1)) }}\", f\"{{ op := .applyEffect {bad}"),
    ("regrows", "Regeneration of one more Hit Point", "text_traits.py", "(.flat {m['n']})", "(.flat ({m['n']} + 1))"),
    ("burst-dc", "the DC of a Death Burst is one more", "text_traits.py", '{m[\'ability\'].lower()[:3]} (.flat {m[\'dc\']}) }}"]})', '{m[\'ability\'].lower()[:3]} (.flat ({m[\'dc\']} + 1)) }}"]})'),
    ("fortitude-dc", "the DC of Undead Fortitude is one more", "text_traits.py", ".damagePlus {m['dc']}", ".damagePlus ({m['dc']} + 1)"),
    ("tiara-score", "an effect raises a score by two less", "effect_ability_score.py", "{a} := {value} }}", "{a} := {value} - 2 }}"),
    ("splash-half", "a miss with an Acid Arrow does all the damage", "phase_attack_roll.py", '" (half := true), guard := .miss }"', '" (half := false), guard := .miss }"'),
    ("light-price", "Nick is on no sheet", "feature_attack_action.py", 'learns(out, "AttackAction.nick")', 'learns(out, "AttackAction.twoWeapons")'),
    # wave 10
    ('grovel-stands', 'whoever grovels stays on its feet', 'effect_orders.py', 'if place.rule.mode == "grovel":', 'if place.rule.mode == "grovel" and False:'),
    ('command-moves', 'whoever has to halt can move', 'effect_orders.py', '".action", ".bonusAction", ".movement")', '".action", ".bonusAction")'),
    ('behavior-table', 'the table of Confusion starts each row one number later', 'effect_orders.py', 'f"({a}, {b}, Erratic', 'f"({a + 1}, {b}, Erratic'),
    ('flee-free', 'whoever flees keeps its Reaction', 'effect_orders.py', '{ reactions := 1 }', '{ reactions := 0 }'),
    ('absorbs-other', 'a golem absorbs Cold instead', 'text_traits.py', 'monster.while_("absorbs", f"[.{t}]")', 'monster.while_("absorbs", "[.cold]")'),
    ('berserk-five', 'a golem goes berserk on a 5', 'text_traits.py', '.rolled 6 6 }}"]', '.rolled 5 5 }}"]'),
    ('babble-row', 'the table of the Gibbering is one off', 'text_traits.py', '((1, 4, "still"), (5, 6, "wanders")', '((1, 5, "still"), (6, 6, "wanders")'),
    ('crit-range', 'an improved Critical Hit is one number rarer', 'effect_critical.py', "critFrom := {node['threshold']}", "critFrom := {node['threshold'] + 1}"),
    ('crit-guard', 'Adamantine Armor does nothing', 'effect_critical.py', '.once("noCrit", "1")', '.once("noCrit", "0")'),
    ('still-invisible', 'Faerie Fire leaves the Invisible unseen', 'effect_critical.py', 'place.effect("seen").put("conditionImmunities", ".invisible")', 'place.effect("seen").put("conditionImmunities")'),
    ('speed-ratio', 'a halved Speed is doubled', 'operation_zone.py', 'eff.speed["halved"]', 'eff.speed["doubled"]'),
    ('speed-feet', 'a change of the Speed is one step more', 'effect_modify_speed.py', '["plus"] = delta // 5', '["plus"] = delta // 5 + 1'),
    ('light-place', 'Sunlight Sensitivity counts everywhere else', 'text_traits.py', '"in sunlight": ("sunlight", "in-sunlight")', '"in sunlight": ("brightLight", "in-bright-light")'),
    ('fury-always', 'a bloodied rage does not wait for the blood', 'text_traits.py', '" }", ".bloodied")', '" }", ".hurt")'),
    # wave 11
    ('hit-escape-dc', 'the escape DC of a grapple on a hit is 5 more', 'onHit_grapple_target.py', '"escapeDc": node["escapeDc"]', '"escapeDc": node["escapeDc"] + 5'),
    ('hit-restrains', 'a bite that grapples does not restrain', 'onHit_grapple_target.py', '["grappled", *more]', '["grappled"]'),
    ('hit-charge', 'a charge needs no move', 'onHit_straight_movement_rider.py', ', .told (.inside ⟨{k}⟩)]]', ']]'),
    ('hit-save-types', 'the Undead make the save of a hit too', 'onHit_target_saving_throw.py', 'save["exceptTypes"] = node["unaffectedCreatureTypes"]', 'node["unaffectedCreatureTypes"]'),
    ('hit-second-save', 'a second failed save does nothing', 'onHit_target_saving_throw.py', '    if second:\n        save', '    if False:\n        save'),
    ('hit-save-dc', 'the DC of a save on a hit is one more', 'onHit_target_saving_throw.py', '"dc": {"kind": "fixed", "dc": node["dc"]}', '"dc": {"kind": "fixed", "dc": node["dc"] + 1}'),
    ('hit-slows-once', 'two hits that slow count as one', '../prose/shapes.py', ', "stacks": "true"}', '}'),
    ('hit-hurt', 'Advantage against the unhurt too', 'attack_advantage_when.py', '([.hurt], { adv := 1 })', '([], { adv := 1 })'),
    ('mastery-early', 'Sap and Topple fire at the hit', 'feature_on_hit_trigger.py', 'trigger.dealt or record.kind == "mastery"', 'trigger.dealt'),
]


def main(argv):
    copy, names, first = argv[0], [a for a in argv[1:] if a != "--first"], "--first" in argv
    subprocess.run(["rsync", "-a", "--delete", "--exclude", ".git", ROOT + "/", copy + "/"], check=True)
    env = dict(os.environ, DND_REPO=REPO)
    sh = lambda cmd, **extra: subprocess.run(cmd, cwd=copy, env={**env, **extra}, capture_output=True, text=True, shell=True)
    bulk0 = result(os.path.join(copy, "oracle/bulk.tsv"))
    rows = []
    for name, about, file, old, new in MUTANTS:
        if names and name not in names:
            continue
        path = os.path.join(copy, "tools/port/kinds", file)
        text = open(path, encoding="utf8").read()
        if text.count(old) != 1:
            print(f"{name}: the text to replace occurs {text.count(old)} times in {file}", flush=True)
            continue
        open(path, "w", encoding="utf8").write(text.replace(old, new))
        port = sh("python3 tools/port/port.py")
        build = sh("lake build oracle-lean")
        if port.returncode or build.returncode:
            caught = ["the build" if not port.returncode else "the translator"]
        else:
            caught = []
            nets = [
                ("scenarios", lambda: [l.split("/")[1] for l in sh("./scenarios/run.sh").stdout.splitlines() if l.startswith("FAIL ")]),
                ("port cases", lambda: new_diffs(sh("./oracle/run.sh port-").stdout)),
                ("content cases", lambda: [x for x in new_diffs(sh("./oracle/run.sh --all", ORACLE_CONTENT="1").stdout) if not x.startswith("port-")]),
                ("bulk", lambda: bulk_diffs(sh, copy, bulk0))]
            for net, run in nets:
                found = run()
                if found:
                    caught.append(f"{net}: {len(found)} ({', '.join(sorted(found)[:3])}{', …' if len(found) > 3 else ''})")
                if found and first:
                    break
        rows.append((name, about, "; ".join(caught) or "NOT CAUGHT"))
        print(*rows[-1], sep="\t", flush=True)
        open(path, "w", encoding="utf8").write(text)
    path = os.path.join(HERE, "mutants.tsv")
    with open(path, encoding="utf8") as f:
        table = {l.split("\t")[0]: l for l in f.read().splitlines()[1:]}
    table.update({r[0]: "\t".join(r) for r in rows})
    with open(path, "w", encoding="utf8") as f:
        f.write("mutant\twhat is broken\tcaught by\n" + "\n".join(table[m[0]] for m in MUTANTS if m[0] in table) + "\n")


def bulk_diffs(sh, copy, before):
    sh("python3 tools/port/bulk.py")
    after = result(os.path.join(copy, "oracle/bulk.tsv"))
    return [k for k in after if after[k] == "DIFF" and before.get(k) != "DIFF"]


def new_diffs(out):
    return [l.split()[1] for l in out.splitlines() if l.startswith("DIFF") and "on record]" not in l]


def result(path):
    with open(path, encoding="utf8") as f:
        return dict(l.split("\t")[:2] for l in f.read().splitlines()[1:])


if __name__ == "__main__":
    main(sys.argv[1:])
