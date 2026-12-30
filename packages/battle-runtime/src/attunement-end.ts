import { optionalProperty } from "./optional-property.ts";
import { canonicalStructuralKey } from "@dnd/shared/structural-value";
import { Hp, resourceCount } from "@dnd/shared/types";
import type {
  BattleCreatureState,
  CharacterBattleCreatureState,
} from "./battle-state-execution.ts";
import type { BoundCharacterWeaponAttackActionOption } from "./battle-action-options.ts";
import {
  isCharacterHeldItemProcedure,
  type CharacterProcedureBinding,
} from "./character-execution-vocabulary.ts";
import { isIntactHeldItemPool } from "./held-item-charge-pool.ts";
import type { BattleResourcePoolExecutionRef } from "./identity.ts";

type Origin = CharacterBattleCreatureState["origin"];

/** The same item's static calculations after its owner's Attunement ends. */
export type BattleAttunementEndFacts = {
  readonly maximumHpLoss: number;
  readonly armorClass?: BattleCreatureState["armorClass"];
  readonly unarmoredArmorClassBases?: Origin["unarmoredArmorClassBases"];
  readonly speed?: Origin["speed"];
  readonly weapons: readonly BoundCharacterWeaponAttackActionOption[];
  readonly unarmedStrike?: Origin["unarmedStrike"];
  readonly procedures: readonly CharacterProcedureBinding[];
  readonly classSpellcastings?: NonNullable<
    Origin["spellcasting"]
  >["classSpellcastings"];
  readonly summonableCreatures?: NonNullable<
    Origin["spellcasting"]
  >["summonableCreatures"];
  readonly wornItems: NonNullable<
    Origin["selectedLoadout"]["wornItems"]
  >[number][];
  readonly armor?: Origin["selectedLoadout"]["armor"];
  readonly shield?: Origin["selectedLoadout"]["shield"];
  readonly heldItem?: NonNullable<Origin["selectedLoadout"]["heldItem"]>;
  readonly capacityLosses: readonly {
    readonly resourcePoolRef: BattleResourcePoolExecutionRef;
    readonly uses: number;
  }[];
};

export type BattleAttunement =
  | { readonly kind: "available"; readonly end: BattleAttunementEndFacts }
  | { readonly kind: "ended" };

function same(a: unknown, b: unknown): boolean {
  return canonicalStructuralKey(a) === canonicalStructuralKey(b);
}

function weapons(
  origin: Origin,
): readonly BoundCharacterWeaponAttackActionOption[] {
  return [
    ...(origin.attack === null ? [] : [origin.attack]),
    ...(origin.offHandAttack === undefined ? [] : [origin.offHandAttack]),
    ...origin.otherOwnedWeaponAttacks,
  ];
}

function poolUnattuned(origin: Origin): boolean {
  const pool = origin.heldItemChargePool;
  return pool !== undefined && "unattuned" in pool && pool.unattuned === true;
}

function wornItemsWithoutAttunement(
  items: NonNullable<Origin["selectedLoadout"]["wornItems"]>,
  facts: BattleAttunementEndFacts,
): NonNullable<Origin["selectedLoadout"]["wornItems"]> {
  const replace = (item: (typeof items)[number]) =>
    facts.wornItems.find((i) => i.instanceId === item.instanceId) ?? item;
  const [first, ...rest] = items;
  return [replace(first), ...rest.map(replace)];
}

function procedureSource(binding: CharacterProcedureBinding): unknown {
  const procedure = binding.procedure;
  if (isCharacterHeldItemProcedure(procedure)) return procedure;
  switch (procedure.kind) {
    case "unitFeature":
    case "unitSupportProfile":
      return {
        kind: procedure.kind,
        source: procedure.source,
        execution: featureExecutionKind(procedure),
      };
    case "spellInvocation":
    case "unavailableSpellInvocation": {
      return spellProcedureSource(procedure);
    }
    case "effectOccurrenceSource":
      return procedure;
  }
  return procedure satisfies never;
}

function featureExecutionKind({
  execution,
}: Extract<
  CharacterProcedureBinding["procedure"],
  { readonly kind: "unitFeature" | "unitSupportProfile" }
>): unknown {
  return typeof execution === "object" ? execution.kind : execution;
}

