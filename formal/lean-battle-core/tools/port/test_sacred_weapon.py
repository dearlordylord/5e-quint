"""Sacred Weapon stays generatable when its shared pool scales with Paladin level.

Run with Python's unittest runner. ``--lean`` also checks the generated grants in
Lean after ``lake build Dnd.Content.Support``.
"""
import copy
import os
import subprocess
import sys
import tempfile
import unittest

import content
import core
import port


class SacredWeaponTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        core.load_mappers()
        cls.records = content.records()
        cls.ids = port.id_table(cls.records)

    def translate(self, cap=None):
        records = copy.deepcopy(self.records)
        if cap is not None:
            records["paladin_channel_divinity"]["mechanics"]["resource"]["cap"] = cap
        return port.translate(records["paladin_sacred_weapon"], self.ids,
                              core.load("ignore.json"), core.load("gaps.json"), records)

    def test_canonical_record_is_generated(self):
        record, module = self.translate()
        self.assertEqual(record.missing, {})
        self.assertEqual(port.status(record, module), "partial")
        generated = port.generated({record.id: (record, module, "partial")})
        self.assertIn(os.path.join(port.OUT, "PaladinSacredWeapon.lean"), generated)
        self.assertIn("def effect : EffectKind", module.text())

    def test_fixed_pool_is_still_supported(self):
        record, module = self.translate({"kind": "fixed", "uses": 4})
        self.assertEqual(record.missing, {})
        self.assertEqual(port.status(record, module), "partial")

    def test_other_threshold_axis_stays_blocked(self):
        cap = {"kind": "threshold_tiers", "axis": "character", "base": 2,
               "tiers": [{"atLevel": 11, "value": 3}]}
        record, module = self.translate(cap)
        self.assertEqual(port.status(record, module), "blocked")

    def check_lean(self):
        for cap, levels in ((None, [(3, 2), (10, 2), (11, 3), (20, 3)]),
                            ({"kind": "fixed", "uses": 4}, [(10, 4), (11, 4)])):
            record, module = self.translate(cap)
            self.assertEqual(record.missing, {})
            pool = self.ids["paladin_channel_divinity"][0]
            feature = self.ids["paladin_sacred_weapon"][0]
            witness = f"""
namespace Dnd.Content.SacredWeaponTest
def creature (level : Nat) : Creature where
  team := .party
  type := .humanoid
  level := level
  abilities := .all 10
  maxHp := 10
  hp := 10
  armorClass := 10
  weapon := {{ diceCount := 1, diceSides := 6, ability := .str, damageType := .slashing }}

def grant (c : Creature) : Creature :=
  match PaladinSacredWeapon.module.grants with
  | [(_, give)] => give c
  | _ => c

-- An existing pool is neither refilled nor duplicated, including at zero uses.
example : (grant {{ creature 11 with resources := [(⟨{pool}⟩, 1)] }}).resources = [(⟨{pool}⟩, 1)] := by decide +kernel
example : (grant {{ creature 11 with resources := [(⟨{pool}⟩, 0)] }}).resources = [(⟨{pool}⟩, 0)] := by decide +kernel
example : (grant (grant (creature 11))).resources = (grant (creature 11)).resources := by decide +kernel
example : ⟨{feature}⟩ ∈ (grant (creature 11)).features := by decide +kernel
example : PaladinSacredWeapon.action.cost.resource = some (⟨{pool}⟩, 1) := by decide +kernel
"""
            for level, uses in levels:
                witness += f"example : (grant (creature {level})).resources = [(⟨{pool}⟩, {uses})] := by decide +kernel\n"
            witness += "end Dnd.Content.SacredWeaponTest\n"
            with tempfile.NamedTemporaryFile(mode="w", suffix=".lean", encoding="utf8") as source:
                source.write(module.text() + witness)
                source.flush()
                subprocess.run(["lake", "env", "lean", source.name], cwd=content.ROOT, check=True)
            print(f"Lean checked Sacred Weapon grants: {levels}", flush=True)


if __name__ == "__main__":
    lean = "--lean" in sys.argv
    if lean:
        sys.argv.remove("--lean")
    result = unittest.main(exit=False)
    if not result.result.wasSuccessful():
        sys.exit(1)
    if lean:
        SacredWeaponTest().check_lean()
