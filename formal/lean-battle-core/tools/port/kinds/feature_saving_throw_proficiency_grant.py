from core import maps
from lean import lst


@maps("feature", "saving_throw_proficiency_grant")
def saving_throw_proficiency_grant(node, out):
    out.grants.append((f"srd-{node.record.word}", "fun c => { c with saveProficiencies := "
                       + lst([f".{a}" for a in node["abilities"]]) + " ++ c.saveProficiencies }"))