function castingSourceIdentity(
  source: import("./procedure-execution/spell-rule-facts.ts").SpellCastingSource,
): unknown {
  if (!("abilityModifier" in source)) return source;
  const { abilityModifier: _calculation, ...identity } = source;
  return identity;
}

function spellProcedureSource(
  procedure: Extract<
    CharacterProcedureBinding["procedure"],
    { readonly kind: "spellInvocation" | "unavailableSpellInvocation" }
  >,
): unknown {
  const execution = procedure.execution;
  if (!("spellRuleFacts" in execution)) return procedure;
  const { spellRuleFacts, ...facts } = execution;
  const { castingSource, ...rules } = spellRuleFacts;
  const staticFacts =
    "attackBonus" in facts
      ? (() => {
          const { attackBonus: _calculation, ...identity } = facts;
          return identity;
        })()
      : facts;
  return {
    kind: procedure.kind,
    execution: {
      ...staticFacts,
      spellRuleFacts: {
        ...rules,
        castingSource: castingSourceIdentity(castingSource),
      },
    },
  };
}

function weaponSource(attack: BoundCharacterWeaponAttackActionOption): unknown {
  const { magic, ...weapon } = attack.weapon;
  return [
    attack.procedureRef,
    attack.weaponObjectId,
    weapon,
    magic === undefined ? null : [magic.templateUnitId, magic.variantId],
  ];
}

function sameProcedureSource(
  a: CharacterProcedureBinding,
  b: CharacterProcedureBinding,
): boolean {
  return (
    a.procedureRef === b.procedureRef &&
    same(procedureSource(a), procedureSource(b))
  );
}

function changed<T>(before: T, after: T): T | undefined {
  return same(before, after) ? undefined : after;
}

function loadoutSource(
  item:
    | Origin["selectedLoadout"]["armor"]
    | Origin["selectedLoadout"]["shield"],
): unknown {
  if (item === undefined) return null;
  const { magic, ...identity } = item;
  return [
    identity,
    magic === undefined ? null : [magic.templateUnitId, magic.variantId],
  ];
}

function attunementSources(origin: Origin): unknown {
  return [
    weapons(origin).map(weaponSource),
    origin.execution.procedureBindings.map((binding) => [
      binding.procedureRef,
      procedureSource(binding),
    ]),
    origin.resources.map((resource) => [
      resource.resourcePoolRef,
      resource.resource,
    ]),
    (origin.selectedLoadout.wornItems ?? []).map((item) => [
      item.instanceId,
      item.unitId,
      item.benefits,
    ]),
    loadoutSource(origin.selectedLoadout.armor),
    loadoutSource(origin.selectedLoadout.shield),
    origin.selectedLoadout.heldItem,
    origin.heldItemChargePool?.definitionId,
  ];
}

function heldItemLosingAttunement(from: Origin, to: Origin) {
  return poolUnattuned(from) === poolUnattuned(to)
    ? undefined
    : to.selectedLoadout.heldItem;
}

