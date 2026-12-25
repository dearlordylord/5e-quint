#!/usr/bin/env python3
"""Emit N synthetic features under Dnd/Synthetic/ and register them.

Each feature is a copy of the DATA of a real feature, with fresh ids and names.
The kinds rotate: passive (ExtraAttack), attack roll (GuidingBolt), shared save
(Fireball), reaction (Shield), concentration (HoldPerson).

usage: tools/gen_synthetic.py N
       tools/gen_synthetic.py --clean

A feature registers as a real one does: one import and one line in `modules`. Its
`Module.wf` proves itself. The variants measured in SCALE.md are gone, the split with
the bitmask is what the registry does (`Dnd/Compose.lean`).
"""
import argparse, pathlib, shutil, subprocess

ROOT = pathlib.Path(__file__).resolve().parent.parent
SYN = ROOT / "Dnd" / "Synthetic"
REGISTRY = ROOT / "Dnd" / "Registry.lean"

PASSIVE = """def feature : Feature := ⟨{a}⟩

def passive : Passive := {{ feature := feature, extraAttacks := 1 }}

def module : Module where
  rules := {{ passives := [passive] }}
  grants := [("syn-{n}", Creature.learn feature none)]
"""

ATTACK = """def feature : Feature := ⟨{a}⟩

def effect : EffectKind where
  id := ⟨{a}⟩
  contribution := {{ defenseModes := {{ adv := 1 }} }}
  expiry := .endOfSource 2
  endsOn := [.attacked]

def action : ActionSpec where
  id := ⟨{a}⟩
  magic := .spell 1
  requires := [.hasFeature feature]
  cost := {{ budget := {{ actions := 1 }}, resource := some (.spellSlot1, 1) }}
  targeting := .creatures 1
  body :=
    [{{ op := .attackRoll (.spell .wis) }},
     {{ op := .applyEffect effect .target, guard := .hit }},
     {{ op := .damage [{{ dice := .dice (.flat 4) 6, type := .fixed .radiant }}], guard := .hit }}]

def module : Module where
  rules := {{ actions := [action], effects := [effect] }}
  verbs := [("syn-{n}", .action action.id)]
  grants := [("syn-{n}", Creature.learn feature (some (.spellSlot1, 2)))]
"""

SAVE = """def feature : Feature := ⟨{a}⟩

def action : ActionSpec where
  id := ⟨{a}⟩
  magic := .spell 3
  requires := [.hasFeature feature]
  cost := {{ budget := {{ actions := 1 }}, resource := some (.spellSlot3, 1) }}
  targeting := .creatures 20 (dying := true)
  shared := [{{ dice := .dice (.flat 8) 6, type := .fixed .fire }}]
  body := [{{ op := .saveDamage .dex (.spell .int) }}]

def module : Module where
  rules := {{ actions := [action] }}
  verbs := [("syn-{n}", .action action.id)]
  grants := [("syn-{n}", Creature.learn feature (some (.spellSlot3, 1)))]
"""

REACTION = """def feature : Feature := ⟨{a}⟩

def effect : EffectKind where
  id := ⟨{a}⟩
  contribution := {{ acBonus := 5 }}
  expiry := .startOfSource 1

def reaction : ReactionSpec where
  id := ⟨{a}⟩
  magic := .spell 1
  trigger := .attackHit
  role := .target
  requires := [.hasFeature feature]
  aim := .self
  cost := {{ budget := {{ reactions := 1 }}, resource := some (.spellSlot1, 1) }}
  body := [{{ op := .applyEffect effect .target }}]

def module : Module where
  rules := {{ reactions := [reaction], effects := [effect] }}
  verbs := [("syn-{n}", .reaction reaction.id)]
  grants := [("syn-{n}", Creature.learn feature (some (.spellSlot1, 2)))]
"""

CONCENTRATION = """def feature : Feature := ⟨{a}⟩

def effect : EffectKind where
  id := ⟨{a}⟩
  conditions := [.paralyzed]
  expiry := .startOfSource 10
  concentration := true

def action : ActionSpec where
  id := ⟨{a}⟩
  magic := .spell 2
  requires := [.hasFeature feature]
  cost := {{ budget := {{ actions := 1 }}, resource := some (.spellSlot2, 1) }}
  targeting := .creatures 1
  concentration := true
  body :=
    [{{ op := .saveRoll .wis (.spell .wis) }}, {{ op := .applyEffect effect .target, guard := .notSaved }}]

def repeatSave : ReactionSpec where
  id := ⟨{a}⟩
  magic := .mundane
  trigger := .turnEnds
  role := .target
  requires := [.hasEffect effect.id]
  aim := .self
  onBehalf := some effect.id
  forced := true
  body :=
    [{{ op := .saveRoll .wis (.spell .wis) }}, {{ op := .endEffect (.kind effect.id) .target, guard := .saved }}]

def module : Module where
  rules := {{ actions := [action], reactions := [repeatSave], effects := [effect] }}
  verbs := [("syn-{n}", .action action.id)]
  grants := [("syn-{n}", Creature.learn feature (some (.spellSlot2, 1)))]
"""

KINDS = [PASSIVE, ATTACK, SAVE, REACTION, CONCENTRATION]


def name(i):
    return f"F{i:04d}"


def clean():
    shutil.rmtree(SYN, ignore_errors=True)
    subprocess.run(["git", "checkout", "-q", "HEAD", "--", "Dnd/Registry.lean"], cwd=ROOT, check=True)


def generate(n):
    clean()
    SYN.mkdir()
    for i in range(n):
        body = KINDS[i % len(KINDS)].format(a=100000 + i, n=i)
        (SYN / f"{name(i)}.lean").write_text(
            f"import Dnd.Module\nnamespace Dnd.Synthetic.{name(i)}\n\n{body}\nend Dnd.Synthetic.{name(i)}\n")
    reg = REGISTRY.read_text()
    imports = "".join(f"import Dnd.Synthetic.{name(i)}\n" for i in range(n))
    lines = "".join(f"  , Synthetic.{name(i)}.module\n" for i in range(n))
    reg = reg.replace("\n/-!", imports + "\n/-!", 1)
    reg = reg.replace("  , Regression.module\n", "  , Regression.module\n" + lines, 1)
    REGISTRY.write_text(reg)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("n", type=int, nargs="?")
    p.add_argument("--clean", action="store_true")
    a = p.parse_args()
    if a.clean:
        clean()
    elif a.n is None:
        p.error("give N or --clean")
    else:
        generate(a.n)
