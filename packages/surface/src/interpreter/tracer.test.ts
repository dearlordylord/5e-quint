import { readdirSync, readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";
import { unitId } from "@dnd/shared/game-facts";
import { Result } from "effect";

import animalMessengerInput from "../../content/animal_messenger.json";
import arcanistsMagicAuraInput from "../../content/arcanists_magic_aura.json";
import auguryInput from "../../content/augury.json";
import barkskinInput from "../../content/barkskin.json";
import blinkInput from "../../content/blink.json";
import chillTouchInput from "../../content/chill_touch.json";
import classFighterInput from "../../content/class_fighter.json";
import conjureAnimalsInput from "../../content/conjure_animals.json";
import faithfulHoundInput from "../../content/faithful_hound.json";
import guardianOfFaithInput from "../../content/guardian_of_faith.json";
import dispelMagicInput from "../../content/dispel_magic.json";
import dispelEvilAndGoodInput from "../../content/dispel_evil_and_good.json";
import dragonsBreathInput from "../../content/dragons_breath.json";
import divinationInput from "../../content/divination.json";
import enlargeReduceInput from "../../content/enlarge_reduce.json";
import flameBladeInput from "../../content/flame_blade.json";
import fighterWeaponMasteryInput from "../../content/fighter_weapon_mastery.json";
import fighterTacticalShiftInput from "../../content/fighter_tactical_shift.json";
import giantInsectInput from "../../content/giant_insect.json";
import hasteInput from "../../content/haste.json";
import heatMetalInput from "../../content/heat_metal.json";
import huntersMarkInput from "../../content/hunters_mark.json";
import barbarianFrenzyInput from "../../content/barbarian_frenzy.json";
import rogueSneakAttackInput from "../../content/rogue_sneak_attack.json";
import locateAnimalsOrPlantsInput from "../../content/locate_animals_or_plants.json";
import locateCreatureInput from "../../content/locate_creature.json";
import locateObjectInput from "../../content/locate_object.json";
import bagOfHoldingInput from "../../content/magic_item_bag_of_holding.json";
import chimeOfOpeningInput from "../../content/magic_item_chime_of_opening.json";
import magicWeaponInput from "../../content/magic_weapon.json";
import magicMouthInput from "../../content/magic_mouth.json";
import moonbeamInput from "../../content/moonbeam.json";
import paladinWeaponMasteryInput from "../../content/paladin_weapon_mastery.json";
import majorImageInput from "../../content/major_image.json";
import phantasmalForceInput from "../../content/phantasmal_force.json";
import prayerOfHealingInput from "../../content/prayer_of_healing.json";
import protectionFromEvilAndGoodInput from "../../content/protection_from_evil_and_good.json";
import ropeTrickInput from "../../content/rope_trick.json";
import silenceInput from "../../content/silence.json";
import searingSmiteInput from "../../content/searing_smite.json";
import spiritualWeaponInput from "../../content/spiritual_weapon.json";
import spikeGrowthInput from "../../content/spike_growth.json";
import stoneShapeInput from "../../content/stone_shape.json";
import summonDragonInput from "../../content/summon_dragon.json";
import freedomOfMovementInput from "../../content/freedom_of_movement.json";
import goblinWarriorInput from "../../content/stat_block_goblin_warrior.json";
import webInput from "../../content/web.json";
import zoneOfTruthInput from "../../content/zone_of_truth.json";
import wardingBondInput from "../../content/warding_bond.json";
import {
  decodeStatBlockRecordSync,
  decodeUnitRecordSync,
} from "../surface/schema.ts";
import { srdSurface } from "../surface/surface-catalog.ts";
import type { AreaDirectEffectAtom } from "../surface/types.ts";
import {
  renderStatBlockTraceDocument,
  renderTraceDocument,
} from "./mermaid.ts";
import { traceEffectAtom } from "./tracer-effect-atom.ts";
import { describeMagicItemAttunement } from "./tracer-feature-sources.ts";
import { traceAtomKinds } from "./tracer-model.ts";
import { idGen } from "./tracer-rule-labels.ts";
import {
  traceStatBlock as traceStatBlockResult,
  traceUnit as traceUnitResult,
} from "./tracer.ts";

import type {
  Trace,
  TraceEdge,
  TraceFinalizationIssues,
  TraceNode,
} from "./tracer-model.ts";

function finalizedTrace(
  result: Result.Result<Trace, TraceFinalizationIssues>,
): Trace {
  if (Result.isFailure(result)) {
    throw new Error(
      `Unexpected invalid trace: ${JSON.stringify(result.failure)}`,
    );
  }
  return result.success;
}

const traceUnit = (unit: Parameters<typeof traceUnitResult>[0]): Trace =>
  finalizedTrace(traceUnitResult(unit));

const traceStatBlock = (
  record: Parameters<typeof traceStatBlockResult>[0],
): Trace => finalizedTrace(traceStatBlockResult(record));

const SMOTHERING_GRAPPLE_LABEL =
  "grapple_target\nescape DC 13\nholds up to 1\ncan't teleport\nreplaces the hit's damage: attacker_may_choose\nblinded and suffocating while grappled\ntakes 2d6+3 bludgeoning at each of its turn starts\ngrappler's damage halved, target takes the same\ngrappler: cannot_repeat_this_attack";

describe("Surface trace interpreter", () => {
  test("traces each authored creature-type protection capability", () => {
    const trace = traceUnit(
      decodeUnitRecordSync(protectionFromEvilAndGoodInput),
    );

    expect(traceAtomKinds(trace)).toEqual(
      expect.arrayContaining([
        "creature_type_protection",
        "attack_rolls_against_target",
        "relevant_effect_protection",
        "new_applications",
        "new_saves_against_existing_effects",
      ]),
    );
    const protection = trace.nodes.find(
      (node) => node.atomKind === "creature_type_protection",
    );
    const capabilities = trace.nodes.filter((node) =>
      ["attack_rolls_against_target", "relevant_effect_protection"].includes(
        node.atomKind,
      ),
    );
    expect(protection).toBeDefined();
    expect(capabilities).toHaveLength(2);
    expect(
      capabilities.every((capability) =>
        trace.edges.some(
          (edge) =>
            edge.from === protection?.id &&
            edge.to === capability.id &&
            edge.relation === "grants",
        ),
      ),
    ).toBe(true);
    const relevantEffectProtection = capabilities.find(
      (capability) => capability.atomKind === "relevant_effect_protection",
    );
    const relevantEffectOutcomes = trace.nodes.filter((node) =>
      ["new_applications", "new_saves_against_existing_effects"].includes(
        node.atomKind,
      ),
    );
    expect(relevantEffectOutcomes).toHaveLength(2);
    expect(
      relevantEffectOutcomes.every((outcome) =>
        trace.edges.some(
          (edge) =>
            edge.from === relevantEffectProtection?.id &&
            edge.to === outcome.id &&
            edge.relation === "grants",
        ),
      ),
    ).toBe(true);
  });

  test("keeps Dispel protection attack-only and traces both special functions", () => {
    const unit = decodeUnitRecordSync(dispelEvilAndGoodInput);
    const trace = traceUnit(unit);

    if (unit.kind !== "spell" || unit.mechanics.family !== "ongoing_effect") {
      throw new Error("decoded Dispel fixture changed mechanics family");
    }
    const ward = unit.mechanics.operations[0]?.effect;
    if (ward?.kind !== "creature_type_ward") {
      throw new Error("decoded Dispel fixture changed ward shape");
    }
    expect(ward.creatureTypes).toEqual([
      "celestial",
      "elemental",
      "fey",
      "fiend",
      "undead",
    ]);
    expect(
      ward.specialFunctions.every(
        (specialFunction) => !("creatureTypes" in specialFunction),
      ),
    ).toBe(true);

    expect(traceAtomKinds(trace)).toEqual(
      expect.arrayContaining([
        "creature_type_ward",
        "attack_rolls_against_target",
        "end_source_scoped_relevant_effects",
        "dismiss_creature_to_home_plane",
        "send_to_home_plane_if_not_already_there",
        "end_current_spell",
      ]),
    );
    expect(traceAtomKinds(trace)).not.toContain(
      "new_saves_against_existing_effects",
    );
    expect(
      trace.nodes.filter((node) => node.atomKind === "end_current_spell"),
    ).toHaveLength(2);
  });

  test("traces what Freedom of Movement stops and what an escape costs", () => {
    const labels = traceUnit(
      decodeUnitRecordSync(freedomOfMovementInput),
    ).nodes.flatMap(({ category, label }) =>
      category === "effect" ? [label] : [],
    );
    expect(labels).toEqual(
      expect.arrayContaining([
        "ignore_difficult_terrain",
        "block_magical_speed_reduction",
        "block_magical_condition\nparalyzed",
        "block_magical_condition\nrestrained",
        "escape_nonmagical_restraints\nfor 5 ft of movement",
      ]),
    );
  });

  test("rejects invalid protection and special-function states", () => {
    const protectionWithNoCapabilities = structuredClone(
      protectionFromEvilAndGoodInput,
    );
    protectionWithNoCapabilities.mechanics.phases[0]!.effects[0]!.protections =
      [];
    expect(() => decodeUnitRecordSync(protectionWithNoCapabilities)).toThrow();

    const protectionWithNoCreatureTypes = structuredClone(
      protectionFromEvilAndGoodInput,
    );
    protectionWithNoCreatureTypes.mechanics.phases[0]!.effects[0]!.creatureTypes =
      [];
    expect(() => decodeUnitRecordSync(protectionWithNoCreatureTypes)).toThrow();

    const protectionWithDuplicateCreatureTypes = structuredClone(
      protectionFromEvilAndGoodInput,
    );
    protectionWithDuplicateCreatureTypes.mechanics.phases[0]!.effects[0]!.creatureTypes.push(
      protectionWithDuplicateCreatureTypes.mechanics.phases[0]!.effects[0]!
        .creatureTypes[0]!,
    );
    expect(() =>
      decodeUnitRecordSync(protectionWithDuplicateCreatureTypes),
    ).toThrow();

    const protectionWithDuplicateCapabilities = structuredClone(
      protectionFromEvilAndGoodInput,
    );
    protectionWithDuplicateCapabilities.mechanics.phases[0]!.effects[0]!.protections.push(
      protectionWithDuplicateCapabilities.mechanics.phases[0]!.effects[0]!
        .protections[0]!,
    );
    expect(() =>
      decodeUnitRecordSync(protectionWithDuplicateCapabilities),
    ).toThrow();

    const protectionWithNoRelevantEffectOutcomes = structuredClone(
      protectionFromEvilAndGoodInput,
    );
    const relevantEffectProtection =
      protectionWithNoRelevantEffectOutcomes.mechanics.phases[0]!.effects[0]!
        .protections[1];
    if (relevantEffectProtection?.outcomes === undefined) {
      throw new Error(
        "decoded relevant-effect protection fixture changed shape",
      );
    }
    relevantEffectProtection.outcomes = [];
    expect(() =>
      decodeUnitRecordSync(protectionWithNoRelevantEffectOutcomes),
    ).toThrow();

    const protectionWithNoRelevantConditions = structuredClone(
      protectionFromEvilAndGoodInput,
    );
    const emptyConditionScope =
      protectionWithNoRelevantConditions.mechanics.phases[0]!.effects[0]!
        .protections[1];
    if (emptyConditionScope?.conditions === undefined) {
      throw new Error(
        "decoded relevant-effect protection fixture changed shape",
      );
    }
    emptyConditionScope.conditions = [];
    expect(() =>
      decodeUnitRecordSync(protectionWithNoRelevantConditions),
    ).toThrow();

    const protectionWithDuplicateRelevantConditions = structuredClone(
      protectionFromEvilAndGoodInput,
    );
    const duplicateConditionScope =
      protectionWithDuplicateRelevantConditions.mechanics.phases[0]!.effects[0]!
        .protections[1];
    if (duplicateConditionScope?.conditions === undefined) {
      throw new Error(
        "decoded relevant-effect protection fixture changed shape",
      );
    }
    duplicateConditionScope.conditions.push(
      duplicateConditionScope.conditions[0]!,
    );
    expect(() =>
      decodeUnitRecordSync(protectionWithDuplicateRelevantConditions),
    ).toThrow();

    const protectionWithDuplicateRelevantEffectOutcomes = structuredClone(
      protectionFromEvilAndGoodInput,
    );
    const duplicateOutcomeScope =
      protectionWithDuplicateRelevantEffectOutcomes.mechanics.phases[0]!
        .effects[0]!.protections[1];
    if (duplicateOutcomeScope?.outcomes === undefined) {
      throw new Error(
        "decoded relevant-effect protection fixture changed shape",
      );
    }
    duplicateOutcomeScope.outcomes.push(duplicateOutcomeScope.outcomes[0]!);
    expect(() =>
      decodeUnitRecordSync(protectionWithDuplicateRelevantEffectOutcomes),
    ).toThrow();

    const protectionWithAdvantageOnIncomingAttacks = structuredClone(
      protectionFromEvilAndGoodInput,
    );
    protectionWithAdvantageOnIncomingAttacks.mechanics.phases[0]!.effects[0]!.protections[0]!.mode =
      "advantage";
    expect(() =>
      decodeUnitRecordSync(protectionWithAdvantageOnIncomingAttacks),
    ).toThrow();

    const wardInActivation = structuredClone(protectionFromEvilAndGoodInput);
    Object.assign(
      wardInActivation.mechanics.phases[0]!.effects[0]!,
      dispelEvilAndGoodInput.mechanics.operations[0]!.effect,
    );
    expect(() => decodeUnitRecordSync(wardInActivation)).toThrow();

    const dispelWithNoSpecialFunctions = structuredClone(
      dispelEvilAndGoodInput,
    );
    dispelWithNoSpecialFunctions.mechanics.operations[0]!.effect.specialFunctions =
      [];
    expect(() => decodeUnitRecordSync(dispelWithNoSpecialFunctions)).toThrow();

    const dispelWithDuplicateSpecialFunctions = structuredClone(
      dispelEvilAndGoodInput,
    );
    dispelWithDuplicateSpecialFunctions.mechanics.operations[0]!.effect.specialFunctions.push(
      dispelWithDuplicateSpecialFunctions.mechanics.operations[0]!.effect
        .specialFunctions[0]!,
    );
    expect(() =>
      decodeUnitRecordSync(dispelWithDuplicateSpecialFunctions),
    ).toThrow();

    const dispelWithWrongHomePlaneOverride = structuredClone(
      dispelEvilAndGoodInput,
    );
    const dismissal =
      dispelWithWrongHomePlaneOverride.mechanics.operations[0]!.effect
        .specialFunctions[1];
    if (dismissal?.save === undefined) {
      throw new Error("decoded Dismissal fixture changed shape");
    }
    dismissal.save.onFailure.creatureTypeDestinationOverrides[0]!.destination =
      "feywild";
    expect(() =>
      decodeUnitRecordSync(dispelWithWrongHomePlaneOverride),
    ).toThrow();
  });

  test("traces optional effect-label facts in both domain states", () => {
    const effects = [
      { kind: "scale_attack_count", additional: 1 },
      { kind: "scale_attack_count", additional: 2 },
      { kind: "cap_attack_action_attacks", maxAttacks: 1 },
      { kind: "cap_attack_action_attacks", maxAttacks: 2 },
      { kind: "force_fall", direction: "downward" },
      {
        kind: "force_fall",
        direction: "upward",
        maxDistanceFeet: 20,
        impactAsNormalFall: true,
      },
      { kind: "fall_when_effect_ends", direction: "downward" },
      {
        kind: "fall_when_effect_ends",
        direction: "downward",
        unlessCanStopFall: true,
      },
      {
        kind: "move_area",
        direction: "away_from_caster",
        distanceFeet: 10,
      },
      {
        kind: "move_area",
        direction: "away_from_caster",
        distanceFeet: 10,
        includeCreaturesInArea: true,
      },
      { kind: "block_flying_movement", maxSize: "small" },
      {
        kind: "block_flying_movement",
        maxSize: "small",
        includesObjects: true,
      },
      { kind: "prevent_drop_to_0_hp", replacementHp: 1 },
      {
        kind: "prevent_drop_to_0_hp",
        replacementHp: 1,
        consumesEffect: true,
      },
      { kind: "negate_instant_death" },
      { kind: "negate_instant_death", consumesEffect: true },
      {
        kind: "offer_ability_substitution_for_ability_checks",
        use: "str",
        skillFilter: { kind: "fixed", skills: ["athletics"] },
      },
      {
        kind: "offer_ability_substitution_for_ability_checks",
        use: "str",
        skillFilter: { kind: "fixed", skills: ["athletics"] },
        requiredActiveFeature: {
          kind: "class_feature",
          unitId: unitId("synthetic_active_feature"),
        },
      },
      { kind: "make_weapon_attack", weapon: "material_component" },
      {
        kind: "make_weapon_attack",
        weapon: "material_component",
        abilityOverride: "spellcasting",
        damageTypeChoice: ["radiant"],
        bonusDamage: {
          damageType: "radiant",
          amount: { kind: "fixed", expr: { dice: 1, dieSize: 6 } },
        },
      },
      { kind: "lock_object" },
      { kind: "lock_object", password: "synthetic password" },
      { kind: "force_drop_item" },
      {
        kind: "caster_directed_movement",
        whileCondition: "charmed",
        designationCost: "bonus_action",
        direction: "horizontal",
        timing: "target_next_turn",
        distance: "as_far_as_possible",
        route: "safest_available",
      },
      {
        kind: "compelled_dash_away_each_turn",
        whileCondition: "frightened",
        action: "dash",
        direction: "away_from_caster",
        route: "safest_available",
        unavailable: "nowhere_to_move",
      },
      {
        kind: "transport_exile",
        destination: "demiplane",
        afterFullDuration: {
          creatureTypes: ["fiend"],
          destination: "plane_associated_with_creature_type",
        },
      },
      {
        kind: "delayed_save",
        ability: "wis",
        dc: { kind: "innate_dc", base: 8, ability: "wis" },
        cadence: "start_of_caster_next_turn",
        onSuccess: { kind: "none" },
        onFailure: { kind: "none" },
      },
      {
        kind: "delayed_save",
        condition: "charmed",
        ability: "wis",
        dc: { kind: "innate_dc", base: 8, ability: "wis" },
        cadence: "start_of_caster_next_turn",
        onSuccess: { kind: "none" },
        onFailure: { kind: "none" },
      },
      {
        kind: "reduce_damage_taken",
        amount: { kind: "fixed", expr: { dice: 0, dieSize: 1, flat: 1 } },
      },
      {
        kind: "reduce_damage_taken",
        amount: { kind: "fixed", expr: { dice: 0, dieSize: 1, flat: 1 } },
        damageType: "fire",
      },
    ] as const satisfies ReadonlyArray<AreaDirectEffectAtom>;
    const nodes: TraceNode[] = [];
    const edges: TraceEdge[] = [];
    const ids = idGen();

    for (const effect of effects) {
      expect(traceEffectAtom(effect, nodes, ids, edges)).not.toBeNull();
    }

    expect(nodes).toHaveLength(effects.length);
  });

  test("traces every shipped SRD Unit and Stat Block", () => {
    for (const unit of srdSurface.units) {
      const trace = traceUnit(unit);
      expect(trace.unitId).toBe(unit.id);
      expect(trace.nodes.length).toBeGreaterThan(0);
      expect(renderTraceDocument(trace, unit)).toContain(
        `Unit id: \`${unit.id}\``,
      );
    }

    for (const statBlock of srdSurface.statBlocks) {
      const trace = traceStatBlock(statBlock);
      expect(trace.unitId).toBe(statBlock.id);
      expect(trace.nodes.length).toBeGreaterThan(0);
      expect(renderStatBlockTraceDocument(trace, statBlock)).toContain(
        `Stat Block id: \`${statBlock.id}\``,
      );
    }
  });

  test("traces every canonical content record with a Unit or Stat Block kind", () => {
    const contentDirectory = new URL("../../content/", import.meta.url);
    let tracedRecords = 0;

    for (const fileName of readdirSync(contentDirectory)) {
      if (!fileName.endsWith(".json")) continue;
      const raw: unknown = JSON.parse(
        readFileSync(new URL(fileName, contentDirectory), "utf8"),
      );
      if (typeof raw !== "object" || raw === null || !("kind" in raw)) {
        continue;
      }

      if (raw.kind === "statBlock") {
        const statBlock = decodeStatBlockRecordSync(raw);
        const trace = traceStatBlock(statBlock);
        expect(trace.unitId, fileName).toBe(statBlock.id);
        expect(trace.nodes.length, fileName).toBeGreaterThan(0);
        tracedRecords += 1;
        continue;
      }

      const unit = decodeUnitRecordSync(raw);
      const trace = traceUnit(unit);
      expect(trace.unitId, fileName).toBe(unit.id);
      expect(trace.nodes.length, fileName).toBeGreaterThan(0);
      tracedRecords += 1;
    }

    expect(tracedRecords).toBeGreaterThan(
      srdSurface.units.length + srdSurface.statBlocks.length,
    );
  });

  test("traces synthetic magic-item variants for valid mechanics absent from canonical content", () => {
    const unit = decodeUnitRecordSync({
      id: "synthetic_magic_item_collection",
      kind: "magic_item",
      name: "Synthetic Magic Item Collection",
      provenance: {
        kind: "synthetic-test",
        section: "Synthetic Tests/Magic Item Collection",
      },
      defaultAttunement: { requiresAttunement: false },
      variants: [
        {
          id: "synthetic_magic_item_variant",
          name: "Synthetic Attuned Variant",
          rarity: "uncommon",
          mechanics: bagOfHoldingInput.mechanics,
          destruction: { kind: "none" },
          attunementOverride: { requiresAttunement: true },
        },
        {
          id: "synthetic_reaction_magic_item_variant",
          name: "Synthetic Reaction Variant",
          rarity: "uncommon",
          mechanics: {
            ...chimeOfOpeningInput.mechanics,
            family: "triggered_reaction",
            activationCost: { kind: "reaction" },
            range: { kind: "self" },
            interruptsTrigger: true,
          },
          destruction: { kind: "none" },
        },
        {
          id: "synthetic_passive_operation_magic_item_variant",
          name: "Synthetic Passive Operation Variant",
          rarity: "uncommon",
          mechanics: {
            family: "passive",
            grants: [],
            operations: [
              {
                trigger: {
                  kind: "elapsed_time",
                  unit: "hour",
                  amount: 1,
                },
                effect: bagOfHoldingInput.mechanics.grants[0],
              },
            ],
          },
          destruction: { kind: "none" },
        },
      ],
    });

    const trace = traceUnit(unit);

    if (unit.kind !== "magic_item") {
      throw new Error("Synthetic magic-item collection changed kind");
    }
    expect(describeMagicItemAttunement(unit)).toBe("");
    expect(renderTraceDocument(trace, unit)).not.toContain("5e.tools:");
    const srdMagicItem = decodeUnitRecordSync(bagOfHoldingInput);
    expect(
      renderTraceDocument(traceUnit(srdMagicItem), srdMagicItem),
    ).toContain("5e.tools: <https://5e.tools/items.html");
    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "magic_item_root",
          label: expect.stringContaining("3 variants"),
        }),
        expect.objectContaining({
          atomKind: "magic_item_root",
          label: expect.stringContaining("[attunement]"),
        }),
        expect.objectContaining({ atomKind: "attunement_slot" }),
        expect.objectContaining({ atomKind: "duration_window" }),
      ]),
    );
  });

  test("traces a synthetic creature support action through decoded Stat Block shape", () => {
    const statBlock = decodeStatBlockRecordSync({
      ...goblinWarriorInput,
      id: "synthetic_support_stat_block",
      name: "Synthetic Support Creature",
      provenance: {
        kind: "synthetic-test",
        section: "Synthetic Tests/Creature Support",
      },
      statBlock: {
        ...goblinWarriorInput.statBlock,
        actions: [
          ...goblinWarriorInput.statBlock.actions,
          {
            kind: "executable",
            procedureOrdinal: 3,
            procedure: {
              kind: "support",
              name: "Synthetic Support",
              target: "ally_in_range",
              rangeFeet: 30,
              effect: {
                kind: "apply_condition_if_target_size_at_most",
                condition: "prone",
                maxCreatureSize: "medium",
              },
            },
            resourceRefs: { kind: "none" },
          },
          {
            kind: "executable",
            procedureOrdinal: 4,
            procedure: {
              kind: "support",
              name: "Synthetic Self Support",
              target: "self",
              effect: {
                kind: "apply_condition",
                condition: "invisible",
                duration: "end_of_next_turn",
              },
            },
            resourceRefs: { kind: "none" },
          },
        ],
      },
    });

    const trace = traceStatBlock(statBlock);

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "direct_apply",
          label: expect.stringContaining("Synthetic Support"),
        }),
        expect.objectContaining({
          atomKind: "direct_apply",
          label: expect.stringContaining("Synthetic Self Support"),
        }),
      ]),
    );
  });

  test("traces every inline spawned-creature action family through one decoded spell", () => {
    const unit = decodeUnitRecordSync({
      ...summonDragonInput,
      id: "synthetic_inline_action_matrix",
      name: "Synthetic Inline Action Matrix",
      provenance: {
        kind: "synthetic-test",
        section: "Synthetic Tests/Inline Action Matrix",
      },
      mechanics: {
        ...summonDragonInput.mechanics,
        creature: {
          ...summonDragonInput.mechanics.creature,
          statBlock: {
            ...summonDragonInput.mechanics.creature.statBlock,
            size: {
              kind: "choice",
              label: "synthetic guardian size",
              options: ["medium", "large"],
            },
            actions: {
              multiattacks: [
                {
                  name: "Synthetic Routine",
                  dispatches: [
                    {
                      name: "Fixed Claw",
                      count: { kind: "literal", value: 1 },
                    },
                    {
                      name: "Guard Ally",
                      count: { kind: "literal", value: 1 },
                    },
                    {
                      name: "Mobile Option",
                      count: { kind: "literal", value: 1 },
                    },
                  ],
                },
              ],
              attacks: [
                {
                  name: "Empty Touch",
                  attackType: "melee",
                  attackAbility: "str",
                  attackBonus: { kind: "literal", value: 3 },
                  reachFeet: 5,
                  onHit: [{ kind: "none" }],
                },
                {
                  name: "Fixed Claw",
                  attackType: "melee",
                  attackAbility: "str",
                  attackBonus: { kind: "literal", value: 5 },
                  advantageWhen: "first_round_of_combat",
                  reachFeet: 10,
                  multiattackCount: { kind: "literal", value: 1 },
                  onHit: [
                    {
                      kind: "damage",
                      damageType: "force",
                      amount: { kind: "fixed", static: 4 },
                      timing: "end_of_next_turn",
                    },
                    {
                      kind: "damage",
                      damageType: "cold",
                      amount: { kind: "fixed", static: 3 },
                    },
                    {
                      kind: "damage",
                      damageType: "thunder",
                      amount: {
                        kind: "fixed",
                        expr: { dice: 1, dieSize: 6 },
                      },
                      timing: "end_of_next_turn",
                    },
                    {
                      kind: "apply_condition_if_target_size_at_most",
                      condition: "prone",
                      maxCreatureSize: "large",
                    },
                    { kind: "decrease_hit_point_maximum_by_damage_taken" },
                    {
                      kind: "decrease_hit_point_maximum_by_damage_taken",
                      damageType: "acid",
                    },
                    {
                      kind: "damage_of_chosen_resistance_type",
                      amount: {
                        kind: "fixed",
                        static: 7,
                        expr: { dice: 2, dieSize: 6 },
                      },
                    },
                    {
                      kind: "damage_with_alternative",
                      damageType: "piercing",
                      amount: {
                        kind: "fixed",
                        expr: { dice: 2, dieSize: 4 },
                      },
                      alternative: {
                        when: { kind: "source_is_bloodied" },
                        amount: {
                          kind: "fixed",
                          expr: { dice: 1, dieSize: 4 },
                        },
                      },
                    },
                    {
                      kind: "damage_with_alternative",
                      damageType: "bludgeoning",
                      amount: { kind: "fixed", static: 1 },
                      alternative: {
                        when: {
                          kind: "source_moved_straight_toward_target",
                          minimumMovementFeet: 20,
                        },
                        amount: { kind: "fixed", static: 2 },
                      },
                    },
                    {
                      kind: "apply_condition",
                      condition: "frightened",
                      expiresAt: { kind: "source_next_turn_start" },
                    },
                    {
                      kind: "apply_condition",
                      condition: "poisoned",
                      expiresAt: { kind: "target_next_turn_end" },
                      preventsHitPointRegain: true,
                    },
                    {
                      kind: "straight_movement_rider",
                      minimumMovementFeet: 20,
                      maxCreatureSize: "large",
                      condition: "prone",
                      extraDamage: {
                        damageType: "piercing",
                        amount: {
                          kind: "fixed",
                          expr: { dice: 1, dieSize: 6 },
                        },
                      },
                    },
                    {
                      kind: "straight_movement_rider",
                      minimumMovementFeet: 10,
                      maxCreatureSize: "huge",
                      condition: "prone",
                      extraDamage: {
                        damageType: "piercing",
                        amount: { kind: "fixed", static: 2 },
                      },
                    },
                    {
                      kind: "straight_movement_rider",
                      minimumMovementFeet: 30,
                      maxCreatureSize: "medium",
                      condition: "prone",
                      grantedAttackProcedureOrdinal: 3,
                    },
                    {
                      kind: "grapple_target",
                      escapeDc: 15,
                      maxCreatureSize: "large",
                      creatureLimit: 1,
                      conditionWhileGrappled: "restrained",
                      barredProcedureOrdinal: 3,
                    },
                    {
                      kind: "grapple_target",
                      escapeDc: 13,
                      creatureLimit: 2,
                      escapeCheckRollMode: "disadvantage",
                    },
                    {
                      kind: "grapple_target",
                      escapeDc: 13,
                      creatureLimit: 1,
                      preventsTeleportation: true,
                      smothering: {
                        replacesHitDamage: "attacker_may_choose",
                        sourceAttacks: "cannot_repeat_this_attack",
                        condition: "blinded",
                        suffocating: true,
                        turnStartDamage: {
                          damageType: "bludgeoning",
                          amount: {
                            kind: "fixed",
                            expr: { dice: 2, dieSize: 6, flat: 3 },
                            static: 10,
                          },
                        },
                        halvesDamageAndTargetTakesTheSame: true,
                      },
                    },
                    {
                      kind: "forced_movement",
                      direction: "straight_away_from_source",
                      distance: { kind: "up_to", feet: 15 },
                    },
                    {
                      kind: "forced_movement",
                      direction: "straight_toward_source",
                      distance: { kind: "exactly", feet: 5 },
                      maxCreatureSize: "medium",
                    },
                    {
                      kind: "next_attack_roll_disadvantage",
                      expiresAt: { kind: "target_next_turn_end" },
                    },
                    {
                      kind: "next_attack_roll_advantage",
                      appliesTo: "rolls_against_target",
                      expiresAt: { kind: "source_next_turn_start" },
                    },
                    {
                      kind: "prevent_reactions",
                      expiresAt: { kind: "source_next_turn_start" },
                    },
                    {
                      kind: "decrease_speed",
                      feet: 10,
                      expiresAt: { kind: "target_next_turn_end" },
                    },
                    {
                      kind: "start_burning",
                      flammableObjects: "not_worn_or_carried",
                    },
                    {
                      kind: "start_burning",
                      creaturesAreUnaffected: true,
                      flammableObjects: "not_worn_or_carried",
                    },
                    {
                      kind: "attach_to_target",
                      whileAttached: {
                        sourceAttacks: "cannot_repeat_this_attack",
                        turnStartDamage: {
                          damageType: "necrotic",
                          amount: {
                            kind: "fixed",
                            static: 5,
                            expr: { dice: 2, dieSize: 4 },
                          },
                        },
                      },
                      detach: {
                        sourceMovementFeet: 5,
                        action: { actor: "target_or_creature_within_5_feet" },
                      },
                    },
                    {
                      kind: "attach_to_target",
                      maxCreatureSize: "large",
                      whileAttached: {
                        sourceAttacks:
                          "repeats_this_attack_only_against_target",
                        targetCondition: "blinded",
                        halvesDamageAndTargetTakesTheSame: true,
                      },
                      detach: {
                        sourceMovementFeet: 5,
                        action: {
                          actor: "target_or_creature_within_5_feet",
                          check: { ability: "str", skill: "athletics", dc: 14 },
                        },
                      },
                    },
                    {
                      kind: "attach_to_target",
                      whileAttached: {
                        sourceAttacks: "attacks_only_target_with_advantage",
                        coversTarget: {
                          when: "attack_roll_had_advantage",
                          maxCreatureSize: "medium",
                          condition: "blinded",
                          suffocating: true,
                        },
                        sourceMovesOnlyWithTarget: true,
                      },
                      detach: {
                        sourceMovementFeet: 5,
                        action: {
                          actor: "target",
                          check: { ability: "str", skill: "athletics", dc: 13 },
                        },
                      },
                    },
                    {
                      kind: "target_saving_throw",
                      ability: "con",
                      dc: 10,
                      unaffectedCreatureTypes: ["undead"],
                      elvesAreUnaffected: true,
                      onFail: {
                        kind: "apply_condition",
                        condition: "paralyzed",
                        expiresAt: { kind: "target_next_turn_end" },
                      },
                    },
                    {
                      kind: "target_saving_throw",
                      ability: "wis",
                      dc: 13,
                      onFail: {
                        kind: "apply_condition",
                        condition: "frightened",
                        expiresAt: { kind: "source_next_turn_start" },
                      },
                    },
                    {
                      kind: "target_saving_throw",
                      ability: "con",
                      dc: 21,
                      onFail: {
                        kind: "apply_condition_until_end_turn_save",
                        condition: "poisoned",
                        repeatsSaveAt: { kind: "target_each_turn_end" },
                        duration: { amount: 1, unit: "minute" },
                        whileAffected: {
                          preventsHitPointRegain: true,
                          turnStartDamage: {
                            damageType: "poison",
                            amount: {
                              kind: "fixed",
                              expr: { dice: 6, dieSize: 6 },
                              static: 21,
                            },
                          },
                        },
                      },
                    },
                    {
                      kind: "target_saving_throw",
                      ability: "con",
                      dc: 12,
                      onFail: {
                        kind: "receive_wound",
                        wound: "infernal",
                        onePerCreature: true,
                        duration: { amount: 1, unit: "minute" },
                        turnStartHitPointLoss: {
                          kind: "fixed",
                          expr: { dice: 1, dieSize: 10 },
                          static: 5,
                        },
                        closesOnSpellHealing: true,
                        stanch: {
                          cost: "action",
                          actor: "target_or_creature_within_5_feet",
                          ability: "wis",
                          skill: "medicine",
                          dc: 12,
                        },
                      },
                    },
                    {
                      kind: "target_saving_throw",
                      ability: "con",
                      dc: 12,
                      onFail: {
                        kind: "apply_condition_until_repeated_save",
                        condition: "restrained",
                        repeatsSaveAt: { kind: "target_next_turn_end" },
                        onSecondFailure: {
                          condition: "petrified",
                          duration: { amount: 24, unit: "hour" },
                        },
                      },
                      onFailByFiveOrMore: {
                        kind: "apply_condition_for_duration",
                        condition: "poisoned",
                        duration: { amount: 1, unit: "minute" },
                        whileAffected: {
                          condition: "unconscious",
                          endsEarlyOn: "any_damage",
                        },
                      },
                    },
                    {
                      kind: "target_saving_throw",
                      ability: "con",
                      dc: 13,
                      onFail: {
                        kind: "apply_condition_until_timed_save",
                        condition: "poisoned",
                        repeatsSaveEvery: { amount: 24, unit: "hour" },
                        whileAffected: {
                          longRestKeepsHitPointMaximumReduced: true,
                        },
                        onSubsequentFailure: {
                          hitPointMaximumDecrease: {
                            kind: "fixed",
                            expr: { dice: 1, dieSize: 10 },
                            static: 5,
                          },
                        },
                      },
                    },
                    {
                      kind: "apply_condition_until_long_rest_save",
                      condition: "poisoned",
                      savesAt: { kind: "target_finishes_long_rest" },
                      ability: "con",
                      dc: 15,
                      onFail: {
                        kind: "decrease_hit_point_maximum",
                        hitPointMaximumDecrease: {
                          kind: "fixed",
                          expr: { dice: 1, dieSize: 8 },
                          static: 4,
                        },
                        lastsUntil: "condition_ends",
                      },
                    },
                    {
                      kind: "conditional_bonus_damage",
                      when: {
                        kind: "target_creature_type",
                        types: ["undead", "construct"],
                      },
                      damageType: "radiant",
                      amount: { kind: "fixed", static: 2 },
                    },
                    {
                      kind: "conditional_bonus_damage",
                      when: { kind: "attack_roll_had_advantage" },
                      damageType: "cold",
                      amount: { kind: "fixed", static: 1 },
                    },
                    {
                      kind: "conditional_bonus_damage",
                      when: { kind: "attack_roll_had_advantage" },
                      damageType: "force",
                      amount: {
                        kind: "fixed",
                        expr: { dice: 1, dieSize: 4 },
                      },
                    },
                    {
                      kind: "conditional_bonus_damage",
                      when: { kind: "attack_roll_had_advantage" },
                      damageType: "lightning",
                      amount: {
                        kind: "threshold_tiers",
                        axis: "slot",
                        base: { dice: 1, dieSize: 4 },
                        tiers: [
                          {
                            atLevel: 5,
                            override: { dice: 2 },
                          },
                        ],
                      },
                    },
                  ],
                },
              ],
              saves: [
                {
                  name: "Focused Pulse",
                  ability: "con",
                  dc: { kind: "caster_spell_save_dc" },
                  target: { kind: "one_creature_in_range", rangeFeet: 30 },
                  onFail: {
                    kind: "damage",
                    damageType: "force",
                    amount: {
                      kind: "fixed",
                      expr: { dice: 1, dieSize: 8 },
                    },
                  },
                  onSuccess: { kind: "none" },
                },
              ],
              supports: [
                {
                  name: "Guard Self",
                  target: "self",
                  effect: { kind: "none" },
                },
                {
                  name: "Guard Ally",
                  target: "ally_in_range",
                  rangeFeet: 30,
                  multiattackCount: { kind: "literal", value: 1 },
                  effect: {
                    kind: "apply_condition",
                    condition: "charmed",
                    duration: "spell_duration",
                  },
                },
              ],
              actionOptions: [
                {
                  name: "Mobile Option",
                  options: ["dash", "disengage"],
                },
              ],
              specials: [
                {
                  name: "Constant Warning",
                  description:
                    "Synthetic authored prose retained without executable mechanics.",
                },
                {
                  name: "Daily Warning",
                  description:
                    "Synthetic authored prose with a daily usage limit.",
                  limitedUse: { kind: "daily", uses: 2 },
                },
                {
                  name: "Volatile Warning",
                  description:
                    "Synthetic authored prose with a recharge usage limit.",
                  limitedUse: { kind: "recharge", minimumRoll: 5 },
                },
              ],
            },
            bonusActions: {
              supports: [
                {
                  name: "Quick Guard",
                  target: "self",
                  effect: { kind: "none" },
                },
              ],
            },
            reactions: {
              specials: [
                {
                  name: "Restored Warning",
                  description:
                    "Synthetic authored reaction prose restored after a rest.",
                  limitedUse: { kind: "recharge_after_rest" },
                },
              ],
            },
          },
        },
      },
    });

    const trace = traceUnit(unit);
    const requireNode = (labelFragment: string): TraceNode => {
      const node = trace.nodes.find((candidate) =>
        candidate.label.includes(labelFragment),
      );
      expect(
        node,
        `Missing trace node containing ${labelFragment}`,
      ).toBeDefined();
      if (node === undefined) {
        throw new Error(`Missing trace node containing ${labelFragment}`);
      }
      return node;
    };
    const companion = requireNode("companion\nDraconic Spirit");
    const syntheticRoutine = requireNode(
      "direct_apply [action 1: Synthetic Routine]\nmultiattack: 1× Fixed Claw + 1× Guard Ally + 1× Mobile Option",
    );
    const emptyTouch = requireNode(
      "attack_roll [action 1: Empty Touch]\nmelee (+3)",
    );
    const fixedClaw = requireNode(
      "attack_roll [action 2: Fixed Claw]\nmelee (+5)\nAdvantage when first_round_of_combat\nmultiattack ×1",
    );
    const fixedClawHitWindow = requireNode("on_hit_window");
    const focusedPulse = requireNode(
      "save_gate [action 1: Focused Pulse]\nCON save\nDC: caster spell save DC\ntarget: one creature within 30 ft.",
    );
    const focusedPulseDamage = requireNode("damage: 1d8 force");
    const fixedDeferredForce = requireNode(
      "damage (deferred: end_of_next_turn): 4 force",
    );
    const fixedColdDamage = requireNode("damage: 3 cold");
    const fixedDeferredThunder = requireNode(
      "damage (deferred: end_of_next_turn): 1d6 thunder",
    );
    const fixedProne = requireNode(
      "apply_condition_if_target_size_at_most\nprone\ntarget size <= large",
    );
    const fixedHitPointMaximumDecrease = requireNode(
      "decrease_hit_point_maximum_by_damage_taken\nHit Point maximum -= damage taken",
    );
    const specialDamageEffects = [
      "decrease_hit_point_maximum_by_damage_taken\nHit Point maximum -= acid damage taken",
      "damage_of_chosen_resistance_type\n2d6 of the chosen Resistance's type",
    ].map(requireNode);
    const timedConditions = [
      "apply_condition\nfrightened\nuntil source_next_turn_start",
      "apply_condition\npoisoned\nuntil target_next_turn_end\ncan't regain Hit Points",
    ].map(requireNode);
    const alternativeDamages = [
      "damage_with_alternative\n2d4 piercing\nor 1d4 if source_is_bloodied",
      "damage_with_alternative\n1 bludgeoning\nor 2 if source_moved_straight_toward_target 20+ feet",
    ].map(requireNode);
    const straightMovementRiders = [
      "straight_movement_rider\nprone\nextra 1d6 piercing\ntarget size <= large, moved 20+ feet straight toward it",
      "straight_movement_rider\nprone\nextra 2 piercing\ntarget size <= huge, moved 10+ feet straight toward it",
      "straight_movement_rider\nprone\nthen procedure 3 against it\ntarget size <= medium, moved 30+ feet straight toward it",
    ].map(requireNode);
    const grapples = [
      "grapple_target\nescape DC 15\ntarget size <= large\nholds up to 1\nrestrained while grappled\nnot targetable by procedure 3",
      "grapple_target\nescape DC 13 with disadvantage\nholds up to 2",
      SMOTHERING_GRAPPLE_LABEL,
    ].map(requireNode);
    const movementsAndSaves = [
      "forced_movement\nup_to 15 feet straight_away_from_source",
      "forced_movement\nexactly 5 feet straight_toward_source\ntarget size <= medium",
      "next_attack_roll_disadvantage\nuntil target_next_turn_end",
      "next_attack_roll_advantage\nrolls_against_target\nuntil source_next_turn_start",
      "prevent_reactions\nuntil source_next_turn_start",
      "decrease_speed\n-10 feet\nuntil target_next_turn_end",
      "start_burning\nflammable objects: not_worn_or_carried",
      "start_burning\ncreatures: unaffected\nflammable objects: not_worn_or_carried",
      "attach_to_target\nattached creature: cannot_repeat_this_attack\ntarget takes 2d4 necrotic at each of the attached creature's turn starts\ndetaches with 5 feet of movement, or an action by target_or_creature_within_5_feet",
      "attach_to_target\ntarget size <= large\nattached creature: repeats_this_attack_only_against_target\ntarget: blinded\ndamage halved, target takes the same\ndetaches with 5 feet of movement, or an action by target_or_creature_within_5_feet (str athletics DC 14)",
      "attach_to_target\nattached creature: attacks_only_target_with_advantage\ncovers a target of size <= medium when attack_roll_had_advantage: blinded, suffocating\nSpeed 0, moves with the target\ndetaches with 5 feet of movement, or an action by target (str athletics DC 13)",
      "target_saving_throw\ncon DC 10\nnot affected: undead/elf\non failure paralyzed until target_next_turn_end",
      "target_saving_throw\nwis DC 13\non failure frightened until source_next_turn_start",
      "target_saving_throw\ncon DC 21\non failure poisoned until a save at target_each_turn_end, at most 1 minute, with no Hit Point regain and poison damage at each turn's start",
      "target_saving_throw\ncon DC 12\non failure one infernal wound for 1 minute, or until a spell restores Hit Points or an action stanches it (wis medicine DC 12), with 1d10 Hit Points lost at each turn's start",
      "target_saving_throw\ncon DC 12\non failure restrained until a save at target_next_turn_end, then petrified for 24 hour\non failure by 5 or more poisoned for 1 minute, with unconscious until any_damage",
      "target_saving_throw\ncon DC 13\non failure poisoned until a save every 24 hour, with a Hit Point maximum no Long Rest restores; on each later failure Hit Point maximum decreases by 1d10",
      "apply_condition_until_long_rest_save\npoisoned until a save at target_finishes_long_rest (con DC 15)\non failure Hit Point maximum decreases by 1d8 until condition_ends",
    ].map(requireNode);
    const fixedRadiantBonus = requireNode(
      "conditional_bonus_damage\ntarget type: undead/construct\n2 radiant",
    );
    const fixedColdAdvantageBonus = requireNode(
      "conditional_bonus_damage\nattack_roll_had_advantage\n1 cold",
    );
    const fixedForceAdvantageBonus = requireNode(
      "conditional_bonus_damage\nattack_roll_had_advantage\n1d4 force",
    );
    const fixedLightningAdvantageBonus = requireNode(
      "conditional_bonus_damage\nattack_roll_had_advantage\n1d4 (tiered by slot level) lightning",
    );
    const fixedLightningScaling = requireNode(
      "scale_die_count\naxis=slot\ntiers: L5:2d4",
    );
    const fixedClawEffects = [
      fixedDeferredForce,
      fixedColdDamage,
      fixedDeferredThunder,
      fixedProne,
      fixedHitPointMaximumDecrease,
      ...specialDamageEffects,
      ...alternativeDamages,
      ...timedConditions,
      ...straightMovementRiders,
      ...grapples,
      ...movementsAndSaves,
      fixedRadiantBonus,
      fixedColdAdvantageBonus,
      fixedForceAdvantageBonus,
      fixedLightningAdvantageBonus,
    ];
    const guardSelf = requireNode(
      "direct_apply [action 1: Guard Self]\ntarget: self",
    );
    const guardAlly = requireNode(
      "direct_apply [action 2: Guard Ally]\ntarget: ally_in_range (30 ft)\nmultiattack ×1",
    );
    const guardAllyCondition = requireNode(
      "apply_condition\ncharmed\nuntil: spell_duration",
    );
    const mobileOption = requireNode(
      "action_option [action 1: Mobile Option]\ndash or disengage",
    );
    const quickGuard = requireNode(
      "direct_apply [bonus_action 1: Quick Guard]\ntarget: self",
    );
    const constantWarning = requireNode(
      "text_only [action 1: Constant Warning]\nlimited use: none\nSynthetic authored prose retained without executable mechanics.",
    );
    const dailyWarning = requireNode(
      "text_only [action 2: Daily Warning]\nlimited use: 2/day\nSynthetic authored prose with a daily usage limit.",
    );
    const volatileWarning = requireNode(
      "text_only [action 3: Volatile Warning]\nlimited use: recharge 5–6\nSynthetic authored prose with a recharge usage limit.",
    );
    const restoredWarning = requireNode(
      "text_only [reaction 1: Restored Warning]\nlimited use: recharge after rest\nSynthetic authored reaction prose restored after a rest.",
    );
    const procedureOwnerId = trace.edges.find(
      (edge) => edge.to === syntheticRoutine.id && edge.relation === "grants",
    )?.from;
    expect(procedureOwnerId).toBeDefined();
    if (procedureOwnerId === undefined) {
      throw new Error("Missing spawned-creature procedure owner");
    }
    expect(fixedClawHitWindow).toEqual({
      id: fixedClawHitWindow.id,
      category: "window",
      atomKind: "on_hit_window",
      label: "on_hit_window",
    });
    expect(focusedPulseDamage).toEqual({
      id: focusedPulseDamage.id,
      category: "effect",
      atomKind: "damage",
      label: "damage: 1d8 force",
    });
    expect(guardSelf).toEqual({
      id: guardSelf.id,
      category: "procedure",
      atomKind: "direct_apply",
      label: "direct_apply [action 1: Guard Self]\ntarget: self",
    });
    expect(mobileOption).toEqual({
      id: mobileOption.id,
      category: "procedure",
      atomKind: "action_option",
      label: "action_option [action 1: Mobile Option]\ndash or disengage",
    });
    expect(fixedLightningScaling).toEqual({
      id: fixedLightningScaling.id,
      category: "scaling",
      atomKind: "scale_die_count",
      label: "scale_die_count\naxis=slot\ntiers: L5:2d4",
    });
    expect(
      fixedClawEffects.map(({ category, atomKind, label }) => ({
        category,
        atomKind,
        label,
      })),
    ).toEqual([
      {
        category: "effect",
        atomKind: "damage",
        label: "damage (deferred: end_of_next_turn): 4 force",
      },
      {
        category: "effect",
        atomKind: "damage",
        label: "damage: 3 cold",
      },
      {
        category: "effect",
        atomKind: "damage",
        label: "damage (deferred: end_of_next_turn): 1d6 thunder",
      },
      {
        category: "effect",
        atomKind: "apply_condition_if_target_size_at_most",
        label:
          "apply_condition_if_target_size_at_most\nprone\ntarget size <= large",
      },
      {
        category: "effect",
        atomKind: "decrease_hit_point_maximum_by_damage_taken",
        label:
          "decrease_hit_point_maximum_by_damage_taken\nHit Point maximum -= damage taken",
      },
      {
        category: "effect",
        atomKind: "decrease_hit_point_maximum_by_damage_taken",
        label:
          "decrease_hit_point_maximum_by_damage_taken\nHit Point maximum -= acid damage taken",
      },
      {
        category: "effect",
        atomKind: "damage_of_chosen_resistance_type",
        label:
          "damage_of_chosen_resistance_type\n2d6 of the chosen Resistance's type",
      },
      {
        category: "effect",
        atomKind: "damage_with_alternative",
        label:
          "damage_with_alternative\n2d4 piercing\nor 1d4 if source_is_bloodied",
      },
      {
        category: "effect",
        atomKind: "damage_with_alternative",
        label:
          "damage_with_alternative\n1 bludgeoning\nor 2 if source_moved_straight_toward_target 20+ feet",
      },
      {
        category: "effect",
        atomKind: "apply_condition",
        label: "apply_condition\nfrightened\nuntil source_next_turn_start",
      },
      {
        category: "effect",
        atomKind: "apply_condition",
        label:
          "apply_condition\npoisoned\nuntil target_next_turn_end\ncan't regain Hit Points",
      },
      {
        category: "effect",
        atomKind: "straight_movement_rider",
        label:
          "straight_movement_rider\nprone\nextra 1d6 piercing\ntarget size <= large, moved 20+ feet straight toward it",
      },
      {
        category: "effect",
        atomKind: "straight_movement_rider",
        label:
          "straight_movement_rider\nprone\nextra 2 piercing\ntarget size <= huge, moved 10+ feet straight toward it",
      },
      {
        category: "effect",
        atomKind: "straight_movement_rider",
        label:
          "straight_movement_rider\nprone\nthen procedure 3 against it\ntarget size <= medium, moved 30+ feet straight toward it",
      },
      {
        category: "effect",
        atomKind: "grapple_target",
        label:
          "grapple_target\nescape DC 15\ntarget size <= large\nholds up to 1\nrestrained while grappled\nnot targetable by procedure 3",
      },
      {
        category: "effect",
        atomKind: "grapple_target",
        label: "grapple_target\nescape DC 13 with disadvantage\nholds up to 2",
      },
      {
        category: "effect",
        atomKind: "grapple_target",
        label: SMOTHERING_GRAPPLE_LABEL,
      },
      {
        category: "effect",
        atomKind: "forced_movement",
        label: "forced_movement\nup_to 15 feet straight_away_from_source",
      },
      {
        category: "effect",
        atomKind: "forced_movement",
        label:
          "forced_movement\nexactly 5 feet straight_toward_source\ntarget size <= medium",
      },
      {
        category: "effect",
        atomKind: "next_attack_roll_disadvantage",
        label: "next_attack_roll_disadvantage\nuntil target_next_turn_end",
      },
      {
        category: "effect",
        atomKind: "next_attack_roll_advantage",
        label:
          "next_attack_roll_advantage\nrolls_against_target\nuntil source_next_turn_start",
      },
      {
        category: "effect",
        atomKind: "prevent_reactions",
        label: "prevent_reactions\nuntil source_next_turn_start",
      },
      {
        category: "effect",
        atomKind: "decrease_speed",
        label: "decrease_speed\n-10 feet\nuntil target_next_turn_end",
      },
      {
        category: "effect",
        atomKind: "start_burning",
        label: "start_burning\nflammable objects: not_worn_or_carried",
      },
      {
        category: "effect",
        atomKind: "start_burning",
        label:
          "start_burning\ncreatures: unaffected\nflammable objects: not_worn_or_carried",
      },
      {
        category: "effect",
        atomKind: "attach_to_target",
        label:
          "attach_to_target\nattached creature: cannot_repeat_this_attack\ntarget takes 2d4 necrotic at each of the attached creature's turn starts\ndetaches with 5 feet of movement, or an action by target_or_creature_within_5_feet",
      },
      {
        category: "effect",
        atomKind: "attach_to_target",
        label:
          "attach_to_target\ntarget size <= large\nattached creature: repeats_this_attack_only_against_target\ntarget: blinded\ndamage halved, target takes the same\ndetaches with 5 feet of movement, or an action by target_or_creature_within_5_feet (str athletics DC 14)",
      },
      {
        category: "effect",
        atomKind: "attach_to_target",
        label:
          "attach_to_target\nattached creature: attacks_only_target_with_advantage\ncovers a target of size <= medium when attack_roll_had_advantage: blinded, suffocating\nSpeed 0, moves with the target\ndetaches with 5 feet of movement, or an action by target (str athletics DC 13)",
      },
      {
        category: "effect",
        atomKind: "target_saving_throw",
        label:
          "target_saving_throw\ncon DC 10\nnot affected: undead/elf\non failure paralyzed until target_next_turn_end",
      },
      {
        category: "effect",
        atomKind: "target_saving_throw",
        label:
          "target_saving_throw\nwis DC 13\non failure frightened until source_next_turn_start",
      },
      {
        category: "effect",
        atomKind: "target_saving_throw",
        label:
          "target_saving_throw\ncon DC 21\non failure poisoned until a save at target_each_turn_end, at most 1 minute, with no Hit Point regain and poison damage at each turn's start",
      },
      {
        category: "effect",
        atomKind: "target_saving_throw",
        label:
          "target_saving_throw\ncon DC 12\non failure one infernal wound for 1 minute, or until a spell restores Hit Points or an action stanches it (wis medicine DC 12), with 1d10 Hit Points lost at each turn's start",
      },
      {
        category: "effect",
        atomKind: "target_saving_throw",
        label:
          "target_saving_throw\ncon DC 12\non failure restrained until a save at target_next_turn_end, then petrified for 24 hour\non failure by 5 or more poisoned for 1 minute, with unconscious until any_damage",
      },
      {
        category: "effect",
        atomKind: "target_saving_throw",
        label:
          "target_saving_throw\ncon DC 13\non failure poisoned until a save every 24 hour, with a Hit Point maximum no Long Rest restores; on each later failure Hit Point maximum decreases by 1d10",
      },
      {
        category: "effect",
        atomKind: "apply_condition_until_long_rest_save",
        label:
          "apply_condition_until_long_rest_save\npoisoned until a save at target_finishes_long_rest (con DC 15)\non failure Hit Point maximum decreases by 1d8 until condition_ends",
      },
      {
        category: "effect",
        atomKind: "conditional_bonus_damage",
        label:
          "conditional_bonus_damage\ntarget type: undead/construct\n2 radiant",
      },
      {
        category: "effect",
        atomKind: "conditional_bonus_damage",
        label: "conditional_bonus_damage\nattack_roll_had_advantage\n1 cold",
      },
      {
        category: "effect",
        atomKind: "conditional_bonus_damage",
        label: "conditional_bonus_damage\nattack_roll_had_advantage\n1d4 force",
      },
      {
        category: "effect",
        atomKind: "conditional_bonus_damage",
        label:
          "conditional_bonus_damage\nattack_roll_had_advantage\n1d4 (tiered by slot level) lightning",
      },
    ]);
    expect(
      [constantWarning, dailyWarning, volatileWarning, restoredWarning].map(
        ({ category, atomKind, label }) => ({ category, atomKind, label }),
      ),
    ).toEqual([
      {
        category: "hole",
        atomKind: "text_only_special_action",
        label:
          "text_only [action 1: Constant Warning]\nlimited use: none\nSynthetic authored prose retained without executable mechanics.",
      },
      {
        category: "hole",
        atomKind: "text_only_special_action",
        label:
          "text_only [action 2: Daily Warning]\nlimited use: 2/day\nSynthetic authored prose with a daily usage limit.",
      },
      {
        category: "hole",
        atomKind: "text_only_special_action",
        label:
          "text_only [action 3: Volatile Warning]\nlimited use: recharge 5–6\nSynthetic authored prose with a recharge usage limit.",
      },
      {
        category: "hole",
        atomKind: "text_only_special_action",
        label:
          "text_only [reaction 1: Restored Warning]\nlimited use: recharge after rest\nSynthetic authored reaction prose restored after a rest.",
      },
    ]);

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "direct_apply",
          label:
            "direct_apply [action 1: Synthetic Routine]\nmultiattack: 1× Fixed Claw + 1× Guard Ally + 1× Mobile Option",
        }),
        expect.objectContaining({
          atomKind: "attack_roll",
          label: "attack_roll [action 1: Empty Touch]\nmelee (+3)",
        }),
        expect.objectContaining({
          atomKind: "attack_roll",
          label:
            "attack_roll [action 2: Fixed Claw]\nmelee (+5)\nAdvantage when first_round_of_combat\nmultiattack ×1",
        }),
        expect.objectContaining({
          atomKind: "damage",
          label: "damage (deferred: end_of_next_turn): 4 force",
        }),
        expect.objectContaining({
          atomKind: "damage",
          label: "damage: 3 cold",
        }),
        expect.objectContaining({
          atomKind: "damage",
          label: "damage (deferred: end_of_next_turn): 1d6 thunder",
        }),
        expect.objectContaining({
          atomKind: "apply_condition_if_target_size_at_most",
          label:
            "apply_condition_if_target_size_at_most\nprone\ntarget size <= large",
        }),
        expect.objectContaining({
          atomKind: "conditional_bonus_damage",
          label:
            "conditional_bonus_damage\ntarget type: undead/construct\n2 radiant",
        }),
        expect.objectContaining({
          atomKind: "conditional_bonus_damage",
          label: "conditional_bonus_damage\nattack_roll_had_advantage\n1 cold",
        }),
        expect.objectContaining({
          atomKind: "conditional_bonus_damage",
          label:
            "conditional_bonus_damage\nattack_roll_had_advantage\n1d4 force",
        }),
        expect.objectContaining({
          atomKind: "conditional_bonus_damage",
          label:
            "conditional_bonus_damage\nattack_roll_had_advantage\n1d4 (tiered by slot level) lightning",
        }),
        expect.objectContaining({
          atomKind: "scale_die_count",
          label: "scale_die_count\naxis=slot\ntiers: L5:2d4",
        }),
        expect.objectContaining({
          atomKind: "save_gate",
          label:
            "save_gate [action 1: Focused Pulse]\nCON save\nDC: caster spell save DC\ntarget: one creature within 30 ft.",
        }),
        expect.objectContaining({
          atomKind: "direct_apply",
          label:
            "direct_apply [action 2: Guard Ally]\ntarget: ally_in_range (30 ft)\nmultiattack ×1",
        }),
        expect.objectContaining({
          atomKind: "apply_condition",
          label: "apply_condition\ncharmed\nuntil: spell_duration",
        }),
        expect.objectContaining({
          atomKind: "direct_apply",
          label: "direct_apply [bonus_action 1: Quick Guard]\ntarget: self",
        }),
      ]),
    );
    expect(
      trace.edges.filter(
        (edge) =>
          edge.from === focusedPulse.id && edge.relation === "branches_on_save",
      ),
    ).toEqual([
      {
        from: focusedPulse.id,
        to: focusedPulseDamage.id,
        relation: "branches_on_save",
      },
    ]);
    expect(
      trace.edges.some(
        (edge) =>
          edge.from === emptyTouch.id && edge.relation === "opens_window",
      ),
    ).toBe(false);
    expect(
      trace.edges.some(
        (edge) => edge.from === guardSelf.id && edge.relation === "grants",
      ),
    ).toBe(false);
    expect(
      trace.edges.some(
        (edge) => edge.from === quickGuard.id && edge.relation === "grants",
      ),
    ).toBe(false);
    expect(trace.edges).toEqual(
      expect.arrayContaining([
        {
          from: emptyTouch.id,
          to: companion.id,
          relation: "attaches_to",
        },
        {
          from: fixedClaw.id,
          to: companion.id,
          relation: "attaches_to",
        },
        {
          from: fixedClaw.id,
          to: fixedClawHitWindow.id,
          relation: "opens_window",
        },
        ...fixedClawEffects.flatMap((effect) => [
          {
            from: fixedClawHitWindow.id,
            to: effect.id,
            relation: "grants",
          },
          {
            from: effect.id,
            to: companion.id,
            relation: "attaches_to",
          },
        ]),
        {
          from: fixedLightningScaling.id,
          to: fixedLightningAdvantageBonus.id,
          relation: "modifies",
        },
        {
          from: focusedPulse.id,
          to: companion.id,
          relation: "attaches_to",
        },
        {
          from: guardSelf.id,
          to: companion.id,
          relation: "attaches_to",
        },
        {
          from: guardAlly.id,
          to: companion.id,
          relation: "attaches_to",
        },
        {
          from: guardAlly.id,
          to: guardAllyCondition.id,
          relation: "grants",
        },
        {
          from: guardAllyCondition.id,
          to: companion.id,
          relation: "attaches_to",
        },
        {
          from: mobileOption.id,
          to: companion.id,
          relation: "available_to",
        },
        {
          from: syntheticRoutine.id,
          to: companion.id,
          relation: "attaches_to",
        },
        {
          from: quickGuard.id,
          to: companion.id,
          relation: "attaches_to",
        },
        ...[
          constantWarning,
          dailyWarning,
          volatileWarning,
          restoredWarning,
        ].flatMap((special) => [
          {
            from: procedureOwnerId,
            to: special.id,
            relation: "retains",
          },
          {
            from: special.id,
            to: companion.id,
            relation: "attaches_to",
          },
        ]),
      ]),
    );
  });

  test("traces authored text-only and legendary procedures in source order", () => {
    const statBlock = decodeStatBlockRecordSync({
      ...goblinWarriorInput,
      id: "synthetic_legendary_trace_stat_block",
      name: "Synthetic Legendary Trace Creature",
      provenance: {
        kind: "synthetic-test",
        section: "Synthetic Tests/Legendary Trace",
      },
      statBlock: {
        ...goblinWarriorInput.statBlock,
        actions: [
          ...goblinWarriorInput.statBlock.actions,
          {
            kind: "textOnly",
            procedureOrdinal: 3,
            name: "Unmodeled Roar",
            description: "A synthetic procedure retained for presentation.",
            reason: "unsupported_procedure_family",
            resourceRefs: { kind: "none" },
          },
        ],
        legendaryActions: {
          uses: { kind: "fixed", uses: 2 },
          entries: [
            {
              ...goblinWarriorInput.statBlock.actions[0],
              procedureOrdinal: 1,
            },
          ],
        },
      },
    });

    const trace = traceStatBlock(statBlock);
    const labels = trace.nodes.map((node) => node.label);

    expect(labels).toEqual(
      expect.arrayContaining([
        expect.stringContaining("text_only [action 3: Unmodeled Roar]"),
        expect.stringContaining("attack_roll [legendary_action 1: Scimitar]"),
      ]),
    );
    expect(
      labels.some((label) =>
        label.includes("text_only [action 3: Unmodeled Roar]"),
      ),
    ).toBe(true);
    expect(
      labels.findIndex((label) =>
        label.includes("text_only [action 3: Unmodeled Roar]"),
      ),
    ).toBeLessThan(
      labels.findIndex((label) =>
        label.includes("attack_roll [legendary_action 1: Scimitar]"),
      ),
    );
    expect(
      trace.nodes.find(
        (node) => node.atomKind === "text_only_unsupported_procedure_family",
      )?.category,
    ).toBe("hole");
  });

  test("labels an attack damage rider's conditions beside its trigger", () => {
    const attackRollLabel = (input: unknown) =>
      traceUnit(decodeUnitRecordSync(input)).nodes.find(
        (node) => node.atomKind === "attack_roll",
      )?.label;

    expect(attackRollLabel(rogueSneakAttackInput)).toContain(
      "\n(advantage_or_non_incapacitated_ally_within_5ft_of_target_without_disadvantage)",
    );
    expect(attackRollLabel(barbarianFrenzyInput)).toContain(
      "\n(rage_active_and_reckless_attack_used_this_turn, first_target_hit_this_turn)",
    );
  });

  test("labels an attack damage rider whose damage type is chosen at the hit", () => {
    const { eligibility: _eligibility, ...mechanics } =
      rogueSneakAttackInput.mechanics;
    const trace = traceUnit(
      decodeUnitRecordSync({
        ...rogueSneakAttackInput,
        id: "synthetic_chosen_type_rider",
        name: "Synthetic Chosen Type Rider",
        provenance: {
          kind: "synthetic-test",
          section: "Synthetic Tests/Chosen Type Rider",
        },
        mechanics: {
          ...mechanics,
          effect: {
            ...mechanics.effect,
            damageType: {
              kind: "choose_one_from",
              options: ["necrotic", "radiant"],
            },
          },
        },
      }),
    );
    expect(
      trace.nodes.find((node) => node.atomKind === "attack_roll")?.label,
    ).not.toContain("advantage_or_non_incapacitated");
    expect(
      trace.nodes.find((node) => node.atomKind === "damage")?.label,
    ).toContain("type chosen from necrotic | radiant");
  });

  test("traces an acquisition choice option whose mechanics are an on-hit rider", () => {
    const trace = traceUnit(
      decodeUnitRecordSync({
        id: "synthetic_chosen_feature",
        kind: "class_feature",
        name: "Synthetic Chosen Feature",
        className: "cleric",
        acquiredAtLevel: 7,
        provenance: {
          kind: "synthetic-test",
          section: "Synthetic Tests/Chosen Feature Option",
        },
        mechanics: {
          family: "class_feature_acquisition_choice",
          choiceKey: "synthetic_chosen_feature",
          timing: "class_feature_acquisition",
          options: [
            {
              id: "synthetic_strike",
              displayName: "Synthetic Strike",
              mechanics: rogueSneakAttackInput.mechanics,
            },
            {
              id: "synthetic_study",
              displayName: "Synthetic Study",
              mechanics: { family: "passive", grants: [] },
            },
          ],
        },
      }),
    );
    expect(trace.edges).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ relation: "synthetic_strike" }),
        expect.objectContaining({ relation: "synthetic_study" }),
      ]),
    );
    expect(
      trace.nodes.find((node) => node.atomKind === "damage")?.label,
    ).toContain("same_as_attack");
  });

  test("traces transfer mechanics retained inside a mark attachment hole", () => {
    const trace = traceUnit(decodeUnitRecordSync(huntersMarkInput));

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ atomKind: "mark_target" }),
        expect.objectContaining({ atomKind: "transfer_mark" }),
        expect.objectContaining({ atomKind: "bonus_action_quota" }),
      ]),
    );
    expect(trace.edges).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ relation: "transfers_to" }),
      ]),
    );
  });

  test("traces every ongoing-effect shape offered by an effect-mode choice", () => {
    const phase = enlargeReduceInput.mechanics.phases[0];
    const unit = decodeUnitRecordSync({
      ...enlargeReduceInput,
      id: "synthetic_ongoing_effect_mode_shapes",
      name: "Synthetic Ongoing Effect Mode Shapes",
      provenance: {
        kind: "synthetic-test",
        section: "Synthetic Tests/Ongoing Effect Modes",
      },
      mechanics: {
        ...enlargeReduceInput.mechanics,
        phases: [
          {
            ...phase,
            onFail: {
              kind: "choose_effect_mode",
              label: "Synthetic ongoing effect shapes",
              options: [
                {
                  id: "synthetic_ongoing_shapes",
                  displayName: "Synthetic Ongoing Shapes",
                  effects: [
                    {
                      ...webInput.mechanics.operations[6].effect,
                      onFail: {
                        kind: "apply_condition",
                        condition: "prone",
                      },
                    },
                    {
                      kind: chillTouchInput.mechanics.phases[0].kind,
                      attackKind:
                        chillTouchInput.mechanics.phases[0].attackKind,
                      onHit: chillTouchInput.mechanics.phases[0].onHit,
                      onMiss: [
                        {
                          kind: "apply_condition",
                          condition: "prone",
                        },
                      ],
                    },
                    searingSmiteInput.mechanics.operations[0].effect,
                    barkskinInput.mechanics.operations[0].effect,
                    blinkInput.mechanics.operations[0].effect,
                  ],
                },
              ],
            },
          },
        ],
      },
    });

    const trace = traceUnit(unit);

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ atomKind: "ability_check_gate" }),
        expect.objectContaining({ atomKind: "attack_roll" }),
        expect.objectContaining({ atomKind: "composite_ongoing" }),
        expect.objectContaining({ atomKind: "modify_ac" }),
        expect.objectContaining({ atomKind: "random_table" }),
        expect.objectContaining({ atomKind: "table_result" }),
      ]),
    );
  });

  test("traces activation ability-check failures and nested random-table phases", () => {
    const directPhase = dispelMagicInput.mechanics.phases[0];
    const abilityCheckPhase = dispelMagicInput.mechanics.phases[1];
    const unit = decodeUnitRecordSync({
      ...dispelMagicInput,
      id: "synthetic_activation_random_table",
      name: "Synthetic Activation Random Table",
      provenance: {
        kind: "synthetic-test",
        section: "Synthetic Tests/Activation Random Table",
      },
      mechanics: {
        ...dispelMagicInput.mechanics,
        phases: [
          {
            ...abilityCheckPhase,
            onFail: {
              kind: "apply_condition",
              condition: "prone",
            },
          },
          {
            kind: "random_table",
            roll: { die: 2 },
            outcomes: [
              { min: 1, max: 1, label: "No nested phase" },
              {
                min: 2,
                max: 2,
                label: "Resolve nested phase",
                phases: [
                  {
                    ...directPhase,
                    effects: [
                      {
                        kind: "negate_triggering_spell",
                        maxSpellLevel: 3,
                      },
                      { kind: "reflect_triggering_spell" },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    });

    const trace = traceUnit(unit);

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ atomKind: "ability_check" }),
        expect.objectContaining({ atomKind: "apply_condition" }),
        expect.objectContaining({ atomKind: "random_table" }),
        expect.objectContaining({ atomKind: "table_result" }),
      ]),
    );
    expect(trace.edges).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ relation: "branches_on_completion" }),
        expect.objectContaining({ relation: "branches_on_roll" }),
      ]),
    );
  });

  test("renders Fighter class creation traits as class graph nodes", () => {
    const trace = traceUnit(decodeUnitRecordSync(classFighterInput));

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "class_saving_throw_proficiencies",
          label: "class_saving_throw_proficiencies\nstr, con",
        }),
        expect.objectContaining({
          atomKind: "class_weapon_proficiencies",
          label: "class_weapon_proficiencies\nsimple weapons, martial weapons",
        }),
        expect.objectContaining({
          atomKind: "class_tool_proficiencies",
          label: "class_tool_proficiencies\nnone",
        }),
        expect.objectContaining({
          atomKind: "class_armor_training",
          label: "class_armor_training\nlight, medium, heavy, shield",
        }),
      ]),
    );
  });

  test("traces Tactical Shift optional movement and Opportunity Attack policy", () => {
    const trace = traceUnit(decodeUnitRecordSync(fighterTacticalShiftInput));

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "bonus_action_healing_movement_rider",
          label: [
            "bonus_action_healing_movement_rider",
            "fighter_second_wind",
            "half_current_speed",
            "optional movement",
            "no Opportunity Attacks",
          ].join("\n"),
        }),
      ]),
    );
  });

  test("renders class-level Weapon Mastery choice counts without object coercion", () => {
    const trace = traceUnit(decodeUnitRecordSync(fighterWeaponMasteryInput));

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "class_weapon_mastery_choice",
          label: [
            "class_weapon_mastery_choice",
            "choose by class level: L1: 3, L4: 4, L10: 5, L16: 6",
            "class proficient weapons",
            "change 1 on long_rest",
          ].join("\n"),
        }),
      ]),
    );
  });

  test("renders fixed Weapon Mastery choice counts", () => {
    const trace = traceUnit(decodeUnitRecordSync(paladinWeaponMasteryInput));

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "class_weapon_mastery_choice",
          label: [
            "class_weapon_mastery_choice",
            "choose 2",
            "class proficient weapons",
            "change 2 on long_rest",
          ].join("\n"),
        }),
      ]),
    );
  });

  test("renders Dragon's Breath as a target-granted cone save gate", () => {
    const trace = traceUnit(decodeUnitRecordSync(dragonsBreathInput));

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "hole",
          label: expect.stringContaining("willing"),
        }),
        expect.objectContaining({
          atomKind: "action_window",
          label: "action_window\n(attached creature spends magic action)",
        }),
        expect.objectContaining({
          atomKind: "area",
          label: expect.stringContaining("origin: attached creature"),
        }),
        expect.objectContaining({
          atomKind: "save_gate",
          label: "save_gate\nDEX vs caster spell save DC",
        }),
      ]),
    );
  });

  test("preserves Phantasmal Force authored conditional damage in the trace", () => {
    const trace = traceUnit(decodeUnitRecordSync(phantasmalForceInput));
    const authoredConditionalMechanic = trace.nodes.find(
      (node) => node.atomKind === "authored_conditional_mechanic",
    );

    expect(authoredConditionalMechanic?.label).toContain("2d8 psychic damage");
    expect(authoredConditionalMechanic?.label).toContain("(non-executable)");
    expect(authoredConditionalMechanic?.label).not.toContain("(table-owned)");
    expect(authoredConditionalMechanic?.category).toBe("effect");
  });

  test("shows both ways to see through Major Image", () => {
    const trace = traceUnit(decodeUnitRecordSync(majorImageInput));
    const discernments = trace.nodes.filter(
      (node) => node.atomKind === "creature_discerns_illusion",
    );
    expect(discernments).toHaveLength(2);
    const labels = trace.nodes.map(({ label }) => label).join("\n");
    expect(labels).toContain("origin: visible point within 120 ft");
    expect(labels).toContain("physical interaction with attachment");
  });

  test("preserves camouflaged-area recognition as table-owned trace evidence", () => {
    const trace = traceUnit(decodeUnitRecordSync(spikeGrowthInput));
    const authoredConditionalMechanic = trace.nodes.find(
      (node) => node.atomKind === "authored_conditional_mechanic",
    );

    expect(authoredConditionalMechanic?.label).toBe(
      [
        "authored_conditional_mechanic",
        "camouflage: looks_natural",
        "eligible: unable_to_see_area_when_spell_cast",
        "search action",
        "WIS (perception or survival) vs caster spell save DC",
        "on success: recognize_hazardous_terrain",
        "before_entering_area",
        "(table-owned)",
      ].join("\n"),
    );
    expect(authoredConditionalMechanic?.category).toBe("resolution");
  });

  test("renders Flame Blade held-object lifecycle and active blade gates", () => {
    const trace = traceUnit(decodeUnitRecordSync(flameBladeInput));

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "spell_created_held_object",
          label: [
            "spell_created_held_object",
            "held by caster",
            "requires free_hand",
            "disappears when caster_lets_go",
            "re-evoke: bonus_action; requires free_hand",
          ].join("\n"),
        }),
        expect.objectContaining({
          atomKind: "ongoing_predicate",
          label: "ongoing_predicate\nspell-created held object active",
        }),
        expect.objectContaining({
          atomKind: "emit_bright_and_dim_illumination",
          label: "emit_bright_and_dim_illumination\nbright: 10 ft\ndim: +10 ft",
        }),
        expect.objectContaining({
          atomKind: "attack_roll",
          label: "attack_roll\nmelee_spell_attack",
        }),
      ]),
    );
  });

  test("renders Heat Metal object-contact and drop witness facts", () => {
    const trace = traceUnit(decodeUnitRecordSync(heatMetalInput));

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "object_contact_damage",
          label: expect.stringContaining(
            "table_witnessed_physical_contact_with_spell_object",
          ),
        }),
        expect.objectContaining({
          atomKind: "holding_or_wearing_save",
          label: expect.stringContaining(
            "table_witnessed_holding_or_wearing_spell_object",
          ),
        }),
        expect.objectContaining({
          atomKind: "drop_if_possible",
          label: expect.stringContaining("table_witnessed_drop_result"),
        }),
        expect.objectContaining({
          atomKind: "ongoing_predicate",
          label:
            "ongoing_predicate\ntable-witnessed attachment within spell range",
        }),
      ]),
    );
  });

  test("renders Haste's restricted action set and lethargy rider as typed facts", () => {
    const trace = traceUnit(decodeUnitRecordSync(hasteInput));

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "hole",
          label: expect.stringContaining("visibility: caster_can_see"),
        }),
        expect.objectContaining({
          atomKind: "restrict_action_set",
          label:
            "restrict_action_set\nallow only: attack (one attack only), dash, disengage, hide, utilize",
        }),
        expect.objectContaining({
          atomKind: "effect_end_target_state",
          label: "effect_end_target_state\nuntil: end_of_target_next_turn",
        }),
        expect.objectContaining({
          atomKind: "apply_condition",
          label: "apply_condition\nincapacitated",
        }),
        expect.objectContaining({
          atomKind: "set_speed",
          label: "set_speed\n= 0 ft",
        }),
      ]),
    );
  });

  test("renders Warding Bond linked-bond lifecycle facts as executable trace atoms", () => {
    const trace = traceUnit(decodeUnitRecordSync(wardingBondInput));

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "caster_target_bond",
          label: expect.stringContaining(
            "bond range: caster-target within 60 ft",
          ),
        }),
        expect.objectContaining({
          atomKind: "paired_worn_material_component",
          label: expect.stringContaining("platinum rings"),
        }),
        expect.objectContaining({
          atomKind: "ongoing_predicate",
          label: "ongoing_predicate\nattached bond within range",
        }),
        expect.objectContaining({
          atomKind: "grant_resistance",
          label: "grant_resistance\nall damage types",
        }),
        expect.objectContaining({
          atomKind: "share_damage_to_caster",
          label: "share_damage_to_caster\nsame_as_attached_damage_taken",
        }),
        expect.objectContaining({
          atomKind: "expire",
          label: expect.stringContaining("caster drops to 0 HP"),
        }),
        expect.objectContaining({
          atomKind: "expire",
          label: expect.stringContaining("attached bond exceeds range"),
        }),
        expect.objectContaining({
          atomKind: "expire",
          label: expect.stringContaining(
            "spell cast again on connected creature",
          ),
        }),
      ]),
    );
  });

  test("renders Magic Weapon's nonmagical weapon enhancement facts", () => {
    const trace = traceUnit(decodeUnitRecordSync(magicWeaponInput));

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "hole",
          label: expect.stringContaining("nonmagical weapon"),
        }),
        expect.objectContaining({
          atomKind: "hole",
          label: expect.stringContaining("filter: weapon, nonmagical"),
        }),
        expect.objectContaining({
          atomKind: "grant_weapon_attack_enhancement",
          label: [
            "grant_weapon_attack_enhancement",
            "magic weapon status",
            "+1 (slot tiers L3:2, L6:3) to attack rolls and damage rolls with attached weapon",
          ].join("\n"),
        }),
        expect.objectContaining({
          atomKind: "expire",
          label: expect.stringContaining("caster_recasts_spell"),
        }),
      ]),
    );
  });

  test("renders Locate Animals or Plants as nearest-kind location disclosure", () => {
    const trace = traceUnit(decodeUnitRecordSync(locateAnimalsOrPlantsInput));

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "locate_kind",
          label: [
            "locate_kind",
            "subjects: beast, plant_creature, nonmagical_plant",
            "closest within 26400 ft",
            "direction_and_distance",
          ].join("\n"),
        }),
      ]),
    );
  });

  test("renders Stone Shape's two stone subjects and the created object's limits", () => {
    const trace = traceUnit(decodeUnitRecordSync(stoneShapeInput));

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "shape_stone",
          label: [
            "shape_stone",
            "stone object: medium or smaller",
            "stone section: at most 5 ft in each dimension",
            "shape: caster_chosen",
            "created object: at most 2 hinges and 1 latch",
            "finer mechanical detail: impossible",
          ].join("\n"),
        }),
      ]),
    );
  });

  test("renders Locate Creature search criteria and exclusions", () => {
    const trace = traceUnit(decodeUnitRecordSync(locateCreatureInput));

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "creature_location_sense",
          label: [
            "creature_location_sense",
            "familiar_named_or_described_creature",
            "nearest creature kind seen within 30 ft (at_least_once)",
            "range: 1000 ft",
            "location: direction",
            "movement: direction_when_moving",
            "excludes: named_or_described_creature_in_different_form",
            "blocked_by: any_thickness_of_lead_direct_path",
          ].join("\n"),
        }),
      ]),
    );
  });

  test("renders Locate Object as object location and motion disclosure", () => {
    const trace = traceUnit(decodeUnitRecordSync(locateObjectInput));

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "object_location_sense",
          label: [
            "object_location_sense",
            "specific known object seen within 30 ft",
            "nearest particular_kind within 1000 ft",
            "direction_to_location_and_movement",
            "blocked_by: any_thickness_of_lead_direct_path",
          ].join("\n"),
        }),
      ]),
    );
  });

  test("renders Animal Messenger as a CR-gated Tiny Beast courier task", () => {
    const trace = traceUnit(decodeUnitRecordSync(animalMessengerInput));

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "hole",
          label: expect.stringContaining("creature size: exact tiny"),
        }),
        expect.objectContaining({
          atomKind: "save_gate",
          label: expect.stringContaining(
            "auto-success if target Challenge Rating != 0",
          ),
        }),
        expect.objectContaining({
          atomKind: "assign_courier_task",
          label: [
            "assign_courier_task",
            "messenger: target_beast",
            "destination: caster_specified_visited_location",
            "recipient: caster_specified_general_description",
            "message: 25 words; mimic_caster_communication",
            "travel: 25/50 miles per 24h",
            "on arrival: deliver_to_described_creature",
            "on expiry: message_lost_and_beast_returns_to_casting_location",
          ].join("\n"),
        }),
      ]),
    );
  });

  test("renders Arcanist's Magic Aura as target-gated magical identity masking", () => {
    const trace = traceUnit(decodeUnitRecordSync(arcanistsMagicAuraInput));

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "hole",
          label: expect.stringContaining("creature disposition: willing"),
        }),
        expect.objectContaining({
          atomKind: "hole",
          label: expect.stringContaining("not_worn_or_carried"),
        }),
        expect.objectContaining({
          atomKind: "magical_identity_mask",
          label: [
            "magical_identity_mask",
            "creature: other_than_actual_type",
            "treated by: spells_and_magical_effects",
            "object aura: nonmagical_magical_or_chosen_school",
            "observed by: spells_and_magical_effects_detecting_magical_auras",
          ].join("\n"),
        }),
        expect.objectContaining({
          atomKind: "expire",
          label: expect.stringContaining(
            "permanent after 30 daily casts on same_target",
          ),
        }),
      ]),
    );
  });

  test("renders Divination as a truthful reply to one question about the next seven days", () => {
    const trace = traceUnit(decodeUnitRecordSync(divinationInput));

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "divination_question_answer",
          label: [
            "divination_question_answer",
            "source: god_or_gods_servants",
            "questions: 1",
            "subject: specific_goal_event_or_activity within 7 days",
            "answer: gm_truthful_reply",
            "example forms: short_phrase, cryptic_rhyme",
            "changed circumstances: not_accounted_for",
            "repeat casting: 25% cumulative_percent_per_cast_after_first until long_rest",
            "repeat result: no_answer",
          ].join("\n"),
        }),
      ]),
    );
  });

  test("renders Augury as a GM-chosen divination omen table", () => {
    const trace = traceUnit(decodeUnitRecordSync(auguryInput));

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "divination_omen",
          label: [
            "divination_omen",
            "source: otherworldly_entity",
            "subject: planned_course_of_action within 30 minutes",
            "adjudication: gm_chosen_omen_table",
            "omens: weal=good, woe=bad, weal_and_woe=good_and_bad, indifference=neither_good_nor_bad",
            "changed circumstances: not_accounted_for",
            "repeat casting: 25% cumulative_percent_per_cast_after_first until long_rest",
            "repeat result: no_answer",
          ].join("\n"),
        }),
      ]),
    );
  });

  test("renders Prayer of Healing as ranged multi-recipient rest healing", () => {
    const trace = traceUnit(decodeUnitRecordSync(prayerOfHealingInput));

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "hole",
          label: expect.stringContaining(
            "casting requirement: remain within spell range for entire casting",
          ),
        }),
        expect.objectContaining({
          atomKind: "grant_rest_benefit",
          label: [
            "grant_rest_benefit",
            "short_rest",
            "target: target_creature",
          ].join("\n"),
        }),
        expect.objectContaining({
          atomKind: "spell_recipient_rest_lockout",
          label: [
            "spell_recipient_rest_lockout",
            "target: target_creature",
            "reset: target_finishes_long_rest",
          ].join("\n"),
        }),
      ]),
    );
  });

  test("renders Magic Mouth as object-anchored spoken-message release", () => {
    const trace = traceUnit(decodeUnitRecordSync(magicMouthInput));

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "object",
          label: expect.stringContaining(
            "not worn or carried by another creature",
          ),
        }),
        expect.objectContaining({
          atomKind: "post_action_window",
          label: expect.stringContaining("visual/audible condition"),
        }),
        expect.objectContaining({
          atomKind: "release",
          label: expect.stringContaining("spoken message"),
        }),
      ]),
    );
  });

  test("renders Moonbeam shared per-turn fence as a single use_count node with four limits edges", () => {
    const trace = traceUnit(decodeUnitRecordSync(moonbeamInput));

    // RAW: "A creature makes this save only once per turn" spans all four triggers:
    // initial appearance (initialPhase) + 3 recurring operations.
    // The tracer must collapse these into a single use_count node (shared by limitGroup).
    const fenceNodes = trace.nodes.filter((n) => n.atomKind === "use_count");
    expect(fenceNodes).toHaveLength(1);
    expect(fenceNodes[0]).toMatchObject({
      id: "moonbeam_save_per_turn",
      atomKind: "use_count",
      label: "use_count\nonce per turn",
    });

    // Four "limits" edges must fan into the single fence node.
    const limitsEdges = trace.edges.filter(
      (e) => e.to === "moonbeam_save_per_turn" && e.relation === "limits",
    );
    expect(limitsEdges).toHaveLength(4);
  });

  test("renders Guardian of Faith's guardian, enemy triggers, shared per-turn fence and total damage", () => {
    const trace = traceUnit(decodeUnitRecordSync(guardianOfFaithInput));
    const labels = trace.nodes.map(({ label }) => label);
    expect(labels).toContain(
      "post_action_window\n(enemy enters within 10 ft of spatial manifestation)",
    );
    expect(labels).toContain(
      "post_action_window\n(enemy starts turn within 10 ft of spatial manifestation)",
    );
    const everything = labels.join("\n");
    expect(everything).toContain("appearance: spectral_guardian");
    expect(everything).toContain("durability: invulnerable");
    expect(everything).toContain("spell has dealt 60 damage");
    expect(
      trace.edges.filter(
        ({ to, relation }) =>
          to === "guardian_of_faith_save" && relation === "limits",
      ),
    ).toHaveLength(2);
  });

  test("renders the insects that Giant Insect can bring and where they appear", () => {
    const labels = traceUnit(decodeUnitRecordSync(giantInsectInput)).nodes.map(
      ({ label }) => label,
    );
    expect(labels).toContain(
      "create_companion\nGiant Insect\nplacement: visible_unoccupied_space_within_range (caster)",
    );
    expect(
      labels.filter((label) => label.startsWith("companion form")),
    ).toEqual(
      ["Centipede", "Spider", "Wasp"].map(
        (insect) => `companion form\nGiant ${insect}`,
      ),
    );
    const multiattack = (attacks: string) =>
      `direct_apply [action 1: Multiattack]\nmultiattack: half the spell's level (round down)× ${attacks}`;
    expect(
      labels.filter((label) => label.includes("[action 1: Multiattack]")),
    ).toEqual(
      ["Poison Jab", "Poison Jab or Web Bolt", "Poison Jab"].map(multiattack),
    );
    expect(
      labels.filter((label) => label.includes("Web Bolt]\nranged")),
    ).toHaveLength(1);
    expect(labels).toContain(
      "reduce_speed_to_zero\nuntil source_next_turn_start",
    );
  });

  test("renders Faithful Hound's watchdog, bite, move and separation", () => {
    const trace = traceUnit(decodeUnitRecordSync(faithfulHoundInput));
    const everything = trace.nodes.map(({ label }) => label).join("\n");
    for (const line of [
      "appearance: phantom_watchdog",
      "tangibility: intangible",
      "durability: invulnerable",
      "visible to: caster_only",
      "truesight 30 ft",
      "barks_loudly: small or larger creature within 30 ft unless creature_first_speaks_password",
      "target: one enemy within 5 ft of spatial manifestation",
      "max 30 ft",
      "caster and spatial manifestation more than 300 ft apart",
    ]) {
      expect(everything).toContain(line);
    }
  });

  test("renders Conjure Animals pack occurrence, caster movement, visible-creature triggers, and shared per-turn fence", () => {
    const trace = traceUnit(decodeUnitRecordSync(conjureAnimalsInput));

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "hole",
          label: expect.stringContaining("spell_spatial_manifestation"),
        }),
        expect.objectContaining({
          atomKind: "ongoing_predicate",
          label: "ongoing_predicate\ncaster within 5 ft of attachment",
        }),
        expect.objectContaining({
          atomKind: "movement_window",
          label: "movement_window\n(caster moves on own turn)",
        }),
        expect.objectContaining({
          atomKind: "reposition_attachment",
          label: [
            "reposition_attachment",
            "max 30 ft",
            "dest: caster visible unoccupied space",
          ].join("\n"),
        }),
        expect.objectContaining({
          atomKind: "post_action_window",
          label:
            "post_action_window\n(spatial manifestation moves within 10 ft of visible creature)",
        }),
        expect.objectContaining({
          atomKind: "post_action_window",
          label:
            "post_action_window\n(visible creature enters within 10 ft of spatial manifestation)",
        }),
        expect.objectContaining({
          atomKind: "post_action_window",
          label:
            "post_action_window\n(visible creature ends turn within 10 ft of spatial manifestation)",
        }),
        expect.objectContaining({
          atomKind: "save_gate",
          label: [
            "save_gate",
            "DEX vs caster spell save DC",
            "application: caster may force target save",
          ].join("\n"),
        }),
      ]),
    );

    const fenceNodes = trace.nodes.filter((n) => n.atomKind === "use_count");
    expect(fenceNodes).toContainEqual(
      expect.objectContaining({
        id: "conjure_animals_save_per_turn",
        label: "use_count\nonce per turn",
      }),
    );
    const limitsEdges = trace.edges.filter(
      (e) =>
        e.to === "conjure_animals_save_per_turn" && e.relation === "limits",
    );
    expect(limitsEdges).toHaveLength(3);
  });

  test("renders Spiritual Weapon later movement and repeat attack behind one Bonus Action window", () => {
    const trace = traceUnit(decodeUnitRecordSync(spiritualWeaponInput));

    const bonusActionWindows = trace.nodes.filter(
      (n) => n.atomKind === "bonus_action_window",
    );
    expect(bonusActionWindows).toEqual([
      expect.objectContaining({
        label:
          "bonus_action_window\n(caster spends Bonus Action, later turns only)",
      }),
    ]);
    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "composite_ongoing",
          label: "composite_ongoing\n(2 effects)",
        }),
        expect.objectContaining({
          atomKind: "reposition_attachment",
          label: expect.stringContaining("20 ft"),
        }),
        expect.objectContaining({
          atomKind: "attack_roll",
          label: "attack_roll\nmelee_spell_attack",
        }),
      ]),
    );
    const forceReachTargetNodes = trace.nodes.filter(
      (n) =>
        n.atomKind === "hole" &&
        n.label.includes("creature within 5 feet of the force") &&
        n.label.includes(
          "relative: within 5 ft of attachment spiritual_weapon_force",
        ),
    );
    expect(forceReachTargetNodes).toHaveLength(2);
    const repeatAttackTargetIds = new Set(
      trace.edges.filter((e) => e.relation === "targets").map((e) => e.to),
    );
    expect(
      forceReachTargetNodes.some((node) => repeatAttackTargetIds.has(node.id)),
    ).toBe(true);
  });

  test("renders Rope Trick as an extradimensional refuge", () => {
    const trace = traceUnit(decodeUnitRecordSync(ropeTrickInput));

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "hole",
          label: expect.stringContaining("touched rope"),
        }),
        expect.objectContaining({
          atomKind: "create_extradimensional_space",
          label: [
            "create_extradimensional_space",
            "invisible 3 ft x 5 ft portal at anchor_upper_end",
            "touched_rope: hovers_until_perpendicular_or_ceiling",
            "access: climb_anchor; can_be_pulled_into_or_dropped_out",
            "capacity: 8 medium or smaller creatures",
            "boundary: blocked_bidirectionally",
            "occupant perception: can_see_out_through_portal",
            "on end: drop_contents_out",
          ].join("\n"),
        }),
      ]),
    );
  });

  test("renders Silence as a coupled sound-area rule", () => {
    const trace = traceUnit(decodeUnitRecordSync(silenceInput));

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "hole",
          label: expect.stringContaining("sphere r=20 ft"),
        }),
        expect.objectContaining({
          atomKind: "area_of_silence",
          label: [
            "area_of_silence",
            "blocks_creation_and_passage",
            "entirely_inside_area",
            "immunity: thunder",
            "condition: deafened",
            "blocks component: verbal",
          ].join("\n"),
        }),
      ]),
    );
  });

  test("renders Zone of Truth as a save-gated truthfulness rule", () => {
    const trace = traceUnit(decodeUnitRecordSync(zoneOfTruthInput));

    expect(trace.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          atomKind: "hole",
          label: expect.stringContaining("sphere r=15 ft"),
        }),
        expect.objectContaining({
          atomKind: "save_gate",
          label: expect.stringContaining("CHA vs caster spell save DC"),
        }),
        expect.objectContaining({
          atomKind: "truthfulness_constraint",
          label: [
            "truthfulness_constraint",
            "prohibits: deliberate_lie",
            "while: in_spell_area",
            "target: aware_of_spell",
            "may respond: evasive_or_silent_truthful",
          ].join("\n"),
        }),
        expect.objectContaining({
          atomKind: "reveal_save_outcome_to_caster",
          label: "reveal_save_outcome_to_caster",
        }),
      ]),
    );
  });
});