/** Both admissions use the same allocation cursor; no new executable identity is created. */
export function attunementEndFacts(
  original: CharacterBattleCreatureState,
  without: CharacterBattleCreatureState,
  capacityLosses: BattleAttunementEndFacts["capacityLosses"],
): BattleAttunementEndFacts | null {
  const from = original.origin;
  const to = without.origin;
  if (!same(attunementSources(from), attunementSources(to))) return null;
  return structuredClone({
    maximumHpLoss: Math.max(0, Number(original.maxHp) - Number(without.maxHp)),
    ...optionalProperty(
      "armorClass",
      changed(original.armorClass, without.armorClass),
    ),
    ...optionalProperty(
      "unarmoredArmorClassBases",
      changed(from.unarmoredArmorClassBases, to.unarmoredArmorClassBases),
    ),
    ...optionalProperty("speed", changed(from.speed, to.speed)),
    weapons: weapons(to).filter(
      (attack) =>
        !same(
          attack,
          weapons(from).find(
            (before) => before.procedureRef === attack.procedureRef,
          ),
        ),
    ),
    ...optionalProperty(
      "unarmedStrike",
      changed(from.unarmedStrike, to.unarmedStrike),
    ),
    procedures: to.execution.procedureBindings.filter(
      (binding) =>
        !same(
          binding,
          from.execution.procedureBindings.find(
            (before) => before.procedureRef === binding.procedureRef,
          ),
        ),
    ),
    ...optionalProperty(
      "classSpellcastings",
      changed(
        from.spellcasting?.classSpellcastings,
        to.spellcasting?.classSpellcastings,
      ),
    ),
    ...optionalProperty(
      "summonableCreatures",
      changed(
        from.spellcasting?.summonableCreatures,
        to.spellcasting?.summonableCreatures,
      ),
    ),
    wornItems: (to.selectedLoadout.wornItems ?? []).filter(
      (item) =>
        !same(
          item,
          from.selectedLoadout.wornItems?.find(
            (before) => before.instanceId === item.instanceId,
          ),
        ),
    ),
    ...optionalProperty(
      "armor",
      changed(from.selectedLoadout.armor, to.selectedLoadout.armor),
    ),
    ...optionalProperty(
      "shield",
      changed(from.selectedLoadout.shield, to.selectedLoadout.shield),
    ),
    ...optionalProperty("heldItem", heldItemLosingAttunement(from, to)),
    capacityLosses,
  });
}

function weaponWithoutAttunement(
  attack: BoundCharacterWeaponAttackActionOption,
  facts: BattleAttunementEndFacts,
): BoundCharacterWeaponAttackActionOption {
  const replacement = facts.weapons.find(
    (candidate) => candidate.procedureRef === attack.procedureRef,
  );
  if (replacement === undefined) return attack;
  const { magic } = attack.weapon;
  return {
    ...replacement,
    // The bolt of a weapon that needs no Attunement stays spent.
    ...(magic?.kind === "thrownBoltTemplate"
      ? { weapon: { ...replacement.weapon, magic } }
      : {}),
    ...optionalProperty("meleeGripDamage", attack.meleeGripDamage),
    ...optionalProperty("weaponDelivery", attack.weaponDelivery),
    ...optionalProperty("ammunitionMagic", attack.ammunitionMagic),
  };
}

function loadoutWithoutAttunement(
  origin: Origin,
  facts: BattleAttunementEndFacts,
): Origin["selectedLoadout"] {
  return {
    ...origin.selectedLoadout,
    ...optionalProperty("armor", facts.armor),
    ...optionalProperty("shield", facts.shield),
    ...optionalProperty(
      "wornItems",
      origin.selectedLoadout.wornItems === undefined
        ? undefined
        : wornItemsWithoutAttunement(origin.selectedLoadout.wornItems, facts),
    ),
  };
}

function chargePoolWithoutAttunement(
  origin: Origin,
  facts: BattleAttunementEndFacts,
): Origin["heldItemChargePool"] {
  if (
    origin.heldItemChargePool === undefined ||
    !isIntactHeldItemPool(origin.heldItemChargePool) ||
    facts.heldItem === undefined ||
    facts.heldItem.instanceId !== origin.selectedLoadout.heldItem?.instanceId
  )
    return origin.heldItemChargePool;
  return { ...origin.heldItemChargePool, unattuned: true };
}

function spellcastingWithoutAttunement(
  origin: Origin,
  facts: BattleAttunementEndFacts,
): Origin["spellcasting"] {
  return origin.spellcasting === undefined
    ? undefined
    : {
        ...origin.spellcasting,
        ...optionalProperty("classSpellcastings", facts.classSpellcastings),
        ...optionalProperty("summonableCreatures", facts.summonableCreatures),
      };
}

function resourcesWithoutAttunement(
  origin: Origin,
  facts: BattleAttunementEndFacts,
): Origin["resources"] {
  return origin.resources.map((resource) => {
    const loss = facts.capacityLosses.find(
      (candidate) => candidate.resourcePoolRef === resource.resourcePoolRef,
    );
    return loss === undefined || resource.usesRemaining === undefined
      ? resource
      : {
          ...resource,
          usesRemaining: resourceCount(
            Math.max(0, Number(resource.usesRemaining) - loss.uses),
          ),
        };
  });
}

