"""What a later level adds to a feature."""
from core import Missing, maps


@maps("feature", "feature_augment")
def augment(node, out):
    node["featureUnitId"]
    kinds = {a.kind for a in node["additions"]}
    if kinds != {"emanation_aura_radius"}:
        raise Missing("feature:feature_augment")
    [a["radiusFeet"] for a in node["additions"]]
    out.record.outside = "how far an aura reaches is for the caller, who says who is inside"
