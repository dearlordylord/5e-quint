"""SRD "Wholeness of Body": "you regain a number of Hit Points equal to a roll of your Martial Arts die plus your Wisdom modifier (minimum of 1
Hit Point regained)". The die is on the Monk table: d6, d8 from level 5, d10 from 11, d12 from 17."""
from core import Missing, maps
from kinds.uses_use_count import number


@maps("feature", "martial_arts_self_healing")
def wholeness(node, out):
    record, base = out.record, out.record.base
    amount, cost = node["healing"]["amount"], node["activationCost"]
    if (cost.kind, amount.kind, amount["ability"], node["healing"]["target"], node["healing"].kind) != \
            ("bonus_action", "martial_arts_die_plus_ability_modifier", "wis", "self", "heal_hp"):
        raise Missing("martial_arts_self_healing:shape")
    if node["resource"].kind != "use_count":
        raise Missing(f"uses:{node['resource'].kind}")
    out.actions.append(f"{{ id := ⟨{base}⟩, magic := .mundane, requires := [.hasFeature ⟨{base}⟩], cost := {{ budget := {{ bonusActions := 1 }}, resource := some (⟨{base}⟩, 1) }}, "
                       f"targeting := .self, body := [{{ op := .heal (.byLevel [(1, 1, 6), (5, 1, 8), (11, 1, 10), (17, 1, 12)]) (.ability .wis) (least := {amount['minimum']}) }}] }}")
    out.verbs.append((f"srd-{record.word}", "action", base))
    out.grants.append((f"srd-{record.word}", f"fun c => c.learn ⟨{base}⟩ (some (⟨{base}⟩, {number(node['resource']['cap'])}))"))