function originWithoutAttunement(
  origin: Origin,
  facts: BattleAttunementEndFacts,
): Origin {
  return {
    ...origin,
    attunement: { kind: "ended" },
    execution: {
      ...origin.execution,
      procedureBindings: origin.execution.procedureBindings.map(
        (binding) =>
          facts.procedures.find(
            (replacement) => replacement.procedureRef === binding.procedureRef,
          ) ?? binding,
      ),
    },
    ...optionalProperty(
      "unarmoredArmorClassBases",
      facts.unarmoredArmorClassBases,
    ),
    ...optionalProperty("speed", facts.speed),
    attack:
      origin.attack === null
        ? null
        : weaponWithoutAttunement(origin.attack, facts),
    ...optionalProperty(
      "offHandAttack",
      origin.offHandAttack === undefined
        ? undefined
        : weaponWithoutAttunement(origin.offHandAttack, facts),
    ),
    otherOwnedWeaponAttacks: origin.otherOwnedWeaponAttacks.map((attack) =>
      weaponWithoutAttunement(attack, facts),
    ),
    ...optionalProperty("unarmedStrike", facts.unarmedStrike),
    selectedLoadout: loadoutWithoutAttunement(origin, facts),
    ...optionalProperty(
      "heldItemChargePool",
      chargePoolWithoutAttunement(origin, facts),
    ),
    ...optionalProperty(
      "spellcasting",
      spellcastingWithoutAttunement(origin, facts),
    ),
    resources: resourcesWithoutAttunement(origin, facts),
  };
}

/** Death ends Attunement once. Mutable resources, custody and procedure cursors stay owned by the live creature. */
export function creatureWithoutAttunement(
  creature: CharacterBattleCreatureState,
): CharacterBattleCreatureState;
export function creatureWithoutAttunement(
  creature: BattleCreatureState,
): BattleCreatureState;
export function creatureWithoutAttunement(
  creature: BattleCreatureState,
): BattleCreatureState {
  if (
    creature.origin.kind !== "character" ||
    creature.origin.attunement?.kind !== "available"
  )
    return creature;
  const facts = creature.origin.attunement.end;
  return {
    ...creature,
    maxHp: Hp(Math.max(0, Number(creature.maxHp) - facts.maximumHpLoss)),
    ...optionalProperty("armorClass", facts.armorClass),
    origin: originWithoutAttunement(creature.origin, facts),
  };
}

const ATTUNEMENT_END_FACT_KEYS = new Set([
  "maximumHpLoss",
  "armorClass",
  "unarmoredArmorClassBases",
  "speed",
  "weapons",
  "unarmedStrike",
  "procedures",
  "classSpellcastings",
  "summonableCreatures",
  "wornItems",
  "armor",
  "shield",
  "heldItem",
  "capacityLosses",
]);

function retainedAttunementShapeIssue(
  facts: BattleAttunementEndFacts,
): string | null {
  if (facts === undefined)
    return "Saved Attunement replacement facts are missing.";
  if (Object.keys(facts).some((key) => !ATTUNEMENT_END_FACT_KEYS.has(key)))
    return "Saved Attunement replacement facts contain unknown fields.";
  if (!Number.isInteger(facts.maximumHpLoss) || facts.maximumHpLoss < 0)
    return "Saved Attunement maximum Hit Point loss is invalid.";
  return [
    facts.weapons,
    facts.procedures,
    facts.wornItems,
    facts.capacityLosses,
    facts.classSpellcastings ?? [],
    facts.summonableCreatures ?? [],
  ].every(Array.isArray)
    ? null
    : "Saved Attunement replacements require owned bindings.";
}

function retainedAttunementWeaponIssue(
  origin: Origin,
  facts: BattleAttunementEndFacts,
): string | null {
  const bound = weapons(origin);
  if (
    facts.weapons.some(
      (attack) =>
        !bound.some((before) =>
          same(weaponSource(attack), weaponSource(before)),
        ),
    ) ||
    new Set(facts.weapons.map((attack) => attack.procedureRef)).size !==
      facts.weapons.length
  )
    return "Saved Attunement weapon replacement has no matching owned weapon.";
  return facts.unarmedStrike !== undefined &&
    facts.unarmedStrike.procedureRef !== origin.unarmedStrike.procedureRef
    ? "Saved Attunement unarmed replacement has no matching procedure."
    : null;
}

