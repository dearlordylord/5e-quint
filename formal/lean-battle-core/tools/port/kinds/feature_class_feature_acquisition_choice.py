"""One of several features, chosen when the class feature is gained."""
from core import maps


@maps("feature", "class_feature_acquisition_choice")
def class_feature_acquisition_choice(node, out):
    node["choiceKey"], node["timing"]
    for k, option in enumerate(node["options"]):
        node.record.offset = 20 * k
        option["displayName"], option["id"]
        before = len(out.grants)
        node.record.map("feature", node.record.family(option["mechanics"]), out)
        out.grants[before:] = [(f"{w}/{option['id'].replace('_', '-')}", t) for w, t in out.grants[before:]]
    node.record.offset = 0
