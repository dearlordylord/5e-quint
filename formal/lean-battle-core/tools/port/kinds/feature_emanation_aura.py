"""What being near a creature does all the time. The caller says who is inside."""
from core import Missing, maps


@maps("feature", "emanation_aura")
def emanation_aura(node, out):
    record, base = node.record, node.record.base
    node["radiusFeet"]
    node.want("members", "self_and_allies"), node.want("inactiveWhileOriginHas", "incapacitated")
    node.want("overlap", "one_aura_of_this_feature")  # the best one of each kind counts, see `bestOfEach`
    fields = []
    for grant in node["memberGrants"]:
        amount = grant["amount"]
        if grant.kind != "saving_throw_bonus" or amount.kind != "origin_ability_modifier":
            raise Missing(f"aura:{grant.kind}")
        fields.append(f"saveBonus := .ability .{amount['ability']}, least := {amount['minimum']}")
    out.passives.append(f"{{ feature := ⟨{base}⟩, auras := [{{ zone := ⟨{base}⟩, {', '.join(fields)} }}] }}")
    out.words.append((f"in-srd-{record.word}", f".inside ⟨{base}⟩"))
    out.grants.append((f"srd-{record.word}", f"fun c => c.learn ⟨{base}⟩"))