function retainedAttunementProcedureIssue(
  origin: Origin,
  facts: BattleAttunementEndFacts,
): string | null {
  return facts.procedures.some(
    (binding) =>
      !origin.execution.procedureBindings.some((before) =>
        sameProcedureSource(binding, before),
      ),
  ) ||
    new Set(facts.procedures.map((binding) => binding.procedureRef)).size !==
      facts.procedures.length
    ? "Saved Attunement procedure replacement has no matching binding."
    : null;
}

function retainedAttunementWornIssue(
  origin: Origin,
  facts: BattleAttunementEndFacts,
): string | null {
  const before = origin.selectedLoadout.wornItems ?? [];
  return facts.wornItems.some(
    (item) =>
      !before.some(
        (owned) =>
          item.instanceId === owned.instanceId &&
          item.unitId === owned.unitId &&
          same(item.benefits, owned.benefits),
      ),
  ) ||
    new Set(facts.wornItems.map((item) => item.instanceId)).size !==
      facts.wornItems.length
    ? "Saved Attunement worn replacement has no matching item copy."
    : null;
}

function retainedAttunementCopyIssue(
  origin: Origin,
  facts: BattleAttunementEndFacts,
): string | null {
  const mismatches = [
    facts.armor !== undefined &&
      !same(
        loadoutSource(facts.armor),
        loadoutSource(origin.selectedLoadout.armor),
      ),
    facts.shield !== undefined &&
      !same(
        loadoutSource(facts.shield),
        loadoutSource(origin.selectedLoadout.shield),
      ),
    facts.heldItem !== undefined &&
      !same(facts.heldItem, origin.selectedLoadout.heldItem),
  ];
  return mismatches.some(Boolean)
    ? "Saved Attunement replacement changes its item source."
    : null;
}

function retainedAttunementCapacityIssue(
  origin: Origin,
  facts: BattleAttunementEndFacts,
): string | null {
  const invalid = facts.capacityLosses.some(
    (loss) =>
      !Number.isInteger(loss.uses) ||
      loss.uses < 0 ||
      !origin.resources.some(
        (resource) => resource.resourcePoolRef === loss.resourcePoolRef,
      ),
  );
  return invalid ||
    new Set(facts.capacityLosses.map((loss) => loss.resourcePoolRef)).size !==
      facts.capacityLosses.length
    ? "Saved Attunement capacity replacement has no matching resource."
    : null;
}

function retainedAttunementSpellcastingIssue(
  origin: Origin,
  facts: BattleAttunementEndFacts,
): string | null {
  const classNames = (sources: typeof facts.classSpellcastings) =>
    (sources ?? []).map(({ className }) => className);
  return facts.classSpellcastings === undefined ||
    same(
      classNames(facts.classSpellcastings),
      classNames(origin.spellcasting?.classSpellcastings),
    )
    ? null
    : "Saved Attunement spellcasting replacement changes the wearer's classes.";
}

function retainedAvailableAttunementIssue(
  origin: Origin,
  end: BattleAttunementEndFacts,
): string | null {
  return (
    retainedAttunementShapeIssue(end) ??
    retainedAttunementWeaponIssue(origin, end) ??
    retainedAttunementProcedureIssue(origin, end) ??
    retainedAttunementSpellcastingIssue(origin, end) ??
    retainedAttunementWornIssue(origin, end) ??
    retainedAttunementCopyIssue(origin, end) ??
    retainedAttunementCapacityIssue(origin, end)
  );
}

/** A saved replacement can change calculations, never introduce a new owner. */
export function retainedAttunementIssue(origin: Origin): string | null {
  const attunement = origin.attunement;
  if (attunement === undefined) return null;
  if (attunement.kind === "ended")
    return Object.keys(attunement).length === 1
      ? null
      : "Saved ended Attunement carries replacement facts.";
  if (
    attunement.kind !== "available" ||
    Object.keys(attunement).some((key) => key !== "kind" && key !== "end")
  )
    return "Saved Attunement state is invalid.";
  return retainedAvailableAttunementIssue(origin, attunement.end);
}
