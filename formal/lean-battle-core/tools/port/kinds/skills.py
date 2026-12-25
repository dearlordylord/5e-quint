"""Skills of the content language as the model writes them."""


def lean(skill):
    first, *rest = skill.split("_")
    return first + "".join(p.capitalize() for p in rest)


# SRD "Skills".
ABILITY = {"acrobatics": "dex", "animal_handling": "wis", "arcana": "int", "athletics": "str", "deception": "cha", "history": "int",
           "insight": "wis", "intimidation": "cha", "investigation": "int", "medicine": "wis", "nature": "int", "perception": "wis",
           "performance": "cha", "persuasion": "cha", "religion": "int", "sleight_of_hand": "dex", "stealth": "dex", "survival": "wis"}
