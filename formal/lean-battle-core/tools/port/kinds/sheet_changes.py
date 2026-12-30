"""A place for effects that never end. It looks like `rule.Place`, so the mappers of effects write into it
without knowing."""
from core import Missing
from lean import lst, struct
from rule import Duration, Eff, Rule


class SheetPlace:
    passive = True
    guard = None

    def __init__(self, record, out, word=None, offset=0):
        self.record, self.out, self.word, self.offset = record, out, word or record.word, offset
        self.weapon = {}          # bonus of the weapon in hand: `toHit`, `flat`
        self.rule = Rule(record)
        self.eff = Eff(Duration(".never"))
        self.speeds = []          # (kind, steps)
        self.changes = {}         # field of the sheet -> term in `c`
        self.extra_attacks = 0
        self.scores = {}          # ability -> its new score, a term in `c`
        self.unarmored = None     # the Armor Class with Unarmored Defense
        self.only_unarmored = False
        self.learns = False       # does somebody else ask whether it has the feature?
        self.whilst = []          # it counts only while the creature is like this

    def effect(self, what):
        return self.eff

    def op(self, lean, late=False):
        raise Missing("sheet:something that happens", lean)

    def lasting(self, eff):
        raise Missing("sheet:something that ends")

    @property
    def packets(self):
        raise Missing("sheet:damage")

    def finish(self):
        record, out, eff = self.record, self.out, self.eff
        if record.missing:
            return
        if getattr(record, "untranslated", False) and not record.casts and not eff.lists and eff.contribution() is None:
            raise Missing("effect:grant_spell_access(spells without a translation)", "all it does is cast spells that are blocked")
        if record.casts:
            from kinds.feature_activation import item
            item(record, out)
        if self.rule.ability:
            raise Missing("sheet:spellcasting ability")
        if eff.ends_on:
            raise Missing("sheet:something that ends")
        from kinds import effect_ability_score
        effect_ability_score.finish(self)
        if record.missing:
            return
        lists = dict(eff.lists)
        riders, modifiers, checks = lists.pop("riders", None), lists.pop("modifiers", None), lists.pop("checks", None)
        saves = lists.pop("saves", None)
        if "conditions" in lists:
            raise Missing("sheet:condition", "a condition that never ends")
        changes = dict(self.changes)
        if self.speeds:
            new = lst([f"(.{k}, {n})" for k, n in self.speeds])
            changes["speeds"] = f"{new} ++ c.speeds"
        if self.weapon:
            # From now on its numbers are printed: they count the bonus in.
            changes["weapon"] = ("{ c.weapon with toHit := some (attackBonus c + " + str(self.weapon.get("toHit", 0))
                                 + "), flat := some (c.weapon.flat.getD (abilityMod (c.abilities.get c.weapon.ability)) + "
                                 + str(self.weapon.get("flat", 0)) + ") }")
        for field, items in lists.items():
            term = items[0] if items == ["DamageType.all"] else lst(items)
            changes[field] = f"{term} ++ c.{field}"
        if self.whilst and (self.extra_attacks or changes and not set(self.whilst) <= {".armored", ".unarmored", ".notHeavy", ".unshielded"}):
            raise Missing("sheet:a change of the sheet that stops for a while")
        contribution = eff.contribution()
        learns = bool(self.learns or contribution or riders or modifiers or checks or saves or self.extra_attacks)
        feature = f"⟨{record.base + self.offset}⟩"
        if learns:
            out.passives.append(struct({"feature": feature, "whilst": lst(self.whilst) if self.whilst else None, "contribution": contribution,
                                        "riders": lst(riders) if riders else None,
                                        "modifiers": lst(modifiers) if modifiers else None, "checks": lst(checks) if checks else None, "saves": lst(saves) if saves else None, "extraAttacks": self.extra_attacks or None}))
        if not learns and not changes:
            return
        term = "c"
        if changes:
            term = "{ c with " + ", ".join(f"{k} := {v}" for k, v in changes.items()) + " }"
            if self.whilst:
                term = f"if {' && '.join(f'c.like {w}' for w in self.whilst)} then {term} else c"
        if learns:
            term = (f"({term} : Creature).learn {feature}" if changes else f"c.learn {feature}")
        choice = self.rule.choice
        if choice is None:
            if not self.only_unarmored:
                out.grants.append((f"srd-{self.word}", f"fun c => {term}"))
            if self.unarmored:
                out.grants.append((f"srd-{self.word}/unarmored-defense", f"fun c => {{ ({term}) with armorClass := {self.unarmored} }}"))
        else:
            for word, value in choice[1]:
                out.grants.append((f"srd-{self.word}/{word}", f"fun c => let x : {choice[0]} := {value}; {term}"))
